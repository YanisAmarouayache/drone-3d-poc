import { Panel } from "../../../shared/ui/Panel";
import { StatusBadge } from "../../../shared/ui/StatusBadge";
import type { TelemetrySnapshot } from "../../simulation/model/types";

type AirspacePanelProps = {
  snapshot: TelemetrySnapshot;
};

export function AirspacePanel({ snapshot }: AirspacePanelProps) {
  const blockedLos = snapshot.drones.filter((drone) => !drone.losClear).length;
  const breaches = snapshot.activeBreaches.length;

  return (
    <Panel title="Airspace" className="airspace-panel">
      <div className="airspace-grid">
        <span>NFZ-A</span>
        <StatusBadge tone={breaches > 0 ? "danger" : "ok"}>
          {breaches > 0 ? "VIOLATION" : "ARMED"}
        </StatusBadge>
        <span>LOS NET</span>
        <StatusBadge tone={blockedLos > 0 ? "warn" : "ok"}>
          {blockedLos > 0 ? `${blockedLos} BLK` : "CLEAR"}
        </StatusBadge>
        <span>ENGINE</span>
        <StatusBadge tone="ok">DET</StatusBadge>
        <span>HUD</span>
        <StatusBadge tone="muted">10HZ</StatusBadge>
      </div>
    </Panel>
  );
}
