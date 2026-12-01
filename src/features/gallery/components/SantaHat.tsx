import {
  BufferGeometry,
  CatmullRomCurve3,
  Float32BufferAttribute,
  LatheGeometry,
  SphereGeometry,
  SplineCurve,
  Vector2,
  Vector3,
} from 'three';
import type { Hairstyle } from '../avatar';
import { plush } from './avatarMaterials';
import { santaHatFit } from './headwearFit';

const brim = new LatheGeometry(
  new SplineCurve([
    new Vector2(.416, -.055),
    new Vector2(.484, -.058),
    new Vector2(.52, -.03),
    new Vector2(.524, .02),
    new Vector2(.498, .057),
    new Vector2(.436, .061),
    new Vector2(.413, .022),
    new Vector2(.416, -.055),
  ]).getPoints(28),
  48,
);
const pompom = new SphereGeometry(1, 26, 18);

function createCap() {
  const centerline = new CatmullRomCurve3([
    new Vector3(0, -.025, 0),
    new Vector3(-.01, .11, .012),
    new Vector3(-.035, .25, .02),
    new Vector3(-.091, .39, .02),
    new Vector3(-.209, .48, .01),
    new Vector3(-.356, .45, -.015),
    new Vector3(-.468, .363, -.028),
    new Vector3(-.545, .273, -.035),
  ]);
  const radii = new SplineCurve([
    new Vector2(.49, .411),
    new Vector2(.452, .384),
    new Vector2(.369, .315),
    new Vector2(.266, .224),
    new Vector2(.19, .152),
    new Vector2(.119, .095),
    new Vector2(.065, .058),
    new Vector2(.014, .014),
  ]);

  const rows = 36;
  const sides = 48;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    const center = centerline.getPoint(t);
    const tangent = centerline.getTangent(t);
    const cross = new Vector2(tangent.y, -tangent.x).normalize();
    const radius = radii.getPoint(t);
    for (let side = 0; side < sides; side++) {
      const turn = side / sides * Math.PI * 2;
      const lateral = Math.cos(turn) * radius.x;
      positions.push(
        center.x + cross.x * lateral,
        center.y + cross.y * lateral,
        center.z + Math.sin(turn) * radius.y,
      );
      uvs.push(side / sides, t);
      if (row === rows) continue;
      const a = row * sides + side;
      const b = row * sides + (side + 1) % sides;
      indices.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const cap = createCap();

export default function SantaHat({ hair }: { hair: Hairstyle }) {
  const { position, rotation, scale } = santaHatFit(hair);
  return (
    <group name="santa-hat" position={position} rotation={rotation} scale={scale}>
      <mesh scale={[1, .63, 1]} castShadow>
        <primitive object={cap} attach="geometry" />
        <primitive object={plush.hatRed} attach="material" />
      </mesh>
      <mesh scale={[1, .83, .855]} castShadow>
        <primitive object={brim} attach="geometry" />
        <primitive object={plush.hatFur} attach="material" />
      </mesh>
      <mesh position={[-.545, .173, -.035]} scale={[.07, .07, .069]} castShadow>
        <primitive object={pompom} attach="geometry" />
        <primitive object={plush.hatFur} attach="material" />
      </mesh>
    </group>
  );
}
