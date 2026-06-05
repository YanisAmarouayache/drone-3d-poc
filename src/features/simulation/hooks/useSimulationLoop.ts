import { useFrame } from "@react-three/fiber";
import type { MutableRefObject } from "react";
import { stepSimulation } from "../model/engine";
import type { SimulationState, TerrainModel } from "../model/types";

type UseSimulationLoopArgs = {
  paused: boolean;
  stateRef: MutableRefObject<SimulationState>;
  terrain: TerrainModel;
};

export function useSimulationLoop({ paused, stateRef, terrain }: UseSimulationLoopArgs) {
  useFrame((_, dt) => {
    if (paused) {
      return;
    }
    stateRef.current = stepSimulation(stateRef.current, terrain, dt);
  });
}
