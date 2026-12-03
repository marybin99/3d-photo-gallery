import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../../shared/lib/supabase';
import { createArtworkRepository } from './artworkRepository';
import { createPublishedArtworkCatalog } from './publishedArtworkCatalog';
import type { Artwork } from './types';

type CatalogState = { items: Artwork[]; loading: boolean; error: string };
const NO_ARTWORKS: Artwork[] = [];

export function useArtworkCatalog(slots: Artwork[]) {
  const repository = useMemo(() => supabase ? createArtworkRepository(supabase) : null, []);
  const load = useMemo(() => repository ? createPublishedArtworkCatalog(repository) : null, [repository]);
  const pendingDetails = useMemo(() => new Map<string, Promise<string>>(), []);
  const loadDetailImage = useCallback((path: string) => {
    if (!repository) return Promise.resolve('');
    const pending = pendingDetails.get(path);
    if (pending) return pending;
    const request = repository.imageUrls([{ image_path: path }], { reusePublished: true })
      .then((urls) => urls.get(path) ?? '')
      .finally(() => pendingDetails.delete(path));
    pendingDetails.set(path, request);
    return request;
  }, [pendingDetails, repository]);
  const key = slots.map((slot) => slot.id).join(',');
  const [catalogs, setCatalogs] = useState<Record<string, CatalogState>>({});
  const request = useRef(0);
  const read = useCallback(async (refresh: boolean) => {
    if (!load || !key) return;
    const current = ++request.current;
    try {
      const result = load(slots, refresh);
      if (!Array.isArray(result)) {
        setCatalogs((previous) => ({
          ...previous,
          [key]: { items: previous[key]?.items ?? NO_ARTWORKS, loading: true, error: '' },
        }));
      }
      const items = await result;
      if (current === request.current) {
        setCatalogs((previous) => ({
          ...previous,
          [key]: { items, loading: false, error: '' },
        }));
      }
    } catch {
      if (current === request.current) {
        setCatalogs((previous) => ({
          ...previous,
          [key]: {
            items: previous[key]?.items ?? NO_ARTWORKS,
            loading: false,
            error: '전시 작품을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.',
          },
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

  const current = catalogs[key];
  const visitedItems = useMemo(() => Object.values(catalogs).flatMap(({ items }) => items), [catalogs]);
  return {
    items: current?.items ?? NO_ARTWORKS,
    visitedItems,
    loadDetailImage,
    loading: current?.loading ?? Boolean(load && key),
    error: current?.error ?? '',
    reload: () => read(true),
  };
}
