# Harmattan AI Drone 3D Simulation

Technical strategy for a web-based mountainous desert drone simulation.

## Current Implementation

This repository now contains a React/Vite/TypeScript implementation following the feature-based plan in [FINAL_RENDER_PLAN.md](./FINAL_RENDER_PLAN.md).

Run locally:

```bash
npm install
npm run dev
```

Validate:

```bash
npm test
npm run build
```

The app opens a full-screen React Three Fiber C2-style airspace monitor with deterministic terrain, 3 drones, a cylindrical No-Fly Zone, Line Of Sight beams, track-file telemetry, FPS display, airspace status, event log, and pause/reset/visibility controls.

The UI is intentionally styled as an operational command-and-control console:

- dense track table instead of decorative cards;
- NFZ and LOS status summarized as airspace state;
- local ENU tactical grid over terrain;
- muted dusk terrain for contrast with symbology;
- clear breach and LOS-blocked alert channels.

## Goal

Create a real-time 3D visualization with:

- A mountainous desert environment.
- 3+ drones following paths at high speed.
- Smooth movement with acceleration, max velocity, and limited climb/descent rate.
- Terrain-aware altitude using AGL.
- A cylindrical 3D No-Fly Zone.
- Visual alerts when a drone intersects the No-Fly Zone.
- Line of Sight checks between a ground observer and each drone.

## Five Core Principles

The project should always preserve the five principles documented in [PRINCIPLES.md](./PRINCIPLES.md):

- Simulation engine separated from rendering.
- 3D geofencing with a cylindrical No-Fly Zone.
- Terrain-aware movement using AGL and limited climb/descent rate.
- Line of Sight checks sampled against terrain.
- Separate performance loops for rendering, telemetry, and LOS.

## Recommended Stack

The primary implementation should use:

- React
- Vite
- TypeScript
- Three.js through React Three Fiber
- Drei for useful Three.js helpers

The current code uses this stack and organizes the app by feature:

```txt
src/
  app/
  shared/
  features/
    simulation/
    terrain/
    drones/
    geofence/
    line-of-sight/
    telemetry/
    scene/
    controls/
```

This stack keeps the project close to familiar React patterns while giving enough control over the 3D scene, terrain, drone rendering, geofencing, and performance.

## Core Architecture

The project should separate simulation logic from rendering.

```txt
src/
  simulation/
    terrain.ts
    dronePhysics.ts
    geofence.ts
    los.ts
    engine.ts
  scene/
    TerrainMesh.tsx
    Drone.tsx
    NoFlyZone.tsx
    LineOfSight.tsx
  ui/
    TelemetryPanel.tsx
    AlertsPanel.tsx
    PerformancePanel.tsx
```

The simulation engine should be pure TypeScript and should not import React or Three.js. Rendering should read simulation state and display it, but not own the physics.

In the current implementation:

- feature `model/` files contain pure TypeScript domain logic;
- React Three Fiber components live under feature `scene/` folders;
- HUD components live under feature `ui/` folders;
- high-frequency simulation state lives in refs, not React state;
- telemetry snapshots are throttled for UI rendering.

## Terrain Data Strategy

For the first version, the terrain should be **local, synthetic, and deterministic**.

Instead of depending on Google Cloud, Cesium terrain, MapLibre terrain, or another runtime terrain API, the app should generate or load terrain locally and use that as the source of truth.

Recommended V1 approach:

```txt
terrain.generate(seed)
  -> heightGrid

TerrainMesh
  -> renders heightGrid as a 3D mesh

terrain.getElevation(x, z)
  -> bilinear interpolation over heightGrid
  -> used by drone AGL, LOS, and tests
```

This gives one consistent terrain model for both rendering and simulation.

## Why Local Terrain?

Local deterministic terrain is the safest choice for the challenge because:

- It works offline.
- It does not require API keys, billing, quotas, or network access.
- It always returns an elevation for any local `(x, z)` coordinate.
- It avoids `null` values from unloaded map or terrain tiles.
- It makes AGL and LOS deterministic and testable.
- It guarantees that the terrain used by physics is the same terrain shown on screen.

