import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CupSoda, Lock, ScanLine, UserPlus } from 'lucide-react';
import { formatVnd } from '../../components/ui';
import { isLive, liveStatus, slotRange, ymd } from './ownerShared';

const STATE = {
  busy: 'Đang có khách',
  soon: 'Sắp có khách',
  locked: 'Đang khóa',
  free: 'Đang trống',
  done: 'Hết giờ',
};
const SOON_MINUTES = 30;
const hm = (mins) => `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;

/** Live status of every court of one venue at `now`: who is playing, who comes next, what to bring them. */
export function courtStates(venue, { bookings, blocks, orders }, now) {
  const day = ymd(now);
  const mins = now.getHours() * 60 + now.getMinutes();
  const names = venue.courts?.length ? venue.courts : ['Sân 1'];
  const single = names.length === 1;
  const slots = Array.isArray(venue.slots) ? venue.slots : [];
  const lastEnd = Math.max(0, ...slots.map((s) => slotRange(s)[1] || 0));
  return names.map((name, i) => {
    const no = i + 1;
    // Older bookings carry no court number: the server puts them on court 1 and reports its name.
    const onCourt = (b) => (b.courtNo != null ? Number(b.courtNo) === no
      : single || (b.courtName ? b.courtName === name : no === 1));
    const todays = bookings
      .filter((b) => b.venueId === venue.id && String(b.bookingDate) === day && isLive(b) && onCourt(b))
      .sort((a, b) => slotRange(a)[0] - slotRange(b)[0]);
    const current = todays.find((b) => { const [s, e] = slotRange(b); return s <= mins && mins < e; });
    const next = todays.find((b) => slotRange(b)[0] > mins);
    const block = blocks.find((bl) => bl.venueId === venue.id && String(bl.date) === day && (bl.courtNo == null || bl.courtNo === no)
      && (bl.timeSlot === 'ALL' || (() => { const [s, e] = slotRange(bl.timeSlot); return s <= mins && mins < e; })()));
    const startsIn = next ? slotRange(next)[0] - mins : null;
    // Only what belongs to the game on court now (or the one about to start), not later slots of the day
    const serving = current || (startsIn != null && startsIn <= SOON_MINUTES ? next : null);
    const drinks = !serving ? [] : orders.filter((o) => o.venueId === venue.id && o.courtName === name
      && ['PENDING', 'READY_FOR_PICKUP'].includes(o.status) && (!o.serveDate || String(o.serveDate) === day)
      && (o.servedBookingId != null || o.bookingId != null
        ? Number(o.servedBookingId ?? o.bookingId) === Number(serving.id)
        : o.serveSlot === serving.timeSlot));
    let state = 'free';
    if (current) state = 'busy';
    else if (block) state = 'locked';
    else if (startsIn != null && startsIn <= SOON_MINUTES) state = 'soon';
    else if (!next && lastEnd && mins >= lastEnd) state = 'done';
    return {
      no, name, state, current, next, block, drinks, startsIn,
      minutesLeft: current ? slotRange(current)[1] - mins : null,
      played: todays.length,
    };
  });
}

/** Board of courts for all the owner's open venues, so the counter sees at a glance which court is busy and where to bring orders. */
/** The slot a customer standing at the counter would take now: the one running, else the next one today. */
function slotNow(venue, mins) {
  const slots = Array.isArray(venue.slots) ? venue.slots : [];
  return slots.find((s) => { const [a, b] = slotRange(s); return a <= mins && mins < b; })
    || slots.filter((s) => slotRange(s)[0] > mins).sort((a, b) => slotRange(a)[0] - slotRange(b)[0])[0] || null;
}

export default function CourtBoard({ venues, bookings, blocks = [], orders = [], now, onOpen, onWalkIn, onBlock }) {
  const [venueId, setVenueId] = useState('');
  const rows = useMemo(() => venues
    .filter((v) => v.active !== false && v.status === 'APPROVED')
    .map((v) => ({ v, courts: courtStates(v, { bookings, blocks, orders }, now) })), [venues, bookings, blocks, orders, now]);
  const shown = rows.filter((r) => !venueId || String(r.v.id) === venueId);
  if (rows.length === 0) return null;
  const all = rows.flatMap((r) => r.courts);
  const busy = all.filter((c) => c.state === 'busy').length;
  const drinks = all.reduce((s, c) => s + c.drinks.length, 0);
  const mins = now.getHours() * 60 + now.getMinutes();
  const fill = (v) => { const s = liveStatus(v, bookings, now); return `${s.todays.length}/${(v.slots || []).length} ca (${s.occupancy}%)`; };

  return (
    <section className="card card-pad stack" style={{ '--stack-gap': '16px' }} aria-label="Bảng sân con trực tiếp">
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 className="h3">Từng sân con lúc {now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</h2>
          <p className="muted" style={{ fontSize: 13 }}>
            {busy}/{all.length} sân con đang có khách{drinks ? ` · ${drinks} đơn quầy cần mang tới sân` : ''}. Bấm vào sân đang có khách để xem lịch, thu tiền hoặc check-in.
          </p>
        </div>
        {rows.length > 1 && (
          <select className="control" style={{ width: 240 }} value={venueId} onChange={(e) => setVenueId(e.target.value)} aria-label="Chọn cụm sân">
            <option value="">Tất cả cụm sân ({rows.length})</option>
            {rows.map(({ v }) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
        )}
      </div>
      <div className="court-legend" aria-hidden="true">
        {['busy', 'soon', 'free', 'locked'].map((k) => <span key={k} className={`is-${k}`}><i />{STATE[k]}</span>)}
      </div>
      {shown.map(({ v, courts }) => (
        <div key={v.id} className="stack" style={{ '--stack-gap': '10px' }}>
          <div className="row-between">
            <Link to={`/owner/venues/${v.id}`} className="court-venue">{v.name}</Link>
            <small className="muted">{courts.filter((c) => c.state === 'busy').length}/{courts.length} có khách · {v.sportName} · lấp đầy hôm nay {fill(v)}</small>
          </div>
          <div className="court-grid">
            {courts.map((c) => {
              const b = c.current || (c.state === 'soon' ? c.next : null);
              const Tag = b ? 'button' : 'div';
              return (
                <Tag key={c.no} type={b ? 'button' : undefined} className={`court-tile is-${c.state}`} onClick={b ? () => onOpen(b) : undefined}
                  aria-label={`${c.name}: ${STATE[c.state]}${b ? `, ${b.customerName || 'khách'} ${b.timeSlot}` : ''}`}>
                  <span className="court-tile-head"><strong>{c.name}</strong><span className="court-dot" /></span>
                  <span className="court-tile-state">{STATE[c.state]}</span>
                  {c.state === 'busy' && (
                    <span className="court-tile-body">
                      <b>{c.current.customerName || 'Khách'}</b>
                      <small>{c.current.timeSlot} · còn {c.minutesLeft} phút</small>
                      <small>
                        {c.current.checkedInAt ? <><ScanLine size={12} /> Đã check-in</> : 'Chưa check-in'}
                        {' · '}
                        {c.current.paymentStatus === 'SUCCESS' ? 'đã thu' : <em className="court-unpaid">chưa thu {formatVnd(c.current.remainingAmount ?? c.current.totalPrice)}</em>}
                      </small>
                    </span>
                  )}
                  {c.state === 'soon' && (
                    <span className="court-tile-body"><b>{c.next.customerName || 'Khách'}</b><small>Vào sân {c.next.timeSlot.split('-')[0].trim()} · {c.startsIn} phút nữa</small></span>
                  )}
                  {c.state === 'locked' && (
                    <span className="court-tile-body"><small><Lock size={12} /> {c.block.reason || 'Bảo trì'}</small></span>
                  )}
                  {c.state === 'free' && (
                    <span className="court-tile-body"><small>{c.next ? `Khách tiếp theo ${hm(slotRange(c.next)[0])}` : 'Không còn lịch hôm nay'}</small></span>
                  )}
                  {c.state === 'free' && onWalkIn && slotNow(v, mins) && (
                    <span className="row" style={{ '--row-gap': '6px', flexWrap: 'wrap', marginTop: 6 }}>
                      <button type="button" className="btn btn-sm" onClick={() => onWalkIn(v, ymd(now), slotNow(v, mins), c.no)}><UserPlus size={13} /> Khách tại quầy</button>
                      {onBlock && <button type="button" className="btn btn-sm btn-ghost" onClick={() => onBlock(v, ymd(now), slotNow(v, mins), c.no)}><Lock size={13} /> Khóa</button>}
                    </span>
                  )}
                  {c.state === 'done' && <span className="court-tile-body"><small>{c.played} lượt hôm nay</small></span>}
                  {c.drinks.length > 0 && (
                    <span className="court-drinks"><CupSoda size={13} /> Mang tới: {c.drinks.map((o) => `${o.productName} ×${o.quantity}`).join(', ')}</span>
                  )}
                </Tag>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}
