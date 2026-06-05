import { distance2D } from "../../../shared/math";
import type { NoFlyZone } from "./types";
import type { Vec3 } from "../../../shared/math";

export function isInsideNoFlyZone(position: Vec3, zone: NoFlyZone) {
  return (
    distance2D(position, { x: zone.centerX, z: zone.centerZ }) <= zone.radius &&
    position.y >= zone.minY &&
    position.y <= zone.maxY
  );
}
