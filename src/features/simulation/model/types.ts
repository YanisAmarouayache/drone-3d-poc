import type { Vec3 } from "../../../shared/math";

export type TerrainModel = {
  widthMeters: number;
  depthMeters: number;
  minElevation: number;
  maxElevation: number;
  getElevation: (x: number, z: number) => number;
};

export type DroneState = {
  id: string;
  label: string;
  color: string;
  position: Vec3;
  velocity: Vec3;
  path: Vec3[];
  waypointIndex: number;
  acceleration: number;
  maxSpeed: number;
  desiredAGL: number;
  maxClimbRate: number;
  maxDescentRate: number;
  breach: boolean;
  losClear: boolean;
  trail: Vec3[];
};

export type NoFlyZone = {
  id: string;
  centerX: number;
  centerZ: number;
  radius: number;
  minY: number;
  maxY: number;
};

export type GroundObserver = {
  position: Vec3;
};

export type SimulationState = {
  timeSeconds: number;
  drones: DroneState[];
  noFlyZone: NoFlyZone;
  observer: GroundObserver;
  lastLosUpdateSeconds: number;
  accumulatorSeconds: number;
};
