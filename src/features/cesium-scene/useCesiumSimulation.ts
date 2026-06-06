import { useEffect, useRef, useState } from "react";
import {
  Cartesian2,
  Cartesian3,
  Cesium3DTileset,
  Color,
  ColorGeometryInstanceAttribute,
  ColorMaterialProperty,
  ConstantProperty,
  ConstantPositionProperty,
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
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  Transforms,
  Viewer,
  Math as CesiumMath,
} from "cesium";
import { createTerrainModel } from "../terrain/model/proceduralTerrain";
import { stepSimulation } from "../simulation/model/engine";
import { createScenario } from "../simulation/model/scenario";
import type { DroneState, SimulationState } from "../simulation/model/types";
import { enuScalarToCartesian, enuToCartesian, enuToFixedFrame, localHeadingFromVelocity } from "./cesiumTransforms";

type UseCesiumSimulationArgs = {
  containerRef: React.RefObject<HTMLDivElement | null>;
};

function makeDroneEntity(dataSource: CustomDataSource, drone: DroneState) {
  const position = enuToCartesian(drone.position);
  const entity = dataSource.entities.add({
    id: drone.id,
    name: drone.label,
    position,
    orientation: Transforms.headingPitchRollQuaternion(position, new HeadingPitchRoll(0, 0, 0)),
    box: {
      dimensions: new Cartesian3(34, 58, 12),
      material: Color.fromCssColorString(drone.color).withAlpha(0.92),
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
  return entity;
}

function quaternionForDrone(position: Cartesian3, drone: DroneState) {
  const heading = localHeadingFromVelocity(drone.velocity);
  return Transforms.headingPitchRollQuaternion(position, new HeadingPitchRoll(heading, 0, 0));
}

function nfzModelMatrix(centerX: number, centerZ: number, centerY: number) {
  return Matrix4.multiplyByTranslation(
    enuToFixedFrame,
    new Cartesian3(centerX, centerZ, centerY),
    new Matrix4(),
  );
}

function localPolylinePoint(position: { x: number; y: number; z: number }) {
  return new Cartesian3(position.x, position.z, position.y);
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
    void Cesium3DTileset.fromUrl("/tilesets/desert-local/tileset.json").then((tileset) => {
      if (!viewer.isDestroyed()) {
        tileset.modelMatrix = enuToFixedFrame;
        viewer.scene.primitives.add(tileset);
      }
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

    const droneEntities = new Map(stateRef.current.drones.map((drone) => [drone.id, makeDroneEntity(dataSource, drone)]));
    const trailCollection = viewer.scene.primitives.add(new PolylineCollection({ modelMatrix: enuToFixedFrame }));
    const losCollection = viewer.scene.primitives.add(new PolylineCollection({ modelMatrix: enuToFixedFrame }));
    const trailPolylines = new Map<string, Polyline>();
    const losPolylines = new Map<string, Polyline>();
    for (const drone of stateRef.current.drones) {
      trailPolylines.set(drone.id, trailCollection.add({
        positions: drone.trail.map(localPolylinePoint),
        width: 6,
        material: colorMaterial(Color.fromCssColorString(drone.color).withAlpha(0.95)),
      }));
      losPolylines.set(drone.id, losCollection.add({
        positions: [localPolylinePoint(stateRef.current.observer.position), localPolylinePoint(drone.position)],
        width: 2,
        material: colorMaterial(Color.LIME.withAlpha(0.9)),
      }));
    }

    viewer.camera.lookAt(
      enuScalarToCartesian(zone.centerX, zone.centerZ, (zone.minY + zone.maxY) / 2),
      new HeadingPitchRange(CesiumMath.toRadians(42), CesiumMath.toRadians(-34), 2600),
    );
    viewer.camera.lookAtTransform(Matrix4.IDENTITY);

    let lastFrame = performance.now();
    let lastSnapshot = 0;
    const removeTick = viewer.clock.onTick.addEventListener(() => {
      const now = performance.now();
      const dt = (now - lastFrame) / 1000;
      lastFrame = now;
      if (!pausedRef.current) {
        stateRef.current = stepSimulation(stateRef.current, terrainRef.current, dt);
      }

      for (const drone of stateRef.current.drones) {
        const entity = droneEntities.get(drone.id);
        if (!entity) continue;
        const position = enuToCartesian(drone.position);
        entity.position = new ConstantPositionProperty(position);
        entity.orientation = new ConstantProperty(quaternionForDrone(position, drone));
        if (entity.box) {
          entity.box.material = new ColorMaterialProperty(
            drone.breach ? Color.RED.withAlpha(1) : Color.fromCssColorString(drone.color).withAlpha(0.92),
          );
        }
        const trail = trailPolylines.get(drone.id);
        if (trail) {
          trail.show = showTrailsRef.current;
          trail.positions = drone.trail.map(localPolylinePoint);
        }
        const los = losPolylines.get(drone.id);
        if (los) {
          los.show = showLosRef.current;
          los.positions = [localPolylinePoint(stateRef.current.observer.position), localPolylinePoint(drone.position)];
          los.material = colorMaterial(drone.losClear ? Color.LIME.withAlpha(0.95) : Color.RED.withAlpha(0.98));
        }
      }

      const activeBreach = stateRef.current.drones.some((drone) => drone.breach);
      noFlyZonePrimitive.show = !activeBreach;
      noFlyZoneOutlinePrimitive.show = !activeBreach;
      noFlyZoneBreachPrimitive.show = activeBreach;
      noFlyZoneBreachOutlinePrimitive.show = activeBreach;
      if (noFlyZoneLabelEntity.label) {
        noFlyZoneLabelEntity.label.text = new ConstantProperty(activeBreach ? "NFZ-A / ACTIVE BREACH" : "NFZ-A / CYLINDER");
        noFlyZoneLabelEntity.label.fillColor = new ConstantProperty(activeBreach ? Color.YELLOW : Color.RED);
      }
      if (noFlyZoneLabelEntity.point) {
        noFlyZoneLabelEntity.point.color = new ConstantProperty(activeBreach ? Color.YELLOW : Color.RED);
      }

      if (now - lastSnapshot > 100) {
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
      removeTick();
      handler.destroy();
      viewer.destroy();
      viewerRef.current = null;
    };
  }, [containerRef]);

  const reset = () => {
    stateRef.current = createScenario(terrainRef.current);
    setSnapshot(stateRef.current);
  };

  return {
    snapshot,
    paused,
    showLos,
    showTrails,
    setPaused,
    setShowLos,
    setShowTrails,
    reset,
    terrain: terrainRef.current,
  };
}
