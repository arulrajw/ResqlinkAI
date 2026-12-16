/** Transient notifications for incoming realtime events. */

import { useStore } from '../store/useStore';

export default function Toasts() {
  const toasts = useStore((s) => s.toasts);
  const dismiss = useStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div className="rq-toasts">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`rq-toast ${toast.tone}`}
          onClick={() => dismiss(toast.id)}
          role="status"
        >
          <div className="rq-toast-title">{toast.title}</div>
          {toast.message && <div className="rq-toast-msg">{toast.message}</div>}
        </div>
      ))}
    </div>
  );
}
