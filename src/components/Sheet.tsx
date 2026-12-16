import { type ReactNode, useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface SheetProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** A panel that slides up from the bottom on phones (centered on bigger screens). Open while mounted. */
export function Sheet({ title, onClose, children }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);

  // Removing the element on unmount closes it, so no cleanup is needed (and calling
  // close() there would fire onClose during React's development double-mount).
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={title}
      onClose={onClose}
      // A click on the dialog element itself is a click on the dimmed area around the panel.
      onClick={event => { if (event.target === ref.current) onClose(); }}
    >
      <div className="sheet-panel">
        <div className="sheet-grabber" aria-hidden="true" />
        <header className="sheet-header">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

interface ConfirmSheetProps {
  title: string;
  body: string;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  error?: string;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmSheet({ title, body, confirmLabel, danger, busy, error, onConfirm, onClose }: ConfirmSheetProps) {
  return (
    <Sheet title={title} onClose={onClose}>
      <p className="sheet-text">{body}</p>
      {error && <p className="form-message is-error" role="alert">{error}</p>}
      <div className="stack">
        <button type="button" className={`btn btn-block ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={busy}>
          {busy ? 'One moment…' : confirmLabel}
        </button>
        <button type="button" className="btn btn-block btn-ghost" onClick={onClose}>Cancel</button>
      </div>
    </Sheet>
  );
}
