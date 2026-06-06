import type { DroneState, NoFlyZone, SimulationState, TerrainModel } from "./types";

const defaults = {
  acceleration: 95,
  maxSpeed: 125,
  desiredAGL: 240,
  maxClimbRate: 90,
  maxDescentRate: 75,
};

function point(x: number, z: number, terrain: TerrainModel, agl = defaults.desiredAGL) {
  return { x, y: terrain.getElevation(x, z) + agl, z };
}

function drone(id: string, label: string, color: string, path: ReturnType<typeof point>[], overrides: Partial<DroneState> = {}): DroneState {
  if (path.length < 2) {
    throw new Error(`Drone "${id}" path must contain at least 2 waypoints (got ${path.length}).`);
  }
  return {
    id,
    label,
    color,
    position: path[0],
    velocity: { x: 0, y: 0, z: 0 },
    path,
    waypointIndex: 1,
    acceleration: defaults.acceleration,
    maxSpeed: defaults.maxSpeed,
    desiredAGL: defaults.desiredAGL,
    maxClimbRate: defaults.maxClimbRate,
    maxDescentRate: defaults.maxDescentRate,
    breach: false,
    losClear: true,
    trail: [path[0]],
    ...overrides,
  };
}

export function createScenario(terrain: TerrainModel): SimulationState {
  const noFlyCenterY = terrain.getElevation(140, -80) + 260;
  const noFlyZone: NoFlyZone = {
    id: "NFZ-A",
    centerX: 140,
    centerZ: -80,
    radius: 360,
    minY: noFlyCenterY - 160,
    maxY: noFlyCenterY + 180,
  };
  const observerX = -1080;
  const observerZ = -820;

  return {
    timeSeconds: 0,
    accumulatorSeconds: 0,
    noFlyZone,
    observer: {
      position: {
        x: observerX,
        y: terrain.getElevation(observerX, observerZ) + 32,
        z: observerZ,
      },
    },
    lastLosUpdateSeconds: -Infinity,
    drones: [
      drone("falcon-1", "FALCON-1", "#f59e0b", [
        point(-1040, -240, terrain, 260),
        point(-360, -120, terrain, 260),
        point(130, -80, terrain, 260),
        point(740, 160, terrain, 260),
        point(1120, 520, terrain, 260),
        point(-1040, -240, terrain, 260),
      ], { desiredAGL: 260, maxSpeed: 135, acceleration: 105, maxClimbRate: 105, maxDescentRate: 82 }),
      drone("ridge-2", "RIDGE-2", "#38bdf8", [
        point(-1180, 720, terrain, 220),
        point(-680, 420, terrain, 220),
        point(-120, 620, terrain, 220),
        point(540, 820, terrain, 220),
        point(1040, 500, terrain, 220),
        point(-1180, 720, terrain, 220),
      ], { desiredAGL: 220, maxSpeed: 88, acceleration: 70, maxClimbRate: 95, maxDescentRate: 70 }),
      drone("scout-3", "SCOUT-3", "#a78bfa", [
        point(-940, -1080, terrain, 210),
        point(-520, -600, terrain, 210),
        point(80, -820, terrain, 210),
        point(720, -540, terrain, 210),
        point(1160, -980, terrain, 210),
        point(-940, -1080, terrain, 210),
      ], { desiredAGL: 210, maxSpeed: 105, acceleration: 88, maxClimbRate: 90, maxDescentRate: 70 }),
    ],
  };
}
