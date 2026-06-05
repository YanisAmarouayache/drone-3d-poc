import { describe, expect, it } from "vitest";
import { isInsideNoFlyZone } from "../model/geofence";
import type { NoFlyZone } from "../../simulation/model/types";

const zone: NoFlyZone = {
  id: "test",
  centerX: 0,
  centerZ: 0,
  radius: 100,
  minY: 50,
  maxY: 150,
};

describe("isInsideNoFlyZone", () => {
  it("returns false outside horizontal radius", () => {
    expect(isInsideNoFlyZone({ x: 120, y: 100, z: 0 }, zone)).toBe(false);
  });

  it("returns false inside radius but below min altitude", () => {
    expect(isInsideNoFlyZone({ x: 20, y: 40, z: 0 }, zone)).toBe(false);
  });

  it("returns false inside radius but above max altitude", () => {
    expect(isInsideNoFlyZone({ x: 20, y: 160, z: 0 }, zone)).toBe(false);
  });

  it("returns true inside radius and altitude range", () => {
    expect(isInsideNoFlyZone({ x: 20, y: 100, z: 20 }, zone)).toBe(true);
  });
});
