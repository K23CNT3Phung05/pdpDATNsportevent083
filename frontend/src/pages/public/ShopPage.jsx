import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bike, MapPin, Minus, PackageCheck, Plus, Search, ShoppingBag, Store } from 'lucide-react';
import { Alert, Button, EmptyState, Field, Modal, Skeleton, formatVnd, useToast } from '../../components/ui';
import TransferDialog from '../../components/TransferDialog';
import { useAuth } from '../../context/AuthContext';
import { http } from '../../services/http';
import { isPhone } from '../../utils/inputGuard';
import { LocationPicker } from '../../components/maps';

const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`; };

const asList = (v) => (Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : []);
const FALLBACK_IMG = 'https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=700&q=80';
const isOnSite = (p) => p.fulfillmentType === 'ON_SITE';
// Category chips: drinks and food first at the counter, then sports in a fixed order, general items last.
const CATEGORY_ORDER = ['Nước uống', 'Đồ ăn', 'Bóng đá', 'Cầu lông', 'Pickleball', 'Tennis', 'Bóng chuyền', 'Bóng rổ', 'Bóng bàn',
  'Bơi lội', 'Bi-a', 'Golf', 'Chạy bộ', 'Trang phục', 'Phụ kiện'];
const categoryRank = (c) => { const i = CATEGORY_ORDER.indexOf(c); return i < 0 ? CATEGORY_ORDER.length : i; };
const pad = (n) => String(n).padStart(2, '0');
const localDay = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const nowHm = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const MODES = [
  ['ON_SITE', Store, 'Mua tại sân', 'Gọi nước, đồ ăn ở sân bạn đã đặt — quầy mang ra đúng sân con'],
  ['DELIVERY', Bike, 'Giao tận nhà', 'Dụng cụ theo từng môn, trả tiền mặt hoặc chuyển khoản'],
];
// The customer's bookings that are still to play (today not yet over, or a later day).
const liveBookings = (list) => {
  const day = localDay();
  return list
    .filter((b) => b.status !== 'CANCELLED' && b.status !== 'COMPLETED' && String(b.bookingDate) >= day)
    .filter((b) => String(b.bookingDate) > day || String(b.endTime || '99:99').slice(0, 5) > nowHm())
    .sort((a, b) => `${a.bookingDate} ${a.startTime}`.localeCompare(`${b.bookingDate} ${b.startTime}`));
};

/** Shop: counter items of the venues the customer booked, and home-delivery gear anyone can buy. */
export default function ShopPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { isAuthenticated, user, viewOnly, roleLabel } = useAuth();
  const [products, setProducts] = useState(null);
  const [activeOrders, setActiveOrders] = useState(0);
  const [mode, setMode] = useState('ON_SITE');
  const [venue, setVenue] = useState('ALL');
  const [category, setCategory] = useState('ALL');
  const [query, setQuery] = useState('');
  const [buying, setBuying] = useState(null);
  const [form, setForm] = useState({ quantity: 1, phone: '', shippingAddress: '', paymentMethod: 'CASH', serve: '', pickup: false, deliveryNote: '' });
  const [myBookings, setMyBookings] = useState(null);
  const [canTransfer, setCanTransfer] = useState(false);
  const [payOrderId, setPayOrderId] = useState(null);
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pin, setPin] = useState(null);
  const [quote, setQuote] = useState(null);
  const [quoteErr, setQuoteErr] = useState('');

  const load = () => {
    http.get('/shop/products', { auth: false }).then((d) => setProducts(asList(d))).catch((e) => { setProducts([]); toast.error('Không tải được sản phẩm', e.message); });
    if (isAuthenticated && !viewOnly) {
      http.get('/shop/my-orders').then((d) => setActiveOrders(asList(d).filter((o) => !['COMPLETED', 'CANCELLED'].includes(o.status)).length)).catch(() => {});
      http.get('/bookings/my-bookings').then((d) => setMyBookings(liveBookings(asList(d)))).catch(() => setMyBookings([]));
    } else setMyBookings([]);
  };
  useEffect(load, [isAuthenticated]); // eslint-disable-line react-hooks/exhaustive-deps

  // Counter items: only from the venues the customer has a booking at. Delivery: one catalogue for everyone.
  const bookedVenueIds = useMemo(() => new Set((myBookings || []).map((b) => b.venueId)), [myBookings]);
  const inMode = useMemo(() => (products || []).filter((p) => (mode === 'ON_SITE'
    ? isOnSite(p) && bookedVenueIds.has(p.venueId) : !isOnSite(p))), [products, mode, bookedVenueIds]);
  const venues = useMemo(() => (mode === 'ON_SITE' ? [...new Set(inMode.map((p) => p.venueName).filter(Boolean))] : []), [inMode, mode]);
  const inVenue = inMode.filter((p) => venue === 'ALL' || p.venueName === venue);
  const categories = [...new Set(inVenue.map((p) => p.category).filter(Boolean))]
    .sort((a, b) => categoryRank(a) - categoryRank(b) || a.localeCompare(b, 'vi'));
  const shown = inVenue.filter((p) => {
    const q = query.trim().toLowerCase();
    return (category === 'ALL' || p.category === category)
      && (!q || [p.name, p.brand, p.category, p.venueName].some((s) => String(s || '').toLowerCase().includes(q)));
  });

  const switchMode = (m) => { setMode(m); setVenue('ALL'); setCategory('ALL'); setQuery(''); };
  const openBuy = (p) => {
    if (!isAuthenticated) { navigate('/login', { state: { from: pathname } }); return; }
    const first = isOnSite(p) ? (myBookings || []).find((b) => b.venueId === p.venueId) : null;
    setForm({ quantity: 1, phone: user?.phone || '', shippingAddress: '', paymentMethod: 'CASH', serve: first ? String(first.id) : '', pickup: false, deliveryNote: '' });
    setError(''); setTouched(false); setPin(null); setQuote(null); setQuoteErr(''); setBuying(p);
    // Offer bank transfer only when the seller has an account to receive it (always the case for delivery items).
    setCanTransfer(false);
    http.get(`/shop/products/${p.id}/payment`, { auth: false }).then((d) => setCanTransfer(Boolean(d?.transfer))).catch(() => setCanTransfer(false));
  };
  const venueBookings = buying && isOnSite(buying) ? (myBookings || []).filter((b) => b.venueId === buying.venueId).slice(0, 8) : [];
  const stock = Math.max(1, Number(buying?.stockQuantity) || 1);
  const qty = Math.max(1, Math.min(Number(form.quantity) || 1, stock));
  const setQty = (v) => setForm((f) => ({ ...f, quantity: v === '' ? '' : String(Math.max(1, Math.min(Number(v) || 1, stock))) }));
  // Field errors, shown under each box once the customer presses "Xác nhận".
  const onSiteBuy = buying ? isOnSite(buying) : false;
  // Home delivery is priced like a carrier: by the road distance from the shop to the pinned spot.
  useEffect(() => {
    if (!buying || onSiteBuy || !pin) { setQuote(null); setQuoteErr(''); return undefined; }
    let alive = true;
    const t = setTimeout(() => {
      http.get(`/shop/products/${buying.id}/shipping-quote?lat=${pin.lat}&lng=${pin.lng}&quantity=${qty}`, { auth: false })
        .then((q) => { if (alive) { setQuote(q); setQuoteErr(''); } })
        .catch((e) => { if (alive) { setQuote(null); setQuoteErr(e.message); } });
    }, 250);
    return () => { alive = false; clearTimeout(t); };
  }, [buying?.id, onSiteBuy, pin?.lat, pin?.lng, qty]); // eslint-disable-line react-hooks/exhaustive-deps
  const shipFee = !onSiteBuy && quote ? Number(quote.fee) || 0 : 0;
  const errs = {
    pin: !onSiteBuy && !pin ? 'Ghim nơi nhận hàng trên bản đồ để tính phí giao.' : '',
    phone: !onSiteBuy && !isPhone(form.phone) ? 'Số điện thoại gồm 10–11 chữ số, bắt đầu bằng 0.' : '',
    address: !onSiteBuy && form.shippingAddress.trim().length < 10 ? 'Ghi rõ số nhà, đường, phường/xã, quận/huyện.' : '',
    serve: onSiteBuy && !/^\d+$/.test(form.serve) ? 'Chọn lịch đặt sân của bạn.' : '',
  };
  // CN: Dat hang: gui san pham, so luong, cach nhan len /api/shop/orders
  const submit = async () => {
    const onSite = isOnSite(buying);
    setTouched(true);
    if (Object.values(errs).some(Boolean)) { setError('Kiểm tra lại các ô được đánh dấu đỏ.'); return; }
    if (!onSite && !quote) { setError(quoteErr || 'Đang tính phí giao, đợi một chút rồi bấm lại.'); return; }
    setBusy(true); setError('');
    try {
      const order = await http.post('/shop/orders', {
        productId: buying.id, quantity: qty, paymentMethod: form.paymentMethod,
        shippingAddress: onSite ? '' : form.shippingAddress.trim(), phone: onSite ? '' : form.phone.replace(/[\s.]/g, ''),
        ...(onSite ? {} : { deliveryLat: pin.lat, deliveryLng: pin.lng }),
        ...(onSite ? {
          pickupAtCounter: form.pickup,
          serveBookingId: Number(form.serve),
          deliveryNote: form.deliveryNote.trim() || null,
        } : {}),
      });
      toast.success('Đặt hàng thành công', `Mã đơn ${order?.orderCode || order?.id || ''} — theo dõi trong hồ sơ của bạn.`);
      setBuying(null); load();
      // Bank transfer: show the VietQR code for this order straight away.
      if (form.paymentMethod === 'BANK_TRANSFER' && order?.id) setPayOrderId(order.id);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  return (
    <section className="container page stack" style={{ '--stack-gap': '22px' }}>
      <div className="row-between" style={{ flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div>
          <span className="eyebrow-tag">Shop của các sân</span>
          <h1 className="h2" style={{ marginTop: 6 }}>Mua tại sân hoặc đặt đồ giao tận nhà</h1>
          <p className="muted" style={{ fontSize: 14.5, maxWidth: 640 }}>Đặt sân ở đâu thì gọi được nước, đồ ăn, đồ đúng môn của quầy sân đó; quầy mang ra đúng sân con bạn đặt. Dụng cụ thể thao giao tận nhà thì ai cũng mua được.</p>
        </div>
        {isAuthenticated && !viewOnly && (
          <Link to="/profile" state={{ tab: 'orders' }} className="btn btn-soft"><ShoppingBag size={16} /> Đơn hàng của tôi{activeOrders ? ` (${activeOrders} đang xử lý)` : ''}</Link>
        )}
      </div>

      {viewOnly && <Alert tone="info">Tài khoản {roleLabel.toLowerCase()} chỉ xem cửa hàng. Khách hàng đặt mua bằng tài khoản khách hàng.</Alert>}
      <div className="form-grid-2" role="tablist" aria-label="Cách nhận hàng">
        {MODES.map(([id, Icon, title, sub]) => (
          <button key={id} type="button" role="tab" aria-selected={mode === id} onClick={() => switchMode(id)} className="card card-pad"
            style={{ textAlign: 'left', cursor: 'pointer', display: 'flex', gap: 14, alignItems: 'center', borderColor: mode === id ? 'var(--brand-500)' : undefined, boxShadow: mode === id ? '0 0 0 3px rgba(47,75,116,.15)' : undefined }}>
            <span className="todo-icon" style={{ width: 44, height: 44 }}><Icon size={20} /></span>
            <span><strong style={{ display: 'block', fontSize: 16 }}>{title}</strong><small className="muted">{sub}</small></span>
          </button>
        ))}
      </div>

      <div className="card card-pad stack" style={{ '--stack-gap': '12px' }}>
        {venues.length > 1 && (
          <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
            <small className="muted" style={{ fontWeight: 700 }}><MapPin size={13} style={{ display: 'inline', verticalAlign: -2 }} /> Sân bạn đã đặt:</small>
            {['ALL', ...venues].map((v) => <button key={v} type="button" className="chip" aria-pressed={venue === v} onClick={() => { setVenue(v); setCategory('ALL'); }}>{v === 'ALL' ? 'Tất cả sân' : v}</button>)}
          </div>
        )}
        <div className="row-between" style={{ flexWrap: 'wrap' }}>
          <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
            {['ALL', ...categories].map((c) => <button key={c} type="button" className="chip" aria-pressed={category === c} onClick={() => setCategory(c)}>{c === 'ALL' ? 'Tất cả' : c}</button>)}
          </div>
          <div className="control-wrap" style={{ flex: '0 1 300px' }}>
            <Search size={17} /><input className="control" type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Tìm sản phẩm"
              placeholder={mode === 'ON_SITE' ? 'Tìm nước, đồ ăn, phụ kiện...' : 'Tìm vợt, giày, bóng...'} />
          </div>
        </div>
      </div>

      {mode === 'ON_SITE' && (!isAuthenticated || viewOnly || myBookings?.length === 0) ? (
        <div className="card card-pad">
          <EmptyState icon={Store} title={!isAuthenticated ? 'Đăng nhập để gọi món tại sân' : viewOnly ? 'Chỉ khách hàng gọi món tại sân' : 'Bạn chưa có lịch đặt sân sắp tới'}>
            Món tại quầy chỉ bán cho khách đã đặt sân đó, để quầy mang ra đúng sân con của bạn.
            {!viewOnly && <div style={{ marginTop: 12 }}>{isAuthenticated
              ? <Link className="btn btn-primary btn-sm" to="/venues">Đặt sân</Link>
              : <Link className="btn btn-primary btn-sm" to="/login" state={{ from: pathname }}>Đăng nhập</Link>}</div>}
          </EmptyState>
        </div>
      ) : products === null || (mode === 'ON_SITE' && myBookings === null) ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 16 }}>{[0, 1, 2].map((i) => <Skeleton key={i} height={320} radius={18} />)}</div>
      ) : shown.length === 0 ? (
        <div className="card card-pad"><EmptyState icon={mode === 'ON_SITE' ? Store : PackageCheck} title="Chưa có sản phẩm phù hợp">{query ? 'Thử từ khóa khác.' : mode === 'ON_SITE' ? 'Các quầy sân chưa đăng món trong mục này.' : 'Cửa hàng đang cập nhật thêm sản phẩm.'}</EmptyState></div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 16 }}>
          {shown.map((p) => {
            const out = Number(p.stockQuantity) <= 0;
            return (
              <article key={p.id} className="card card-hover" style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                <div className="media" style={{ aspectRatio: '4 / 3' }}>
                  <img src={p.imageUrl || FALLBACK_IMG} alt={p.name} loading="lazy" onError={(e) => { e.currentTarget.src = FALLBACK_IMG; }} />
                </div>
                <div className="card-pad stack" style={{ '--stack-gap': '8px', flex: 1 }}>
                  <div className="row-between">
                    <span className="badge badge-ok">{p.category || 'Thể thao'}</span>
                    {!isOnSite(p) && p.brand && <small className="muted">{p.brand}</small>}
                  </div>
                  <strong style={{ fontSize: 16 }}>{p.name}</strong>
                  {isOnSite(p) && p.venueName && <small className="muted"><MapPin size={12} style={{ display: 'inline', verticalAlign: -1 }} /> Quầy {p.venueName}</small>}
                  {p.description && <p className="muted" style={{ fontSize: 13.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{p.description}</p>}
                  <div className="row-between" style={{ marginTop: 'auto', paddingTop: 10, borderTop: '1px solid var(--line)' }}>
                    <div>
                      <strong style={{ fontSize: 18, color: 'var(--brand-700)' }}>{formatVnd(p.price)}</strong>
                      <div className="muted" style={{ fontSize: 12 }}>{out ? 'Tạm hết hàng' : Number(p.stockQuantity) <= 5 ? `Chỉ còn ${p.stockQuantity}` : `Còn ${p.stockQuantity}`}</div>
                    </div>
                    {!viewOnly && <Button size="sm" disabled={out} onClick={() => openBuy(p)}>{out ? 'Hết hàng' : isOnSite(p) ? 'Gọi món' : 'Mua'}</Button>}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal open={!!buying} onClose={() => setBuying(null)} title={buying ? (isOnSite(buying) ? 'Gọi món tại quầy sân' : 'Đặt mua giao tận nhà') : ''}
        footer={<><Button variant="ghost" onClick={() => setBuying(null)}>Hủy</Button><Button loading={busy} onClick={submit}>Xác nhận · {formatVnd((buying?.price || 0) * qty + shipFee)}</Button></>}>
        {buying && (
          <div className="stack" style={{ '--stack-gap': '12px' }}>
            <div className="row" style={{ '--row-gap': '12px' }}>
              <img src={buying.imageUrl || FALLBACK_IMG} alt="" style={{ width: 64, height: 64, borderRadius: 12, objectFit: 'cover', flexShrink: 0 }} />
              <div><strong>{buying.name}</strong><div className="muted" style={{ fontSize: 13 }}>{formatVnd(buying.price)} · còn {buying.stockQuantity}</div></div>
            </div>
            <Field label="Số lượng" hint={`Tối đa ${stock}`}>
              <div className="qty-stepper">
                <button type="button" aria-label="Bớt một" disabled={qty <= 1} onClick={() => setQty(qty - 1)}><Minus size={16} /></button>
                <input className="control" inputMode="numeric" maxLength={4} aria-label="Số lượng" value={form.quantity}
                  onChange={(e) => setQty(e.target.value.replace(/\D/g, ''))} onBlur={() => setQty(qty)} />
                <button type="button" aria-label="Thêm một" disabled={qty >= stock} onClick={() => setQty(qty + 1)}><Plus size={16} /></button>
              </div>
            </Field>
            {isOnSite(buying) ? (
              <>
                <Alert tone="info"><strong><MapPin size={14} style={{ display: 'inline', verticalAlign: -2 }} /> {buying.venueName || 'Quầy tại sân'}</strong> — đơn được báo cho quầy của sân này, gắn với lịch đặt sân của bạn.</Alert>
                <Field label="Lịch đặt sân của bạn" error={touched ? errs.serve : ''}>
                  <div className="choice-list" role="radiogroup" aria-label="Lịch đặt sân của bạn">
                    {venueBookings.map((b) => (
                      <button key={b.id} type="button" role="radio" aria-checked={form.serve === String(b.id)} onClick={() => setForm({ ...form, serve: String(b.id) })}>
                        <strong>{b.courtName || 'Sân'} · {b.timeSlot}</strong>
                        <small>{String(b.bookingDate) === localDay() ? 'Hôm nay' : String(b.bookingDate).slice(5, 10).split('-').reverse().join('/')} · mã {b.bookingCode || b.id}</small>
                      </button>
                    ))}
                  </div>
                </Field>
                <Field label="Nhận món">
                  <div className="segmented" role="group" style={{ display: 'flex' }}>
                    <button type="button" style={{ flex: 1 }} aria-pressed={!form.pickup} onClick={() => setForm({ ...form, pickup: false })}>Mang ra sân con</button>
                    <button type="button" style={{ flex: 1 }} aria-pressed={form.pickup} onClick={() => setForm({ ...form, pickup: true })}>Tự lấy tại quầy</button>
                  </div>
                </Field>
                <Field label="Ghi chú cho quầy (không bắt buộc)">
                  <input className="control" maxLength={150} value={form.deliveryNote} onChange={(e) => setForm({ ...form, deliveryNote: e.target.value })} placeholder="Ví dụ: mang ra giữa giờ, thêm đá" />
                </Field>
              </>
            ) : (
              <div className="form-grid-2">
                <Field label="Số điện thoại nhận hàng" error={touched ? errs.phone : ''}>
                  <input className="control" type="tel" autoComplete="tel" maxLength={13} value={form.phone} aria-invalid={Boolean(touched && errs.phone) || undefined}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="09xxxxxxxx" />
                </Field>
                <Field label="Địa chỉ giao hàng" error={touched ? errs.address : ''}>
                  <input className="control" autoComplete="street-address" maxLength={255} value={form.shippingAddress} aria-invalid={Boolean(touched && errs.address) || undefined}
                    onChange={(e) => setForm({ ...form, shippingAddress: e.target.value })} placeholder="Số nhà, đường, quận/huyện, tỉnh" />
                </Field>
                <div style={{ gridColumn: '1 / -1' }}>
                  <Field label="Ghim nơi nhận hàng" hint="Shop của sân tự gửi hàng. Phí giao tính theo khoảng cách từ sân tới chỗ bạn ghim, như các hãng vận chuyển." error={touched ? errs.pin : ''}>
                    <LocationPicker value={pin || {}} onChange={setPin} address={form.shippingAddress} height={220}
                      gpsLabel="Vị trí hiện tại của tôi" pinHint="Bấm lên bản đồ để ghim nơi nhận hàng" pinnedLabel="Đã ghim nơi nhận — kéo ghim nếu cần chỉnh"
                      onAddress={(label) => setForm((f) => (f.shippingAddress.trim() ? f : { ...f, shippingAddress: label.slice(0, 255) }))} />
                  </Field>
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  {quoteErr ? <Alert tone="danger">{quoteErr}</Alert> : quote ? (
                    <div className="ship-quote">
                      <div className="row-between"><span className="muted">Tiền hàng</span><strong>{formatVnd(buying.price * qty)}</strong></div>
                      <div className="row-between"><span className="muted">Phí giao · {quote.distanceKm} km · {quote.zone}</span><strong>{formatVnd(quote.fee)}</strong></div>
                      <div className="row-between"><span className="muted">Dự kiến nhận</span>
                        <strong>{quote.daysMin === quote.daysMax ? `${addDays(quote.daysMin)} (${quote.daysMin} ngày)` : `${addDays(quote.daysMin)} – ${addDays(quote.daysMax)} (${quote.daysMin}–${quote.daysMax} ngày)`}</strong></div>
                      <div className="row-between ship-quote-total"><span>Tổng thanh toán</span><strong>{formatVnd(buying.price * qty + Number(quote.fee))}</strong></div>
                      <small className="muted">Bạn tự hủy được khi shop chưa gửi hàng. Giao không thành công thì shop hủy đơn và hoàn tiền nếu bạn đã chuyển khoản.</small>
                    </div>
                  ) : <small className="muted">Ghim nơi nhận để xem phí giao và ngày nhận dự kiến.</small>}
                </div>
              </div>
            )}
            <Field label="Thanh toán" hint={form.paymentMethod === 'BANK_TRANSFER'
              ? 'Sau khi xác nhận, mã VietQR hiện ra để bạn quét bằng app ngân hàng.'
              : canTransfer ? '' : 'Người bán hiện chỉ nhận tiền mặt.'}>
              <div className="segmented" role="group" style={{ display: 'flex' }}>
                <button type="button" style={{ flex: 1 }} aria-pressed={form.paymentMethod === 'CASH'} onClick={() => setForm({ ...form, paymentMethod: 'CASH' })}>
                  {isOnSite(buying) ? 'Tiền mặt tại quầy' : 'Tiền mặt khi nhận (COD)'}
                </button>
                {canTransfer && (
                  <button type="button" style={{ flex: 1 }} aria-pressed={form.paymentMethod === 'BANK_TRANSFER'} onClick={() => setForm({ ...form, paymentMethod: 'BANK_TRANSFER' })}>
                    Chuyển khoản VietQR
                  </button>
                )}
              </div>
            </Field>
            {error && <Alert tone="danger">{error}</Alert>}
          </div>
        )}
      </Modal>
      <TransferDialog orderId={payOrderId} open={Boolean(payOrderId)} onClose={() => setPayOrderId(null)} onChanged={load} />
    </section>
  );
}
