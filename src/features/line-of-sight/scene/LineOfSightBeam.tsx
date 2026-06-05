import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import type { MutableRefObject } from "react";
import type { SimulationState } from "../../simulation/model/types";

type LineOfSightBeamProps = {
  droneId: string;
  stateRef: MutableRefObject<SimulationState>;
  visible: boolean;
};

export function LineOfSightBeam({ droneId, stateRef, visible }: LineOfSightBeamProps) {
  const material = useMemo(
    () => new THREE.LineBasicMaterial({ color: "#22c55e", transparent: true, opacity: 0.72 }),
    [],
  );
  const geometry = useMemo(() => {
    const bufferGeometry = new THREE.BufferGeometry();
    bufferGeometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
    return bufferGeometry;
  }, []);
  const line = useMemo(() => new THREE.Line(geometry, material), [geometry, material]);

  useFrame(() => {
    const drone = stateRef.current.drones.find((candidate) => candidate.id === droneId);
    const observer = stateRef.current.observer;
    const positionAttribute = geometry.getAttribute("position") as THREE.BufferAttribute;
    if (!drone) {
      return;
    }
    positionAttribute.setXYZ(0, observer.position.x, observer.position.y + 80, observer.position.z);
    positionAttribute.setXYZ(1, drone.position.x, drone.position.y, drone.position.z);
    positionAttribute.needsUpdate = true;
    material.color.set(drone.losClear ? "#22c55e" : "#ef4444");
    line.visible = visible;
  });

  return <primitive object={line} />;
}
