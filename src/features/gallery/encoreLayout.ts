import type { Barrier } from './types.ts';

export const encoreWall = { left: -7.845, right: -2.125, z: -5.845, end: -1.125 };
export const encoreSofa = { x: -5.64, z: -5.04, width: 3.18, depth: 1.22, height: 1.41 } satisfies Barrier;
export const encoreCushion = { offsetX: 0.66, y: 0.563, thickness: 0.25 };
export const encoreSeat = {
  x: encoreSofa.x + encoreCushion.offsetX,
  y: encoreCushion.y + encoreCushion.thickness / 2 - 0.22,
  z: encoreSofa.z + 0.44,
  yaw: -0.55,
};
export const encoreStandZ = encoreSofa.z + encoreSofa.depth / 2 + 0.45;

export function isNearEncoreSofa(x: number, z: number) {
  if (z < encoreSofa.z) return false;
  const dx = Math.max(0, Math.abs(x - encoreSofa.x) - encoreSofa.width / 2);
  const dz = Math.max(0, z - encoreSofa.z - encoreSofa.depth / 2);
  return Math.hypot(dx, dz) <= 1.15;
}

export const encoreMediaStand = { x: -4.59, z: -2.4, width: 1.04, depth: 0.66, height: 1.21 } satisfies Barrier;
export const encoreTVRotation = Math.atan2(encoreSofa.x - encoreMediaStand.x, encoreSofa.z - encoreMediaStand.z);
const across = Math.abs(Math.cos(encoreTVRotation));
const along = Math.abs(Math.sin(encoreTVRotation));

export const encoreMediaStandBarrier = {
  ...encoreMediaStand,
  width: encoreMediaStand.width * across + encoreMediaStand.depth * along,
  depth: encoreMediaStand.width * along + encoreMediaStand.depth * across,
} satisfies Barrier;
