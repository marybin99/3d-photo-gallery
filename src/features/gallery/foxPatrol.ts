import { MathUtils } from 'three';
import type { FoxWaypoint } from './foxRoute.ts';
import { canStand, overlapsBarrier, PLAYER_RADIUS } from './layout.ts';
import type { GalleryLayout } from './types.ts';

type Point = Pick<FoxWaypoint, 'x' | 'z'>;
type Detour = { visitor: Point; path: Point[]; next: number };

export const FOX_PACE = 1.45;
export const FOX_BODY_SIZE = 0.76;

const WALL_CLEARANCE = FOX_BODY_SIZE / Math.SQRT2;
const VISITOR_CLEARANCE = WALL_CLEARANCE + PLAYER_RADIUS;
const DETOUR_RADIUS = 1.06;
const LOOK_AHEAD = 1.65;
const ROUTE_SAMPLES = 8;
const SAMPLE_STEP = 0.09;

function distance(from: Point, to: Point) {
  return Math.hypot(to.x - from.x, to.z - from.z);
}

function touchesVisitor(at: Point, visitor: Point, radius = PLAYER_RADIUS) {
  return overlapsBarrier(visitor.x, visitor.z, {
    ...at,
    width: FOX_BODY_SIZE,
    depth: FOX_BODY_SIZE,
  }, radius);
}

function visitorGap(at: Point, visitor: Point) {
  const x = Math.abs(visitor.x - at.x) - FOX_BODY_SIZE / 2;
  const z = Math.abs(visitor.z - at.z) - FOX_BODY_SIZE / 2;
  return Math.hypot(Math.max(0, x), Math.max(0, z)) + Math.min(0, Math.max(x, z));
}

function clearsVisitor(from: Point, to: Point, visitor: Point, radius = PLAYER_RADIUS) {
  // Room navigation can teleport the visitor onto the fox. Let it step out.
  return !touchesVisitor(to, visitor, radius)
    || (touchesVisitor(from, visitor, radius) && visitorGap(to, visitor) > visitorGap(from, visitor));
}

function pathIsClear(from: Point, to: Point, visitor: Point, layout: GalleryLayout) {
  const steps = Math.max(1, Math.ceil(distance(from, to) / SAMPLE_STEP));
  const radius = PLAYER_RADIUS + SAMPLE_STEP / 2;
  if (touchesVisitor(from, visitor, radius)) {
    const first = { x: MathUtils.lerp(from.x, to.x, 1e-4), z: MathUtils.lerp(from.z, to.z, 1e-4) };
    if (!clearsVisitor(from, first, visitor, radius)) return false;
  }
  let previous = from;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const point = { x: MathUtils.lerp(from.x, to.x, t), z: MathUtils.lerp(from.z, to.z, t) };
    // Add half the sample spacing so a corner cannot slip between samples.
    if (!canStand(point.x, point.z, WALL_CLEARANCE + SAMPLE_STEP / 2, layout)
      || !clearsVisitor(previous, point, visitor, radius)) {
      return false;
    }
    previous = point;
  }
  return true;
}

function visitorAhead(from: Point, target: Point, visitor: Point) {
  const length = distance(from, target);
  if (length < 1e-7) return touchesVisitor(from, visitor);
  const x = (target.x - from.x) / length;
  const z = (target.z - from.z) / length;
  const along = (visitor.x - from.x) * x + (visitor.z - from.z) * z;
  const ahead = MathUtils.clamp(along, 0, Math.min(length, LOOK_AHEAD));
  return Math.hypot(visitor.x - from.x - x * ahead, visitor.z - from.z - z * ahead) < VISITOR_CLEARANCE + 0.1;
}

