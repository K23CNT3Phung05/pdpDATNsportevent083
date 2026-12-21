// Chi tiết sân: ảnh, giá theo khung giờ, chọn ngày giờ và sân con, áp voucher, đặt sân, đánh giá, kèo đang mở
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, BadgePercent, CalendarDays, Check, CheckCircle2, Clock3, Coins, CupSoda, Flag, MapPin,
  Phone, ShieldCheck, Star, Tag, Ticket, UserRound, Users, Wallet, X,
} from 'lucide-react';
import { Alert, Button, EmptyState, Field, Modal, Reveal, Skeleton, formatVnd, timeAgo, useToast } from '../../components/ui';
import ComplaintDialog from '../../components/ComplaintDialog';
import ContactButtons from '../../components/ContactButtons';
import TransferDialog from '../../components/TransferDialog';
import { useSite } from '../../utils/site';
import { VenueMapButton } from '../../components/maps';
import { useAuth } from '../../context/AuthContext';
import { http } from '../../services/http';
import { isName, isPhone } from '../../utils/inputGuard';
import { venueImage, venueImageFallback } from '../../utils/sportImages';
import { ymd } from '../../utils/date';

const DAY_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

function nextDays(count = 14) {
  const today = new Date();
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    return { iso: ymd(d), dow: d.getDay(), day: d.getDate(), month: d.getMonth() + 1, label: i === 0 ? 'Hôm nay' : i === 1 ? 'Ngày mai' : `Th${d.getMonth() + 1}` };
  });
}

const ticketValue = (v) => (v.discountType === 'PERCENT' ? `${Math.round(v.discountValue)}%` : `${Math.round(v.discountValue / 1000)}K`);

function VoucherTicket({ v, picked, disabled, reason, onClick }) {
  return (
    <button type="button" className={`ticket${picked ? ' is-picked' : ''}${disabled ? ' is-off' : ''}`} onClick={onClick} disabled={disabled} style={{ textAlign: 'left', cursor: disabled ? 'not-allowed' : 'pointer', width: '100%' }}>
      <span className="ticket-left"><strong>{ticketValue(v)}</strong><small>GIẢM</small></span>
      <span className="ticket-body">
        <strong>{v.title}</strong>
        <p>{v.description}</p>
        <span className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
          <span className="ticket-code">{v.code}</span>
          <small className="muted">HSD {new Date(v.expiresAt).toLocaleDateString('vi-VN')}</small>
        </span>
        {reason && <small style={{ color: 'var(--warn)', fontWeight: 600 }}>{reason}</small>}
      </span>
    </button>
  );
}

