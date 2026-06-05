import { ShieldCheck } from "lucide-react";

export function MissionHeader() {
  return (
    <div className="mission-header">
      <div className="mission-header__title">
        <ShieldCheck size={18} />
        <div>
          <strong>C2 AIRSPACE MONITOR</strong>
          <span>LOCAL ENU / DETERMINISTIC TERRAIN / LIVE SIM</span>
        </div>
      </div>
      <div className="mission-header__legend">
        <span><i className="legend-dot legend-dot--los" /> LOS CLEAR</span>
        <span><i className="legend-dot legend-dot--blocked" /> LOS BLOCKED</span>
        <span><i className="legend-dot legend-dot--nfz" /> NFZ-A ACTIVE</span>
      </div>
    </div>
  );
}
