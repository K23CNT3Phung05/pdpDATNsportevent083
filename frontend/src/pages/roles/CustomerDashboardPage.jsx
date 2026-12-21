// Tài khoản khách hàng: lịch đặt sân, giải đấu, đội, đơn hàng (theo dõi giao hàng, hủy đơn), thanh toán, sân yêu thích, khiếu nại, hồ sơ
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  CalendarDays, Clock3, Coins, CreditCard, Flag, Gift, Heart, KeyRound, MapPin, NotebookPen, Plus, Printer, QrCode, Repeat, ScanLine, ShoppingBag, Star, Ticket, Trash2,
  Trophy, UserRound, Users, XCircle,
} from 'lucide-react';
import ReasonField from '../../components/ReasonField';
import { Alert, Button, EmptyState, Field, Modal, Reveal, Skeleton, formatHourDate, formatVnd, timeAgo, useToast } from '../../components/ui';
import ComplaintDialog from '../../components/ComplaintDialog';
import { ComplaintConversation } from '../../components/ComplaintThread';
import BookingQrDialog from '../../components/BookingQrDialog';
import ContactButtons from '../../components/ContactButtons';
import TransferDialog from '../../components/TransferDialog';
import { initials, useAuth } from '../../context/AuthContext';
import { http } from '../../services/http';
import { openInvoice } from '../../utils/invoice';
import { COMPLAINT_STATUS, COMPLAINT_TARGET, PAY_STAGE } from '../owner/ownerShared';

const BOOKING_STATUS = {
  PENDING: ['Chờ xác nhận', 'badge-warn'],
  CONFIRMED: ['Đã xác nhận', 'badge-info'],
  COMPLETED: ['Hoàn thành', 'badge-ok'],
  CANCELLED: ['Đã hủy', 'badge-danger'],
};
const PAY_STATUS = { PENDING: 'Chưa thanh toán', SUCCESS: 'Đã thanh toán', FAILED: 'Không thu', REFUNDED: 'Đã hoàn tiền' };
const PAY_METHOD = { CASH: 'Tiền mặt tại sân', BANK_TRANSFER: 'Chuyển khoản', VNPAY: 'VNPay', MOMO: 'MoMo' };
const REG_STATUS = { PENDING: ['Chờ duyệt', 'badge-warn'], APPROVED: ['Đã duyệt', 'badge-ok'], REJECTED: ['Từ chối', 'badge-danger'], CANCELLED: ['Đã hủy', ''] };
const ORDER_STATUS = { PENDING: 'Chờ xử lý', READY_FOR_PICKUP: 'Sẵn sàng nhận tại sân', SHIPPING: 'Đang giao', COMPLETED: 'Hoàn tất', CANCELLED: 'Đã hủy' };

const CANCEL_REASONS = ['Bận việc đột xuất', 'Thời tiết xấu', 'Không đủ người', 'Đặt nhầm giờ/sân'];
const startOf =(b) => new Date(`${b.bookingDate}T${String(b.startTime || '00:00').slice(0, 5)}:00`);
const endOf = (b) => new Date(`${b.bookingDate}T${String(b.endTime || b.startTime || '00:00').slice(0, 5)}:00`);
const asList = (v) => (Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : []);
const dmy = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');

