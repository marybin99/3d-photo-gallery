import { useTexture } from '@react-three/drei';
import { memo, useEffect, useMemo } from 'react';
import { CylinderGeometry, DoubleSide, PlaneGeometry, SRGBColorSpace, type Texture } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import crt from '../assets/encore/crt.webp';
import letter from '../assets/encore/letter.webp';
import orchid from '../assets/encore/orchid.webp';
import portrait from '../assets/encore/portrait.webp';
import poster from '../assets/encore/poster.webp';
import profile from '../assets/encore/profile.webp';
import stage from '../assets/encore/stage.webp';
import { encoreCushion, encoreMediaStand, encoreSofa, encoreTVRotation, encoreWall } from '../encoreLayout';
import { createPlaid, createSpeakerGrille, createWallpaper, createWood } from './encoreTextures';

type Vec3 = [number, number, number];
const wallHeight = 4.79;
const panelHeight = 1.30;
const lampX = 1.36;

const walnut = '#4c2b21';
const walnutEdge = '#7e4b36';
const brass = '#af783b';
const cloth = '#28404a';

const pictures = [
  { url: letter, x: -1.55, y: 2.90, width: 0.74, height: 0.69, mat: 0.074, tilt: 0.019 },
  { url: poster, x: -0.62, y: 3.03, width: 0.88, height: 0.71, mat: 0.012, tilt: -0.012 },
  { url: portrait, x: 0.35, y: 2.72, width: 0.65, height: 1.02, mat: 0.012, tilt: 0.014 },
  { url: stage, x: -1.63, y: 2.16, width: 0.36, height: 0.53, mat: 0.047, tilt: 0.008 },
  { url: profile, x: -1.15, y: 2.16, width: 0.38, height: 0.53, mat: 0.047, tilt: -0.022 },
  { url: orchid, x: -0.55, y: 2.09, width: 0.58, height: 0.61, mat: 0.051, tilt: 0.013 },
];
const photoUrls = [crt, ...pictures.map(picture => picture.url)];

function setPhotoColorSpace(textures: Texture[]) {
  textures.forEach(texture => {
    texture.colorSpace = SRGBColorSpace;
    texture.needsUpdate = true;
  });
}

function Block({ at, size, color, map, radius = 0 }: {
  at: Vec3; size: Vec3; color?: string; map?: Texture; radius?: number;
}) {
  const [width, height, depth] = size;
  const geometry = useMemo(
    () => radius > 0 ? new RoundedBoxGeometry(width, height, depth, 2, radius) : undefined,
    [width, height, depth, radius],
  );
  useEffect(() => () => geometry?.dispose(), [geometry]);
  return (
    <mesh position={at} geometry={geometry} castShadow receiveShadow>
      {!geometry && <boxGeometry args={size} />}
      <meshStandardMaterial color={color} map={map} roughness={0.86} />
    </mesh>
  );
}

function WallFinish({ width, wallpaper, wood }: { width: number; wallpaper: Texture; wood: Texture }) {
  return (
    <>
      <mesh position={[0, (wallHeight + panelHeight) / 2, 0.004]}>
        <planeGeometry args={[width, wallHeight - panelHeight]} />
        <meshBasicMaterial map={wallpaper} toneMapped={false} />
      </mesh>
      <mesh position={[0, panelHeight / 2, 0.006]}>
        <planeGeometry args={[width, panelHeight]} />
        <meshBasicMaterial map={wood} toneMapped={false} />
      </mesh>
      <Block at={[0, 0.063, 0.028]} size={[width, 0.125, 0.07]} color={walnut} />
      <Block at={[0, panelHeight, 0.037]} size={[width, 0.113, 0.092]} color={walnut} />
      <Block at={[0, panelHeight + 0.052, 0.058]} size={[width, 0.033, 0.091]} color={walnutEdge} radius={0.015} />
      <Block at={[0, panelHeight - 0.053, 0.052]} size={[width, 0.025, 0.083]} color="#613525" />
      <Block at={[0, wallHeight - 0.052, 0.033]} size={[width, 0.104, 0.071]} color={walnut} />
    </>
  );
}

function Curtain() {
  const geometry = useMemo(() => {
    const drape = new PlaneGeometry(0.67, 4.62, 72, 10);
    const points = drape.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i);
      const y = points.getY(i);
      const fold = Math.cos(x * 61 + y * 0.29);
      points.setXYZ(i, x + y * 0.012, y + (y - 2.31) * 0.009 * fold, 0.044 * fold + 0.016 * Math.cos(x * 18));
    }
    drape.computeVertexNormals();
    return drape;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh position={[-2.39, 2.39, 0.194]} geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial color="#b6a594" roughness={1} />
    </mesh>
  );
}

