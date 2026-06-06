# Final Render Plan - Feature Pattern React

## Objective

Build the final Harmattan AI drone simulation as a serious React application, not as a monolithic Three.js demo.

The final version must preserve the validated technical decisions:

- React + Vite + TypeScript;
- React Three Fiber and Drei for rendering;
- deterministic local terrain;
- pure TypeScript simulation logic;
- cylindrical 3D No-Fly Zone;
- terrain-aware Line Of Sight;
- separate performance loops for rendering, telemetry, and LOS;
- focused Vitest coverage for math-heavy behavior.

The project should feel like a compact aerospace / spatial-awareness tool and should be easy to explain during a 45-minute technical interview.

## Architecture Principle

Use a **feature-based React architecture**.

Avoid organizing the project only by technical layer, such as one large `scene/`, one large `ui/`, and one large `simulation/` folder.

Instead, group code by domain capability:

- simulation orchestration;
- terrain;
- drones;
- geofence;
- line of sight;
- telemetry;
- scene composition;
- controls.

Each feature owns its model logic, rendering components, UI fragments, hooks, and tests when relevant.

## Target Folder Structure

```txt
src/
  app/
    App.tsx
    AppProviders.tsx
    routes.tsx

  shared/
    math/
      vector.ts
      clamp.ts
      interpolation.ts
    types/
      geometry.ts
    config/
      simulationConfig.ts
    ui/
      Panel.tsx
      StatusBadge.tsx
      IconButton.tsx

  features/
    simulation/
      model/
        types.ts
        engine.ts
        scenario.ts
      hooks/
        useSimulationLoop.ts
        useSimulationStore.ts
      tests/
        engine.test.ts

    terrain/
      model/
        terrain.ts
        generateHeightGrid.ts
      scene/
        TerrainMesh.tsx
      tests/
        terrain.test.ts

    drones/
      model/
        dronePhysics.ts
        droneTelemetry.ts
      scene/
        DroneEntity.tsx
        DroneTrail.tsx
        DroneRoute.tsx
      ui/
        DroneTelemetryRow.tsx
      tests/
        dronePhysics.test.ts

    geofence/
      model/
        geofence.ts
      scene/
        NoFlyZoneCylinder.tsx
      ui/
        GeofenceAlert.tsx
      tests/
        geofence.test.ts

    line-of-sight/
      model/
        los.ts
      scene/
        LineOfSightBeam.tsx
        GroundStation.tsx
      tests/
        los.test.ts

    telemetry/
      hooks/
        useTelemetrySnapshot.ts
        useFpsMeter.ts
      ui/
        TelemetryPanel.tsx
        PerformancePanel.tsx
        AlertsPanel.tsx

    scene/
      scene/
        SimulationCanvas.tsx
        CameraRig.tsx
        SceneLighting.tsx
        EnvironmentEffects.tsx

    controls/
      ui/
        ControlPanel.tsx
```

## Import Rules

Use these dependency rules:

- `app/` composes the application.
- `shared/` contains generic reusable utilities, types, UI primitives, and config.
- `features/*/model` contains framework-independent domain logic.
- `features/*/scene` contains React Three Fiber rendering for that feature.
- `features/*/ui` contains regular React UI for that feature.
- `features/*/hooks` contains React integration logic.
- Feature model code can import from `shared/`, but not from React, Three.js, or other feature UI.
- Scene and UI components can import model functions from their own feature and shared types.
- Cross-feature composition should happen in `features/scene` or `app`, not by deeply coupling feature internals.

This keeps the codebase navigable and makes the architecture defensible in interview.

## Domain Model

Use a local metric world:

```txt
x = horizontal world coordinate in meters
z = horizontal world coordinate in meters
y = altitude MSL in meters
```

AGL is derived from terrain:

```txt
terrainMSL = terrain.getElevation(x, z)
AGL = drone.position.y - terrainMSL
```

Core types:

```ts
type Vec3 = {
  x: number;
  y: number;
  z: number;
};

type DroneState = {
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
};

type TerrainModel = {
  widthMeters: number;
  depthMeters: number;
  getElevation: (x: number, z: number) => number;
};

type NoFlyZone = {
  id: string;
  centerX: number;
  centerZ: number;
  radius: number;
  minY: number;
  maxY: number;
};

type SimulationState = {
  timeSeconds: number;
  drones: DroneState[];
  noFlyZones: NoFlyZone[];
};
```

