import { Grid, Line, Text } from "@react-three/drei";

export function TacticalOverlay() {
  return (
    <group>
      <Grid
        position={[0, 6, 0]}
        args={[3000, 3000]}
        cellSize={150}
        cellThickness={0.32}
        cellColor="#334155"
        sectionSize={750}
        sectionThickness={0.9}
        sectionColor="#64748b"
        fadeDistance={2600}
        fadeStrength={1.8}
        infiniteGrid={false}
      />
      <Line
        points={[
          [-1500, 8, 0],
          [1500, 8, 0],
        ]}
        color="#93c5fd"
        transparent
        opacity={0.2}
      />
      <Line
        points={[
          [0, 8, -1500],
          [0, 8, 1500],
        ]}
        color="#93c5fd"
        transparent
        opacity={0.2}
      />
      <Text position={[-1370, 28, -1370]} fontSize={34} color="#94a3b8" anchorX="left">
        LOCAL ENU GRID / 3KM AO
      </Text>
    </group>
  );
}
