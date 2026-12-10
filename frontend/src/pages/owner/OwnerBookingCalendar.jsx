import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import { dayLabel, today, ymd } from './ownerShared';
import { SlotGrid } from './OwnerVenueDetailPage';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const monthTitle = (m) => `Tháng ${Number(m.slice(5, 7))}/${m.slice(0, 4)}`;
const shiftMonth = (m, n) => { const d = new Date(`${m}-01T00:00:00`); d.setMonth(d.getMonth() + n); return ymd(d).slice(0, 7); };

/**
 * Occupancy of one day across the given courts: every declared slot is booked, blocked or free.
 * Returns per-court slot states too, so a single court can be drawn slot by slot in its day cell.
 */
function dayOccupancy(day, venues, bookings, blocks) {
  let total = 0; let booked = 0; let blocked = 0; let pending = 0;
  const lanes = venues.map((v) => {
    const slots = Array.isArray(v.slots) ? v.slots : [];
    const courts = Math.max(1, v.courts?.length || 1);
    const mine = bookings.filter((b) => b.venueId === v.id && b.bookingDate === day && b.status !== 'CANCELLED');
    const vb = blocks.filter((k) => k.venueId === v.id && k.date === day);
    // Every slot is counted once per court; a lane cell shows the slot as full only when all its courts are taken.
    const states = slots.map((s) => {
      const here = mine.filter((x) => x.timeSlot === s);
      const lockedCourts = new Set();
      vb.filter((k) => k.timeSlot === 'ALL' || k.timeSlot === s).forEach((k) => {
        if (!k.courtNo) for (let c = 1; c <= courts; c += 1) lockedCourts.add(c); else lockedCourts.add(Number(k.courtNo));
      });
      here.forEach((b) => lockedCourts.delete(Number(b.courtNo) || 1));
      const nBooked = Math.min(courts, here.length);
      const nBlocked = Math.min(courts - nBooked, lockedCourts.size);
      total += courts;
      booked += nBooked;
      blocked += nBlocked;
      pending += here.filter((b) => b.status === 'PENDING').length;
      if (nBooked + nBlocked < courts) return nBooked ? 'partial' : 'free';
      if (!nBooked) return 'blocked';
      return here.some((b) => b.status === 'PENDING') ? 'pending' : here.every((b) => b.status === 'COMPLETED') ? 'done' : 'confirmed';
    });
    return { venue: v, states };
  });
  const free = total - booked - blocked;
  return { total, booked, blocked, free, pending, lanes, full: total > 0 && free === 0, pct: total ? booked / total : 0 };
}

