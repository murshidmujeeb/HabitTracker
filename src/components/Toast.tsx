import { useEffect } from 'react';
import { Icon } from './Icon';

export interface ToastMessage {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}

export function Toast({ toast, onDone }: { toast: ToastMessage | null; onDone: () => void }) {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onDone, 5000);
    return () => clearTimeout(timer);
  }, [toast, onDone]);

  if (!toast) return null;
  return (
    <div className="toast" role="status" key={toast.id}>
      <Icon name="seal" size={22} fill />
      <span>{toast.text}</span>
      {toast.action && (
        <button
          type="button"
          className="toast-action"
          onClick={() => { toast.action!.run(); onDone(); }}
        >
          {toast.action.label}
        </button>
      )}
    </div>
  );
}
