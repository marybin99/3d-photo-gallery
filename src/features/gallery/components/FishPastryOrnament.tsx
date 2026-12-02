import { CatmullRomCurve3, MeshPhysicalMaterial, MeshStandardMaterial, SphereGeometry, TubeGeometry, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

type Point = [number, number, number];
type StitchPoint = [number, number];

const cushion = new SphereGeometry(1, 24, 16);
const strap = new RoundedBoxGeometry(1, 1, 1, 3, .16);

const crust = new MeshPhysicalMaterial({ color: '#d49e52', roughness: .96, sheen: .56, sheenColor: '#f3c884' });
const toastedEdge = new MeshPhysicalMaterial({ color: '#a66632', roughness: .95, sheen: .34, sheenColor: '#dda15b' });
const filling = new MeshPhysicalMaterial({ color: '#ebad64', roughness: .97, sheen: .47, sheenColor: '#ffd49a' });
const embroidery = new MeshStandardMaterial({ color: '#794422', roughness: .92 });
const faceThread = new MeshStandardMaterial({ color: '#36241b', roughness: .9 });
const blush = new MeshStandardMaterial({ color: '#db7f76', roughness: .95 });
const bronze = new MeshStandardMaterial({ color: '#754831', roughness: .41, metalness: .48 });
const strapThread = new MeshStandardMaterial({ color: '#f6ce88', roughness: .98 });

const bodyCenter = -.038;
const bodyWidth = .265;
const bodyHeight = .225;
const bodyDepth = .106;
const faceCenter: Point = [-.033, -.067, .091];
const faceSize: Point = [.128, .136, .044];

const body = cushion.clone();
const vertices = body.attributes.position;
for (let index = 0; index < vertices.count; index++) {
  const x = vertices.getX(index);
  vertices.setXYZ(index, bodyCenter + x * bodyWidth, vertices.getY(index) * bodyHeight * (1 - .12 * x), vertices.getZ(index) * bodyDepth);
}
body.computeVertexNormals();

function crustSurface(x: number, y: number) {
  const horizontal = (x - bodyCenter) / bodyWidth;
  const vertical = y / (bodyHeight * (1 - .12 * horizontal));
  return bodyDepth * Math.sqrt(Math.max(0, 1 - horizontal ** 2 - vertical ** 2));
}

function faceSurface(x: number, y: number) {
  const horizontal = x / faceSize[0];
  const vertical = y / faceSize[1];
  return faceCenter[2] + faceSize[2] * Math.sqrt(Math.max(0, 1 - horizontal ** 2 - vertical ** 2));
}

function stitchedLine(points: StitchPoint[], surface: (x: number, y: number) => number, radius: number) {
  return new TubeGeometry(new CatmullRomCurve3(points.map(([x, y]) => (
    new Vector3(x, y, surface(x, y) + radius * .55)
  ))), 14, radius, 6, false);
}

const crustStitch: StitchPoint[] = [[-.011, .149], [.013, .119], [.004, .102], [.014, .084], [-.005, .067]];
const crustScales = [-.106, -.034, .036].map((x, index) => stitchedLine(
  crustStitch.map(([px, py]) => [x + px, py + (index === 2 ? -.014 : 0)]), crustSurface, .0075,
));
const fishEye = stitchedLine([[-.226, .102], [-.208, .112], [-.189, .113]], crustSurface, .006);
const faceStitches = [
  [[-.071, .024], [-.047, .014], [-.024, .004]],
  [[-.074, .013], [-.049, .003], [-.027, -.006]],
  [[.030, .006], [.054, .005], [.077, .007]],
  [[.031, -.004], [.053, -.005], [.075, -.004]],
  [[-.037, -.056], [-.015, -.057], [.004, -.047], [.023, -.062], [.040, -.067]],
].map((points) => stitchedLine(points as StitchPoint[], faceSurface, .0048));
const fringe = stitchedLine([[-.041, .108], [-.035, .082], [-.018, .072], [-.014, .089], [.003, .072], [.021, .072], [.030, .088]],
  faceSurface, .006);

const tail: { at: Point; size: Point; tilt: number }[] = [
  { at: [.218, .031, -.006], size: [.095, .050, .057], tilt: .58 },
  { at: [.228, -.024, -.003], size: [.096, .051, .061], tilt: .08 },
  { at: [.200, -.085, -.009], size: [.084, .046, .056], tilt: -.61 },
];
const tailStitches = [
  [[.189, -.013], [.229, .007], [.258, .025]],
  [[.194, -.039], [.232, -.038], [.269, -.046]],
  [[.181, -.059], [.210, -.075], [.231, -.096]],
].map((points) => stitchedLine(points as StitchPoint[], () => .052, .006));

export default function FishPastryOrnament() {
  return (
    <group rotation={[0, .48, 0]}>
      <group name="fish-pastry-ornament" position={[0, 2.21, .62]} rotation={[-.26, -.27, -.11]} scale={.85}>
        <mesh position={[.024, .322, .008]} material={bronze}>
          <torusGeometry args={[.063, .011, 10, 28]} />
        </mesh>
        <mesh position={[.022, .226, .008]} scale={[.058, .088, .032]} rotation={[0, 0, -.12]} geometry={strap} material={toastedEdge} />
        {[-.016, 0, .016].map((x) => (
          <mesh key={x} position={[.022 + x, .237, .025]} scale={[.004, .055, .003]} rotation={[0, 0, -.12]} geometry={strap} material={strapThread} />
        ))}
        {tail.map(({ at, size, tilt }) => (
          <mesh key={at[1]} position={at} scale={size} rotation={[0, 0, tilt]} geometry={cushion} material={crust} />
        ))}
        {tailStitches.map((geometry) => <mesh key={geometry.uuid} geometry={geometry} material={embroidery} />)}
        <mesh position={[.042, .173, -.016]} scale={[.103, .081, .063]} rotation={[0, 0, -.37]} geometry={cushion} material={crust} />
        <mesh position={[.136, .148, -.025]} scale={[.077, .058, .061]} rotation={[0, 0, -.56]} geometry={cushion} material={crust} />
        <mesh position={[-.295, -.02, -.011]} scale={[.026, .044, .040]} geometry={cushion} material={toastedEdge} />
        <mesh geometry={body} material={crust} castShadow />
        {crustScales.map((geometry) => <mesh key={geometry.uuid} geometry={geometry} material={embroidery} />)}
        <mesh geometry={fishEye} material={embroidery} />
        <mesh position={[-.205, .072, crustSurface(-.205, .072)]} scale={[.023, .013, .006]} geometry={cushion} material={blush} />
        <mesh position={[-.033, -.066, .087]} scale={[.143, .153, .037]} geometry={cushion} material={toastedEdge} />
        <mesh position={faceCenter} scale={faceSize} geometry={cushion} material={filling} />
        <mesh geometry={fringe} position={[faceCenter[0], faceCenter[1], 0]} material={embroidery} />
        {faceStitches.map((geometry) => (
          <mesh key={geometry.uuid} position={[faceCenter[0], faceCenter[1], 0]} geometry={geometry} material={faceThread} />
        ))}
        {[-1, 1].map((side) => (
          <mesh key={side} position={[faceCenter[0] + side * .088, faceCenter[1] - .034, faceSurface(side * .088, -.034)]}
            scale={[.022, .012, .006]} geometry={cushion} material={blush} />
        ))}
      </group>
    </group>
  );
}
