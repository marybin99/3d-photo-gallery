import { useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Euler, Group, LatheGeometry, MathUtils, QuadraticBezierCurve3, Quaternion, Shape, SphereGeometry, SplineCurve, TubeGeometry, Vector2, Vector3, type BufferGeometry, type MeshStandardMaterial, type QuaternionTuple } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { DEFAULT_AVATAR, type AvatarChoice, type EyeStyle } from '../avatar';
import type { CharacterMotion } from '../types';
import { photoPoses, type PhotoPose } from '../photoPoses';
import AvatarAccessory from './AvatarAccessory';
import AvatarHair from './AvatarHair';
import { plush, shirtMaterials } from './avatarMaterials';

type Point = [number, number, number];

const sphere = new SphereGeometry(1, 32, 24);

function sculpt(geometry: BufferGeometry, profile: (x: number, y: number, z: number) => Point) {
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    positions.setXYZ(i, ...profile(positions.getX(i), positions.getY(i), positions.getZ(i)));
  }
  geometry.computeVertexNormals();
  return geometry;
}

function signedPower(value: number, exponent: number) {
  return Math.sign(value) * Math.abs(value) ** exponent;
}

const face = sculpt(new SphereGeometry(1, 56, 36), (x, y, z) => {
  const jawTaper = MathUtils.smoothstep(-y, .14, .84) * .038;
  const cheek = 1 - .11 * y - .05 * y ** 2 - jawTaper;
  return [
    signedPower(x, .72) * cheek,
    signedPower(y, .49),
    signedPower(z, .79) * (1 + .075 * y),
  ];
});

function taperedBox(segments: number, radius: number, widthSlope: number, depthSlope: number) {
  const geometry = new RoundedBoxGeometry(2, 2, 2, segments, radius);
  const { position, normal } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const width = 1 + widthSlope * y;
    const depth = 1 + depthSlope * y;
    position.setXYZ(i, x * width, y, z * depth);
    const nx = normal.getX(i) / width;
    const nz = normal.getZ(i) / depth;
    const ny = normal.getY(i) - nx * x * widthSlope - nz * z * depthSlope;
    const length = Math.hypot(nx, ny, nz);
    normal.setXYZ(i, nx / length, ny / length, nz / length);
  }
  return geometry;
}

// The sweatshirt follows a continuous profile from its hem to the shoulders.
const shirtProfile = new SplineCurve([
  new Vector2(0, .238),
  new Vector2(.226, .238),
  new Vector2(.31, .241),
  new Vector2(.344, .253),
  new Vector2(.348, .274),
  new Vector2(.345, .297),
  new Vector2(.335, .371),
  new Vector2(.312, .499),
  new Vector2(.278, .628),
  new Vector2(.231, .703),
  new Vector2(.16, .729),
  new Vector2(0, .742),
]);
const hoodie = sculpt(
  new LatheGeometry(shirtProfile.getPoints(64), 56),
  (x, y, z) => {
    const radius = Math.hypot(x, z);
    if (radius < .0001) return [0, y, .008];
    return [
      signedPower(x / radius, .72) * radius,
      y,
      signedPower(z / radius, .81) * radius * .79 + .012,
    ];
  },
);
const sleeve = taperedBox(4, .81, .08, .06);
const hood = sculpt(new SphereGeometry(1, 36, 24), (x, y, z) => [
  x * (1 + .38 * y), y, z - .32 * y,
]);
const hems = new RoundedBoxGeometry(2, 2, 2, 4, .46);
const shoes = new RoundedBoxGeometry(2, 2, 2, 5, .81);
const eye = new RoundedBoxGeometry(2, 2, 2, 4, .9);
const raisedArmReach = 3.35;
function uprightHandRotation(pose: Exclude<PhotoPose, 'pockets'>): QuaternionTuple {
  const [pitch, roll] = photoPoses[pose].rightArm;
  return new Quaternion().setFromEuler(new Euler(pitch, 0, roll)).invert().toArray();
}

type VisibleHand = Exclude<(typeof photoPoses)[PhotoPose]['hand'], 'pockets'>;

const handRotations: Record<VisibleHand, QuaternionTuple> = {
  fist: [0, 0, 0, 1],
  thumb: uprightHandRotation('thumbs-up'),
  peace: uprightHandRotation('peace'),
  heart: uprightHandRotation('cheek-heart'),
};