The key idea is that terrain is not just a visual asset. It is part of the simulation model.

## Procedural Terrain Option

The fastest approach is to generate a height grid at startup from a fixed seed.

The terrain can combine:

- Layered noise for natural variation.
- Ridge functions for mountain chains.
- Canyon-like depressions.
- A sand/rock color palette.
- Directional light and fog for desert atmosphere.

This is enough to create a convincing Wadi Rum or Grand Canyon-style environment without external data.

## Local Heightmap Option

A more realistic but still safe option is to preload a heightmap file into the repo:

```txt
public/
  terrain/
    wadi-rum-heightmap.png
```

The app can read grayscale pixel values and convert them into elevation values.

This keeps runtime behavior deterministic while allowing terrain based on real or artist-prepared elevation data.

Possible data sources for a prepared heightmap include public DEM datasets such as NASA SRTM or Copernicus DEM, but these should be downloaded and processed before the demo rather than queried live during the simulation.

## Why Not Google Cloud As A Core Dependency?

Google Photorealistic 3D Tiles or similar APIs can produce impressive visuals, but they should not be required for the core simulation.

Main risks:

- Network latency or outage during the demo.
- API key or billing setup issues.
- Quota limits.
- Runtime LOD and tile loading complexity.
- Rendered tiles are not a clean deterministic height source for AGL and LOS.
- Extra time spent on authentication, loaders, and georeferencing instead of physics and spatial logic.

Google Cloud can be a future optional visual layer, but the simulation should still run correctly without it.

## CesiumJS And 3D Tiles

CesiumJS and NASA-AMMOS/3DTilesRendererJS are useful references for a more geospatial version.

However, they should not drive the first working implementation. They introduce complexity around geodetic coordinates, terrain streaming, tile loading, and elevation sampling.

The preferred framing is:

> The simulation engine is renderer-agnostic. The current renderer uses a deterministic local Three.js terrain, but the same drone state could later be visualized in CesiumJS or through 3D Tiles.

If a local 3D Tiles dataset is added, follow [LOCAL_3D_TILES.md](./LOCAL_3D_TILES.md): use 3D Tiles as an optional visual layer, while AGL, LOS, and geofencing continue to use the deterministic height grid.

## AGL And MSL

The app should display both AGL and MSL concepts clearly.

```txt
MSL = drone.position.y
terrainMSL = terrain.getElevation(drone.position.x, drone.position.z)
AGL = MSL - terrainMSL
```

Use AGL for terrain clearance and flight safety.

Use MSL for No-Fly Zone altitude limits, because airspace volumes have fixed floor and ceiling altitudes.

## No-Fly Zone

The No-Fly Zone should be a vertical cylinder.

Intersection logic:

```txt
horizontalDistance <= radius
AND
minY <= drone.position.y <= maxY
```

A drone should only trigger a breach if it is inside both the horizontal radius and the altitude range.

## Line Of Sight

LOS should sample the segment between a ground observer and a drone.

For each sample:

```txt
lineY = lerp(observer.y, drone.y, t)
terrainY = terrain.getElevation(sampleX, sampleZ)

if terrainY > lineY:
  blocked
```

Recommended default:

- 48 samples per LOS check.
- Run LOS checks at 5 Hz.
- Cache LOS state between checks.
- Draw clear LOS in green and blocked LOS in red.

## Performance Strategy

Use separate update frequencies:

```txt
Render loop:     60 Hz
Simulation:      60 Hz with dt
Telemetry HUD:   10 Hz
LOS checks:       5 Hz
```

React state should not be updated every frame. High-frequency drone state should live in refs or an external simulation store, while React receives throttled telemetry snapshots.

## Interview Summary

The main technical position:

> I chose deterministic local terrain for the first version because AGL, LOS, and geofencing need stable and testable data. External terrain APIs are excellent for visual realism, but they are risky as a core runtime dependency during a short technical challenge.

The trade-off:

> The V1 prioritizes simulation correctness and demo reliability over real-world terrain streaming. The architecture keeps rendering separate from the simulation, so CesiumJS, Google 3D Tiles, or NASA-AMMOS/3DTilesRendererJS could be added later as optional visualization layers.
