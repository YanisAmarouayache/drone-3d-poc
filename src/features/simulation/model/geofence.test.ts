import { describe, expect, it } from "vitest";
import { isInsideNoFlyZone } from "./geofence";
import type { NoFlyZone } from "./types";

const zone: NoFlyZone = {
  id: "test",
  centerX: 0,
  centerZ: 0,
  radius: 100,
  minY: 50,
  maxY: 150,
};

describe("isInsideNoFlyZone", () => {
  it("requires horizontal and altitude intersection", () => {
    expect(isInsideNoFlyZone({ x: 120, y: 100, z: 0 }, zone)).toBe(false);
    expect(isInsideNoFlyZone({ x: 20, y: 40, z: 0 }, zone)).toBe(false);
    expect(isInsideNoFlyZone({ x: 20, y: 160, z: 0 }, zone)).toBe(false);
    expect(isInsideNoFlyZone({ x: 20, y: 100, z: 20 }, zone)).toBe(true);
  });
});
