import { Color, Float32BufferAttribute, SphereGeometry } from 'three';
import { lobbyStoneStack } from '../layout';

const stones = [
  { width: .63, height: .153, depth: .49, x: 0, z: 0, yaw: -.23, tilt: -.03, color: '#747f7f' },
  { width: .54, height: .139, depth: .43, x: -.026, z: .012, yaw: .18, tilt: .08, color: '#858c83' },
  { width: .48, height: .123, depth: .38, x: .021, z: -.01, yaw: -.32, tilt: -.1, color: '#6c7778' },
  { width: .39, height: .108, depth: .33, x: .007, z: .013, yaw: .36, tilt: .08, color: '#7e8888' },
  { width: .31, height: .087, depth: .26, x: -.024, z: -.002, yaw: -.15, tilt: -.08, color: '#657174' },
  { width: .23, height: .079, depth: .19, x: -.009, z: .009, yaw: .45, tilt: .11, color: '#838984' },
  { width: .15, height: .066, depth: .13, x: -.03, z: -.007, yaw: -.30, tilt: -.04, color: '#6c7777' },
];

function pebbleGeometry({ width, height, depth, color }: (typeof stones)[number], index: number) {
  const geometry = new SphereGeometry(1, 40, 24);
  const positions = geometry.attributes.position;
  const colors = new Float32Array(positions.count * 3);
  const baseColor = new Color(color);
  const tone = new Color();
  const phase = index * 2.2;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    const angle = Math.atan2(z, x);
    const edge = Math.hypot(x, z);
    const outline = 1 + edge * (.075 * Math.cos(angle * 3 + phase) + .035 * Math.sin(angle * 5 - phase));
    const flattened = Math.sign(y) * Math.abs(y) ** .78;
    positions.setXYZ(
      i,
      x * outline * width / 2,
      (flattened + .06 * x - .04 * z) * height / 2,
      z * outline * depth / 2,
    );

    const mottling = Math.sin(x * 5 + y * 4 - z * 7 + phase) * Math.cos(z * 5 + y * 6);
    const grain = Math.sin(x * 79 + y * 91 + z * 67) * Math.cos(z * 71 - y * 84 + phase);
    tone.copy(baseColor).multiplyScalar(1 + .10 * mottling + .13 * grain).toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

let base = 0;
const stackedStones = stones.map((stone, index) => {
  const y = base + stone.height / 2;
  base += stone.height - .012;
  return { ...stone, y, geometry: pebbleGeometry(stone, index) };
});

export default function StoneStack({ onOpen }: { onOpen?: () => void }) {
  return (
    <group
      name="lobby-stone-stack"
      position={[lobbyStoneStack.x, -.05, lobbyStoneStack.z]}
      onClick={onOpen && ((event) => {
        event.stopPropagation();
        onOpen();
      })}
    >
      {stackedStones.map(({ geometry, x, y, z, yaw, tilt }) => (
        <mesh key={y} geometry={geometry} position={[x, y, z]} rotation={[0, yaw, tilt]} castShadow receiveShadow>
          <meshStandardMaterial vertexColors roughness={.91} />
        </mesh>
      ))}
    </group>
  );
}
