import { StatusBadge } from "../../../shared/ui/StatusBadge";
import type { DroneTelemetry } from "../../simulation/model/types";

type DroneTelemetryRowProps = {
  drone: DroneTelemetry;
};

function formatMeters(value: number) {
  return `${Math.round(value)}m`;
}

function formatSpeed(value: number) {
  return `${Math.round(value)}m/s`;
}

export function DroneTelemetryRow({ drone }: DroneTelemetryRowProps) {
  return (
    <div className="drone-row">
      <div className="drone-row__identity">
        <span className="drone-dot" style={{ background: drone.color }} />
        <strong>{drone.label}</strong>
      </div>
      <span>{formatSpeed(drone.speed)}</span>
      <span>{formatMeters(drone.msl)}</span>
      <span>{formatMeters(drone.agl)}</span>
      <StatusBadge tone={drone.breach ? "danger" : "ok"}>
        {drone.breach ? "VIOL" : "CLR"}
      </StatusBadge>
      <StatusBadge tone={drone.losClear ? "ok" : "warn"}>
        {drone.losClear ? "CLR" : "BLK"}
      </StatusBadge>
    </div>
  );
}
