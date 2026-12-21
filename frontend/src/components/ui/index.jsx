import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';

export { ToastProvider, useToast } from './Toast';

/** Fades/slides children in the first time they scroll into view. */
export function Reveal({ as: Tag = 'div', delay = 0, className = '', style, children, ...rest }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    if (!('IntersectionObserver' in window)) { setVisible(true); return undefined; }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); observer.disconnect(); }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <Tag ref={ref} className={`reveal${visible ? ' is-visible' : ''} ${className}`} style={{ '--reveal-delay': `${delay}ms`, ...style }} {...rest}>
      {children}
    </Tag>
  );
}

export function Button({ variant = 'primary', size, block, loading, icon: Icon, children, className = '', disabled, ...rest }) {
  const classes = ['btn', `btn-${variant}`, size && `btn-${size}`, block && 'btn-block', className].filter(Boolean).join(' ');
  return (
    <button type="button" className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading ? <span className="spinner" aria-hidden="true" /> : Icon && <Icon size={size === 'sm' ? 15 : 17} />}
      {children}
    </button>
  );
}

export function Skeleton({ width = '100%', height = 14, radius, className = '', style }) {
  return <span className={`skeleton ${className}`} style={{ display: 'block', width, height, borderRadius: radius, ...style }} aria-hidden="true" />;
}

export function EmptyState({ icon: Icon = Info, title, children, action }) {
  return (
    <div className="empty">
      <span className="empty-icon"><Icon size={28} /></span>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action && <div style={{ marginTop: 8 }}>{action}</div>}
    </div>
  );
}

const ALERT_ICONS = { danger: AlertCircle, ok: CheckCircle2, info: Info, warn: TriangleAlert };

export function Alert({ tone = 'info', children, className = '' }) {
  if (!children) return null;
  const Icon = ALERT_ICONS[tone] || Info;
  return <div className={`alert alert-${tone} ${className}`} role={tone === 'danger' ? 'alert' : 'status'}><Icon size={17} /><div>{children}</div></div>;
}

export function Field({ label, hint, error, htmlFor, children }) {
  return (
    <div className="field">
      {label && <label className="field-label" htmlFor={htmlFor}>{label}</label>}
      {children}
      {error ? <span className="field-error">{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </div>
  );
}

/** Accessible modal: Escape to close, scroll lock, focus moves into the dialog and back on close. */
export function Modal({ open, onClose, title, children, footer, size }) {
  const dialogRef = useRef(null);
  // Keep the latest onClose without re-running the effect: re-running it on every keystroke moved the cursor
  // back to the first field while the user was typing.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return undefined;
    const previouslyFocused = document.activeElement;
    const onKey = (event) => { if (event.key === 'Escape') closeRef.current?.(); };
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    window.setTimeout(() => {
      const focusable = dialogRef.current?.querySelector('input, select, textarea, button:not(.modal-close)');
      (focusable || dialogRef.current)?.focus();
    }, 30);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener('keydown', onKey);
      previouslyFocused?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose?.(); }}>
      <div ref={dialogRef} className={`modal${size === 'lg' ? ' modal-lg' : ''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="btn btn-ghost btn-icon modal-close" aria-label="Đóng" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/** Closes a popover when clicking outside or pressing Escape. */
export function useDismiss(open, setOpen) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event) => { if (ref.current && !ref.current.contains(event.target)) setOpen(false); };
    const onKey = (event) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open, setOpen]);
  return ref;
}

export function PageLoader({ label = 'Đang tải...' }) {
  return (
    <div className="page-loader">
      <div className="page-loader-mark"><span className="page-loader-ball" />{label}</div>
    </div>
  );
}

export const formatVnd = (value) => `${Number(value || 0).toLocaleString('vi-VN')}đ`;

// "14:00 · 08/12" (optionally "T3, 14:00 · 08/12"): built by hand because toLocaleString
// prints "08-12" or "08/12" depending on the browser.
const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
export function formatHourDate(value, { weekday = false } = {}) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  const p = (n) => String(n).padStart(2, '0');
  const text = `${p(d.getHours())}:${p(d.getMinutes())} · ${p(d.getDate())}/${p(d.getMonth() + 1)}`;
  return weekday ? `${WEEKDAYS[d.getDay()]}, ${text}` : text;
}

export function timeAgo(value) {
  if (!value) return '';
  const diff = (Date.now() - new Date(value).getTime()) / 1000;
  if (diff < 60) return 'Vừa xong';
  if (diff < 3600) return `${Math.floor(diff / 60)} phút trước`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} giờ trước`;
  if (diff < 604800) return `${Math.floor(diff / 86400)} ngày trước`;
  return new Date(value).toLocaleDateString('vi-VN');
}
