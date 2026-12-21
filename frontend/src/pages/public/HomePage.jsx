import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, BadgePercent, CalendarCheck2, CalendarDays, Clock3, Coins, Gift, Handshake, LocateFixed, MapPin, Search, ShieldCheck, Sparkles, Star,
  Ticket, Trophy, Users, Zap,
} from 'lucide-react';
import { Reveal, Skeleton, formatVnd } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { http } from '../../services/http';
import { today } from '../../utils/date';
import { sportImage, venueImage, venueImageFallback } from '../../utils/sportImages';
import { VenueMapButton, formatKm, hasCoords, km, useAutoLocation, useMyLocation } from '../../components/maps';

const asList = (v) => (Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : []);
const FALLBACK = sportImage('');
const STEPS = [
  [Search, 'Chọn sân & khung giờ', 'Lọc theo môn, khu vực; bảng giá hiển thị rõ giờ vàng giảm giá và cuối tuần.'],
  [Ticket, 'Áp voucher, đặt trong 30 giây', 'Dùng voucher đổi từ điểm, đặt lịch cố định hằng tuần chỉ với một lần bấm.'],
  [CalendarCheck2, 'Giữ chỗ ngay lập tức', 'Khung giờ còn trống được xác nhận ngay khi đặt, kèm mã QR check-in và nhắc lịch trước giờ chơi.'],
  [Coins, 'Chơi xong nhận điểm', 'Mỗi 10.000đ = 1 điểm, thưởng thêm mỗi 5 lần đặt. Lên hạng để nhân điểm tới x2.'],
];

/**
 * Visitors and customers see the venues nearest to them, sorted by distance. The position is read automatically on arrival
 * (one browser prompt per session); if it is blocked, a small card explains how to turn it on.
 */
