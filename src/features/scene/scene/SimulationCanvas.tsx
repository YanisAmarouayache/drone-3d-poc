import { Canvas } from "@react-three/fiber";
import { Suspense } from "react";
import { TerrainMesh } from "../../terrain/scene/TerrainMesh";
import { DroneEntity } from "../../drones/scene/DroneEntity";
import { DroneAltitudeLine } from "../../drones/scene/DroneAltitudeLine";
import { DroneTrail } from "../../drones/scene/DroneTrail";
import { DroneRoute } from "../../drones/scene/DroneRoute";
import { NoFlyZoneCylinder } from "../../geofence/scene/NoFlyZoneCylinder";
import { GroundStation } from "../../line-of-sight/scene/GroundStation";
import { LineOfSightBeam } from "../../line-of-sight/scene/LineOfSightBeam";
import { ControlPanel } from "../../controls/ui/ControlPanel";
import { AlertsPanel } from "../../telemetry/ui/AlertsPanel";
import { PerformancePanel } from "../../telemetry/ui/PerformancePanel";
import { TelemetryPanel } from "../../telemetry/ui/TelemetryPanel";
import { MissionHeader } from "../../telemetry/ui/MissionHeader";
import { AirspacePanel } from "../../telemetry/ui/AirspacePanel";
import { useFpsMeter } from "../../telemetry/hooks/useFpsMeter";
import { useTelemetrySnapshot } from "../../telemetry/hooks/useTelemetrySnapshot";
import { useSimulationLoop } from "../../simulation/hooks/useSimulationLoop";
import { useSimulationStore } from "../../simulation/hooks/useSimulationStore";
import { CameraRig } from "./CameraRig";
import { EnvironmentEffects } from "./EnvironmentEffects";
import { SceneLighting } from "./SceneLighting";
import { TacticalOverlay } from "./TacticalOverlay";

function SimulationScene({
  store,
}: {
  store: ReturnType<typeof useSimulationStore>;
}) {
  useSimulationLoop({
    paused: store.controls.paused,
    stateRef: store.stateRef,
    terrain: store.terrain,
  });

  const state = store.stateRef.current;

  return (
    <>
      <EnvironmentEffects />
      <SceneLighting />
      <CameraRig />
      <TerrainMesh terrain={store.terrain} />
      <TacticalOverlay />
      <GroundStation observer={state.observer} />
      {state.noFlyZones.map((zone) => (
        <NoFlyZoneCylinder key={zone.id} zone={zone} stateRef={store.stateRef} />
      ))}
      {state.drones.map((drone) => (
        <group key={drone.id}>
          <DroneRoute drone={drone} visible={store.controls.trailsVisible} />
          <DroneTrail droneId={drone.id} stateRef={store.stateRef} visible={store.controls.trailsVisible} />
          <DroneAltitudeLine droneId={drone.id} stateRef={store.stateRef} terrain={store.terrain} />
          <DroneEntity droneId={drone.id} stateRef={store.stateRef} />
          <LineOfSightBeam droneId={drone.id} stateRef={store.stateRef} visible={store.controls.losVisible} />
        </group>
      ))}
    </>
  );
}

export function SimulationCanvas() {
  const store = useSimulationStore();
  const snapshot = useTelemetrySnapshot(store.stateRef, store.terrain, store.controls, store.version);
  const fps = useFpsMeter();

  return (
    <main className="simulation-shell">
      <Canvas shadows dpr={[1, 1.7]} gl={{ antialias: true }}>
        <Suspense fallback={null}>
          <SimulationScene store={store} />
        </Suspense>
      </Canvas>
      <div className="hud hud--left">
        <MissionHeader />
        <TelemetryPanel snapshot={snapshot} />
      </div>
      <div className="hud hud--right">
        <PerformancePanel fps={fps} />
        <AirspacePanel snapshot={snapshot} />
        <ControlPanel
          controls={store.controls}
          onTogglePaused={store.togglePaused}
          onReset={store.reset}
          onToggleTrails={store.toggleTrails}
          onToggleLos={store.toggleLos}
        />
      </div>
      <div className="hud hud--bottom">
        <AlertsPanel breaches={snapshot.activeBreaches} />
      </div>
    </main>
  );
}
