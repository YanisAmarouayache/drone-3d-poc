# Les 5 principes cles

Ce fichier sert de pense-bete pour guider les choix d'implementation et preparer l'entretien Harmattan AI.

## 1. Simulation Engine

Le moteur de simulation calcule l'etat du monde sans rien afficher.

Il doit rester separe du rendu:

- pas d'import Three.js;
- pas d'import React;
- fonctions TypeScript pures quand c'est possible;
- entree principale: etat courant + `dt`;
- sortie principale: nouvel etat.

Phrase d'entretien:

> I isolated the physics in pure TypeScript functions that do not know about Three.js or React. Each drone update receives the current state and `dt`, then returns the next state. This makes the simulation deterministic and testable without a browser.

Definition importante:

> Deterministic means that the same input state, terrain, and `dt` always produce the same output. No random values, no hidden dependency on frame rate.

## 2. 3D Geofencing

La No-Fly Zone est un cylindre 3D, pas une sphere.

Le test de breach a deux parties:

```txt
insideHorizontalCircle =
  distance2D(drone.xz, cylinder.center.xz) <= cylinder.radius

insideAltitudeRange =
  cylinder.minY <= drone.y <= cylinder.maxY

breach =
  insideHorizontalCircle && insideAltitudeRange
```

Un drone peut donc passer au-dessus ou en dessous du cylindre sans etre en violation si son altitude est hors de la plage `[minY, maxY]`.

Phrase d'entretien:

> The geofence test is intentionally split into horizontal distance and altitude range. That matches real airspace volumes with floor and ceiling limits.

## 3. Terrain-Aware Movement

Les drones doivent maintenir une hauteur AGL, c'est-a-dire une hauteur au-dessus du sol.

Le drone ne doit pas etre teleporte a `terrain + desiredAGL` a chaque frame. Il doit monter ou descendre progressivement avec un taux vertical limite.

```txt
terrainY = terrain.getElevation(drone.x, drone.z)
targetY = terrainY + desiredAGL
deltaY = targetY - drone.y
maxStep = climbRate * dt
drone.y += clamp(deltaY, -maxStep, maxStep)
```

Si le terrain monte plus vite que le drone ne peut grimper, l'AGL diminue temporairement. C'est un comportement physique attendu, pas un bug.

Phrase d'entretien:

> The drone tries to maintain desired AGL, but climb and descent rates are capped. If terrain rises too quickly, the drone temporarily loses clearance, which is physically plausible.

## 4. Line Of Sight

Le LOS indique si un observateur au sol peut voir un drone ou si le terrain bloque la ligne de vue.

Principe:

```txt
for t = 1 / sampleCount to (sampleCount - 1) / sampleCount:
  sampleX = lerp(observer.x, drone.x, t)
  sampleZ = lerp(observer.z, drone.z, t)
  lineY = lerp(observer.y, drone.y, t)
  terrainY = terrain.getElevation(sampleX, sampleZ)

  if terrainY > lineY:
    return blocked

return clear
```

Choix V1:

- 48 samples par segment;
- calcul limite a 5 Hz;
- resultat cache entre deux updates;
- ligne verte si clear;
- ligne rouge si blocked.

Phrase d'entretien:

> 48 samples over a 1500m segment gives roughly 30m resolution, which is enough for this demo. LOS is throttled to 5 Hz to avoid unnecessary CPU work.

## 5. Performance Loops

Il ne faut pas tout mettre dans une seule boucle.

Utiliser des frequences adaptees:

```txt
Render loop:       60 Hz
Simulation loop:   60 Hz with dt
Telemetry HUD:     10 Hz
LOS checks:         5 Hz
```

Regles importantes:

- le rendu lit l'etat courant;
- la simulation calcule la physique;
- React ne doit pas etre mis a jour 60 fois par seconde;
- le HUD recoit des snapshots throttles;
- les calculs LOS sont caches et limites.

Phrase d'entretien:

> The render loop reads simulation state at frame rate, while React telemetry is throttled. LOS is also throttled and cached, which keeps the scene smooth and avoids unnecessary CPU pressure.

## Questions Pieges

### Why not query live map terrain?

> Runtime terrain APIs can return missing data when tiles are not loaded. For LOS and physics, I use a deterministic height grid that is always available.

### MSL vs AGL?

> MSL is absolute altitude in the world. AGL is height above the local terrain. Flight clearance uses AGL, while geofence altitude limits use MSL.

### Why a cylinder instead of a sphere?

> Real airspace restrictions usually have horizontal boundaries plus floor and ceiling altitudes. A cylinder models that naturally.

### How would this scale to 100 drones?

> GPU instancing for rendering, spatial partitioning for geofence checks, batched and throttled LOS, and potentially moving the simulation engine to a WebWorker.

### Why is `dt` important?

> `dt` makes movement frame-rate independent. A drone should move the same distance per second on a slow 30 FPS machine and a fast 60 FPS machine.

