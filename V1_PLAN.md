# V1 Serious Delivery Plan - Harmattan AI Drone 3D Simulation

## Objective

Deliver a serious V1 before **Wednesday, June 10, 7pm CET**.

The V1 must demonstrate:

- a mountainous desert 3D environment;
- 3+ high-speed drones following paths;
- smooth kinematic movement with acceleration, max velocity, and limited climb/descent rate;
- terrain-aware altitude using AGL;
- a 3D cylindrical No-Fly Zone;
- visual breach alerts;
- Line of Sight checks against terrain;
- stable rendering performance;
- a clean architecture that can be explained in a 45-minute technical session.

The main goal is not photorealism. The main goal is a reliable, mathematically defensible, visually clear simulation.

## Core Strategy

Use:

- React
- Vite
- TypeScript
- Three.js through React Three Fiber
- Drei for camera/helpers
- Vitest for simulation unit tests

Avoid in V1:

- CesiumJS as the main renderer;
- Google Cloud / Photorealistic 3D Tiles as a runtime dependency;
- live map terrain APIs;
- using streamed mesh geometry as the physics terrain source.

V1 terrain must be local and deterministic.

## Non-Negotiable Principles

The implementation must preserve these five principles:

1. **Simulation engine separated from rendering**
   - Pure TypeScript.
   - No React imports.
   - No Three.js imports.
   - State + `dt` in, next state out.

2. **3D geofencing with a cylinder**
   - Horizontal radius check.
   - Altitude range check.
   - Breach only when both are true.

3. **Terrain-aware drone movement**
   - Drones target `terrainElevation + desiredAGL`.
   - Altitude changes are limited by climb/descent rates.
   - No teleporting to target altitude.

4. **Line Of Sight sampled against terrain**
   - Observer-to-drone segment sampled with 48 points.
   - Terrain above the line means blocked.
   - LOS is visualized and cached.

5. **Separate performance loops**
   - Render/simulation near 60 Hz.
   - HUD telemetry at 10 Hz.
   - LOS checks at 5 Hz.
   - Avoid React state updates every frame.

## Target Architecture

```txt
src/
  simulation/
    types.ts
    math.ts
    terrain.ts
    dronePhysics.ts
    geofence.ts
    los.ts
    engine.ts
    scenario.ts

  scene/
    SimulationCanvas.tsx
    TerrainMesh.tsx
    DroneEntity.tsx
    DroneTrail.tsx
    NoFlyZone.tsx
    LineOfSight.tsx
    GroundStation.tsx

  ui/
    TelemetryPanel.tsx
    AlertsPanel.tsx
    PerformancePanel.tsx

  App.tsx
```

## Simulation Model

Use a local metric world:

```txt
x = horizontal east/west meters
z = horizontal north/south meters
y = altitude MSL meters
```

AGL calculation:

```txt
terrainMSL = terrain.getElevation(x, z)
AGL = drone.position.y - terrainMSL
```

Drone state should include:

```ts
type DroneState = {
  id: string;
  position: Vec3;
  velocity: Vec3;
  path: Vec3[];
  waypointIndex: number;
  maxSpeed: number;
  acceleration: number;
  desiredAGL: number;
  maxClimbRate: number;
  maxDescentRate: number;
  breach: boolean;
  losClear: boolean;
};
```

No-Fly Zone:

```ts
type NoFlyZone = {
  centerX: number;
  centerZ: number;
  radius: number;
  minY: number;
  maxY: number;
};
```

## Terrain Strategy

V1 must use a deterministic terrain grid generated locally.

Implementation:

- Generate a height grid once at startup from a fixed seed.
- Use that grid to render the terrain mesh.
- Use the same grid for `terrain.getElevation(x, z)`.
- Use bilinear interpolation for smooth elevation queries.

Terrain should look like a mountainous desert:

- ridge-like mountain chains;
- canyon/depression features;
- sand/rock colors;
- directional light;
- optional light fog for depth.

Optional V1.5:

- Add a local heightmap file under `public/terrain/`.
- Convert grayscale pixels to elevation.
- Keep procedural terrain as fallback.

## Rendering Plan

The first screen is the simulation, not a landing page.

Scene must include:

- full-screen 3D canvas;
- mountainous desert terrain;
- at least 3 drones with distinct colors;
- visible trails or planned paths;
- semi-transparent red NFZ cylinder;
- ground observer station;
- LOS lines from station to each drone;
- breach alert state on drone and NFZ.

HUD must include:

- FPS;
- simulation time;
- per-drone speed;
- per-drone MSL altitude;
- per-drone AGL;
- per-drone NFZ status;
- per-drone LOS status.

The UI should be compact, technical, and operational.

## Movement Implementation

Horizontal movement:

```txt
desiredDirection = normalize(currentWaypoint - currentPosition on XZ)
velocityXZ += desiredDirection * acceleration * dt
velocityXZ = clampLength(velocityXZ, maxSpeed)
positionXZ += velocityXZ * dt
```

Waypoint handling:

- When a drone is within a small radius of a waypoint, advance to the next waypoint.
- Paths loop so the demo keeps running.

Vertical movement:

```txt
targetY = terrain.getElevation(position.x, position.z) + desiredAGL
deltaY = targetY - position.y

if deltaY >= 0:
  stepY = min(deltaY, maxClimbRate * dt)
else:
  stepY = max(deltaY, -maxDescentRate * dt)

position.y += stepY
```

