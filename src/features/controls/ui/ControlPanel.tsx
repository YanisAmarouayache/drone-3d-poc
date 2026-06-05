import { Eye, EyeOff, Pause, Play, RotateCcw, Route } from "lucide-react";
import { IconButton } from "../../../shared/ui/IconButton";
import type { SimulationControlsState } from "../../simulation/hooks/useSimulationStore";

type ControlPanelProps = {
  controls: SimulationControlsState;
  onTogglePaused: () => void;
  onReset: () => void;
  onToggleTrails: () => void;
  onToggleLos: () => void;
};

export function ControlPanel({
  controls,
  onTogglePaused,
  onReset,
  onToggleTrails,
  onToggleLos,
}: ControlPanelProps) {
  return (
    <div className="control-panel">
      <IconButton label={controls.paused ? "Resume simulation" : "Pause simulation"} onClick={onTogglePaused}>
        {controls.paused ? <Play size={18} /> : <Pause size={18} />}
      </IconButton>
      <IconButton label="Reset scenario" onClick={onReset}>
        <RotateCcw size={18} />
      </IconButton>
      <IconButton label={controls.trailsVisible ? "Hide trails" : "Show trails"} onClick={onToggleTrails}>
        <Route size={18} />
      </IconButton>
      <IconButton label={controls.losVisible ? "Hide LOS" : "Show LOS"} onClick={onToggleLos}>
        {controls.losVisible ? <Eye size={18} /> : <EyeOff size={18} />}
      </IconButton>
    </div>
  );
}
