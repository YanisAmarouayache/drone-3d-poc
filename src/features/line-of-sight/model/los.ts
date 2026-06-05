import type { Vec3 } from "../../../shared/types/geometry";
import { lerp } from "../../../shared/math/interpolation";
import type { TerrainModel } from "../../simulation/model/types";

export type LineOfSightResult = {
  clear: boolean;
  obstruction?: Vec3;
};

export function computeLineOfSight(
  observer: Vec3,
  target: Vec3,
  terrain: Pick<TerrainModel, "getElevation">,
  sampleCount: number,
): LineOfSightResult {
  for (let sample = 1; sample < sampleCount; sample += 1) {
    const t = sample / sampleCount;
    const x = lerp(observer.x, target.x, t);
    const z = lerp(observer.z, target.z, t);
    const lineY = lerp(observer.y, target.y, t);
    const terrainY = terrain.getElevation(x, z);

    if (terrainY > lineY) {
      return { clear: false, obstruction: { x, y: terrainY, z } };
    }
  }

  return { clear: true };
}
