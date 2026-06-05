import type { Vec3 } from "../../../shared/types/geometry";
import { distance2D } from "../../../shared/math/vector";
import type { NoFlyZone } from "../../simulation/model/types";

export function isInsideNoFlyZone(position: Vec3, zone: NoFlyZone) {
  const insideHorizontal =
    distance2D(position, { x: zone.centerX, z: zone.centerZ }) <= zone.radius;
  const insideAltitude = position.y >= zone.minY && position.y <= zone.maxY;
  return insideHorizontal && insideAltitude;
}
