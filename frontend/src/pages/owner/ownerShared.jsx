import { CheckCircle2, PackagePlus, Pencil, Phone, Repeat, ScanLine, ShieldAlert, Ticket, Trash2, Wallet, XCircle } from 'lucide-react';
import { Alert, Button, formatVnd, timeAgo } from '../../components/ui';
import BookingHistory from '../../components/BookingHistory';

export const asList = (v) => (Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : []);
export const ymd = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
export const today = () => ymd(new Date());
export const plusDays = (n, from = Date.now()) => ymd(new Date(from).getTime() + 86400000 * n);
export const dayLabel = (s) => new Date(`${s}T00:00:00`).toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' });
export const slotStart = (b) => String(b.startTime || b.timeSlot || '').slice(0, 5);

export const BOOKING_STATUS = { PENDING: ['Chờ xác nhận', 'badge-warn'], CONFIRMED: ['Đã xác nhận', 'badge-info'], COMPLETED: ['Hoàn tất', 'badge-ok'], CANCELLED: ['Đã hủy', 'badge-danger'] };
export const PAYMENT = { SUCCESS: ['Đã thu tiền', 'badge-ok'], PENDING: ['Chưa thu', 'badge-warn'], FAILED: ['Thanh toán lỗi', 'badge-danger'], CANCELLED: ['Đã hủy thanh toán', ''], REFUNDED: ['Đã hoàn tiền', ''] };
/** Where the money of a booking stands (BookingResponse.paymentStage). */
export const PAY_STAGE = {
  AWAITING_TRANSFER: ['Chờ chuyển cọc', 'badge-warn'],
  TRANSFER_CLAIMED: ['Khách báo đã chuyển', 'badge-warn'],
  DEPOSIT_PAID: ['Đã cọc', 'badge-ok'],
  PAID: ['Đã thanh toán', 'badge-ok'],
  REFUND_DUE: ['Chờ hoàn tiền', 'badge-warn'],
  REFUNDED: ['Đã hoàn tiền', 'badge-info'],
};
export const VENUE_STATUS ={ PENDING: ['Chờ admin duyệt lại', 'badge-warn'], APPROVED: ['Đang nhận khách', 'badge-ok'], REJECTED: ['Bị tạm ẩn — cần chỉnh sửa', 'badge-danger'] };
export const ORDER_STATUS = { PENDING: ['Chờ xử lý', 'badge-warn'], READY_FOR_PICKUP: ['Sẵn sàng tại quầy', 'badge-info'], SHIPPING: ['Đang giao', 'badge-info'], COMPLETED: ['Khách đã nhận', 'badge-ok'], CANCELLED: ['Đã hủy', 'badge-danger'] };
export const VERIFY = { NOT_SUBMITTED: ['Chưa nộp hồ sơ', 'badge-warn'], PENDING: ['Đang chờ xác minh', 'badge-warn'], VERIFIED: ['Đã xác minh', 'badge-ok'], REJECTED: ['Cần bổ sung', 'badge-danger'] };
export const REJECT_REASONS = ['Sân bảo trì đột xuất', 'Khung giờ đã có khách giữ chỗ', 'Thời tiết không đảm bảo', 'Không liên lạc được với khách'];
export const PRODUCT_CATS = ['Nước uống', 'Đồ ăn', 'Thuê dụng cụ', 'Dụng cụ thể thao', 'Trang phục', 'Phụ kiện', 'Dịch vụ'];

