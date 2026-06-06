# Drone 3D Simulation

Cesium-based C2 airspace simulation for a technical drone challenge.

## Architecture at a Glance

- **CesiumJS** for the 3D geospatial renderer.
- **Local 3D Tiles** for the mountainous desert visual terrain (shipped, no Cesium ion / API key).
- **Pure TypeScript ENU simulation engine** for drones, geofencing, AGL, and LOS.
- **Fixed-step accumulator (60 Hz)** decouples the simulation from the render rate.
- **React + Vite + TypeScript** for app shell and HUD.
- **Vitest** for deterministic math tests.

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
npm test       # vitest unit tests
npm run build  # tsc -b && vite build
```

## Source Layout

```txt
src/
  app/
    App.tsx
  features/
    cesium-scene/
      CesiumC2App.tsx           # HUD + controls
      cesiumTransforms.ts       # ENU <-> Cesium ECEF helpers
      useCesiumSimulation.ts    # render loop, entities, FPS, callbacks
    simulation/
      model/
        engine.ts               # fixed-step integrator
        geofence.ts             # cylinder NFZ test
        los.ts                  # observer -> drone terrain sampling
        scenario.ts             # 3-drone Wadi Rum scenario
        types.ts
    terrain/
      model/
        proceduralTerrain.ts    # runtime terrain model
        terrainCore.ts          # shared elevation function
  shared/
    math.ts

scripts/
  generate-local-tiles.mjs      # builds local .glb tileset from terrainCore.ts

public/                         # populated by the Cesium copy plugin + tile generator
  tilesets/desert-local/
    tileset.json
    terrain.glb
```

## Terrain Data Strategy

The current demo uses a deterministic procedural terrain. `terrain.glb` is not
downloaded from Cesium ion or Google Maps; it is generated locally:

```txt
terrainCore.ts
  -> getProceduralElevation(x, z)
  -> scripts/generate-local-tiles.mjs
  -> public/tilesets/desert-local/terrain.glb
```

The important architectural constraint is that the simulation engine owns terrain
queries through a simple interface:

```ts
terrain.getElevation(x, z)
```

Cesium renders a mesh generated from the same terrain source, but Cesium is not
queried by the engine for AGL or LOS.

### Using Real DEM Data

Real terrain data can be used later without changing the simulation engine. The
procedural terrain provider would be replaced by a DEM-backed provider:

```txt
NASA SRTM / NASADEM, Copernicus DEM, or OpenTopography
  -> crop Grand Canyon / Wadi Rum area
  -> reproject lat/lon DEM into local ENU coordinates
  -> build a height grid
  -> terrain.getElevation(x, z) reads the grid
  -> generate terrain.glb from the same grid
