import { terrainConfig } from "../../../shared/config/simulationConfig";
import { clamp } from "../../../shared/math/clamp";
import { bilinearInterpolate } from "../../../shared/math/interpolation";
import type { TerrainModel } from "../../simulation/model/types";
import { generateHeightGrid } from "./generateHeightGrid";

export function createTerrainModel(): TerrainModel {
  const grid = generateHeightGrid();
  const halfWidth = terrainConfig.widthMeters / 2;
  const halfDepth = terrainConfig.depthMeters / 2;

  return {
    widthMeters: terrainConfig.widthMeters,
    depthMeters: terrainConfig.depthMeters,
    minElevation: terrainConfig.minElevation,
    maxElevation: terrainConfig.maxElevation,
    grid,
    getElevation(x: number, z: number) {
      const normalizedX = clamp((x + halfWidth) / terrainConfig.widthMeters, 0, 1);
      const normalizedZ = clamp((z + halfDepth) / terrainConfig.depthMeters, 0, 1);
      const gridX = normalizedX * (grid.size - 1);
      const gridZ = normalizedZ * (grid.size - 1);
      const x0 = Math.floor(gridX);
      const z0 = Math.floor(gridZ);
      const x1 = Math.min(x0 + 1, grid.size - 1);
      const z1 = Math.min(z0 + 1, grid.size - 1);
      const tx = gridX - x0;
      const tz = gridZ - z0;

      return bilinearInterpolate(
        grid.values[z0 * grid.size + x0],
        grid.values[z0 * grid.size + x1],
        grid.values[z1 * grid.size + x0],
        grid.values[z1 * grid.size + x1],
        tx,
        tz,
      );
    },
  };
}