const smileEye = new TubeGeometry(new QuadraticBezierCurve3(
  new Vector3(-.039, -.01, 0),
  new Vector3(0, .045, -.007),
  new Vector3(.039, -.01, 0),
), 18, .011, 10);
const eyeShapes: Record<EyeStyle, { size: Point; geometry: BufferGeometry }> = {
  classic: { size: [.028, .058, .019], geometry: eye },
  small: { size: [.019, .03, .016], geometry: eye },
  line: { size: [.043, .011, .016], geometry: eye },
  smile: { size: [1, 1, 1], geometry: smileEye },
};

const star = new Shape();
for (let i = 0; i < 10; i++) {
  const angle = Math.PI / 2 + i * Math.PI / 5;
  const radius = i % 2 === 0 ? .081 : .04;
  const x = Math.cos(angle) * radius;
  const y = Math.sin(angle) * radius;
  if (i === 0) star.moveTo(x, y);
  else star.lineTo(x, y);
}
star.closePath();

function PlushShape({
  position,
  size,
  rotation,
  material,
  geometry = sphere,
  shadow = true,
}: {
  position: Point;
  size: Point;
  rotation?: Point;
  material: MeshStandardMaterial;
  geometry?: BufferGeometry;
  shadow?: boolean;
}) {
  return (
    <mesh position={position} scale={size} rotation={rotation} castShadow={shadow}>
      <primitive object={geometry} attach="geometry" />
      <primitive object={material} attach="material" />
    </mesh>
  );
}

function CheekHeartHand() {
  return (
    <>
      <PlushShape position={[.033, .055, .003]} size={[.068, .101, .057]} rotation={[0, 0, -.24]} material={plush.skin} />
      <PlushShape position={[-.048, .017, -.008]} size={[.091, .034, .036]} rotation={[0, 0, -.12]} material={plush.skin} />
      {[
        [0, 0, -.022],
        [.007, -.033, .002],
        [.019, -.064, .021],
      ].map(([x, y, z]) => (
        <group key={y} position={[x, y, z]}>
          <PlushShape position={[.05, .133, 0]} size={[.036, .071, .031]} rotation={[0, 0, .27]} material={plush.skin} />
          <PlushShape position={[.008, .176, -.004]} size={[.059, .027, .029]} rotation={[0, 0, .19]} material={plush.skin} />
          <PlushShape position={[-.038, .154, -.008]} size={[.028, .036, .028]} rotation={[0, 0, -.54]} material={plush.skin} />
        </group>
      ))}
    </>
  );
}

function HandsInPantsPockets({ fabric }: { fabric: MeshStandardMaterial }) {
  return (
    <group name="hands-in-pocket">
      {[-1, 1].map((side) => (
        <group key={side}>
          <PlushShape position={[side * .283, .525, .013]} size={[.11, .166, .121]}
            rotation={[.07, 0, side * .43]} material={fabric} geometry={sleeve} />
          <group position={[side * .306, .334, -.054]} rotation={[.53, 0, side * -.35]}>
            <PlushShape position={[0, .015, 0]} size={[.097, .124, .107]} material={fabric} geometry={sleeve} />
            <PlushShape position={[0, -.094, 0]} size={[.081, .034, .083]} material={fabric} geometry={shoes} />
            <PlushShape position={[0, -.126, .005]} size={[.045, .034, .045]} material={plush.skin} />
          </group>
        </group>
      ))}
    </group>
  );
}

