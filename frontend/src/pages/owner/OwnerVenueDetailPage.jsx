import { useMemo, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { Archive, ArrowLeft, BadgePercent, CalendarDays, Coffee, Eye, LineChart, Lock, Pencil, Plus, Store, Unlock, UserPlus } from 'lucide-react';
import { Alert, Button, EmptyState, formatVnd, timeAgo } from '../../components/ui';
import PriceRulesManager from '../../components/PriceRulesManager';
import { venueImage, venueImageFallback } from '../../utils/sportImages';
import { ORDER_STATUS, ProductTable, VENUE_STATUS, dayLabel, liveStatus, plusDays, revenueFor, today } from './ownerShared';
import { ColumnChart } from '../../components/charts';

/** True once the slot has ended (today) — such a slot can no longer be sold. */
const slotOver = (day, slot) => {
  if (day !== today()) return day < today();
  const end = String(slot).split('-')[1]?.trim() || '';
  const [h, m] = end.split(':').map(Number);
  if (!Number.isFinite(h)) return false;
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes() >= h * 60 + (m || 0);
};

const TABS = [['today', 'Lịch sân', CalendarDays], ['pricing', 'Giá & khung giờ', BadgePercent], ['counter', 'Quầy hàng', Coffee], ['revenue', 'Doanh thu', LineChart]];

/**
 * One court's slots for one day; booked cells open the booking. With `day` and the block handlers, free
 * cells can be locked for maintenance and locked cells reopened.
 */
export function SlotGrid({ venue, bookings, onOpen, day, blocks = [], onBlock, onUnblock, onWalkIn }) {
  const slots = Array.isArray(venue.slots) ? venue.slots : [];
  const courts = venue.courts?.length ? venue.courts : ['Sân 1'];
  const multi = courts.length > 1;
  const taken = bookings.filter((b) => b.venueId === venue.id);
  const mine = blocks.filter((k) => k.venueId === venue.id && k.date === day);
  // A block without a court number closes every court of the venue.
  const wholeDay = mine.find((k) => k.timeSlot === 'ALL' && !k.courtNo);
  const onCourt = (k, c) => !k.courtNo || Number(k.courtNo) === c;
  const blockOf = (s, c) => wholeDay || mine.find((k) => onCourt(k, c) && (k.timeSlot === 'ALL' || k.timeSlot === s));
  const canEdit = !!onBlock && day >= today() && venue.status === 'APPROVED' && venue.active !== false;
  const cellsOf = (c) => {
    const here = taken.filter((b) => (Number(b.courtNo) || 1) === c);
    const extra = here.filter((b) => !slots.includes(b.timeSlot));
    return [...slots.map((s) => [s, here.find((b) => b.timeSlot === s)]), ...extra.map((b) => [b.timeSlot, b])];
  };
  const renderCell = ([s, b], c) => {
    if (b) {
      const stage = b.paymentStage;
      const money = stage === 'AWAITING_TRANSFER' ? 'Chờ cọc' : stage === 'TRANSFER_CLAIMED' ? 'Khách báo đã CK' : stage === 'DEPOSIT_PAID' ? 'Đã cọc'
        : b.paymentStatus === 'SUCCESS' ? 'Đã thu' : 'Chưa thu';
      return (
        <button key={`${c}-${s}`} type="button" className={`sched-cell is-${b.status === 'PENDING' ? 'pending' : b.status === 'COMPLETED' ? 'done' : 'confirmed'}`} onClick={() => onOpen(b)} title={b.note ? `Ghi chú: ${b.note}` : undefined}>
          <span className="t">{s}</span>
          <strong>{b.note ? '📝 ' : ''}{b.walkIn ? '☎ ' : ''}{b.customerName || 'Khách'}</strong>
          <small>{money} · {formatVnd(b.totalPrice)}</small>
        </button>
      );
    }
    const k = blockOf(s, c);
    if (k) {
      return (
        <div key={`${c}-${s}`} className="sched-cell is-blocked">
          <span className="t">{s}</span>
          <strong><Lock size={12} style={{ verticalAlign: -1 }} /> Tạm khóa</strong>
          <small>{k.reason}</small>
          {canEdit && k !== wholeDay && <button type="button" className="sched-cell-act" onClick={() => onUnblock(k)}>Mở lại</button>}
        </div>
      );
    }
    return (
      <div key={`${c}-${s}`} className="sched-cell is-free">
        <span className="t">{s}</span><small>Còn trống</small>
        {canEdit && <button type="button" className="sched-cell-act" onClick={() => onBlock(venue, day, s, multi ? c : '')} aria-label={`Khóa khung ${s}${multi ? ` ${courts[c - 1]}` : ''}`}><Lock size={11} /> Khóa</button>}
        {canEdit && onWalkIn && !slotOver(day, s) && (
          <button type="button" className="sched-cell-act is-book" onClick={() => onWalkIn(venue, day, s, multi ? c : '')} aria-label={`Đặt hộ khách khung ${s}${multi ? ` ${courts[c - 1]}` : ''}`}><UserPlus size={11} /> Đặt hộ</button>
        )}
      </div>
    );
  };
  return (
    <div className="sched-venue">
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div className="row" style={{ '--row-gap': '10px' }}>
          <Link to={`/owner/venues/${venue.id}`} style={{ color: 'inherit' }}><strong>{venue.name}</strong></Link>
          <span className="badge">{venue.sportName}</span>
          {venue.status !== 'APPROVED' && <span className={`badge ${(VENUE_STATUS[venue.status] || [])[1] || ''}`}>{(VENUE_STATUS[venue.status] || [venue.status])[0]}</span>}
        </div>
        <div className="row" style={{ '--row-gap': '10px' }}>
          <small className="muted">{taken.length}/{slots.length * courts.length} ca đã đặt{multi ? ` · ${courts.length} sân con` : ''}{mine.length && !wholeDay ? ` · ${mine.length} lượt khóa` : ''}</small>
          {canEdit && !wholeDay && slots.length > 0 && (
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => onBlock(venue, day, 'ALL')}><Lock size={13} /> Khóa cả ngày</button>
          )}
        </div>
      </div>
      {wholeDay && (
        <div className="sched-dayblock">
          <Lock size={14} /> <span>Cả ngày tạm khóa: <strong>{wholeDay.reason}</strong></span>
          {canEdit && <button type="button" className="btn btn-sm btn-ghost" onClick={() => onUnblock(wholeDay)}><Unlock size={13} /> Mở lại</button>}
        </div>
      )}
      {slots.length === 0 ? <p className="muted" style={{ fontSize: 13 }}>Sân chưa khai báo khung giờ.</p> : !multi ? (
        <div className="sched-grid">{cellsOf(1).map((cell) => renderCell(cell, 1))}</div>
      ) : (
        <div className="stack" style={{ '--stack-gap': '10px' }}>
          {courts.map((name, i) => {
            const c = i + 1;
            const courtDay = mine.find((k) => k.timeSlot === 'ALL' && Number(k.courtNo) === c);
            return (
              <div key={name} className="sched-court">
                <div className="row-between" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: 13.5 }}>{name}</strong>
                  {courtDay
                    ? canEdit && <button type="button" className="btn btn-sm btn-ghost" onClick={() => onUnblock(courtDay)}><Unlock size={12} /> Mở lại {name}</button>
                    : canEdit && !wholeDay && <button type="button" className="btn btn-sm btn-ghost" onClick={() => onBlock(venue, day, 'ALL', c)}><Lock size={12} /> Khóa cả ngày {name}</button>}
                </div>
                <div className="sched-grid">{cellsOf(c).map((cell) => renderCell(cell, c))}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function OwnerVenueDetailPage() {
  const { venueId } = useParams();
  const { venues, bookings, orders, products, blocks = [], actions, venueActions } = useOutletContext();
  const [tab, setTab] = useState('today');
  const [day, setDay] = useState(today());
  const v = venues.find((x) => String(x.id) === venueId);

  const live = useMemo(() => (v ? liveStatus(v, bookings) : null), [v, bookings]);
  const month = today().slice(0, 7);
  const rev30 = useMemo(() => {
    if (!v) return { days: [] };
    const days = Array.from({ length: 30 }, (_, i) => plusDays(i - 29));
    return {
      days: days.map((d) => {
        const r = revenueFor({ bookings, orders, from: d, to: d, venueId: v.id });
        const dow = new Date(`${d}T12:00:00`).getDay();
        return { key: d, label: String(Number(d.slice(8))), long: dayLabel(d), values: [r.court, r.counter], count: r.count, current: d === today(), weekend: dow === 0 || dow === 6 };
      }),
      month: revenueFor({ bookings, orders, from: `${month}-01`, to: `${month}-31`, venueId: v.id }),
    };
  }, [v, bookings, orders, month]);

  if (!v) {
    return <div className="card card-pad"><EmptyState icon={Store} title="Không tìm thấy sân" action={<Link to="/owner/venues" className="btn btn-primary">Về danh sách sân</Link>}>Sân này không thuộc tài khoản của bạn hoặc đã bị xóa.</EmptyState></div>;
  }
  const [label, tone] = v.active === false ? ['Ngừng kinh doanh', ''] : VENUE_STATUS[v.status] || [v.status, ''];
  const venueProducts = products.filter((p) => p.venueId === v.id);
  const venueOrders = orders.filter((o) => o.venueId === v.id).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const dayBookings = bookings.filter((b) => b.venueId === v.id && b.bookingDate === day && b.status !== 'CANCELLED');
  const m = rev30.month;
  const upcomingBlocks = blocks.filter((k) => k.venueId === v.id && k.date >= today()).slice(0, 6);
  const facts = [v.courtType, v.surface, ...(v.amenities || [])].filter(Boolean);

  return (
    <div className="stack" style={{ '--stack-gap': '18px' }}>
      <Link to="/owner/venues" className="btn btn-sm btn-ghost" style={{ width: 'fit-content' }}><ArrowLeft size={15} /> Tất cả sân</Link>

      <section className="card venue-head">
        <img src={venueImage(v, 500)} onError={venueImageFallback(v, 500)} alt="" />
        <div className="stack" style={{ '--stack-gap': '6px', minWidth: 0 }}>
          <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
            <span className={`badge ${tone}`}>{label}</span><span className="badge">{v.sportName}</span>
            {live.state === 'busy' && <span className="badge badge-warn">Đang có khách đến {live.until}</span>}
            {live.state === 'free' && <span className="badge badge-ok">Đang trống</span>}
          </div>
          <h1 className="h2">{v.name}</h1>
          <p className="muted" style={{ fontSize: 14 }}>{v.address}</p>
          <p style={{ fontSize: 14 }}><b>{formatVnd(v.pricePerHour)}</b>/giờ · {(v.slots || []).length} khung giờ · {venueProducts.length} mặt hàng tại quầy</p>
          {facts.length > 0 && <div className="row" style={{ '--row-gap': '6px', flexWrap: 'wrap' }}>{facts.map((f) => <span key={f} className="badge">{f}</span>)}</div>}
          {!v.cancellationPolicy && v.active !== false && <small className="muted">Chưa có chính sách hủy lịch — bấm “Sửa thông tin” để khách yên tâm đặt.</small>}
          {v.rejectionReason && <Alert tone="danger">Admin ghi chú: {v.rejectionReason}</Alert>}
        </div>
        <div className="venue-head-actions">
          <Button size="sm" variant="soft" icon={Pencil} onClick={() => venueActions.edit(v)}>{v.active === false ? 'Sửa & mở lại' : 'Sửa thông tin'}</Button>
          {v.status === 'APPROVED' && v.active !== false && <a href={`/venues/${v.id}`} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-ghost"><Eye size={14} /> Khách nhìn thấy</a>}
          {v.active !== false && <Button size="sm" variant="ghost" icon={Archive} onClick={() => venueActions.archive(v)}>Ngừng kinh doanh</Button>}
        </div>
      </section>

      <div className="stat-grid">
        <div className="stat-tile"><small>Lịch hôm nay</small><strong>{live.todays.length}/{(v.slots || []).length * Math.max(1, v.courts?.length || 1)} ca</strong></div>
        <div className="stat-tile"><small>Lấp đầy hôm nay</small><strong>{live.occupancy}%</strong></div>
        <div className="stat-tile tone-ok"><small>Doanh thu tháng này</small><strong>{formatVnd(m.total)}</strong></div>
        <div className={`stat-tile${m.unpaid ? ' tone-danger' : ''}`}><small>Chưa thu (tháng)</small><strong>{formatVnd(m.unpaid)}</strong></div>
      </div>

      <div className="segmented" role="tablist" style={{ width: 'fit-content', maxWidth: '100%', overflowX: 'auto' }}>
        {TABS.map(([id, l, Icon]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} style={{ whiteSpace: 'nowrap' }}><Icon size={14} /> {l}</button>)}
      </div>

      {tab === 'today' && (
        <section className="card card-pad stack" style={{ '--stack-gap': '14px' }}>
          <div className="row-between" style={{ flexWrap: 'wrap' }}>
            <h2 className="h3">Lịch {dayLabel(day)}</h2>
            <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
              <div className="segmented">
                {[[today(), 'Hôm nay'], [plusDays(1), 'Ngày mai'], [plusDays(2), dayLabel(plusDays(2))]].map(([d, l]) => <button key={d} type="button" aria-pressed={day === d} onClick={() => setDay(d)}>{l}</button>)}
              </div>
              <input type="date" className="control" style={{ width: 160 }} value={day} onChange={(e) => e.target.value && setDay(e.target.value)} aria-label="Chọn ngày" />
            </div>
          </div>
          <SlotGrid venue={v} bookings={dayBookings} onOpen={actions.open} day={day} blocks={blocks} onBlock={venueActions.block} onUnblock={venueActions.unblock} onWalkIn={venueActions.walkIn} />
          {upcomingBlocks.length > 0 && (
            <div className="stack" style={{ '--stack-gap': '6px' }}>
              <strong style={{ fontSize: 13.5 }}>Lịch tạm khóa sắp tới</strong>
              {upcomingBlocks.map((k) => (
                <div key={k.id} className="row-between" style={{ fontSize: 13.5, flexWrap: 'wrap', gap: 6 }}>
                  <button type="button" className="link-btn" onClick={() => setDay(k.date)}><Lock size={12} style={{ verticalAlign: -1 }} /> {dayLabel(k.date)} · {k.timeSlot === 'ALL' ? 'Cả ngày' : k.timeSlot} — {k.reason}</button>
                  <button type="button" className="btn btn-sm btn-ghost" onClick={() => venueActions.unblock(k)}><Unlock size={13} /> Mở lại</button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === 'pricing' && (
        <div className="stack" style={{ '--stack-gap': '14px' }}>
          <section className="card card-pad row-between" style={{ flexWrap: 'wrap' }}>
            <div>
              <h2 className="h3">Giá gốc {formatVnd(v.pricePerHour)}/giờ</h2>
              <p className="muted" style={{ fontSize: 13.5 }}>Khung giờ nhận khách: {(v.slots || []).join(' · ') || 'chưa khai báo'}</p>
            </div>
            <Button size="sm" variant="soft" icon={Pencil} onClick={() => venueActions.edit(v)}>Đổi giá gốc / khung giờ</Button>
          </section>
          {v.active === false ? <Alert tone="info">Sân đã ngừng kinh doanh.</Alert> : <PriceRulesManager key={v.id} venues={[v]} />}
        </div>
      )}

      {tab === 'counter' && (
        <div className="stack" style={{ '--stack-gap': '14px' }}>
          <section className="card card-pad stack" style={{ '--stack-gap': '12px' }}>
            <div className="row-between" style={{ flexWrap: 'wrap' }}>
              <div><h2 className="h3">Quầy hàng của sân</h2><p className="muted" style={{ fontSize: 13.5 }}>Khách gọi kèm khi đặt sân hoặc mua riêng, nhận tại quầy của sân này.</p></div>
              <Button icon={Plus} disabled={v.active === false} onClick={() => venueActions.addProduct(v.id)}>Thêm mặt hàng</Button>
            </div>
            {venueProducts.length === 0 ? <EmptyState icon={Store} title="Quầy chưa có mặt hàng">Thêm nước uống, đồ ăn nhẹ, thuê vợt, bóng...</EmptyState>
              : <ProductTable products={venueProducts} orders={venueOrders} venueActions={venueActions} />}
          </section>
          <section className="card card-pad stack" style={{ '--stack-gap': '8px' }}>
            <div className="row-between"><h2 className="h3">Đơn quầy gần đây</h2><Link to="/owner/orders" className="btn btn-sm btn-ghost">Xử lý đơn</Link></div>
            {venueOrders.length === 0 ? <p className="muted" style={{ fontSize: 14 }}>Chưa có đơn nào.</p> : venueOrders.slice(0, 6).map((o) => {
              const [ol, ot] = ORDER_STATUS[o.status] || [o.status, ''];
              return (
                <div key={o.id} className="row-between" style={{ padding: '8px 0', borderTop: '1px solid var(--line)' }}>
                  <span>{o.productName} × {o.quantity}<br /><small className="muted">{o.orderCode} · {o.createdAt ? timeAgo(o.createdAt) : ''}{o.bookingId ? ' · kèm lịch đặt' : ''}</small></span>
                  <span className="row" style={{ '--row-gap': '8px' }}><span className={`badge ${ot}`}>{ol}</span><strong>{formatVnd(o.totalAmount)}</strong></span>
                </div>
              );
            })}
          </section>
        </div>
      )}

      {tab === 'revenue' && (
        <section className="card card-pad stack" style={{ '--stack-gap': '14px' }}>
          <div className="row-between" style={{ flexWrap: 'wrap' }}>
            <div><h2 className="h3">Doanh thu 30 ngày</h2><p className="muted" style={{ fontSize: 13.5 }}>Tiền đã thu (sân + quầy) theo ngày chơi. Rê chuột lên cột để xem số tiền.</p></div>
            <strong style={{ fontSize: 20 }}>{formatVnd(rev30.days.reduce((s, d) => s + d.values[0] + d.values[1], 0))}</strong>
          </div>
          <ColumnChart rows={rev30.days} series={[{ label: 'Tiền sân', color: 'var(--chart-1)' }, { label: 'Tiền quầy', color: 'var(--chart-2)' }]} averageLabel="TB/ngày" note="Doanh thu 30 ngày" />
          <div className="stat-grid">
            <div className="stat-tile"><small>Tiền sân (tháng)</small><strong>{formatVnd(m.court)}</strong></div>
            <div className="stat-tile"><small>Tiền quầy (tháng)</small><strong>{formatVnd(m.counter)}</strong></div>
            <div className="stat-tile"><small>Giờ đã bán (tháng)</small><strong>{m.hours.toLocaleString('vi-VN')} giờ</strong></div>
            <div className="stat-tile"><small>Voucher đã giảm (tháng)</small><strong>{formatVnd(m.discount)}</strong></div>
          </div>
          <Link to="/owner/revenue" className="btn btn-sm btn-ghost" style={{ width: 'fit-content' }}>So sánh với các sân khác →</Link>
        </section>
      )}
    </div>
  );
}
