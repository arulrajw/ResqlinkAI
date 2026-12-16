import { statusColor, statusLabel } from '../utils/geo';

export default function StatusPill({
  status,
  label,
}: {
  status?: string | null;
  label?: string;
}) {
  return (
    <span className="rq-pill" style={{ background: statusColor(status) }}>
      {label ?? statusLabel(status)}
    </span>
  );
}
