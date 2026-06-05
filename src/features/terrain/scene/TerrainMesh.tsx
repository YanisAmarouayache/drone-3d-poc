import { useMemo } from "react";
import * as THREE from "three";
import type { TerrainModel } from "../../simulation/model/types";

type TerrainMeshProps = {
  terrain: TerrainModel;
};

export function TerrainMesh({ terrain }: TerrainMeshProps) {
  const geometry = useMemo(() => {
    const { grid, widthMeters, depthMeters, maxElevation } = terrain;
    const vertices: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    const halfWidth = widthMeters / 2;
    const halfDepth = depthMeters / 2;
    const sand = new THREE.Color("#806342");
    const rock = new THREE.Color("#42362d");
    const highlight = new THREE.Color("#a68a5f");

    for (let z = 0; z < grid.size; z += 1) {
      for (let x = 0; x < grid.size; x += 1) {
        const worldX = (x / (grid.size - 1)) * widthMeters - halfWidth;
        const worldZ = (z / (grid.size - 1)) * depthMeters - halfDepth;
        const y = grid.values[z * grid.size + x];
        vertices.push(worldX, y, worldZ);

        const elevationT = y / maxElevation;
        const color = sand.clone().lerp(rock, elevationT * 0.82).lerp(highlight, Math.max(0, elevationT - 0.72) * 0.55);
        colors.push(color.r, color.g, color.b);
      }
    }

    for (let z = 0; z < grid.size - 1; z += 1) {
      for (let x = 0; x < grid.size - 1; x += 1) {
        const a = z * grid.size + x;
        const b = a + 1;
        const c = a + grid.size;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const meshGeometry = new THREE.BufferGeometry();
    meshGeometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    meshGeometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    meshGeometry.setIndex(indices);
    meshGeometry.computeVertexNormals();
    return meshGeometry;
  }, [terrain]);

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.98} metalness={0.01} />
    </mesh>
  );
}
