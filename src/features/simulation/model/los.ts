import { lerp } from "../../../shared/math";
import type { TerrainModel } from "./types";
import type { Vec3 } from "../../../shared/math";

export function computeLineOfSight(observer: Vec3, target: Vec3, terrain: TerrainModel, sampleCount = 48) {
  for (let sample = 1; sample <= sampleCount; sample += 1) {
    const t = sample / sampleCount;
    const x = lerp(observer.x, target.x, t);
    const z = lerp(observer.z, target.z, t);
    const lineY = lerp(observer.y, target.y, t);
    if (terrain.getElevation(x, z) > lineY) {
      return false;
    }
  }
  return true;
}
