# Harmattan AI Drone 3D Simulation - Agent Guide

## Mission

Build a fast, reliable web-based demo for the Harmattan AI technical assignment:

- Visualize a mountainous desert environment.
- Simulate 3+ high-speed drones following paths.
- Use a movement model with acceleration, max velocity, and limited climb/descent rate.
- Maintain altitude above shifting terrain using AGL logic.
- Define a 3D No-Fly Zone as a cylinder.
- Trigger clear visual alerts when a drone enters the No-Fly Zone.
- Provide spatial awareness with Line of Sight checks against terrain.

The priority is a convincing, technically explainable demo that can be built quickly and defended in a 45-minute technical discussion.

## Non-Negotiable Principles

Before making architecture or implementation decisions, preserve the five principles in `PRINCIPLES.md`:

- Keep the simulation engine separate from rendering.
- Model the No-Fly Zone as a 3D cylinder.
- Use terrain-aware movement with AGL and limited climb/descent.
- Compute LOS by sampling terrain between observer and drone.
- Separate render, telemetry, and LOS update frequencies.

## Primary Strategy

Use **React + Vite + TypeScript + Three.js via React Three Fiber** as the main implementation.

This is the preferred strategy because:

- The developer is senior in React but novice in 3D.
- React Three Fiber keeps the 3D scene close to familiar React patterns.
- A synthetic terrain is deterministic, offline, and testable.
- The simulation does not depend on network, map tiles, or async terrain APIs.
- The project can focus on the evaluation criteria: physics, geofencing, LOS, and rendering performance.

CesiumJS is acceptable as a future or bonus visualization layer, but it should not be the primary path for the first working version.

## Major Decision: Three.js Before CesiumJS

The main demo should use Three.js rather than CesiumJS.

Reasoning:

- CesiumJS is visually impressive but adds risk: ion token setup, terrain streaming, lat/lon conversions, async elevation sampling, and more debugging overhead.
- The assignment does not require real-world GIS accuracy.
- Mathematical correctness is easier to demonstrate in a local metric coordinate system.
- A procedural Wadi Rum / Grand Canyon-style terrain is enough for the evaluation.

Interview framing:

> I considered CesiumJS for a geospatial version, but chose Three.js for the main demo to guarantee a deterministic, offline, testable simulation. The simulation engine is renderer-agnostic, so Cesium could be added later as an alternate visualization layer.

## Architecture Principle

Separate the project into two layers:

1. **Simulation Engine**
   - Pure TypeScript.
   - No Three.js imports.
   - No React state.
   - Deterministic functions.
   - Testable without a browser.

2. **Rendering and UI**
   - React Three Fiber renders the terrain, drones, paths, NFZ, and LOS lines.
   - React HUD displays telemetry and alerts.
   - Rendering reads simulation state but does not own physics logic.

Target structure:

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
  scene/
    TerrainMesh.tsx
    Drone.tsx
    DronePath.tsx
    NoFlyZone.tsx
    LineOfSight.tsx
    GroundStation.tsx
  ui/
    TelemetryPanel.tsx
    AlertsPanel.tsx
    PerformancePanel.tsx
  App.tsx
