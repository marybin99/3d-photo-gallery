import type { GuestbookEntry } from '../../../supabase/functions/_shared/guestbook.ts';

export const PUBLIC_ENTRY_LIMIT = 50;
const FRESH_FOR_MS = 60_000;

function withEntry(entries: GuestbookEntry[], entry: GuestbookEntry) {
  return [entry, ...entries.filter((item) => item.id !== entry.id)].slice(0, PUBLIC_ENTRY_LIMIT);
}

function createCache(fetchEntries: () => Promise<GuestbookEntry[]>) {
  let cached: { entries: GuestbookEntry[]; expiresAt: number } | undefined;
  let pending: { result: Promise<GuestbookEntry[]>; additions: GuestbookEntry[] } | undefined;

  return {
    list(refresh = false): Promise<GuestbookEntry[]> {
      if (pending) return pending.result;
      if (!refresh && cached && Date.now() < cached.expiresAt) return Promise.resolve(cached.entries);

      const additions: GuestbookEntry[] = [];
      const result = fetchEntries().then((entries) => {
        const merged = additions.reduce(withEntry, entries);
        if (pending?.result === result) cached = { entries: merged, expiresAt: Date.now() + FRESH_FOR_MS };
        return merged;
      }).finally(() => {
        if (pending?.result === result) pending = undefined;
      });
      pending = { result, additions };
      return result;
    },
    record(entry: GuestbookEntry) {
      if (cached) cached.entries = withEntry(cached.entries, entry);
      // A GET started before the POST may still return the old list.
      pending?.additions.push(entry);
    },
    invalidate() {
      cached = undefined;
      pending = undefined;
    },
  };
}

export function sharePublicEntryCache<Client extends object>(fetchEntries: (client: Client) => Promise<GuestbookEntry[]>) {
  const caches = new WeakMap<Client, ReturnType<typeof createCache>>();
  return (client: Client) => {
    const existing = caches.get(client);
    if (existing) return existing;
    const cache = createCache(() => fetchEntries(client));
    caches.set(client, cache);
    return cache;
  };
}
