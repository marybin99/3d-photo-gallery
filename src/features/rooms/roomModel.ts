import type { RoomNames, RoomRecord } from './types.ts';

export const roomIds = ['A', 'B', 'C'] as const;
export const ROOM_NAME_MAX_CHARACTERS = 24;
export const defaultRoomNames: RoomNames = {
  A: 'A 전시실',
  B: 'B 전시실',
  C: 'C 전시실',
};
export function roomName(id: string, names: RoomNames = defaultRoomNames) {
  return (
    names[id] ??
    (id === 'LOBBY' ? '로비' : id === 'CORRIDOR' ? '연결 통로' : `${id} 전시실`)
  );
}
export function validateRoomName(name: string) {
  const value = name.trim();
  if (
    !value ||
    Array.from(value).length > ROOM_NAME_MAX_CHARACTERS ||
    /[\u0000-\u001f\u007f]/.test(value)
  )
    throw new Error(
      `전시실 이름은 줄바꿈 없이 1~${ROOM_NAME_MAX_CHARACTERS}자로 입력해 주세요.`,
    );
  return value;
}
export function namesFromRecords(records: RoomRecord[]): RoomNames {
  const names = { ...defaultRoomNames };
  for (const record of records) {
    if (/^[A-Z]$/.test(record.id))
      names[record.id] = validateRoomName(record.name);
  }
  return names;
}
export function mapNameLines(name: string) {
  const characters = Array.from(name);
  return Array.from({ length: Math.ceil(characters.length / 8) }, (_, index) =>
    characters.slice(index * 8, index * 8 + 8).join(''),
  );
}

export function allRoomIds(records: RoomRecord[]) {
  return [
    ...new Set([...roomIds, ...records.map((record) => record.id)]),
  ].sort();
}

export function openRoomIds(records: RoomRecord[]) {
  return records
    .filter((record) => record.is_open === true)
    .map((record) => record.id);
}