```

This keeps the same contract:

- the engine still calls `getElevation(x, z)`;
- AGL, LOS, and NFZ debug use the DEM grid;
- Cesium only renders the generated local 3D Tiles;
- the demo remains offline and does not depend on runtime terrain APIs.

For this V1, procedural terrain is intentionally used because it is deterministic,
small, fast to generate, and reliable for a live technical interview. A production
version could swap in real DEM data from Grand Canyon or Wadi Rum while preserving
the current simulation architecture.

## Simulation Model

Local ENU frame:

```txt
x = east meters
y = altitude MSL meters
z = north meters
```

Each drone follows waypoints using:

- horizontal acceleration toward the next waypoint;
- max horizontal speed (`clampLength2D`);
- desired AGL above terrain at `(x, z)`;
- limited climb rate going up;
- limited descent rate going down.

If terrain rises faster than `maxClimbRate`, AGL temporarily decreases — this is
physically expected behavior and is surfaced in the HUD (AGL turns yellow when
clearance drops below 50% of desired).

### Horizontal Direction

For each fixed simulation step, the engine computes a horizontal direction from
the drone to its current waypoint:

```ts
toWaypoint.x = waypoint.x - drone.position.x
toWaypoint.z = waypoint.z - drone.position.z
direction = normalize2D(toWaypoint)
```

Altitude is intentionally ignored in this direction vector. The path-following
controller decides where to accelerate on the horizontal plane (`x/z`), while
vertical movement is handled separately by AGL, `maxClimbRate`, and
`maxDescentRate`.

The resulting unit vector is used to integrate horizontal acceleration:

```ts
velocity.x += direction.x * acceleration * fixedDt
velocity.z += direction.z * acceleration * fixedDt
velocity = clampLength2D(velocity, maxSpeed)
```

This keeps the aircraft from snapping directly to `maxSpeed`: it gradually
accelerates toward the next waypoint, then the horizontal speed is capped.

This is a navigation model, not a full multirotor attitude model. In the current
V1, the rendered drone yaws toward its horizontal velocity vector, but pitch and
roll are intentionally simplified. A more physically complete model would derive
pitch and roll from horizontal acceleration, because a real drone tilts to create
horizontal thrust while keeping enough vertical thrust to counter gravity.

### Fixed-Step Integration

`stepSimulation(state, terrain, dt)` accumulates `dt` and runs as many `1/60 s`
fixed steps as it can, carrying the residue in `state.accumulatorSeconds`. This
guarantees:

- frame-rate independent motion;
- bit-for-bit determinism for the same sequence of `dt`;
- safe behavior across pause / tab-switch spikes (`dt` is clamped to 200 ms).

`accumulatorSeconds` is the unsimulated remainder from previous render ticks.
Cesium / `requestAnimationFrame` does not tick at exactly `1/60 s`; one frame may
provide `0.010 s`, the next `0.020 s`, and another `0.014 s`. The engine therefore
adds each render `dt` to the accumulator, consumes fixed `1/60 s` chunks, and
stores whatever is left for the next frame.

Example:

```txt
fixed step = 0.0167s

frame A dt = 0.0100s
accumulator = 0.0100s
not enough time for a physics step yet

frame B dt = 0.0100s
accumulator = 0.0200s
run one 0.0167s physics step
remaining accumulator = 0.0033s
```

This means the renderer may tick irregularly, but drone acceleration, velocity
clamping, AGL climb/descent, NFZ checks, and LOS updates are driven by a stable
simulation clock.

## No-Fly Zone

The NFZ is a 3D cylinder:

```txt
distance2D(drone.xz, cylinder.center.xz) <= radius
AND
minY <= drone.y <= maxY
```

When a drone breaches:

- the drone box turns red;
- the cylinder swaps from translucent red to translucent yellow;
- the HUD `NFZ` column shows `VIOL`;
- the event strip lists the breaching callsigns.

## Line Of Sight

LOS is computed from a ground observer to each drone by sampling terrain along
the segment (default 48 samples, target endpoint included). If terrain elevation
is above the interpolated line altitude at any sample, LOS is `BLK`.

LOS runs at 5 Hz; the cached result is reused between updates.

## HUD

| Field | Source |
|-------|--------|
| CALLSIGN | drone.label |
| SPD | horizontal speed (m/s) |
| MSL | drone.position.y |
| AGL | MSL - terrain elevation (yellow when < 50% of desired) |
| NFZ | `VIOL` / `CLR` |
| LOS | `CLR` / `BLK` |
| TIME | simulation seconds |
| FPS | rolling 0.5s average |
| TILES | `LOCAL` / `MISSING` (set when tileset.json fails to load) |

Controls: `PAUSE` / `RESUME`, `RESET`, `SHOW/HIDE LOS`, `SHOW/HIDE TRAILS`.
Double-click the canvas to fly the camera to a wide overview.

## Cesium Notes

The viewer is configured without remote imagery or online terrain:

- globe hidden;
- local 3D Tiles terrain loaded from `public/tilesets/desert-local`;
- drones, trails, LOS, station, and NFZ rendered as Cesium entities / primitives;
- no Google Cloud, Cesium ion, MapLibre, or runtime terrain API required.

## Interview Positioning

> I use CesiumJS as the geospatial rendering layer and ship a local 3D Tiles
> dataset for visual realism. The simulation itself is a deterministic
> TypeScript engine in a local ENU frame, integrated with a fixed-step
> accumulator. AGL, LOS, and geofencing stay stable and testable without
> depending on streamed terrain or the render rate.

Trade-off:

> Local 3D Tiles improve realism while avoiding API keys, network latency, and
> tile availability issues during the demo. Decoupling the sim from the render
> rate costs one extra state field but buys frame-rate independence.
