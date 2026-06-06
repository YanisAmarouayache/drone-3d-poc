import { clampLength2D, length2D, normalize2D } from "../../../shared/math";
import { computeLineOfSight } from "./los";
import { isInsideNoFlyZone } from "./geofence";
import type { DroneState, SimulationState, TerrainModel } from "./types";

export const FIXED_STEP_SECONDS = 1 / 60;
export const LOS_INTERVAL_SECONDS = 0.2;
export const WAYPOINT_ACCEPT_RADIUS_METERS = 55;
export const TRAIL_MAX_POINTS = 120;
const MAX_FRAME_DT_SECONDS = 0.2;

function stepDrone(drone: DroneState, terrain: TerrainModel, dt: number): DroneState {
  const waypoint = drone.path[drone.waypointIndex];
  const toWaypoint = {
    x: waypoint.x - drone.position.x,
    y: 0,
    z: waypoint.z - drone.position.z,
  };
  const direction = normalize2D(toWaypoint);
  const velocity = clampLength2D(
    {
      x: drone.velocity.x + direction.x * drone.acceleration * dt,
      y: drone.velocity.y,
      z: drone.velocity.z + direction.z * drone.acceleration * dt,
    },
    drone.maxSpeed,
  );
  const nextX = drone.position.x + velocity.x * dt;
  const nextZ = drone.position.z + velocity.z * dt;
  const terrainY = terrain.getElevation(nextX, nextZ);
  const targetY = terrainY + drone.desiredAGL;
  const deltaY = targetY - drone.position.y;
  const verticalLimit = deltaY >= 0 ? drone.maxClimbRate * dt : drone.maxDescentRate * dt;
  const stepY = deltaY >= 0 ? Math.min(deltaY, verticalLimit) : Math.max(deltaY, -verticalLimit);
  const position = { x: nextX, y: drone.position.y + stepY, z: nextZ };
  const distanceToWaypoint = length2D({ x: waypoint.x - position.x, z: waypoint.z - position.z });
  const nextWaypointIndex = distanceToWaypoint < WAYPOINT_ACCEPT_RADIUS_METERS
    ? (drone.waypointIndex + 1) % drone.path.length
    : drone.waypointIndex;
  const trail = drone.trail.length >= TRAIL_MAX_POINTS
    ? [...drone.trail.slice(drone.trail.length - TRAIL_MAX_POINTS + 1), position]
    : [...drone.trail, position];

  return {
    ...drone,
    position,
    velocity: { ...velocity, y: stepY / dt },
    waypointIndex: nextWaypointIndex,
    trail,
  };
}

export function stepSimulation(state: SimulationState, terrain: TerrainModel, dt: number): SimulationState {
  const safeDt = Math.min(Math.max(dt, 0), MAX_FRAME_DT_SECONDS);
  let accumulator = state.accumulatorSeconds + safeDt;
  let timeSeconds = state.timeSeconds;
  let drones = state.drones;
  let lastLosUpdateSeconds = state.lastLosUpdateSeconds;

  while (accumulator + 1e-9 >= FIXED_STEP_SECONDS) {
    timeSeconds += FIXED_STEP_SECONDS;
    accumulator -= FIXED_STEP_SECONDS;
    const shouldUpdateLos = timeSeconds - lastLosUpdateSeconds >= LOS_INTERVAL_SECONDS;
    drones = drones.map((current) => {
      const next = stepDrone(current, terrain, FIXED_STEP_SECONDS);
      return {
        ...next,
        breach: isInsideNoFlyZone(next.position, state.noFlyZone),
        losClear: shouldUpdateLos
          ? computeLineOfSight(state.observer.position, next.position, terrain)
          : current.losClear,
      };
    });
    if (shouldUpdateLos) {
      lastLosUpdateSeconds = timeSeconds;
    }
  }

  return {
    ...state,
    timeSeconds,
    accumulatorSeconds: accumulator,
    drones,
    lastLosUpdateSeconds,
  };
}
