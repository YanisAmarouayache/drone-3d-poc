import { describe, expect, it } from "vitest";
import { computeLineOfSight } from "./los";
import type { TerrainModel } from "./types";

function makeTerrain(getElevation: TerrainModel["getElevation"]): TerrainModel {
  return {
    widthMeters: 100,
    depthMeters: 100,
    minElevation: 0,
    maxElevation: 200,
    getElevation,
  };
}

describe("computeLineOfSight", () => {
  it("returns clear when terrain stays below line", () => {
    const terrain = makeTerrain(() => 10);
    expect(computeLineOfSight({ x: 0, y: 100, z: 0 }, { x: 100, y: 120, z: 0 }, terrain)).toBe(true);
  });

  it("returns blocked when terrain crosses line", () => {
    const terrain = makeTerrain((x: number) => (x > 40 && x < 60 ? 200 : 10));
    expect(computeLineOfSight({ x: 0, y: 100, z: 0 }, { x: 100, y: 100, z: 0 }, terrain)).toBe(false);
  });

  it("samples the target endpoint", () => {
    const terrain = makeTerrain((x: number) => (x >= 99 ? 200 : 0));
    expect(computeLineOfSight({ x: 0, y: 100, z: 0 }, { x: 100, y: 100, z: 0 }, terrain, 50)).toBe(false);
  });
});
