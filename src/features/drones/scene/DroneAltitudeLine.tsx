import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import * as THREE from "three";
import type { MutableRefObject } from "react";
import type { SimulationState, TerrainModel } from "../../simulation/model/types";

type DroneAltitudeLineProps = {
  droneId: string;
  stateRef: MutableRefObject<SimulationState>;
  terrain: TerrainModel;
};

export function DroneAltitudeLine({ droneId, stateRef, terrain }: DroneAltitudeLineProps) {
  const material = useMemo(
    () => new THREE.LineDashedMaterial({ color: "#e2e8f0", transparent: true, opacity: 0.45, dashSize: 18, gapSize: 12 }),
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
    const positionAttribute = geometry.getAttribute("position") as THREE.BufferAttribute;
    if (!drone) {
      return;
    }
    const groundY = terrain.getElevation(drone.position.x, drone.position.z) + 3;
    positionAttribute.setXYZ(0, drone.position.x, groundY, drone.position.z);
    positionAttribute.setXYZ(1, drone.position.x, drone.position.y, drone.position.z);
    positionAttribute.needsUpdate = true;
    line.computeLineDistances();
  });

  return <primitive object={line} />;
}
