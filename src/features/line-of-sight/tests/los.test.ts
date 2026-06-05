import { describe, expect, it } from "vitest";
import { computeLineOfSight } from "../model/los";

describe("computeLineOfSight", () => {
  it("returns clear when terrain stays below line", () => {
    const result = computeLineOfSight(
      { x: 0, y: 100, z: 0 },
      { x: 100, y: 100, z: 0 },
      { getElevation: () => 20 },
      16,
    );

    expect(result.clear).toBe(true);
  });

  it("returns blocked when terrain crosses line", () => {
    const result = computeLineOfSight(
      { x: 0, y: 80, z: 0 },
      { x: 100, y: 80, z: 0 },
      { getElevation: (x) => (x > 40 && x < 60 ? 120 : 10) },
      16,
    );

    expect(result.clear).toBe(false);
    expect(result.obstruction).toBeDefined();
  });

  it("is deterministic for same inputs", () => {
    const terrain = { getElevation: (x: number, z: number) => x * 0.1 + z * 0.2 };
    const first = computeLineOfSight({ x: 0, y: 30, z: 0 }, { x: 50, y: 40, z: 20 }, terrain, 24);
    const second = computeLineOfSight({ x: 0, y: 30, z: 0 }, { x: 50, y: 40, z: 20 }, terrain, 24);

    expect(second).toEqual(first);
  });
});
