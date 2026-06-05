import { useEffect, useRef, useState } from "react";
import {
  Cartesian2,
  Cartesian3,
  Cesium3DTileset,
  Color,
  ColorMaterialProperty,
  ConstantProperty,
  ConstantPositionProperty,
  CustomDataSource,
  Entity,
  HeadingPitchRoll,
  LabelStyle,
  Matrix4,
  PolylineGlowMaterialProperty,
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

function nfzRingPositions(centerX: number, centerZ: number, radius: number, y: number) {
  const positions: Cartesian3[] = [];
  for (let i = 0; i <= 96; i += 1) {
    const angle = (i / 96) * Math.PI * 2;
    positions.push(enuScalarToCartesian(centerX + Math.cos(angle) * radius, centerZ + Math.sin(angle) * radius, y));
  }
  return positions;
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
    const noFlyZoneEntity = dataSource.entities.add({
      id: zone.id,
      name: "NFZ-A",
      position: enuScalarToCartesian(zone.centerX, zone.centerZ, (zone.minY + zone.maxY) / 2),
      cylinder: {
        length: zone.maxY - zone.minY,
        topRadius: zone.radius,
        bottomRadius: zone.radius,
        material: Color.RED.withAlpha(0.18),
        outline: true,
        outlineColor: Color.RED.withAlpha(1),
      },
      label: {
        text: "NFZ-A / CYLINDER",
        font: "13px monospace",
        fillColor: Color.RED,
        outlineColor: Color.BLACK,
        outlineWidth: 2,
        style: LabelStyle.FILL_AND_OUTLINE,
        pixelOffset: new Cartesian2(0, -40),
      },
    });
    const noFlyZoneRingEntities: Entity[] = [];
    for (const [id, y, width] of [
      ["floor", zone.minY, 4],
      ["ceiling", zone.maxY, 4],
      ["mid", (zone.minY + zone.maxY) / 2, 2],
    ] as const) {
      noFlyZoneRingEntities.push(dataSource.entities.add({
        id: `${zone.id}-${id}-ring`,
        polyline: {
          positions: nfzRingPositions(zone.centerX, zone.centerZ, zone.radius, y),
          width,
          material: new PolylineGlowMaterialProperty({
            glowPower: 0.22,
            color: Color.RED.withAlpha(0.95),
          }),
        },
      }));
    }
    const noFlyZoneEdgeEntities: Entity[] = [];
    for (let index = 0; index < 8; index += 1) {
      const angle = (index / 8) * Math.PI * 2;
      const x = zone.centerX + Math.cos(angle) * zone.radius;
      const z = zone.centerZ + Math.sin(angle) * zone.radius;
      noFlyZoneEdgeEntities.push(dataSource.entities.add({
        id: `${zone.id}-edge-${index}`,
        polyline: {
          positions: [enuScalarToCartesian(x, z, zone.minY), enuScalarToCartesian(x, z, zone.maxY)],
          width: 2,
          material: new ColorMaterialProperty(Color.RED.withAlpha(0.8)),
        },
      }));
    }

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
    const trailEntities = new Map(
      stateRef.current.drones.map((drone) => [
        drone.id,
        dataSource.entities.add({
          id: `${drone.id}-trail`,
          polyline: {
            positions: [],
            width: 2,
            material: new PolylineGlowMaterialProperty({
              glowPower: 0.18,
              color: Color.fromCssColorString(drone.color).withAlpha(0.65),
            }),
          },
        }),
      ]),
    );
    const losEntities = new Map(
      stateRef.current.drones.map((drone) => [
        drone.id,
        dataSource.entities.add({
          id: `${drone.id}-los`,
          polyline: {
            positions: [observerPosition, enuToCartesian(drone.position)],
            width: 3,
            material: new ColorMaterialProperty(Color.LIME.withAlpha(0.72)),
          },
        }),
      ]),
    );

    viewer.camera.setView({
      destination: Matrix4.multiplyByPoint(
        enuToFixedFrame,
        new Cartesian3(1450, -2100, 1850),
        new Cartesian3(),
      ),
      orientation: {
        heading: CesiumMath.toRadians(35),
        pitch: CesiumMath.toRadians(-38),
        roll: 0,
      },
    });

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
        const trail = trailEntities.get(drone.id);
        if (trail?.polyline) {
          trail.polyline.show = new ConstantProperty(showTrailsRef.current);
          trail.polyline.positions = new ConstantProperty(drone.trail.map(enuToCartesian));
        }
        const los = losEntities.get(drone.id);
        if (los?.polyline) {
          los.polyline.show = new ConstantProperty(showLosRef.current);
          los.polyline.positions = new ConstantProperty([observerPosition, position]);
          los.polyline.material = new ColorMaterialProperty(
            drone.losClear ? Color.LIME.withAlpha(0.72) : Color.RED.withAlpha(0.82),
          );
        }
      }

      const activeBreach = stateRef.current.drones.some((drone) => drone.breach);
      if (noFlyZoneEntity.cylinder) {
        noFlyZoneEntity.cylinder.material = new ColorMaterialProperty(
          activeBreach ? Color.YELLOW.withAlpha(0.46) : Color.RED.withAlpha(0.18),
        );
        noFlyZoneEntity.cylinder.outlineColor = new ConstantProperty(
          activeBreach ? Color.YELLOW.withAlpha(1) : Color.RED.withAlpha(1),
        );
      }
      if (noFlyZoneEntity.label) {
        noFlyZoneEntity.label.text = new ConstantProperty(activeBreach ? "NFZ-A / ACTIVE BREACH" : "NFZ-A / CYLINDER");
        noFlyZoneEntity.label.fillColor = new ConstantProperty(activeBreach ? Color.YELLOW : Color.RED);
      }
      for (const ring of noFlyZoneRingEntities) {
        if (ring.polyline) {
          ring.polyline.width = new ConstantProperty(activeBreach ? 7 : 4);
          ring.polyline.material = new PolylineGlowMaterialProperty({
            glowPower: activeBreach ? 0.38 : 0.22,
            color: activeBreach ? Color.YELLOW.withAlpha(1) : Color.RED.withAlpha(0.95),
          });
        }
      }
      for (const edge of noFlyZoneEdgeEntities) {
        if (edge.polyline) {
          edge.polyline.width = new ConstantProperty(activeBreach ? 4 : 2);
          edge.polyline.material = new ColorMaterialProperty(activeBreach ? Color.YELLOW.withAlpha(1) : Color.RED.withAlpha(0.8));
        }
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
