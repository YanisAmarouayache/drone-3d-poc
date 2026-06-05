import { GeofenceAlert } from "../../geofence/ui/GeofenceAlert";

type AlertsPanelProps = {
  breaches: string[];
};

export function AlertsPanel({ breaches }: AlertsPanelProps) {
  return <GeofenceAlert breaches={breaches} />;
}
