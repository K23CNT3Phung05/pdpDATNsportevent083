// Thông báo nổi góc màn hình (thành công / lỗi) dùng chung toàn app
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Info, X, XCircle } from 'lucide-react';

const ToastContext = createContext(null);

const ICONS = { success: CheckCircle2, error: XCircle, info: Info };

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((list) => list.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    window.setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 220);
  }, []);

  const push = useCallback((type, title, message, duration = 4200) => {
    const id = ++idRef.current;
    setToasts((list) => [...list.slice(-3), { id, type, title, message, duration }]);
    if (duration > 0) window.setTimeout(() => dismiss(id), duration);
    return id;
  }, [dismiss]);

  const api = useMemo(() => ({
    success: (title, message, duration) => push('success', title, message, duration),
    error: (title, message, duration) => push('error', title, message, duration ?? 6000),
    info: (title, message, duration) => push('info', title, message, duration),
    dismiss,
  }), [push, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-region" role="region" aria-label="Thông báo" aria-live="polite">
        {toasts.map((t) => {
          const Icon = ICONS[t.type] || Info;
          return (
            <div key={t.id} className={`toast toast-${t.type}${t.leaving ? ' is-leaving' : ''}`} role={t.type === 'error' ? 'alert' : 'status'}>
              <span className="toast-icon"><Icon size={18} /></span>
              <div className="toast-body">
                <div className="toast-title">{t.title}</div>
                {t.message && <div className="toast-msg">{t.message}</div>}
              </div>
              <button type="button" className="toast-close" aria-label="Đóng thông báo" onClick={() => dismiss(t.id)}><X size={16} /></button>
              {t.duration > 0 && <span className="toast-progress" style={{ animationDuration: `${t.duration}ms` }} />}
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside <ToastProvider>');
  return context;
}
