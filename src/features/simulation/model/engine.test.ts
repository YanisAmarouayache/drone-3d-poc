import { describe, expect, it } from "vitest";
import { createTerrainModel } from "../../terrain/model/proceduralTerrain";
import { FIXED_STEP_SECONDS, stepSimulation } from "./engine";
import { createScenario } from "./scenario";
import type { DroneState, SimulationState, TerrainModel } from "./types";

function flatTerrain(elevation: number): TerrainModel {
  return {
    widthMeters: 1000,
    depthMeters: 1000,
    minElevation: elevation,
    maxElevation: elevation,
    getElevation: () => elevation,
  };
}

function singleDroneState(drone: DroneState): SimulationState {
  return {
    timeSeconds: 0,
    accumulatorSeconds: 0,
    drones: [drone],
    noFlyZone: { id: "none", centerX: 1e6, centerZ: 1e6, radius: 1, minY: 0, maxY: 1 },
    observer: { position: { x: 0, y: 0, z: 0 } },
    lastLosUpdateSeconds: -Infinity,
  };
}

describe("stepSimulation", () => {
  it("advances time by exactly one fixed step", () => {
    const terrain = createTerrainModel();
    const state = createScenario(terrain);
    const next = stepSimulation(state, terrain, FIXED_STEP_SECONDS);
    expect(next.timeSeconds).toBeCloseTo(FIXED_STEP_SECONDS, 6);
  });

  it("accumulates leftover dt without advancing time", () => {
    const terrain = createTerrainModel();
    const state = createScenario(terrain);
    const next = stepSimulation(state, terrain, FIXED_STEP_SECONDS / 3);
    expect(next.timeSeconds).toBe(0);
    expect(next.accumulatorSeconds).toBeCloseTo(FIXED_STEP_SECONDS / 3, 6);
  });

  it("runs multiple fixed steps when dt covers several", () => {
    const terrain = createTerrainModel();
    const state = createScenario(terrain);
    const next = stepSimulation(state, terrain, FIXED_STEP_SECONDS * 3.5);
    expect(next.timeSeconds).toBeCloseTo(FIXED_STEP_SECONDS * 3, 6);
    expect(next.accumulatorSeconds).toBeCloseTo(FIXED_STEP_SECONDS * 0.5, 5);
  });

  it("is deterministic for same state and dt", () => {
    const terrain = createTerrainModel();
    const state = createScenario(terrain);
    expect(stepSimulation(state, terrain, FIXED_STEP_SECONDS)).toEqual(
      stepSimulation(state, terrain, FIXED_STEP_SECONDS),
    );
  });

  it("creates the required three drones by default", () => {
    const terrain = createTerrainModel();
    const state = createScenario(terrain);
    expect(state.drones).toHaveLength(3);
  });

  it("can create additional drones for performance testing", () => {
    const terrain = createTerrainModel();
    const state = createScenario(terrain, 12);
    expect(state.drones).toHaveLength(12);
    expect(new Set(state.drones.map((drone) => drone.id)).size).toBe(12);
  });

  it("clamps frame dt to avoid spiral-of-death after long pauses", () => {
    const terrain = createTerrainModel();
    const state = createScenario(terrain);
    const next = stepSimulation(state, terrain, 9999);
    expect(next.timeSeconds).toBeLessThanOrEqual(0.2 + FIXED_STEP_SECONDS);
  });

  it("respects maxClimbRate when terrain is below desired AGL", () => {
    const terrain = flatTerrain(0);
    const drone: DroneState = {
      id: "test",
      label: "TEST",
      color: "#fff",
      position: { x: 0, y: 0, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
      path: [
        { x: 0, y: 0, z: 0 },
        { x: 1000, y: 0, z: 0 },
      ],
      waypointIndex: 1,
      acceleration: 0,
      maxSpeed: 0,
      desiredAGL: 500,
      maxClimbRate: 10,
      maxDescentRate: 10,
      breach: false,
      losClear: true,
      trail: [{ x: 0, y: 0, z: 0 }],
    };
    const state = singleDroneState(drone);
    const next = stepSimulation(state, terrain, FIXED_STEP_SECONDS);
    const expectedStep = 10 * FIXED_STEP_SECONDS;
    expect(next.drones[0].position.y).toBeCloseTo(expectedStep, 6);
  });

  it("temporarily loses AGL clearance when terrain rises faster than maxClimbRate", () => {
    let elevation = 0;
    const terrain: TerrainModel = {
      widthMeters: 1000,
      depthMeters: 1000,
      minElevation: 0,
      maxElevation: 10000,
      getElevation: () => elevation,
    };
    const drone: DroneState = {
      id: "test",
      label: "TEST",
      color: "#fff",
      position: { x: 0, y: 100, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
      path: [
        { x: 0, y: 0, z: 0 },
        { x: 1000, y: 0, z: 0 },
      ],
      waypointIndex: 1,
      acceleration: 0,
      maxSpeed: 0,
      desiredAGL: 50,
      maxClimbRate: 5,
      maxDescentRate: 5,
      breach: false,
      losClear: true,
      trail: [{ x: 0, y: 100, z: 0 }],
    };
    elevation = 90;
    const state = singleDroneState(drone);
    const next = stepSimulation(state, terrain, FIXED_STEP_SECONDS);
    const agl = next.drones[0].position.y - elevation;
    expect(agl).toBeLessThan(50);
    expect(next.drones[0].position.y).toBeGreaterThan(100);
  });

  it("produces a no-fly zone breach during the scripted scenario", () => {
    const terrain = createTerrainModel();
    let state = createScenario(terrain);
    let breachedDroneId: string | undefined;

    for (let step = 0; step < 90 * 60; step += 1) {
      state = stepSimulation(state, terrain, FIXED_STEP_SECONDS);
      breachedDroneId = state.drones.find((drone) => drone.breach)?.id;
      if (breachedDroneId) break;
    }

    expect(breachedDroneId).toBe("falcon-1");
  });
});
