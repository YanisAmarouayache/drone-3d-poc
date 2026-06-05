import { losConfig, simulationConfig } from "../../../shared/config/simulationConfig";
import { stepDrone } from "../../drones/model/dronePhysics";
import { isInsideNoFlyZone } from "../../geofence/model/geofence";
import { computeLineOfSight } from "../../line-of-sight/model/los";
import type { SimulationState, TerrainModel } from "./types";

export function stepSimulation(
  state: SimulationState,
  terrain: TerrainModel,
  dt: number,
): SimulationState {
  const boundedDt = Math.min(dt, simulationConfig.maxDt);
  const nextTime = state.timeSeconds + boundedDt;
  const shouldUpdateLos =
    nextTime - state.lastLosUpdateSeconds >= 1 / simulationConfig.losHz;

  const drones = state.drones.map((drone) => {
    const steppedDrone = stepDrone(drone, terrain, boundedDt);
    const breach = state.noFlyZones.some((zone) =>
      isInsideNoFlyZone(steppedDrone.position, zone),
    );
    const losClear = shouldUpdateLos
      ? computeLineOfSight(
          state.observer.position,
          steppedDrone.position,
          terrain,
          losConfig.sampleCount,
        ).clear
      : drone.losClear;

    return { ...steppedDrone, breach, losClear };
  });

  return {
    ...state,
    timeSeconds: nextTime,
    lastLosUpdateSeconds: shouldUpdateLos ? nextTime : state.lastLosUpdateSeconds,
    drones,
  };
}
