import { Text } from "@react-three/drei";
import type { GroundObserver } from "../../simulation/model/types";

type GroundStationProps = {
  observer: GroundObserver;
};

export function GroundStation({ observer }: GroundStationProps) {
  return (
    <group position={[observer.position.x, observer.position.y, observer.position.z]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[86, 2, 6, 72]} />
        <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={0.22} transparent opacity={0.48} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[150, 1.4, 6, 96]} />
        <meshStandardMaterial color="#86efac" emissive="#22c55e" emissiveIntensity={0.14} transparent opacity={0.3} />
      </mesh>
      <mesh position={[0, 10, 0]} castShadow>
        <cylinderGeometry args={[14, 18, 20, 12]} />
        <meshStandardMaterial color="#e2e8f0" emissive="#94a3b8" emissiveIntensity={0.15} />
      </mesh>
      <mesh position={[0, 46, 0]} castShadow>
        <cylinderGeometry args={[4, 4, 72, 10]} />
        <meshStandardMaterial color="#cbd5e1" />
      </mesh>
      <mesh position={[0, 86, 0]}>
        <sphereGeometry args={[12, 16, 16]} />
        <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={0.7} />
      </mesh>
      <Text
        position={[0, 128, 0]}
        fontSize={24}
        color="#dcfce7"
        anchorX="center"
        anchorY="middle"
        outlineWidth={1}
        outlineColor="#14532d"
      >
        OBS-1
      </Text>
    </group>
  );
}
