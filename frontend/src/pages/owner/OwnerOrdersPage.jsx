import { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { CheckCircle2, MapPin, Package, Search, Truck, Wallet } from 'lucide-react';
import { Alert, Button, EmptyState, Field, Modal, formatVnd, timeAgo } from '../../components/ui';
import { ORDER_STATUS, PAYMENT, today } from './ownerShared';

/** Same list the server accepts: the shop that sells ships it, itself or through a carrier. */
const CARRIERS = ['Shop tự giao', 'Giao Hàng Nhanh (GHN)', 'Giao Hàng Tiết Kiệm (GHTK)', 'Viettel Post', 'J&T Express', 'Ahamove', 'Grab Express'];
const FAIL_REASONS = ['Không liên lạc được khách', 'Khách từ chối nhận', 'Sai địa chỉ', 'Hàng hư hỏng khi vận chuyển'];
const dmy = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');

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
  // Dialog for a delivery order: SHIP (hand to the carrier) or FAIL (cancel with a reason).
  const [dlg, setDlg] = useState(null);
  const [dlgErr, setDlgErr] = useState('');
  const openDlg = (o, mode) => { setDlgErr(''); setDlg({ o, mode, carrier: CARRIERS[0], trackingCode: '', reason: '' }); };
  const submitDlg = async () => {
    const { o, mode } = dlg;
    if (mode === 'SHIP') {
      const code = dlg.trackingCode.trim();
      if (code.length < 4) { setDlgErr(dlg.carrier === 'Shop tự giao' ? 'Nhập SĐT người giao để khách liên hệ.' : 'Nhập mã vận đơn của hãng vận chuyển.'); return; }
      if (await venueActions.orderStep(o, 'SHIPPING', { carrier: dlg.carrier, trackingCode: code })) setDlg(null);
    } else {
      const reason = dlg.reason.trim();
      if (reason.length < 3) { setDlgErr('Chọn hoặc ghi lý do để báo cho khách.'); return; }
      if (await venueActions.orderStep(o, 'CANCELLED', { reason })) setDlg(null);
    }
  };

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
          <span className="eyebrow-tag">Đơn hàng shop</span>
          <h1 className="h2" style={{ marginTop: 6 }}>Đơn khách mua ở shop của sân</h1>
          <p className="muted" style={{ fontSize: 14 }}>Đơn gọi tại quầy (mang ra đúng sân con) và đơn giao tận nhà. Chuẩn bị hàng, giao cho khách rồi ghi nhận đã thu tiền.</p>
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
                      {o.transferClaimedAt && o.paymentStatus !== 'SUCCESS' && o.status !== 'CANCELLED' && <span className="badge badge-info">Khách báo đã chuyển khoản — kiểm tra tài khoản</span>}
                    </div>
                    {o.fulfillmentType === 'DELIVERY' && <>
                      <small className="serve-note">Giao tới: {o.shippingAddress}{o.distanceKm != null ? ` · cách sân ${o.distanceKm} km` : ''}</small>
                      <small className="muted">
                        Phí giao khách trả {formatVnd(o.shippingFee || 0)}
                        {o.expectedTo && !['COMPLETED', 'CANCELLED'].includes(o.status) ? ` · hẹn giao ${dmy(o.expectedFrom)}${o.expectedTo !== o.expectedFrom ? ` – ${dmy(o.expectedTo)}` : ''}` : ''}
                        {o.carrier ? ` · ${o.carrier}${o.trackingCode ? `: ${o.trackingCode}` : ''}` : ''}
                      </small>
                      {o.cancelReason && <small className="serve-note">Lý do hủy: {o.cancelReason}</small>}
                    </>}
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
                      {o.fulfillmentType === 'DELIVERY'
                        ? <Button size="sm" icon={Truck} disabled={busy} onClick={() => openDlg(o, 'SHIP')}>Đã gửi hàng</Button>
                        : <Button size="sm" disabled={busy} onClick={() => venueActions.orderStep(o, 'READY_FOR_PICKUP')}>Báo đã sẵn sàng</Button>}
                      <Button size="sm" variant="ghost" disabled={busy} onClick={() => (o.fulfillmentType === 'DELIVERY' ? openDlg(o, 'FAIL') : venueActions.orderStep(o, 'CANCELLED'))}>Hủy</Button>
                    </>}
                    {['READY_FOR_PICKUP', 'SHIPPING'].includes(o.status) && <Button size="sm" variant="soft" icon={CheckCircle2} disabled={busy} onClick={() => venueActions.orderStep(o, 'COMPLETED')}>Khách đã nhận</Button>}
                    {o.status === 'SHIPPING' && <Button size="sm" variant="ghost" disabled={busy} onClick={() => openDlg(o, 'FAIL')}>Giao không thành công</Button>}
                    {o.status === 'CANCELLED' && !o.bookingId && o.paymentStatus === 'SUCCESS' && (
                      <Button size="sm" variant="soft" disabled={busy} onClick={() => { if (window.confirm(`Xác nhận đã hoàn ${formatVnd(o.totalAmount)} cho khách của đơn ${o.orderCode}?`)) venueActions.orderRefund(o); }}>Đã hoàn tiền</Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Modal open={!!dlg} onClose={() => setDlg(null)}
        title={dlg?.mode === 'SHIP' ? 'Xác nhận đã gửi hàng' : dlg?.o.status === 'SHIPPING' ? 'Giao không thành công' : 'Hủy đơn giao hàng'}
        footer={<><Button variant="ghost" onClick={() => setDlg(null)}>Đóng</Button><Button loading={busy} variant={dlg?.mode === 'SHIP' ? undefined : 'danger'} onClick={submitDlg}>{dlg?.mode === 'SHIP' ? 'Xác nhận đã gửi' : 'Hủy đơn'}</Button></>}>
        {dlg && (
          <div className="stack" style={{ '--stack-gap': '12px' }}>
            <small className="muted">{dlg.o.orderCode} · {dlg.o.productName} × {dlg.o.quantity} · giao tới {dlg.o.shippingAddress}{dlg.o.phone ? ` · ${dlg.o.phone}` : ''}</small>
            {dlg.mode === 'SHIP' ? <>
              {dlg.o.paymentMethod === 'BANK_TRANSFER' && dlg.o.paymentStatus !== 'SUCCESS' && <Alert tone="warn">Khách chọn chuyển khoản nhưng chưa ghi nhận tiền. Kiểm tra tài khoản và bấm “Đã thu” trước khi gửi.</Alert>}
              <Field label="Đơn vị vận chuyển">
                <select className="control" value={dlg.carrier} onChange={(e) => setDlg({ ...dlg, carrier: e.target.value })}>
                  {CARRIERS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
              <Field label={dlg.carrier === 'Shop tự giao' ? 'SĐT người giao' : 'Mã vận đơn'} hint="Khách thấy thông tin này để theo dõi đơn." error={dlgErr}>
                <input className="control" maxLength={60} value={dlg.trackingCode} onChange={(e) => setDlg({ ...dlg, trackingCode: e.target.value })}
                  placeholder={dlg.carrier === 'Shop tự giao' ? '09xxxxxxxx' : 'Ví dụ: GHN123456789'} />
              </Field>
            </> : <>
              <Field label="Lý do" error={dlgErr}>
                <div className="row" style={{ '--row-gap': '6px', flexWrap: 'wrap', marginBottom: 8 }}>
                  {FAIL_REASONS.map((r) => <button key={r} type="button" className="chip" aria-pressed={dlg.reason === r} onClick={() => setDlg({ ...dlg, reason: r })}>{r}</button>)}
                </div>
                <input className="control" maxLength={200} value={dlg.reason} onChange={(e) => setDlg({ ...dlg, reason: e.target.value })} placeholder="Hoặc ghi lý do khác" />
              </Field>
              <small className="muted">Hàng được cộng lại vào kho. {dlg.o.paymentStatus === 'SUCCESS' ? 'Đơn đã thanh toán: sau khi hoàn tiền cho khách, bấm “Đã hoàn tiền”.' : ''}</small>
            </>}
          </div>
        )}
      </Modal>
    </div>
  );
}
