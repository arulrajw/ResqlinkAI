/**
 * Shown at the top of a dashboard when the backend cannot be reached, or when
 * the realtime socket has dropped. Both states are real, not simulated.
 */

import { AlertTriangle, RefreshCw, WifiOff } from 'lucide-react';

import { useStore } from '../store/useStore';

export default function BackendBanner() {
  const connection = useStore((s) => s.connection);
  const backendError = useStore((s) => s.backendError);

  if (backendError) {
    return (
      <div className="rq-banner error">
        <WifiOff size={18} />
        <span>{backendError}</span>
      </div>
    );
  }

  if (connection === 'reconnecting') {
    return (
      <div className="rq-banner warning">
        <RefreshCw size={18} className="rq-spin" />
        <span>Reconnecting to the emergency network…</span>
      </div>
    );
  }

  if (connection === 'offline') {
    return (
      <div className="rq-banner error">
        <AlertTriangle size={18} />
        <span>
          Offline — live updates are paused. Check that the backend is running and reachable on this
          network.
        </span>
      </div>
    );
  }

  return null;
}
