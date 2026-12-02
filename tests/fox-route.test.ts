import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { areaAt, canStand, createGalleryLayout, moveAndSlide, overlapsBarrier } from '../src/features/gallery/layout.ts';
import { createFoxRoute } from '../src/features/gallery/foxRoute.ts';
import { createFoxPatrol, FOX_BODY_SIZE, stepFoxPatrol } from '../src/features/gallery/foxPatrol.ts';
import { companionViewObstacles, petTargetScore } from '../src/features/gallery/companionInteraction.ts';

test('the fox loop visits every accessible area and clears obstacles between waypoints', () => {
  const allRooms = Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
  const layouts = [
    createGalleryLayout([]),
    createGalleryLayout([], ['A', 'B', 'C']),
    createGalleryLayout(['D', 'F', 'Z'], ['A', 'F']),
    createGalleryLayout(allRooms),
    createGalleryLayout(allRooms, allRooms),
    createGalleryLayout(allRooms, allRooms.slice(0, -1)),
  ];

  for (const layout of layouts) {
    const route = createFoxRoute(layout);
    const visited = new Set<string>();
    for (const [index, from] of route.entries()) {
      const to = route[(index + 1) % route.length];
      const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.08);
      for (let step = 0; step <= steps; step++) {
        const fraction = step / steps;
        const x = from.x + (to.x - from.x) * fraction;
        const z = from.z + (to.z - from.z) * fraction;
        assert.ok(canStand(x, z, 0.95, layout), `Fox route has an obstacle at (${x}, ${z})`);
        visited.add(areaAt(x, z, layout).id);
      }
    }
    assert.deepEqual(
      visited,
      new Set(layout.areas.map(({ id }) => id).filter((id) => !layout.closedRoomIds.includes(id))),
    );
  }
});

test('the visitor stops at the fox during a fast move and can then walk around it', () => {
  const layout = createGalleryLayout([]);
  const fox = { x: 1.35, z: 1.75, width: 0.76, depth: 0.76 };
  const blocked = moveAndSlide(fox.x, 4.5, 0, -5, undefined, layout, fox);
  assert.ok(blocked.z > fox.z && blocked.z - fox.z < 0.75);
  assert.ok(canStand(blocked.x, blocked.z, undefined, layout, fox));

  const side = moveAndSlide(blocked.x, blocked.z, 1.2, 0, undefined, layout, fox);
  const around = moveAndSlide(side.x, side.z, 0, -2, undefined, layout, fox);
  assert.ok(around.z < fox.z);
});

test('the fox walks around a stationary visitor and rejoins its original route', () => {
  const layout = createGalleryLayout([]);
  const route = [{ x: 0, z: 1 }, { x: 0, z: 7.25, pause: 0.55 }, { x: 4.9, z: 6.15 }];
  for (const visitor of [{ x: 0, z: 4.1 }, { x: -0.5, z: 5.375 }]) {
    const patrol = createFoxPatrol(route);
    let fox = route[0];
    let deviation = 0;
    for (let frame = 0; frame < 600 && patrol.next === 1; frame++) {
      fox = stepFoxPatrol(patrol, fox, visitor, layout, 1 / 60);
      deviation = Math.max(deviation, Math.abs(fox.x));
      assert.ok(!overlapsBarrier(visitor.x, visitor.z, { ...fox, width: FOX_BODY_SIZE, depth: FOX_BODY_SIZE }));
    }
    assert.ok(deviation > 0.15);
    assert.equal(patrol.next, 2);
    assert.deepEqual(fox, { x: 0, z: 7.25 });
    assert.equal(patrol.wait, 0.55);
  }
});

test('the fox goes around a visitor standing at a doorway waypoint and continues into the room', () => {
  const layout = createGalleryLayout([]);
  const route = [{ x: 0, z: 1 }, { x: -9.5, z: 1 }, { x: -12.2, z: -2.3 }];
  const visitor = route[1];
  const patrol = createFoxPatrol(route);
  let fox = route[0];
  for (let frame = 0; frame < 900 && patrol.next !== 0; frame++) {
    fox = stepFoxPatrol(patrol, fox, visitor, layout, 1 / 60);
    assert.ok(canStand(fox.x, fox.z, FOX_BODY_SIZE / Math.SQRT2, layout));
    assert.ok(!overlapsBarrier(visitor.x, visitor.z, { ...fox, width: FOX_BODY_SIZE, depth: FOX_BODY_SIZE }));
  }
  assert.equal(patrol.next, 0);
  assert.deepEqual(fox, route[2]);
});

test('the fox can detour when the visitor is already very close to its next step', () => {
  const layout = createGalleryLayout([]);
  const lobbyRoute = [{ x: 0, z: 7.25 }, { x: 4.9, z: 6.15 }, { x: 5.6, z: 1.4 }];
  const roomRoute = [{ x: -9.5, z: 1 }, { x: -12.2, z: -2.3 }, { x: -17, z: -1.5 }];
  const cases = [
    { route: lobbyRoute, visitor: lobbyRoute[0] },
    { route: lobbyRoute, visitor: { x: 0.735, z: 7.085 } },
    { route: roomRoute, visitor: { x: -9.905, z: 0.505 } },
  ];
  for (const { route, visitor } of cases) {
    const patrol = createFoxPatrol(route);
    let fox = route[0];
    const overlaps = () => overlapsBarrier(visitor.x, visitor.z, { ...fox, width: FOX_BODY_SIZE, depth: FOX_BODY_SIZE });
    let cleared = !overlaps();
    for (let frame = 0; frame < 600 && patrol.next === 1; frame++) {
      fox = stepFoxPatrol(patrol, fox, visitor, layout, 1 / 60);
      if (cleared) assert.ok(!overlaps());
      cleared ||= !overlaps();
    }
    assert.equal(cleared, true);
    assert.deepEqual(fox, route[1]);
  }
});

test('a distant fox can be petted in view but walls, closed doors and the viewport block interaction', () => {
  const camera = new PerspectiveCamera(64, 1, 0.1, 100);
  const obstacles = companionViewObstacles(createGalleryLayout([]));
  const target = new Vector3(0, 0.46, -3);
  camera.position.set(0, 2, 7);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  assert.ok(petTargetScore(camera, target, obstacles) < 0.001);
  assert.equal(petTargetScore(camera, new Vector3(0, 0.46, 8), obstacles), Infinity);
  assert.equal(petTargetScore(camera, new Vector3(7, 0.46, 5), obstacles), Infinity);

  for (const z of [1, -2]) {
    camera.position.set(-5, 2, z);
    target.set(-13, 0.46, z);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    assert.equal(Number.isFinite(petTargetScore(camera, target, obstacles)), z === 1);
    assert.equal(petTargetScore(camera, target, companionViewObstacles(createGalleryLayout([], ['A']))), Infinity);
  }
});