function Frame({ x, y, width, height, mat, tilt, map }: typeof pictures[number] & { map: Texture }) {
  const rail = 0.043;
  return (
    <group position={[x, y, 0.069]} rotation={[0, 0, tilt]}>
      <Block at={[0, 0, 0]} size={[width, height, 0.085]} color={walnut} radius={0.017} />
      <mesh position={[0, 0, 0.044]}>
        <planeGeometry args={[width - rail * 1.65, height - rail * 1.65]} />
        <meshStandardMaterial color="#c8bbae" roughness={0.93} />
      </mesh>
      <mesh position={[0, 0, 0.047]}>
        <planeGeometry args={[width - 2 * (rail + mat), height - 2 * (rail + mat)]} />
        <meshBasicMaterial map={map} color="#d8c4b4" toneMapped={false} />
      </mesh>
      {[-1, 1].map(side => (
        <group key={side}>
          <Block at={[0, side * (height - rail) / 2, 0.043]} size={[width, rail, 0.046]} color={walnutEdge} radius={0.011} />
          <Block at={[side * (width - rail) / 2, 0, 0.043]} size={[rail, height - 2 * rail, 0.046]} color={walnutEdge} radius={0.011} />
        </group>
      ))}
    </group>
  );
}

function Sconce() {
  const shade = useMemo(() => {
    const geometry = new CylinderGeometry(0.158, 0.255, 0.35, 64, 1, true);
    const points = geometry.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const fold = i % 65 % 2 === 0 ? 1 : 0.923;
      points.setX(i, points.getX(i) * fold);
      points.setZ(i, points.getZ(i) * fold);
    }
    geometry.computeVertexNormals();
    return geometry;
  }, []);
  useEffect(() => () => shade.dispose(), [shade]);
  return (
    <group name="encore-wall-sconce" position={[lampX, 2.96, 0.025]}>
      <mesh position={[0, -0.12, 0.032]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 1.37]}>
        <cylinderGeometry args={[0.14, 0.15, 0.05, 28]} />
        <meshStandardMaterial color={brass} roughness={0.4} metalness={0.3} />
      </mesh>
      <mesh position={[0, -0.12, 0.137]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.026, 0.034, 0.21, 12]} />
        <meshStandardMaterial color={brass} metalness={0.32} roughness={0.35} />
      </mesh>
      <mesh position={[0, -0.092, 0.242]}>
        <cylinderGeometry args={[0.026, 0.022, 0.36, 12]} />
        <meshStandardMaterial color={brass} metalness={0.32} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.095, 0.242]}>
        <cylinderGeometry args={[0.057, 0.044, 0.073, 18]} />
        <meshStandardMaterial color={brass} roughness={0.44} metalness={0.24} />
      </mesh>
      <mesh position={[0, 0.267, 0.242]} geometry={shade}>
        <meshStandardMaterial color="#edce9a" emissive="#ffb656" emissiveIntensity={0.73} side={DoubleSide} roughness={0.88} />
      </mesh>
      {([[0.246, 0.095], [0.153, 0.441]] as const).map(([radius, y]) => (
        <mesh key={y} position={[0, y, 0.242]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[radius, 0.009, 6, 48]} />
          <meshStandardMaterial color="#bc9059" emissive="#dc8a38" emissiveIntensity={0.22} roughness={0.8} />
        </mesh>
      ))}
      <mesh position={[0, 0.18, 0.242]}>
        <sphereGeometry args={[0.066, 16, 14]} />
        <meshBasicMaterial color="#ffdf9b" toneMapped={false} />
      </mesh>
      <pointLight position={[0.01, 0.03, 0.26]} color="#ffb366" intensity={0.95} distance={1.85} />
    </group>
  );
}

function RemoteControl({ seatHeight }: { seatHeight: number }) {
  return (
    <group name="encore-remote-control" position={[-0.84, seatHeight, 0.26]} rotation={[0, 0.2, 0]}>
      <Block at={[0, 0.014, 0]} size={[0.112, 0.028, 0.285]} color="#24262d" radius={0.013} />
      <Block at={[0, 0.028, -0.104]} size={[0.044, 0.006, 0.014]} color="#494b54" radius={0.003} />
      <mesh position={[0, 0.031, -0.055]}>
        <cylinderGeometry args={[0.022, 0.023, 0.008, 16]} />
        <meshStandardMaterial color="#565862" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.036, -0.055]}>
        <cylinderGeometry args={[0.009, 0.009, 0.003, 12]} />
        <meshStandardMaterial color="#363840" roughness={0.85} />
      </mesh>
      {[-0.028, 0, 0.028].flatMap(x => [-0.014, 0.010, 0.034, 0.058, 0.082].map(z => (
        <Block key={`${x},${z}`} at={[x, 0.03, z]} size={[0.014, 0.006, 0.010]} color={z === -0.014 ? '#7b7d85' : '#575961'} radius={0.003} />
      )))}
      <mesh position={[0.028, 0.031, 0.11]}>
        <cylinderGeometry args={[0.012, 0.012, 0.008, 12]} />
        <meshStandardMaterial color="#b93446" roughness={0.8} />
      </mesh>
    </group>
  );
}

