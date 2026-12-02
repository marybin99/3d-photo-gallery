import type { Barrier } from './types.ts';

export const encoreWall = { left: -7.845, right: -2.125, z: -5.845, end: -1.125 };
export const encoreSofa = { x: -5.64, z: -5.04, width: 3.18, depth: 1.22, height: 1.41 } satisfies Barrier;
export const encoreMediaStand = { x: -4.59, z: -2.4, width: 1.04, depth: 0.66, height: 1.21 } satisfies Barrier;
export const encoreTVRotation = Math.atan2(encoreSofa.x - encoreMediaStand.x, encoreSofa.z - encoreMediaStand.z);
const across = Math.abs(Math.cos(encoreTVRotation));
const along = Math.abs(Math.sin(encoreTVRotation));

export const encoreMediaStandBarrier = {
  ...encoreMediaStand,
  width: encoreMediaStand.width * across + encoreMediaStand.depth * along,
  depth: encoreMediaStand.width * along + encoreMediaStand.depth * across,
} satisfies Barrier;
