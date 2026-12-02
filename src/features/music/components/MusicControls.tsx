import { useCallback, useEffect, useRef, useState } from 'react';
import type { MusicTrack } from '../types';

export default function MusicControls({ tracks }: { tracks: MusicTrack[] }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [currentPath, setCurrentPath] = useState(tracks[0].path);
  const [enabled, setEnabled] = useState(false);
  const [error, setError] = useState('');
  const index = Math.max(
    0,
    tracks.findIndex((track) => track.path === currentPath),
  );
  const track = tracks[index];

  const play = useCallback((player: HTMLAudioElement, trackSource: string) => {
    if (player.getAttribute('src') !== trackSource) player.src = trackSource;
    const source = player.src;
    void player.play().catch((reason: unknown) => {
      if (
        audio.current !== player ||
        player.src !== source ||
        (reason instanceof DOMException && reason.name === 'AbortError')
      )
        return;
      setEnabled(false);
      setError('배경음악을 재생하지 못했습니다.');
    });
  }, []);

  useEffect(() => {
    const player = audio.current;
    if (enabled && player && (player.paused || player.getAttribute('src') !== track.source)) {
      play(player, track.source);
    }
  }, [enabled, play, track.source]);

  function toggle() {
    if (!audio.current) return;
    setError('');
    setEnabled(!enabled);
    if (enabled) audio.current.pause();
    else play(audio.current, track.source);
  }

  function next() {
    setError('');
    setCurrentPath(tracks[(index + 1) % tracks.length].path);
  }

  const toggleLabel = enabled ? '배경음악 소리 끄기' : '배경음악 소리 켜기';

  return (
    <div className="music-controls">
      <button
        type="button"
        className="music-toggle text-btn"
        aria-pressed={enabled}
        aria-label={toggleLabel}
        title={toggleLabel}
        onClick={toggle}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M11 5 6.5 9H3v6h3.5l4.5 4V5Z" />
          {enabled
            ? <path d="M15 9a4.2 4.2 0 0 1 0 6m3-9a8.4 8.4 0 0 1 0 12" />
            : <path d="m16 9 5 6m0-6-5 6" />}
        </svg>
      </button>
      {tracks.length > 1 && (enabled || error) && (
        <button type="button" className="music-next text-btn" onClick={next}>
          다음 곡
        </button>
      )}
      <audio
        ref={audio}
        preload="none"
        loop={tracks.length === 1}
        onEnded={enabled ? next : undefined}
      />
      {error && (
        <p className="music-playback-hint" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
