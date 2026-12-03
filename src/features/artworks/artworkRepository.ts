import type { SupabaseClient } from '@supabase/supabase-js';
import {
  ARTWORK_BUCKET,
  ARTWORK_COLUMNS,
  LEGACY_ARTWORK_COLUMNS,
  PREVIEW_ARTWORK_COLUMNS,
  SIGNED_URL_SECONDS,
  validateDraft,
  slots,
} from './artworkModel.ts';
import type { ArtworkDraft, ArtworkRecord } from './types.ts';

const FRAME_FIT_SETUP = '사진 비율에 액자를 맞추려면 Supabase에 artwork-frame-fit.sql을 먼저 적용해 주세요.';

function missingFrameFitColumn(error: { code?: string; message: string }) {
  return ['42703', 'PGRST204'].includes(error.code ?? '') && error.message.includes('fit_frame_to_image');
}

function missingPreviewColumn(error: { code?: string; message: string }) {
  return ['42703', 'PGRST204'].includes(error.code ?? '') && error.message.includes('preview_path');
}

function databaseError(error: { code?: string; message: string }): Error {
  if (missingFrameFitColumn(error)) return new Error(FRAME_FIT_SETUP);
  if (error.code === '23514' && /artworks_(title|media)_check/.test(error.message))
    return new Error('빈 액자나 제목 없는 작품을 저장하려면 Supabase에 artwork-frame-fit.sql을 적용해 주세요.');
  if (error.code === '23505')
    return new Error(
      '다른 작품이 이미 이 위치를 사용하고 있습니다. 목록을 새로고침해 주세요.',
    );
  if (error.code === '42501')
    return new Error(
      '운영자 권한이 없거나 세션이 만료되었습니다. 다시 로그인해 주세요.',
    );
  if (error.code === 'PGRST116')
    return new Error(
      '다른 곳에서 작품이 수정되거나 삭제되었습니다. 목록을 새로고침해 주세요.',
    );
  return new Error(
    '작품 정보를 저장하거나 불러오지 못했습니다. 연결 상태와 Supabase 초기 설정을 확인해 주세요.',
  );
}
export function createArtworkRepository(client: SupabaseClient, availableSlots = slots) {
  const bucket = client.storage.from(ARTWORK_BUCKET);
  const publishedImageUrls = new Map<string, { url: string; expiresAt: number }>();
  let frameFitAvailable = true;
  let previewsAvailable = true;
  const removeImages = async (paths: (string | null | undefined)[]) => {
    const files = paths.filter((path): path is string => !!path);
    if (!files.length) return '';
    const warning =
      '작품 정보는 반영됐지만 이전 사진 파일 정리에 실패했습니다. Storage에서 사용하지 않는 파일을 확인해 주세요.';
    try {
      const { error } = await bucket.remove(files);
      return error ? warning : '';
    } catch {
      return warning;
    }
  };
  return {
    async list(publishedOnly: boolean, slotIds?: readonly string[]): Promise<ArtworkRecord[]> {
      if (slotIds?.length === 0) return [];
      const read = (columns: string) => {
        let query = client.from('artworks').select(columns).order('slot_id');
        if (publishedOnly) query = query.eq('is_published', true);
        if (slotIds) query = query.in('slot_id', slotIds);
        return query.overrideTypes<ArtworkRecord[], { merge: false }>();
      };
      let result = await read(previewsAvailable ? PREVIEW_ARTWORK_COLUMNS : ARTWORK_COLUMNS);
      if (previewsAvailable && result.error && missingPreviewColumn(result.error)) {
        previewsAvailable = false;
        result = await read(ARTWORK_COLUMNS);
      }
      if (!result.error) {
        frameFitAvailable = true;
        return result.data ?? [];
      }
      if (!missingFrameFitColumn(result.error)) throw databaseError(result.error);
      frameFitAvailable = false;
      previewsAvailable = false;
      const legacy = await read(LEGACY_ARTWORK_COLUMNS);
      if (legacy.error) throw databaseError(legacy.error);
      return legacy.data ?? [];
    },
    async imageUrls(
      records: Pick<ArtworkRecord, 'image_path'>[],
      { reusePublished = false }: { reusePublished?: boolean } = {},
    ): Promise<Map<string, string>> {
      const now = Date.now();
      const paths = new Set(records.flatMap((row) => row.image_path ? [row.image_path] : []));
      const urls = new Map<string, string>();
      for (const path of paths) {
        const cached = reusePublished ? publishedImageUrls.get(path) : undefined;
        // Leave enough time for a room catalogue to be reused without an expired image URL.
        if (cached && cached.expiresAt - now > 6 * 60 * 1000) {
          urls.set(path, cached.url);
          paths.delete(path);
        }
      }
      if (!paths.size) return urls;
      const { data, error } = await bucket.createSignedUrls(
        [...paths],
        SIGNED_URL_SECONDS,
      );
      if (error || !data)
        throw new Error(
          '작품 이미지를 불러오지 못했습니다. 사진 접근 권한을 확인해 주세요.',
        );
      for (const item of data) {
        if (item.error || !item.signedUrl || !item.path)
          throw new Error(
            '일부 사진을 불러오지 못했습니다. Storage 파일을 확인해 주세요.',
          );
        urls.set(item.path, item.signedUrl);
        if (reusePublished) {
          publishedImageUrls.set(item.path, {
            url: item.signedUrl,
            expiresAt: now + SIGNED_URL_SECONDS * 1000,
          });
        }
      }
      return urls;
    },
    async save(
      userId: string,
      draft: ArtworkDraft,
      current: ArtworkRecord | null,
      image: Blob | null,
      { emptyFrame = false, preview }: { emptyFrame?: boolean; preview?: Blob | null } = {},
    ) {
      const submitted = emptyFrame ? { ...draft, youtube_url: '', fit_frame_to_image: false } : draft;
      const { fit_frame_to_image: requestedFit, ...values } = validateDraft(submitted, availableSlots);
      const keepsPhoto = !emptyFrame && !values.youtube_url;
      const fit_frame_to_image = !keepsPhoto && current?.fit_frame_to_image ? false : requestedFit;
      if (fit_frame_to_image && !frameFitAvailable) throw new Error(FRAME_FIT_SETUP);
      if (keepsPhoto && !image && !current?.image_path) throw new Error('등록할 사진을 선택해 주세요.');
      let uploaded: string | null = null;
      let uploadedPreview: string | null = null;
      const upload = async (path: string, file: Blob) => {
        const { error } = await bucket.upload(path, file, { contentType: file.type, cacheControl: '3600', upsert: false });
        if (error) throw new Error('사진 업로드에 실패했습니다. 로그인 상태와 Storage 권한을 확인해 주세요.');
        return path;
      };
      try {
        if (image && keepsPhoto) {
          const extension = {
            'image/webp': 'webp',
            'image/jpeg': 'jpg',
            'image/png': 'png',
          }[image.type];
          if (!extension) throw new Error('지원하지 않는 이미지 형식입니다.');
          uploaded = await upload(`${userId}/${crypto.randomUUID()}.${extension}`, image);
          if (preview && previewsAvailable) uploadedPreview = await upload(`${uploaded}.preview.webp`, preview);
        }
        const imagePath = keepsPhoto ? uploaded ?? current?.image_path ?? null : null;
        const imageChanged = imagePath !== (current?.image_path ?? null);
        const includePreview = previewsAvailable && (!!uploadedPreview || current?.preview_path !== undefined);
        const payload = {
          ...values,
          image_path: imagePath,
          ...(includePreview && imageChanged ? { preview_path: uploadedPreview } : {}),
        };
        const write = (useFrameFit: boolean) => {
          const data = useFrameFit && fit_frame_to_image !== undefined
            ? { ...payload, fit_frame_to_image }
            : payload;
          const query = current
            ? client.from('artworks').update(data).eq('id', current.id).eq('updated_at', current.updated_at)
            : client.from('artworks').insert(data);
          const columns = useFrameFit ? ARTWORK_COLUMNS : LEGACY_ARTWORK_COLUMNS;
          return query.select(includePreview ? `${columns},preview_path` : columns).single()
            .overrideTypes<ArtworkRecord, { merge: false }>();
        };
        const tryFrameFit = frameFitAvailable;
        let result = await write(tryFrameFit);
        if (tryFrameFit && result.error && missingFrameFitColumn(result.error)) {
          frameFitAvailable = false;
          if (fit_frame_to_image) throw databaseError(result.error);
          result = await write(false);
        }
        const { data, error } = result;
        if (error) throw databaseError(error);
        if (!data)
          throw new Error(
            '다른 곳에서 작품이 수정되었습니다. 목록을 새로고침해 주세요.',
          );
        const warning = imageChanged ? await removeImages([current?.image_path, current?.preview_path]) : '';
        return { record: data, warning };
      } catch (error) {
        await removeImages([uploaded, uploadedPreview]);
        throw error;
      }
    },
    async delete(record: ArtworkRecord) {
      const { data, error } = await client
        .from('artworks')
        .delete()
        .eq('id', record.id)
        .eq('updated_at', record.updated_at)
        .select('id')
        .single();
      if (error) throw databaseError(error);
      if (!data)
        throw new Error(
          '다른 곳에서 작품이 수정되었습니다. 목록을 새로고침해 주세요.',
        );
      return { warning: await removeImages([record.image_path, record.preview_path]) };
    },
  };
}
