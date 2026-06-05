import { describe, expect, it } from "vitest";
import { createTerrainModel } from "../../terrain/model/terrain";
import { stepSimulation } from "../model/engine";
import { createInitialScenario } from "../model/scenario";

describe("stepSimulation", () => {
  it("advances simulation time by dt", () => {
    const terrain = createTerrainModel();
    const state = createInitialScenario(terrain);
    const next = stepSimulation(state, terrain, 0.02);

    expect(next.timeSeconds).toBeCloseTo(0.02);
  });

  it("is deterministic for same initial state and dt", () => {
    const terrain = createTerrainModel();
    const state = createInitialScenario(terrain);

    expect(stepSimulation(state, terrain, 0.1)).toEqual(stepSimulation(state, terrain, 0.1));
  });

  it("propagates geofence and LOS status to drones", () => {
    const terrain = createTerrainModel();
    const state = createInitialScenario(terrain);
    const next = stepSimulation(state, terrain, 0.1);

    expect(typeof next.drones[0].breach).toBe("boolean");
    expect(typeof next.drones[0].losClear).toBe("boolean");
  });
});