function NearbyVenues({ venues }) {
  const geo = useMyLocation();
  useAutoLocation(geo);
  const near = useMemo(() => (geo.me ? (venues || []).filter(hasCoords).map((v) => ({ ...v, _km: km(geo.me, v) })).sort((a, b) => a._km - b._km).slice(0, 6) : []), [venues, geo.me]);

  if (!geo.me) {
    const asking = geo.state === 'asking';
    return (
      <Reveal as="section" className="card card-pad row-between" style={{ flexWrap: 'wrap', gap: 12 }}>
        <div className="row" style={{ '--row-gap': '12px' }}>
          <span style={{ width: 44, height: 44, display: 'grid', placeItems: 'center', borderRadius: 14, background: 'var(--brand-50)', color: 'var(--brand-700)' }}><LocateFixed size={20} /></span>
          <div>
            <strong>{asking ? 'Đang tìm sân gần bạn...' : 'Xem sân gần bạn'}</strong>
            <p className="muted" style={{ fontSize: 13.5 }}>{asking ? 'Nếu trình duyệt hỏi, hãy bấm “Cho phép” để hiện các sân gần chỗ bạn đang đứng.' : geo.error || 'Bật vị trí để hiện các sân gần chỗ bạn đang đứng.'}</p>
          </div>
        </div>
        {!asking && <button type="button" className="btn btn-soft" onClick={geo.locate}><LocateFixed size={16} /> {geo.state === 'idle' ? 'Bật vị trí' : 'Thử lại'}</button>}
      </Reveal>
    );
  }
  return (
    <section>
      <div className="section-head">
        <div>
          <span className="eyebrow-tag">Gần bạn</span>
          <h2 className="h2" style={{ marginTop: 6 }}>Sân gần vị trí của bạn</h2>
          <p>{near[0] && near[0]._km > 30 ? `Chưa có sân trong bán kính 30 km. Đây là các sân gần nhất, từ ${formatKm(near[0]._km)}.` : 'Sắp xếp theo khoảng cách từ chỗ bạn đang đứng.'}</p>
        </div>
        <Link to="/venues?sort=near" className="btn btn-ghost">Xem tất cả <ArrowRight size={16} /></Link>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: 16 }}>
        {near.map((v, i) => (
          <Reveal key={v.id} delay={i * 50}>
            <Link to={`/venues/${v.id}`} className="card card-hover" style={{ display: 'grid', overflow: 'hidden', height: '100%' }}>
              <div className="media" style={{ height: 160 }}>
                <img src={venueImage(v)} alt="" loading="lazy" onError={venueImageFallback(v)} />
                <span className="badge" style={{ position: 'absolute', left: 12, top: 12, background: '#fff' }}><MapPin size={12} /> {formatKm(v._km)}</span>
                <span className="badge" style={{ position: 'absolute', right: 12, top: 12, background: 'rgba(11,26,48,.78)', color: '#fff', border: '1px solid rgba(217,178,106,.45)' }}>{v.sportName}</span>
              </div>
              <div className="card-pad stack" style={{ '--stack-gap': '8px' }}>
                <strong style={{ fontSize: 16 }}>{v.name}</strong>
                <span className="muted" style={{ fontSize: 13 }}><MapPin size={13} style={{ verticalAlign: -2 }} /> {v.address}</span>
                <div className="row-between" style={{ marginTop: 4 }}>
                  <strong style={{ color: 'var(--brand-700)', fontSize: 18 }}>{formatVnd(v.pricePerHour)}/giờ</strong>
                  <span className="row" style={{ '--row-gap': '6px' }}>
                    <VenueMapButton venue={v} />
                    <span className="btn btn-primary btn-sm">Đặt ngay</span>
                  </span>
                </div>
              </div>
            </Link>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

/** Landing page: search, popular sports, best prices today, open tournaments, rewards and news. */
export default function HomePage() {
  const { isAuthenticated, user, role, viewOnly } = useAuth();
  const [sports, setSports] = useState([]);
  const [venues, setVenues] = useState(null);
  const [deals, setDeals] = useState({});
  const [tours, setTours] = useState(null);
  const [news, setNews] = useState(null);
  const [next, setNext] = useState(null);
  const [loyalty, setLoyalty] = useState(null);

  useEffect(() => {
    http.get('/sports', { auth: false }).then((d) => setSports(asList(d).sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99)))).catch(() => {});
    http.get('/venues', { auth: false }).then(async (d) => {
      const list = asList(d).filter((v) => Number(v.pricePerHour) > 0);
      setVenues(list);
      const top = list.slice(0, 6);
      const priced = await Promise.all(top.map((v) => http.get(`/pricing/venues/${v.id}?date=${today()}`, { auth: false }).then((p) => [v.id, p?.data ?? p]).catch(() => [v.id, null])));
      setDeals(Object.fromEntries(priced));
    }).catch(() => setVenues([]));
    http.get('/tournaments', { auth: false }).then((d) => setTours(asList(d))).catch(() => setTours([]));
    http.get('/news', { auth: false }).then((d) => setNews(asList(d))).catch(() => setNews([]));
  }, []);

  useEffect(() => {
    if (!isAuthenticated || viewOnly) { setNext(null); setLoyalty(null); return; }
    http.get('/bookings/my-bookings').then((d) => {
      const now = new Date();
      const up = asList(d)
        .filter((b) => ['PENDING', 'CONFIRMED'].includes(b.status) && new Date(`${b.bookingDate}T${String(b.startTime || '00:00').slice(0, 5)}`) > now)
        .sort((a, b) => `${a.bookingDate}${a.startTime}`.localeCompare(`${b.bookingDate}${b.startTime}`));
      setNext(up[0] || null);
    }).catch(() => {});
    http.get('/loyalty/me').then((d) => setLoyalty(d?.data ?? d)).catch(() => {});
  }, [isAuthenticated, viewOnly]);

  const openTours = useMemo(() => (tours || []).filter((t) => t.status === 'OPEN').sort((a, b) => String(a.startDate).localeCompare(String(b.startDate))).slice(0, 3), [tours]);
  const venueCountBySport = useMemo(() => (venues || []).reduce((m, v) => ({ ...m, [v.sportName || v.sport]: (m[v.sportName || v.sport] || 0) + 1 }), {}), [venues]);
  const bestDeal = (id) => {
    const p = deals[id];
    if (!p?.slots?.length) return null;
    const open = p.slots.filter((s) => !s.booked && !s.past);
    const pool = open.length ? open : p.slots;
    const cheapest = pool.reduce((a, b) => (b.finalPrice < a.finalPrice ? b : a));
    const off = Math.min(...pool.map((s) => s.percent || 0));
    return { from: cheapest.finalPrice, base: cheapest.basePrice, off: off < 0 ? -off : 0 };
  };

  const showPartner = !isAuthenticated || role === 'CUSTOMER';

  return (
    <div className="container page stack" style={{ '--stack-gap': 'clamp(36px, 6vw, 64px)', paddingTop: 'clamp(16px, 3vw, 28px)' }}>
      <Reveal as="section" className="home-hero">
        <img className="hero-bg" src={sportImage('', 1800)} alt="" aria-hidden="true" />
        <span className="badge" style={{ background: 'rgba(255,255,255,.14)', color: '#f3e6c8' }}><Sparkles size={13} /> Giờ vàng giảm đến 20% mỗi sáng</span>
        <h1 className="display" style={{ marginTop: 14 }}>Đặt sân trong <span className="hero-hl">30 giây</span>,<br />chơi nhiều hơn, tốn ít hơn</h1>
        <p className="lead">Bảng giá theo khung giờ minh bạch, ưu đãi cuối tuần, tích điểm đổi voucher và giải đấu phong trào mỗi tuần.</p>
        <div className="hero-facts">
          <span><strong>{venues ? venues.length : '—'}</strong>sân đang nhận đặt</span>
          <span><strong>{tours ? tours.filter((t) => t.status === 'OPEN').length : '—'}</strong>giải mở đăng ký</span>
          <span><strong>{sports.length || '—'}</strong>môn phổ biến</span>
        </div>
      </Reveal>

      {isAuthenticated && (next || loyalty) && (
        <Reveal as="section" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 14 }}>
          {next ? (
            <Link to="/my-bookings" className="card card-pad card-hover row" style={{ '--row-gap': '14px' }}>
              <span className="step-ic" style={{ width: 48, height: 48, display: 'grid', placeItems: 'center', borderRadius: 14, background: 'var(--brand-50)', color: 'var(--brand-700)' }}><CalendarDays size={22} /></span>
              <div style={{ minWidth: 0 }}>
                <small className="muted" style={{ fontWeight: 700 }}>Lịch sắp tới của {user?.fullName?.split(' ').pop() || 'bạn'}</small>
                <strong style={{ display: 'block' }}>{next.venueName}</strong>
                <span className="muted" style={{ fontSize: 13 }}><Clock3 size={13} style={{ verticalAlign: -2 }} /> {next.timeSlot} · {new Date(next.bookingDate).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit' })} · {next.status === 'CONFIRMED' ? 'Đã xác nhận' : 'Chờ xác nhận'}</span>
              </div>
              <ArrowRight size={18} style={{ marginLeft: 'auto', color: 'var(--muted)' }} />
            </Link>
          ) : (
            <Link to="/venues" className="card card-pad card-hover row" style={{ '--row-gap': '14px' }}>
              <span style={{ width: 48, height: 48, display: 'grid', placeItems: 'center', borderRadius: 14, background: 'var(--brand-50)', color: 'var(--brand-700)' }}><CalendarDays size={22} /></span>
              <div><strong>Chưa có lịch sắp tới</strong><p className="muted" style={{ fontSize: 13 }}>Đặt sân giờ vàng buổi sáng để được giảm giá.</p></div>
              <ArrowRight size={18} style={{ marginLeft: 'auto', color: 'var(--muted)' }} />
            </Link>
          )}
          {loyalty && (
            <Link to="/rewards" className="card card-pad card-hover row" style={{ '--row-gap': '14px' }}>
              <span style={{ width: 48, height: 48, display: 'grid', placeItems: 'center', borderRadius: 14, background: '#fef3c7', color: 'var(--warn)' }}><Coins size={22} /></span>
              <div>
                <small className="muted" style={{ fontWeight: 700 }}>Hạng {loyalty.tier?.name}</small>
                <strong style={{ display: 'block' }}>{loyalty.balance} điểm · {asList(loyalty.vouchers).filter((v) => v.status === 'AVAILABLE').length} voucher</strong>
                <span className="muted" style={{ fontSize: 13 }}>{loyalty.bookingsToNextMilestone ? `Còn ${loyalty.bookingsToNextMilestone} lần đặt nữa để nhận +100 điểm` : 'Đổi điểm lấy voucher ngay'}</span>
              </div>
              <ArrowRight size={18} style={{ marginLeft: 'auto', color: 'var(--muted)' }} />
            </Link>
          )}
        </Reveal>
      )}

      {(!isAuthenticated || role === 'CUSTOMER') && <NearbyVenues venues={venues} />}

      <section>
        <div className="section-head">
          <div><span className="eyebrow-tag">Môn phổ biến</span><h2 className="h2" style={{ marginTop: 6 }}>Hôm nay bạn muốn chơi gì?</h2></div>
          <Link to="/venues" className="btn btn-ghost">Tất cả sân <ArrowRight size={16} /></Link>
        </div>
        <div className="sport-grid">
          {(sports.length ? sports : Array.from({ length: 6 }, (_, i) => ({ id: `s${i}` }))).map((s, i) => s.name ? (
            <Reveal key={s.id} delay={i * 40}>
              <Link to={`/venues?sport=${encodeURIComponent(s.name)}`} className="sport-tile">
                <img src={sportImage(s.slug, 500)} alt="" loading="lazy" />
                <strong>{s.name}</strong>
                <small>{venueCountBySport[s.name] ? `${venueCountBySport[s.name]} sân` : s.description?.split(',')[0]}</small>
              </Link>
            </Reveal>
          ) : <Skeleton key={s.id} height={150} radius={20} />)}
        </div>
      </section>

      <section>
        <div className="section-head">
          <div><span className="eyebrow-tag">Giá tốt hôm nay</span><h2 className="h2" style={{ marginTop: 6 }}>Sân nổi bật đang giảm giá</h2><p>Giá đã gồm ưu đãi theo khung giờ của ngày {new Date().toLocaleDateString('vi-VN')}.</p></div>
          <Link to="/venues" className="btn btn-ghost">Xem thêm <ArrowRight size={16} /></Link>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: 16 }}>
          {venues === null ? [0, 1, 2].map((i) => <Skeleton key={i} height={320} radius={20} />) : venues.slice(0, 6).map((v, i) => {
            const deal = bestDeal(v.id);
            return (
              <Reveal key={v.id} delay={i * 50}>
                <Link to={`/venues/${v.id}`} className="card card-hover" style={{ display: 'grid', overflow: 'hidden', height: '100%' }}>
                  <div className="media" style={{ height: 180 }}>
                    <img src={venueImage(v)} alt="" loading="lazy" onError={venueImageFallback(v)} />
                    {deal?.off > 0 && <span className="deal-badge"><BadgePercent size={13} /> Giảm đến {deal.off}%</span>}
                    <span className="badge" style={{ position: 'absolute', right: 12, top: 12, background: 'rgba(11,26,48,.78)', color: '#fff', border: '1px solid rgba(217,178,106,.45)' }}>{v.sportName || v.sport}</span>
                  </div>
                  <div className="card-pad stack" style={{ '--stack-gap': '8px' }}>
                    <div className="row-between"><strong style={{ fontSize: 16 }}>{v.name}</strong>{v.reviews > 0 && <span className="row" style={{ '--row-gap': '4px', fontSize: 13, fontWeight: 700 }}><Star size={14} fill="#facc15" color="#facc15" />{Number(v.rating).toFixed(1)}</span>}</div>
                    <span className="muted" style={{ fontSize: 13 }}><MapPin size={13} style={{ verticalAlign: -2 }} /> {v.address}</span>
                    <div className="row-between" style={{ marginTop: 4 }}>
                      <div>
                        <small className="muted" style={{ fontSize: 12 }}>{deal ? 'Hôm nay chỉ từ (1 suất)' : 'Giá thuê'}</small>
                        <div><strong style={{ color: 'var(--brand-700)', fontSize: 19 }}>{deal ? formatVnd(deal.from) : `${formatVnd(v.pricePerHour)}/giờ`}</strong>{deal && deal.base > deal.from && <small className="muted" style={{ marginLeft: 6, textDecoration: 'line-through' }}>{formatVnd(deal.base)}</small>}</div>
                      </div>
                      <span className="row" style={{ '--row-gap': '6px' }}>
                        <VenueMapButton venue={v} />
                        <span className="btn btn-primary btn-sm">Đặt ngay</span>
                      </span>
                    </div>
                  </div>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </section>

      <Reveal as="section" className="loyal-card promo-band">
        <div style={{ position: 'relative', zIndex: 1 }}>
          <span className="badge" style={{ background: 'rgba(255,255,255,.16)', color: '#fff' }}><Gift size={13} /> SportEvent Rewards</span>
          <h2 className="h2" style={{ color: '#fff', marginTop: 10 }}>Đặt càng nhiều, ưu đãi càng lớn</h2>
          <p style={{ opacity: .88, marginTop: 8, lineHeight: 1.7 }}>Tặng ngay voucher 30.000đ khi đăng ký. Tích 1 điểm cho mỗi 10.000đ, +100 điểm mỗi 5 lần đặt, đổi voucher giảm tới 20%. Hạng Bạc · Vàng · Kim cương nhân điểm tới x2.</p>
          <div className="row" style={{ '--row-gap': '10px', marginTop: 16, flexWrap: 'wrap' }}>
            {!viewOnly && <Link to={isAuthenticated ? '/rewards' : '/register'} className="btn btn-lime">{isAuthenticated ? 'Xem điểm của tôi' : 'Đăng ký nhận voucher'} <ArrowRight size={16} /></Link>}
          </div>
        </div>
        <div style={{ position: 'relative', zIndex: 1, display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
          {[['Giờ vàng sáng', 'T2–T6 · 5h–9h', '-20%'], ['Thấp điểm trưa', 'T2–T6 · 9h–16h', '-15%'], ['Cuối tuần', 'T7 & CN cả ngày', '-10%'], ['Voucher điểm', 'Từ 150 điểm', '20K–20%']].map(([t, s, v]) => (
            <div key={t} style={{ padding: 14, borderRadius: 16, background: 'rgba(255,255,255,.12)', border: '1px solid rgba(255,255,255,.18)' }}>
              <strong style={{ fontSize: 22, color: 'var(--lime)' }}>{v}</strong>
              <div style={{ fontWeight: 700, marginTop: 2 }}>{t}</div>
              <small style={{ opacity: .8 }}>{s}</small>
            </div>
          ))}
        </div>
      </Reveal>

      <section>
        <div className="section-head">
          <div><span className="eyebrow-tag">Giải đấu</span><h2 className="h2" style={{ marginTop: 6 }}>Đang mở đăng ký</h2></div>
          <Link to="/tournaments" className="btn btn-ghost">Tất cả giải <ArrowRight size={16} /></Link>
        </div>
        {tours === null ? <Skeleton height={140} radius={20} /> : openTours.length === 0 ? (
          <div className="card card-pad muted">Chưa có giải nào đang mở. <Link to="/tournaments" style={{ color: 'var(--brand-700)', fontWeight: 700 }}>Xem lịch sử giải</Link></div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))', gap: 14 }}>
            {openTours.map((t, i) => {
              const left = Math.max(0, t.maxTeams - Number(t.currentTeams || 0));
              return (
                <Reveal key={t.id} delay={i * 60}>
                  <Link to={`/tournaments/${t.id}`} className="card card-hover row" style={{ '--row-gap': '14px', padding: 12, height: '100%' }}>
                    <div className="media" style={{ width: 96, height: 96, borderRadius: 14, flexShrink: 0 }}><img src={t.imageUrl || t.image || sportImage(t.sport, 300)} alt="" loading="lazy" /></div>
                    <div className="stack" style={{ '--stack-gap': '4px', minWidth: 0 }}>
                      <span className="badge badge-ok" style={{ width: 'fit-content' }}><Trophy size={12} /> {t.sport}</span>
                      <strong style={{ lineHeight: 1.35 }}>{t.name}</strong>
                      <small className="muted"><CalendarDays size={12} style={{ verticalAlign: -2 }} /> {new Date(t.startDate).toLocaleDateString('vi-VN')} · <Users size={12} style={{ verticalAlign: -2 }} /> còn {left} suất · {Number(t.fee) ? formatVnd(t.fee) : 'Miễn phí'}</small>
                    </div>
                  </Link>
                </Reveal>
              );
            })}
          </div>
        )}
      </section>

      <section className="home-band">
        <div className="section-head"><div><span className="eyebrow-tag">Cách hoạt động</span><h2 className="h2" style={{ marginTop: 6 }}>Từ tìm sân đến nhận điểm</h2></div></div>
        <div className="steps">{STEPS.map(([Icon, t, d], i) => <Reveal key={t} delay={i * 60} className="step"><span className="step-ic"><Icon size={22} /></span><strong>{t}</strong><p className="muted" style={{ fontSize: 13.5, marginTop: 6, lineHeight: 1.6 }}>{d}</p></Reveal>)}</div>
      </section>

      <section>
        <div className="section-head">
          <div><span className="eyebrow-tag">Tin thể thao</span><h2 className="h2" style={{ marginTop: 6 }}>Mới cập nhật</h2></div>
          <Link to="/news" className="btn btn-ghost">Tất cả tin <ArrowRight size={16} /></Link>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: 16 }}>
          {news === null ? [0, 1, 2].map((i) => <Skeleton key={i} height={260} radius={20} />) : news.slice(0, 3).map((n, i) => (
            <Reveal key={n.id} delay={i * 50}>
              <Link to={`/news/${n.id}`} className="card card-hover" style={{ display: 'grid', overflow: 'hidden', height: '100%' }}>
                <div className="media" style={{ height: 160 }}><img src={n.imageUrl || n.image || FALLBACK} alt="" loading="lazy" /></div>
                <div className="card-pad stack" style={{ '--stack-gap': '6px' }}>
                  <small className="muted" style={{ fontWeight: 700 }}>{new Date(n.publishedDate || n.date || n.createdAt).toLocaleDateString('vi-VN')}</small>
                  <strong style={{ lineHeight: 1.4 }}>{n.title}</strong>
                  <p className="muted" style={{ fontSize: 13.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{n.summary}</p>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      <Reveal as="section" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
        {[[ShieldCheck, 'Đối tác đã xác minh', 'Chủ sân, ban tổ chức được duyệt hồ sơ trước khi hoạt động.'], [Zap, 'Xác nhận tức thì', 'Lịch trống cập nhật liên tục; ca đã có người đặt sẽ khóa ngay, không lo trùng giờ.'], [BadgePercent, 'Giá minh bạch', 'Mọi khoản giảm, phụ thu đều hiện trước khi bạn đặt.']].map(([Icon, t, d]) => (
          <div key={t} className="row" style={{ '--row-gap': '12px', alignItems: 'flex-start' }}><Icon size={22} style={{ color: 'var(--brand-600)', flexShrink: 0 }} /><div><strong>{t}</strong><p className="muted" style={{ fontSize: 13.5 }}>{d}</p></div></div>
        ))}
      </Reveal>

      {showPartner && (
        <Reveal as="section" className="partner-cta">
          <div>
            <span className="eyebrow-tag"><Handshake size={14} /> Dành cho đối tác</span>
            <h2 className="h2" style={{ marginTop: 6 }}>Bạn có sân hoặc tổ chức giải?</h2>
            <p className="muted" style={{ marginTop: 6 }}>Nhận đặt sân online, tự cài giá theo khung giờ, quản lý đội đăng ký và lệ phí. Đăng ký đối tác miễn phí, chỉ trả phí nhỏ trên lịch khách đặt qua app.</p>
          </div>
          <Link to={isAuthenticated ? '/partner' : '/register'} className="btn btn-primary btn-lg">Đăng ký đối tác <ArrowRight size={17} /></Link>
        </Reveal>
      )}
    </div>
  );
}