function planDetour(from: Point, target: Point, following: Point, visitor: Point, layout: GalleryLayout) {
  const targetBlocked = touchesVisitor(target, visitor, PLAYER_RADIUS + SAMPLE_STEP / 2);
  if (!targetBlocked && pathIsClear(from, target, visitor, layout)) return [target];

  const heading = Math.atan2(from.z - visitor.z, from.x - visitor.x);
  const ring = Array.from({ length: ROUTE_SAMPLES }, (_, index) => {
    const angle = heading + index * 2 * Math.PI / ROUTE_SAMPLES;
    return { x: visitor.x + DETOUR_RADIUS * Math.cos(angle), z: visitor.z + DETOUR_RADIUS * Math.sin(angle) };
  });
  const ringEdges = ring.map((point, i) => pathIsClear(point, ring[(i + 1) % ring.length], visitor, layout));
  const exits = ring.map((point) => pathIsClear(point, targetBlocked ? following : target, visitor, layout));
  let best: Point[] = [];
  let bestCost = Infinity;

  for (const [entry, point] of ring.entries()) {
    if (!pathIsClear(from, point, visitor, layout)) continue;
    for (const direction of [1, -1]) {
      let last = entry;
      let traveled = distance(from, point);
      const path = [point];
      for (let steps = 0; steps < ring.length; steps++) {
        // If the visitor is on a waypoint, pass nearby and favor the next leg.
        if (exits[last]) {
          const exit = ring[last];
          const cost = traveled + (targetBlocked
            ? distance(exit, target) + distance(exit, following)
            : distance(exit, target));
          if (cost < bestCost) {
            bestCost = cost;
            best = targetBlocked ? [...path] : [...path, target];
          }
        }
        const next = (last + direction + ring.length) % ring.length;
        if (!ringEdges[direction === 1 ? last : next] || steps === ring.length - 1) break;
        traveled += distance(ring[last], ring[next]);
        path.push(ring[next]);
        last = next;
      }
    }
  }
  return best;
}

export function createFoxPatrol(route: FoxWaypoint[]) {
  return { route, next: 1, wait: route[0].pause ?? 0, speed: 0, detour: null as Detour | null };
}

export function stepFoxPatrol(
  state: ReturnType<typeof createFoxPatrol>,
  from: Point,
  visitor: Point,
  layout: GalleryLayout,
  delta: number,
): Point {
  if (state.wait > 0) {
    state.wait -= delta;
    return from;
  }

  const waypoint = state.route[state.next];
  const following = state.route[(state.next + 1) % state.route.length];
  if (state.detour && distance(state.detour.visitor, visitor) > 0.12
    && (!state.detour.path.length || visitorAhead(from, state.detour.path[state.detour.next], visitor))) {
    state.detour = null;
  }
  if (!state.detour && visitorAhead(from, waypoint, visitor)) {
    state.detour = {
      visitor: { x: visitor.x, z: visitor.z },
      path: planDetour(from, waypoint, following, visitor, layout),
      next: 0,
    };
  }

  const detour = state.detour;
  const target = detour?.path[detour.next] ?? waypoint;
  const remaining = distance(from, target);
  const finalStep = !detour || detour.next >= detour.path.length - 1;
  const pace = finalStep && waypoint.pause
    ? Math.min(FOX_PACE, Math.sqrt(4.4 * remaining))
    : FOX_PACE;
  state.speed = MathUtils.damp(state.speed, pace, 5, delta);
  const step = Math.min(remaining, state.speed * delta);
  const progress = remaining > 0 ? step / remaining : 1;
  const next = { x: MathUtils.lerp(from.x, target.x, progress), z: MathUtils.lerp(from.z, target.z, progress) };

  if (!canStand(next.x, next.z, WALL_CLEARANCE, layout) || !clearsVisitor(from, next, visitor)) {
    state.speed = 0;
    if (detour?.path.length) state.detour = null;
    return from;
  }
  if (step === remaining) {
    if (detour && !finalStep) {
      detour.next++;
    } else {
      state.next = (state.next + 1) % state.route.length;
      state.wait = waypoint.pause ?? 0;
      state.detour = null;
      if (state.wait > 0) state.speed = 0;
    }
  }
  return next;
}