function Sofa({ seat, back }: { seat: Texture; back: Texture }) {
  const { x, z, width, depth } = encoreSofa;
  const { offsetX, y: seatY, thickness: seatThickness } = encoreCushion;
  return (
    <group name="encore-plaid-sofa" position={[x, 0, z]}>
      <Block at={[0, 0.32, 0]} size={[width - 0.03, 0.32, depth - 0.05]} color={cloth} radius={0.073} />
      <Block at={[0, 0.84, -0.42]} size={[width - 0.13, 0.99, 0.30]} color={cloth} radius={0.116} />
      {[-1, 1].map(side => (
        <group key={side}>
          <Block at={[side * 1.45, 0.665, -0.018]} size={[0.28, 0.65, depth - 0.08]} color={cloth} radius={0.127} />
          <Block at={[side * offsetX, seatY, 0.113]} size={[1.32, seatThickness, 0.95]} map={seat} radius={0.117} />
          <group position={[side * 0.66, 1.016, -0.292]} rotation={[-0.155, 0, side * 0.018]}>
            <Block at={[0, 0, 0]} size={[1.32, 0.74, 0.29]} map={back} radius={0.134} />
          </group>
          {[-1, 1].map(end => (
            <mesh key={end} position={[side * 1.29, 0.12, end * 0.38]} rotation={[end * 0.12, 0, -side * 0.14]}>
              <cylinderGeometry args={[0.067, 0.039, 0.24, 12]} />
              <meshStandardMaterial color={walnutEdge} roughness={0.76} />
            </mesh>
          ))}
        </group>
      ))}
      <RemoteControl seatHeight={seatY + seatThickness / 2} />
    </group>
  );
}

