import { describe, expect, it } from "vitest";
import type { DroneState } from "../../simulation/model/types";
import { stepDrone } from "../model/dronePhysics";

function makeDrone(overrides: Partial<DroneState> = {}): DroneState {
  return {
    id: "test",
    label: "Test",
    color: "#fff",
    position: { x: 0, y: 100, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    path: [
      { x: 0, y: 100, z: 0 },
      { x: 1000, y: 100, z: 0 },
    ],
    waypointIndex: 1,
    acceleration: 1000,
    maxSpeed: 100,
    desiredAGL: 100,
    maxClimbRate: 10,
    maxDescentRate: 20,
    waypointRadius: 10,
    breach: false,
    losClear: true,
    trail: [{ x: 0, y: 100, z: 0 }],
    ...overrides,
  };
}

describe("stepDrone", () => {
  it("clamps horizontal speed to maxSpeed", () => {
    const next = stepDrone(makeDrone(), { getElevation: () => 0 }, 1);

    expect(Math.hypot(next.velocity.x, next.velocity.z)).toBeLessThanOrEqual(100);
  });

  it("clamps climb rate", () => {
    const next = stepDrone(makeDrone({ position: { x: 0, y: 100, z: 0 } }), { getElevation: () => 200 }, 1);

    expect(next.position.y - 100).toBe(10);
  });

  it("clamps descent rate", () => {
    const next = stepDrone(makeDrone({ position: { x: 0, y: 200, z: 0 } }), { getElevation: () => 0 }, 1);

    expect(200 - next.position.y).toBe(20);
  });

  it("is deterministic for same input and dt", () => {
    const drone = makeDrone();
    const terrain = { getElevation: () => 0 };

    expect(stepDrone(drone, terrain, 0.16)).toEqual(stepDrone(drone, terrain, 0.16));
  });
});
