import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../../shared/lib/supabase';
import { createArtworkRepository } from './artworkRepository';
import { createPublishedArtworkCatalog } from './publishedArtworkCatalog';
import type { Artwork } from './types';

type CatalogState = { key: string; items: Artwork[]; loading: boolean; error: string };
const NO_ARTWORKS: Artwork[] = [];

export function useArtworkCatalog(slots: Artwork[]) {
  const load = useMemo(
    () => supabase ? createPublishedArtworkCatalog(createArtworkRepository(supabase)) : null,
    [],
  );
  const key = slots.map((slot) => slot.id).join(',');
  const [state, setState] = useState<CatalogState | null>(null);
  const request = useRef(0);
  const read = useCallback(async (refresh: boolean) => {
    if (!load || !key) return;
    const current = ++request.current;
    try {
      const result = load(slots, refresh);
      if (!Array.isArray(result)) {
        setState((previous) => ({
          key,
          items: previous?.key === key ? previous.items : NO_ARTWORKS,
          loading: true,
          error: '',
        }));
      }
      const items = await result;
      if (current === request.current) setState({ key, items, loading: false, error: '' });
    } catch {
      if (current === request.current) {
        setState((previous) => ({
          key,
          items: previous?.key === key ? previous.items : NO_ARTWORKS,
          loading: false,
          error: '전시 작품을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.',
        }));
      }
    }
  }, [key, load, slots]);
  useEffect(() => {
    if (!load || !key) return;
    void read(false);
    const refresh = () => {
      if (document.visibilityState === 'visible') void read(false);
    };
    const timer = window.setInterval(refresh, 60 * 1000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      ++request.current;
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [key, load, read]);

  const current = key && state?.key === key ? state : null;
  return {
    items: current?.items ?? NO_ARTWORKS,
    loading: current?.loading ?? Boolean(load && key),
    error: current?.error ?? '',
    reload: () => read(true),
  };
}