```

## Concept 1: Simulation Engine

The simulation engine calculates the world state.

It should:

- Take the current simulation state and `dt` in seconds.
- Return the next state.
- Avoid random values during updates.
- Avoid frame-rate-dependent movement.
- Keep functions pure where practical.

Core message for interview:

> I isolated the physics in pure TypeScript functions that do not know about Three.js or React. Each update receives state plus `dt` and returns the next state, making the simulation deterministic and testable.

Important definition:

Deterministic means the same input state, terrain, and `dt` always produce the same output state.

## Concept 2: Movement Model

Each drone must follow a path using smooth kinematics.

Required behavior:

- Accelerate toward a desired direction.
- Clamp horizontal speed to `maxSpeed`.
- Move using `position += velocity * dt`.
- Maintain target AGL above terrain.
- Limit climb/descent using `maxClimbRate` and `maxDescentRate`.

Altitude logic:

```txt
terrainY = terrain.getElevation(x, z)
targetY = terrainY + desiredAGL
deltaY = targetY - currentY
maxVerticalStep = climbOrDescentRate * dt
nextY = currentY + clamp(deltaY, -maxDescentStep, maxClimbStep)
```

Important behavior:

- Do not teleport the drone to `terrain + desiredAGL`.
- If terrain rises faster than the drone can climb, AGL temporarily decreases.
- This is physically correct and should be visible in telemetry.

Interview framing:

> The drone tries to maintain desired AGL, but the climb rate is capped. If terrain rises too quickly, the drone temporarily loses clearance, which is expected physical behavior.

## Concept 3: Terrain Model

Use a deterministic synthetic heightmap.

Requirements:

- Works offline.
- Always returns an elevation for any local `(x, z)` coordinate.
- Produces mountainous desert shapes.
- Uses bilinear interpolation if backed by a grid.
- Is shared by physics, LOS, and rendering.

Recommended approach:

- Generate a grid terrain once at startup.
- Use layered noise or deterministic math functions.
- Shape it visually like Wadi Rum / Grand Canyon.
- Use the same elevation function for the mesh and simulation.

Do not rely on map tile elevation for the main simulation.

Interview framing:

> I use a synthetic terrain because LOS samples points that may be off-screen. A deterministic heightmap is always available and avoids null values from unloaded terrain tiles.

## Concept 4: AGL vs MSL

Use both altitude concepts correctly.

Definitions:

- **MSL**: absolute altitude in world coordinates.
- **AGL**: height above the terrain directly below the drone.

Implementation:

```txt
MSL = drone.position.y
terrainMSL = terrain.getElevation(drone.position.x, drone.position.z)
AGL = MSL - terrainMSL
```

Usage:

- Drone safety and clearance use AGL.
- No-Fly Zone altitude limits use MSL.

Interview framing:

> For flight safety I display AGL, because it represents terrain clearance. For geofencing I use MSL, because airspace limits are fixed in the world rather than relative to local terrain.

## Concept 5: 3D Geofencing - No-Fly Zone Cylinder

The No-Fly Zone should be modeled as a vertical cylinder.

NFZ fields:

```ts
type NoFlyZone = {
  centerX: number;
  centerZ: number;
  radius: number;
  minY: number;
  maxY: number;
};
```

Intersection test:

```txt
horizontalDistance = sqrt((x - centerX)^2 + (z - centerZ)^2)
insideCircle = horizontalDistance <= radius
insideAltitude = y >= minY && y <= maxY
breach = insideCircle && insideAltitude
```

Important:

- A drone can pass over the cylinder horizontally without breaching if its altitude is outside `[minY, maxY]`.
- The visual cylinder should be semi-transparent.
- When breached, the cylinder and drone should visibly change color or pulse.

Interview framing:

> The test is intentionally split into horizontal radius and altitude range. That matches real airspace volumes with floor and ceiling limits.

## Concept 6: Line of Sight

LOS determines whether terrain blocks visibility from a ground observer to a drone.

Algorithm:

```txt
for each sample t between observer and drone:
  sampleX = lerp(observer.x, drone.x, t)
  sampleZ = lerp(observer.z, drone.z, t)
  lineY = lerp(observer.y, drone.y, t)
  terrainY = terrain.getElevation(sampleX, sampleZ)
  if terrainY > lineY:
    return blocked