export default function VenueDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user, isAuthenticated: signedIn, viewOnly, roleLabel } = useAuth();
  // Owners, organizers and admins see this page as a preview of what customers see: they never book or redeem here.
  const ownerPreview = viewOnly;
  const isAuthenticated = signedIn && !ownerPreview;

  const [venue, setVenue] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [reviews, setReviews] = useState([]);
  const [menu, setMenu] = useState([]);

  const days = useMemo(() => nextDays(14), []);
  const [searchParams] = useSearchParams();
  const [date, setDate] = useState(() => {
    const wanted = searchParams.get('date');
    return days.some((d) => d.iso === wanted) ? wanted : days[0].iso;
  });
  const [pricing, setPricing] = useState(null);
  const [slot, setSlot] = useState('');
  const [qty, setQty] = useState({});

  const [vouchers, setVouchers] = useState([]);
  const [voucherCode, setVoucherCode] = useState('');
  const [voucherOpen, setVoucherOpen] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [quote, setQuote] = useState(null);
  const [quoting, setQuoting] = useState(false);

  const [form, setForm] = useState({ name: '', phone: '', note: '', payment: 'CASH' });
  const [repeatWeeks, setRepeatWeeks] = useState(1);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [report, setReport] = useState(null);
  const [court, setCourt] = useState(0); // 0 = let the system pick the first free court
  const [transferFor, setTransferFor] = useState(null);
  const site = useSite();
  const holdMinutes = site.holdMinutes || 10;
  const cancelHours = site.cancelBeforeHours || 3;
  const bookRef = useRef(null);
  const { state: navState } = useLocation();
  // "Đặt sân cho kèo" from the pickup page: ?pickup=ID&slot=HH:mm pre-selects the time; the booking is then attached to that game.
  const pickupId = searchParams.get('pickup');
  const wantedStart = searchParams.get('slot');
  const rebookSlot = navState?.rebook?.timeSlot;
  const [pickupGame, setPickupGame] = useState(null);
  const [venueGames, setVenueGames] = useState([]);

  useEffect(() => {
    if (!pickupId || !isAuthenticated) { setPickupGame(null); return; }
    http.get(`/pickups/${pickupId}`).then((g) => setPickupGame(g?.host && !g.hasCourt && g.status !== 'CANCELLED' ? g : null)).catch(() => setPickupGame(null));
  }, [pickupId, isAuthenticated]);
  useEffect(() => {
    http.get(`/pickups?venueId=${id}&openOnly=true`, { auth: signedIn })
      .then((d) => setVenueGames(Array.isArray(d) ? d : []))
      .catch(() => setVenueGames([]));
  }, [id, signedIn]);

  useEffect(() => {
    let alive = true;
    setVenue(null);
    setLoadError('');
    http.get(`/venues/${id}`, { auth: false })
      .then((v) => {
        if (!alive) return;
        setVenue(v);
        // A venue that holds slots with a deposit takes bookings by transfer only.
        if (v?.depositPercent > 0) setForm((f) => ({ ...f, payment: 'BANK_TRANSFER' }));
      })
      .catch((e) => { if (alive) setLoadError(e.message); });
    http.get(`/reviews/venues/${id}`, { auth: false }).then((r) => alive && setReviews(Array.isArray(r) ? r : [])).catch(() => {});
    http.get('/shop/products', { auth: false })
      .then((items) => alive && setMenu((Array.isArray(items) ? items : []).filter((p) => p.fulfillmentType === 'ON_SITE' && String(p.venueId) === String(id) && p.stockQuantity > 0)))
      .catch(() => {});
    return () => { alive = false; };
  }, [id]);

  useEffect(() => {
    if (!isAuthenticated) return;
    setForm((f) => ({ ...f, name: f.name || user?.fullName || '' }));
    // The session only keeps name/email; the phone number comes from the profile.
    http.get('/user/me').then((res) => {
      const me = res?.data ?? res;
      setForm((f) => ({ ...f, name: f.name || me?.fullName || '', phone: f.phone || me?.phone || '' }));
    }).catch(() => {});
  }, [isAuthenticated]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadPricing = () => {
    setPricing(null);
    return http.get(`/pricing/venues/${id}?date=${date}`, { auth: false })
      .then(setPricing)
      .catch((e) => { setPricing({ slots: [], rules: [] }); if (e.status !== 404) toast.error('Không tải được bảng giá', e.message); });
  };
  useEffect(() => { setSlot(''); loadPricing(); }, [id, date]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setCourt(0); }, [slot, date]);

  // Live availability: re-read the day's slots every 15 s (and when the tab comes back) without the loading skeleton,
  // so a slot another customer just booked turns "Đã kín" here and cannot be picked.
  const slotRef = useRef(slot);
  slotRef.current = slot;
  const courtRef = useRef(court);
  courtRef.current = court;
  useEffect(() => {
    let alive = true;
    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      http.get(`/pricing/venues/${id}?date=${date}`, { auth: false }).then((p) => {
        if (!alive || !p?.slots) return;
        setPricing(p);
        const mine = p.slots.find((s) => s.slot === slotRef.current);
        if (slotRef.current && (!mine || mine.booked || mine.past)) {
          setSlot('');
          setError(`Khung ${slotRef.current} vừa có khách khác đặt. Vui lòng chọn khung giờ khác.`);
        } else if (mine && courtRef.current && !mine.freeCourts?.includes(courtRef.current)) {
          setCourt(0);
          setError('Sân con bạn chọn vừa có người đặt, hệ thống sẽ tự xếp sân còn trống.');
        }
      }).catch(() => {});
    };
    const t = setInterval(refresh, 15000);
    document.addEventListener('visibilitychange', refresh);
    return () => { alive = false; clearInterval(t); document.removeEventListener('visibilitychange', refresh); };
  }, [id, date]);
  // "Đặt lại" from the booking history pre-selects the same slot when it is still free on the chosen day.
  useEffect(() => {
    if (!rebookSlot || !pricing?.slots) return;
    const same = pricing.slots.find((s) => s.slot === rebookSlot && !s.booked && !s.past);
    if (same) setSlot(same.slot);
  }, [pricing, rebookSlot]);
  // The pickup game's start time picks the matching slot once, on the game's day.
  const pickedForGame = useRef(false);
  useEffect(() => {
    if (!wantedStart || pickedForGame.current || !pricing?.slots) return;
    pickedForGame.current = true;
    const match = pricing.slots.find((s) => s.slot.startsWith(wantedStart));
    if (match && !match.booked && !match.past) setSlot(match.slot);
    else if (match) setError(`Khung ${match.slot} của kèo đã kín. Chọn khung khác — giờ kèo sẽ cập nhật theo lịch bạn đặt.`);
  }, [pricing, wantedStart]);

  const loadVouchers = () => {
    if (!isAuthenticated) { setVouchers([]); return; }
    http.get('/loyalty/vouchers').then((list) => setVouchers(Array.isArray(list) ? list : [])).catch(() => setVouchers([]));
  };
  useEffect(loadVouchers, [isAuthenticated]); // eslint-disable-line react-hooks/exhaustive-deps

  const shopTotal = menu.reduce((sum, p) => sum + Number(p.price || 0) * Number(qty[p.id] || 0), 0);
  const selected = pricing?.slots?.find((s) => s.slot === slot);

  // Server-side quote: the price the booking will really be charged.
  useEffect(() => {
    if (!slot) { setQuote(null); return undefined; }
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      setQuoting(true);
      const params = new URLSearchParams({ venueId: id, date, slot, shopTotal: String(shopTotal) });
      if (voucherCode) params.set('voucherCode', voucherCode);
      http.get(`/pricing/quote?${params}`, { signal: ctrl.signal })
        .then(setQuote)
        .catch((e) => { if (e.name !== 'AbortError') setQuote(null); })
        .finally(() => setQuoting(false));
    }, 180);
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, [id, date, slot, voucherCode, shopTotal]);

  const weekendRule = pricing?.rules?.find((r) => r.days?.length && r.days.every((d) => d >= 6));
  const courtForVoucher = quote?.courtPrice ?? selected?.finalPrice ?? 0;

  const voucherReason = (v) => {
    if (!slot) return 'Chọn khung giờ để kiểm tra điều kiện';
    if (courtForVoucher < (v.minSpend || 0)) return `Cần đơn sân từ ${formatVnd(v.minSpend)}`;
    return '';
  };

  const setField = (k) => (e) => { setForm((f) => ({ ...f, [k]: e.target.value })); setError(''); };

  // CN: Dat san: gui khung gio, san con, voucher len /api/bookings
  const submit = async (e) => {
    e.preventDefault();
    if (ownerPreview) return;
    if (!isAuthenticated) { navigate('/login', { state: { from: `/venues/${id}` } }); return; }
    if (!slot) { setError('Vui lòng chọn một khung giờ còn trống.'); return; }
    if (!isName(form.name) || !isPhone(form.phone)) { setError('Vui lòng nhập họ tên (chỉ chữ cái) và số điện thoại hợp lệ (10–11 số, bắt đầu bằng 0).'); return; }
    if (voucherCode && quote && !quote.voucherApplied) { setError(quote.voucherMessage || 'Mã giảm giá chưa áp dụng được cho lịch này.'); return; }
    setSubmitting(true);
    try {
      const recurring = repeatWeeks > 1;
      const created = await http.post(recurring ? '/bookings/recurring' : '/bookings', {
        venueId: Number(id),
        bookingDate: date,
        timeSlot: slot,
        customerName: form.name.trim(),
        customerPhone: form.phone.trim(),
        customerEmail: user?.email || '',
        note: form.note.trim(),
        paymentMethod: form.payment,
        voucherCode: voucherCode || null,
        shopItems: menu.filter((p) => Number(qty[p.id] || 0) > 0).map((p) => ({ productId: p.id, quantity: Number(qty[p.id]) })),
        repeatWeeks: recurring ? repeatWeeks : null,
        courtNo: court || null,
      });
      const list = Array.isArray(created) ? created : [created];
      const first = list[0];
      if (pickupGame && first?.id) {
        try {
          await http.post(`/pickups/${pickupGame.id}/attach`, { bookingId: first.id });
          toast.success('Đã chốt sân cho kèo', 'Người trong kèo đã nhận thông báo.');
          setPickupGame(null);
        } catch (attachErr) {
          toast.error('Đặt sân xong nhưng chưa gắn được vào kèo', `${attachErr.message} — vào Ghép kèo và bấm "Chốt sân" để gắn lại.`);
        }
      }
      if (first?.paymentStage === 'AWAITING_TRANSFER') {
        // Held, not confirmed yet: go straight to the VietQR transfer.
        setTransferFor(first.id);
        toast.success(`Đang giữ chỗ ${holdMinutes} phút`, 'Chuyển khoản theo mã VietQR để xác nhận lịch.');
      } else {
        setResult({ booking: first, series: list, pointsPreview: quote?.pointsPreview || 0 });
      }
      setRepeatWeeks(1);
      setSlot('');
      setQty({});
      setVoucherCode('');
      loadPricing();
      loadVouchers();
    } catch (err) {
      setError(err.message);
      if (err.status === 409) { setSlot(''); loadPricing(); }
    } finally {
      setSubmitting(false);
    }
  };

  if (loadError) {
    return (
      <section className="container page">
        <div className="card card-pad">
          <EmptyState icon={MapPin} title="Không tìm thấy sân" action={<Link to="/venues" className="btn btn-primary">Xem danh sách sân</Link>}>{loadError}</EmptyState>
        </div>
      </section>
    );
  }

  if (!venue) {
    return (
      <section className="container page">
        <Skeleton height={320} radius={28} />
        <div className="vd-layout">
          <div className="stack"><Skeleton height={160} radius={20} /><Skeleton height={220} radius={20} /></div>
          <Skeleton height={520} radius={20} />
        </div>
      </section>
    );
  }


  return (
    <section className="container page">
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/venues'))} style={{ marginBottom: 14 }}>
        <ArrowLeft size={16} /> Quay lại
      </button>

      <Reveal className="vd-hero">
        <img src={venueImage(venue, 1400)} alt={venue.name} onError={venueImageFallback(venue, 1400)} />
        <div className="vd-hero-info">
          <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
            <span className="badge">{venue.sportName}</span>
            {venue.badge && <span className="badge">{venue.badge}</span>}
            <span className="badge"><Star size={13} fill="currentColor" /> {Number(venue.reviews) > 0 ? `${Number(venue.rating).toFixed(1)} · ${venue.reviews} đánh giá` : 'Chưa có đánh giá'}</span>
          </div>
          <h1 className="h1">{venue.name}</h1>
          <p style={{ opacity: .9, display: 'flex', gap: 6, alignItems: 'center', marginTop: 6 }}><MapPin size={16} /> {venue.address}</p>
        </div>
      </Reveal>

      <div className="vd-layout">
        <div className="stack" style={{ '--stack-gap': '20px' }}>
          <Reveal className="card card-pad" delay={40}>
            <div className="row-between" style={{ flexWrap: 'wrap' }}>
              <div>
                <span className="muted" style={{ fontSize: 13 }}>Giá niêm yết</span>
                <p style={{ fontSize: 26, fontWeight: 800, letterSpacing: '-.02em' }}>{formatVnd(venue.pricePerHour)}<small className="muted" style={{ fontSize: 14, fontWeight: 600 }}>/giờ</small></p>
                {pricing?.slots?.length > 0 && pricing.minPrice !== pricing.maxPrice && (
                  <p className="muted" style={{ fontSize: 13 }}>Ngày đã chọn: {formatVnd(pricing.minPrice)} – {formatVnd(pricing.maxPrice)} / ca</p>
                )}
              </div>
              <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
                <VenueMapButton venue={venue} size="md" label />
                <button type="button" className="btn btn-primary hide-desktop" onClick={() => bookRef.current?.scrollIntoView({ behavior: 'smooth' })}><CalendarDays size={16} /> Đặt sân</button>
              </div>
            </div>
            <p className="lead" style={{ marginTop: 16, fontSize: 15 }}>{venue.description || 'Cơ sở thể thao nhận đặt lịch trực tuyến trên SportEvent.'}</p>
            {(venue.courtType || venue.surface) && (
              <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap', marginTop: 12 }}>
                {venue.courtType && <span className="badge badge-info">{venue.courtType}</span>}
                {venue.surface && <span className="badge badge-info">Mặt sân: {venue.surface}</span>}
              </div>
            )}
            {venue.amenities?.length > 0 && (
              <div style={{ marginTop: 14 }}>
                <strong style={{ fontSize: 14 }}>Tiện ích</strong>
                <ul className="amenity-list">{venue.amenities.map((a) => <li key={a}><Check size={14} /> {a}</li>)}</ul>
              </div>
            )}
            {venue.cancellationPolicy && (
              <div className="policy-box"><ShieldCheck size={16} /><div><strong>Chính sách hủy lịch</strong><p>{venue.cancellationPolicy}</p></div></div>
            )}
            {(venue.courts?.length > 1 || venue.contactPhone || venue.acceptsTransfer) && (
              <div className="venue-facts">
                {venue.courts?.length > 1 && <div><strong>{venue.courts.length} sân con</strong><span>{venue.courts.join(' · ')}</span></div>}
                {venue.acceptsTransfer && (
                  <div><strong>{venue.depositPercent > 0 ? `Cọc ${venue.depositPercent}% giữ chỗ` : 'Nhận chuyển khoản'}</strong>
                    <span>{venue.depositPercent > 0 ? `Chuyển cọc bằng VietQR trong ${holdMinutes} phút, phần còn lại trả tại sân.` : 'Trả tại sân hoặc chuyển khoản VietQR khi đặt.'}</span></div>
                )}
                {venue.contactPhone && <div><strong>Liên hệ sân</strong><ContactButtons phone={venue.contactPhone} /></div>}
              </div>
            )}
            <div className="row-between" style={{ marginTop: 10, flexWrap: 'wrap', gap: 8 }}>
              {venue.ownerName ? <p className="muted" style={{ fontSize: 13.5, display: 'flex', gap: 6, alignItems: 'center' }}><UserRound size={15} /> Chủ sân: {venue.ownerName}</p> : <span />}
              {isAuthenticated && <button type="button" className="link-btn muted" style={{ fontSize: 13 }} onClick={() => setReport({ type: 'VENUE', id: venue.id, label: venue.name })}><Flag size={13} style={{ verticalAlign: -2 }} /> Báo cáo sân</button>}
            </div>
          </Reveal>

          <Reveal className="card card-pad" delay={80}>
            <div className="row" style={{ marginBottom: 6 }}><BadgePercent size={20} className="text-brand" /><h2 className="h3">Bảng giá theo khung giờ</h2></div>
            <p className="muted" style={{ fontSize: 13.5, marginBottom: 14 }}>Giá mỗi ca được tính tự động theo ngày và giờ bạn chọn. Nhiều ưu đãi trùng nhau sẽ được cộng dồn.</p>
            {!pricing ? (
              <div className="stack" style={{ '--stack-gap': '8px' }}>{[0, 1, 2].map((i) => <Skeleton key={i} height={56} radius={14} />)}</div>
            ) : pricing.rules.length === 0 ? (
              <Alert tone="info">Sân áp dụng một mức giá cho mọi khung giờ.</Alert>
            ) : (
              <div className="stack" style={{ '--stack-gap': '8px' }}>
                {pricing.rules.map((r) => (
                  <div key={r.id} className="rule-row">
                    <span className={`rule-pct${r.percent > 0 ? ' is-up' : ''}`}>{r.percent > 0 ? '+' : ''}{r.percent}%</span>
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ fontSize: 14.5 }}>{r.name}</strong>
                      <p className="muted" style={{ fontSize: 12.5 }}>{r.summary}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Reveal>

          {!ownerPreview && (
            <Reveal className="card card-pad" delay={100}>
              <div className="row-between" style={{ marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
                <div className="row"><Users size={20} className="text-brand" /><h2 className="h3">Kèo đang tìm người tại sân này</h2></div>
                <Link className="btn btn-sm btn-soft" to={`/ghep-keo?create=1&venue=${venue.id}`}>Cáp kèo tại sân này</Link>
              </div>
              {venueGames.length === 0 ? (
                <p className="muted" style={{ fontSize: 14 }}>Chưa có kèo nào. Thiếu người? Mở kèo trước, đủ người rồi mới đặt sân.</p>
              ) : (
                <div className="stack" style={{ '--stack-gap': '8px' }}>
                  {venueGames.slice(0, 4).map((g) => (
                    <Link key={g.id} to={`/ghep-keo?game=${g.id}`} className="rule-row" style={{ textDecoration: 'none', color: 'inherit' }}>
                      <span className="rule-pct">{g.spotsLeft}</span>
                      <div style={{ minWidth: 0 }}>
                        <strong style={{ fontSize: 14.5 }}>{new Date(`${g.playDate}T00:00:00`).toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' })} · {g.timeSlot}</strong>
                        <p className="muted" style={{ fontSize: 12.5 }}>
                          Còn {g.spotsLeft} chỗ · {g.level} · {Number(g.pricePerPlayer) > 0 ? `${formatVnd(g.pricePerPlayer)}/người` : 'miễn phí'} · {g.hasCourt ? 'đã đặt sân' : 'chưa chốt sân'}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </Reveal>
          )}

          <Reveal className="card card-pad" delay={120}>
            <div className="row-between" style={{ marginBottom: 14 }}>
              <h2 className="h3">Đánh giá từ khách đã chơi</h2>
              {reviews.length > 0 && <span className="badge badge-warn"><Star size={13} fill="currentColor" /> {Number(venue.rating || 0).toFixed(1)}</span>}
            </div>
            {reviews.length === 0 ? (
              <p className="muted" style={{ fontSize: 14 }}>Chưa có đánh giá. Khách hoàn thành lịch đặt có thể đánh giá trong trang tài khoản.</p>
            ) : (
              <div className="stack" style={{ '--stack-gap': '10px' }}>
                {reviews.slice(0, 6).map((r) => (
                  <article key={r.id} style={{ padding: 14, borderRadius: 14, background: 'var(--surface-2)' }}>
                    <div className="row-between">
                      <strong style={{ fontSize: 14 }}>{r.reviewerName}</strong>
                      <span style={{ color: '#f59e0b', letterSpacing: 1 }} aria-label={`${r.rating}/5`}>{'★'.repeat(r.rating)}<span style={{ color: 'var(--line-strong)' }}>{'★'.repeat(5 - r.rating)}</span></span>
                    </div>
                    <p style={{ fontSize: 14, marginTop: 6, color: 'var(--ink-2)' }}>{r.comment || 'Khách hài lòng với trải nghiệm tại sân.'}</p>
                    {r.ownerReply && <div className="review-reply"><small>Phản hồi của chủ sân{r.ownerRepliedAt ? ` · ${timeAgo(r.ownerRepliedAt)}` : ''}</small>{r.ownerReply}</div>}
                    {isAuthenticated && (
                      <button type="button" className="link-btn muted" style={{ fontSize: 12, marginTop: 6 }} onClick={() => setReport({ type: 'REVIEW', id: r.id, label: `Đánh giá của ${r.reviewerName}` })}>
                        <Flag size={12} style={{ verticalAlign: -2 }} /> Báo cáo vi phạm
                      </button>
                    )}
                  </article>
                ))}
              </div>
            )}
          </Reveal>
        </div>

        <aside className="vd-book" ref={bookRef}>
          <Reveal className="card card-pad" delay={60}>
            <form onSubmit={submit} className="stack" style={{ '--stack-gap': '18px' }} noValidate>
              {pickupGame && (
                <Alert tone="info">
                  <strong>Đang đặt sân cho kèo {pickupGame.sportName}</strong> ({pickupGame.timeSlot}, {new Date(`${pickupGame.playDate}T00:00:00`).toLocaleDateString('vi-VN')}).
                  Đặt xong, lịch sẽ tự chốt vào kèo và báo cho {pickupGame.acceptedPlayers > 0 ? `${pickupGame.acceptedPlayers} người đã nhận` : 'người tham gia'}.
                  {pickupGame.playDate !== date && <> Kèo hẹn ngày khác ngày bạn đang xem — giờ kèo sẽ đổi theo lịch bạn đặt.</>}
                </Alert>
              )}
              <div>
                <div className="row-between" style={{ marginBottom: 10 }}>
                  <strong style={{ fontSize: 15 }}><CalendarDays size={16} style={{ verticalAlign: -3 }} /> Chọn ngày</strong>
                  {weekendRule && <span className="badge badge-ok">{weekendRule.name} {weekendRule.percent}%</span>}
                </div>
                <div className="date-strip" role="group" aria-label="Chọn ngày">
                  {days.map((d) => {
                    const weekend = d.dow === 0 || d.dow === 6;
                    return (
                      <button key={d.iso} type="button" className={`date-pill${weekend ? ' is-weekend' : ''}`} aria-pressed={date === d.iso} onClick={() => setDate(d.iso)}>
                        {weekend && weekendRule && weekendRule.percent < 0 && <span className="dot" />}
                        <small>{DAY_SHORT[d.dow]}</small>
                        <strong>{d.day}</strong>
                        <em>{d.label}</em>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <strong style={{ fontSize: 15, display: 'block', marginBottom: 10 }}><Clock3 size={16} style={{ verticalAlign: -3 }} /> Chọn khung giờ</strong>
                {!pricing ? (
                  <div className="slot-grid">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} height={62} radius={14} />)}</div>
                ) : pricing.slots.length === 0 ? (
                  <Alert tone="warn">Sân chưa mở khung giờ cho ngày này.</Alert>
                ) : (
                  <>
                    <div className="slot-grid">
                      {pricing.slots.map((s) => {
                        const off = s.booked || s.past;
                        return (
                          <button key={s.slot} type="button" className="slot" disabled={off} aria-pressed={slot === s.slot} onClick={() => setSlot(s.slot)} title={s.rules.join(', ')}>
                            {!off && s.percent !== 0 && <span className={`slot-tag${s.percent > 0 ? ' is-up' : ''}`}>{s.percent > 0 ? '+' : ''}{s.percent}%</span>}
                            <b>{s.slot}</b>
                            {off ? <span>{s.past ? 'Đã qua' : s.blocked ? 'Tạm khóa' : 'Đã kín'}</span> : (
                              <>
                                <span>{formatVnd(s.finalPrice)}</span>
                                {s.finalPrice !== s.basePrice && <s>{formatVnd(s.basePrice)}</s>}
                                {s.courts > 1 && <em className="slot-left">Còn {s.freeCourts?.length}/{s.courts} sân</em>}
                              </>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    {selected && selected.courts > 1 && (
                      <div className="court-pick">
                        <span className="field-label">Chọn sân con</span>
                        <div className="court-chips" role="group" aria-label="Chọn sân con">
                          <button type="button" className="court-chip" aria-pressed={court === 0} onClick={() => setCourt(0)}>Tự xếp sân trống</button>
                          {(venue.courts || []).map((name, i) => {
                            const no = i + 1;
                            const free = selected.freeCourts?.includes(no);
                            return (
                              <button key={name} type="button" className="court-chip" disabled={!free} aria-pressed={court === no}
                                onClick={() => setCourt(no)} title={free ? `Đặt ${name}` : `${name} đã có người đặt`}>
                                {name}{!free && <small> · kín</small>}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    <div className="slot-legend" style={{ marginTop: 10 }}>
                      <span><i style={{ background: 'var(--lime)' }} />Giờ ưu đãi</span>
                      <span><i style={{ background: '#fde7c7' }} />Giờ cao điểm</span>
                      <span><i style={{ background: 'var(--surface-2)', border: '1px solid var(--line-strong)' }} />Hết chỗ / tạm khóa</span>
                    </div>
                  </>
                )}
              </div>

              {menu.length > 0 && (
                <div>
                  <strong style={{ fontSize: 15, display: 'block', marginBottom: 10 }}><CupSoda size={16} style={{ verticalAlign: -3 }} /> Gọi thêm tại quầy</strong>
                  <div className="stack" style={{ '--stack-gap': '8px' }}>
                    {menu.map((p) => {
                      const n = Number(qty[p.id] || 0);
                      return (
                        <div key={p.id} className="row-between" style={{ padding: '8px 10px', border: '1px solid var(--line)', borderRadius: 12 }}>
                          <div style={{ minWidth: 0 }}>
                            <strong style={{ fontSize: 13.5 }}>{p.name}</strong>
                            <p className="muted" style={{ fontSize: 12 }}>{formatVnd(p.price)} · còn {p.stockQuantity}</p>
                          </div>
                          <div className="qty">
                            <button type="button" aria-label={`Bớt ${p.name}`} disabled={n === 0} onClick={() => setQty({ ...qty, [p.id]: n - 1 })}>−</button>
                            <span>{n}</span>
                            <button type="button" aria-label={`Thêm ${p.name}`} disabled={n >= p.stockQuantity} onClick={() => setQty({ ...qty, [p.id]: n + 1 })}>+</button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {isAuthenticated && venue.acceptsPlatformVouchers === false && (
                <p className="muted" style={{ fontSize: 13, display: 'flex', gap: 8, alignItems: 'center' }}><Ticket size={16} /> Sân này chưa tham gia chương trình ưu đãi SportEvent nên chưa dùng được voucher.</p>
              )}
              {isAuthenticated && venue.acceptsPlatformVouchers !== false && (
                <button type="button" className="row-between" onClick={() => setVoucherOpen(true)} style={{ width: '100%', padding: '12px 14px', border: '1px dashed var(--brand-400)', borderRadius: 14, background: 'var(--brand-50)', cursor: 'pointer', textAlign: 'left' }}>
                  <span className="row" style={{ '--row-gap': '10px' }}>
                    <Ticket size={18} className="text-brand" />
                    <span>
                      <strong style={{ fontSize: 14, display: 'block' }}>{voucherCode ? `Mã ${voucherCode}` : 'Chọn voucher giảm giá'}</strong>
                      <small className="muted">{voucherCode ? (quote?.voucherMessage || 'Đang kiểm tra...') : `${vouchers.length} voucher trong ví`}</small>
                    </span>
                  </span>
                  {voucherCode ? (
                    <span role="button" tabIndex={0} aria-label="Bỏ voucher" className="icon-btn" onClick={(e) => { e.stopPropagation(); setVoucherCode(''); }} onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); setVoucherCode(''); } }}><X size={16} /></span>
                  ) : <span className="text-brand" style={{ fontWeight: 700, fontSize: 13 }}>Chọn</span>}
                </button>
              )}

              {slot && (
                <div className="price-lines" aria-live="polite" style={{ opacity: quoting ? 0.6 : 1, transition: 'opacity 160ms' }}>
                  <div><span className="muted">Giá sân ({slot})</span><span>{formatVnd(quote?.basePrice ?? selected?.basePrice)}</span></div>
                  {quote && quote.adjustAmount !== 0 && (
                    <div className={quote.adjustAmount < 0 ? 'is-minus' : 'is-plus'}><span>{quote.rules?.join(', ') || (quote.adjustAmount < 0 ? 'Ưu đãi khung giờ' : 'Phụ thu khung giờ')}</span><span>{quote.adjustAmount > 0 ? '+' : '−'}{formatVnd(Math.abs(quote.adjustAmount))}</span></div>
                  )}
                  {quote?.voucherDiscount > 0 && <div className="is-minus"><span>Voucher {quote.voucherCode}</span><span>−{formatVnd(quote.voucherDiscount)}</span></div>}
                  {shopTotal > 0 && <div><span className="muted">Đồ uống / đồ ăn</span><span>{formatVnd(shopTotal)}</span></div>}
                  <div className="price-total"><span style={{ fontWeight: 700 }}>Tổng thanh toán</span><strong>{formatVnd(quote?.total ?? (selected?.finalPrice || 0) + shopTotal)}</strong></div>
                  {isAuthenticated && quote?.pointsPreview > 0 && (
                    <p style={{ fontSize: 12.5, color: 'var(--warn)', fontWeight: 600, display: 'flex', gap: 6, alignItems: 'center' }}><Coins size={14} /> Nhận +{quote.pointsPreview} điểm khi hoàn thành lịch</p>
                  )}
                </div>
              )}

              {isAuthenticated && slot && (
                <div>
                  <span className="field-label" style={{ display: 'block', marginBottom: 6 }}>Lịch cố định hàng tuần</span>
                  <div className="segmented" role="group" style={{ display: 'flex' }}>
                    {[1, 4, 8].map((w) => (
                      <button key={w} type="button" style={{ flex: 1 }} aria-pressed={repeatWeeks === w} onClick={() => setRepeatWeeks(w)}>{w === 1 ? 'Một lần' : `${w} tuần`}</button>
                    ))}
                  </div>
                  {repeatWeeks > 1 && (
                    <p className="muted" style={{ fontSize: 12.5, marginTop: 6 }}>
                      Giữ {slot} mỗi {DAY_SHORT[new Date(date).getDay()]} trong {repeatWeeks} tuần (đến {new Date(new Date(date).getTime() + (repeatWeeks - 1) * 7 * 86400000).toLocaleDateString('vi-VN')}).
                      Tạm tính thêm {formatVnd((quote?.courtPrice ?? selected?.finalPrice ?? 0) * (repeatWeeks - 1))} cho {repeatWeeks - 1} tuần sau. Voucher và đồ uống chỉ áp dụng buổi đầu.
                    </p>
                  )}
                </div>
              )}

              {isAuthenticated && (
                <div className="stack" style={{ '--stack-gap': '12px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <Field label="Họ tên" htmlFor="bk-name"><input id="bk-name" className="control" value={form.name} onChange={setField('name')} autoComplete="name" /></Field>
                    <Field label="Số điện thoại" htmlFor="bk-phone"><div className="control-wrap"><Phone size={16} /><input id="bk-phone" className="control" type="tel" maxLength={13} value={form.phone} onChange={setField('phone')} autoComplete="tel" placeholder="09xxxxxxxx" /></div></Field>
                  </div>
                  <div>
                    <span className="field-label" style={{ display: 'block', marginBottom: 6 }}>Thanh toán</span>
                    {venue.depositPercent > 0 ? (
                      <Alert tone="info">
                        Sân yêu cầu <strong>cọc {venue.depositPercent}%</strong>{quote ? ` (≈ ${formatVnd(Math.max(1000, Math.round((quote.courtPrice * venue.depositPercent) / 100000) * 1000))})` : ''} qua VietQR để giữ chỗ.
                        Lịch được giữ {holdMinutes} phút cho bạn chuyển khoản; phần còn lại trả tại sân.
                      </Alert>
                    ) : venue.acceptsTransfer ? (
                      <>
                        <div className="segmented" role="group" style={{ display: 'flex' }}>
                          <button type="button" style={{ flex: 1 }} aria-pressed={form.payment === 'CASH'} onClick={() => setForm({ ...form, payment: 'CASH' })}><Wallet size={14} style={{ verticalAlign: -2 }} /> Tại sân</button>
                          <button type="button" style={{ flex: 1 }} aria-pressed={form.payment === 'BANK_TRANSFER'} onClick={() => setForm({ ...form, payment: 'BANK_TRANSFER' })}>Chuyển khoản VietQR</button>
                        </div>
                        {form.payment === 'BANK_TRANSFER' && <p className="muted" style={{ fontSize: 12.5, marginTop: 6 }}>Sau khi bấm đặt, mã VietQR hiện ra để chuyển toàn bộ tiền; lịch được giữ {holdMinutes} phút và xác nhận khi chủ sân nhận tiền.</p>}
                      </>
                    ) : (
                      <p className="muted" style={{ fontSize: 13 }}><Wallet size={14} style={{ verticalAlign: -2 }} /> Thanh toán tại sân khi đến chơi.</p>
                    )}
                  </div>
                  <Field label="Ghi chú cho chủ sân" htmlFor="bk-note" hint="Không bắt buộc"><input id="bk-note" className="control" value={form.note} onChange={setField('note')} placeholder="VD: thuê thêm bóng, áo bib..." /></Field>
                </div>
              )}

              <Alert tone="danger">{error}</Alert>

              {ownerPreview ? (
                <Alert tone="info">Chế độ xem trước: tài khoản {roleLabel.toLowerCase()} không đặt sân. Khách hàng sẽ thấy nút đặt sân ở đây.</Alert>
              ) : (
                <div className="row" style={{ '--row-gap': '8px', alignItems: 'stretch' }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <Button type="submit" size="lg" block loading={submitting} disabled={isAuthenticated && !slot}>
                      {!isAuthenticated ? 'Đăng nhập để đặt sân' : !slot ? 'Chọn khung giờ để đặt' : repeatWeeks > 1 ? `Đặt lịch cố định ${repeatWeeks} tuần` : `Đặt sân · ${formatVnd(quote?.total ?? selected?.finalPrice)}`}
                    </Button>
                  </div>
                  <VenueMapButton venue={venue} size="lg" />
                </div>
              )}
              {isAuthenticated && slot && (
                <p className="muted" style={{ fontSize: 12, textAlign: 'center' }}>
                  {venue.cancellationPolicy ? `${venue.cancellationPolicy} ` : ''}
                  {venue.depositPercent > 0 || form.payment === 'BANK_TRANSFER'
                    ? 'Lịch xác nhận khi chủ sân nhận tiền. '
                    : 'Lịch được xác nhận ngay khi đặt. '}
                  Bạn tự hủy được trước giờ chơi {cancelHours} tiếng; tiền đã trả được chủ sân hoàn lại. Sát giờ hơn thì không tự hủy được (đặt nhầm thì hủy trong 15 phút sau khi đặt, chậm nhất 1 tiếng trước giờ chơi).
                </p>
              )}
              {!signedIn && <p className="muted" style={{ fontSize: 12.5, textAlign: 'center' }}>Thành viên mới nhận ngay voucher 30.000đ và tích điểm mỗi lần đặt sân.</p>}
            </form>
          </Reveal>
        </aside>
      </div>

      <ComplaintDialog target={report} onClose={() => setReport(null)} />
      <TransferDialog open={Boolean(transferFor)} bookingId={transferFor} onClose={() => { setTransferFor(null); loadPricing(); }} />

      <Modal open={voucherOpen} onClose={() => setVoucherOpen(false)} title="Ví voucher của bạn">
        <div className="stack" style={{ '--stack-gap': '12px' }}>
          <form className="row" style={{ '--row-gap': '8px' }} onSubmit={(e) => { e.preventDefault(); if (manualCode.trim()) { setVoucherCode(manualCode.trim().toUpperCase()); setManualCode(''); setVoucherOpen(false); } }}>
            <div className="control-wrap" style={{ flex: 1 }}><Tag size={16} /><input className="control" placeholder="Nhập mã voucher" value={manualCode} onChange={(e) => setManualCode(e.target.value)} aria-label="Nhập mã voucher" /></div>
            <Button type="submit" variant="soft">Áp dụng</Button>
          </form>
          {vouchers.length === 0 ? (
            <EmptyState icon={Ticket} title="Ví voucher đang trống" action={<Link to="/rewards" className="btn btn-primary" onClick={() => setVoucherOpen(false)}>Đổi điểm lấy voucher</Link>}>
              Tích điểm qua mỗi lịch đặt sân hoàn thành rồi đổi lấy voucher giảm giá.
            </EmptyState>
          ) : vouchers.map((v) => {
            const reason = voucherReason(v);
            return <VoucherTicket key={v.id} v={v} picked={v.code === voucherCode} disabled={Boolean(reason) && Boolean(slot)} reason={reason} onClick={() => { setVoucherCode(v.code); setVoucherOpen(false); }} />;
          })}
          <Link to="/rewards" className="muted" style={{ fontSize: 13, textAlign: 'center' }} onClick={() => setVoucherOpen(false)}>Xem điểm thưởng & đổi thêm voucher →</Link>
        </div>
      </Modal>

      <Modal open={Boolean(result)} onClose={() => setResult(null)} title="Đặt sân thành công"
        footer={<><Button variant="ghost" onClick={() => setResult(null)}>Đặt thêm ca</Button><Button onClick={() => navigate('/my-bookings')}>Xem lịch của tôi</Button></>}>
        {result && (
          <div className="stack" style={{ '--stack-gap': '14px' }}>
            <div className="row" style={{ '--row-gap': '12px' }}>
              <span className="empty-icon" style={{ width: 52, height: 52, margin: 0, animation: 'pop-in 420ms var(--ease-spring)' }}><CheckCircle2 size={28} /></span>
              <div>
                <strong style={{ fontSize: 16 }}>Mã đặt sân {result.booking.bookingCode}</strong>
                <p className="muted" style={{ fontSize: 13.5 }}>Lịch đã được xác nhận, sân đã giữ chỗ cho bạn. Khi tới sân, mở mã QR check-in trong “Lịch của tôi”.</p>
              </div>
            </div>
            <div className="price-lines" style={{ padding: 14, borderRadius: 14, background: 'var(--surface-2)' }}>
              <div><span className="muted">Sân</span><strong>{result.booking.venueName}</strong></div>
              <div><span className="muted">Thời gian</span><span>{result.booking.timeSlot} · {new Date(result.booking.bookingDate).toLocaleDateString('vi-VN')}</span></div>
              {result.booking.courtName && <div><span className="muted">Sân con</span><strong>{result.booking.courtName}</strong></div>}
              {result.booking.basePrice > 0 && result.booking.priceAdjustPercent !== 0 && <div className={result.booking.priceAdjustPercent < 0 ? 'is-minus' : 'is-plus'}><span>{result.booking.priceRulesNote}</span><span>{result.booking.priceAdjustPercent}%</span></div>}
              {result.booking.discountAmount > 0 && <div className="is-minus"><span>Voucher {result.booking.voucherCode}</span><span>−{formatVnd(result.booking.discountAmount)}</span></div>}
              <div className="price-total"><span style={{ fontWeight: 700 }}>Tổng</span><strong>{formatVnd(result.booking.totalPrice)}</strong></div>
            </div>
            {result.series?.length > 1 && (
              <Alert tone="info">
                Đã giữ lịch cố định {result.series.length} tuần: {result.series.map((b) => new Date(b.bookingDate).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })).join(', ')}.
              </Alert>
            )}
            {result.pointsPreview > 0 && <Alert tone="ok">Bạn sẽ nhận khoảng <strong>+{result.pointsPreview} điểm</strong> khi lịch được hoàn thành. <Link to="/rewards">Xem điểm thưởng</Link></Alert>}
          </div>
        )}
      </Modal>
    </section>
  );
}
