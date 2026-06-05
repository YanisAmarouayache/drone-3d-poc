import {
  droneDefaults,
  losConfig,
  noFlyZoneConfig,
} from "../../../shared/config/simulationConfig";
import type { DroneState, NoFlyZone, SimulationState, TerrainModel } from "./types";

function makePoint(x: number, z: number, terrain: Pick<TerrainModel, "getElevation">, agl = droneDefaults.desiredAGL) {
  return { x, y: terrain.getElevation(x, z) + agl, z };
}

function makeDrone(
  id: string,
  label: string,
  color: string,
  path: ReturnType<typeof makePoint>[],
  overrides: Partial<DroneState> = {},
): DroneState {
  return {
    id,
    label,
    color,
    position: path[0],
    velocity: { x: 0, y: 0, z: 0 },
    path,
    waypointIndex: 1,
    acceleration: droneDefaults.acceleration,
    maxSpeed: droneDefaults.maxSpeed,
    desiredAGL: droneDefaults.desiredAGL,
    maxClimbRate: droneDefaults.maxClimbRate,
    maxDescentRate: droneDefaults.maxDescentRate,
    waypointRadius: droneDefaults.waypointRadius,
    breach: false,
    losClear: true,
    trail: [path[0]],
    ...overrides,
  };
}

export function createInitialScenario(terrain: TerrainModel): SimulationState {
  const noFlyZone: NoFlyZone = noFlyZoneConfig;
  const observerX = -930;
  const observerZ = -720;
  const observer = {
    id: "OBS-1",
    position: {
      x: observerX,
      y: terrain.getElevation(observerX, observerZ) + losConfig.observerHeight,
      z: observerZ,
    },
  };

  return {
    timeSeconds: 0,
    noFlyZones: [noFlyZone],
    observer,
    lastLosUpdateSeconds: -Infinity,
    drones: [
      makeDrone(
        "falcon-1",
        "Falcon-1",
        "#fbbf24",
        [
          makePoint(-820, -160, terrain, 175),
          makePoint(-240, -90, terrain, 175),
          makePoint(90, -25, terrain, 175),
          makePoint(560, 110, terrain, 175),
          makePoint(900, 420, terrain, 175),
          makePoint(-820, -160, terrain, 175),
        ],
        {
          desiredAGL: 175,
          maxSpeed: 118,
          acceleration: 105,
          maxClimbRate: 30,
          maxDescentRate: 34,
        },
      ),
      makeDrone(
        "ridge-2",
        "Ridge-2",
        "#38bdf8",
        [
          makePoint(-980, 640, terrain, 115),
          makePoint(-620, 360, terrain, 115),
          makePoint(-140, 520, terrain, 115),
          makePoint(420, 740, terrain, 115),
          makePoint(880, 480, terrain, 115),
          makePoint(-980, 640, terrain, 115),
        ],
        {
          desiredAGL: 115,
          maxSpeed: 86,
          acceleration: 70,
          maxClimbRate: 18,
          maxDescentRate: 24,
        },
      ),
      makeDrone(
        "scout-3",
        "Scout-3",
        "#a78bfa",
        [
          makePoint(-760, -940, terrain, 95),
          makePoint(-420, -520, terrain, 95),
          makePoint(30, -740, terrain, 95),
          makePoint(520, -520, terrain, 95),
          makePoint(940, -890, terrain, 95),
          makePoint(-760, -940, terrain, 95),
        ],
        {
          desiredAGL: 95,
          maxSpeed: 102,
          acceleration: 92,
          maxClimbRate: 16,
          maxDescentRate: 22,
        },
      ),
    ],
  };
}
