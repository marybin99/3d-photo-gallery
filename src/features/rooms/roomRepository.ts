import type { SupabaseClient } from '@supabase/supabase-js';
import { roomIds, validateRoomName } from './roomModel.ts';
import type { RoomRecord } from './types.ts';
import {
  DEFAULT_ENTRANCE_COLOR,
  validateGalleryColor,
} from '../../shared/lib/galleryColors.ts';

const ROOM_COLUMNS =
  'id,name,entrance_color,sign_text_color,is_open,updated_at';
const ROOM_FRESH_FOR_MS = 5 * 60 * 1000;

type RoomListCache = {
  snapshot?: { records: RoomRecord[]; expiresAt: number };
  pending?: Promise<RoomRecord[]>;
};

const roomLists = new WeakMap<SupabaseClient, RoomListCache>();

export function createRoomRepository(client: SupabaseClient) {
  const cache = roomLists.get(client) ?? {};
  roomLists.set(client, cache);

  const invalidate = () => {
    cache.snapshot = undefined;
    cache.pending = undefined;
  };

  async function readRooms(): Promise<RoomRecord[]> {
    const { data, error } = await client
      .from('gallery_rooms')
      .select(ROOM_COLUMNS)
      .order('id');
    if (error)
      throw new Error(
        '전시실 정보를 불러오지 못했습니다. 전시실 오픈 설정 SQL과 연결 상태를 확인해 주세요.',
      );
    if (!data || !roomIds.every((id) => data.some((row) => row.id === id)))
      throw new Error(
        '전시실 초기 설정이 필요합니다. 전시실 설정 SQL을 적용해 주세요.',
      );
    return data as RoomRecord[];
  }

  return {
    list(refresh = false): Promise<RoomRecord[]> {
      if (cache.pending) return cache.pending;
      if (!refresh && cache.snapshot && Date.now() < cache.snapshot.expiresAt)
        return Promise.resolve(cache.snapshot.records);

      const pending = readRooms()
        .then((records) => {
          if (cache.pending === pending)
            cache.snapshot = { records, expiresAt: Date.now() + ROOM_FRESH_FOR_MS };
          return records;
        })
        .finally(() => {
          if (cache.pending === pending) cache.pending = undefined;
        });
      cache.pending = pending;
      return pending;
    },
    async create(
      name: string,
      entranceColor?: string,
      signTextColor?: string,
    ): Promise<RoomRecord> {
      const args = {
        room_name: validateRoomName(name),
        ...(entranceColor !== undefined || signTextColor !== undefined
          ? {
              room_entrance_color: validateGalleryColor(
                entranceColor ?? DEFAULT_ENTRANCE_COLOR,
              ),
            }
          : {}),
        ...(signTextColor === undefined
          ? {}
          : { room_sign_text_color: validateGalleryColor(signTextColor) }),
      };
      const { data, error } = await client.rpc('create_gallery_room', args);
      if (error || !data?.length)
        throw new Error(
          error?.code === 'P0001'
            ? error.message
            : '전시실을 추가하지 못했습니다. 전시실 추가 SQL 적용 여부와 운영자 권한을 확인해 주세요.',
        );
      invalidate();
      return data[0] as RoomRecord;
    },
    async remove(room: RoomRecord): Promise<void> {
      if (!/^[D-Z]$/.test(room.id))
        throw new Error('기본 A·B·C 전시실은 삭제할 수 없습니다.');
      const { error } = await client.rpc('delete_gallery_room', {
        room_id: room.id,
        expected_updated_at: room.updated_at,
      });
      if (error)
        throw new Error(
          error.code === 'P0001'
            ? error.message
            : '전시실을 삭제하지 못했습니다. 전시실 추가 SQL 적용 여부와 운영자 권한을 확인해 주세요.',
        );
      invalidate();
    },
    async setOpen(room: RoomRecord, isOpen: boolean): Promise<RoomRecord> {
      const { data, error } = await client
        .from('gallery_rooms')
        .update({ is_open: isOpen })
        .eq('id', room.id)
        .eq('updated_at', room.updated_at)
        .select(ROOM_COLUMNS)
        .single();
      if (error?.code === 'PGRST116')
        throw new Error(
          '다른 곳에서 전시실 설정이 변경되었습니다. 다시 불러온 뒤 설정해 주세요.',
        );
      if (error || !data)
        throw new Error(
          '오픈 여부를 저장하지 못했습니다. 전시실 오픈 설정 SQL과 운영자 권한을 확인해 주세요.',
        );
      invalidate();
      return data as RoomRecord;
    },
    async rename(
      room: RoomRecord,
      name: string,
      entranceColor?: string,
      signTextColor?: string,
    ): Promise<RoomRecord> {
      const values = {
        name: validateRoomName(name),
        ...(entranceColor === undefined
          ? {}
          : { entrance_color: validateGalleryColor(entranceColor) }),
        ...(signTextColor === undefined
          ? {}
          : { sign_text_color: validateGalleryColor(signTextColor) }),
      };
      const { data, error } = await client
        .from('gallery_rooms')
        .update(values)
        .eq('id', room.id)
        .eq('updated_at', room.updated_at)
        .select(ROOM_COLUMNS)
        .single();
      if (error?.code === 'PGRST116')
        throw new Error(
          '다른 곳에서 전시실 설정이 변경되었습니다. 다시 불러온 뒤 수정해 주세요.',
        );
      if (error || !data)
        throw new Error(
          '전시실 설정을 저장하지 못했습니다. 운영자 권한과 연결 상태를 확인해 주세요.',
        );
      invalidate();
      return data as RoomRecord;
    },
  };
}
