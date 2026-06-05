type StatusBadgeProps = {
  tone: "ok" | "warn" | "danger" | "muted";
  children: string;
};

export function StatusBadge({ tone, children }: StatusBadgeProps) {
  return <span className={`status-badge status-badge--${tone}`}>{children}</span>;
}
