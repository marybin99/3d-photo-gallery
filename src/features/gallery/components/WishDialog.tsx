import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type { GuestbookEntry } from '../../../../supabase/functions/_shared/guestbook.ts';
import { ANONYMOUS_AUTHOR, AUTHOR_LIMIT, WISH_LIMIT, validateWishText } from '../../../../supabase/functions/_shared/wish.ts';
import { supabase } from '../../../shared/lib/supabase';
import { guestbookClientId } from '../../guestbook/guestbookRepository';
import Turnstile from '../../guestbook/components/Turnstile';
import { createWishRepository } from '../wishRepository';

const PRIVATE_WISH_KEY = 'gallery-stone-wish-entry';
const LEGACY_WISH_KEY = 'gallery-stone-wish';
const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined;
const repository = supabase ? createWishRepository(supabase) : null;

type WishDraft = { text: string; author: string };

function readPrivateDraft(): WishDraft {
  let legacyText = '';
  try {
    legacyText = (localStorage.getItem(LEGACY_WISH_KEY) ?? '').slice(0, WISH_LIMIT);
    const stored: Partial<WishDraft> | null = JSON.parse(localStorage.getItem(PRIVATE_WISH_KEY) ?? 'null');
    if (typeof stored?.text === 'string' && typeof stored.author === 'string') {
      return {
        text: stored.text.slice(0, WISH_LIMIT),
        author: stored.author.trim().slice(0, AUTHOR_LIMIT),
      };
    }
  } catch {
    // The form can still be used if the browser cannot read the stored entry.
  }
  return { text: legacyText, author: '' };
}

export default function WishDialog({ entryId, onClose }: { entryId?: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const titleId = useId();
  const hintId = useId();
  const listTitleId = useId();
  const [draft, setDraft] = useState(readPrivateDraft);
  const [entries, setEntries] = useState<GuestbookEntry[]>([]);
  const [loading, setLoading] = useState(!!repository);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [website, setWebsite] = useState('');
  const [token, setToken] = useState('');
  const [resetKey, setResetKey] = useState(0);
  const request = useRef<{ text: string; id: string } | null>(null);
  const sending = useRef(false);
  const listVersion = useRef(0);
  const featured = entries.find((entry) => entry.id === entryId);
  const otherEntries = featured ? entries.filter((entry) => entry.id !== entryId) : entries;

  const reload = useCallback(async (refresh = false) => {
    if (!repository) return;
    const version = ++listVersion.current;
    setLoading(true);
    setLoadError('');
    try {
      const next = await repository.list(refresh);
      if (version === listVersion.current) setEntries(next);
    } catch {
      if (version === listVersion.current) setLoadError('소원을 불러오지 못했어요.');
    } finally {
      if (version === listVersion.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    if (!entryId) textarea.current?.focus();
    void reload();
    return () => {
      ++listVersion.current;
      element.close();
    };
  }, [entryId, reload]);

  function close() {
    dialog.current?.close();
    onClose();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!repository || sending.current || (siteKey && !token)) return;
    setStatus('');
    setError('');
    let text: ReturnType<typeof validateWishText>;
    try {
      text = validateWishText(draft.author, draft.text);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '소원 내용을 확인해 주세요.');
      return;
    }
    const fingerprint = JSON.stringify(text);
    if (request.current?.text !== fingerprint)
      request.current = { text: fingerprint, id: crypto.randomUUID() };
    sending.current = true;
    setBusy(true);
    try {
      const entry = await repository.submit({
        ...text, clientId: guestbookClientId(), requestId: request.current.id, website, token,
      });
      setEntries((previous) => [entry, ...previous.filter((item) => item.id !== entry.id)].slice(0, 50));
      setDraft({ text: '', author: '' });
      setStatus('소원을 남겼어요.');
      request.current = null;
      try {
        localStorage.removeItem(PRIVATE_WISH_KEY);
        localStorage.removeItem(LEGACY_WISH_KEY);
      } catch {
        // Storage may be disabled even when the public submission succeeds.
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '소원을 남기지 못했어요.');
    } finally {
      sending.current = false;
      setBusy(false);
      setToken('');
      setResetKey((key) => key + 1);
    }
  }

  function updateDraft(field: keyof WishDraft, value: string) {
    setDraft((previous) => ({ ...previous, [field]: value }));
    setStatus('');
    setError('');
  }

  return (
    <dialog
      ref={dialog}
      className="panel wish-dialog"
      aria-labelledby={titleId}
      aria-describedby={hintId}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <button type="button" className="close" onClick={close} aria-label="닫기">×</button>
      <h2 id={titleId}>돌탑에 소원 남기기</h2>
      <p id={hintId} className="muted">등록한 소원은 모든 방문자가 볼 수 있어요.</p>
      {featured && (
        <div className="wish-featured note">
          <b>{featured.nickname}</b>
          <p>{featured.message}</p>
        </div>
      )}
      <form onSubmit={submit}>
        <label>
          소원
          <textarea
            ref={textarea}
            required
            rows={4}
            maxLength={WISH_LIMIT}
            disabled={busy}
            value={draft.text}
            onChange={(event) => updateDraft('text', event.target.value)}
          />
        </label>
        <label>
          작성자 (선택)
          <input
            type="text"
            maxLength={AUTHOR_LIMIT}
            placeholder={ANONYMOUS_AUTHOR}
            disabled={busy}
            value={draft.author}
            onChange={(event) => updateDraft('author', event.target.value)}
          />
        </label>
        <div className="guestbook-honeypot" aria-hidden="true">
          <label>
            웹사이트
            <input name="website" value={website} onChange={(event) => setWebsite(event.target.value)} tabIndex={-1} autoComplete="off" />
          </label>
        </div>
        {repository && siteKey && (
          <Turnstile siteKey={siteKey} onToken={setToken} resetKey={resetKey} />
        )}
        {error && <p className="wish-error" role="alert">{error}</p>}
        <button type="submit" className="primary" disabled={!repository || busy || !draft.text.trim() || !!(siteKey && !token)}>
          {busy ? '등록 중…' : '소원 남기기'}
        </button>
        {status && <p className="muted" role="status">{status}</p>}
      </form>
      {(!featured || otherEntries.length > 0) && (
        <section className="wish-list" aria-labelledby={listTitleId}>
          <h3 id={listTitleId}>함께 남긴 소원</h3>
          {!repository && <p className="muted">소원 저장소가 연결되지 않았어요.</p>}
          {loading && entries.length === 0 && <p className="muted">소원을 불러오는 중…</p>}
          {loadError && (
            <p className="wish-error" role="alert">
              {loadError} <button type="button" onClick={() => void reload(true)}>다시 불러오기</button>
            </p>
          )}
          {repository && !loading && !loadError && entries.length === 0 && (
            <p className="muted">아직 남겨진 소원이 없어요.</p>
          )}
          {otherEntries.length > 0 && (
            <ul className="wish-entries">
              {otherEntries.map((entry) => (
                <li key={entry.id} className="note">
                  <b>{entry.nickname}</b>
                  <p>{entry.message}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </dialog>
  );
}
