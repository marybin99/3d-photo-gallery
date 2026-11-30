export const HAIRSTYLES = [
  { id: 'classic', label: '기본' },
  { id: 'downcut', label: '다운컷' },
  { id: 'curly', label: '뽀글펌' },
  { id: 'mohawk', label: '모히칸' },
  { id: 'shaggy', label: '장발' },
  { id: 'bob', label: '단발' },
  { id: 'lob', label: '중단발' },
  { id: 'bun', label: '묶음머리' },
  { id: 'braids', label: '땋은머리' },
  { id: 'long', label: '긴머리' },
] as const;

export const SHIRT_COLORS = [
  { id: 'cream', label: '크림', hex: '#f3d5c2' },
  { id: 'butter', label: '버터 옐로우', hex: '#efd182' },
  { id: 'rose', label: '장밋빛', hex: '#d28796' },
  { id: 'sky', label: '하늘색', hex: '#80b0d6' },
  { id: 'sage', label: '세이지', hex: '#8caf9d' },
  { id: 'lavender', label: '라벤더', hex: '#afa0d3' },
  { id: 'navy', label: '남색', hex: '#425574' },
  { id: 'charcoal', label: '차콜', hex: '#484852' },
] as const;

export type Hairstyle = (typeof HAIRSTYLES)[number]['id'];
export type ShirtColor = (typeof SHIRT_COLORS)[number]['id'];
export type AvatarChoice = {
  hair: Hairstyle;
  shirtColor: ShirtColor;
  santaHat: boolean;
};

export const DEFAULT_AVATAR: AvatarChoice = {
  hair: 'classic',
  shirtColor: 'cream',
  santaHat: false,
};

const STORAGE_KEY = 'gallery-avatar';

export function loadAvatar(): AvatarChoice | null {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    const hair = HAIRSTYLES.find(({ id }) => id === saved?.hair);
    if (!hair) return null;

    return {
      hair: hair.id,
      shirtColor: SHIRT_COLORS.find(({ id }) => id === saved.shirtColor)?.id ?? DEFAULT_AVATAR.shirtColor,
      santaHat: saved.santaHat === true,
    };
  } catch {
    return null;
  }
}

export function saveAvatar(choice: AvatarChoice) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(choice));
  } catch {
    // The visitor can still use the chosen avatar for the current visit.
  }
}
