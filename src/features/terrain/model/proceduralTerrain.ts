import type { TerrainModel } from "../../simulation/model/types";
import { getProceduralElevation, terrainConfig } from "./terrainCore";

export { getProceduralElevation, terrainConfig } from "./terrainCore";

export function createTerrainModel(): TerrainModel {
  return {
    ...terrainConfig,
    getElevation: getProceduralElevation,
  };
}
