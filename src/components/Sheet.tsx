import { type PointerEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';

interface SheetProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Hide the title row (the content draws its own header). */
  bare?: boolean;
}

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** A panel that springs up from the bottom on phones (centered on bigger screens). Open while mounted.
 *  Pull it down by the handle, tap outside or press the close button to put it away. */
export function Sheet({ title, onClose, children, bare }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; time: number; dy: number } | null>(null);
  const [closing, setClosing] = useState(false);

  // Removing the element on unmount closes it, so no cleanup is needed (and calling
  // close() there would fire onClose during React's development double-mount).
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  /** Slide the panel away, then tell the parent. */
  const close = () => {
    if (closing) return;
    if (reducedMotion()) {
      onClose();
      return;
    }
    setClosing(true);
    setTimeout(onClose, 230);
  };

  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest('button')) return;
    drag.current = { y: event.clientY, time: event.timeStamp, dy: 0 };
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    panel.current?.classList.add('is-dragging');
    panel.current?.classList.remove('is-settling');
  };

  const onPointerMove = (event: PointerEvent) => {
    const d = drag.current;
    if (!d || !panel.current) return;
    // Follow the finger down; resist a little when pulled up.
    const raw = event.clientY - d.y;
    d.dy = raw > 0 ? raw : raw / 6;
    panel.current.style.transform = `translateY(${d.dy}px)`;
  };

  const onPointerUp = (event: PointerEvent) => {
    const d = drag.current;
    const el = panel.current;
    drag.current = null;
    if (!d || !el) return;
    el.classList.remove('is-dragging');
    const speed = d.dy / Math.max(1, event.timeStamp - d.time); // px per ms
    if (d.dy > 120 || (d.dy > 24 && speed > 0.5)) {
      close();
      return;
    }
    // Not far enough: spring back.
    el.classList.add('is-settling');
    el.style.transform = '';
  };

  const handle = {
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel: onPointerUp,
  };

  return (
    <dialog
      ref={ref}
      className={`sheet ${bare ? 'is-bare' : ''} ${closing ? 'is-closing' : ''}`}
      aria-label={title}
      onClose={onClose}
      onCancel={event => { event.preventDefault(); close(); }}
      // A click on the dialog element itself is a click on the dimmed area around the panel.
      onClick={event => { if (event.target === ref.current) close(); }}
    >
      <div className="sheet-panel" ref={panel}>
        <div className="sheet-handle" aria-hidden="true" {...handle}>
          <div className="sheet-grabber" />
        </div>
        {!bare && (
          <header className="sheet-header" {...handle}>
            <h2>{title}</h2>
            <button type="button" className="icon-btn" onClick={close} aria-label="Close">
              <Icon name="close" size={20} />
            </button>
          </header>
        )}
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
      <div className="stack" style={{ gap: 20 }}>
        <p className="sheet-text">{body}</p>
        {error && <p className="form-message is-error" role="alert">{error}</p>}
        <div className="stack">
          <button type="button" className={`btn btn-block ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={busy}>
            {busy ? 'One moment…' : confirmLabel}
          </button>
          <button type="button" className="btn btn-block btn-ghost" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </Sheet>
  );
}
