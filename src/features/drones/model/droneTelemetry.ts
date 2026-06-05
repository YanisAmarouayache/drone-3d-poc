import { length2D } from "../../../shared/math/vector";
import type { DroneState, DroneTelemetry, TerrainModel } from "../../simulation/model/types";

export function getDroneTelemetry(
  drone: DroneState,
  terrain: Pick<TerrainModel, "getElevation">,
): DroneTelemetry {
  const terrainY = terrain.getElevation(drone.position.x, drone.position.z);
  return {
    id: drone.id,
    label: drone.label,
    color: drone.color,
    speed: length2D(drone.velocity),
    msl: drone.position.y,
    agl: drone.position.y - terrainY,
    climbRate: drone.velocity.y,
    breach: drone.breach,
    losClear: drone.losClear,
  };
}
