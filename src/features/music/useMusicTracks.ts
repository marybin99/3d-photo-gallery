import { useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createMusicRepository } from './musicRepository';
import type { MusicTrack } from './types';

export function useMusicTracks(client: SupabaseClient | null) {
  const [musicTracks, setMusicTracks] = useState<MusicTrack[]>([]);
  useEffect(() => {
    if (!client) return;
    const repository = createMusicRepository(client);
    let active = true;
    let loading = false;
    let loadedAt = 0;
    const reload = () => {
      if (!active || loading || Date.now() - loadedAt < 5 * 60 * 1000) return;
      loading = true;
      void repository
        .read()
        .then((settings) => {
          if (active) {
            loadedAt = Date.now();
            setMusicTracks(repository.tracks(settings));
          }
        })
        .catch(() => {})
        .finally(() => { loading = false; });
    };
    queueMicrotask(reload);
    window.addEventListener('focus', reload);
    return () => {
      active = false;
      window.removeEventListener('focus', reload);
    };
  }, [client]);
  return musicTracks;
}
