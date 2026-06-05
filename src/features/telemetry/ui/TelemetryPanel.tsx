import { Panel } from "../../../shared/ui/Panel";
import { DroneTelemetryRow } from "../../drones/ui/DroneTelemetryRow";
import type { TelemetrySnapshot } from "../../simulation/model/types";

type TelemetryPanelProps = {
  snapshot: TelemetrySnapshot;
};

export function TelemetryPanel({ snapshot }: TelemetryPanelProps) {
  return (
    <Panel title="Track File" className="telemetry-panel">
      <div className="telemetry-summary">
        <span><b>SIM TIME</b>{snapshot.timeSeconds.toFixed(1)}s</span>
        <span><b>TRACKS</b>{snapshot.drones.length}</span>
        <span><b>MODE</b>{snapshot.paused ? "HOLD" : "LIVE"}</span>
      </div>
      <div className="track-table-header">
        <span>CALLSIGN</span>
        <span>SPD</span>
        <span>MSL</span>
        <span>AGL</span>
        <span>NFZ</span>
        <span>LOS</span>
      </div>
      <div className="drone-list">
        {snapshot.drones.map((drone) => (
          <DroneTelemetryRow key={drone.id} drone={drone} />
        ))}
      </div>
    </Panel>
  );
}
