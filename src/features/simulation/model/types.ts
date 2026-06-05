import type { Vec3 } from "../../../shared/types/geometry";

export type HeightGrid = {
  size: number;
  values: Float32Array;
};

export type TerrainModel = {
  widthMeters: number;
  depthMeters: number;
  minElevation: number;
  maxElevation: number;
  grid: HeightGrid;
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
  waypointRadius: number;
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
  id: string;
  position: Vec3;
};

export type SimulationState = {
  timeSeconds: number;
  drones: DroneState[];
  noFlyZones: NoFlyZone[];
  observer: GroundObserver;
  lastLosUpdateSeconds: number;
};

export type DroneTelemetry = {
  id: string;
  label: string;
  color: string;
  speed: number;
  msl: number;
  agl: number;
  climbRate: number;
  breach: boolean;
  losClear: boolean;
};

export type TelemetrySnapshot = {
  timeSeconds: number;
  paused: boolean;
  drones: DroneTelemetry[];
  activeBreaches: string[];
};
