import { Line } from "@react-three/drei";
import type { DroneState } from "../../simulation/model/types";

type DroneRouteProps = {
  drone: DroneState;
  visible: boolean;
};

export function DroneRoute({ drone, visible }: DroneRouteProps) {
  if (!visible) {
    return null;
  }

  return (
    <Line
      points={[...drone.path, drone.path[0]].map((point) => [point.x, point.y + 4, point.z])}
      color={drone.color}
      lineWidth={1}
      transparent
      opacity={0.28}
      dashed
      dashSize={24}
      gapSize={18}
    />
  );
}
