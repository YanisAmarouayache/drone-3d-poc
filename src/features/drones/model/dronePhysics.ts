import { droneDefaults, simulationConfig } from "../../../shared/config/simulationConfig";
import { clampLength2D, length2D, normalize2D, subtract } from "../../../shared/math/vector";
import type { TerrainModel, DroneState } from "../../simulation/model/types";

export function stepDrone(
  drone: DroneState,
  terrain: Pick<TerrainModel, "getElevation">,
  dt: number,
): DroneState {
  const waypoint = drone.path[drone.waypointIndex];
  const toWaypoint = subtract(waypoint, drone.position);
  const direction = normalize2D(toWaypoint);
  const acceleratedVelocity = {
    x: drone.velocity.x + direction.x * drone.acceleration * dt,
    y: drone.velocity.y,
    z: drone.velocity.z + direction.z * drone.acceleration * dt,
  };
  const clampedVelocity = clampLength2D(acceleratedVelocity, drone.maxSpeed);
  const nextX = drone.position.x + clampedVelocity.x * dt;
  const nextZ = drone.position.z + clampedVelocity.z * dt;
  const targetY = terrain.getElevation(nextX, nextZ) + drone.desiredAGL;
  const deltaY = targetY - drone.position.y;
  const verticalLimit =
    deltaY >= 0 ? drone.maxClimbRate * dt : drone.maxDescentRate * dt;
  const stepY =
    deltaY >= 0 ? Math.min(deltaY, verticalLimit) : Math.max(deltaY, -verticalLimit);
  const nextPosition = {
    x: nextX,
    y: drone.position.y + stepY,
    z: nextZ,
  };
  const reachedWaypoint = length2D(subtract(waypoint, nextPosition)) <= drone.waypointRadius;
  const nextTrail = [...drone.trail, nextPosition].slice(-simulationConfig.trailLength);

  return {
    ...drone,
    position: nextPosition,
    velocity: { ...clampedVelocity, y: stepY / dt },
    waypointIndex: reachedWaypoint ? (drone.waypointIndex + 1) % drone.path.length : drone.waypointIndex,
    trail: nextTrail,
  };
}

export function createDronePathPoint(x: number, z: number, terrain: Pick<TerrainModel, "getElevation">) {
  return { x, y: terrain.getElevation(x, z) + droneDefaults.desiredAGL, z };
}
