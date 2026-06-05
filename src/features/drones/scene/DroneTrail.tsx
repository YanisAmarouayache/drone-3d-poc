import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import type { MutableRefObject } from "react";
import { simulationConfig } from "../../../shared/config/simulationConfig";
import type { SimulationState } from "../../simulation/model/types";

type DroneTrailProps = {
  droneId: string;
  stateRef: MutableRefObject<SimulationState>;
  visible: boolean;
};

export function DroneTrail({ droneId, stateRef, visible }: DroneTrailProps) {
  const drone = stateRef.current.drones.find((candidate) => candidate.id === droneId);
  const material = useMemo(
    () => new THREE.LineBasicMaterial({ color: drone?.color ?? "#ffffff", transparent: true, opacity: 0.75 }),
    [drone?.color],
  );
  const geometry = useMemo(() => {
    const positions = new Float32Array(simulationConfig.trailLength * 3);
    const bufferGeometry = new THREE.BufferGeometry();
    bufferGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    bufferGeometry.setDrawRange(0, 0);
    return bufferGeometry;
  }, []);
  const line = useMemo(() => new THREE.Line(geometry, material), [geometry, material]);

  useFrame(() => {
    const currentDrone = stateRef.current.drones.find((candidate) => candidate.id === droneId);
    const positionAttribute = geometry.getAttribute("position") as THREE.BufferAttribute;
    if (!currentDrone) {
      return;
    }
    currentDrone.trail.forEach((point, index) => {
      positionAttribute.setXYZ(index, point.x, point.y, point.z);
    });
    positionAttribute.needsUpdate = true;
    geometry.setDrawRange(0, currentDrone.trail.length);
    line.visible = visible;
  });

  return <primitive object={line} />;
}
