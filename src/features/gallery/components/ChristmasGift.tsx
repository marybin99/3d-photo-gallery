type Position = [number, number, number];

export default function ChristmasGift({ position, size, color, ribbon }: {
  position: Position; size: Position; color: string; ribbon: string;
}) {
  const [width, height, depth] = size;
  return (
    <group position={position} rotation={[0, .15, 0]}>
      <mesh>
        <boxGeometry args={size} />
        <meshStandardMaterial color={color} roughness={.75} />
      </mesh>
      {([[width + .006, height + .008, .065], [.065, height + .007, depth + .006]] as Position[]).map((dimensions, index) => (
        <mesh key={index}>
          <boxGeometry args={dimensions} />
          <meshStandardMaterial color={ribbon} roughness={.55} />
        </mesh>
      ))}
    </group>
  );
}
