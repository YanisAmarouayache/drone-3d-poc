import { describe, expect, it } from "vitest";
import { terrainConfig } from "../../../shared/config/simulationConfig";
import { bilinearInterpolate } from "../../../shared/math/interpolation";
import { createTerrainModel } from "../model/terrain";

describe("terrain model", () => {
  it("returns deterministic elevation for same coordinates", () => {
    const terrain = createTerrainModel();

    expect(terrain.getElevation(123, -456)).toBe(terrain.getElevation(123, -456));
  });

  it("keeps elevation within configured bounds", () => {
    const terrain = createTerrainModel();
    const elevation = terrain.getElevation(0, 0);

    expect(elevation).toBeGreaterThanOrEqual(terrainConfig.minElevation);
    expect(elevation).toBeLessThanOrEqual(terrainConfig.maxElevation);
  });

  it("bilinear interpolation is bounded by neighboring samples", () => {
    const value = bilinearInterpolate(10, 20, 30, 40, 0.4, 0.7);

    expect(value).toBeGreaterThanOrEqual(10);
    expect(value).toBeLessThanOrEqual(40);
  });
});
