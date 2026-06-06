import { useEffect, useRef, useState } from "react";
import {
  CallbackPositionProperty,
  CallbackProperty,
  Cartesian2,
  Cartesian3,
  Cesium3DTileset,
  Color,
  ColorGeometryInstanceAttribute,
  ColorMaterialProperty,
  ConstantProperty,
  CustomDataSource,
  CylinderGeometry,
  CylinderOutlineGeometry,
  HeadingPitchRoll,
  HeadingPitchRange,
  GeometryInstance,
  LabelStyle,
  Material,
  Matrix4,
  PerInstanceColorAppearance,
  Polyline,
  PolylineCollection,
  Primitive,
  Quaternion,
  ReferenceFrame,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  Transforms,
  Viewer,
  Math as CesiumMath,
} from "cesium";
import { createTerrainModel } from "../terrain/model/proceduralTerrain";
import { stepSimulation } from "../simulation/model/engine";
import { createScenario, DEFAULT_DRONE_COUNT } from "../simulation/model/scenario";
import type { DroneState, SimulationState } from "../simulation/model/types";
import {
  enuScalarToCartesian,
  enuToCartesian,
  enuToFixedFrame,
  enuToLocalCartesian,
  localHeadingFromVelocity,
} from "./cesiumTransforms";

type UseCesiumSimulationArgs = {
  containerRef: React.RefObject<HTMLDivElement | null>;
};

const SNAPSHOT_INTERVAL_MS = 100;
const FPS_INTERVAL_MS = 500;
const HPR_SCRATCH = new HeadingPitchRoll(0, 0, 0);

type DroneRuntime = {
  baseColor: Color;
  positionScratch: Cartesian3;
  quaternionScratch: Quaternion;
  trailScratch: Cartesian3[];
};

function nfzModelMatrix(centerX: number, centerZ: number, centerY: number) {
  return Matrix4.multiplyByTranslation(
    enuToFixedFrame,
    new Cartesian3(centerX, centerZ, centerY),
    new Matrix4(),
  );
}

function colorMaterial(color: Color) {
  return Material.fromType("Color", { color });
}

