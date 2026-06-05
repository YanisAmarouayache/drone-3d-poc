import { describe, expect, it } from "vitest";
import { createTerrainModel } from "../../terrain/model/proceduralTerrain";
import { stepSimulation } from "./engine";
import { createScenario } from "./scenario";

describe("stepSimulation", () => {
  it("advances time with bounded dt", () => {
    const terrain = createTerrainModel();
    const state = createScenario(terrain);
    const next = stepSimulation(state, terrain, 0.02);
    expect(next.timeSeconds).toBeCloseTo(0.02);
  });

  it("is deterministic for same state and dt", () => {
    const terrain = createTerrainModel();
    const state = createScenario(terrain);
    expect(stepSimulation(state, terrain, 0.02)).toEqual(stepSimulation(state, terrain, 0.02));
  });
});