export const freshVenue = () => ({ name: '', address: '', provinceName: '', sportName: 'Bóng đá', pricePerHour: 200000, description: '', imageUrl: '', slots: '06:00 - 07:30\n07:30 - 09:00\n17:00 - 18:30\n18:30 - 20:00\n20:00 - 21:30', lat: '', lng: '', amenities: [], courtType: '', surface: '', cancellationPolicy: '', courtNames: '', contactPhone: '', depositPercent: 0 });
export const AMENITIES = ['Bãi giữ xe', 'Đèn LED', 'Phòng thay đồ', 'Nhà tắm', 'Wifi', 'Căng tin', 'Cho thuê dụng cụ', 'Mái che', 'Điều hòa', 'Ghế khán giả', 'Trọng tài', 'Camera an ninh'];
export const COURT_TYPES = ['Sân 5 người', 'Sân 7 người', 'Sân 11 người', 'Sân đơn', 'Sân đôi', 'Sân trong nhà', 'Sân ngoài trời'];
export const SURFACES = ['Cỏ nhân tạo', 'Cỏ tự nhiên', 'Sàn gỗ', 'Thảm PU', 'Sàn bê tông sơn', 'Sàn acrylic', 'Cát'];
export const CANCEL_POLICIES = [
  // The app lets customers cancel themselves up to 3 hours before start with a full refund;
  // these presets must not promise anything stricter or looser than that.
  'Khách tự hủy trên ứng dụng trước giờ chơi 3 tiếng, tiền đã trả được hoàn đầy đủ. Sát giờ vui lòng gọi chủ sân.',
  'Muốn đổi giờ vui lòng gọi chủ sân trước giờ chơi; sân hỗ trợ đổi sang khung còn trống trong tuần.',
  'Lịch cố định hằng tuần muốn ngừng vui lòng báo chủ sân trước 3 ngày; từng buổi lẻ tự hủy trên ứng dụng trước giờ chơi 3 tiếng.',
];
export const RENTAL_STATUS = { PENDING: ['Chờ chủ sân duyệt', 'badge-warn'], APPROVED: ['Đã duyệt · đã giữ sân', 'badge-ok'], REJECTED: ['Bị từ chối', 'badge-danger'], CANCELLED: ['BTC đã hủy', ''] };
export const COMPLAINT_STATUS = { OPEN: ['Mới gửi', 'badge-warn'], IN_PROGRESS: ['Đang xử lý', 'badge-info'], RESOLVED: ['Đã giải quyết', 'badge-ok'], REJECTED: ['Không chấp nhận', 'badge-danger'] };
export const COMPLAINT_TARGET = { BOOKING: 'Lịch đặt', VENUE: 'Sân', TOURNAMENT: 'Giải đấu', REVIEW: 'Đánh giá', ORDER: 'Đơn hàng', OTHER: 'Khác' };
export const freshProduct = (venueId = '') => ({ name: '', category: 'Nước uống', brand: 'Quầy sân', price: 15000, stockQuantity: 20, description: '', imageUrl: '', venueId: String(venueId), fulfillmentType: 'ON_SITE' });
export const isUpcoming = (b) => b.bookingDate >= today() && ['PENDING', 'CONFIRMED'].includes(b.status);
export const isLive = (b) => b.status !== 'CANCELLED';
/** Booked by a customer in the last `hours` hours and still going ahead: bookings confirm themselves, so these are what the owner looks over. */
export const isFresh = (b, hours = 24) => Boolean(b.createdAt) && Date.now() - new Date(b.createdAt).getTime() < hours * 3600e3 && isUpcoming(b);
/** "08:52" from the checkedInAt timestamp of a booking. */
export const checkInTime = (b) => (b?.checkedInAt ? String(b.checkedInAt).slice(11, 16) : null);
/** Check-in opens this many minutes before the game (same rule as the server). */
export const CHECKIN_EARLY_MINUTES = 60;

const toMin = (hhmm) => { const [h, m] = String(hhmm || '').split(':').map(Number); return Number.isFinite(h) ? h * 60 + (m || 0) : null; };
/** "17:00 - 18:30" → [1020, 1110]; also handles startTime/endTime on bookings. */
export function slotRange(slotOrBooking) {
  if (slotOrBooking && typeof slotOrBooking === 'object') {
    const s = toMin(String(slotOrBooking.startTime || '').slice(0, 5));
    const e = toMin(String(slotOrBooking.endTime || '').slice(0, 5));
    if (s != null && e != null) return [s, e];
    return slotRange(slotOrBooking.timeSlot);
  }
  const [a, b] = String(slotOrBooking || '').split('-').map((x) => x.trim());
  return [toMin(a), toMin(b)];
}
const hhmm = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/**
 * What a court is doing right now: playing (who, until when), free (and when the next game starts),
 * or closed for today. Also today's occupancy.
 */