export default function Character({
  motion,
  avatar = DEFAULT_AVATAR,
  photoPose = null,
  seated = false,
}: {
  motion?: RefObject<CharacterMotion>;
  avatar?: AvatarChoice;
  photoPose?: PhotoPose | null;
  seated?: boolean;
}) {
  const heading = useRef<Group>(null);
  const rig = useRef<Group>(null);
  const leftLeg = useRef<Group>(null);
  const rightLeg = useRef<Group>(null);
  const leftArm = useRef<Group>(null);
  const rightArm = useRef<Group>(null);
  const head = useRef<Group>(null);
  const blend = useRef(0);
  const shirt = shirtMaterials(avatar.shirtColor);
  const eyes = eyeShapes[avatar.eyes];
  const hat = avatar.accessory === 'santa-hat' || avatar.accessory === 'cap-and-sunglasses' ? avatar.accessory : undefined;
  const portrait = photoPose && photoPoses[photoPose];
  const handsInPocket = portrait && portrait.hand === 'pockets';
  const armPose = portrait && portrait.hand !== 'pockets' ? portrait : null;
  const raisedFist = armPose && armPose.hand === 'fist';
  const rightShoulder: Point = armPose ? [...armPose.rightShoulder] : [.206, .657, .024];

  useFrame(({ camera, clock }, delta) => {
    if (!motion) return;
    const { facing, speed, distance } = motion.current;
    if (heading.current) {
      const player = heading.current.parent;
      heading.current.rotation.y = seated ? Math.PI : portrait && player
        ? Math.atan2(player.position.x - camera.position.x, player.position.z - camera.position.z) +
          (portrait.fromBack ? Math.PI : 0)
        : facing;
    }
    blend.current = portrait || seated ? 0 : MathUtils.damp(blend.current, Math.min(1, speed / 3.6), 12, Math.min(delta, .06));
    const weight = blend.current;
    const phase = distance * Math.PI;
    const swing = Math.sin(phase) * .48 * weight;
    if (leftLeg.current) leftLeg.current.rotation.set(seated ? 1.48 : swing, 0, portrait ? -portrait.legSpread : 0);
    if (rightLeg.current) rightLeg.current.rotation.set(seated ? 1.48 : -swing, 0, portrait ? portrait.legSpread : 0);
    if (leftArm.current) {
      leftArm.current.rotation.x = seated ? .42 : armPose ? armPose.leftArm[0] : -swing * .8;
      leftArm.current.rotation.z = seated ? -.14 : armPose ? armPose.leftArm[1] : -.42;
    }
    if (rightArm.current) {
      rightArm.current.rotation.x = seated ? .42 : armPose ? armPose.rightArm[0] : swing * .8;
      rightArm.current.rotation.z = seated ? .14 : armPose ? armPose.rightArm[1] : .42;
    }
    if (rig.current) {
      rig.current.position.y = (1 - Math.cos(phase * 2)) * .025 * weight
        + (portrait ? 0 : Math.sin(clock.elapsedTime * 1.8) * .005 * (1 - weight));
      rig.current.rotation.z = Math.sin(phase) * .023 * weight;
      rig.current.rotation.x = .035 * weight;
    }
    if (head.current) head.current.rotation.z = -Math.sin(phase) * .015 * weight;
  });

  return (
    <group ref={heading} name="character-heading">
      <group ref={rig} name="character-gait">
        <mesh castShadow>
          <primitive object={hoodie} attach="geometry" />
          <primitive object={shirt.fabric} attach="material" />
        </mesh>
        <PlushShape position={[0, .664, .174]} size={[.238, .148, .149]} material={shirt.fabric} geometry={hood} />
        <PlushShape position={[0, .743, -.037]} size={[.145, .057, .11]} material={plush.skin} />
        <PlushShape position={[-.086, .713, -.072]} size={[.135, .034, .092]} rotation={[.04, -.22, -.12]} material={shirt.trim} />
        <PlushShape position={[.078, .711, -.084]} size={[.134, .035, .089]} rotation={[.04, .24, .18]} material={shirt.fabric} />
        <mesh position={[0, .491, -.243]} rotation={[0, Math.PI, 0]} castShadow>
          <extrudeGeometry args={[star, { depth: .005, bevelEnabled: true, bevelThickness: .006, bevelSize: .008, bevelSegments: 4 }]} />
          <primitive object={shirt.star} attach="material" />
        </mesh>
        <group position={[0, .741, 0]} scale={[1, 1.12, 1]} ref={head} name="avatar-head">
          <PlushShape position={[0, .416, -.026]} size={[.473, .416, .375]} material={plush.skin} geometry={face} />
          <AvatarHair style={avatar.hair} color={avatar.hairColor} hat={hat} />
          <AvatarAccessory accessory={avatar.accessory} hair={avatar.hair} />
          {[-1, 1].map((side) => (
            <group key={side}>
              <PlushShape position={[side * .453, .256, -.067]} size={[.105, .123, .097]} rotation={[0, side * -.22, side * .26]} material={plush.skin} />
              <PlushShape position={[side * .492, .253, -.147]} size={[.041, .058, .011]} rotation={[0, side * -.39, side * .26]} material={plush.ear} shadow={false} />
              <PlushShape position={[side * .147, .353, -.39]} size={eyes.size} rotation={[0, side * -.22, side * .018]} material={plush.eyes} geometry={eyes.geometry} shadow={false} />
              {avatar.brows !== 'none' && (
                <PlushShape
                  position={[side * .151, .444, -.387]}
                  size={[.046, .009, .014]}
                  rotation={[0, side * -.22, -side * (avatar.brows === 'worried' ? .48 : .09)]}
                  material={plush.eyes}
                  geometry={eye}
                  shadow={false}
                />
              )}
              {[-1, 0, 1].map((stroke) => {
                const x = side * .269 + stroke * .026;
                return (
                  <PlushShape
                    key={stroke}
                    position={[x, .261, -.356 + (Math.abs(x) - .269) * .28]}
                    size={[.009, .023, .009]}
                    rotation={[0, side * -.39, -.61]}
                    material={plush.blush}
                    shadow={false}
                  />
                );
              })}
            </group>
          ))}
        </group>
        {handsInPocket && <HandsInPantsPockets fabric={shirt.fabric} />}
        {[-1, 1].map((side) => (
          <group key={side}>
            <group ref={side < 0 ? leftLeg : rightLeg} position={[side * (raisedFist ? .172 : .144), .301, .012]}>
              <PlushShape position={[0, -.079, .007]} size={[.147, .084, .158]} material={plush.shorts} geometry={hems} />
              <PlushShape position={[0, -.147, .005]} size={[.147, .025, .158]} material={plush.shortsHem} geometry={hems} />
              {handsInPocket && (
                <PlushShape position={[side * .106, -.077, -.129]} size={[.017, .046, .016]}
                  rotation={[0, 0, side * -.61]} material={plush.shortsHem} />
              )}
              <group position={[0, -.168, 0]} rotation={[seated ? -1.40 : 0, 0, 0]}>
                <PlushShape position={[side * .006, -.062, -.053]} size={[.148, .071, .174]} material={plush.shoes} geometry={shoes} />
              </group>
            </group>
            {!handsInPocket && <group
              ref={side < 0 ? leftArm : rightArm}
              position={side > 0 ? rightShoulder : [-.206, .657, .024]}
              rotation={[0, 0, side * .42]}
              scale={side > 0 && raisedFist ? [1, raisedArmReach, 1] : 1}
            >
              <PlushShape position={[0, -.154, 0]} size={[.117, .198, .151]} material={shirt.fabric} geometry={sleeve} />
              <PlushShape position={[0, -.31, -.002]} size={[.111, .043, .133]} material={shirt.fabric} geometry={shoes} />
              {side > 0 && armPose ? (
                <group
                  name="photo-hand"
                  position={[0, -.365, -.021]}
                  quaternion={handRotations[armPose.hand]}
                  scale={raisedFist ? [1, 1 / raisedArmReach, 1] : 1}
                >
                  {armPose.hand === 'heart' ? <CheekHeartHand /> : (
                    <PlushShape position={[0, 0, 0]} size={[.091, .073, .078]} material={plush.skin} geometry={eye} />
                  )}
                  {armPose.hand === 'thumb' && (
                    <PlushShape position={[-.055, .081, -.006]} size={[.036, .073, .039]} rotation={[0, 0, .15]} material={plush.skin} />
                  )}
                  {armPose.hand === 'fist' && (
                    <PlushShape position={[-.056, .004, -.054]} size={[.045, .032, .035]} rotation={[0, 0, -.25]} material={plush.skin} />
                  )}
                  {armPose.hand === 'peace' && [-1, 1].map((finger) => (
                    <PlushShape key={finger} position={[finger * .053, .106, -.014]} size={[.032, .092, .035]}
                      rotation={[0, 0, -finger * .33]} material={plush.skin} />
                  ))}
                </group>
              ) : (
                <>
                  <PlushShape position={[0, -.365, -.021]} size={[.083, .073, .083]} material={plush.skin} />
                  <PlushShape position={[-side * .043, -.361, -.071]} size={[.032, .043, .038]} material={plush.skin} />
                </>
              )}
            </group>}
            <PlushShape position={[side * .081, .629, -.194]} size={[.01, .087, .014]} rotation={[-.2, 0, side * .105]} material={shirt.cords} />
            <PlushShape position={[side * .088, .552, -.219]} size={[.015, .019, .014]} material={shirt.cords} />
          </group>
        ))}
      </group>
    </group>
  );
}
