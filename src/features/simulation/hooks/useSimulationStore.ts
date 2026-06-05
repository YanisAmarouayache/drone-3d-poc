import { useMemo, useRef, useState } from "react";
import { createTerrainModel } from "../../terrain/model/terrain";
import { createInitialScenario } from "../model/scenario";
import type { SimulationState } from "../model/types";

export type SimulationControlsState = {
  paused: boolean;
  trailsVisible: boolean;
  losVisible: boolean;
};

export function useSimulationStore() {
  const terrain = useMemo(() => createTerrainModel(), []);
  const initialState = useMemo(() => createInitialScenario(terrain), [terrain]);
  const stateRef = useRef<SimulationState>(initialState);
  const [version, setVersion] = useState(0);
  const [controls, setControls] = useState<SimulationControlsState>({
    paused: false,
    trailsVisible: true,
    losVisible: true,
  });

  const reset = () => {
    stateRef.current = createInitialScenario(terrain);
    setVersion((current) => current + 1);
  };

  const togglePaused = () => {
    setControls((current) => ({ ...current, paused: !current.paused }));
  };

  const toggleTrails = () => {
    setControls((current) => ({ ...current, trailsVisible: !current.trailsVisible }));
  };

  const toggleLos = () => {
    setControls((current) => ({ ...current, losVisible: !current.losVisible }));
  };

  return {
    terrain,
    stateRef,
    version,
    controls,
    reset,
    togglePaused,
    toggleTrails,
    toggleLos,
  };
}