export function liveStatus(venue, bookings, now = new Date()) {
  const day = ymd(now);
  const mins = now.getHours() * 60 + now.getMinutes();
  const slots = Array.isArray(venue.slots) ? venue.slots : [];
  const todays = bookings.filter((b) => b.venueId === venue.id && b.bookingDate === day && isLive(b))
    .sort((a, b) => slotRange(a)[0] - slotRange(b)[0]);
  const current = todays.find((b) => { const [s, e] = slotRange(b); return s <= mins && mins < e; });
  const next = todays.find((b) => slotRange(b)[0] > mins);
  const courts = Math.max(1, venue.courts?.length || 1);
  const freeLater = slots.filter((s) => { const [st] = slotRange(s); return st > mins && todays.filter((b) => b.timeSlot === s).length < courts; });
  const occupancy = slots.length ? Math.min(100, Math.round((todays.length / (slots.length * courts)) * 100)) : 0;
  let state = 'free';
  if (venue.active === false) state = 'archived';
  else if (venue.status !== 'APPROVED') state = 'hidden';
  else if (current) state = 'busy';
  else if (!slots.some((s) => slotRange(s)[1] > mins)) state = 'closed';
  return {
    state, current, next, todays, freeLater, occupancy,
    until: current ? hhmm(slotRange(current)[1]) : null,
    minutesLeft: current ? slotRange(current)[1] - mins : null,
  };
}

/** Paid court + counter revenue for bookings and standalone counter orders within [from, to]. */
export function revenueFor({ bookings, orders, from, to, venueId }) {
  const inRange = (d) => d >= from && d <= to;
  const bs = bookings.filter((b) => isLive(b) && inRange(String(b.bookingDate)) && (!venueId || b.venueId === venueId));
  const paid = bs.filter((b) => b.paymentStatus === 'SUCCESS');
  const court = paid.reduce((s, b) => s + Number(b.courtPrice ?? b.totalPrice ?? 0), 0);
  const counterInBooking = paid.reduce((s, b) => s + Number(b.shopTotal || 0), 0);
  const standalone = orders.filter((o) => !o.bookingId && o.status !== 'CANCELLED' && o.paymentStatus === 'SUCCESS'
    && inRange(String(o.createdAt || '').slice(0, 10)) && (!venueId || o.venueId === venueId));
  const counter = counterInBooking + standalone.reduce((s, o) => s + Number(o.totalAmount || 0), 0);
  const unpaid = bs.filter((b) => b.paymentStatus !== 'SUCCESS' && b.status !== 'PENDING').reduce((s, b) => s + Number(b.totalPrice || 0), 0);
  const discount = bs.reduce((s, b) => s + Number(b.discountAmount || 0), 0);
  const hours = bs.reduce((s, b) => { const [a, e] = slotRange(b); return s + (a != null && e != null ? (e - a) / 60 : 0); }, 0);
  return { court, counter, total: court + counter, unpaid, discount, count: bs.length, paidCount: paid.length, hours };
}

export function BookingActions({ b, busy, actions, after, onConfirm, onReject, onPaid, onComplete }) {
  const future = `${b.bookingDate}T${slotStart(b) || '00:00'}` > new Date().toISOString().slice(0, 16);
  const then = (p) => Promise.resolve(p).then((ok) => { if (ok !== false && after) after(); });
  const stage = b.paymentStage;
  const row = (children) => <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>{children}</div>;
  if (actions && stage === 'REFUND_DUE') {
    return row(<Button size="sm" variant="soft" icon={Wallet} disabled={busy} onClick={() => then(actions.refunded(b))}>Đã hoàn {formatVnd(b.refundAmount)}</Button>);
  }
  if (actions && b.status === 'PENDING' && (stage === 'AWAITING_TRANSFER' || stage === 'TRANSFER_CLAIMED')) {
    return row(<>
      <Button size="sm" variant="ghost" icon={XCircle} disabled={busy} onClick={() => then(actions.depositNo(b))}>Chưa nhận tiền</Button>
      <Button size="sm" icon={CheckCircle2} disabled={busy} onClick={() => then(actions.depositOk(b))}>Đã nhận cọc {formatVnd(b.depositAmount)}</Button>
    </>);
  }
  return (
    <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
      {b.status === 'PENDING' && <>
        <Button size="sm" variant="ghost" icon={XCircle} disabled={busy} onClick={onReject}>Từ chối</Button>
        <Button size="sm" icon={CheckCircle2} disabled={busy} onClick={onConfirm}>Xác nhận</Button>
      </>}
      {b.status === 'CONFIRMED' && <>
        {future && <Button size="sm" variant="ghost" icon={XCircle} disabled={busy} onClick={onReject}>Hủy lịch</Button>}
        {b.paymentStatus !== 'SUCCESS'
          ? <Button size="sm" variant="soft" icon={Wallet} disabled={busy} onClick={onPaid}>{Number(b.paidAmount) > 0 ? `Đã thu nốt ${formatVnd(b.remainingAmount)}` : 'Đã thu tiền'}</Button>
          : <Button size="sm" icon={CheckCircle2} disabled={busy} onClick={onComplete}>Hoàn tất</Button>}
      </>}
    </div>
  );
}

