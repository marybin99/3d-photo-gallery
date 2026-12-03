import type { SupabaseClient } from '@supabase/supabase-js';
import { uuidPattern, type GuestbookEntry } from '../../../supabase/functions/_shared/guestbook.ts';
import { validateWishText } from '../../../supabase/functions/_shared/wish.ts';
import { PUBLIC_ENTRY_LIMIT, sharePublicEntryCache } from '../../shared/lib/publicEntryCache.ts';

const publicWishCache = sharePublicEntryCache(async (client: SupabaseClient) => {
  const { data, error } = await client.from('gallery_wishes')
    .select('id,nickname,message,created_at')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(PUBLIC_ENTRY_LIMIT);
  if (error) throw new Error('소원을 불러오지 못했어요.');
  return data ?? [];
});
export function createWishRepository(client: SupabaseClient) {
  const cache = publicWishCache(client);
  return {
    list: cache.list,
    async submit(input: {
      nickname: string;
      message: string;
      clientId: string;
      requestId: string;
      website: string;
      token: string;
    }): Promise<GuestbookEntry> {
      const text = validateWishText(input.nickname, input.message);
      const { data, error } = await client.functions.invoke('wish-submit', {
        body: { ...input, ...text }, signal: AbortSignal.timeout(20000),
      });
      if (error) {
        if ('context' in error && error.context instanceof Response) {
          const body = await error.context.json().catch(() => null);
          if (typeof body?.error === 'string') throw new Error(body.error);
        }
        throw new Error('소원을 남기지 못했어요. 다시 시도해 주세요.');
      }
      const entry = data?.entry as GuestbookEntry | undefined;
      if (!entry || !uuidPattern.test(entry.id) || typeof entry.nickname !== 'string'
          || typeof entry.message !== 'string' || typeof entry.created_at !== 'string') {
        throw new Error('등록 결과를 확인하지 못했어요. 같은 내용으로 다시 시도해 주세요.');
      }
      cache.record(entry);
      return entry;
    },
  };
}
