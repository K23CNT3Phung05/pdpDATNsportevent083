import { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { CheckCircle2, MapPin, Package, Search, Wallet } from 'lucide-react';
import { Button, EmptyState, formatVnd, timeAgo } from '../../components/ui';
import { ORDER_STATUS, PAYMENT, today } from './ownerShared';

const FILTERS = [['OPEN', 'Cần xử lý'], ['UNPAID', 'Chưa thu'], ['COMPLETED', 'Khách đã nhận'], ['CANCELLED', 'Đã hủy'], ['ALL', 'Tất cả']];
const PASS = {
  OPEN: (o) => ['PENDING', 'READY_FOR_PICKUP', 'SHIPPING'].includes(o.status),
  UNPAID: (o) => !o.bookingId && o.status !== 'CANCELLED' && o.paymentStatus !== 'SUCCESS',
  COMPLETED: (o) => o.status === 'COMPLETED',
  CANCELLED: (o) => o.status === 'CANCELLED',
  ALL: () => true,
};

/** Counter orders placed at the owner's own courts: prepare, hand over, collect cash. */
export default function OwnerOrdersPage() {
  const { venues, orders, busy, venueActions } = useOutletContext();
  const [filter, setFilter] = useState(() => (orders.some(PASS.OPEN) ? 'OPEN' : 'ALL'));
  const [venue, setVenue] = useState('');
  const [query, setQuery] = useState('');

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter(PASS[filter])
      .filter((o) => !venue || String(o.venueId) === venue)
      .filter((o) => !q || [o.orderCode, o.productName, o.phone, o.venueName, o.courtName, o.customerName].some((v) => String(v || '').toLowerCase().includes(q)))
      // Open orders first, those due on court soonest at the top, so the counter works down the list.
      .sort((a, b) => (a.status === 'PENDING' ? -1 : 0) - (b.status === 'PENDING' ? -1 : 0)
        || (filter === 'OPEN' ? `${a.serveDate || '9999'} ${a.serveSlot || '99'}`.localeCompare(`${b.serveDate || '9999'} ${b.serveSlot || '99'}`) : 0)
        || String(b.createdAt).localeCompare(String(a.createdAt)));
  }, [orders, filter, venue, query]);
  const count = (f) => (['OPEN', 'UNPAID'].includes(f) ? orders.filter(PASS[f]).length : 0);

  return (
    <div className="stack" style={{ '--stack-gap': '16px' }}>
      <div className="row-between" style={{ flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div>
          <span className="eyebrow-tag">Đơn quầy</span>
          <h1 className="h2" style={{ marginTop: 6 }}>Đơn khách mua tại sân</h1>
          <p className="muted" style={{ fontSize: 14 }}>Khách đặt nước, thuê dụng cụ… ở quầy sân của bạn. Chuẩn bị hàng, giao cho khách rồi ghi nhận đã thu tiền.</p>
        </div>
        <Link to="/owner/venues" className="btn btn-soft">Sửa mặt hàng ở từng sân</Link>
      </div>
      <div className="card card-pad stack" style={{ '--stack-gap': '14px' }}>
        <div className="row" style={{ '--row-gap': '10px', flexWrap: 'wrap' }}>
          <div className="control-wrap" style={{ flex: '1 1 260px' }}>
            <Search size={17} /><input className="control" placeholder="Mã đơn, mặt hàng, sân con, tên/SĐT khách..." value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Tìm đơn quầy" />
          </div>
          {venues.length > 1 && (
            <select className="control" style={{ width: 230 }} value={venue} onChange={(e) => setVenue(e.target.value)} aria-label="Lọc theo sân">
              <option value="">Tất cả sân</option>
              {venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          )}
        </div>
        <div className="segmented" style={{ width: 'fit-content', maxWidth: '100%', overflowX: 'auto' }}>
          {FILTERS.map(([v, l]) => <button key={v} type="button" aria-pressed={filter === v} onClick={() => setFilter(v)} style={{ whiteSpace: 'nowrap' }}>{l}{count(v) ? ` (${count(v)})` : ''}</button>)}
        </div>
        {shown.length === 0 ? <EmptyState icon={Package} title="Không có đơn nào">Đơn khách mua tại quầy sân của bạn sẽ hiện ở đây.</EmptyState> : (
          <div className="stack" style={{ '--stack-gap': '0px' }}>
            {shown.map((o) => {
              const [label, tone] = ORDER_STATUS[o.status] || [o.status, ''];
              const [pl, pt] = o.bookingId ? ['Thu cùng tiền sân', ''] : PAYMENT[o.paymentStatus] || [o.paymentStatus, ''];
              return (
                <div key={o.id} className="reg-row">
                  <div style={{ minWidth: 0 }}>
                    <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
                      <strong>{o.productName} × {o.quantity}</strong>
                      <span className={`badge ${tone}`}>{label}</span>
                      <span className={`badge ${pt}`}>{pl}</span>
                    </div>
                    <small className="muted">
                      {o.orderCode || `#${o.id}`} · {o.venueName || 'Quầy sân'}{o.phone ? ` · ${o.phone}` : ''} · {o.paymentMethod === 'BANK_TRANSFER' ? 'Chuyển khoản' : 'Tiền mặt'}{o.createdAt ? ` · ${timeAgo(o.createdAt)}` : ''}
                      {o.bookingId ? ' · kèm lịch đặt sân' : ''}
                    </small>
                    {o.fulfillmentType === 'ON_SITE' && (
                      <div className={`serve-line${o.courtName ? ' is-court' : ''}`}>
                        <MapPin size={14} />
                        {o.courtName ? (
                          <span>Mang tới <b>{o.courtName}</b>{o.serveSlot ? <> · <b>{o.serveSlot}</b></> : null}{o.serveDate && o.serveDate !== today() ? ` · ${String(o.serveDate).slice(5, 10).split('-').reverse().join('/')}` : ''}{o.customerName ? ` · khách ${o.customerName}` : ''}</span>
                        ) : <span>Khách tự lấy tại quầy{o.customerName ? ` · ${o.customerName}` : ''}</span>}
                      </div>
                    )}
                    {o.deliveryNote && <small className="serve-note">Ghi chú: {o.deliveryNote}</small>}
                  </div>
                  <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    <strong style={{ minWidth: 90, textAlign: 'right' }}>{formatVnd(o.totalAmount)}</strong>
                    {PASS.UNPAID(o) && <Button size="sm" variant="soft" icon={Wallet} disabled={busy} onClick={() => venueActions.orderPaid(o)}>Đã thu</Button>}
                    {o.status === 'PENDING' && <>
                      <Button size="sm" disabled={busy} onClick={() => venueActions.orderStep(o, o.fulfillmentType === 'DELIVERY' ? 'SHIPPING' : 'READY_FOR_PICKUP')}>Báo đã sẵn sàng</Button>
                      <Button size="sm" variant="ghost" disabled={busy} onClick={() => venueActions.orderStep(o, 'CANCELLED')}>Hủy</Button>
                    </>}
                    {['READY_FOR_PICKUP', 'SHIPPING'].includes(o.status) && <Button size="sm" variant="soft" icon={CheckCircle2} disabled={busy} onClick={() => venueActions.orderStep(o, 'COMPLETED')}>Khách đã nhận</Button>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
