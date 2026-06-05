import { useEffect, useState } from "react";
import { simulationConfig } from "../../../shared/config/simulationConfig";
import { getDroneTelemetry } from "../../drones/model/droneTelemetry";
import type { SimulationControlsState } from "../../simulation/hooks/useSimulationStore";
import type { SimulationState, TelemetrySnapshot, TerrainModel } from "../../simulation/model/types";

export function createTelemetrySnapshot(
  state: SimulationState,
  terrain: TerrainModel,
  paused: boolean,
): TelemetrySnapshot {
  const drones = state.drones.map((drone) => getDroneTelemetry(drone, terrain));
  return {
    timeSeconds: state.timeSeconds,
    paused,
    drones,
    activeBreaches: drones.filter((drone) => drone.breach).map((drone) => drone.label),
  };
}

export function useTelemetrySnapshot(
  stateRef: React.MutableRefObject<SimulationState>,
  terrain: TerrainModel,
  controls: SimulationControlsState,
  version: number,
) {
  const [snapshot, setSnapshot] = useState(() =>
    createTelemetrySnapshot(stateRef.current, terrain, controls.paused),
  );

  useEffect(() => {
    const interval = window.setInterval(() => {
      setSnapshot(createTelemetrySnapshot(stateRef.current, terrain, controls.paused));
    }, 1000 / simulationConfig.telemetryHz);

    return () => window.clearInterval(interval);
  }, [controls.paused, stateRef, terrain, version]);

  return snapshot;
}
