import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BadgeCheck, Building2, ClipboardList, Coffee, Home, LayoutDashboard, LineChart, Lock, LogOut, Menu, MessageSquareText, Package, ScanLine, Store, Trophy, UserPlus, UserRound, X, XCircle,
} from 'lucide-react';
import { Alert, Button, Field, Modal, PageLoader, useToast } from '../../components/ui';
import NotificationBell from '../../components/NotificationBell';
import { LocationPicker, hasCoords } from '../../components/maps';
import ImagePicker from '../../components/ImagePicker';
import ReasonField from '../../components/ReasonField';
import { productGroup } from '../../utils/imageLibrary';
import { provinceOptions } from '../../utils/provinces';
import { useAuth } from '../../context/AuthContext';
import { http } from '../../services/http';
import {
  AMENITIES, BookingActions, BookingDetail, CANCEL_POLICIES, COURT_TYPES, PRODUCT_CATS, REJECT_REASONS, SURFACES, asList, dayLabel, freshProduct, freshVenue, isFresh, slotRange, today,
} from './ownerShared';
import '../../styles/admin.css';
import ChatWidget from '../../components/ChatWidget';

const NAV = [
  { to: '/owner/dashboard', label: 'Tổng quan', icon: LayoutDashboard },
  { to: '/owner/check-in', label: 'Check-in khách', icon: ScanLine, badge: 'arrivals' },
  { to: '/owner/bookings', label: 'Lịch đặt', icon: ClipboardList, badge: 'pending' },
  { to: '/owner/rentals', label: 'Thuê sân tổ chức giải', icon: Trophy, badge: 'pendingRentals' },
  { to: '/owner/venues', label: 'Sân của tôi', icon: Building2 },
  { to: '/owner/revenue', label: 'Doanh thu', icon: LineChart },
  { to: '/owner/products', label: 'Quầy hàng', icon: Coffee },
  { to: '/owner/orders', label: 'Đơn quầy', icon: Package, badge: 'pendingOrders' },
  { to: '/owner/feedback', label: 'Đánh giá & phản ánh', icon: MessageSquareText, badge: 'feedback' },
  { to: '/owner/profile', label: 'Hồ sơ kinh doanh', icon: BadgeCheck },
];
const TITLES = {
  dashboard: 'Tổng quan', 'check-in': 'Check-in khách', bookings: 'Lịch đặt', rentals: 'Thuê sân tổ chức giải', venues: 'Sân của tôi', revenue: 'Doanh thu',
  products: 'Quầy hàng', orders: 'Đơn quầy', feedback: 'Đánh giá & phản ánh', profile: 'Hồ sơ kinh doanh',
};
const BLOCK_REASONS = ['Bảo trì sân', 'Sửa hệ thống đèn', 'Sân tổ chức sự kiện riêng', 'Nghỉ lễ', 'Thời tiết xấu'];
const optional = (p) => p.catch(() => []);

