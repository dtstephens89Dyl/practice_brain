import { useEffect, useId, useRef } from 'react';

interface ConfirmDialogProps {
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** A second choice between Cancel and the confirm key (NOT-6: keep the spots). */
  alternative?: { label: string; onClick: () => void };
}

/** A small modal sheet asking to confirm a step. Escape cancels. */
export function ConfirmDialog({
  message,
  confirmLabel,
  onConfirm,
  onCancel,
  alternative,
}: ConfirmDialogProps) {
  const id = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <div className="overlay">
      <div className="sheet dialog" role="alertdialog" aria-modal="true" aria-labelledby={id}>
        <p id={id} className="dialog__message">
          {message}
        </p>
        <div className="dialog__actions">
          <button ref={cancelRef} type="button" className="key" onClick={onCancel}>
            Cancel
          </button>
          {alternative !== undefined && (
            <button type="button" className="key" onClick={alternative.onClick}>
              {alternative.label}
            </button>
          )}
          <button type="button" className="key key--primary" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
