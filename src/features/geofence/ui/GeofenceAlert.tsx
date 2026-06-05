type GeofenceAlertProps = {
  breaches: string[];
};

export function GeofenceAlert({ breaches }: GeofenceAlertProps) {
  return (
    <div className={`breach-alert ${breaches.length > 0 ? "breach-alert--active" : ""}`}>
      <strong>{breaches.length > 0 ? "NFZ VIOLATION" : "EVENT LOG"}</strong>
      <span>
        {breaches.length > 0
          ? `${breaches.join(", ")} inside NFZ-A`
          : "No active violations. LOS and geofence checks running."}
      </span>
    </div>
  );
}
