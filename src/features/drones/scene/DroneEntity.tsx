import { useFrame } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import type { MutableRefObject } from "react";
import type { SimulationState } from "../../simulation/model/types";

type DroneEntityProps = {
  droneId: string;
  stateRef: MutableRefObject<SimulationState>;
};

export function DroneEntity({ droneId, stateRef }: DroneEntityProps) {
  const groupRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.MeshStandardMaterial>(null);
  const baseColor = useMemo(() => {
    const drone = stateRef.current.drones.find((candidate) => candidate.id === droneId);
    return new THREE.Color(drone?.color ?? "#ffffff");
  }, [droneId, stateRef]);

  useFrame(({ clock }) => {
    const drone = stateRef.current.drones.find((candidate) => candidate.id === droneId);
    if (!drone || !groupRef.current) {
      return;
    }
    groupRef.current.position.set(drone.position.x, drone.position.y, drone.position.z);
    const yaw = Math.atan2(drone.velocity.x, drone.velocity.z);
    groupRef.current.rotation.set(0, yaw, 0);

    if (bodyRef.current) {
      const alertPulse = drone.breach ? 0.55 + Math.sin(clock.elapsedTime * 12) * 0.25 : 0;
      bodyRef.current.color.copy(drone.breach ? new THREE.Color("#ef4444") : baseColor);
      bodyRef.current.emissive.copy(drone.breach ? new THREE.Color("#ef4444") : baseColor);
      bodyRef.current.emissiveIntensity = drone.breach ? alertPulse : 0.18;
    }
  });

  return (
    <group ref={groupRef}>
      <Text
        position={[0, 58, -18]}
        fontSize={19}
        color="#dbeafe"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.6}
        outlineColor="#020617"
      >
        {stateRef.current.drones.find((candidate) => candidate.id === droneId)?.label ?? droneId}
      </Text>
      <mesh position={[0, 34, 0]} rotation={[Math.PI / 2, 0, Math.PI / 4]}>
        <ringGeometry args={[34, 38, 4]} />
        <meshBasicMaterial color={baseColor} transparent opacity={0.52} side={THREE.DoubleSide} />
      </mesh>
      <mesh castShadow>
        <boxGeometry args={[28, 8, 42]} />
        <meshStandardMaterial ref={bodyRef} color={baseColor} emissive={baseColor} emissiveIntensity={0.18} />
      </mesh>
      <mesh position={[0, 0, 34]} castShadow>
        <coneGeometry args={[7, 20, 4]} />
        <meshStandardMaterial color="#dbeafe" emissive="#93c5fd" emissiveIntensity={0.08} />
      </mesh>
      <mesh position={[-24, 0, 0]} castShadow>
        <boxGeometry args={[24, 3, 7]} />
        <meshStandardMaterial color="#94a3b8" />
      </mesh>
      <mesh position={[24, 0, 0]} castShadow>
        <boxGeometry args={[24, 3, 7]} />
        <meshStandardMaterial color="#94a3b8" />
      </mesh>
    </group>
  );
}
