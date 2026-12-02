import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Ray, Vector3 } from 'three'
import { followCameraPosition, CAMERA_LOOK_HEIGHT, galleryPhotoFieldOfView, galleryPhotoFrame } from '../src/features/gallery/camera.ts'
import { SPAWN, obstacles, areaAt, canStand } from '../src/features/gallery/layout.ts'

test('initial lobby view has full camera distance without wall compression',()=>{
  const position=new Vector3(...followCameraPosition(SPAWN))
  const lookAt=new Vector3(SPAWN.x,CAMERA_LOOK_HEIGHT,SPAWN.z)
  const distance=position.distanceTo(lookAt)
  assert.ok(distance>4.8)
  assert.equal(areaAt(SPAWN.x,SPAWN.z).id,'LOBBY')
  assert.ok(canStand(SPAWN.x,SPAWN.z))
  const ray=new Ray(lookAt,position.clone().sub(lookAt).normalize())
  for(const wall of obstacles){
    const box=new Box3(
      new Vector3(wall.x-wall.width/2-.2,0,wall.z-wall.depth/2-.2),
      new Vector3(wall.x+wall.width/2+.2,(wall.height??4.8)+.2,wall.z+wall.depth/2+.2),
    )
    const hit=ray.intersectBox(box,new Vector3())
    assert.ok(!hit || hit.distanceTo(lookAt)>distance+.15,'Starting camera must clear all collision bounds')
  }
})

test('photo framing uses a square with room for controls on portrait and landscape screens', () => {
  const portrait = galleryPhotoFrame(390, 740)
  assert.equal(portrait.side, 366)
  assert.equal(portrait.x + portrait.side / 2, 390 / 2)
  assert.ok(portrait.y + portrait.side <= 740 - 200)

  const landscape = galleryPhotoFrame(740, 390)
  assert.ok(landscape.x + landscape.side < 740 - 740 * .33)
  assert.ok(landscape.y + landscape.side <= 390 - 12)

  for (const [height, frame] of [[740, portrait], [390, landscape]] as const) {
    const fov = galleryPhotoFieldOfView(height, frame.side)
    const squareFov = 2 * Math.atan(Math.tan(fov * Math.PI / 360) * frame.side / height) * 180 / Math.PI
    assert.ok(Math.abs(squareFov - 39) < 1e-8)
  }
})
