import { clampLength2D, length2D, normalize2D } from "../../../shared/math";
import { computeLineOfSight } from "./los";
import { isInsideNoFlyZone } from "./geofence";
import type { DroneState, SimulationState, TerrainModel } from "./types";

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
  const targetY = terrain.getElevation(nextX, nextZ) + drone.desiredAGL;
  const deltaY = targetY - drone.position.y;
  const verticalLimit = deltaY >= 0 ? drone.maxClimbRate * dt : drone.maxDescentRate * dt;
  const stepY = deltaY >= 0 ? Math.min(deltaY, verticalLimit) : Math.max(deltaY, -verticalLimit);
  const minimumSafeY = terrain.getElevation(nextX, nextZ) + Math.min(90, drone.desiredAGL * 0.55);
  const position = { x: nextX, y: Math.max(drone.position.y + stepY, minimumSafeY), z: nextZ };
  const nextWaypointIndex = length2D({ x: waypoint.x - position.x, z: waypoint.z - position.z }) < 55
    ? (drone.waypointIndex + 1) % drone.path.length
    : drone.waypointIndex;

  return {
    ...drone,
    position,
    velocity: { ...velocity, y: stepY / dt },
    waypointIndex: nextWaypointIndex,
    trail: [...drone.trail, position].slice(-120),
  };
}

export function stepSimulation(state: SimulationState, terrain: TerrainModel, dt: number): SimulationState {
  const boundedDt = Math.min(dt, 1 / 20);
  const timeSeconds = state.timeSeconds + boundedDt;
  const shouldUpdateLos = timeSeconds - state.lastLosUpdateSeconds >= 0.2;
  const drones = state.drones.map((current) => {
    const drone = stepDrone(current, terrain, boundedDt);
    return {
      ...drone,
      breach: isInsideNoFlyZone(drone.position, state.noFlyZone),
      losClear: shouldUpdateLos ? computeLineOfSight(state.observer.position, drone.position, terrain, 48) : current.losClear,
    };
  });

  return {
    ...state,
    timeSeconds,
    drones,
    lastLosUpdateSeconds: shouldUpdateLos ? timeSeconds : state.lastLosUpdateSeconds,
  };
}
