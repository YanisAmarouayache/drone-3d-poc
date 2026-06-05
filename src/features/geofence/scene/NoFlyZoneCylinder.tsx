import { useFrame } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import type { MutableRefObject } from "react";
import type { NoFlyZone, SimulationState } from "../../simulation/model/types";

type NoFlyZoneCylinderProps = {
  zone: NoFlyZone;
  stateRef: MutableRefObject<SimulationState>;
};

export function NoFlyZoneCylinder({ zone, stateRef }: NoFlyZoneCylinderProps) {
  const materialRef = useRef<THREE.MeshStandardMaterial>(null);
  const height = zone.maxY - zone.minY;
  const breachColor = useMemo(() => new THREE.Color("#ef4444"), []);

  useFrame(({ clock }) => {
    const breaching = stateRef.current.drones.some((drone) => drone.breach);
    if (materialRef.current) {
      materialRef.current.opacity = breaching ? 0.28 + Math.sin(clock.elapsedTime * 10) * 0.08 : 0.18;
      materialRef.current.emissive.copy(breachColor);
      materialRef.current.emissiveIntensity = breaching ? 0.7 : 0.22;
    }
  });

  return (
    <group position={[zone.centerX, zone.minY + height / 2, zone.centerZ]}>
      <Text
        position={[0, height / 2 + 42, 0]}
        fontSize={38}
        color="#fee2e2"
        anchorX="center"
        anchorY="middle"
        outlineWidth={1}
        outlineColor="#7f1d1d"
      >
        NFZ-A / CYL
      </Text>
      <mesh>
        <cylinderGeometry args={[zone.radius, zone.radius, height, 96, 1, true]} />
        <meshStandardMaterial
          ref={materialRef}
          color="#ef4444"
          emissive="#ef4444"
          emissiveIntensity={0.22}
          transparent
          opacity={0.14}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, height / 2, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[zone.radius, 3, 8, 96]} />
        <meshStandardMaterial color="#f87171" emissive="#ef4444" emissiveIntensity={0.35} />
      </mesh>
      <mesh position={[0, -height / 2, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[zone.radius, 3, 8, 96]} />
        <meshStandardMaterial color="#f87171" emissive="#ef4444" emissiveIntensity={0.35} />
      </mesh>
      <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[zone.radius * 1.08, 1.5, 6, 96]} />
        <meshStandardMaterial color="#fecaca" emissive="#ef4444" emissiveIntensity={0.3} transparent opacity={0.55} />
      </mesh>
    </group>
  );
}