export default function CustomerDashboardPage() {
  const { pathname, state: routeState } = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const { user, roleLabel, refreshProfile } = useAuth();

  const [tab, setTab] = useState(pathname.startsWith('/my-bookings') ? 'bookings' : routeState?.tab || 'overview');
  const [loaded, setLoaded] = useState(false);
  const [profile, setProfile] = useState({ fullName: '', email: '', phone: '' });
  const [bookings, setBookings] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [teams, setTeams] = useState([]);
  const [orders, setOrders] = useState([]);
  const [payments, setPayments] = useState([]);
  const [vnpay, setVnpay] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState([]);
  const [venues, setVenues] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [sports, setSports] = useState([]);
  const [loyalty, setLoyalty] = useState(null);
  const [complaints, setComplaints] = useState([]);
  const [complaintTarget, setComplaintTarget] = useState(null);
  const [qrBooking, setQrBooking] = useState(null);
  const [payBooking, setPayBooking] = useState(null);
  const [payOrder, setPayOrder] = useState(null);

  const [bookingFilter, setBookingFilter] = useState('upcoming');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [noteTarget, setNoteTarget] = useState(null);
  const [noteText, setNoteText] = useState('');
  const [busy, setBusy] = useState(false);
  const [reviewBooking, setReviewBooking] = useState(null);
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: '' });
  const [teamForm, setTeamForm] = useState({ name: '', sport: 'Bóng đá', memberCount: 7, description: '' });
  const [pwd, setPwd] = useState({ currentPassword: '', newPassword: '' });
  const [formError, setFormError] = useState('');

  useEffect(() => { setTab(pathname.startsWith('/my-bookings') ? 'bookings' : (t) => (t === 'bookings' ? 'overview' : t)); }, [pathname]);

  const loadAll = async () => {
    const get = (p, auth = true) => http.get(p, { auth }).catch(() => null);
    const [me, b, r, t, o, f, v, rv, s, l, c, p] = await Promise.all([
      get('/user/me'), get('/bookings/my-bookings'), get('/tournaments/my-registrations'), get('/teams/my-teams'),
      get('/shop/my-orders'), get('/favorites'), get('/venues', false), get('/reviews/mine'), get('/sports', false), get('/loyalty/me'),
      get('/complaints/mine'), get('/payments/my-payments'),
    ]);
    setPayments(asList(p));
    get('/payments/vnpay/status', false).then((st) => setVnpay(Boolean(st?.enabled)));
    setComplaints(asList(c));
    if (me) setProfile(me.data ?? me);
    setBookings(asList(b));
    setRegistrations(asList(r));
    setTeams(asList(t));
    setOrders(asList(o));
    setFavoriteIds(asList(f).map(Number));
    setVenues(asList(v));
    setReviews(asList(rv));
    if (asList(s).length) setSports(asList(s));
    setLoyalty(l);
    setLoaded(true);
  };
  useEffect(() => { loadAll(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const now = new Date();
  // A game still being played counts as upcoming, so its check-in QR stays on the first tab.
  const upcoming = useMemo(() => bookings.filter((b) => (b.status === 'PENDING' || b.status === 'CONFIRMED') && endOf(b) > now).sort((a, b) => startOf(a) - startOf(b)), [bookings]); // eslint-disable-line react-hooks/exhaustive-deps
  const shownBookings = useMemo(() => {
    if (bookingFilter === 'upcoming') return upcoming;
    if (bookingFilter === 'cancelled') return bookings.filter((b) => b.status === 'CANCELLED');
    return bookings.filter((b) => b.status !== 'CANCELLED' && !upcoming.includes(b));
  }, [bookings, upcoming, bookingFilter]);
  const totalSpent = bookings.filter((b) => b.status === 'COMPLETED').reduce((s, b) => s + Number(b.totalPrice || 0), 0);
  const reviewed = (id) => reviews.find((r) => Number(r.bookingId) === Number(id));
  const canCancel = (b) => b.cancellableUntil && new Date(b.cancellableUntil) > now;

  // CN: Khach huy lich dat san
  const doCancel = async () => {
    setBusy(true);
    try {
      await http.put(`/bookings/${cancelTarget.id}/cancel`, { reason: cancelReason.trim() });
      toast.success('Đã hủy lịch', cancelTarget.voucherCode ? 'Voucher đã được hoàn lại vào ví.' : 'Khung giờ đã được mở lại cho người khác.');
      setCancelTarget(null);
      loadAll();
    } catch (e) { toast.error('Không hủy được lịch', e.message); } finally { setBusy(false); }
  };
  const openCancel = (b) => { setCancelReason(''); setCancelTarget(b); };
  const canEditNote = (b) => (b.status === 'PENDING' || b.status === 'CONFIRMED') && endOf(b) > now;
  const openNote = (b) => { setNoteText(b.note || ''); setNoteTarget(b); };
  const saveNote = async () => {
    setBusy(true);
    try {
      await http.put(`/bookings/${noteTarget.id}/note`, { note: noteText.trim() });
      toast.success('Đã lưu ghi chú', 'Chủ sân đã nhận thông báo.');
      setNoteTarget(null);
      loadAll();
    } catch (e) { toast.error('Không lưu được ghi chú', e.message); } finally { setBusy(false); }
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    setFormError('');
    try {
      const res = await http.put('/user/me', { fullName: profile.fullName, email: profile.email, phone: profile.phone });
      const data = res?.data ?? res;
      const stored = JSON.parse(localStorage.getItem('user') || '{}');
      localStorage.setItem('user', JSON.stringify({ ...stored, fullName: data.fullName, email: data.email }));
      window.dispatchEvent(new Event('auth:changed'));
      refreshProfile?.();
      toast.success('Đã lưu hồ sơ');
    } catch (err) { setFormError(err.message); }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (pwd.newPassword.length < 6) { toast.error('Mật khẩu mới cần ít nhất 6 ký tự'); return; }
    try {
      const res = await http.put('/user/change-password', pwd);
      setPwd({ currentPassword: '', newPassword: '' });
      toast.success(res?.message || 'Đã đổi mật khẩu');
    } catch (err) { toast.error('Không đổi được mật khẩu', err.message); }
  };

  const createTeam = async (e) => {
    e.preventDefault();
    if (!teamForm.name.trim()) return;
    try {
      await http.post('/teams', { ...teamForm, memberCount: Number(teamForm.memberCount) });
      setTeamForm({ name: '', sport: teamForm.sport, memberCount: 7, description: '' });
      toast.success('Đã tạo đội');
      loadAll();
    } catch (err) { toast.error('Không tạo được đội', err.message); }
  };

  const deleteTeam = async (t) => {
    if (!window.confirm(`Xóa đội “${t.name}”?`)) return;
    try { await http.delete(`/teams/${t.id}`); toast.info('Đã xóa đội'); loadAll(); } catch (err) { toast.error('Không xóa được đội', err.message); }
  };
  const withdraw = async (r) => {
    if (!window.confirm(`Rút đội ${r.teamName} khỏi ${r.tournamentName}? Suất của đội sẽ được nhường cho đội khác.`)) return;
    try { await http.delete(`/tournaments/registrations/${r.id}`); toast.info('Đã rút đăng ký', 'Ban tổ chức đã nhận thông báo.'); loadAll(); } catch (err) { toast.error('Không rút được đăng ký', err.message); }
  };

  const unfavorite = async (id) => {
    try { await http.delete(`/favorites/${id}`); setFavoriteIds((ids) => ids.filter((x) => x !== Number(id))); } catch (err) { toast.error('Không bỏ lưu được', err.message); }
  };

  const openReview = (b) => { const r = reviewed(b.id); setReviewBooking(b); setReviewForm({ rating: r?.rating || 5, comment: r?.comment || '' }); };
  const submitReview = async () => {
    setBusy(true);
    try {
      const data = await http.post(`/reviews/venues/${reviewBooking.venueId}`, { bookingId: reviewBooking.id, rating: Number(reviewForm.rating), comment: reviewForm.comment });
      setReviews((list) => [data, ...list.filter((r) => Number(r.bookingId) !== Number(data.bookingId))]);
      setReviewBooking(null);
      toast.success('Cảm ơn bạn đã đánh giá!');
    } catch (err) { toast.error('Không gửi được đánh giá', err.message); } finally { setBusy(false); }
  };

  // After play: games finished in the last 14 days that the customer has not rated yet.
  const toReview = bookings
    .filter((b) => b.status === 'COMPLETED' && !reviewed(b.id) && (now - endOf(b)) < 14 * 86400000)
    .sort((a, b) => endOf(b) - endOf(a));
  const lastPlayed = toReview[0];
  const reviewPrompt = lastPlayed ? (
    <div className="card card-pad row-between" style={{ flexWrap: 'wrap', gap: 12, borderColor: 'var(--gold-300, #e4c98f)' }}>
      <div>
        <strong style={{ display: 'block' }}><Star size={15} style={{ verticalAlign: -2 }} /> Bạn vừa chơi ở {lastPlayed.venueName}, sân thế nào?</strong>
        <small className="muted">{lastPlayed.courtName ? `${lastPlayed.courtName} · ` : ''}{lastPlayed.timeSlot} · {new Date(lastPlayed.bookingDate).toLocaleDateString('vi-VN')}
          {toReview.length > 1 ? ` · còn ${toReview.length - 1} lịch khác chưa đánh giá` : ''}</small>
      </div>
      <div className="row" style={{ '--row-gap': '8px' }}>
        <Button size="sm" variant="ghost" onClick={() => { if (!openInvoice(lastPlayed.id, (e) => toast.error('Không lập được hóa đơn', e.message))) toast.error('Trình duyệt chặn cửa sổ in', 'Hãy cho phép cửa sổ bật lên.'); }}><Printer size={14} /> Hóa đơn</Button>
        <Button size="sm" onClick={() => openReview(lastPlayed)}><Star size={14} /> Đánh giá sân</Button>
      </div>
    </div>
  ) : null;

  const payVnpay = async (b) => {
    try {
      const res = await http.post('/payments/vnpay/create', { bookingId: b.id });
      if (res?.payUrl) window.location.assign(res.payUrl);
    } catch (err) { toast.error('Không mở được VNPay', err.message); }
  };

  const TABS = [
    { id: 'overview', label: 'Tổng quan', icon: UserRound },
    { id: 'bookings', label: `Lịch đặt sân`, icon: CalendarDays, count: upcoming.length },
    { id: 'tournaments', label: 'Giải đấu', icon: Trophy, count: registrations.length },
    { id: 'teams', label: 'Đội của tôi', icon: Users, count: teams.length },
    { id: 'orders', label: 'Đơn hàng', icon: ShoppingBag, count: orders.length },
    { id: 'payments', label: 'Thanh toán', icon: CreditCard, count: payments.filter((p) => p.status === 'PENDING').length },
    { id: 'favorites', label: 'Sân yêu thích', icon: Heart, count: favoriteIds.length },
    { id: 'complaints', label: 'Khiếu nại', icon: Flag, count: complaints.filter((c) => c.status === 'OPEN' || c.status === 'IN_PROGRESS').length },
    { id: 'security', label: 'Hồ sơ & bảo mật', icon: KeyRound },
  ];

  const name = profile.fullName || user?.fullName || 'Thành viên';

  const BookingCard = ({ b }) => {
    const [label, tone] = b.status === 'PENDING' && b.paymentStage === 'AWAITING_TRANSFER' ? ['Đang giữ chỗ', 'badge-warn']
      : BOOKING_STATUS[b.status] || [b.status, ''];
    const stage = PAY_STAGE[b.paymentStage];
    const start = startOf(b);
    const awaiting = b.paymentStage === 'AWAITING_TRANSFER' || b.paymentStage === 'TRANSFER_CLAIMED';
    return (
      <article className="card" style={{ padding: 16, display: 'grid', gap: 12 }}>
        <div className="row-between" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <div className="row" style={{ '--row-gap': '14px', alignItems: 'flex-start' }}>
            <div style={{ width: 58, flex: '0 0 58px', borderRadius: 14, background: 'var(--brand-50)', color: 'var(--brand-800)', textAlign: 'center', padding: '6px 0' }}>
              <small style={{ display: 'block', fontSize: 11, fontWeight: 700 }}>{['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][start.getDay()]}</small>
              <strong style={{ fontSize: 22, lineHeight: 1.1 }}>{start.getDate()}</strong>
              <small style={{ display: 'block', fontSize: 11 }}>Th{start.getMonth() + 1}</small>
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="row" style={{ '--row-gap': '6px', flexWrap: 'wrap' }}>
                <span className={`badge ${tone}`}>{label}</span>
                {b.seriesCode && <span className="badge"><Repeat size={12} /> Lịch cố định</span>}
                {b.voucherCode && <span className="badge badge-ok"><Ticket size={12} /> {b.voucherCode}</span>}
                {b.checkedInAt && <span className="badge badge-ok"><ScanLine size={12} /> Đã check-in {String(b.checkedInAt).slice(11, 16)}</span>}
                {stage && <span className={`badge ${stage[1]}`}>{stage[0]}</span>}
              </div>
              <Link to={`/venues/${b.venueId}`} style={{ display: 'block', fontWeight: 700, fontSize: 16, marginTop: 6 }}>{b.venueName}{b.courtName ? ` · ${b.courtName}` : ''}</Link>
              <p className="muted" style={{ fontSize: 13 }}><Clock3 size={13} style={{ verticalAlign: -2 }} /> {b.timeSlot} · {b.bookingCode}</p>
              {b.venueAddress && <p className="muted" style={{ fontSize: 12.5 }}><MapPin size={13} style={{ verticalAlign: -2 }} /> {b.venueAddress}</p>}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <strong style={{ fontSize: 18, color: 'var(--brand-700)' }}>{formatVnd(b.totalPrice)}</strong>
            <p className="muted" style={{ fontSize: 12 }}>{PAY_METHOD[b.paymentMethod] || b.paymentMethod} · {PAY_STATUS[b.paymentStatus] || b.paymentStatus}</p>
            {b.paidAmount > 0 && b.paymentStatus !== 'SUCCESS' && b.status !== 'CANCELLED' && <p style={{ fontSize: 12, color: 'var(--brand-700)', fontWeight: 600 }}>Đã trả {formatVnd(b.paidAmount)} · còn {formatVnd(b.remainingAmount)}</p>}
            {awaiting && <p style={{ fontSize: 12, color: 'var(--warn)', fontWeight: 600 }}>Cần chuyển {formatVnd(b.depositAmount - (b.paidAmount || 0))}</p>}
            {b.refundAmount > 0 && <p style={{ fontSize: 12, color: b.refundedAt ? 'var(--brand-700)' : 'var(--warn)', fontWeight: 600 }}>{b.refundedAt ? 'Đã hoàn' : 'Chủ sân sẽ hoàn'} {formatVnd(b.refundAmount)}</p>}
            {(b.discountAmount > 0 || b.priceAdjustPercent) ? <p style={{ fontSize: 12, color: 'var(--brand-700)' }}>{b.priceAdjustPercent ? `${b.priceAdjustPercent > 0 ? '+' : ''}${b.priceAdjustPercent}% khung giờ` : ''}{b.discountAmount > 0 ? ` · voucher -${formatVnd(b.discountAmount)}` : ''}</p> : null}
          </div>
        </div>
        {b.shopOrders?.length > 0 && <p style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>Gọi thêm: {b.shopOrders.map((i) => `${i.productName} × ${i.quantity}`).join(', ')}</p>}
        {(b.note || canEditNote(b)) && (
          <div className="booking-note">
            <NotebookPen size={14} />
            <p style={{ flex: 1, minWidth: 0, whiteSpace: 'pre-line' }}>{b.note ? <><span className="muted">Ghi chú cho sân:</span> {b.note}</> : <span className="muted">Chưa có ghi chú cho chủ sân.</span>}</p>
            {canEditNote(b) && <button type="button" className="link-btn" onClick={() => openNote(b)}>{b.note ? 'Sửa' : 'Thêm ghi chú'}</button>}
          </div>
        )}
        {b.status === 'CANCELLED' && b.cancelReason && <p style={{ fontSize: 12.5, color: 'var(--danger)' }}>Lý do: {b.cancelReason}</p>}
        {b.status === 'COMPLETED' && b.pointsEarned > 0 && <p style={{ fontSize: 12.5, color: 'var(--warn)', fontWeight: 600 }}><Coins size={13} style={{ verticalAlign: -2 }} /> Đã nhận +{b.pointsEarned} điểm</p>}
        {b.paymentStage === 'AWAITING_TRANSFER' && b.holdUntil && (
          <Alert tone="warn">Sân đang giữ chỗ đến {new Date(b.holdUntil).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}. Chuyển khoản bằng VietQR để xác nhận lịch, quá giờ lịch tự hủy.</Alert>
        )}
        {(b.status === 'PENDING' || b.status === 'CONFIRMED') && endOf(b) > now && b.venuePhone && (
          <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}><small className="muted">Liên hệ sân:</small><ContactButtons phone={b.venuePhone} /></div>
        )}
        <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {(b.status === 'PENDING' || b.status === 'CONFIRMED') && !canCancel(b) && start > now && <small className="muted" style={{ marginRight: 'auto' }}>Đã quá hạn tự hủy, vui lòng liên hệ chủ sân</small>}
          {canCancel(b) && <small className="muted" style={{ marginRight: 'auto' }}>Hủy miễn phí đến {formatHourDate(b.cancellableUntil)}</small>}
          <Button size="sm" variant="ghost" onClick={() => { if (!openInvoice(b.id, (e) => toast.error('Không lập được hóa đơn', e.message))) toast.error('Trình duyệt chặn cửa sổ in', 'Hãy cho phép cửa sổ bật lên.'); }}><Printer size={14} /> Hóa đơn</Button>
          {b.status === 'COMPLETED' && <Button size="sm" variant="soft" onClick={() => openReview(b)}><Star size={14} /> {reviewed(b.id) ? 'Sửa đánh giá' : 'Đánh giá'}</Button>}
          {(b.status === 'COMPLETED' || b.status === 'CANCELLED' || (b.status === 'CONFIRMED' && start <= now)) && (
            <Button size="sm" variant="ghost" onClick={() => setComplaintTarget({ type: 'BOOKING', id: b.id, label: `${b.bookingCode} · ${b.venueName} · ${b.timeSlot}` })}><Flag size={14} /> Khiếu nại</Button>
          )}
          {(b.status === 'COMPLETED' || b.status === 'CANCELLED') && <Link className="btn btn-sm btn-primary" to={`/venues/${b.venueId}`} state={{ rebook: { timeSlot: b.timeSlot } }}><Repeat size={14} /> Đặt lại</Link>}
          {canCancel(b) && <Button size="sm" variant="danger" onClick={() => openCancel(b)}><XCircle size={14} /> Hủy lịch</Button>}
          {(b.status === 'CONFIRMED' || b.status === 'PENDING') && start.getTime() - now.getTime() > 30 * 60e3 && (
            <Link className="btn btn-sm btn-soft" to={`/ghep-keo?booking=${b.id}`}><Users size={14} /> Tìm người chơi</Link>
          )}
          {vnpay && (b.status === 'PENDING' || b.status === 'CONFIRMED') && b.paymentStatus !== 'SUCCESS' && endOf(b) > now && (
            <Button size="sm" variant="soft" onClick={() => payVnpay(b)}><CreditCard size={14} /> Thanh toán VNPay</Button>
          )}
          {awaiting && <Button size="sm" onClick={() => setPayBooking(b)}><QrCode size={14} /> {b.paymentStage === 'AWAITING_TRANSFER' ? 'Chuyển cọc VietQR' : 'Xem chuyển khoản'}</Button>}
          {(b.status === 'PENDING' || b.status === 'CONFIRMED') && !awaiting && !b.checkedInAt && endOf(b) > now && (
            <Button size="sm" onClick={() => setQrBooking(b)}><QrCode size={14} /> Mã check-in</Button>
          )}
        </div>
      </article>
    );
  };

  return (
    <section className="container page stack" style={{ '--stack-gap': '22px' }}>
      <Reveal className="card card-pad row-between" style={{ flexWrap: 'wrap' }}>
        <div className="row" style={{ '--row-gap': '16px' }}>
          <span className="avatar avatar-lg" style={{ width: 64, height: 64, fontSize: 22, borderRadius: 20 }}>{initials(name)}</span>
          <div>
            <h1 className="h2">{name}</h1>
            <p className="muted" style={{ fontSize: 14 }}>{profile.email} · <span className="badge badge-ok">{roleLabel}</span>{loyalty && <> · <span className="badge badge-warn"><Coins size={12} /> {loyalty.balance} điểm · {loyalty.tier.name}</span></>}</p>
          </div>
        </div>
        <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
          <Link to="/rewards" className="btn btn-soft"><Gift size={16} /> Ưu đãi</Link>
          <Link to="/venues" className="btn btn-primary"><CalendarDays size={16} /> Đặt sân mới</Link>
        </div>
      </Reveal>

      <div className="segmented" role="tablist" style={{ display: 'flex', overflowX: 'auto', maxWidth: '100%' }}>
        {TABS.map(({ id, label, icon: Icon, count }) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => { setTab(id); if (id === 'bookings') navigate('/my-bookings', { replace: true }); else if (pathname !== '/profile') navigate('/profile', { replace: true }); }} style={{ whiteSpace: 'nowrap' }}>
            <Icon size={14} style={{ verticalAlign: -2 }} /> {label}{count ? ` (${count})` : ''}
          </button>
        ))}
      </div>

      {!loaded ? (
        <div className="stack">{[0, 1, 2].map((i) => <Skeleton key={i} height={120} radius={20} />)}</div>
      ) : (
        <>
          {(tab === 'overview' || tab === 'bookings') && reviewPrompt}
          {tab === 'overview' && (
            <div className="stack" style={{ '--stack-gap': '20px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
                <div className="stat-tile"><small>Lịch sắp tới</small><strong>{upcoming.length}</strong></div>
                <div className="stat-tile"><small>Lịch đã chơi</small><strong>{bookings.filter((b) => b.status === 'COMPLETED').length}</strong></div>
                <div className="stat-tile"><small>Đã chi cho sân</small><strong>{formatVnd(totalSpent)}</strong></div>
                <div className="stat-tile"><small>Điểm thưởng</small><strong>{loyalty?.balance ?? 0}</strong></div>
                <div className="stat-tile"><small>Voucher khả dụng</small><strong>{loyalty?.vouchers?.filter((v) => v.status === 'AVAILABLE').length ?? 0}</strong></div>
              </div>
              <div className="card card-pad stack">
                <div className="row-between"><h2 className="h3">Lịch sắp tới</h2><button type="button" className="btn btn-ghost btn-sm" onClick={() => { setTab('bookings'); navigate('/my-bookings', { replace: true }); }}>Xem tất cả</button></div>
                {upcoming.length === 0 ? (
                  <EmptyState icon={CalendarDays} title="Chưa có lịch sắp tới" action={<Link to="/venues" className="btn btn-primary">Tìm sân ngay</Link>}>Đặt sân giờ vàng buổi sáng để được giảm đến 20%.</EmptyState>
                ) : upcoming.slice(0, 3).map((b) => <BookingCard key={b.id} b={b} />)}
              </div>
              {loyalty && (
                <Link to="/rewards" className={`loyal-card tier-${loyalty.tier.key}`} style={{ display: 'block' }}>
                  <div className="row-between" style={{ position: 'relative' }}>
                    <div><small style={{ opacity: .85 }}>Hạng {loyalty.tier.name}</small><div style={{ fontSize: 34, fontWeight: 800 }}>{loyalty.balance} điểm</div></div>
                    <span className="btn btn-lime">Đổi voucher</span>
                  </div>
                  {loyalty.nextTier && <><div className="loyal-bar" style={{ marginTop: 14 }}><i style={{ width: `${loyalty.tierProgress}%` }} /></div><p style={{ fontSize: 12.5, marginTop: 8, opacity: .85, position: 'relative' }}>Còn {loyalty.pointsToNextTier} điểm để lên hạng {loyalty.nextTier.name}</p></>}
                </Link>
              )}
            </div>
          )}

          {tab === 'bookings' && (
            <div className="stack">
              <div className="segmented" style={{ alignSelf: 'start', width: 'fit-content' }}>
                <button type="button" aria-pressed={bookingFilter === 'upcoming'} onClick={() => setBookingFilter('upcoming')}>Sắp tới ({upcoming.length})</button>
                <button type="button" aria-pressed={bookingFilter === 'past'} onClick={() => setBookingFilter('past')}>Đã qua</button>
                <button type="button" aria-pressed={bookingFilter === 'cancelled'} onClick={() => setBookingFilter('cancelled')}>Đã hủy</button>
              </div>
              {shownBookings.length === 0 ? (
                <div className="card card-pad"><EmptyState icon={CalendarDays} title="Không có lịch nào" action={<Link to="/venues" className="btn btn-primary">Đặt sân</Link>}>Lịch đặt sân của bạn sẽ hiển thị tại đây.</EmptyState></div>
              ) : shownBookings.map((b) => <BookingCard key={b.id} b={b} />)}
            </div>
          )}

          {tab === 'tournaments' && (
            <div className="card card-pad stack">
              <h2 className="h3">Giải đấu đã đăng ký</h2>
              {registrations.length === 0 ? (
                <EmptyState icon={Trophy} title="Chưa đăng ký giải nào" action={<Link to="/tournaments" className="btn btn-primary">Xem giải đang mở</Link>}>Tạo đội ở tab “Đội của tôi” rồi đăng ký giải phù hợp.</EmptyState>
              ) : registrations.map((r) => {
                const [label, tone] = REG_STATUS[r.status] || [r.status, ''];
                return (
                  <div key={r.id} className="rule-row" style={{ flexWrap: 'wrap' }}>
                    <Trophy size={20} className="text-brand" />
                    <div style={{ flex: 1, minWidth: 200 }}>
                      <strong>{r.tournamentName}</strong>
                      <p className="muted" style={{ fontSize: 12.5 }}>{r.regCode} · Đội {r.teamName} · {r.memberCount || 1} người · {r.category}</p>
                      <p style={{ fontSize: 12.5, fontWeight: 600, color: r.paymentStatus === 'SUCCESS' ? 'var(--brand-700)' : 'var(--warn)' }}>Lệ phí {formatVnd(r.fee)} · {r.paymentStatus === 'SUCCESS' ? 'Đã đóng' : 'Chưa đóng'}</p>
                      {r.status === 'REJECTED' && r.rejectionReason && <p style={{ fontSize: 12.5, color: 'var(--danger)' }}>Lý do: {r.rejectionReason}</p>}
                    </div>
                    <span className={`badge ${tone}`}>{label}</span>
                    <Link to={`/tournaments/${r.tournamentId}`} className="btn btn-ghost btn-sm">Xem giải</Link>
                    {r.status !== 'REJECTED' && !(Number(r.fee) > 0 && r.paymentStatus === 'SUCCESS') && (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => withdraw(r)}>Rút đăng ký</button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'teams' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 20, alignItems: 'start' }}>
              <form className="card card-pad stack" onSubmit={createTeam}>
                <h2 className="h3">Tạo đội mới</h2>
                <Field label="Tên đội" htmlFor="t-name"><input id="t-name" className="control" value={teamForm.name} onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })} placeholder="VD: FC Thủ Đức" required /></Field>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px', gap: 10 }}>
                  <Field label="Môn" htmlFor="t-sport"><select id="t-sport" className="control" value={teamForm.sport} onChange={(e) => setTeamForm({ ...teamForm, sport: e.target.value })}>{(sports.length ? sports : [{ id: 0, name: 'Bóng đá' }]).map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}</select></Field>
                  <Field label="Số thành viên" htmlFor="t-n"><input id="t-n" type="number" min={1} max={60} className="control" value={teamForm.memberCount} onChange={(e) => setTeamForm({ ...teamForm, memberCount: e.target.value })} /></Field>
                </div>
                <Field label="Giới thiệu" htmlFor="t-desc" hint="Không bắt buộc"><textarea id="t-desc" rows={3} className="control" value={teamForm.description} onChange={(e) => setTeamForm({ ...teamForm, description: e.target.value })} /></Field>
                <Button type="submit">Lưu đội</Button>
              </form>
              <div className="card card-pad stack">
                <h2 className="h3">Đội của tôi</h2>
                {teams.length === 0 ? <EmptyState icon={Users} title="Chưa có đội">Đội dùng để đăng ký tham gia giải đấu.</EmptyState> : teams.map((t) => (
                  <div key={t.id} className="rule-row">
                    <span className="avatar">{initials(t.name)}</span>
                    <div style={{ flex: 1, minWidth: 0 }}><strong>{t.name}</strong><p className="muted" style={{ fontSize: 12.5 }}>{t.sport} · {t.memberCount} thành viên{t.description ? ` · ${t.description}` : ''}</p></div>
                    <button type="button" className="icon-btn" aria-label={`Xóa ${t.name}`} onClick={() => deleteTeam(t)} style={{ color: 'var(--danger)' }}><Trash2 size={16} /></button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <div className="card card-pad stack">
              <div className="row-between"><h2 className="h3">Đơn hàng</h2><Link to="/shop" className="btn btn-ghost btn-sm">Mua thêm</Link></div>
              {orders.length === 0 ? <EmptyState icon={ShoppingBag} title="Chưa có đơn hàng">Đồ gọi tại quầy khi đặt sân và đơn từ cửa hàng sẽ hiển thị ở đây.</EmptyState> : orders.map((o) => (
                <div key={o.id} className="rule-row" style={{ flexWrap: 'wrap' }}>
                  <ShoppingBag size={20} className="text-brand" />
                  <div style={{ flex: 1, minWidth: 200 }}>
                    <strong>{o.productName} × {o.quantity || 1}</strong>
                    <p className="muted" style={{ fontSize: 12.5 }}>{o.orderCode} · {o.fulfillmentType === 'ON_SITE' ? `Nhận tại ${o.venueName || 'sân'}` : `Giao tới ${o.shippingAddress}`} · {timeAgo(o.createdAt)}</p>
                    {o.fulfillmentType === 'DELIVERY' && (
                      <div className="stack" style={{ '--stack-gap': '4px', marginTop: 6, fontSize: 12.5 }}>
                        <div className="order-steps" aria-label="Tiến trình giao hàng">
                          {o.status === 'CANCELLED'
                            ? <span className="is-stop">Đã hủy{o.cancelReason ? `: ${o.cancelReason}` : ''}</span>
                            : [['Chờ shop gửi', true], ['Đã gửi hàng', ['SHIPPING', 'COMPLETED'].includes(o.status)], ['Đã nhận', o.status === 'COMPLETED']]
                              .map(([label, done]) => <span key={label} className={done ? 'is-done' : ''}>{label}</span>)}
                        </div>
                        <span className="muted">
                          Shop {o.venueName} gửi hàng · phí giao {formatVnd(o.shippingFee || 0)}{o.distanceKm != null ? ` (${o.distanceKm} km)` : ''}
                          {o.expectedFrom && o.status !== 'CANCELLED' && o.status !== 'COMPLETED' ? ` · dự kiến nhận ${dmy(o.expectedFrom)}${o.expectedTo && o.expectedTo !== o.expectedFrom ? ` – ${dmy(o.expectedTo)}` : ''}` : ''}
                        </span>
                        {o.carrier && <span>Vận chuyển: <strong>{o.carrier}</strong>{o.trackingCode ? <> · mã vận đơn / SĐT shipper: <strong>{o.trackingCode}</strong></> : null}</span>}
                        {o.status === 'CANCELLED' && o.paymentStatus === 'SUCCESS' && <span style={{ color: "#b54708" }}>Đơn đã thanh toán: shop sẽ hoàn tiền cho bạn.</span>}
                        {o.paymentStatus === 'REFUNDED' && <span>Shop đã hoàn tiền.</span>}
                      </div>
                    )}
                  </div>
                  <span className={`badge ${o.status === 'COMPLETED' ? 'badge-ok' : o.status === 'CANCELLED' ? 'badge-danger' : 'badge-warn'}`}>{o.fulfillmentType === 'DELIVERY' && o.status === 'PENDING' ? 'Chờ shop gửi' : ORDER_STATUS[o.status] || o.status}</span>
                  <strong style={{ color: 'var(--brand-700)' }}>{formatVnd(o.totalAmount)}</strong>
                  {o.paymentMethod === 'BANK_TRANSFER' && o.paymentStatus !== 'SUCCESS' && o.status !== 'CANCELLED' && (
                    <Button size="sm" variant="soft" onClick={() => setPayOrder(o.id)}>Xem mã QR chuyển khoản</Button>
                  )}
                  {['READY_FOR_PICKUP', 'SHIPPING'].includes(o.status) && (
                    <Button size="sm" variant="soft" onClick={() => http.put(`/shop/orders/${o.id}/received`)
                      .then(() => { toast.success('Đã nhận hàng', o.orderCode); loadAll(); })
                      .catch((e) => toast.error('Không xác nhận được', e.message))}>Tôi đã nhận</Button>
                  )}
                  {o.fulfillmentType === 'DELIVERY' && o.status === 'PENDING' && (
                    <Button size="sm" variant="ghost" onClick={() => {
                      if (!window.confirm(`Hủy đơn ${o.orderCode}? Shop chưa gửi hàng nên bạn hủy được.`)) return;
                      http.put(`/shop/orders/${o.id}/cancel`)
                        .then(() => { toast.success('Đã hủy đơn', o.orderCode); loadAll(); })
                        .catch((e) => toast.error('Không hủy được', e.message));
                    }}>Hủy đơn</Button>
                  )}
                  {o.status !== 'PENDING' && (
                    <button type="button" className="icon-btn" aria-label={`Khiếu nại đơn ${o.orderCode}`} title="Khiếu nại đơn hàng"
                      onClick={() => setComplaintTarget({ type: 'ORDER', id: o.id, label: `${o.orderCode} · ${o.productName}` })}><Flag size={15} /></button>
                  )}
                </div>
              ))}
            </div>
          )}

          {tab === 'payments' && (() => {
            const list = [...payments].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
            const sum = (st) => list.filter((p) => p.status === st).reduce((s, p) => s + Number(p.amount || 0), 0);
            const tone = { SUCCESS: 'badge-ok', PENDING: 'badge-warn', FAILED: 'badge-danger', REFUNDED: 'badge-info' };
            return (
              <div className="card card-pad stack">
                <h2 className="h3">Lịch sử thanh toán</h2>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 12 }}>
                  {[['Đã thanh toán', sum('SUCCESS')], ['Chưa thanh toán', sum('PENDING')], ['Đã hoàn tiền', sum('REFUNDED')]].map(([l, v]) => (
                    <div key={l} className="card" style={{ padding: 14 }}>
                      <p className="muted small">{l}</p>
                      <strong style={{ fontSize: 18, fontVariantNumeric: 'tabular-nums' }}>{formatVnd(v)}</strong>
                    </div>
                  ))}
                </div>
                {list.length === 0 ? <EmptyState icon={CreditCard} title="Chưa có giao dịch">Mỗi lần đặt sân sẽ tạo một giao dịch thanh toán tương ứng.</EmptyState> : list.map((p) => {
                  const b = bookings.find((x) => Number(x.id) === Number(p.bookingId));
                  return (
                    <div key={p.id} className="rule-row" style={{ flexWrap: 'wrap' }}>
                      <CreditCard size={20} className="text-brand" />
                      <div style={{ flex: 1, minWidth: 200 }}>
                        <strong>{b ? `${b.venueName} · ${b.timeSlot}` : `Lịch đặt #${p.bookingId}`}</strong>
                        <p className="muted" style={{ fontSize: 12.5 }}>{p.transactionCode} · {PAY_METHOD[p.paymentMethod] || p.paymentMethod}{b ? ` · ${new Date(b.bookingDate).toLocaleDateString('vi-VN')}` : ''} · {timeAgo(p.createdAt)}</p>
                      </div>
                      <span className={`badge ${tone[p.status] || ''}`}>{PAY_STATUS[p.status] || p.status}</span>
                      <strong style={{ color: 'var(--brand-700)', fontVariantNumeric: 'tabular-nums' }}>{formatVnd(p.amount)}</strong>
                      {b && p.status === 'PENDING' && b.status !== 'CANCELLED' && (
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setTab('bookings'); navigate('/my-bookings', { replace: true }); }}>Xem lịch đặt</button>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })()}

          {tab === 'favorites' && (
            <div className="card card-pad stack">
              <h2 className="h3">Sân yêu thích</h2>
              {favoriteIds.length === 0 ? <EmptyState icon={Heart} title="Chưa lưu sân nào" action={<Link to="/venues" className="btn btn-primary">Khám phá sân</Link>}>Chạm biểu tượng trái tim ở thẻ sân để lưu lại.</EmptyState> : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
                  {favoriteIds.map((id) => {
                    const v = venues.find((x) => Number(x.id) === Number(id));
                    return (
                      <article key={id} className="card card-hover" style={{ overflow: 'hidden' }}>
                        <div className="media" style={{ height: 120 }}>{v?.imageUrl && <img src={v.imageUrl} alt="" />}</div>
                        <div style={{ padding: 14 }}>
                          <strong>{v?.name || 'Sân không còn hiển thị'}</strong>
                          <p className="muted" style={{ fontSize: 12.5 }}>{v?.address}</p>
                          <div className="row" style={{ '--row-gap': '8px', marginTop: 10 }}>
                            {v && <Link to={`/venues/${v.id}`} className="btn btn-primary btn-sm">Đặt sân</Link>}
                            <Button size="sm" variant="ghost" onClick={() => unfavorite(id)}>Bỏ lưu</Button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'complaints' && (
            <div className="card card-pad stack">
              <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <h2 className="h3">Khiếu nại của tôi</h2>
                  <p className="muted" style={{ fontSize: 13 }}>Gửi từ nút “Khiếu nại” ở lịch đặt, đơn hàng, trang sân hoặc giải đấu. Kết quả được báo qua chuông thông báo.</p>
                </div>
                <Button size="sm" variant="soft" icon={Plus} onClick={() => setComplaintTarget({ type: 'OTHER', id: null, label: 'Vấn đề chung về dịch vụ' })}>Khiếu nại khác</Button>
              </div>
              {complaints.length === 0 ? <EmptyState icon={Flag} title="Chưa có khiếu nại">Mong mọi trận đấu của bạn đều suôn sẻ!</EmptyState> : complaints.map((c) => {
                const [label, tone] = COMPLAINT_STATUS[c.status] || [c.status, ''];
                return (
                  <div key={c.id} className="rule-row" style={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
                    <Flag size={20} className="text-brand" />
                    <div style={{ flex: 1, minWidth: 220 }}>
                      <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}><strong>{c.subject}</strong><span className={`badge ${tone}`}>{label}</span></div>
                      <p className="muted" style={{ fontSize: 12.5 }}>{c.code} · {COMPLAINT_TARGET[c.targetType]}: {c.targetLabel} · {timeAgo(c.createdAt)}</p>
                      <p style={{ fontSize: 13.5, marginTop: 4 }}>{c.content}</p>
                      {c.resolution && <div className="review-reply"><small>Phản hồi của quản trị viên{c.handledAt ? ` · ${timeAgo(c.handledAt)}` : ''}</small>{c.resolution}</div>}
                      <ComplaintConversation complaint={c} side="REPORTER" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'security' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))', gap: 20, alignItems: 'start' }}>
              <form className="card card-pad stack" onSubmit={saveProfile}>
                <h2 className="h3">Thông tin cá nhân</h2>
                <Alert tone="danger">{formError}</Alert>
                <Field label="Họ và tên" htmlFor="p-name"><input id="p-name" className="control" autoComplete="name" maxLength={100} value={profile.fullName || ''} onChange={(e) => setProfile({ ...profile, fullName: e.target.value })} required /></Field>
                <Field label="Email" htmlFor="p-email"><input id="p-email" type="email" className="control" value={profile.email || ''} onChange={(e) => setProfile({ ...profile, email: e.target.value })} required /></Field>
                <Field label="Số điện thoại" htmlFor="p-phone" hint="Dùng để điền sẵn khi đặt sân"><input id="p-phone" type="tel" maxLength={13} className="control" value={profile.phone || ''} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} /></Field>
                <Button type="submit">Lưu thay đổi</Button>
              </form>
              <form className="card card-pad stack" onSubmit={changePassword}>
                <h2 className="h3">Đổi mật khẩu</h2>
                <Field label="Mật khẩu hiện tại" htmlFor="p-cur"><input id="p-cur" type="password" className="control" autoComplete="current-password" value={pwd.currentPassword} onChange={(e) => setPwd({ ...pwd, currentPassword: e.target.value })} required /></Field>
                <Field label="Mật khẩu mới" htmlFor="p-new" hint="6–72 ký tự"><input id="p-new" type="password" className="control" autoComplete="new-password" value={pwd.newPassword} onChange={(e) => setPwd({ ...pwd, newPassword: e.target.value })} required /></Field>
                <Button type="submit" variant="soft">Cập nhật mật khẩu</Button>
                <Link to="/forgot-password" className="muted" style={{ fontSize: 13 }}>Quên mật khẩu hiện tại?</Link>
              </form>
            </div>
          )}
        </>
      )}

      <BookingQrDialog booking={qrBooking} onClose={() => setQrBooking(null)} />
      <TransferDialog open={Boolean(payOrder)} orderId={payOrder} onClose={() => { setPayOrder(null); loadAll(); }} onChanged={loadAll} />
      <TransferDialog open={Boolean(payBooking)} bookingId={payBooking?.id} onClose={() => { setPayBooking(null); loadAll(); }} onChanged={loadAll} />
      <ComplaintDialog target={complaintTarget} onClose={() => setComplaintTarget(null)} onSent={() => { loadAll(); setTab('complaints'); if (pathname !== '/profile') navigate('/profile', { replace: true }); }} />

      <Modal open={Boolean(cancelTarget)} onClose={() => setCancelTarget(null)} title="Hủy lịch đặt sân?"
        footer={<><Button variant="ghost" onClick={() => setCancelTarget(null)}>Giữ lịch</Button><Button variant="danger" loading={busy} onClick={doCancel}>Xác nhận hủy</Button></>}>
        {cancelTarget && (
          <div className="stack" style={{ '--stack-gap': '10px' }}>
            <p><strong>{cancelTarget.venueName}</strong> · {cancelTarget.timeSlot} ngày {new Date(cancelTarget.bookingDate).toLocaleDateString('vi-VN')}</p>
            {cancelTarget.voucherCode && <Alert tone="ok">Voucher {cancelTarget.voucherCode} sẽ được hoàn lại vào ví nếu còn hạn.</Alert>}
            {cancelTarget.paidAmount > 0 && <Alert tone="info">Bạn đã trả {formatVnd(cancelTarget.paidAmount)}. Chủ sân sẽ hoàn lại khoản này và bạn nhận thông báo khi đã hoàn.</Alert>}
            {cancelTarget.paymentStage === 'TRANSFER_CLAIMED' && <Alert tone="warn">Bạn đã báo chuyển cọc nhưng chủ sân chưa xác nhận. Nếu tiền đã trừ, hãy liên hệ sân {cancelTarget.venuePhone || ''} để được hoàn.</Alert>}
            {cancelTarget.seriesCode && <Alert tone="info">Đây là một buổi trong lịch cố định. Chỉ buổi này bị hủy, các tuần khác vẫn giữ nguyên.</Alert>}
            <ReasonField label="Lý do hủy" hint="Không bắt buộc — chủ sân sẽ đọc được lời nhắn này." value={cancelReason} onChange={setCancelReason}
              suggestions={CANCEL_REASONS} maxLength={200} placeholder="Viết lý do của bạn, VD: Đội bạn báo hủy, xin lỗi sân nhé." />
          </div>
        )}
      </Modal>

      <Modal open={Boolean(noteTarget)} onClose={() => setNoteTarget(null)} title="Ghi chú cho chủ sân"
        footer={<><Button variant="ghost" onClick={() => setNoteTarget(null)}>Đóng</Button><Button loading={busy} onClick={saveNote}>Lưu ghi chú</Button></>}>
        {noteTarget && (
          <div className="stack" style={{ '--stack-gap': '10px' }}>
            <p><strong>{noteTarget.venueName}</strong> · {noteTarget.timeSlot} ngày {new Date(noteTarget.bookingDate).toLocaleDateString('vi-VN')}</p>
            <ReasonField label="Nội dung" value={noteText} onChange={setNoteText} maxLength={500} rows={4}
              suggestions={['Cần mượn bóng', 'Cần thuê áo bib', 'Sẽ đến muộn 10–15 phút', 'Xuất hóa đơn công ty']}
              placeholder="Yêu cầu, lời nhắn cho sân..." hint="Chủ sân nhận thông báo mỗi khi bạn đổi ghi chú. Để trống rồi lưu để xóa." />
          </div>
        )}
      </Modal>

      <Modal open={Boolean(reviewBooking)} onClose={() => setReviewBooking(null)} title={`Đánh giá ${reviewBooking?.venueName || ''}`}
        footer={<><Button variant="ghost" onClick={() => setReviewBooking(null)}>Đóng</Button><Button loading={busy} onClick={submitReview}>Gửi đánh giá</Button></>}>
        <div className="stack">
          <div className="row" style={{ '--row-gap': '4px' }} role="radiogroup" aria-label="Số sao">
            {[1, 2, 3, 4, 5].map((s) => (
              <button key={s} type="button" role="radio" aria-checked={reviewForm.rating === s} onClick={() => setReviewForm({ ...reviewForm, rating: s })} style={{ background: 'none', border: 0, cursor: 'pointer', color: s <= reviewForm.rating ? '#f59e0b' : 'var(--line-strong)' }} aria-label={`${s} sao`}>
                <Star size={30} fill="currentColor" />
              </button>
            ))}
          </div>
          <Field label="Nhận xét" htmlFor="rv-c" hint="Chất lượng sân, vệ sinh, thái độ phục vụ..."><textarea id="rv-c" rows={4} maxLength={1000} className="control" value={reviewForm.comment} onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })} /></Field>
        </div>
      </Modal>
    </section>
  );
}
