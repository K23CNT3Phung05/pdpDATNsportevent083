import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bike, MapPin, PackageCheck, Search, ShoppingBag, Store } from 'lucide-react';
import { Alert, Button, EmptyState, Field, Modal, Skeleton, formatVnd, useToast } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { http } from '../../services/http';

const asList = (v) => (Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : []);
const FALLBACK_IMG = 'https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=700&q=80';
const isOnSite = (p) => p.fulfillmentType === 'ON_SITE';
const pad = (n) => String(n).padStart(2, '0');
const localDay = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const nowHm = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const MODES = [
  ['ON_SITE', Store, 'Dùng tại sân', 'Nước, đồ ăn gọi trước — nhận tại quầy của sân'],
  ['DELIVERY', Bike, 'Giao tận nhà', 'Vợt, bóng, giày và phụ kiện chính hãng'],
];

/** Shop: on-site counter items (sold by each venue's owner) and home-delivery gear (sold by the platform). */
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
  const [form, setForm] = useState({ quantity: 1, phone: '', shippingAddress: '', paymentMethod: 'CASH', serve: '', deliveryNote: '' });
  const [myBookings, setMyBookings] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => {
    http.get('/shop/products', { auth: false }).then((d) => setProducts(asList(d))).catch((e) => { setProducts([]); toast.error('Không tải được sản phẩm', e.message); });
    if (isAuthenticated && !viewOnly) http.get('/shop/my-orders').then((d) => setActiveOrders(asList(d).filter((o) => !['COMPLETED', 'CANCELLED'].includes(o.status)).length)).catch(() => {});
  };
  useEffect(load, [isAuthenticated]); // eslint-disable-line react-hooks/exhaustive-deps

  const inMode = useMemo(() => (products || []).filter((p) => (mode === 'ON_SITE') === isOnSite(p)), [products, mode]);
  const venues = useMemo(() => [...new Set(inMode.map((p) => p.venueName).filter(Boolean))], [inMode]);
  const inVenue = inMode.filter((p) => mode !== 'ON_SITE' || venue === 'ALL' || p.venueName === venue);
  const categories = [...new Set(inVenue.map((p) => p.category).filter(Boolean))];
  const shown = inVenue.filter((p) => {
    const q = query.trim().toLowerCase();
    return (category === 'ALL' || p.category === category)
      && (!q || [p.name, p.brand, p.category, p.venueName].some((s) => String(s || '').toLowerCase().includes(q)));
  });

  const switchMode = (m) => { setMode(m); setVenue('ALL'); setCategory('ALL'); setQuery(''); };
  const openBuy = (p) => {
    if (!isAuthenticated) { navigate('/login', { state: { from: pathname } }); return; }
    setForm({ quantity: 1, phone: user?.phone || '', shippingAddress: '', paymentMethod: 'CASH', serve: '', deliveryNote: '' });
    setError(''); setBuying(p);
    if (isOnSite(p)) {
      // The customer's live bookings at this venue, so the counter can bring the order to the right court.
      http.get('/bookings/my-bookings').then((d) => {
        const day = localDay();
        const list = asList(d)
          .filter((b) => b.venueId === p.venueId && b.status !== 'CANCELLED' && String(b.bookingDate) >= day)
          .filter((b) => String(b.bookingDate) > day || String(b.endTime || '99:99').slice(0, 5) > nowHm())
          .sort((a, b) => `${a.bookingDate} ${a.startTime}`.localeCompare(`${b.bookingDate} ${b.startTime}`))
          .slice(0, 8);
        setMyBookings(list);
        setForm((f) => ({ ...f, serve: list[0] ? String(list[0].id) : 'COUNTER' }));
      }).catch(() => { setMyBookings([]); setForm((f) => ({ ...f, serve: 'COUNTER' })); });
    } else setMyBookings([]);
  };
  const qty = Math.max(1, Math.min(Number(form.quantity) || 1, Number(buying?.stockQuantity) || 1));
  const submit = async () => {
    const onSite = isOnSite(buying);
    if (!onSite && (!/^0\d{9}$/.test(form.phone.trim()) || form.shippingAddress.trim().length < 10)) {
      setError('Nhập số điện thoại 10 số và địa chỉ giao hàng đầy đủ (số nhà, đường, quận/huyện).'); return;
    }
    setBusy(true); setError('');
    try {
      const order = await http.post('/shop/orders', {
        productId: buying.id, quantity: qty, paymentMethod: form.paymentMethod,
        shippingAddress: onSite ? '' : form.shippingAddress.trim(), phone: onSite ? '' : form.phone.trim(),
        ...(onSite ? {
          pickupAtCounter: form.serve === 'COUNTER' || !form.serve,
          serveBookingId: form.serve && form.serve !== 'COUNTER' ? Number(form.serve) : null,
          deliveryNote: form.deliveryNote.trim() || null,
        } : {}),
      });
      toast.success('Đặt hàng thành công', `Mã đơn ${order?.orderCode || order?.id || ''} — theo dõi trong hồ sơ của bạn.`);
      setBuying(null); load();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  return (
    <section className="container page stack" style={{ '--stack-gap': '22px' }}>
      <div className="row-between" style={{ flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div>
          <span className="eyebrow-tag">Cửa hàng SportEvent</span>
          <h1 className="h2" style={{ marginTop: 6 }}>Gọi món tại sân hoặc mua đồ giao tận nhà</h1>
          <p className="muted" style={{ fontSize: 14.5, maxWidth: 640 }}>Đồ ăn, nước uống do quầy của từng sân bán — đặt trước, đến sân là có. Dụng cụ thể thao do SportEvent giao đến địa chỉ của bạn.</p>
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
        {mode === 'ON_SITE' && venues.length > 1 && (
          <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
            <small className="muted" style={{ fontWeight: 700 }}><MapPin size={13} style={{ display: 'inline', verticalAlign: -2 }} /> Quầy của sân:</small>
            {['ALL', ...venues].map((v) => <button key={v} type="button" className="chip" aria-pressed={venue === v} onClick={() => { setVenue(v); setCategory('ALL'); }}>{v === 'ALL' ? 'Tất cả sân' : v}</button>)}
          </div>
        )}
        <div className="row-between" style={{ flexWrap: 'wrap' }}>
          <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
            {['ALL', ...categories].map((c) => <button key={c} type="button" className="chip" aria-pressed={category === c} onClick={() => setCategory(c)}>{c === 'ALL' ? 'Tất cả' : c}</button>)}
          </div>
          <div className="control-wrap" style={{ flex: '0 1 300px' }}>
            <Search size={17} /><input className="control" type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Tìm sản phẩm"
              placeholder={mode === 'ON_SITE' ? 'Tìm nước, đồ ăn...' : 'Tìm vợt, giày, bóng...'} />
          </div>
        </div>
      </div>

      {products === null ? (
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
                  {isOnSite(p) && <small className="muted"><MapPin size={12} style={{ display: 'inline', verticalAlign: -1 }} /> Quầy {p.venueName || 'tại sân'}</small>}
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
        footer={<><Button variant="ghost" onClick={() => setBuying(null)}>Hủy</Button><Button loading={busy} onClick={submit}>Xác nhận · {formatVnd((buying?.price || 0) * qty)}</Button></>}>
        {buying && (
          <div className="stack" style={{ '--stack-gap': '12px' }}>
            <div className="row" style={{ '--row-gap': '12px' }}>
              <img src={buying.imageUrl || FALLBACK_IMG} alt="" style={{ width: 64, height: 64, borderRadius: 12, objectFit: 'cover', flexShrink: 0 }} />
              <div><strong>{buying.name}</strong><div className="muted" style={{ fontSize: 13 }}>{formatVnd(buying.price)} · còn {buying.stockQuantity}</div></div>
            </div>
            <Field label="Số lượng">
              <input className="control" type="number" min={1} max={buying.stockQuantity} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
            </Field>
            {isOnSite(buying) ? (
              <>
                <Alert tone="info"><strong><MapPin size={14} style={{ display: 'inline', verticalAlign: -2 }} /> {buying.venueName || 'Quầy tại sân'}</strong> — đơn được báo cho quầy của sân này. Bạn nhận món và thanh toán tại quầy, không cần địa chỉ.</Alert>
                <Field label="Nhận món ở đâu" hint={myBookings.length ? 'Chọn lịch của bạn để quầy mang món tới đúng sân con, đúng giờ chơi.' : 'Bạn chưa có lịch nào sắp tới ở sân này, món sẽ chờ tại quầy.'}>
                  <select className="control" value={form.serve} onChange={(e) => setForm({ ...form, serve: e.target.value })}>
                    {myBookings.map((b) => (
                      <option key={b.id} value={b.id}>
                        Mang tới {b.courtName || 'sân'} · {b.timeSlot} · {String(b.bookingDate) === localDay() ? 'hôm nay' : String(b.bookingDate).slice(5, 10).split('-').reverse().join('/')}
                      </option>
                    ))}
                    <option value="COUNTER">Tôi tự lấy tại quầy</option>
                  </select>
                </Field>
                <Field label="Ghi chú cho quầy (không bắt buộc)">
                  <input className="control" maxLength={200} value={form.deliveryNote} onChange={(e) => setForm({ ...form, deliveryNote: e.target.value })} placeholder="Ví dụ: mang ra giữa giờ, thêm đá" />
                </Field>
              </>
            ) : (
              <div className="form-grid-2">
                <Field label="Số điện thoại nhận hàng"><input className="control" type="tel" autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="09xxxxxxxx" /></Field>
                <Field label="Địa chỉ giao hàng"><input className="control" autoComplete="street-address" value={form.shippingAddress} onChange={(e) => setForm({ ...form, shippingAddress: e.target.value })} placeholder="Số nhà, đường, quận/huyện, tỉnh" /></Field>
              </div>
            )}
            <Field label="Thanh toán">
              <select className="control" value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}>
                <option value="CASH">{isOnSite(buying) ? 'Tiền mặt tại quầy' : 'Tiền mặt khi nhận hàng (COD)'}</option>
                <option value="BANK_TRANSFER">Chuyển khoản — người bán xác nhận khi nhận tiền</option>
              </select>
            </Field>
            {error && <Alert tone="danger">{error}</Alert>}
          </div>
        )}
      </Modal>
    </section>
  );
}