function Television({ screen, grille }: { screen: Texture; grille: Texture }) {
  const { x, z, width, depth } = encoreMediaStand;
  const { shell, glass } = useMemo(() => {
    const shell = new RoundedBoxGeometry(0.99, 0.61, 0.61, 4, 0.044);
    const casing = shell.attributes.position;
    for (let i = 0; i < casing.count; i++) {
      const rear = (0.305 - casing.getZ(i)) / 0.61;
      casing.setX(i, casing.getX(i) * (1 - 0.29 * rear));
      casing.setY(i, casing.getY(i) * (1 - 0.20 * rear) - 0.043 * rear);
    }
    shell.computeVertexNormals();

    const glass = new PlaneGeometry(0.611, 0.461, 36, 28);
    const surface = glass.attributes.position;
    const cornerRadius = 0.059;
    const flatX = 0.611 / 2 - cornerRadius;
    const flatY = 0.461 / 2 - cornerRadius;
    for (let i = 0; i < surface.count; i++) {
      const u = surface.getX(i);
      const v = surface.getY(i);
      const dx = Math.max(0, Math.abs(u) - flatX);
      const dy = Math.max(0, Math.abs(v) - flatY);
      const round = cornerRadius / Math.max(cornerRadius, Math.hypot(dx, dy));
      const roundedX = u - Math.sign(u) * dx * (1 - round);
      const roundedY = v - Math.sign(v) * dy * (1 - round);
      const dome = 0.027 * (1 - (roundedX / 0.38) ** 2) * (1 - (roundedY / 0.30) ** 2);
      surface.setXYZ(i, roundedX, roundedY, dome);
    }
    glass.computeVertexNormals();
    return { shell, glass };
  }, []);
  useEffect(() => () => { shell.dispose(); glass.dispose(); }, [shell, glass]);
  return (
    <group name="encore-crt-television" position={[x, 0, z]} rotation={[0, encoreTVRotation, 0]}>
      <Block at={[0, 0.43, 0]} size={[width, 0.085, depth]} color={walnutEdge} radius={0.031} />
      <Block at={[0, 0.235, 0]} size={[width - 0.085, 0.33, depth - 0.10]} color={walnut} radius={0.038} />
      <Block at={[0, 0.24, depth / 2 - 0.038]} size={[width - 0.16, 0.22, 0.022]} color="#392823" radius={0.01} />
      <Block at={[0, 0.24, depth / 2 - 0.02]} size={[0.133, 0.019, 0.022]} color={brass} />
      <mesh position={[0, 0.881, -0.02]} geometry={shell} castShadow receiveShadow>
        <meshStandardMaterial color="#373039" roughness={0.56} />
      </mesh>
      <Block at={[0, 0.815, -0.318]} size={[0.52, 0.32, 0.019]} color="#2a252d" radius={0.009} />
      {[0.745, 0.78, 0.815, 0.85, 0.885].map(y => (
        <Block key={y} at={[0, y, -0.329]} size={[0.403, 0.012, 0.006]} color="#16151a" radius={0.002} />
      ))}
      <Block at={[0, 0.894, 0.257]} size={[0.984, 0.613, 0.114]} color="#474048" radius={0.038} />
      <Block at={[-0.104, 0.901, 0.311]} size={[0.717, 0.536, 0.036]} color="#252129" radius={0.017} />
      <Block at={[-0.104, 0.905, 0.325]} size={[0.651, 0.492, 0.014]} color="#16151c" radius={0.007} />
      <mesh position={[-0.104, 0.905, 0.332]} geometry={glass}>
        <meshBasicMaterial map={screen} color="#efebf1" toneMapped={false} />
      </mesh>
      <Block at={[0.335, 0.905, 0.316]} size={[0.177, 0.524, 0.027]} color="#27232a" radius={0.012} />
      <mesh position={[0.335, 0.905, 0.331]}>
        <planeGeometry args={[0.156, 0.50]} />
        <meshStandardMaterial map={grille} roughness={0.93} />
      </mesh>
      <Block at={[0, 0.535, 0]} size={[0.93, 0.124, 0.553]} color="#302a32" radius={0.027} />
      <Block at={[-0.238, 0.54, 0.274]} size={[0.269, 0.062, 0.012]} color="#1f1b22" radius={0.006} />
      {[-0.017, 0.045].flatMap(buttonX => [0.526, 0.548].map(y => (
        <Block key={`${buttonX},${y}`} at={[buttonX, y, 0.279]} size={[0.036, 0.013, 0.013]} color="#524955" radius={0.006} />
      )))}
      <Block at={[0.146, 0.537, 0.279]} size={[0.056, 0.023, 0.014]} color="#242029" radius={0.007} />
      {[-1, 1].map(side => (
        <Block key={side} at={[side * 0.331, 0.482, 0]} size={[0.16, 0.017, 0.38]} color="#242029" />
      ))}
      <mesh position={[0.198, 0.537, 0.281]}>
        <sphereGeometry args={[0.005, 8, 8]} />
        <meshBasicMaterial color="#e98657" toneMapped={false} />
      </mesh>
    </group>
  );
}

export default memo(function EncorePhotoZone() {
  const [screen, ...art] = useTexture(photoUrls, setPhotoColorSpace);
  const mainWidth = encoreWall.right - encoreWall.left;
  const returnWidth = encoreWall.end - encoreWall.z;
  const textures = useMemo(() => ({
    main: createWallpaper(Math.round(mainWidth * 144), 503, (mainWidth / 2 + lampX) * 144),
    side: createWallpaper(Math.round(returnWidth * 144), 503),
    wood: createWood(),
    grille: createSpeakerGrille(),
    seat: createPlaid(3.32, 2.7),
    back: createPlaid(3.32, 2.04),
  }), [mainWidth, returnWidth]);
  useEffect(() => () => Object.values(textures).forEach(texture => texture.dispose()), [textures]);

  return (
    <group name="encore-photo-zone">
      <group position={[(encoreWall.left + encoreWall.right) / 2, 0, encoreWall.z]}>
        <WallFinish width={mainWidth} wallpaper={textures.main} wood={textures.wood} />
        <Curtain />
        {pictures.map((picture, index) => <Frame key={picture.url} {...picture} map={art[index]} />)}
        <Sconce />
      </group>
      <group position={[encoreWall.left, 0, (encoreWall.z + encoreWall.end) / 2]} rotation={[0, Math.PI / 2, 0]}>
        <WallFinish width={returnWidth} wallpaper={textures.side} wood={textures.wood} />
      </group>
      <mesh position={[-5.31, -0.032, -3.76]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[4.75, 3.78]} />
        <meshStandardMaterial color="#3c302f" roughness={1} />
      </mesh>
      <Sofa seat={textures.seat} back={textures.back} />
      <Television screen={screen} grille={textures.grille} />
    </group>
  );
});
