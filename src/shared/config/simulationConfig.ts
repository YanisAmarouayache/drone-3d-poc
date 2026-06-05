export const terrainConfig = {
  seed: 42,
  widthMeters: 3000,
  depthMeters: 3000,
  segments: 128,
  minElevation: 0,
  maxElevation: 520,
};

export const simulationConfig = {
  maxDt: 1 / 20,
  telemetryHz: 10,
  losHz: 5,
  trailLength: 90,
};

export const losConfig = {
  sampleCount: 48,
  observerHeight: 24,
};

export const noFlyZoneConfig = {
  id: "NFZ-A",
  centerX: 80,
  centerZ: -20,
  radius: 310,
  minY: 170,
  maxY: 360,
};

export const droneDefaults = {
  acceleration: 85,
  maxSpeed: 95,
  desiredAGL: 130,
  maxClimbRate: 22,
  maxDescentRate: 28,
  waypointRadius: 45,
};