/** Month view of the owner's bookings: how full each day is, then the selected day slot by slot (open / confirm / cancel there). */
export default function OwnerBookingCalendar({ venues, bookings, blocks = [], actions, venueActions }) {
  const [day, setDay] = useState(today());
  const [month, setMonth] = useState(today().slice(0, 7));

  const cells = useMemo(() => {
    const first = new Date(`${month}-01T00:00:00`);
    const lead = (first.getDay() + 6) % 7; // Monday-first grid
    const start = new Date(first); start.setDate(1 - lead);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start); d.setDate(start.getDate() + i);
      const key = ymd(d);
      return { key, inMonth: key.slice(0, 7) === month, date: d.getDate(), occ: dayOccupancy(key, venues, bookings, blocks) };
    });
  }, [month, venues, bookings, blocks]);
  const rows = cells.slice(35).some((c) => c.inMonth) ? cells : cells.slice(0, 35);

  const monthCells = cells.filter((c) => c.inMonth);
  const fullDays = monthCells.filter((c) => c.occ.full).length;
  const monthBooked = monthCells.reduce((s, c) => s + c.occ.booked, 0);
  const monthTotal = monthCells.reduce((s, c) => s + c.occ.total, 0);
  const sel = dayOccupancy(day, venues, bookings, blocks);
  const dayBookings = bookings.filter((b) => b.bookingDate === day && b.status !== 'CANCELLED');
  const cancelled = bookings.filter((b) => b.bookingDate === day && b.status === 'CANCELLED' && venues.some((v) => v.id === b.venueId));
  const single = venues.length === 1;

  const pick = (key) => { setDay(key); if (key.slice(0, 7) !== month) setMonth(key.slice(0, 7)); };

  return (
    <div className="stack" style={{ '--stack-gap': '16px' }}>
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
        <div className="row" style={{ '--row-gap': '6px', flexWrap: 'wrap' }}>
          <button type="button" className="icon-btn" aria-label="Tháng trước" onClick={() => setMonth(shiftMonth(month, -1))}><ChevronLeft size={18} /></button>
          <strong className="h3" style={{ minWidth: 120, textAlign: 'center', whiteSpace: 'nowrap' }}>{monthTitle(month)}</strong>
          <button type="button" className="icon-btn" aria-label="Tháng sau" onClick={() => setMonth(shiftMonth(month, 1))}><ChevronRight size={18} /></button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => pick(today())}>Hôm nay</button>
        </div>
        <small className="muted">
          {monthTotal ? `Tháng này lấp đầy ${Math.round((monthBooked / monthTotal) * 100)}% · ${monthBooked}/${monthTotal} ca` : 'Chưa có khung giờ'}{fullDays ? ` · ${fullDays} ngày kín sân` : ''}
        </small>
      </div>

      <div className="bcal" role="grid" aria-label={`Lịch đặt sân ${monthTitle(month)}`}>
        {WEEKDAYS.map((w) => <div key={w} className="bcal-head" role="columnheader">{w}</div>)}
        {rows.map(({ key, inMonth, date, occ }) => {
          const past = key < today();
          const label = occ.total ? `${dayLabel(key)}: ${occ.booked}/${occ.total} ca có khách, ${occ.free} ca trống${occ.blocked ? `, ${occ.blocked} ca khóa` : ''}` : `${dayLabel(key)}: chưa có khung giờ`;
          return (
            <button key={key} type="button" role="gridcell" aria-selected={key === day} aria-label={label} title={label} onClick={() => pick(key)}
              className={`bcal-day${inMonth ? '' : ' is-out'}${past ? ' is-past' : ''}${key === today() ? ' is-today' : ''}${key === day ? ' is-selected' : ''}${occ.full ? ' is-full' : ''}`}
              style={{ '--fill': `${Math.round(occ.pct * 100)}%` }}>
              <span className="bcal-top">
                <span className="bcal-date">{date}</span>
                {occ.full ? <span className="bcal-tag is-full">Kín</span> : occ.pending > 0 && <span className="bcal-tag is-pending">{occ.pending} chờ</span>}
              </span>
              {single && occ.lanes[0]?.states.length > 0 ? (
                <span className="bcal-lane" aria-hidden="true">{occ.lanes[0].states.map((s, i) => <i key={i} className={`is-${s}`} />)}</span>
              ) : (
                <span className="bcal-meter" aria-hidden="true"><i /></span>
              )}
              <small className="bcal-count">{occ.total ? (occ.booked ? `${occ.booked}/${occ.total} ca` : 'Trống') : '—'}</small>
            </button>
          );
        })}
      </div>

      <div className="row" style={{ '--row-gap': '14px', flexWrap: 'wrap', fontSize: 12.5 }}>
        {[['free', 'Còn trống'], ['partial', 'Còn sân con trống'], ['pending', 'Chờ xác nhận'], ['confirmed', 'Đã xác nhận'], ['done', 'Hoàn tất'], ['blocked', 'Tạm khóa']].map(([k, l]) => (
          <span key={k} className="row" style={{ '--row-gap': '6px' }}><i className={`bcal-swatch is-${k}`} /> {l}</span>
        ))}
        <span className="muted">{single ? 'Mỗi vạch trong ô ngày là một khung giờ.' : 'Màu ô ngày càng đậm thì sân càng kín. Chọn một sân để xem từng khung giờ.'}</span>
      </div>

      <section className="card card-pad stack" style={{ '--stack-gap': '12px' }}>
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h2 className="h3" style={{ textTransform: 'capitalize' }}>{new Date(`${day}T00:00:00`).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}</h2>
            <p className="muted" style={{ fontSize: 13.5 }}>
              {sel.total ? <>{sel.booked} ca có khách · <strong style={{ color: 'var(--brand-700)' }}>{sel.free} ca còn trống</strong>{sel.blocked ? <> · <Lock size={12} style={{ verticalAlign: -1 }} /> {sel.blocked} ca khóa</> : null}</> : 'Các sân chưa khai báo khung giờ.'}
              {sel.full && <span className="badge badge-danger" style={{ marginLeft: 8 }}>Kín sân</span>}
            </p>
          </div>
          <small className="muted">Bấm ô có khách để xem chi tiết, xác nhận, thu tiền hoặc hủy lịch.</small>
        </div>
        <div className="stack" style={{ '--stack-gap': '12px' }}>
          {venues.map((v) => (
            <SlotGrid key={v.id} venue={v} bookings={dayBookings} onOpen={actions.open} day={day} blocks={blocks} onBlock={venueActions.block} onUnblock={venueActions.unblock} onWalkIn={venueActions.walkIn} />
          ))}
        </div>
        {cancelled.length > 0 && (
          <details>
            <summary className="muted" style={{ cursor: 'pointer', fontSize: 13 }}>{cancelled.length} lịch đã hủy trong ngày</summary>
            <ul className="stack" style={{ '--stack-gap': '6px', marginTop: 8, fontSize: 13 }}>
              {cancelled.map((b) => (
                <li key={b.id}><button type="button" className="link-btn" onClick={() => actions.open(b)}>{b.timeSlot} · {b.customerName} · {b.venueName}</button>{b.cancelReason ? <span className="muted"> — {b.cancelReason}</span> : null}</li>
              ))}
            </ul>
          </details>
        )}
      </section>
    </div>
  );
}
