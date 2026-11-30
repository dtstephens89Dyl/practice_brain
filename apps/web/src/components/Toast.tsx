import { useEffect } from 'react';

interface ToastProps {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Called when the toast times out. */
  onDismiss: () => void;
  durationMs?: number;
}

/** A short note at the foot of the screen, with an optional action such as Undo. */
export function Toast({ message, actionLabel, onAction, onDismiss, durationMs = 10_000 }: ToastProps) {
  useEffect(() => {
    const t = setTimeout(onDismiss, durationMs);
    return () => clearTimeout(t);
  }, [onDismiss, durationMs]);

  return (
    <div className="toast sheet" role="status">
      <span>{message}</span>
      {actionLabel !== undefined && onAction !== undefined && (
        <button type="button" className="key" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}