/** Owner workspace shell: its own sidebar app, one shared data load, and the dialogs every section uses. */
export default function OwnerLayout() {
  const toast = useToast();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState(false);

  const [detail, setDetail] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [venueForm, setVenueForm] = useState(null);
  const [productForm, setProductForm] = useState(null);
  const [blockForm, setBlockForm] = useState(null);
  const [walkInForm, setWalkInForm] = useState(null);
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const [venues, bookings, products, orders, me, sports, blocks, reviews, rentals, complaints] = await Promise.all([
        http.get('/venues/my-venues'), http.get('/bookings/owner-bookings'), http.get('/shop/owner/products'),
        http.get('/shop/owner/orders'), http.get('/user/me'), http.get('/sports', { auth: false }),
        optional(http.get('/owner/blocks')), optional(http.get('/owner/reviews')),
        optional(http.get('/owner/rental-requests')), optional(http.get('/complaints/about-me')),
      ]);
      const profile = me?.data && !me.email ? me.data : me || {};
      setData({
        venues: asList(venues), bookings: asList(bookings), products: asList(products), orders: asList(orders), sports: asList(sports), profile,
        blocks: asList(blocks), reviews: asList(reviews), rentals: asList(rentals), complaints: asList(complaints),
      });
    } catch (e) {
      setLoadError(e.status === 401 || e.status === 403 ? 'Phiên đăng nhập hoặc quyền chủ sân không hợp lệ.' : e.message || 'Không tải được dữ liệu.');
      setData((d) => d || { venues: [], bookings: [], products: [], orders: [], sports: [], profile: {}, blocks: [], reviews: [], rentals: [], complaints: [] });
    }
  }, []);
  // New customer bookings show up on their own: refresh every 30 s while the tab is visible, and at once when the owner comes back to it.
  useEffect(() => {
    load();
    const t = setInterval(() => { if (document.visibilityState === 'visible') load(); }, 30000);
    const onShow = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', onShow);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onShow); };
  }, [load]);

  const run = useCallback(async (fn, okMsg) => {
    setBusy(true);
    try { await fn(); if (okMsg) toast.success(okMsg); await load(); return true; }
    catch (e) { toast.error('Thao tác thất bại', e.message); return false; }
    finally { setBusy(false); }
  }, [load, toast]);

  const actions = useMemo(() => ({
    open: (b) => setDetail(b),
    confirm: (b) => run(() => http.put(`/bookings/${b.id}/status`, { status: 'CONFIRMED', paymentStatus: null }), `Đã xác nhận lịch ${b.bookingCode || ''}`),
    markPaid: (b) => run(() => http.put(`/bookings/${b.id}/status`, { status: 'CONFIRMED', paymentStatus: 'SUCCESS' }), 'Đã ghi nhận thu tiền'),
    complete: (b) => run(() => http.put(`/bookings/${b.id}/status`, { status: 'COMPLETED', paymentStatus: 'SUCCESS' }), b.walkIn ? 'Đã hoàn tất lịch' : 'Đã hoàn tất lịch — khách được cộng điểm'),
    reject: (b) => { setRejectReason(''); setRejecting(b); },
    depositOk: (b) => run(() => http.post(`/bookings/${b.id}/deposit/confirm`), `Đã xác nhận tiền cọc — lịch ${b.bookingCode} đã chốt`),
    depositNo: (b) => {
      const note = window.prompt(`Không thấy tiền cọc của ${b.customerName} (${b.bookingCode})? Lịch giữ chỗ sẽ bị hủy. Ghi chú cho khách (không bắt buộc):`, 'Chưa thấy tiền vào tài khoản');
      if (note === null) return Promise.resolve(false);
      return run(() => http.post(`/bookings/${b.id}/deposit/reject`, { note }), 'Đã hủy lịch giữ chỗ và báo khách');
    },
    refunded: (b) => {
      if (!window.confirm(`Xác nhận đã hoàn ${Number(b.refundAmount || 0).toLocaleString('vi-VN')}đ cho ${b.customerName}?`)) return Promise.resolve(false);
      return run(() => http.post(`/bookings/${b.id}/refunded`), 'Đã ghi nhận hoàn tiền');
    },
  }), [run]);

  const venueActions = useMemo(() => ({
    add: () => { setFormError(''); setVenueForm({ data: freshVenue() }); },
    edit: (v) => {
      setFormError('');
      setVenueForm({ id: v.id, data: { ...freshVenue(), ...v, lat: v.lat ?? '', lng: v.lng ?? '', slots: (v.slots || []).join('\n'), courtNames: (v.courts || []).join('\n'), contactPhone: v.contactPhone || '', depositPercent: v.depositPercent || 0 } });
    },
    archive: (v) => {
      if (!window.confirm(`Ngừng kinh doanh sân “${v.name}”? Khách sẽ không đặt được nữa; lịch sử và doanh thu vẫn được giữ.`)) return;
      run(() => http.delete(`/venues/${v.id}`), 'Đã ngừng kinh doanh sân');
    },
    addProduct: (venueId) => { setFormError(''); setProductForm({ data: freshProduct(venueId) }); },
    editProduct: (p) => { setFormError(''); setProductForm({ id: p.id, data: { ...freshProduct(), ...p, venueId: String(p.venueId || '') } }); },
    removeProduct: (p) => {
      if (!window.confirm(`Xóa “${p.name}” khỏi quầy${p.venueName ? ` ${p.venueName}` : ''}? Khách sẽ không gọi được món này nữa; các đơn đã bán vẫn được giữ trong doanh thu.`)) return;
      run(() => http.delete(`/shop/owner/products/${p.id}`), `Đã xóa “${p.name}” khỏi quầy`);
    },
    orderStep: (o, status, extra = {}) => run(() => http.put(`/shop/owner/orders/${o.id}/status`, { status, ...extra }), 'Đã cập nhật đơn hàng'),
    orderRefund: (o) => run(() => http.put(`/shop/owner/orders/${o.id}/payment`, { paymentStatus: 'REFUNDED' }), 'Đã ghi nhận hoàn tiền cho khách'),
    orderPaid: (o) => run(() => http.put(`/shop/owner/orders/${o.id}/payment`, { paymentStatus: 'SUCCESS' }), 'Đã ghi nhận thanh toán'),
    block: (venue, date, timeSlot = 'ALL', courtNo = '') => { setFormError(''); setBlockForm({ venue, date, timeSlot, courtNo: courtNo ? String(courtNo) : '', reason: '' }); },
    walkIn: (venue, date, timeSlot, courtNo = '') => {
      setFormError('');
      setWalkInForm({ venue, date, timeSlots: [timeSlot], courtNo: courtNo ? String(courtNo) : '', customerName: '', customerPhone: '', note: '', paid: false });
    },
    unblock: (b) => {
      if (!window.confirm(`Mở lại ${b.timeSlot === 'ALL' ? 'cả ngày' : `khung ${b.timeSlot}`}${b.courtName ? ` (${b.courtName})` : ''} ngày ${dayLabel(b.date)} tại ${b.venueName}?`)) return;
      run(() => http.delete(`/owner/blocks/${b.id}`), 'Đã mở lại — khách có thể đặt khung giờ này');
    },
  }), [run]);

  const saveBlock = async (e) => {
    e.preventDefault(); setFormError('');
    setBusy(true);
    try {
      const courtNo = blockForm.courtNo ? Number(blockForm.courtNo) : null;
      await http.post('/owner/blocks', { venueId: blockForm.venue.id, date: blockForm.date, timeSlot: blockForm.timeSlot, reason: blockForm.reason, courtNo });
      const courtLabel = courtNo ? ` (${blockForm.venue.courts?.[courtNo - 1] || `Sân ${courtNo}`})` : '';
      toast.success(blockForm.timeSlot === 'ALL' ? `Đã khóa cả ngày${courtLabel}` : `Đã khóa khung ${blockForm.timeSlot}${courtLabel}`);
      setBlockForm(null); await load();
    } catch (err) { setFormError(err.message); } finally { setBusy(false); }
  };

  const saveWalkIn = async (e) => {
    e.preventDefault(); setFormError('');
    const f = walkInForm;
    // Keep the day's order so the bookings read from morning to night.
    const timeSlots = (f.venue.slots || []).filter((s) => f.timeSlots.includes(s));
    if (!timeSlots.length) { setFormError('Chọn ít nhất một khung giờ.'); return; }
    setBusy(true);
    try {
      const res = await http.post('/owner/walk-in-bookings/batch', {
        venueId: f.venue.id, bookingDate: f.date, timeSlots, courtNo: f.courtNo ? Number(f.courtNo) : null,
        customerName: f.customerName.trim(), customerPhone: f.customerPhone.trim(), note: f.note.trim(), paid: f.paid,
      });
      const list = asList(res);
      const total = list.reduce((s, b) => s + Number(b?.totalPrice || 0), 0);
      toast.success(`Đã giữ ${timeSlots.length > 1 ? `${timeSlots.length} khung` : timeSlots[0]} cho ${f.customerName.trim()}`,
        `${list.map((b) => b.bookingCode).join(', ')} · ${total.toLocaleString('vi-VN')}đ${f.paid ? ' · đã thu' : ' · thu khi khách đến'}`);
      setWalkInForm(null); await load();
    } catch (err) { setFormError(err.message); } finally { setBusy(false); }
  };

  const saveVenue = async (e) => {
    e.preventDefault(); setFormError('');
    const { lat, lng, ...rest } = venueForm.data;
    if (!hasCoords({ lat, lng })) { setFormError('Vui lòng ghim vị trí sân trên bản đồ để khách tìm đường.'); return; }
    const slots = String(rest.slots || '').split(/[\n,]+/).map((s) => s.trim()).filter(Boolean).join(',');
    const courtNames = String(rest.courtNames || '').split(/[\n,]+/).map((s) => s.trim()).filter(Boolean).join(',');
    const body = {
      ...rest, slots, courtNames, amenities: (rest.amenities || []).join(','), pricePerHour: Number(rest.pricePerHour),
      depositPercent: Number(rest.depositPercent || 0), contactPhone: rest.contactPhone || '',
      latitude: lat === '' || lat == null ? null : Number(lat), longitude: lng === '' || lng == null ? null : Number(lng),
    };
    delete body.courts;
    setBusy(true);
    try {
      const saved = venueForm.id ? await http.put(`/venues/${venueForm.id}`, body) : await http.post('/venues', body);
      const status = saved?.status || saved?.data?.status;
      toast.success(status === 'PENDING' ? 'Đã gửi lại — sân chờ admin duyệt trước khi hiển thị' : venueForm.id ? 'Đã cập nhật sân' : 'Đã thêm sân — khách có thể đặt ngay');
      setVenueForm(null); await load();
      const id = saved?.id || saved?.data?.id;
      if (!venueForm.id && id) navigate(`/owner/venues/${id}`);
    } catch (err) { setFormError(err.message); } finally { setBusy(false); }
  };
  const saveProduct = async (e) => {
    e.preventDefault(); setFormError('');
    const d = productForm.data;
    const body = { ...d, venueId: Number(d.venueId), price: Number(d.price), stockQuantity: Number(d.stockQuantity), category: String(d.category || '').trim() || 'Nước uống', fulfillmentType: d.fulfillmentType === 'DELIVERY' ? 'DELIVERY' : 'ON_SITE' };
    setBusy(true);
    try {
      if (productForm.id) await http.put(`/shop/owner/products/${productForm.id}`, body); else await http.post('/shop/owner/products', body);
      toast.success(productForm.id ? 'Đã cập nhật mặt hàng' : 'Đã thêm mặt hàng vào shop của sân');
      setProductForm(null); await load();
    } catch (err) { setFormError(err.message); } finally { setBusy(false); }
  };
  const reject = async () => {
    if (!rejectReason.trim()) { toast.error('Ghi lý do để khách hiểu vì sao lịch bị hủy'); return; }
    const ok = await run(() => http.put(`/bookings/${rejecting.id}/cancel`, { reason: rejectReason.trim() }), 'Đã hủy lịch và báo cho khách');
    if (ok) { setRejecting(null); setDetail(null); }
  };

  const signOut = async () => { await logout(); navigate('/login', { replace: true }); };

  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const badges = data ? {
    arrivals: data.bookings.filter((b) => b.bookingDate === today() && ['PENDING', 'CONFIRMED'].includes(b.status) && !b.checkedInAt
      && slotRange(b)[1] > nowMin).length,
    pending: data.bookings.filter((b) => b.status === 'PENDING' || isFresh(b) || b.paymentStage === 'REFUND_DUE').length,
    money: data.bookings.filter((b) => b.paymentStage === 'TRANSFER_CLAIMED' || b.paymentStage === 'REFUND_DUE').length,
    pendingOrders: data.orders.filter((o) => o.status === 'PENDING').length,
    pendingRentals: data.rentals.filter((r) => r.status === 'PENDING').length,
    feedback: data.reviews.filter((r) => !r.ownerReply && !r.hidden).length + data.complaints.filter((c) => c.status === 'OPEN' || c.status === 'IN_PROGRESS').length,
  } : {};
  const section = pathname.split('/')[2] || 'dashboard';
  const venueId = pathname.split('/')[3];
  const crumb = venueId && data ? data.venues.find((v) => String(v.id) === venueId)?.name : null;
  const activeVenues = data ? data.venues.filter((v) => v.active !== false) : [];
  const setDetailF = (b) => setDetail(b);
  const vf = venueForm?.data;
  const setVf = (k) => (e) => setVenueForm({ ...venueForm, data: { ...venueForm.data, [k]: e.target.value } });
  const toggleAmenity = (a) => {
    const cur = venueForm.data.amenities || [];
    setVenueForm({ ...venueForm, data: { ...venueForm.data, amenities: cur.includes(a) ? cur.filter((x) => x !== a) : [...cur, a] } });
  };
  const pf = productForm?.data;
  const setPf = (k) => (e) => setProductForm({ ...productForm, data: { ...productForm.data, [k]: e.target.value } });

  return (
    <div className="admin-shell owner-shell">
      <button className="admin-mobile-toggle" type="button" aria-label={menuOpen ? 'Đóng menu' : 'Mở menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen((o) => !o)}>
        {menuOpen ? <X size={20} /> : <Menu size={20} />}<span>Kênh chủ sân</span>
      </button>

      <aside className={`admin-sidebar ${menuOpen ? 'is-open' : ''}`}>
        <Link className="admin-brand" to="/owner/dashboard" onClick={() => setMenuOpen(false)}>
          <span className="admin-brand-mark"><Store size={20} /></span>
          <span>SportEvent<small>KÊNH CHỦ SÂN</small></span>
        </Link>
        <div className="admin-nav-label">QUẢN LÝ SÂN</div>
        <nav className="admin-nav" aria-label="Điều hướng chủ sân">
          {NAV.map(({ to, label, icon: Icon, badge }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`} onClick={() => setMenuOpen(false)}>
              <Icon size={18} strokeWidth={1.9} /><span>{label}</span>
              {badge && badges[badge] > 0 && <span className="badge badge-warn" style={{ marginLeft: 'auto', height: 20, padding: '0 7px' }}>{badges[badge]}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="admin-sidebar-bottom">
          <Link className="admin-back-link" to="/" onClick={() => setMenuOpen(false)}><Home size={17} /> Xem trang chủ</Link>
          <button className="admin-logout" type="button" onClick={signOut}><LogOut size={17} /> Đăng xuất</button>
          <div className="admin-sidebar-caption">{activeVenues.length} sân đang kinh doanh</div>
        </div>
      </aside>
      {menuOpen && <button className="admin-scrim" aria-label="Đóng menu" onClick={() => setMenuOpen(false)} />}

      <div className="admin-workspace">
        <header className="admin-topbar">
          <div className="admin-breadcrumb">
            <span>Kênh chủ sân</span><span>/</span>
            {crumb ? <><Link to="/owner/venues">Sân của tôi</Link><span>/</span><strong>{crumb}</strong></> : <strong>{TITLES[section] || 'Tổng quan'}</strong>}
          </div>
          <div className="admin-user-chip">
            <NotificationBell />
            <span className="admin-user-avatar"><UserRound size={18} /></span>
            <span><strong>{data?.profile?.businessName || user?.fullName || 'Chủ sân'}</strong><small>Chủ sân</small></span>
          </div>
        </header>
        <main className="admin-main">
          {loadError && <Alert tone="danger">{loadError} <button type="button" className="btn btn-sm btn-ghost" onClick={load}>Thử lại</button></Alert>}
          {!data ? <PageLoader label="Đang tải dữ liệu sân..." /> : (
            <Outlet context={{ ...data, activeVenues, load, run, busy, actions, venueActions, openBooking: setDetailF, badges }} />
          )}
        </main>
        <ChatWidget />
      </div>

      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail ? `Lịch ${detail.bookingCode || `#${detail.id}`}` : ''}
        footer={detail && (['PENDING', 'CONFIRMED'].includes(detail.status) || detail.paymentStage === 'REFUND_DUE') && (
          <BookingActions b={detail} busy={busy} actions={actions} after={() => setDetail(null)}
            onConfirm={() => actions.confirm(detail).then(() => setDetail(null))} onReject={() => actions.reject(detail)}
            onPaid={() => actions.markPaid(detail).then(() => setDetail(null))} onComplete={() => actions.complete(detail).then(() => setDetail(null))} />
        )}>
        {detail && <BookingDetail b={detail} />}
      </Modal>

      <Modal open={!!rejecting} onClose={() => setRejecting(null)} title={rejecting?.status === 'PENDING' ? 'Từ chối lịch đặt' : 'Hủy lịch đã xác nhận'}
        footer={<><Button variant="ghost" onClick={() => setRejecting(null)}>Quay lại</Button><Button variant="danger" loading={busy} icon={XCircle} onClick={reject}>Xác nhận hủy</Button></>}>
        {rejecting && (
          <div className="stack" style={{ '--stack-gap': '12px' }}>
            <p className="muted" style={{ fontSize: 14 }}>{rejecting.customerName} · {rejecting.venueName} · {dayLabel(rejecting.bookingDate)} {rejecting.timeSlot}. Khách nhận thông báo kèm lý do; voucher (nếu có) được hoàn lại.</p>
            <ReasonField label="Lý do gửi khách" required value={rejectReason} onChange={setRejectReason} suggestions={REJECT_REASONS} maxLength={180}
              placeholder="VD: Sân 2 bị hỏng đèn tối nay, sân xin lỗi và đã hoàn cọc cho bạn." />
            {rejecting.paidAmount > 0 && <Alert tone="info">Khách đã trả {Number(rejecting.paidAmount).toLocaleString('vi-VN')}đ — sau khi hủy, lịch sẽ nằm trong mục "Cọc & hoàn tiền" để bạn hoàn lại.</Alert>}
          </div>
        )}
      </Modal>

      <Modal open={!!venueForm} onClose={() => setVenueForm(null)} size="lg" title={venueForm?.id ? 'Sửa thông tin sân' : 'Thêm sân mới'}
        footer={<><Button variant="ghost" onClick={() => setVenueForm(null)}>Hủy</Button><Button type="submit" form="venue-form" loading={busy}>{venueForm?.id ? 'Lưu thay đổi' : 'Thêm sân'}</Button></>}>
        {vf && (
          <form id="venue-form" className="stack" style={{ '--stack-gap': '12px' }} onSubmit={saveVenue}>
            {formError && <Alert tone="danger">{formError}</Alert>}
            <Field label="Tên sân"><input className="control" required value={vf.name} onChange={setVf('name')} placeholder="Ví dụ: Sân 5 người số 1" /></Field>
            <Field label="Địa chỉ"><input className="control" required value={vf.address} onChange={setVf('address')} /></Field>
            <div className="form-grid-2">
              <Field label="Tỉnh / thành phố">
                <select className="control" required value={vf.provinceName || ''} onChange={setVf('provinceName')}>
                  <option value="" disabled>Chọn tỉnh / thành</option>
                  {provinceOptions(vf.provinceName).map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
              </Field>
              <Field label="Môn thể thao">
                <select className="control" value={vf.sportName} onChange={setVf('sportName')}>{data?.sports.map((s) => <option key={s.id}>{s.name}</option>)}</select>
              </Field>
              <Field label="Giá gốc mỗi giờ (đ)" hint="Giảm/phụ thu theo khung giờ chỉnh ở mục Giá của sân."><input className="control" type="number" min="0" step="1000" required value={vf.pricePerHour} onChange={setVf('pricePerHour')} /></Field>
            </div>
            <Field label="Ảnh sân" hint="Chọn ảnh trong kho của bạn, tải ảnh mới từ máy, hoặc dùng ảnh mẫu. Không chọn thì hiển thị ảnh mẫu theo môn.">
              <ImagePicker value={vf.imageUrl || ''} label="ảnh sân" groups={['venue']}
                onChange={(url) => setVenueForm((f) => ({ ...f, data: { ...f.data, imageUrl: url } }))} />
            </Field>
            <Field label="Vị trí sân trên bản đồ" hint="Bắt buộc. Tìm theo địa chỉ hoặc bấm/kéo ghim đến đúng cổng sân — khách dùng vị trí này để tìm sân gần mình và chỉ đường.">
              <LocationPicker address={vf.address} value={{ lat: vf.lat, lng: vf.lng }}
                onChange={(p) => { setFormError(''); setVenueForm((f) => ({ ...f, data: { ...f.data, lat: p.lat, lng: p.lng } })); }} />
            </Field>
            <Field label="Khung giờ nhận đặt" hint="Mỗi dòng một khung, ví dụ 17:00 - 18:30. Để trống nếu tạm ngừng nhận khách.">
              <textarea className="control" rows={5} value={vf.slots} onChange={setVf('slots')} />
            </Field>
            <div className="form-grid-2">
              <Field label="Các sân con" hint="Mỗi dòng một sân (VD: Sân 1, Sân 2...). Mỗi khung giờ bán riêng từng sân; để trống nếu chỉ có 1 sân.">
                <textarea className="control" rows={4} value={vf.courtNames || ''} onChange={setVf('courtNames')} placeholder={'Sân 1\nSân 2\nSân 3'} />
                <div className="row" style={{ '--row-gap': '6px', flexWrap: 'wrap', marginTop: 6 }}>
                  {[2, 3, 4, 6].map((n) => (
                    <button key={n} type="button" className="chip" onClick={() => setVenueForm({ ...venueForm, data: { ...venueForm.data, courtNames: Array.from({ length: n }, (_, i) => `Sân ${i + 1}`).join('\n') } })}>{n} sân</button>
                  ))}
                </div>
              </Field>
              <div className="stack" style={{ '--stack-gap': '12px' }}>
                <Field label="Số điện thoại liên hệ sân" hint="Khách gọi/nhắn Zalo số này. Để trống sẽ dùng số trong hồ sơ của bạn.">
                  <input className="control" type="tel" maxLength={13} value={vf.contactPhone || ''} onChange={setVf('contactPhone')} placeholder={data?.profile?.phone || '09xxxxxxxx'} />
                </Field>
                <Field label="Đặt cọc giữ chỗ" hint={data?.profile?.bankAccountNo ? `Khách chuyển cọc vào ${data.profile.bankName} ••••${String(data.profile.bankAccountNo).slice(-4)} bằng VietQR.` : 'Khai báo tài khoản ngân hàng ở Hồ sơ kinh doanh để bật đặt cọc.'}>
                  <select className="control" value={vf.depositPercent || 0} onChange={setVf('depositPercent')} disabled={!data?.profile?.bankAccountNo}>
                    <option value={0}>Không cọc — thu tại sân</option>
                    {[20, 30, 50, 100].map((p) => <option key={p} value={p}>{p === 100 ? 'Thanh toán trước 100%' : `Cọc ${p}% giá sân`}</option>)}
                  </select>
                </Field>
                <Field label="Chương trình ưu đãi SportEvent" hint="Khách được dùng voucher của SportEvent tại sân này. Phần giảm giá do SportEvent chi trả: bạn vẫn nhận đủ giá sân, khoản voucher được SportEvent chuyển bù vào tài khoản ngân hàng của bạn hằng tháng (xem ở trang Doanh thu).">
                  <label className="row" style={{ '--row-gap': '8px', fontSize: 14, alignItems: 'flex-start' }}>
                    <input type="checkbox" checked={Boolean(vf.acceptsPlatformVouchers)} onChange={(e) => setVenueForm({ ...venueForm, data: { ...venueForm.data, acceptsPlatformVouchers: e.target.checked } })} style={{ marginTop: 3, accentColor: 'var(--brand-600)', width: 16, height: 16 }} />
                    <span>Tham gia — nhận khách dùng voucher SportEvent</span>
                  </label>
                </Field>
              </div>
            </div>
            <div className="form-grid-2">
              <Field label="Loại sân">
                <input className="control" list="court-types" maxLength={80} value={vf.courtType || ''} onChange={setVf('courtType')} placeholder="Sân 7 người" />
                <datalist id="court-types">{COURT_TYPES.map((c) => <option key={c} value={c} />)}</datalist>
              </Field>
              <Field label="Mặt sân">
                <input className="control" list="surfaces" maxLength={80} value={vf.surface || ''} onChange={setVf('surface')} placeholder="Cỏ nhân tạo" />
                <datalist id="surfaces">{SURFACES.map((c) => <option key={c} value={c} />)}</datalist>
              </Field>
            </div>
            <Field label="Tiện ích" hint="Khách lọc sân theo các tiện ích này.">
              <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
                {AMENITIES.map((a) => <button key={a} type="button" className="chip" aria-pressed={(vf.amenities || []).includes(a)} onClick={() => toggleAmenity(a)}>{a}</button>)}
              </div>
            </Field>
            <Field label="Mô tả"><textarea className="control" rows={3} value={vf.description || ''} onChange={setVf('description')} placeholder="Giới thiệu sân, đường đi, lưu ý cho khách..." /></Field>
            <Field label="Chính sách hủy lịch" hint="Hiển thị cho khách trước khi đặt.">
              <textarea className="control" rows={2} maxLength={500} value={vf.cancellationPolicy || ''} onChange={setVf('cancellationPolicy')} />
              <div className="row" style={{ '--row-gap': '6px', flexWrap: 'wrap', marginTop: 6 }}>
                {CANCEL_POLICIES.map((p, i) => <button key={p} type="button" className="chip" onClick={() => setVenueForm({ ...venueForm, data: { ...venueForm.data, cancellationPolicy: p } })}>Mẫu {i + 1}</button>)}
              </div>
            </Field>
            <p className="muted" style={{ fontSize: 12.5 }}>{vf.status === 'REJECTED' ? 'Sân đang bị tạm ẩn: lưu thay đổi sẽ gửi lại để admin duyệt.' : 'Sân hiển thị ngay cho khách. Admin có thể tạm ẩn nếu thông tin sai sự thật.'}</p>
          </form>
        )}
      </Modal>

      <Modal open={!!blockForm} onClose={() => setBlockForm(null)} title="Tạm khóa lịch sân"
        footer={<><Button variant="ghost" onClick={() => setBlockForm(null)}>Hủy</Button><Button type="submit" form="block-form" icon={Lock} loading={busy}>Khóa lịch</Button></>}>
        {blockForm && (
          <form id="block-form" className="stack" style={{ '--stack-gap': '12px' }} onSubmit={saveBlock}>
            {formError && <Alert tone="danger">{formError}</Alert>}
            <p className="muted" style={{ fontSize: 14 }}>{blockForm.venue.name} · {dayLabel(blockForm.date)}. Khách sẽ thấy khung giờ là “Tạm khóa” và không đặt được.</p>
            <Field label="Khung giờ">
              <select className="control" value={blockForm.timeSlot} onChange={(e) => setBlockForm({ ...blockForm, timeSlot: e.target.value })}>
                <option value="ALL">Cả ngày</option>
                {(blockForm.venue.slots || []).map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
            {blockForm.venue.courts?.length > 1 && (
              <Field label="Sân con">
                <select className="control" value={blockForm.courtNo} onChange={(e) => setBlockForm({ ...blockForm, courtNo: e.target.value })}>
                  <option value="">Tất cả {blockForm.venue.courts.length} sân</option>
                  {blockForm.venue.courts.map((c, i) => <option key={c} value={i + 1}>{c}</option>)}
                </select>
              </Field>
            )}
            <ReasonField label="Lý do" hint="Khách thấy lý do này khi xem khung giờ bị khóa." value={blockForm.reason} onChange={(reason) => setBlockForm({ ...blockForm, reason })}
              suggestions={BLOCK_REASONS} maxLength={200} rows={2} placeholder="VD: Thay cỏ sân 1, mở lại từ thứ Hai." />
          </form>
        )}
      </Modal>

      <Modal open={!!walkInForm} onClose={() => setWalkInForm(null)} title="Đặt hộ khách"
        footer={<><Button variant="ghost" onClick={() => setWalkInForm(null)}>Hủy</Button><Button type="submit" form="walkin-form" icon={UserPlus} loading={busy}>Giữ sân cho khách</Button></>}>
        {walkInForm && (
          <form id="walkin-form" className="stack" style={{ '--stack-gap': '12px' }} onSubmit={saveWalkIn}>
            {formError && <Alert tone="danger">{formError}</Alert>}
            <p className="muted" style={{ fontSize: 14 }}>
              {walkInForm.venue.name}{walkInForm.courtNo ? ` · ${walkInForm.venue.courts?.[Number(walkInForm.courtNo) - 1] || `Sân ${walkInForm.courtNo}`}` : ''} · {dayLabel(walkInForm.date)}.
              Dành cho khách gọi điện hoặc đến tận quầy. Giá tính theo bảng giá khung giờ của sân, lịch được xác nhận ngay và khung giờ bị khóa với khách online.
            </p>
            <Field label="Khung giờ" hint="Khách chơi nhiều giờ thì chọn thêm khung. Khung đã có người sẽ bị báo khi lưu.">
              <div className="row" style={{ '--row-gap': '6px', flexWrap: 'wrap' }}>
                {(walkInForm.venue.slots || []).filter((s) => walkInForm.date !== today() || slotRange(s)[1] > nowMin).map((s) => (
                  <button key={s} type="button" className="chip" aria-pressed={walkInForm.timeSlots.includes(s)}
                    onClick={() => setWalkInForm((f) => ({ ...f, timeSlots: f.timeSlots.includes(s) ? f.timeSlots.filter((x) => x !== s) : [...f.timeSlots, s] }))}>{s}</button>
                ))}
              </div>
            </Field>
            {walkInForm.venue.courts?.length > 1 && (
              <Field label="Sân con">
                <select className="control" value={walkInForm.courtNo} onChange={(e) => setWalkInForm({ ...walkInForm, courtNo: e.target.value })}>
                  <option value="">Tự xếp sân còn trống</option>
                  {walkInForm.venue.courts.map((c, i) => <option key={c} value={i + 1}>{c}</option>)}
                </select>
              </Field>
            )}
            <Field label="Tên khách"><input className="control" required maxLength={120} autoFocus autoComplete="name" value={walkInForm.customerName} onChange={(e) => setWalkInForm({ ...walkInForm, customerName: e.target.value })} placeholder="VD: Anh Minh" /></Field>
            <Field label="Số điện thoại khách"><input type="tel" className="control" required maxLength={13} pattern="[+0-9 .]{10,13}" value={walkInForm.customerPhone} onChange={(e) => setWalkInForm({ ...walkInForm, customerPhone: e.target.value })} placeholder="09xx xxx xxx" /></Field>
            <Field label="Ghi chú" hint="Không bắt buộc"><input className="control" maxLength={400} value={walkInForm.note} onChange={(e) => setWalkInForm({ ...walkInForm, note: e.target.value })} placeholder="VD: Đội công ty, cần mượn bóng" /></Field>
            <label className="row" style={{ '--row-gap': '8px', fontSize: 14 }}>
              <input type="checkbox" checked={walkInForm.paid} onChange={(e) => setWalkInForm({ ...walkInForm, paid: e.target.checked })} /> Khách đã trả tiền
            </label>
          </form>
        )}
      </Modal>

      <Modal open={!!productForm} onClose={() => setProductForm(null)} title={productForm?.id ? 'Sửa mặt hàng' : 'Thêm mặt hàng vào quầy'}
        footer={<><Button variant="ghost" onClick={() => setProductForm(null)}>Hủy</Button><Button type="submit" form="product-form" loading={busy}>Lưu</Button></>}>
        {pf && (
          <form id="product-form" className="stack" style={{ '--stack-gap': '12px' }} onSubmit={saveProduct}>
            {formError && <Alert tone="danger">{formError}</Alert>}
            <Field label="Shop của sân" hint="Mỗi sân có shop riêng: sân bóng đá bán đồ bóng đá, sân cầu lông bán đồ cầu lông, cộng thêm nước, đồ ăn và món bạn tự thêm.">
              <select className="control" required value={pf.venueId} onChange={setPf('venueId')}>
                {activeVenues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
            </Field>
            <Field label="Tên mặt hàng"><input className="control" required maxLength={150} value={pf.name} onChange={setPf('name')} placeholder="Nước suối, ống cầu lông, băng keo cổ chân..." /></Field>
            <Field label="Cách bán">
              <div className="segmented" role="group" style={{ display: 'flex' }}>
                <button type="button" style={{ flex: 1 }} aria-pressed={pf.fulfillmentType !== 'DELIVERY'} onClick={() => setProductForm({ ...productForm, data: { ...pf, fulfillmentType: 'ON_SITE' } })}>Bán tại quầy — mang ra sân con</button>
                <button type="button" style={{ flex: 1 }} aria-pressed={pf.fulfillmentType === 'DELIVERY'} onClick={() => setProductForm({ ...productForm, data: { ...pf, fulfillmentType: 'DELIVERY' } })}>Giao tận nhà</button>
              </div>
            </Field>
            <div className="form-grid-2">
              <Field label="Danh mục" hint="Chọn gợi ý hoặc tự gõ danh mục mới">
                <input className="control" list="product-cats" required maxLength={60} value={pf.category} onChange={setPf('category')} />
                <datalist id="product-cats">{[...new Set([activeVenues.find((v) => String(v.id) === String(pf.venueId))?.sportName, ...PRODUCT_CATS].filter(Boolean))].map((c) => <option key={c} value={c} />)}</datalist>
              </Field>
              <Field label="Thương hiệu"><input className="control" value={pf.brand || ''} onChange={setPf('brand')} /></Field>
              <Field label="Giá bán (đ)"><input className="control" type="number" min="0" step="1000" required value={pf.price} onChange={setPf('price')} /></Field>
              <Field label="Tồn kho"><input className="control" type="number" min="0" required value={pf.stockQuantity} onChange={setPf('stockQuantity')} /></Field>
            </div>
            <Field label="Ảnh mặt hàng">
              <ImagePicker value={pf.imageUrl || ''} label="ảnh mặt hàng" groups={['drink', 'food', 'gear']} initialGroup={productGroup(pf.category)}
                onChange={(url) => setProductForm((f) => ({ ...f, data: { ...f.data, imageUrl: url } }))} />
            </Field>
            <Field label="Mô tả"><textarea className="control" rows={2} value={pf.description || ''} onChange={setPf('description')} /></Field>
          </form>
        )}
      </Modal>
    </div>
  );
}