This must make terrain following smooth and physically constrained.

## Geofence Implementation

For each drone:

```txt
dx = drone.x - nfz.centerX
dz = drone.z - nfz.centerZ
insideHorizontal = sqrt(dx * dx + dz * dz) <= nfz.radius
insideAltitude = drone.y >= nfz.minY && drone.y <= nfz.maxY
breach = insideHorizontal && insideAltitude
```

Visual response:

- Drone turns red or pulses.
- NFZ cylinder becomes brighter/pulses.
- HUD shows a clear warning.

## LOS Implementation

Observer:

- Place a ground station at a fixed terrain-aware position.
- Its `y` should be `terrain.getElevation(x, z) + observerHeight`.

LOS check:

```txt
for each sample from 1 to sampleCount - 1:
  sample position = lerp(observer, drone, t)
  terrainY = terrain.getElevation(sample.x, sample.z)
  if terrainY > sample.y:
    return blocked
return clear
```

Defaults:

- `sampleCount = 48`.
- LOS update frequency: `5 Hz`.
- Cache status between checks.

Visual response:

- Green line = clear.
- Red line = blocked.

## Performance Plan

Use separate frequencies:

```txt
render/useFrame:     browser frame rate
simulation step:     uses dt, target around 60 Hz
HUD snapshot:        10 Hz
LOS recompute:        5 Hz
```

Rules:

- Do not call React `setState` for drone positions every frame.
- Keep high-frequency simulation state in refs or a small external store.
- React receives telemetry snapshots only.
- LOS should not be recomputed every render frame.

## Test Plan

Use Vitest for pure simulation tests.

Required tests:

- `geofence`
  - outside horizontal radius returns no breach;
  - inside radius but below altitude range returns no breach;
  - inside radius but above altitude range returns no breach;
  - inside radius and altitude range returns breach.

- `dronePhysics`
  - horizontal speed is clamped to `maxSpeed`;
  - vertical climb is clamped by `maxClimbRate * dt`;
  - vertical descent is clamped by `maxDescentRate * dt`;
  - position changes consistently when `dt` changes.

- `los`
  - clear when terrain stays below line;
  - blocked when terrain intersects line;
  - deterministic for same inputs.

- `terrain`
  - `getElevation` returns stable values;
  - interpolation is bounded between neighboring samples.

Manual acceptance:

- app starts with one command;
- scene is not blank;
- terrain is visibly mountainous/desert-like;
- 3 drones move continuously;
- one drone visibly breaches NFZ during the demo loop;
- LOS changes are visible;
- HUD remains readable;
- FPS remains stable enough for a smooth demo.

## Delivery Schedule

### Day 1 - Foundation

- Scaffold Vite React TypeScript app.
- Add React Three Fiber and Drei.
- Create full-screen canvas.
- Implement procedural terrain grid and mesh.
- Add orbit camera, lights, and basic styling.

### Day 2 - Simulation Core

- Add simulation types, math helpers, terrain sampling.
- Implement drone physics with `dt`.
- Add 3 drones following looping paths.
- Render drones and trails.

### Day 3 - NFZ

- Implement cylinder geofence math.
- Render transparent cylinder.
- Add breach visual states.
- Add first telemetry HUD.

### Day 4 - LOS And Performance

- Implement ground station.
- Implement LOS sampling.
- Add green/red LOS lines.
- Throttle LOS to 5 Hz.
- Throttle HUD to 10 Hz.

### Day 5 - Tests And Polish

- Add Vitest.
- Cover terrain, physics, geofence, LOS.
- Polish visuals and HUD.
- Add README run instructions and architecture explanation.

### Day 6 - Demo Preparation

- Run build/tests.
- Verify FPS and visual behavior.
- Prepare 45-minute walkthrough.
- Prepare final submission notes.

## Optional Enhancements Only After V1 Works

- Camera follow mode.
- Toggle LOS/NFZ/trails.
- Local heightmap file from prepared DEM/image.
- Local 3D Tiles visual layer.
- WebWorker simulation.
- GPU instancing for many drones.

Do not start optional enhancements until the V1 acceptance criteria are met.

## Interview Narrative

Main explanation:

> I chose a deterministic local simulation because the evaluation focuses on physics, geofencing, LOS, and performance. The renderer visualizes state, but the simulation engine owns the math and can be tested without the browser.

Terrain explanation:

> The same local height grid drives rendering, AGL, and LOS. This avoids API availability issues and ensures the math matches what is shown on screen.

Cesium / 3D Tiles explanation:

> CesiumJS and 3D Tiles are strong options for a future geospatial renderer. For this one-week challenge, I kept them out of the core path to reduce runtime risk. The architecture remains renderer-agnostic.

Performance explanation:

> Rendering, telemetry, and LOS run at different frequencies. React does not update every frame, and LOS is throttled and cached.

## Definition Of Done

V1 is complete when:

- the app runs locally with a single documented command;
- 3+ drones fly smoothly over mountainous terrain;
- movement uses acceleration, max speed, and limited climb/descent;
- AGL and MSL are displayed;
- NFZ breach is mathematically correct and visually obvious;
- LOS is computed against terrain and visualized;
- HUD updates without hurting rendering;
- pure simulation functions have focused unit tests;
- README explains architecture, trade-offs, and demo controls.

