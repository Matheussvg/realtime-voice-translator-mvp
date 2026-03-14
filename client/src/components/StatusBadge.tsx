interface StatusBadgeProps {
  label: string;
  variant?: "neutral" | "success" | "warning" | "danger";
}

export const StatusBadge = ({ label, variant = "neutral" }: StatusBadgeProps) => (
  <span className={`status-badge ${variant}`}>{label}</span>
);