export function useCesiumSimulation({ containerRef }: UseCesiumSimulationArgs) {
  const terrainRef = useRef(createTerrainModel());
  const stateRef = useRef<SimulationState>(createScenario(terrainRef.current));
  const viewerRef = useRef<Viewer | null>(null);
  const pausedRef = useRef(false);
  const showLosRef = useRef(true);
  const showTrailsRef = useRef(true);
  const [snapshot, setSnapshot] = useState(stateRef.current);
  const [paused, setPaused] = useState(false);
  const [showLos, setShowLos] = useState(true);
  const [showTrails, setShowTrails] = useState(true);
  const [fps, setFps] = useState(0);
  const [tilesetError, setTilesetError] = useState<string | null>(null);
  const [droneCount, setDroneCount] = useState(DEFAULT_DRONE_COUNT);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    showLosRef.current = showLos;
  }, [showLos]);

  useEffect(() => {
    showTrailsRef.current = showTrails;
  }, [showTrails]);

  useEffect(() => {
    if (!containerRef.current || viewerRef.current) return;
    let disposed = false;
    stateRef.current = createScenario(terrainRef.current, droneCount);
    setSnapshot(stateRef.current);

    const viewer = new Viewer(containerRef.current, {
      animation: false,
      timeline: false,
      baseLayerPicker: false,
      geocoder: false,
      homeButton: false,
      sceneModePicker: false,
      navigationHelpButton: false,
      fullscreenButton: false,
      selectionIndicator: false,
      infoBox: false,
      shouldAnimate: true,
      terrainProvider: undefined,
    });
    viewerRef.current = viewer;
    viewer.scene.globe.show = false;
    if (viewer.scene.skyAtmosphere) {
      viewer.scene.skyAtmosphere.show = false;
    }
    if (viewer.scene.skyBox) {
      viewer.scene.skyBox.show = false;
    }
    viewer.scene.backgroundColor = Color.fromCssColorString("#05080d");
    viewer.scene.fog.enabled = true;
    viewer.scene.fog.density = 0.00042;
    viewer.scene.highDynamicRange = true;
    Cesium3DTileset.fromUrl(`${import.meta.env.BASE_URL}tilesets/desert-local/tileset.json`)
      .then((tileset) => {
        if (!disposed && !viewer.isDestroyed()) {
          tileset.modelMatrix = enuToFixedFrame;
          viewer.scene.primitives.add(tileset);
        }
      })
      .catch((error: unknown) => {
        if (disposed || viewer.isDestroyed()) return;
        const message = error instanceof Error ? error.message : String(error);
        setTilesetError(message);
        console.warn(
          "[cesium] failed to load local tileset (did you run `npm run generate:tiles`?):",
          message,
        );
      });

    const dataSource = new CustomDataSource("simulation");
    viewer.dataSources.add(dataSource);

    const zone = stateRef.current.noFlyZone;
    const noFlyZoneCenterY = (zone.minY + zone.maxY) / 2;
    const noFlyZoneMatrix = nfzModelMatrix(zone.centerX, zone.centerZ, noFlyZoneCenterY);
    const noFlyZonePrimitive = viewer.scene.primitives.add(new Primitive({
      geometryInstances: new GeometryInstance({
        id: `${zone.id}-volume`,
        geometry: new CylinderGeometry({
          length: zone.maxY - zone.minY,
          topRadius: zone.radius,
          bottomRadius: zone.radius,
          slices: 96,
        }),
        modelMatrix: noFlyZoneMatrix,
        attributes: {
          color: ColorGeometryInstanceAttribute.fromColor(Color.RED.withAlpha(0.28)),
        },
      }),
      appearance: new PerInstanceColorAppearance({
        translucent: true,
        closed: true,
        renderState: {
          depthTest: { enabled: false },
          depthMask: false,
        },
      }),
      asynchronous: false,
    }));
    const noFlyZoneBreachPrimitive = viewer.scene.primitives.add(new Primitive({
      geometryInstances: new GeometryInstance({
        id: `${zone.id}-volume-breach`,
        geometry: new CylinderGeometry({
          length: zone.maxY - zone.minY,
          topRadius: zone.radius,
          bottomRadius: zone.radius,
          slices: 96,
        }),
        modelMatrix: noFlyZoneMatrix,
        attributes: {
          color: ColorGeometryInstanceAttribute.fromColor(Color.YELLOW.withAlpha(0.42)),
        },
      }),
      appearance: new PerInstanceColorAppearance({
        translucent: true,
        closed: true,
        renderState: {
          depthTest: { enabled: false },
          depthMask: false,
        },
      }),
      asynchronous: false,
      show: false,
    }));
    const noFlyZoneOutlinePrimitive = viewer.scene.primitives.add(new Primitive({
      geometryInstances: new GeometryInstance({
        id: `${zone.id}-outline`,
        geometry: new CylinderOutlineGeometry({
          length: zone.maxY - zone.minY,
          topRadius: zone.radius,
          bottomRadius: zone.radius,
          slices: 96,
          numberOfVerticalLines: 16,
        }),
        modelMatrix: noFlyZoneMatrix,
        attributes: {
          color: ColorGeometryInstanceAttribute.fromColor(Color.RED.withAlpha(1)),
        },
      }),
      appearance: new PerInstanceColorAppearance({
        translucent: false,
        flat: true,
        renderState: {
          depthTest: { enabled: false },
        },
      }),
      asynchronous: false,
    }));
    const noFlyZoneBreachOutlinePrimitive = viewer.scene.primitives.add(new Primitive({
      geometryInstances: new GeometryInstance({
        id: `${zone.id}-outline-breach`,
        geometry: new CylinderOutlineGeometry({
          length: zone.maxY - zone.minY,
          topRadius: zone.radius,
          bottomRadius: zone.radius,
          slices: 96,
          numberOfVerticalLines: 16,
        }),
        modelMatrix: noFlyZoneMatrix,
        attributes: {
          color: ColorGeometryInstanceAttribute.fromColor(Color.YELLOW),
        },
      }),
      appearance: new PerInstanceColorAppearance({
        translucent: false,
        flat: true,
        renderState: {
          depthTest: { enabled: false },
        },
      }),
      asynchronous: false,
      show: false,
    }));
    const noFlyZoneLabelEntity = dataSource.entities.add({
      id: zone.id,
      name: "NFZ-A",
      position: enuScalarToCartesian(zone.centerX, zone.centerZ, zone.maxY + 90),
      point: {
        pixelSize: 12,
        color: Color.RED,
        outlineColor: Color.WHITE,
        outlineWidth: 2,
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      },
      label: {
        text: "NFZ-A / CYLINDER",
        font: "13px monospace",
        fillColor: Color.RED,
        outlineColor: Color.BLACK,
        outlineWidth: 2,
        style: LabelStyle.FILL_AND_OUTLINE,
        pixelOffset: new Cartesian2(0, -40),
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      },
    });

    const observerPosition = enuToCartesian(stateRef.current.observer.position);
    dataSource.entities.add({
      id: "OBS-1",
      position: observerPosition,
      point: { pixelSize: 12, color: Color.LIME, outlineColor: Color.BLACK, outlineWidth: 2 },
      label: {
        text: "OBS-1",
        font: "12px monospace",
        fillColor: Color.LIME,
        outlineColor: Color.BLACK,
        outlineWidth: 2,
        style: LabelStyle.FILL_AND_OUTLINE,
        pixelOffset: new Cartesian2(0, -24),
      },
    });

    const droneRuntimes = new Map<string, DroneRuntime>();
    const findDrone = (id: string): DroneState | undefined =>
      stateRef.current.drones.find((d) => d.id === id);

    for (const drone of stateRef.current.drones) {
      const runtime: DroneRuntime = {
        baseColor: Color.fromCssColorString(drone.color),
        positionScratch: new Cartesian3(),
        quaternionScratch: new Quaternion(),
        trailScratch: [],
      };
      droneRuntimes.set(drone.id, runtime);

      const id = drone.id;
      const positionProperty = new CallbackPositionProperty((_time, result) => {
        if (disposed || viewer.isDestroyed()) return result ?? runtime.positionScratch;
        const latest = findDrone(id);
        if (!latest) return result;
        return enuToCartesian(latest.position, (result as Cartesian3) ?? runtime.positionScratch);
      }, false, ReferenceFrame.FIXED);

      const orientationProperty = new CallbackProperty((_time, result) => {
        if (disposed || viewer.isDestroyed()) return result ?? runtime.quaternionScratch;
        const latest = findDrone(id);
        if (!latest) return result;
        const pos = enuToCartesian(latest.position, runtime.positionScratch);
        HPR_SCRATCH.heading = localHeadingFromVelocity(latest.velocity);
        HPR_SCRATCH.pitch = 0;
        HPR_SCRATCH.roll = 0;
        return Transforms.headingPitchRollQuaternion(
          pos,
          HPR_SCRATCH,
          undefined,
          undefined,
          (result as Quaternion) ?? runtime.quaternionScratch,
        );
      }, false);

      const colorProperty = new CallbackProperty((_time, result) => {
        if (disposed || viewer.isDestroyed()) return result ?? runtime.baseColor;
        const latest = findDrone(id);
        const target = (result as Color) ?? new Color();
        if (!latest) {
          Color.WHITE.clone(target);
          return target;
        }
        if (latest.breach) {
          Color.RED.clone(target);
          target.alpha = 1;
          return target;
        }
        runtime.baseColor.clone(target);
        target.alpha = 0.92;
        return target;
      }, false);

      dataSource.entities.add({
        id: drone.id,
        name: drone.label,
        position: positionProperty,
        orientation: orientationProperty,
        box: {
          dimensions: new Cartesian3(34, 58, 12),
          material: new ColorMaterialProperty(colorProperty),
          outline: true,
          outlineColor: Color.WHITE.withAlpha(0.45),
        },
        point: {
          pixelSize: 8,
          color: Color.fromCssColorString(drone.color),
          outlineColor: Color.BLACK,
          outlineWidth: 2,
        },
        label: {
          text: drone.label,
          font: "12px monospace",
          fillColor: Color.WHITE,
          outlineColor: Color.BLACK,
          outlineWidth: 3,
          style: LabelStyle.FILL_AND_OUTLINE,
          pixelOffset: new Cartesian2(0, -34),
          showBackground: true,
          backgroundColor: Color.BLACK.withAlpha(0.45),
        },
      });
    }

    const trailCollection = viewer.scene.primitives.add(new PolylineCollection({ modelMatrix: enuToFixedFrame }));
    const losCollection = viewer.scene.primitives.add(new PolylineCollection({ modelMatrix: enuToFixedFrame }));
    const trailPolylines = new Map<string, Polyline>();
    const losPolylines = new Map<string, Polyline>();
    const observerLocalScratch = new Cartesian3();

    for (const drone of stateRef.current.drones) {
      const runtime = droneRuntimes.get(drone.id)!;
      for (const point of drone.trail) {
        const cart = new Cartesian3();
        enuToLocalCartesian(point, cart);
        runtime.trailScratch.push(cart);
      }
      trailPolylines.set(drone.id, trailCollection.add({
        positions: runtime.trailScratch.slice(0, drone.trail.length),
        width: 6,
        material: colorMaterial(runtime.baseColor.withAlpha(0.95, new Color())),
      }));
      const losStart = new Cartesian3();
      const losEnd = new Cartesian3();
      enuToLocalCartesian(stateRef.current.observer.position, losStart);
      enuToLocalCartesian(drone.position, losEnd);
      losPolylines.set(drone.id, losCollection.add({
        positions: [losStart, losEnd],
        width: 2,
        material: colorMaterial(Color.LIME.withAlpha(0.9, new Color())),
      }));
    }

    viewer.camera.lookAt(
      enuScalarToCartesian(zone.centerX, zone.centerZ, (zone.minY + zone.maxY) / 2),
      new HeadingPitchRange(CesiumMath.toRadians(42), CesiumMath.toRadians(-34), 2600),
    );
    viewer.camera.lookAtTransform(Matrix4.IDENTITY);

    const losMaterialClear = colorMaterial(Color.LIME.withAlpha(0.95, new Color()));
    const losMaterialBlocked = colorMaterial(Color.RED.withAlpha(0.98, new Color()));
    const labelTextActive = new ConstantProperty("NFZ-A / ACTIVE BREACH");
    const labelTextIdle = new ConstantProperty("NFZ-A / CYLINDER");
    const labelFillActive = new ConstantProperty(Color.YELLOW);
    const labelFillIdle = new ConstantProperty(Color.RED);
    const labelPointActive = new ConstantProperty(Color.YELLOW);
    const labelPointIdle = new ConstantProperty(Color.RED);
    let lastBreachState: boolean | undefined;

    let lastFrame = performance.now();
    let lastSnapshot = 0;
    let lastFpsSample = lastFrame;
    let framesSinceFpsSample = 0;

    const removeTick = viewer.clock.onTick.addEventListener(() => {
      if (disposed || viewer.isDestroyed()) return;
      const now = performance.now();
      const dt = (now - lastFrame) / 1000;
      lastFrame = now;
      framesSinceFpsSample += 1;
      if (now - lastFpsSample >= FPS_INTERVAL_MS) {
        const measured = (framesSinceFpsSample * 1000) / (now - lastFpsSample);
        setFps(measured);
        framesSinceFpsSample = 0;
        lastFpsSample = now;
      }
      if (!pausedRef.current) {
        stateRef.current = stepSimulation(stateRef.current, terrainRef.current, dt);
      }

      const observerLocal = enuToLocalCartesian(
        stateRef.current.observer.position,
        observerLocalScratch,
      );

      for (const drone of stateRef.current.drones) {
        const runtime = droneRuntimes.get(drone.id);
        if (!runtime) continue;

        const trail = trailPolylines.get(drone.id);
        if (trail) {
          trail.show = showTrailsRef.current;
          while (runtime.trailScratch.length < drone.trail.length) {
            runtime.trailScratch.push(new Cartesian3());
          }
          for (let i = 0; i < drone.trail.length; i += 1) {
            enuToLocalCartesian(drone.trail[i], runtime.trailScratch[i]);
          }
          trail.positions = runtime.trailScratch.slice(0, drone.trail.length);
        }

        const los = losPolylines.get(drone.id);
        if (los) {
          los.show = showLosRef.current;
          const positions = los.positions as Cartesian3[];
          Cartesian3.clone(observerLocal, positions[0]);
          enuToLocalCartesian(drone.position, positions[1]);
          los.positions = [positions[0], positions[1]];
          los.material = drone.losClear ? losMaterialClear : losMaterialBlocked;
        }
      }

      const activeBreach = stateRef.current.drones.some((drone) => drone.breach);
      if (activeBreach !== lastBreachState) {
        lastBreachState = activeBreach;
        noFlyZonePrimitive.show = !activeBreach;
        noFlyZoneOutlinePrimitive.show = !activeBreach;
        noFlyZoneBreachPrimitive.show = activeBreach;
        noFlyZoneBreachOutlinePrimitive.show = activeBreach;
        if (noFlyZoneLabelEntity.label) {
          noFlyZoneLabelEntity.label.text = activeBreach ? labelTextActive : labelTextIdle;
          noFlyZoneLabelEntity.label.fillColor = activeBreach ? labelFillActive : labelFillIdle;
        }
        if (noFlyZoneLabelEntity.point) {
          noFlyZoneLabelEntity.point.color = activeBreach ? labelPointActive : labelPointIdle;
        }
      }

      if (now - lastSnapshot > SNAPSHOT_INTERVAL_MS) {
        lastSnapshot = now;
        setSnapshot({ ...stateRef.current, drones: stateRef.current.drones.map((drone) => ({ ...drone })) });
      }
    });

    const handler = new ScreenSpaceEventHandler(viewer.canvas);
    handler.setInputAction(() => viewer.camera.flyTo({
      destination: Matrix4.multiplyByPoint(enuToFixedFrame, new Cartesian3(1450, -2100, 1850), new Cartesian3()),
      duration: 0.8,
    }), ScreenSpaceEventType.LEFT_DOUBLE_CLICK);

    return () => {
      disposed = true;
      try {
        removeTick();
      } catch {
        // Cesium cleanup should be idempotent during React StrictMode remounts.
      }
      try {
        if (!handler.isDestroyed()) {
          handler.destroy();
        }
      } catch {
        // Ignore already-destroyed input handlers.
      }
      try {
        if (!viewer.isDestroyed()) {
          viewer.clock.shouldAnimate = false;
          viewer.destroy();
        }
      } catch {
        // Avoid crashing React if Cesium already destroyed internals during a remount.
      }
      viewerRef.current = null;
    };
  }, [containerRef, droneCount]);

  const reset = () => {
    stateRef.current = createScenario(terrainRef.current, droneCount);
    setSnapshot(stateRef.current);
  };

  const addDrones = (count: number) => {
    setDroneCount((current) => current + count);
  };

  const resetDroneCount = () => {
    setDroneCount(DEFAULT_DRONE_COUNT);
  };

  return {
    snapshot,
    paused,
    showLos,
    showTrails,
    fps,
    tilesetError,
    droneCount,
    setPaused,
    setShowLos,
    setShowTrails,
    reset,
    addDrones,
    resetDroneCount,
    terrain: terrainRef.current,
  };
}
