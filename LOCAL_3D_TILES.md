# Local 3D Tiles Strategy

This document explains how to ship a local 3D Tiles dataset with the app while keeping the simulation deterministic.

## Goal

Use local 3D Tiles for visual realism only.

Do not use 3D Tiles as the source of truth for:

- drone AGL;
- terrain-aware movement;
- Line of Sight;
- geofence math.

Those systems should continue to use a deterministic local height grid.

## Recommended Architecture

```txt
public/
  terrain/
    heightmap.png
    terrain-metadata.json
  tilesets/
    desert-demo/
      tileset.json
      ...

src/
  simulation/
    terrain.ts        // reads heightmap/grid
    los.ts            // samples deterministic height grid
    geofence.ts       // pure math

  scene/
    TerrainMesh.tsx   // V1 synthetic/heightmap mesh
    TilesetLayer.tsx  // optional V2 visual layer
```

The simulation terrain and the 3D Tiles terrain may be aligned visually, but the simulation should not depend on tile loading.

## Step 1: Get Or Prepare A Tileset

A local 3D Tiles dataset should contain a `tileset.json` file and referenced tile assets.

Possible sources:

- an open 3D Tiles sample dataset with a compatible license;
- a terrain or mesh dataset converted to 3D Tiles;
- a preprocessed demo dataset prepared before the interview.

Before using any dataset, check:

- license allows redistribution in the repo or demo package;
- total size is reasonable;
- `tileset.json` uses relative paths;
- the dataset can run from `public/` without authentication.

## Step 2: Put It In `public`

Example:

```txt
public/
  tilesets/
    desert-demo/
      tileset.json
      0/
      1/
      textures/
```

The app can then load:

```txt
/tilesets/desert-demo/tileset.json
```

Do not place the tileset inside `src/`, because it is large static data and should be served directly.

## Step 3: Load It As An Optional Visual Layer

With a React Three Fiber-compatible loader, the layer should look conceptually like this:

```tsx
function TilesetLayer() {
  return (
    <Loader3DTilesR3FAsset
      url="/tilesets/desert-demo/tileset.json"
      maximumScreenSpaceError={48}
    />
  );
}
```

The exact component depends on the chosen library:

- `three-loader-3dtiles`;
- `3d-tiles-renderer`;
- a custom R3F wrapper around one of those libraries.

Keep this component isolated so it can be removed without breaking the simulation.

## Step 4: Keep A Heightmap For Physics

Even if the 3D Tiles layer looks like terrain, use a separate heightmap or height grid for simulation.

Example:

```txt
public/
  terrain/
    desert-heightmap.png
    terrain-metadata.json
```

`terrain-metadata.json` can describe:

```json
{
  "widthMeters": 3000,
  "depthMeters": 3000,
  "minElevation": 0,
  "maxElevation": 600
}
```

The simulation should expose:

```ts
terrain.getElevation(x, z)
```

This function is used by:

- drone AGL;
- terrain-following altitude;
- LOS sampling;
- tests.

## Step 5: Align Visual And Simulation Terrain

If the local tileset and heightmap represent the same area, align them in a shared local coordinate system.

Recommended for the demo:

- use a local world centered at `(0, 0, 0)`;
- treat `x` and `z` as meters;
- treat `y` as altitude in meters;
- scale and rotate the tileset until it visually matches the heightmap terrain.

If exact alignment is too costly, use the 3D Tiles layer as background/context and keep the simulation over the deterministic terrain.

## Step 6: Add A Fallback

The app should still work if the tileset fails to load.

Fallback order:

```txt
1. Local 3D Tiles layer if available
2. Local heightmap terrain mesh
3. Procedural terrain mesh
```

The drone simulation should work in all three cases.

## Step 7: Performance Controls

Expose or hardcode sensible defaults:

```txt
maximumScreenSpaceError: 32-64
shadows: off or limited
frustum culling: enabled
texture quality: moderate
```

Keep the first working version simple:

- no real-time tile API;
- no runtime terrain sampling from mesh triangles;
- no physics dependency on loaded tiles;
- no remote URL required for the demo.

## Interview Framing

Use this explanation:

> I can ship a local 3D Tiles dataset for visual realism, but I keep it as a renderer-only layer. The simulation uses a deterministic height grid for AGL, LOS, and tests, so the demo remains reliable even if tiles are still loading or disabled.

