import { recordToArtwork } from './artworkModel.ts';
import type { createArtworkRepository } from './artworkRepository.ts';
import type { Artwork } from './types.ts';

const FRESH_FOR_MS = 5 * 60 * 1000;

export function createPublishedArtworkCatalog(repository: ReturnType<typeof createArtworkRepository>) {
  const rooms = new Map<string, { items: Artwork[]; fetchedAt: number }>();
  const pending = new Map<string, Promise<Artwork[]>>();

  return function load(slots: Artwork[], refresh = false): Artwork[] | Promise<Artwork[]> {
    if (slots.length === 0) return [];
    const slotIds = slots.map((slot) => slot.id);
    const key = slotIds.join(',');
    const activeRequest = pending.get(key);
    if (activeRequest) return activeRequest;
    const cached = rooms.get(key);
    if (!refresh && cached && Date.now() - cached.fetchedAt < FRESH_FOR_MS) return cached.items;

    const request = (async () => {
      const availableIds = new Set(slotIds);
      const records = (await repository.list(true, slotIds))
        .filter((record) => record.is_published && availableIds.has(record.slot_id));
      const photos = records.filter((record) => !record.youtube_url && record.image_path)
        .map((record) => ({ image_path: record.preview_path ?? record.image_path }));
      const urls = await repository.imageUrls(photos, { reusePublished: true });
      const items = records.map((record) => {
        const path = record.youtube_url ? null : record.preview_path ?? record.image_path;
        const url = path ? urls.get(path) : '';
        if (path && !url) throw new Error('사진 주소를 불러오지 못했습니다.');
        const artwork = recordToArtwork(record, url ?? '', slots);
        return path && record.image_path && path !== record.image_path
          ? { ...artwork, detailImagePath: record.image_path }
          : artwork;
      });
      rooms.set(key, { items, fetchedAt: Date.now() });
      return items;
    })().finally(() => pending.delete(key));
    pending.set(key, request);
    return request;
  };
}