The exact TypeScript files may refine these types, but the concepts must remain stable.

## Data Flow

The runtime data flow should be explicit:

```txt
scenario.ts
  -> creates initial SimulationState

useSimulationStore
  -> owns live mutable simulation state
  -> exposes read/update helpers

useSimulationLoop
  -> receives dt
  -> calls stepSimulation(stateRef.current, dt)
  -> updates live simulation state

scene components
  -> read live state for mesh transforms and visual state

useTelemetrySnapshot
  -> reads live state at 10 Hz
  -> publishes React state for HUD

LOS scheduler
  -> recomputes LOS at 5 Hz
  -> stores cached LOS result in simulation state
```

Important rule:

React state is for UI snapshots and controls. It is not the source of truth for high-frequency drone transforms.

## React Best Practices

Components should stay small and mostly presentational.

Use:

- `useRef` for high-frequency mutable simulation state;
- `useMemo` for terrain geometry, materials, static routes, and reusable computed data;
- `useFrame` for render-loop integration;
- dedicated hooks for simulation loop, telemetry snapshots, FPS measurement, and controls;
- TypeScript types at the boundary of each feature.

Avoid:

- `setState` on every animation frame for drone positions;
- physics calculations inside mesh components;
- Three.js imports inside pure model files;
- React imports inside pure simulation files;
- global magic constants scattered across components;
- one giant `App.tsx` containing terrain, drones, HUD, physics, and controls.

Constants should live in `shared/config/simulationConfig.ts` unless they are truly feature-private.

## Feature Responsibilities

### `features/simulation`

Owns scenario orchestration and the simulation step.

Responsibilities:

- create initial scenario;
- advance simulation time with `dt`;
- call drone physics;
- call geofence checks;
- schedule or apply cached LOS results;
- expose a deterministic `stepSimulation` function.

`stepSimulation` must remain testable without a browser.

### `features/terrain`

Owns the deterministic terrain model.

Responsibilities:

- generate a seeded height grid;
- expose `getElevation(x, z)`;
- use bilinear interpolation;
- render the terrain mesh from the same grid;
- produce a Wadi Rum / Grand Canyon-like visual result.

The terrain is the source of truth for rendering, AGL, and LOS.

### `features/drones`

Owns drone movement, telemetry, and visual drone representation.

Responsibilities:

- waypoint following;
- acceleration;
- max speed clamp;
- terrain-aware altitude target;
- limited climb/descent;
- drone mesh rendering;
- trails and planned route visualization;
- per-drone telemetry rows.

Required demo drones:

- `Falcon-1`: crosses the NFZ at valid altitude to demonstrate breach.
- `Ridge-2`: flies near terrain relief to show changing AGL.
- `Scout-3`: passes behind terrain from the station to demonstrate blocked LOS.

### `features/geofence`

Owns No-Fly Zone math and visuals.

Responsibilities:

- implement pure cylinder intersection;
- render the semi-transparent red cylinder;
- render stronger floor/ceiling rings;
- show breach alerts in HUD.

Geofence rule:

```txt
breach =
  distance2D(drone.xz, nfz.center.xz) <= nfz.radius
  AND nfz.minY <= drone.y <= nfz.maxY
```

### `features/line-of-sight`

Owns LOS math and visualization.

Responsibilities:

- place ground station on terrain;
- sample 48 points between observer and drone;
- compare line altitude with terrain elevation;
- cache LOS status between 5 Hz updates;
- render green beam for clear LOS and red beam for blocked LOS.

### `features/telemetry`

Owns HUD and performance display.

Responsibilities:

- read simulation snapshots at 10 Hz;
- display FPS;
- display simulation time;
- display drone speed, MSL, AGL, NFZ status, and LOS status;
- display alerts without causing frame-rate pressure.

### `features/scene`

Owns high-level 3D composition.

Responsibilities:

- create the full-screen Canvas;
- configure camera rig;
- configure lighting and environment effects;
- compose terrain, drones, NFZ, ground station, and LOS beams.

### `features/controls`

Owns user controls.

Minimum controls:

- pause/resume;
- reset scenario;
- toggle trails;
- toggle LOS lines.

Optional only after the core works:

- camera mode: overview / follow drone / ground station.

## Rendering And UX Requirements

The first screen must be the simulation.

No landing page.

Scene requirements:

