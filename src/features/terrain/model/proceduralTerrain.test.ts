import { describe, expect, it } from "vitest";
import { createTerrainModel, getProceduralElevation, terrainConfig } from "./proceduralTerrain";

describe("procedural terrain", () => {
  it("is deterministic", () => {
    expect(getProceduralElevation(123, -456)).toBe(getProceduralElevation(123, -456));
  });

  it("returns values within configured range", () => {
    const terrain = createTerrainModel();
    const elevation = terrain.getElevation(0, 0);
    expect(elevation).toBeGreaterThanOrEqual(terrainConfig.minElevation);
    expect(elevation).toBeLessThanOrEqual(terrainConfig.maxElevation);
  });
});
