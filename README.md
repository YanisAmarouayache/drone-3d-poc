# Harmattan AI Drone 3D Simulation

Cesium-based C2 airspace simulation for the Harmattan AI technical challenge.

## Current Direction

This version intentionally restarts from a CesiumJS architecture:

- **CesiumJS** for the 3D geospatial renderer.
- **Local 3D Tiles** for the mountainous desert visual terrain.
- **Pure TypeScript ENU simulation engine** for drones, geofencing, AGL, and LOS.
- **React + Vite + TypeScript** for app shell and HUD.
- **Vitest** for deterministic math tests.

The key decision is unchanged from the planning documents: rendering can be realistic and geospatial, but the simulation logic remains deterministic and testable.

## Run

```bash
npm install
npm run generate:tiles
npm run dev
```

Open:

```txt
http://127.0.0.1:5173
```

## Validate

```bash
npm test
npm run build
```

## Architecture

```txt
src/
  app/
    App.tsx
  features/
    cesium-scene/
      CesiumC2App.tsx
      cesiumTransforms.ts
      useCesiumSimulation.ts
    simulation/
      model/
        engine.ts
        geofence.ts
        los.ts
        scenario.ts
        types.ts
    terrain/
      model/
        proceduralTerrain.ts
  shared/
    math.ts

public/
  tilesets/
    desert-local/
      tileset.json
      terrain.glb
```

## Terrain Strategy

The visual terrain is generated locally as a minimal 3D Tiles dataset:

```bash
npm run generate:tiles
```

This creates:

```txt
public/tilesets/desert-local/tileset.json
public/tilesets/desert-local/terrain.glb
```

The same procedural terrain function is used by:

- the generated local 3D Tiles mesh;
- AGL calculation;
- Line Of Sight sampling;
- tests.

This keeps rendering and simulation aligned without requiring a runtime terrain API.

## Simulation Model

The simulation uses a local ENU frame:

```txt
x = east meters
z = north meters
y = altitude MSL meters
```

Cesium renders the local world by transforming ENU coordinates into ECEF coordinates around a Wadi Rum reference point.

Each drone follows waypoints with:

- acceleration;
- max horizontal speed;
- desired AGL;
- limited climb rate;
- limited descent rate.

## No-Fly Zone

The No-Fly Zone is a 3D cylinder:

```txt
distance2D(drone.xz, cylinder.center.xz) <= radius
AND
minY <= drone.y <= maxY
```

Only when both horizontal and altitude checks pass does the drone breach the NFZ.

## Line Of Sight

LOS is computed from a ground observer to each drone by sampling terrain along the segment.

If terrain elevation is above the interpolated line altitude at any sample, LOS is blocked.

The runtime updates LOS at 5 Hz and caches the result between updates.

## Cesium Notes

The Cesium viewer is configured without remote imagery or online terrain:

- globe hidden;
- local 3D Tiles terrain loaded from `public/`;
- drones, trails, LOS, station, and NFZ rendered as Cesium entities;
- no Google Cloud, Cesium ion, MapLibre, or runtime terrain API required.

## Interview Positioning

Use this explanation:

> I use CesiumJS as the geospatial rendering layer and ship a local 3D Tiles dataset for visual realism. The simulation itself remains a deterministic TypeScript engine in a local ENU frame, so AGL, LOS, and geofencing are stable and testable without depending on streamed terrain.

Trade-off:

> Local 3D Tiles improve realism while avoiding API keys, network latency, and tile availability issues during the demo.