- full-screen canvas;
- mountainous desert terrain;
- 3+ drones with distinct colors;
- visible recent trails;
- visible planned routes;
- red transparent NFZ cylinder;
- ground observation station;
- green/red LOS beams;
- obvious breach visual state;
- stable orbit camera.

HUD requirements:

- compact operational style;
- readable over the scene;
- no large marketing panels;
- FPS visible;
- per-drone telemetry visible;
- alerts visible but not visually chaotic.

## Performance Rules

Use separate frequencies:

```txt
render/useFrame:       browser frame rate
simulation step:       dt-based, near 60 Hz
HUD telemetry:         10 Hz
LOS recompute:          5 Hz
```

Performance constraints:

- no React position state updates at 60 Hz;
- no terrain geometry regeneration during simulation;
- no LOS recomputation every render frame;
- terrain subdivisions must stay reasonable;
- shadows can be reduced or disabled if FPS drops;
- render must remain smooth during breach alerts.

## Testing Plan

Use Vitest for pure logic.

Required tests by feature:

### `terrain`

- `getElevation` returns deterministic values for same inputs.
- Bilinear interpolation stays bounded by neighboring grid values.

### `drones`

- horizontal speed does not exceed `maxSpeed`;
- climb step does not exceed `maxClimbRate * dt`;
- descent step does not exceed `maxDescentRate * dt`;
- movement remains deterministic for same state and `dt`.

### `geofence`

- outside horizontal radius returns no breach;
- inside radius but below `minY` returns no breach;
- inside radius but above `maxY` returns no breach;
- inside radius and altitude range returns breach.

### `line-of-sight`

- LOS clear when terrain is below the sampled segment;
- LOS blocked when terrain crosses the sampled segment;
- LOS result is deterministic for same inputs.

### `simulation`

- `stepSimulation` advances `timeSeconds` by `dt`;
- simulation output is deterministic for same initial state, terrain, and `dt`.

## Manual Acceptance Criteria

The final render is acceptable when:

- the app starts with one documented command;
- the first screen is the live simulation;
- the scene is not blank;
- terrain clearly reads as mountainous desert;
- 3 drones move continuously;
- drone motion shows acceleration and smooth altitude correction;
- AGL and MSL are visible in HUD;
- trails and planned routes are visible;
- NFZ cylinder is visible and correctly triggers breach;
- `Falcon-1` breaches naturally within the demo loop;
- at least one LOS beam switches red due to terrain obstruction;
- HUD updates smoothly without flicker;
- FPS remains stable enough for a professional demo;
- tests cover terrain, drones, geofence, LOS, and simulation engine;
- README documents architecture, run commands, trade-offs, and demo flow.

## Submission Documentation

README should explain:

- how to run the app;
- how to run tests;
- how to build;
- feature-based architecture;
- why simulation is separate from rendering;
- why terrain is deterministic and local;
- AGL vs MSL;
- NFZ cylinder logic;
- LOS sampling;
- performance loops;
- why CesiumJS / 3D Tiles are future renderer options rather than V1 dependencies.

Suggested demo script:

```txt
1. Start the app.
2. Show terrain, drones, NFZ, station, and HUD.
3. Explain feature-based architecture.
4. Explain pure simulation engine and dt.
5. Show terrain-aware AGL behavior.
6. Show Falcon-1 NFZ breach.
7. Show LOS clear/blocked transition.
8. Show tests for geofence, LOS, terrain, and drone physics.
9. Explain performance loops and React throttling.
```

## Optional Enhancements

Only after the final feature-based core works:

- local heightmap terrain source;
- local 3D Tiles visual layer;
- drone follow camera;
- LOS obstruction marker;
- multiple NFZ volumes;
- WebWorker simulation;
- GPU instancing for many drones.

Do not sacrifice core reliability for optional enhancements.

## Interview Positioning

Main narrative:

> I structured the project by features so each domain owns its model, rendering, UI, hooks, and tests. The simulation remains pure TypeScript and renderer-agnostic, while React Three Fiber visualizes the current state.

Terrain narrative:

> The same deterministic local terrain grid drives rendering, AGL, and LOS. This keeps the simulation reliable, testable, and independent from runtime terrain APIs.

React performance narrative:

> I avoid React state updates at frame rate. High-frequency simulation lives in refs or a lightweight store, while the HUD receives throttled telemetry snapshots.

Cesium / 3D Tiles narrative:

> CesiumJS and 3D Tiles are good future render layers, but they are not in the critical path. The architecture keeps the simulation independent enough to support those renderers later.