return clear
```

Recommended default:

- Use 48 samples per segment.
- Run LOS checks at 5 Hz.
- Cache LOS status between updates.
- Display green line when clear and red line when blocked.

Interview framing:

> With 48 samples over a 1500m segment, the resolution is roughly 30m. This is sufficient for the demo, and I throttle LOS to 5 Hz to avoid unnecessary CPU work.

## Concept 7: Performance Loops

Do not update everything at the same frequency.

Use three conceptual loops:

```txt
Render loop:       60 Hz via requestAnimationFrame / useFrame
Simulation loop:   60 Hz using dt
Telemetry HUD:     10 Hz React state update
LOS checks:         5 Hz cached checks
```

Implementation guidance:

- Use refs or an external simulation store for high-frequency state.
- Avoid setting React state every animation frame.
- React should display throttled snapshots.
- LOS should not run for every drone every frame if avoidable.

Interview framing:

> The render loop reads simulation state at frame rate, while React telemetry is throttled. This keeps the scene smooth and avoids excessive React re-renders.

## Concept 8: Visual Design Requirements

The first screen should be the actual simulation, not a landing page.

Scene elements:

- Full-bleed 3D canvas.
- Mountainous desert terrain.
- 3+ colored drones.
- Visible paths or trails.
- Ground observer station.
- LOS lines from observer to drones.
- Semi-transparent red NFZ cylinder.
- Clear breach alert when a drone enters the NFZ.

HUD elements:

- FPS.
- Simulation time.
- Per-drone speed.
- Per-drone MSL altitude.
- Per-drone AGL clearance.
- Per-drone NFZ status.
- Per-drone LOS status.

Keep UI compact and operational. This is a spatial-awareness tool, not a marketing page.

## Concept 9: Testing Strategy

Add focused unit tests for the math-heavy logic.

Priority tests:

- Cylinder geofence intersection.
- Drone outside cylinder horizontally.
- Drone inside horizontal radius but below/above altitude range.
- LOS clear when terrain is below the line.
- LOS blocked when terrain crosses the line.
- Movement clamps velocity to max speed.
- Movement clamps climb/descent rate.

The rendering does not need deep automated testing for the initial challenge, but the math should be testable.

## Concept 10: Stretch Goals

Only add these after the core demo works:

- Camera follow mode per drone.
- Speed and climb-rate controls.
- Toggle LOS visualization.
- Multiple NFZs.
- WebWorker simulation loop.
- GPU instancing for many drones.
- Optional CesiumJS alternate renderer.

Avoid stretch goals until:

- 3+ drones move correctly.
- NFZ breach works.
- LOS works.
- HUD updates smoothly.
- The app runs reliably.

## Interview Talking Points

Use these as concise explanations during the collaborative session.

### Why Three.js?

> It gives direct control over the scene, good performance, and a fast implementation path. Since the assignment focuses on simulation correctness and spatial awareness, a deterministic local world is safer than a streaming GIS dependency.

### Why not CesiumJS first?

> Cesium is excellent for geospatial visualization, but for a one-week challenge it adds token setup, async terrain, and geodetic conversion complexity. I kept the engine renderer-agnostic so Cesium can be integrated later.

### Why use `dt`?

> `dt` makes movement independent from frame rate. A drone should move the same distance per second on a 30 FPS machine and a 60 FPS machine.

### Why a cylinder for the NFZ?

> Real airspace restrictions usually have horizontal boundaries plus floor and ceiling altitudes. A cylinder models that better than a sphere.

### How would this scale to 100 drones?

> I would use GPU instancing for rendering, spatial partitioning for geofence checks, throttled batched LOS checks, and potentially run the simulation in a WebWorker.

### What is the main trade-off?

> I chose deterministic simulation over real-world terrain streaming. This improves reliability, testing, and demo stability, while keeping the architecture open to a Cesium or MapLibre renderer later.

## Definition of Done

The project is ready for the interview when:

- The app starts locally with one command.
- The 3D scene renders a mountainous desert terrain.
- At least 3 drones move continuously along paths.
- Drones accelerate smoothly and respect max speed.
- Drones maintain AGL with limited climb/descent rate.
- A cylindrical NFZ is visible.
- NFZ breaches trigger obvious visual alerts.
- LOS lines are visible and can be blocked by terrain.
- Telemetry HUD updates without hurting frame rate.
- Core geofence, LOS, and physics functions have unit tests.
- README explains architecture, trade-offs, and demo controls.
