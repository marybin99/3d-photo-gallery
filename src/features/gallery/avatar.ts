export const HAIRSTYLES = [
  { id: 'classic', label: '기본' },
  { id: 'downcut', label: '다운컷' },
  { id: 'curly', label: '뽀글펌' },
  { id: 'mohawk', label: '모히칸' },
  { id: 'chestnut', label: '밤톨머리' },
  { id: 'bob', label: '단발' },
  { id: 'lob', label: '중단발' },
  { id: 'bun', label: '묶음머리' },
  { id: 'braids', label: '땋은머리' },
  { id: 'long', label: '긴머리' },
] as const;

export const HAIR_COLORS = [
  { id: 'black', label: '검은색', hex: '#2b252a', sheen: '#71626c' },
  { id: 'dark-brown', label: '흑갈색', hex: '#6e4942', sheen: '#bd8a7c' },
  { id: 'light-brown', label: '밝은갈색', hex: '#aa7756', sheen: '#e0b18e' },
  { id: 'bleached', label: '탈색', hex: '#eee0b8', sheen: '#fff4d9' },
  { id: 'red', label: '레드', hex: '#963f35', sheen: '#cd897b' },
  { id: 'orange', label: '오렌지', hex: '#d57640', sheen: '#f9ba83' },
] as const;

export const SHIRT_COLORS = [
  { id: 'white', label: '화이트', hex: '#ffffff' },
  { id: 'butter', label: '버터 옐로우', hex: '#efd182' },
  { id: 'rose', label: '장밋빛', hex: '#d28796' },
  { id: 'sky', label: '하늘색', hex: '#80b0d6' },
  { id: 'sage', label: '세이지', hex: '#8caf9d' },
  { id: 'lavender', label: '라벤더', hex: '#afa0d3' },
  { id: 'navy', label: '남색', hex: '#425574' },
  { id: 'charcoal', label: '차콜', hex: '#484852' },
] as const;

export type Hairstyle = (typeof HAIRSTYLES)[number]['id'];
export type HairColor = (typeof HAIR_COLORS)[number]['id'];
export type ShirtColor = (typeof SHIRT_COLORS)[number]['id'];
export type AvatarChoice = {
  hair: Hairstyle;
  hairColor: HairColor;
  shirtColor: ShirtColor;
  santaHat: boolean;
};

export const DEFAULT_AVATAR: AvatarChoice = {
  hair: 'classic',
  hairColor: 'dark-brown',
  shirtColor: 'white',
  santaHat: false,
};

const STORAGE_KEY = 'gallery-avatar';

export function loadAvatar(): AvatarChoice | null {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    const savedHair = saved?.hair === 'shaggy' ? 'chestnut' : saved?.hair;
    const hair = HAIRSTYLES.find(({ id }) => id === savedHair);
    if (!hair) return null;

    return {
      hair: hair.id,
      hairColor: HAIR_COLORS.find(({ id }) => id === saved.hairColor)?.id ?? DEFAULT_AVATAR.hairColor,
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
