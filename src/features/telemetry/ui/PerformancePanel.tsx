import { Panel } from "../../../shared/ui/Panel";
import { StatusBadge } from "../../../shared/ui/StatusBadge";

type PerformancePanelProps = {
  fps: number;
};

export function PerformancePanel({ fps }: PerformancePanelProps) {
  const tone = fps >= 50 ? "ok" : fps >= 35 ? "warn" : "danger";

  return (
    <Panel className="performance-panel">
      <span>RENDER FPS</span>
      <StatusBadge tone={tone}>{String(fps)}</StatusBadge>
    </Panel>
  );
}
