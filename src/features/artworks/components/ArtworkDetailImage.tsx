import { useEffect, useState } from 'react';
import type { Artwork } from '../types';

export default function ArtworkDetailImage({ artwork, loadImage }: {
  artwork: Artwork;
  loadImage: (path: string) => Promise<string>;
}) {
  const [detailUrl, setDetailUrl] = useState('');

  useEffect(() => {
    if (!artwork.detailImagePath) return;
    let active = true;
    void loadImage(artwork.detailImagePath).then(
      (url) => { if (active) setDetailUrl(url); },
      () => {},
    );
    return () => { active = false; };
  }, [artwork.detailImagePath, loadImage]);

  return (
    <img
      src={detailUrl || artwork.image}
      crossOrigin="anonymous"
      alt={artwork.title || '제목 없는 작품'}
      onError={detailUrl ? () => setDetailUrl('') : undefined}
    />
  );
}
