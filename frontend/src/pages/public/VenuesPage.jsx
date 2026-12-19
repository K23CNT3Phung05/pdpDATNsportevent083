import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { BadgePercent, Heart, LocateFixed, MapPin, Navigation, Search, SlidersHorizontal, Star, X } from 'lucide-react';
import { EmptyState, Reveal, Skeleton, formatVnd, useToast } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { http } from '../../services/http';
import { venueImage, venueImageFallback } from '../../utils/sportImages';
import { VenueMapButton, formatKm, km, useAutoLocation, useMyLocation } from '../../components/maps';
import { PROVINCES } from '../../utils/provinces';
import { today } from '../../utils/date';

const asList = (v) => (Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : []);
const SORTS = [['default', 'Đề xuất'], ['price', 'Giá thấp nhất'], ['deal', 'Giảm nhiều nhất'], ['rating', 'Đánh giá cao'], ['near', 'Gần tôi']];
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();

/** Venue search: filter by sport, area and date; prices reflect that day's time-slot rules. */
export default function VenuesPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { isAuthenticated, viewOnly } = useAuth();
  const [params, setParams] = useSearchParams();
  const legacyId = params.get('venueId');
  const sport = params.get('sport') || '';
  const q = params.get('q') || '';
  const date = params.get('date') || today();
  const sortParam = params.get('sort') || '';
  const area = params.get('area') || '';
  const dealsOnly = params.get('deals') === '1';
  const amenity = params.get('amenity') || '';

  const [venues, setVenues] = useState(null);
  const [sports, setSports] = useState([]);
  const [pricing, setPricing] = useState({});
  const [favs, setFavs] = useState(new Set());
  const geo = useMyLocation();
  useAutoLocation(geo); // the customer's position is read on arrival, so distances and "nearest first" need no click
  const me = geo.me;
  // Once the position is known, nearest courts come first unless the customer picked another order.
  const sort = sortParam || (me ? 'near' : '');
  const [text, setText] = useState(q);

  const set = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };

  useEffect(() => {
    http.get('/venues', { auth: false }).then((d) => setVenues(asList(d))).catch(() => setVenues([]));
    http.get('/sports', { auth: false }).then((d) => setSports(asList(d))).catch(() => {});
  }, []);
  useEffect(() => { if (isAuthenticated && !viewOnly) http.get('/favorites').then((d) => setFavs(new Set(asList(d).map(Number)))).catch(() => {}); }, [isAuthenticated, viewOnly]);
  useEffect(() => { const t = setTimeout(() => text !== q && set({ q: text.trim() }), 300); return () => clearTimeout(t); }, [text]); // eslint-disable-line react-hooks/exhaustive-deps

  // That day's price list for every venue in one request, so cards show the real "from" price and discount.
  useEffect(() => {
    let alive = true;
    http.get(`/pricing/venues?date=${date}`, { auth: false })
      .then((d) => alive && setPricing(Object.fromEntries(asList(d).map((p) => [p.venueId, p]))))
      .catch(() => alive && setPricing({}));
    return () => { alive = false; };
  }, [date]);

  // Every province is listed; the ones with courts come first with their count, the rest are shown but disabled.
  const areas = useMemo(() => {
    const count = {};
    (venues || []).forEach((v) => { if (v.provinceName) count[v.provinceName] = (count[v.provinceName] || 0) + 1; });
    const extra = Object.keys(count).filter((p) => !PROVINCES.includes(p));
    const all = [...PROVINCES, ...extra];
    return { open: all.filter((p) => count[p]).map((p) => [p, count[p]]), empty: all.filter((p) => !count[p]) };
  }, [venues]);
  const amenities = useMemo(() => [...new Set((venues || []).flatMap((v) => v.amenities || []))].sort((a, b) => a.localeCompare(b, 'vi')), [venues]);
  const deal = (v) => {
    const p = pricing[v.id];
    if (!p?.slots?.length) return null;
    const open = p.slots.filter((s) => !s.booked && !s.past);
    const pool = open.length ? open : p.slots;
    const cheapest = pool.reduce((a, b) => (b.finalPrice < a.finalPrice ? b : a));
    return { from: cheapest.finalPrice, base: cheapest.basePrice, off: Math.max(0, -Math.min(...pool.map((s) => s.percent || 0))), free: open.length, total: p.slots.length };
  };

  const shown = useMemo(() => {
    const nq = norm(q);
    let list = (venues || [])
      .filter((v) => !sport || (v.sportName || v.sport) === sport)
      .filter((v) => !area || v.provinceName === area)
      .filter((v) => !nq || norm(`${v.name} ${v.address} ${v.provinceName}`).includes(nq))
      .filter((v) => !dealsOnly || (deal(v)?.off || 0) > 0)
      .filter((v) => !amenity || (v.amenities || []).includes(amenity))
      .map((v) => ({ ...v, _deal: deal(v), _km: me && Number.isFinite(v.lat) && Number.isFinite(v.lng) ? km(me, { lat: v.lat, lng: v.lng }) : null }));
    const price = (v) => v._deal?.from ?? v.pricePerHour ?? Infinity;
    if (sort === 'price') list = list.sort((a, b) => price(a) - price(b));
    if (sort === 'deal') list = list.sort((a, b) => (b._deal?.off || 0) - (a._deal?.off || 0));
    if (sort === 'rating') list = list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    if (sort === 'near') list = list.sort((a, b) => (a._km ?? 1e9) - (b._km ?? 1e9));
    return list;
  }, [venues, pricing, sport, area, q, dealsOnly, amenity, sort, me]); // eslint-disable-line react-hooks/exhaustive-deps

  // Hiển thị dần 24 sân/lần; đổi bộ lọc thì quay về trang đầu
  const PAGE = 24;
  const filterSig = `${sport}|${area}|${q}|${dealsOnly}|${amenity}|${sort}`;
  const [lim, setLim] = useState({ sig: filterSig, n: PAGE });
  const limit = lim.sig === filterSig ? lim.n : PAGE;
  const visible = shown.slice(0, limit);

  const locate = async () => {
    const p = await geo.locate();
    if (p) set({ sort: 'near' }); else toast.error('Không lấy được vị trí', geo.state === 'denied' ? 'Trình duyệt đang chặn vị trí: bấm biểu tượng ổ khóa cạnh địa chỉ trang → Vị trí → Cho phép.' : 'Hãy thử lại ở nơi có wifi/GPS tốt hơn.');
  };

  const toggleFav = async (e, v) => {
    e.preventDefault();
    if (!isAuthenticated) { navigate('/login', { state: { from: '/venues' } }); return; }
    const on = favs.has(v.id);
    setFavs((s) => { const n = new Set(s); if (on) n.delete(v.id); else n.add(v.id); return n; });
    try { await (on ? http.delete(`/favorites/${v.id}`) : http.post(`/favorites/${v.id}`)); toast.success(on ? 'Đã bỏ yêu thích' : 'Đã lưu vào yêu thích', v.name); }
    catch (err) { setFavs((s) => { const n = new Set(s); if (on) n.add(v.id); else n.delete(v.id); return n; }); toast.error('Không cập nhật được', err.message); }
  };

  if (legacyId) return <Navigate to={`/venues/${legacyId}`} replace />;
  const filtered = sport || area || q || dealsOnly || amenity;

  return (
    <section className="container page stack" style={{ '--stack-gap': '20px' }}>
      <Reveal className="stack" style={{ '--stack-gap': '6px' }}>
        <span className="eyebrow-tag">Tìm sân</span>
        <h1 className="h1">{sport ? `Sân ${sport}` : 'Tất cả sân thể thao'}{area ? ` tại ${area}` : ''}</h1>
        <p className="muted">Giá hiển thị theo ngày {new Date(date).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit' })}, đã gồm ưu đãi khung giờ.</p>
      </Reveal>

      <div className="card card-pad stack venue-filter-card" style={{ '--stack-gap': '12px' }}>
        <div className="venue-filter-grid">
          <div className="control-wrap venue-filter-search" style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <Search size={17} /><input className="control" style={{ paddingLeft: 42 }} placeholder="Tên sân, đường, quận..." aria-label="Tìm sân" value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          <input type="date" className="control" aria-label="Ngày chơi" min={today()} value={date} onChange={(e) => set({ date: e.target.value === today() ? '' : e.target.value })} />
          <select className="control" aria-label="Khu vực" value={area} onChange={(e) => set({ area: e.target.value })}>
            <option value="">Mọi tỉnh thành</option>
            <optgroup label="Có sân">
              {areas.open.map(([p, n]) => <option key={p} value={p}>{p} ({n})</option>)}
            </optgroup>
            {areas.empty.length > 0 && (
              <optgroup label="Chưa có sân">
                {areas.empty.map((p) => <option key={p} value={p} disabled>{p}</option>)}
              </optgroup>
            )}
          </select>
          {amenities.length > 0 && (
            <select className="control" aria-label="Tiện ích" value={amenity} onChange={(e) => set({ amenity: e.target.value })}>
              <option value="">Mọi tiện ích</option>
              {amenities.map((a) => <option key={a}>{a}</option>)}
            </select>
          )}
          <select className="control" aria-label="Sắp xếp" value={sort || 'default'} onChange={(e) => (e.target.value === 'near' && !me ? locate() : set({ sort: e.target.value }))}>
            {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div className="row" style={{ '--row-gap': '8px', flexWrap: 'nowrap', overflowX: 'auto', paddingBottom: 2 }}>
          <button type="button" className="chip" aria-pressed={!sport} onClick={() => set({ sport: '' })}>Tất cả môn</button>
          {sports.map((s) => <button key={s.id} type="button" className="chip" aria-pressed={sport === s.name} onClick={() => set({ sport: sport === s.name ? '' : s.name })}>{s.name}</button>)}
          <span style={{ width: 1, alignSelf: 'stretch', background: 'var(--line)', flexShrink: 0 }} />
          <button type="button" className="chip" aria-pressed={dealsOnly} onClick={() => set({ deals: dealsOnly ? '' : '1' })}><BadgePercent size={14} /> Đang giảm giá</button>
          <button type="button" className="chip" aria-pressed={sort === 'near'} onClick={locate}><LocateFixed size={14} /> Gần tôi</button>
        </div>
      </div>

      <div className="row-between" style={{ flexWrap: 'wrap' }}>
        <span className="muted" style={{ fontSize: 14 }}><SlidersHorizontal size={14} style={{ verticalAlign: -2 }} /> {venues ? `${shown.length} sân phù hợp` : 'Đang tải...'}
          {geo.state === 'asking' && ' · đang xác định vị trí của bạn...'}
          {me && sort === 'near' && ' · sắp theo khoảng cách từ vị trí của bạn'}
          {!me && geo.state === 'denied' && ' · bật quyền vị trí để xem sân gần bạn'}
        </span>
        {filtered && <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setText(''); setParams(date !== today() ? { date } : {}, { replace: true }); }}><X size={14} /> Xóa bộ lọc</button>}
      </div>

      {venues === null ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} height={330} radius={20} />)}</div>
      ) : shown.length === 0 ? (
        <div className="card card-pad"><EmptyState icon={MapPin} title="Không có sân phù hợp" action={filtered && <button type="button" className="btn btn-primary" onClick={() => { setText(''); setParams({}, { replace: true }); }}>Xem tất cả sân</button>}>Thử đổi môn, khu vực hoặc ngày khác.</EmptyState></div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: 16 }}>
          {visible.map((v, i) => {
            const d = v._deal;
            const priced = Number(v.pricePerHour) > 0;
            return (
              <Reveal key={v.id} delay={Math.min(i, 8) * 40}>
                <Link to={`/venues/${v.id}${date !== today() ? `?date=${date}` : ''}`} className="card card-hover" style={{ display: 'grid', overflow: 'hidden', height: '100%' }}>
                  <div className="media" style={{ height: 185 }}>
                    <img src={venueImage(v)} alt="" loading="lazy" onError={venueImageFallback(v)} />
                    {d?.off > 0 && <span className="deal-badge"><BadgePercent size={13} /> Giảm đến {d.off}%</span>}
                    {!viewOnly && <button type="button" className={`icon-btn${favs.has(v.id) ? ' is-fav' : ''}`} aria-label={favs.has(v.id) ? 'Bỏ yêu thích' : 'Yêu thích'} aria-pressed={favs.has(v.id)} onClick={(e) => toggleFav(e, v)}
                      style={{ position: 'absolute', right: 10, top: 10, width: 38, height: 38, borderRadius: 12, background: 'rgba(255,255,255,.92)', color: favs.has(v.id) ? '#e11d48' : 'var(--ink-2)' }}>
                      <Heart size={18} fill={favs.has(v.id) ? 'currentColor' : 'none'} />
                    </button>}
                    <span className="badge" style={{ position: 'absolute', left: 12, bottom: 12, background: 'rgba(11,26,48,.78)', color: '#fff', border: '1px solid rgba(217,178,106,.45)' }}>{v.sportName || v.sport}</span>
                    {v._km != null && <span className="badge" style={{ position: 'absolute', right: 12, bottom: 12, background: '#fff' }}><Navigation size={11} /> {formatKm(v._km)}</span>}
                  </div>
                  <div className="card-pad stack" style={{ '--stack-gap': '8px' }}>
                    <div className="row-between" style={{ alignItems: 'flex-start' }}>
                      <strong style={{ fontSize: 16, lineHeight: 1.35 }}>{v.name}</strong>
                      {v.reviews > 0 ? <span className="row" style={{ '--row-gap': '4px', fontSize: 13, fontWeight: 700, flexShrink: 0 }}><Star size={14} fill="#facc15" color="#facc15" />{Number(v.rating).toFixed(1)} <small className="muted">({v.reviews})</small></span> : <small className="muted" style={{ flexShrink: 0 }}>Mới</small>}
                    </div>
                    <span className="muted" style={{ fontSize: 13 }}><MapPin size={13} style={{ verticalAlign: -2 }} /> {v.address}</span>
                    {d && <small style={{ fontWeight: 600, color: d.free ? 'var(--brand-700)' : 'var(--danger)' }}>{d.free ? `Còn ${d.free}/${d.total} khung giờ trống` : 'Đã kín lịch ngày này'}</small>}
                    <div className="row-between" style={{ marginTop: 'auto', paddingTop: 4 }}>
                      <div>
                        <small className="muted" style={{ fontSize: 12 }}>{d ? 'Chỉ từ / suất' : priced ? 'Giá thuê' : ''}</small>
                        <div>{priced ? <><strong style={{ color: 'var(--brand-700)', fontSize: 19 }}>{d ? formatVnd(d.from) : `${formatVnd(v.pricePerHour)}/giờ`}</strong>{d && d.base > d.from && <small className="muted" style={{ marginLeft: 6, textDecoration: 'line-through' }}>{formatVnd(d.base)}</small>}</> : <span className="muted">Liên hệ</span>}</div>
                      </div>
                      <div className="row" style={{ '--row-gap': '6px' }}>
                        <VenueMapButton venue={v} />
                        <span className="btn btn-primary btn-sm">Đặt sân</span>
                      </div>
                    </div>
                  </div>
                </Link>
              </Reveal>
            );
          })}
        </div>
      )}
      {venues !== null && shown.length > limit && (
        <div style={{ display: 'grid', justifyItems: 'center', gap: 8 }}>
          <span className="muted small" style={{ fontVariantNumeric: 'tabular-nums' }}>Đang xem {visible.length}/{shown.length} sân</span>
          <button type="button" className="btn btn-ghost" onClick={() => setLim({ sig: filterSig, n: limit + PAGE })}>Xem thêm {Math.min(PAGE, shown.length - limit)} sân</button>
        </div>
      )}
    </section>
  );
}
