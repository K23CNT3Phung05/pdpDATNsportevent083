import { useState } from 'react';
import { History } from 'lucide-react';
import { http } from '../services/http';

const when = (t) => {
  if (!t) return '';
  const d = new Date(t);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())} ${p(d.getDate())}/${p(d.getMonth() + 1)}`;
};

/** Booking history (who changed status, money, price, court, when): loaded on demand. */
export default function BookingHistory({ bookingId }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setBusy(true); setError('');
    try { const list = await http.get(`/bookings/${bookingId}/logs`); setRows(Array.isArray(list) ? list : []); }
    catch (e) { setError(e.message || 'Không tải được nhật ký'); }
    finally { setBusy(false); }
  };

  if (rows === null) {
    return (
      <div className="stack" style={{ '--stack-gap': '6px' }}>
        <button type="button" className="btn btn-ghost btn-sm" style={{ justifySelf: 'start' }} onClick={load} disabled={busy}>
          <History size={14} /> {busy ? 'Đang tải…' : 'Xem nhật ký thay đổi'}
        </button>
        {error && <small style={{ color: 'var(--danger, #b42318)' }}>{error}</small>}
      </div>
    );
  }
  return (
    <section className="booking-log" aria-label="Nhật ký lịch đặt">
      <h3 className="h4" style={{ fontSize: 14 }}><History size={14} style={{ verticalAlign: -2 }} /> Nhật ký thay đổi</h3>
      {rows.length === 0 ? <p className="muted" style={{ fontSize: 13 }}>Chưa có thay đổi nào được ghi lại.</p> : (
        <ol>
          {rows.map((r) => (
            <li key={r.id}>
              <time>{when(r.createdAt)}</time>
              <div><b>{r.action}</b>{r.detail ? ` · ${r.detail}` : ''}<small>{r.actorName || 'Hệ thống'}</small></div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
