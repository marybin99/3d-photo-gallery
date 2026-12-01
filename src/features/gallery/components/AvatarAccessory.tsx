import {
  CatmullRomCurve3,
  Color,
  Euler,
  ExtrudeGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  MathUtils,
  Mesh,
  MeshPhysicalMaterial,
  Shape,
  SphereGeometry,
  SplineCurve,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';
import type { Accessory, Hairstyle } from '../avatar';
import { hairGeometryFor, hairOffsetY } from './AvatarHair';
import { plush } from './avatarMaterials';
import { capLetteringMaterial } from './capLettering';
import { baseballCapBandDrop, baseballCapFit } from './headwearFit';
import SantaHat from './SantaHat';

function capShell(profile: Vector2[], segments: number) {
  const geometry = new LatheGeometry(new SplineCurve(profile).getPoints(segments), 56);
  const vertices = geometry.getAttribute('position');
  for (let i = 0; i < vertices.count; i++) {
    const y = vertices.getY(i);
    const z = vertices.getZ(i) * .92;
    const bandWeight = 1 - MathUtils.smoothstep(y, -.081, .13);
    vertices.setXYZ(i, vertices.getX(i), y - bandWeight * baseballCapBandDrop(z), z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

const crown = capShell([
  new Vector2(0, -.084),
  new Vector2(.46, -.084),
  new Vector2(.524, -.068),
  new Vector2(.536, -.019),
  new Vector2(.515, .086),
  new Vector2(.456, .174),
  new Vector2(.365, .241),
  new Vector2(.211, .283),
  new Vector2(0, .295),
], 44);
const capBand = capShell([
  new Vector2(.467, -.085),
  new Vector2(.519, -.079),
  new Vector2(.531, -.066),
  new Vector2(.535, -.054),
  new Vector2(.519, -.052),
], 14);
const sphere = new SphereGeometry(1, 20, 12);
const billOutline = new Shape();
billOutline.moveTo(-.38, -.24);
billOutline.bezierCurveTo(-.49, -.43, -.453, -.595, -.334, -.689);
billOutline.bezierCurveTo(-.196, -.821, .196, -.821, .334, -.689);
billOutline.bezierCurveTo(.453, -.595, .49, -.43, .38, -.24);
billOutline.lineTo(-.38, -.24);
const billBlank = new ExtrudeGeometry(billOutline, {
  depth: .015, bevelSize: .021, bevelThickness: .01, bevelSegments: 4, curveSegments: 18,
});
const bill = new TessellateModifier(.038, 10).modify(billBlank);
billBlank.dispose();
const { position: billPositions, normal: billNormals } = bill.attributes;
const billCurveRadius = .72;
const billNormal = new Vector3();
for (let i = 0; i < billPositions.count; i++) {
  const lateral = billPositions.getX(i);
  const transition = MathUtils.clamp((-billPositions.getY(i) - .42) / .3, 0, 1);
  const forward = transition ** 2 * (3 - 2 * transition);
  const radiusDepth = Math.sqrt(billCurveRadius ** 2 - lateral ** 2);
  const flat = .24 * lateral ** 2;
  const arc = billCurveRadius - radiusDepth;
  // Keep the curve shallow at the crown seam and bend the outer corners down toward the tip.
  billPositions.setZ(i, billPositions.getZ(i) + MathUtils.lerp(flat, arc, forward));
  const slopeX = MathUtils.lerp(.48 * lateral, lateral / radiusDepth, forward);
  const slopeY = -(arc - flat) * 6 * transition * (1 - transition) / .3;
  billNormal.fromBufferAttribute(billNormals, i);
  billNormal.set(billNormal.x - billNormal.z * slopeX, billNormal.y - billNormal.z * slopeY, billNormal.z).normalize();
  billNormals.setXYZ(i, billNormal.x, billNormal.y, billNormal.z);
}

const lettering = new DecalGeometry(
  new Mesh(crown, plush.cap),
  new Vector3(0, .139, -.402),
  new Euler(0, Math.PI, 0),
  new Vector3(.715, .155, .34),
);

function BaseballCap({ hair }: { hair: Hairstyle }) {
  const { position, rotation, scale } = baseballCapFit(hair);
  const wordmark = capLetteringMaterial();
  return (
    <group name="baseball-cap" position={position} rotation={rotation} scale={scale}>
      <mesh geometry={crown} material={plush.cap} castShadow />
      <mesh geometry={capBand} material={plush.capTrim} castShadow />
      <mesh geometry={bill} material={plush.cap} rotation={[1.49, 0, 0]} castShadow />
      <mesh geometry={sphere} material={plush.capTrim} position={[0, .293, 0]} scale={[.061, .022, .047]} castShadow />
      {wordmark && <mesh name="cap-lettering" geometry={lettering} material={wordmark} />}
      <Sunglasses placement="cap" />
    </group>
  );
}

const frame = new MeshPhysicalMaterial({ color: '#161618', roughness: .27, clearcoat: .58 });
const lens = new MeshPhysicalMaterial({
  vertexColors: true,
  roughness: .24,
  clearcoat: .64,
  clearcoatRoughness: .22,
});
const rivet = new MeshPhysicalMaterial({ color: '#aca5a0', roughness: .33, metalness: .43 });

const rimOutline = new Shape();
rimOutline.moveTo(-.127, .034);
rimOutline.bezierCurveTo(-.134, .067, -.087, .079, -.025, .081);
rimOutline.bezierCurveTo(.037, .084, .093, .088, .122, .089);
rimOutline.bezierCurveTo(.144, .089, .148, .074, .143, .053);
rimOutline.bezierCurveTo(.136, .006, .125, -.064, .096, -.078);
rimOutline.bezierCurveTo(.063, -.092, .005, -.091, -.043, -.084);
rimOutline.bezierCurveTo(-.095, -.077, -.109, -.037, -.127, .034);

function scaledOutline(width: number, height: number) {
  return new Shape(rimOutline.getPoints(10).map(({ x, y }) => new Vector2(x * width, y * height - .006)));
}

rimOutline.holes.push(scaledOutline(.86, .79));
const rimShape = new ExtrudeGeometry(rimOutline, {
  depth: .021, bevelThickness: .005, bevelSize: .005, bevelSegments: 3, curveSegments: 10,
});
const lensShape = new ExtrudeGeometry(scaledOutline(.92, .85), {
  depth: .008, bevelThickness: .003, bevelSize: .003, bevelSegments: 2, curveSegments: 10,
});
const lensPositions = lensShape.getAttribute('position');
const lensColors = new Float32Array(lensPositions.count * 3);
const tintTop = new Color('#222227');
const tintBottom = new Color('#46434a');
const tint = new Color();
for (let i = 0; i < lensPositions.count; i++) {
  tint.copy(tintTop).lerp(tintBottom, (.077 - lensPositions.getY(i)) / .164);
  tint.toArray(lensColors, i * 3);
}
lensShape.setAttribute('color', new Float32BufferAttribute(lensColors, 3));

const bridge = new TubeGeometry(new CatmullRomCurve3([
  new Vector3(-.038, .03, .01),
  new Vector3(0, .042, .003),
  new Vector3(.038, .03, .01),
]), 16, .012, 8);
const lensCenterX = .155;
const lensCenterZ = .018;
const lensYaw = .24;
const lensRoll = .035;
const sides = [-1, 1].map((side) => ({
  side,
  temple: new TubeGeometry(new CatmullRomCurve3([
    new Vector3(side * .281, .048, .061),
    new Vector3(side * .352, .041, .101),
    new Vector3(side * .447, .012, .22),
    new Vector3(side * .486, -.012, .388),
    new Vector3(side * .487, -.052, .445),
  ]), 22, .011, 8),
  raisedTemple: new TubeGeometry(new CatmullRomCurve3([
    new Vector3(side * .281, .048, .061),
    new Vector3(side * .309, .064, .122),
    new Vector3(side * .316, .101, .206),
    new Vector3(side * .298, .143, .303),
    new Vector3(side * .28, .158, .354),
  ]), 20, .009, 8),
}));

const lensSilhouette = rimOutline.getPoints(4).map(({ x, y }) => {
  const widenedX = 1.07 * x;
  const raisedY = 1.08 * y;
  return new Vector2(
    lensCenterX + Math.cos(lensYaw) * (widenedX * Math.cos(lensRoll) - raisedY * Math.sin(lensRoll)),
    widenedX * Math.sin(lensRoll) + raisedY * Math.cos(lensRoll),
  );
});
// Shape curves repeat the first point at the end.
lensSilhouette.pop();
const lensEdges = lensSilhouette.map((start, i) => {
  const end = lensSilhouette[(i + 1) % lensSilhouette.length];
  return { start, dx: end.x - start.x, dy: end.y - start.y };
});

type RaisedFit = { position: [number, number, number]; rotation: [number, number, number] };
const raisedFits = new Map<Hairstyle, RaisedFit>();

function fitRaisedSunglasses(hair: Hairstyle) {
  const cached = raisedFits.get(hair);
  if (cached) return cached;

  const originZ = -.43;
  const positions = hairGeometryFor(hair).getAttribute('position');
  const preferredHeight = .736;
  let best: RaisedFit = { position: [0, preferredHeight, -.54], rotation: [.68, 0, 0] };
  let bestScore = Infinity;

  // Fit the back of the frames to the frontmost hair within the projected lenses.
  const heights = [.646, .672, .698, .724];
  const angles = [.56, .68, .8, .92];
  const poses = heights.flatMap((height) => angles.map((pitch) => ({ height, pitch })));
  for (const { height, pitch } of poses) {
    const sin = Math.sin(pitch);
    const cos = Math.cos(pitch);
    const contacts = new Float64Array(12).fill(Infinity);
    let nearest = Infinity;
    for (let i = 0; i < positions.count; i++) {
      const signedX = positions.getX(i);
      const x = Math.abs(signedX);
      if (x > .315) continue;
      const offsetY = positions.getY(i) + hairOffsetY - height;
      const offsetZ = positions.getZ(i) - originZ;
      const y = cos * offsetY + sin * offsetZ;
      if (y < -.098 || y > .105) continue;

      const overLens = lensEdges.every(({ start, dx, dy }) => dx * (y - start.y) <= dy * (x - start.x));
      const overBridge = x <= .046 && y >= .013 && y <= .06;
      if (!overLens && !overBridge) continue;

      const frameBack = overLens ? lensCenterZ + (x - lensCenterX) * Math.tan(lensYaw) + .029 : .023;
      const available = cos * offsetZ - sin * offsetY - frameBack;
      nearest = Math.min(nearest, available);
      if (overLens) {
        const band = y < -.026 ? 0 : y < .037 ? 1 : 2;
        const region = band * 2 + Number(x > lensCenterX) + 6 * Number(signedX > 0);
        contacts[region] = Math.min(contacts[region], available);
      }
    }
    if (!Number.isFinite(nearest)) continue;

    const distance = nearest - .007;
    const fittedHeight = height - sin * distance;
    const averageGap = contacts.reduce((total, depth) => total + (Number.isFinite(depth) ? depth - nearest : .1), 0) / contacts.length;
    const score = averageGap + .38 * Math.abs(fittedHeight - preferredHeight);
    if (score >= bestScore) continue;
    bestScore = score;
    best = {
      position: [0, fittedHeight, originZ + cos * distance],
      rotation: [pitch, 0, 0],
    };
  }
  raisedFits.set(hair, best);
  return best;
}

const glassesPlacement = {
  face: { name: 'sunglasses', position: [0, .354, -.44], rotation: [0, 0, 0] },
  cap: { name: 'sunglasses-on-cap', position: [0, .052, -.536], rotation: [.25, 0, -.035] },
} as const;

function Sunglasses(props: { placement: 'face' | 'cap' } | { placement: 'head'; hair: Hairstyle }) {
  const { placement } = props;
  const fit = placement === 'head'
    ? { name: 'sunglasses-on-head', ...fitRaisedSunglasses(props.hair) }
    : glassesPlacement[placement];
  return (
    <group {...fit}>
      <mesh geometry={bridge} material={frame} castShadow />
      {sides.map(({ side, temple, raisedTemple }) => (
        <group key={side}>
          <group position={[side * lensCenterX, 0, lensCenterZ]} rotation={[0, -side * lensYaw, side * lensRoll]}>
            <group scale={[side, 1, 1]}>
              <mesh geometry={rimShape} material={frame} castShadow />
              <mesh geometry={lensShape} material={lens} position={[0, 0, .008]} />
              <mesh geometry={sphere} material={rivet} position={[.129, .058, -.003]} scale={[.009, .0035, .002]} />
            </group>
          </group>
          <mesh geometry={placement === 'head' ? raisedTemple : temple} material={frame} castShadow />
        </group>
      ))}
    </group>
  );
}

export default function AvatarAccessory({ accessory, hair }: { accessory: Accessory; hair: Hairstyle }) {
  switch (accessory) {
    case 'cap-and-sunglasses':
      return <BaseballCap hair={hair} />;
    case 'sunglasses':
      return <Sunglasses placement="face" />;
    case 'sunglasses-on-head':
      return <Sunglasses placement="head" hair={hair} />;
    case 'santa-hat':
      return <SantaHat hair={hair} />;
    case 'none':
      return null;
  }
}
