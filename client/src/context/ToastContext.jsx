import { useCallback, useMemo, useRef, useState } from 'react';
import { ToastViewport } from '../components/ui/Toast.jsx';
import { ToastContext } from './contexts.js';

const DISMISS_AFTER_MS = 4000;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id) => setToasts((all) => all.filter((t) => t.id !== id)), []);

  const show = useCallback(
    (type, message) => {
      nextId.current += 1;
      const id = nextId.current;
      setToasts((all) => [...all.slice(-3), { id, type, message }]);
      setTimeout(() => dismiss(id), DISMISS_AFTER_MS);
    },
    [dismiss],
  );

  const toast = useMemo(
    () => ({
      success: (message) => show('success', message),
      error: (message) => show('error', message),
      // A live notification (SocketContext).
      info: (message) => show('info', message),
    }),
    [show],
  );

  return (
    <ToastContext value={toast}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </ToastContext>
  );
}