export function BookingRow({ b, busy, actions, showVenue = true }) {
  const [label, tone] = BOOKING_STATUS[b.status] || [b.status, ''];
  const [pl, pt] = PAYMENT[b.paymentStatus] || [b.paymentStatus, ''];
  return (
    <div className="reg-row">
      <button type="button" onClick={() => actions.open(b)} style={{ minWidth: 0, textAlign: 'left', background: 'none', border: 0, padding: 0, cursor: 'pointer', color: 'inherit' }}>
        <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
          <strong style={{ fontSize: 15 }}>{b.customerName || 'Khách'}</strong>
          <span className={`badge ${tone}`}>{label}</span>
          {PAY_STAGE[b.paymentStage]
            ? <span className={`badge ${PAY_STAGE[b.paymentStage][1]}`}>{PAY_STAGE[b.paymentStage][0]}</span>
            : b.status !== 'CANCELLED' && <span className={`badge ${pt}`}>{pl}</span>}
          {b.courtName && <span className="badge">{b.courtName}</span>}
          {checkInTime(b) && <span className="badge badge-ok"><ScanLine size={11} /> Đã đến {checkInTime(b)}</span>}
          {b.seriesCode && <span className="badge badge-info"><Repeat size={11} /> Cố định</span>}
          {b.walkIn && <span className="badge">Đặt hộ</span>}
          {b.voucherCode && <span className="badge badge-ok"><Ticket size={11} /> {b.voucherCode}</span>}
        </div>
        <small className="muted" style={{ display: 'block', marginTop: 2 }}>
          {b.bookingCode}{showVenue ? ` · ${b.venueName}` : ''} · <strong style={{ color: 'var(--ink)' }}>{dayLabel(b.bookingDate)} {b.timeSlot}</strong>{b.customerPhone ? ` · ${b.customerPhone}` : ''}
        </small>
        {b.note && b.status !== 'CANCELLED' && <small className="row-note" title={b.note}>📝 {b.note}</small>}
        {b.cancelReason && <small style={{ display: 'block', color: 'var(--danger)' }}>{b.cancelReason}</small>}
      </button>
      <div className="row" style={{ '--row-gap': '10px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
        <div style={{ textAlign: 'right' }}>
          <strong>{formatVnd(b.totalPrice)}</strong>
          {(Number(b.discountAmount) > 0 || Number(b.priceAdjustPercent)) ? (
            <small className="muted" style={{ display: 'block', fontSize: 12 }}>
              {Number(b.priceAdjustPercent) ? `${b.priceAdjustPercent > 0 ? '+' : ''}${b.priceAdjustPercent}% khung giờ` : ''}
              {Number(b.priceAdjustPercent) && Number(b.discountAmount) > 0 ? ' · ' : ''}
              {Number(b.discountAmount) > 0 ? `−${formatVnd(b.discountAmount)} voucher` : ''}
            </small>
          ) : null}
        </div>
        <BookingActions b={b} busy={busy} actions={actions} onConfirm={() => actions.confirm(b)} onReject={() => actions.reject(b)} onPaid={() => actions.markPaid(b)} onComplete={() => actions.complete(b)} />
      </div>
    </div>
  );
}

export function BookingDetail({ b }) {
  const [label, tone] = BOOKING_STATUS[b.status] || [b.status, ''];
  const [pl, pt] = PAYMENT[b.paymentStatus] || [b.paymentStatus, ''];
  const base = Number(b.basePrice || 0);
  const court = Number(b.courtPrice || 0);
  const discount = Number(b.discountAmount || 0);
  const adjust = base ? court + discount - base : 0;
  return (
    <div className="stack" style={{ '--stack-gap': '14px' }}>
      <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
        <span className={`badge ${tone}`}>{label}</span>
        <span className={`badge ${pt}`}>{pl}</span>
        {PAY_STAGE[b.paymentStage] && <span className={`badge ${PAY_STAGE[b.paymentStage][1]}`}>{PAY_STAGE[b.paymentStage][0]}</span>}
        {b.courtName && <span className="badge badge-info">{b.courtName}</span>}
        {checkInTime(b) && <span className="badge badge-ok"><ScanLine size={11} /> Khách đã check-in lúc {checkInTime(b)}</span>}
        {b.seriesCode && <span className="badge badge-info"><Repeat size={11} /> Lịch cố định {b.seriesCode}</span>}
        {b.walkIn && <span className="badge">Chủ sân đặt hộ (khách gọi điện / tại quầy)</span>}
      </div>
      <div className="stat-grid">
        <div className="stat-tile"><small>Khách hàng</small><strong style={{ fontSize: 16 }}>{b.customerName || '—'}</strong>
          {b.customerPhone && <a href={`tel:${b.customerPhone}`} className="muted" style={{ fontSize: 13 }}><Phone size={12} style={{ verticalAlign: -1 }} /> {b.customerPhone}</a>}
        </div>
        <div className="stat-tile"><small>{b.venueName}</small><strong style={{ fontSize: 16 }}>{dayLabel(b.bookingDate)}</strong><span className="muted" style={{ fontSize: 13 }}>{b.timeSlot}</span></div>
      </div>
      <div className="price-lines">
        {base > 0 && <div><span>Giá gốc</span><span>{formatVnd(base)}</span></div>}
        {adjust !== 0 && <div className={adjust < 0 ? 'is-minus' : 'is-plus'}><span>{b.priceRulesNote || 'Điều chỉnh khung giờ'}</span><span>{adjust > 0 ? '+' : '−'}{formatVnd(Math.abs(adjust))}</span></div>}
        {discount > 0 && <div className="is-minus"><span>Voucher {b.voucherCode}</span><span>−{formatVnd(discount)}</span></div>}
        <div><span>Tiền sân</span><span>{formatVnd(court)}</span></div>
        {Number(b.shopTotal) > 0 && <div><span>Đồ tại quầy: {(b.shopOrders || []).map((o) => `${o.productName} ×${o.quantity}`).join(', ')}</span><span>{formatVnd(b.shopTotal)}</span></div>}
        <div className="is-total"><span>Tổng hóa đơn · {b.paymentMethod === 'BANK_TRANSFER' ? 'Chuyển khoản' : 'Tại sân'}</span><span>{formatVnd(b.totalPrice)}</span></div>
        {Number(b.depositAmount) > 0 && <div><span>Tiền cọc yêu cầu</span><span>{formatVnd(b.depositAmount)}</span></div>}
        {Number(b.paidAmount) > 0 && <div className="is-minus"><span>Đã nhận</span><span>{formatVnd(b.paidAmount)}</span></div>}
        {b.status !== 'CANCELLED' && Number(b.remainingAmount) > 0 && Number(b.paidAmount) > 0 && <div><span>Còn thu tại sân</span><span>{formatVnd(b.remainingAmount)}</span></div>}
        {Number(b.refundAmount) > 0 && <div className="is-plus"><span>{b.refundedAt ? 'Đã hoàn cho khách' : 'Cần hoàn cho khách'}</span><span>{formatVnd(b.refundAmount)}</span></div>}
      </div>
      {b.paymentStage === 'TRANSFER_CLAIMED' && <Alert tone="warn">Khách báo đã chuyển khoản lúc {String(b.transferClaimedAt || '').slice(11, 16)}. Kiểm tra tài khoản ngân hàng (nội dung có mã <strong>{b.seriesCode || b.bookingCode}</strong>) rồi bấm “Đã nhận cọc”. Chỉ xác nhận khi tiền đã thực sự vào tài khoản.</Alert>}
      {b.paymentStage === 'AWAITING_TRANSFER' && <Alert tone="info">Đang giữ chỗ chờ khách chuyển cọc{b.holdUntil ? ` đến ${String(b.holdUntil).slice(11, 16)}` : ''}. Quá hạn lịch sẽ tự hủy.</Alert>}
      {b.paymentStage === 'REFUND_DUE' && <Alert tone="warn">Lịch đã hủy sau khi khách trả tiền. Hoàn {formatVnd(b.refundAmount)} cho khách (liên hệ {b.customerPhone || 'khách'}) rồi bấm “Đã hoàn”.</Alert>}
      {b.note && <Alert tone="info">{b.walkIn ? 'Ghi chú' : 'Ghi chú của khách'}: {b.note}</Alert>}
      {b.cancelReason && <Alert tone="danger">{b.cancelReason}</Alert>}
      {b.status === 'PENDING' && !PAY_STAGE[b.paymentStage] && <p className="muted" style={{ fontSize: 12.5 }}><ShieldAlert size={13} style={{ verticalAlign: -2 }} /> Lịch tạo từ trước khi bật tự xác nhận — bấm Xác nhận để giữ chỗ cho khách.</p>}
      {b.status === 'CONFIRMED' && !b.checkedInAt && <p className="muted" style={{ fontSize: 12.5 }}><ShieldAlert size={13} style={{ verticalAlign: -2 }} /> {b.walkIn
        ? 'Lịch do bạn đặt hộ, khách không dùng ứng dụng: nếu cần đổi hoặc hủy, hãy gọi cho khách theo số ở trên.'
        : 'Lịch đã tự xác nhận khi khách đặt. Nếu sân có sự cố, bấm Hủy lịch và ghi lý do — khách nhận thông báo ngay.'}</p>}
      {b.createdAt && <small className="muted">Đặt {timeAgo(b.createdAt)}</small>}
      {b.id && <BookingHistory key={b.id} bookingId={b.id} />}
    </div>
  );
}

/** Items sold at a venue's counter, with edit and delete in each row. `showVenue` adds the venue column (all-venues page). */
export function ProductTable({ products, orders = [], venueActions, showVenue = false, onStock }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead><tr><th>Mặt hàng</th>{showVenue && <th>Sân</th>}<th style={{ textAlign: 'right' }}>Giá bán</th><th style={{ textAlign: 'right' }}>Tồn kho</th><th style={{ textAlign: 'right' }}>Đã bán</th><th style={{ textAlign: 'right' }}>Thao tác</th></tr></thead>
        <tbody>
          {products.map((p) => {
            const sold = orders.filter((o) => o.productId === p.id && o.status !== 'CANCELLED').reduce((s, o) => s + Number(o.quantity || 0), 0);
            return (
              <tr key={p.id}>
                <td><strong>{p.name}</strong><br /><small className="muted">{p.category}{p.brand ? ` · ${p.brand}` : ''}</small></td>
                {showVenue && <td><small>{p.venueName || '—'}</small></td>}
                <td style={{ textAlign: 'right' }}>{formatVnd(p.price)}</td>
                <td style={{ textAlign: 'right' }}>{Number(p.stockQuantity) === 0 ? <span className="badge badge-danger">Hết hàng</span> : Number(p.stockQuantity) <= 5 ? <span className="badge badge-warn">Còn {p.stockQuantity}</span> : p.stockQuantity}</td>
                <td style={{ textAlign: 'right' }}>{sold}</td>
                <td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                  {onStock && <button type="button" className="btn btn-sm btn-ghost" onClick={() => onStock(p)} aria-label={`Nhập, xuất kho ${p.name}`}><PackagePlus size={14} /> Kho</button>}
                  <button type="button" className="btn btn-sm btn-ghost" onClick={() => venueActions.editProduct(p)} aria-label={`Sửa ${p.name}`}><Pencil size={14} /> Sửa</button>
                  <button type="button" className="btn btn-sm btn-ghost" style={{ color: 'var(--danger)' }} onClick={() => venueActions.removeProduct(p)} aria-label={`Xóa ${p.name}`}><Trash2 size={14} /> Xóa</button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Single-series daily revenue bars: one brand hue, 4px rounded tops on a shared baseline, hover tooltip per bar. */
export function RevenueBars({ days }) {
  const max = Math.max(1, ...days.map((d) => d.value));
  return (
    <div className="rev-chart" role="img" aria-label={`Doanh thu ${days.length} ngày`}>
      <div className="rev-bars">
        {days.map((d) => {
          const h = Math.max(d.value ? 3 : 0, (d.value / max) * 100);
          return (
            <div key={d.date} className="rev-col" tabIndex={0} aria-label={`${dayLabel(d.date)}: ${formatVnd(d.value)}`}>
              <span className="rev-tip" style={{ bottom: `calc(${Math.min(h, 80)}% + 6px)` }}><strong>{formatVnd(d.value)}</strong><small>{dayLabel(d.date)}{d.count ? ` · ${d.count} lịch` : ''}</small></span>
              <span className="rev-bar" style={{ height: `${h}%` }} />
            </div>
          );
        })}
      </div>
      <div className="rev-axis">
        {days.map((d, i) => <span key={d.date}>{days.length <= 14 || i % Math.ceil(days.length / 10) === 0 ? new Date(`${d.date}T00:00:00`).getDate() : ''}</span>)}
      </div>
    </div>
  );
}
