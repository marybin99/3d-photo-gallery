import {
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshPhysicalMaterial,
  RedFormat,
  RepeatWrapping,
} from 'three';
import { HAIR_COLORS, SHIRT_COLORS, type HairColor, type ShirtColor } from '../avatar';

const size = 128;
const fibers = new Uint8Array(size * size);
let seed = 211;
for (let i = 0; i < fibers.length; i++) {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  fibers[i] = 80 + (seed >>> 25);
}
function texture(pixels: Uint8Array, repeat: number) {
  const map = new DataTexture(pixels, size, size, RedFormat);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.set(repeat, repeat);
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

const grain = texture(fibers, 2);
const strands = Uint8Array.from(fibers, (noise, i) => {
  const x = (i % size) / size * Math.PI * 2;
  const y = Math.floor(i / size) / size * Math.PI * 2;
  const drift = .52 * Math.sin(y);
  return 112 + .34 * (noise - 112)
    + 13 * Math.sin(x * 21 + drift)
    + 7 * Math.sin(x * 33 - drift * .72)
    + 5 * Math.sin(x * 49 + drift * 1.3);
});

const hairStrands = texture(strands, 1);

export const hairMaterials = Object.fromEntries(HAIR_COLORS.map(({ id, hex, sheen }) => [id, new MeshPhysicalMaterial({
  color: hex,
  roughness: .79,
  specularIntensity: .35,
  sheen: .47,
  sheenColor: sheen,
  sheenRoughness: .88,
  anisotropy: .26,
  anisotropyRotation: Math.PI / 2,
  bumpMap: hairStrands,
  bumpScale: .0032,
})])) as Record<HairColor, MeshPhysicalMaterial>;

function matte(color: string | Color, sheenColor: string, sheen: number, bumpScale = 0.001) {
  return new MeshPhysicalMaterial({
    color,
    roughness: .88,
    specularIntensity: .24,
    bumpMap: grain,
    bumpScale,
    sheen,
    sheenColor,
    sheenRoughness: .92,
  });
}

export const plush = {
  skin: matte('#ffc5ab', '#ffe5d4', .2, .00035),
  ear: matte('#f5b49e', '#ffe5d4', .19, .00035),
  blush: matte('#ed9686', '#fbccb5', .15, .00025),
  eyes: matte('#2e2424', '#887273', .05, 0),
  hatRed: matte('#bb2637', '#f58286', .51, .002),
  hatFur: matte('#fff4e8', '#ffffff', .54, .0025),
  cap: matte('#181818', '#555555', .4, .0018),
  capTrim: matte('#101010', '#3b3b3b', .29, .0012),
  shorts: matte('#171717', '#555555', .31, .0016),
  shortsHem: matte('#202020', '#555555', .3, .0016),
  shoes: matte('#f2d2c0', '#fff0e3', .39, .0014),
};

const whiteShirt = {
  fabric: matte(SHIRT_COLORS[0].hex, '#fff2e2', .43, .0018),
  trim: matte('#edcbb6', '#ffeddd', .4, .0018),
  cords: matte('#f8ded0', '#fff4e9', .4, .0013),
  star: plush.shorts,
};
const whiteStar = matte('#ffffff', '#ffffff', .31, .0016);

const shirts = new Map(SHIRT_COLORS.slice(1).map(({ id, hex }) => {
  const color = new Color(hex);
  const cords = matte(color.clone().lerp(new Color('#ffffff'), .22), hex, .4, .0013);
  return [id, {
    fabric: matte(color, hex, .43, .0018),
    trim: matte(color.clone().multiplyScalar(.82), hex, .4, .0018),
    cords,
    star: id === 'navy' || id === 'charcoal' ? whiteStar : plush.shorts,
  }] as const;
}));

export function shirtMaterials(color: ShirtColor) {
  return shirts.get(color) ?? whiteShirt;
}
