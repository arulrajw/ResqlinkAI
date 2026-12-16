/**
 * Live network status indicator.
 *   green  - WebSocket connected to the backend
 *   amber  - reconnecting
 *   red    - offline / backend unreachable
 * Reflects the real socket state, not a decoration.
 */

import { useStore } from '../store/useStore';

const LABELS = {
  connected: 'Connected',
  reconnecting: 'Reconnecting…',
  offline: 'Offline',
} as const;

export default function ConnectionBadge({ compact = false }: { compact?: boolean }) {
  const connection = useStore((s) => s.connection);

  return (
    <span className={`rq-conn ${connection}`} title={`Realtime link: ${LABELS[connection]}`}>
      <span className="rq-conn-dot" />
      {!compact && LABELS[connection]}
    </span>
  );
}
