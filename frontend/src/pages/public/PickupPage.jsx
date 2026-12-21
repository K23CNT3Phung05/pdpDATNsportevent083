import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  CalendarCheck, CalendarDays, Check, Clock3, Link2, LocateFixed, MapPin, MessageCircle, Pencil, Phone, Plus, Search,
  Trophy, UserMinus, UserPlus, Users, X,
} from 'lucide-react';
import { Alert, Button, EmptyState, Field, Modal, Skeleton, formatVnd, timeAgo, useToast } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { http } from '../../services/http';
import { formatKm, useAutoLocation, useMyLocation } from '../../components/maps';
import { PROVINCES } from '../../utils/provinces';
import { telLink, useSite, zaloLink } from '../../utils/site';
import { plusDays } from '../../utils/date';

const asList = (v) => (Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : Array.isArray(v?.content) ? v.content : []);
const dayLabel = (s) => new Date(`${s}T00:00:00`).toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' });
const hm = (t) => String(t || '').slice(0, 5);
const GAME_STATUS = { OPEN: ['Đang tìm người', 'badge-ok'], FULL: ['Đã đủ người', 'badge-info'], CLOSED: ['Ngừng nhận', ''], CANCELLED: ['Đã hủy', 'badge-danger'] };
const MEMBER_STATUS = { PENDING: ['Chờ chủ kèo duyệt', 'badge-warn'], ACCEPTED: ['Đã vào kèo', 'badge-ok'], REJECTED: ['Không được nhận', 'badge-danger'], LEFT: ['Đã rời kèo', ''] };
const FALLBACK_LEVELS = ['Mọi trình độ', 'Mới chơi', 'Trung bình', 'Khá', 'Giỏi'];
const NEXT_DAYS = Array.from({ length: 14 }, (_, i) => plusDays(i));
const bookingStart = (b) => new Date(`${b.bookingDate}T${hm(b.startTime || b.timeSlot || '00:00')}`);
/** A booking can carry a game while it is on (confirmed, or held waiting for the deposit) and starts more than 30 minutes from now. */
const canHost = (b) => (b.status === 'CONFIRMED' || b.status === 'PENDING') && bookingStart(b).getTime() - Date.now() > 30 * 60e3;
const bookingLabel = (b) => `${dayLabel(b.bookingDate)} ${b.timeSlot} · ${b.venueName}${b.courtName ? ` (${b.courtName})` : ''}${b.status === 'PENDING' ? ' · chờ xác nhận' : ''}`;
const placeOf = (g) => g.venueName || g.area || g.provinceName || 'Khu vực đã hẹn';
/** Link to book the court for a game opened ahead: the venue page pre-selects the game's day and start time. */
/** Same notice as cancelling a booking: inside it a confirmed player cannot drop out, nor the host call the game off. */
function useLateNotice(g) {
  const hours = useSite().cancelBeforeHours || 3;
  const late = Date.now() >= new Date(`${g.playDate}T${hm(g.startTime)}`).getTime() - hours * 3600000;
  return { hours, late };
}
const bookLink = (g) => `/venues/${g.venueId}?date=${g.playDate}&slot=${hm(g.startTime)}&pickup=${g.id}`;

const blankGame = (patch = {}) => ({
  mode: 'ahead', bookingId: '', sportName: '', venueId: '', venueQuery: '', provinceName: '', area: '',
  playDate: NEXT_DAYS[0], startTime: '18:00', endTime: '19:30', slot: '',
  neededPlayers: 2, level: FALLBACK_LEVELS[0], pricePerPlayer: '', note: '', ...patch,
});

/**
 * Ghép kèo, like the apps players already use: open a game first (sport, the venue you want or just an area, day and time),
 * gather players, then book the court and attach it ("chốt sân"). Or open a game straight from a booking you already have.
 * Phone numbers are only shown between the host and accepted players.
 */
export default function PickupPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const { isAuthenticated: signedIn, viewOnly, roleLabel } = useAuth();
  // Partner and admin accounts browse games like a guest; only customer accounts host or join.
  const isAuthenticated = signedIn && !viewOnly;
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'mine' && isAuthenticated ? 'mine' : 'find';
  const sport = params.get('sport') || '';
  const area = params.get('area') || '';
  const gameParam = params.get('game');

  const geo = useMyLocation();
  useAutoLocation(geo);
  const me = geo.me;

  const [games, setGames] = useState(null);
  const [mine, setMine] = useState(null);
  const [shared, setShared] = useState(null);
  const [sports, setSports] = useState([]);
  const [venues, setVenues] = useState([]);
  const [levels, setLevels] = useState(FALLBACK_LEVELS);
  const [openOnly, setOpenOnly] = useState(true);
  const [joining, setJoining] = useState(null);
  const [join, setJoin] = useState({ players: 1, message: '' });
  const [form, setForm] = useState(null); // create (form.id empty) or edit (form.id set)
  const [attaching, setAttaching] = useState(null);
  const [attachId, setAttachId] = useState('');
  const [myBookings, setMyBookings] = useState([]);
  const [busy, setBusy] = useState(false);

  const set = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };

  const loadGames = useCallback(() => {
    const q = new URLSearchParams();
    if (sport) q.set('sport', sport);
    if (area) q.set('province', area);
    if (me) { q.set('lat', me.lat); q.set('lng', me.lng); }
    if (openOnly) q.set('openOnly', 'true');
    return http.get(`/pickups?${q}`, { auth: isAuthenticated }).then((d) => setGames(asList(d))).catch(() => setGames([]));
  }, [sport, area, me, openOnly, isAuthenticated]);
  const loadMine = useCallback(() => (isAuthenticated
    ? http.get('/pickups/mine').then((d) => setMine(asList(d))).catch(() => setMine([]))
    : Promise.resolve()), [isAuthenticated]);
  const loadShared = useCallback(() => (gameParam
    ? http.get(`/pickups/${gameParam}`, { auth: isAuthenticated }).then(setShared).catch(() => setShared(null))
    : Promise.resolve(setShared(null))), [gameParam, isAuthenticated]);
  const loadBookings = useCallback(() => (isAuthenticated
    ? http.get('/bookings/my-bookings').then((d) => {
      const list = asList(d).filter(canHost).sort((a, b) => bookingStart(a) - bookingStart(b));
      setMyBookings(list);
      return list;
    }).catch(() => [])
    : Promise.resolve([])), [isAuthenticated]);

  useEffect(() => { loadGames(); }, [loadGames]);
  useEffect(() => { loadMine(); }, [loadMine]);
  useEffect(() => { loadShared(); }, [loadShared]);
  useEffect(() => {
    http.get('/sports', { auth: false }).then((d) => setSports(asList(d))).catch(() => {});
    http.get('/venues', { auth: false }).then((d) => setVenues(asList(d))).catch(() => {});
    http.get('/pickups/levels', { auth: false }).then((d) => { const l = asList(d); if (l.length) setLevels(l); }).catch(() => {});
  }, []);

  // Deep links: ?booking=ID (from a booking card) and ?create=1&venue=ID (from a venue page) open the create form.
  useEffect(() => {
    if (!isAuthenticated) return;
    const bookingParam = params.get('booking');
    const createParam = params.get('create');
    const venueParam = params.get('venue');
    loadBookings().then((list) => {
      if (bookingParam) {
        const b = list.find((x) => String(x.id) === bookingParam);
        if (b) setForm(blankGame({ mode: 'booking', bookingId: String(b.id) }));
        else toast.error('Lịch này chưa thể ghép kèo', 'Lịch phải còn hiệu lực và còn hơn 30 phút mới bắt đầu.');
      } else if (createParam) {
        setForm(blankGame({ venueId: venueParam || '' }));
      }
      if (bookingParam || createParam) set({ booking: '', create: '', venue: '' });
    });
  }, [isAuthenticated]); // eslint-disable-line react-hooks/exhaustive-deps

  const usedBookingIds = useMemo(() => new Set((mine || []).filter((g) => g.host && g.status !== 'CANCELLED' && g.bookingId).map((g) => g.bookingId)), [mine]);
  const eligible = myBookings.filter((b) => !usedBookingIds.has(b.id));

  const refresh = () => Promise.all([loadGames(), loadMine(), loadShared(), loadBookings()]);
  const act = async (fn, ok) => {
    setBusy(true);
    try { await fn(); if (ok) toast.success(ok); await refresh(); return true; }
    catch (e) { toast.error('Không thực hiện được', e.message); return false; }
    finally { setBusy(false); }
  };

  const needLogin = () => navigate('/login', { state: { from: `/ghep-keo${window.location.search}` } });
  const openCreate = () => { if (!isAuthenticated) { needLogin(); return; } loadBookings(); setForm(blankGame()); };
  const openEdit = (g) => setForm(blankGame({
    id: g.id, hasCourt: g.hasCourt, mode: 'ahead', sportName: g.sportName || '', venueId: g.venueId ? String(g.venueId) : '',
    provinceName: g.venueId ? '' : (g.provinceName || ''), area: g.area || '', playDate: g.playDate,
    startTime: hm(g.startTime), endTime: hm(g.endTime), neededPlayers: g.neededPlayers, level: g.level || FALLBACK_LEVELS[0],
    pricePerPlayer: g.pricePerPlayer ? String(g.pricePerPlayer) : '', note: g.note || '', acceptedPlayers: g.acceptedPlayers,
  }));
  const openAttach = (g) => { loadBookings(); setAttachId(''); setAttaching(g); };

  const askJoin = (g) => { if (!isAuthenticated) { needLogin(); return; } setJoin({ players: 1, message: '' }); setJoining(g); };
  // CN: Ghep keo: xin vao keo
  const submitJoin = async () => {
    const ok = await act(() => http.post(`/pickups/${joining.id}/join`, { players: Number(join.players), message: join.message.trim() }), 'Đã gửi yêu cầu — chờ chủ kèo duyệt');
    if (ok) setJoining(null);
  };

  // CN: Ghep keo: tao/sua keo
  const submitForm = async () => {
    const f = form;
    const common = {
      neededPlayers: Number(f.neededPlayers), level: f.level,
      pricePerPlayer: f.pricePerPlayer === '' ? 0 : Number(f.pricePerPlayer), note: f.note.trim(),
    };
    const place = f.venueId
      ? { venueId: Number(f.venueId) }
      : { sportName: f.sportName, provinceName: f.provinceName || null, area: f.area.trim() || null };
    const when = { playDate: f.playDate, startTime: f.startTime, endTime: f.endTime };
    if (f.id) {
      const body = f.hasCourt ? common : { ...common, ...place, ...when };
      const ok = await act(() => http.put(`/pickups/${f.id}`, body), 'Đã cập nhật kèo');
      if (ok) setForm(null);
      return;
    }
    if (f.mode === 'booking') {
      if (!f.bookingId) { toast.error('Chọn lịch đặt sân cho kèo'); return; }
      const ok = await act(() => http.post('/pickups', { ...common, bookingId: Number(f.bookingId) }), 'Đã đăng kèo — người chơi gần đó sẽ thấy ngay');
      if (ok) { setForm(null); set({ tab: 'mine' }); }
      return;
    }
    if (!f.venueId && !f.sportName) { toast.error('Chọn môn thể thao của kèo'); return; }
    if (!f.venueId && !f.provinceName && !f.area.trim()) { toast.error('Chọn sân muốn chơi hoặc khu vực'); return; }
    let created = null;
    const ok = await act(async () => { created = await http.post('/pickups', { ...common, ...place, ...when }); }, 'Đã mở kèo — đủ người thì đặt sân và chốt nhé');
    if (ok) { setForm(null); set({ tab: 'mine' }); if (created?.venueId) toast.info('Muốn giữ chỗ luôn?', 'Bấm "Đặt sân cho kèo" trên thẻ kèo.'); }
  };

  const submitAttach = async () => {
    if (!attachId) { toast.error('Chọn lịch đặt sân'); return; }
    const ok = await act(() => http.post(`/pickups/${attaching.id}/attach`, { bookingId: Number(attachId) }), 'Đã chốt sân — mọi người trong kèo đã được báo');
    if (ok) setAttaching(null);
  };

  const list = tab === 'mine' ? mine : games;
  const pendingTotal = (mine || []).reduce((s, g) => s + (g.host ? g.pendingRequests : 0), 0);
  const cardProps = { busy, act, onJoin: viewOnly ? null : askJoin, onEdit: openEdit, onAttach: openAttach };

  return (
    <section className="container page stack" style={{ '--stack-gap': '20px' }}>
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
        <div>
          <span className="eyebrow-tag"><Users size={13} /> Ghép kèo</span>
          <h1 className="h2" style={{ marginTop: 6 }}>Thiếu người? Cáp kèo rồi hãy đặt sân</h1>
          <p className="muted" style={{ maxWidth: 680 }}>Mở kèo với sân bạn muốn chơi (hoặc chỉ cần khu vực), chờ đủ người rồi đặt sân và chốt vào kèo. Đã có lịch sẵn thì đăng kèo từ lịch đó. Số điện thoại chỉ hiện giữa chủ kèo và người đã được nhận.</p>
        </div>
        {!viewOnly && <Button icon={Plus} onClick={openCreate}>{isAuthenticated ? 'Cáp kèo' : 'Đăng nhập để cáp kèo'}</Button>}
      </div>

      <div className="segmented" role="tablist">
        <button type="button" aria-pressed={tab === 'find'} onClick={() => set({ tab: '' })}><Search size={14} /> Tìm kèo</button>
        {!viewOnly && <button type="button" aria-pressed={tab === 'mine'} onClick={() => (isAuthenticated ? set({ tab: 'mine' }) : needLogin())}><Trophy size={14} /> Kèo của tôi{pendingTotal ? ` (${pendingTotal})` : ''}</button>}
      </div>
      {viewOnly && <Alert tone="info">Tài khoản {roleLabel.toLowerCase()} chỉ xem kèo. Người chơi mở và tham gia kèo bằng tài khoản khách hàng.</Alert>}

      {shared && tab === 'find' && (
        <div className="stack" style={{ '--stack-gap': '8px' }}>
          <div className="row-between"><strong>Kèo được chia sẻ</strong><button type="button" className="link-btn muted" onClick={() => set({ game: '' })}>Ẩn</button></div>
          <div className="pickup-grid"><GameCard g={shared} {...cardProps} /></div>
        </div>
      )}

      {tab === 'find' && (
        <div className="card card-pad stack" style={{ '--stack-gap': '12px' }}>
          <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
            <button type="button" className="chip" aria-pressed={!sport} onClick={() => set({ sport: '' })}>Tất cả môn</button>
            {sports.map((s) => <button key={s.id} type="button" className="chip" aria-pressed={sport === s.name} onClick={() => set({ sport: sport === s.name ? '' : s.name })}>{s.name}</button>)}
          </div>
          <div className="row" style={{ '--row-gap': '10px', flexWrap: 'wrap' }}>
            <select className="control" style={{ maxWidth: 260 }} value={area} onChange={(e) => set({ area: e.target.value })} aria-label="Khu vực">
              <option value="">Mọi khu vực</option>
              {PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <label className="row" style={{ '--row-gap': '6px', fontSize: 14 }}>
              <input type="checkbox" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} /> Chỉ kèo còn chỗ
            </label>
            {me
              ? <span className="badge badge-ok"><LocateFixed size={12} /> Đang xếp kèo gần bạn nhất</span>
              : <Button size="sm" variant="ghost" icon={LocateFixed} loading={geo.state === 'asking'} onClick={geo.locate}>Kèo gần tôi</Button>}
          </div>
          {geo.error && <small className="muted">{geo.error}</small>}
        </div>
      )}

      {list == null ? (
        <div className="pickup-grid">{[0, 1, 2].map((i) => <div key={i} className="card card-pad"><Skeleton height={18} width="60%" /><Skeleton height={14} style={{ marginTop: 10 }} /><Skeleton height={14} width="40%" style={{ marginTop: 8 }} /></div>)}</div>
      ) : list.length === 0 ? (
        tab === 'mine'
          ? <EmptyState icon={Users} title="Bạn chưa có kèo nào" action={<Button icon={Plus} onClick={openCreate}>Cáp kèo</Button>}>Mở kèo trước rồi đặt sân sau, hoặc tham gia kèo của người khác.</EmptyState>
          : <EmptyState icon={Search} title="Chưa có kèo phù hợp" action={!viewOnly && <Button icon={Plus} onClick={openCreate}>Tự mở kèo</Button>}>Thử bỏ bớt bộ lọc, hoặc tự mở kèo để người chơi quanh bạn tham gia.</EmptyState>
      ) : (
        <div className="pickup-grid">
          {list.map((g) => <GameCard key={g.id} g={g} {...cardProps} />)}
        </div>
      )}

      <Modal open={!!joining} onClose={() => setJoining(null)} title="Xin vào kèo"
        footer={<><Button variant="ghost" onClick={() => setJoining(null)}>Hủy</Button><Button icon={UserPlus} loading={busy} onClick={submitJoin}>Gửi yêu cầu</Button></>}>
        {joining && (
          <div className="stack" style={{ '--stack-gap': '12px' }}>
            <p style={{ margin: 0 }}><strong>{joining.sportName}</strong> · {placeOf(joining)} · {dayLabel(joining.playDate)} {joining.timeSlot}</p>
            {!joining.hasCourt && <Alert tone="warn">Kèo chưa chốt sân. Chủ kèo sẽ đặt sân khi đủ người — bạn sẽ nhận thông báo khi sân được chốt.</Alert>}
            <Field label="Số người đi cùng (tính cả bạn)">
              <select className="control" value={join.players} onChange={(e) => setJoin({ ...join, players: e.target.value })}>
                {Array.from({ length: Math.max(1, Math.min(joining.spotsLeft, 6)) }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n} người</option>)}
              </select>
            </Field>
            <Field label="Lời nhắn cho chủ kèo" hint="Trình độ, vị trí hay chơi... (không bắt buộc)">
              <textarea className="control" rows={3} maxLength={200} value={join.message} onChange={(e) => setJoin({ ...join, message: e.target.value })} />
            </Field>
            {Number(joining.pricePerPlayer) > 0 && <Alert tone="info">Góp tiền sân: {formatVnd(joining.pricePerPlayer)}/người — trả trực tiếp cho chủ kèo, nền tảng không thu hộ.</Alert>}
          </div>
        )}
      </Modal>

      <GameForm form={form} setForm={setForm} busy={busy} onSubmit={submitForm} sports={sports} venues={venues} levels={levels} eligible={eligible} />

      <Modal open={!!attaching} onClose={() => setAttaching(null)} title="Chốt sân cho kèo"
        footer={<><Button variant="ghost" onClick={() => setAttaching(null)}>Hủy</Button><Button icon={Link2} loading={busy} disabled={!eligible.length} onClick={submitAttach}>Chốt sân</Button></>}>
        {attaching && (
          <div className="stack" style={{ '--stack-gap': '12px' }}>
            <p style={{ margin: 0 }}>Kèo <strong>{attaching.sportName}</strong> · {dayLabel(attaching.playDate)} {attaching.timeSlot}</p>
            {eligible.length === 0 ? (
              <Alert tone="warn">Bạn chưa có lịch đặt nào còn hiệu lực để chốt. {attaching.venueId ? <Link to={bookLink(attaching)}>Đặt sân cho kèo</Link> : <Link to="/venues">Tìm sân</Link>}</Alert>
            ) : (
              <Field label="Lịch đã đặt" hint="Ngày giờ và sân của kèo sẽ cập nhật theo lịch này, mọi người trong kèo được báo.">
                <select className="control" value={attachId} onChange={(e) => setAttachId(e.target.value)}>
                  <option value="">— Chọn lịch —</option>
                  {eligible.map((b) => <option key={b.id} value={b.id}>{bookingLabel(b)}</option>)}
                </select>
              </Field>
            )}
          </div>
        )}
      </Modal>
    </section>
  );
}

/** Create or edit a game. Creating offers two ways: "Cáp kèo trước" (no court yet) or from a booking already made. */
function GameForm({ form, setForm, busy, onSubmit, sports, venues, levels, eligible }) {
  const [slots, setSlots] = useState(null);
  const f = form;
  const patch = (p) => setForm((x) => ({ ...x, ...p }));
  const venue = f?.venueId ? venues.find((v) => String(v.id) === String(f.venueId)) : null;
  const editing = !!f?.id;
  const placeLocked = editing && f.hasCourt;

  // With a venue picked, offer that venue's slots for the day so the game time can really be booked later.
  useEffect(() => {
    if (!f || f.mode !== 'ahead' || !f.venueId || placeLocked) { setSlots(null); return; }
    let alive = true;
    setSlots(undefined);
    http.get(`/pricing/venues/${f.venueId}?date=${f.playDate}`, { auth: false })
      .then((p) => alive && setSlots(Array.isArray(p?.slots) ? p.slots : []))
      .catch(() => alive && setSlots([]));
    return () => { alive = false; };
  }, [f?.venueId, f?.playDate, f?.mode, placeLocked]); // eslint-disable-line react-hooks/exhaustive-deps

  const matches = useMemo(() => {
    if (!f) return [];
    const q = (f.venueQuery || '').trim().toLowerCase();
    return venues
      .filter((v) => !f.sportName || v.sportName === f.sportName)
      .filter((v) => !q || `${v.name} ${v.address} ${v.provinceName || ''}`.toLowerCase().includes(q))
      .slice(0, 8);
  }, [venues, f?.venueQuery, f?.sportName]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!f) return null;
  const pickSlot = (s) => {
    const [a, b] = s.slot.split('-').map((x) => x.trim());
    patch({ slot: s.slot, startTime: a, endTime: b });
  };

  return (
    <Modal open={!!form} onClose={() => setForm(null)} title={editing ? 'Sửa kèo' : 'Cáp kèo tìm người chơi'}
      footer={<><Button variant="ghost" onClick={() => setForm(null)}>Hủy</Button><Button icon={editing ? Check : Plus} loading={busy} onClick={onSubmit}>{editing ? 'Lưu thay đổi' : 'Đăng kèo'}</Button></>}>
      <div className="stack" style={{ '--stack-gap': '12px' }}>
        {!editing && (
          <div className="segmented" role="tablist">
            <button type="button" aria-pressed={f.mode === 'ahead'} onClick={() => patch({ mode: 'ahead' })}><Users size={14} /> Cáp kèo trước, đặt sân sau</button>
            <button type="button" aria-pressed={f.mode === 'booking'} onClick={() => patch({ mode: 'booking', bookingId: f.bookingId || (eligible[0] ? String(eligible[0].id) : '') })}><CalendarCheck size={14} /> Đã đặt sân</button>
          </div>
        )}

        {placeLocked && <Alert tone="info">Kèo đã chốt sân nên ngày giờ và sân đi theo lịch đặt. Muốn đổi, hãy hủy lịch sân rồi chốt lịch mới.</Alert>}

        {f.mode === 'booking' && !editing && (eligible.length === 0 ? (
          <Alert tone="warn">Bạn chưa có lịch đặt nào còn hiệu lực (và còn hơn 30 phút). Chọn "Cáp kèo trước" để tìm người rồi đặt sân sau.</Alert>
        ) : (
          <Field label="Lịch đặt sân">
            <select className="control" value={f.bookingId} onChange={(e) => patch({ bookingId: e.target.value })}>
              {eligible.map((b) => <option key={b.id} value={b.id}>{bookingLabel(b)}</option>)}
            </select>
          </Field>
        ))}

        {f.mode === 'ahead' && !placeLocked && (
          <>
            <Field label="Môn thể thao">
              <select className="control" value={venue ? venue.sportName : f.sportName} disabled={!!venue} onChange={(e) => patch({ sportName: e.target.value })}>
                <option value="">— Chọn môn —</option>
                {sports.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
              </select>
            </Field>

            <Field label="Sân muốn chơi" hint={venue ? 'Kèo sẽ hiện trên trang sân này. Đủ người thì bấm "Đặt sân cho kèo".' : 'Không bắt buộc — chưa chọn sân thì nhập khu vực để mọi người biết chỗ.'}>
              {venue ? (
                <div className="row-between" style={{ gap: 8, padding: '10px 12px', border: '1px solid var(--line)', borderRadius: 12 }}>
                  <div style={{ minWidth: 0 }}><strong>{venue.name}</strong><small className="muted" style={{ display: 'block' }}>{venue.address}</small></div>
                  <Button size="sm" variant="ghost" icon={X} onClick={() => patch({ venueId: '', slot: '', sportName: venue.sportName })}>Đổi</Button>
                </div>
              ) : (
                <div className="stack" style={{ '--stack-gap': '6px' }}>
                  <input className="control" value={f.venueQuery} onChange={(e) => patch({ venueQuery: e.target.value })} placeholder="Tìm tên sân, đường, quận..." />
                  {(f.venueQuery || f.sportName) && (
                    <div className="stack" style={{ '--stack-gap': '4px', maxHeight: 200, overflowY: 'auto' }}>
                      {matches.length === 0 && <small className="muted">Không có sân phù hợp.</small>}
                      {matches.map((v) => (
                        <button key={v.id} type="button" className="chip" style={{ justifyContent: 'flex-start', textAlign: 'left', width: '100%' }}
                          onClick={() => patch({ venueId: String(v.id), venueQuery: '', sportName: v.sportName, slot: '' })}>
                          <MapPin size={13} /> {v.name} <small className="muted">· {v.sportName} · {v.provinceName || v.address}</small>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </Field>

            {!venue && (
              <div className="form-grid-2">
                <Field label="Tỉnh/Thành">
                  <select className="control" value={f.provinceName} onChange={(e) => patch({ provinceName: e.target.value })}>
                    <option value="">— Chọn —</option>
                    {PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </Field>
                <Field label="Khu vực / địa điểm hẹn">
                  <input className="control" maxLength={150} value={f.area} onChange={(e) => patch({ area: e.target.value })} placeholder="VD: Cầu Giấy, gần ĐH Quốc gia" />
                </Field>
              </div>
            )}

            <Field label="Ngày chơi">
              <select className="control" value={f.playDate} onChange={(e) => patch({ playDate: e.target.value, slot: '' })}>
                {NEXT_DAYS.map((d) => <option key={d} value={d}>{dayLabel(d)}</option>)}
              </select>
            </Field>

            {venue && Array.isArray(slots) && slots.length > 0 ? (
              <Field label="Khung giờ" hint="Khung đã kín vẫn chọn được nếu bạn định chờ — nhưng nên chọn khung còn trống để đặt được ngay.">
                <div className="row" style={{ '--row-gap': '6px', flexWrap: 'wrap' }}>
                  {slots.filter((s) => !s.past).map((s) => (
                    <button key={s.slot} type="button" className="chip" aria-pressed={f.slot === s.slot || (!f.slot && hm(f.startTime) === s.slot.slice(0, 5))} onClick={() => pickSlot(s)}>
                      {s.slot}{s.booked ? ' · kín' : ''}
                    </button>
                  ))}
                </div>
              </Field>
            ) : venue && slots === undefined ? (
              <Skeleton height={40} />
            ) : (
              <div className="form-grid-2">
                <Field label="Bắt đầu"><input className="control" type="time" value={f.startTime} onChange={(e) => patch({ startTime: e.target.value })} /></Field>
                <Field label="Kết thúc"><input className="control" type="time" value={f.endTime} onChange={(e) => patch({ endTime: e.target.value })} /></Field>
              </div>
            )}
          </>
        )}

        <div className="form-grid-2">
          <Field label="Cần thêm bao nhiêu người" hint={editing && f.acceptedPlayers ? `Đã nhận ${f.acceptedPlayers} người` : undefined}>
            <input className="control" type="number" min={Math.max(1, f.acceptedPlayers || 0)} max={30} value={f.neededPlayers} onChange={(e) => patch({ neededPlayers: e.target.value })} />
          </Field>
          <Field label="Trình độ">
            <select className="control" value={f.level} onChange={(e) => patch({ level: e.target.value })}>
              {levels.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Góp tiền mỗi người (đ)" hint="Để trống nếu miễn phí. Người chơi trả trực tiếp cho bạn, nền tảng không thu hộ.">
          <input className="control" type="number" min={0} step={5000} value={f.pricePerPlayer} onChange={(e) => patch({ pricePerPlayer: e.target.value })} placeholder="VD: 50000" />
        </Field>
        <Field label="Ghi chú cho người chơi">
          <textarea className="control" rows={3} maxLength={500} value={f.note} onChange={(e) => patch({ note: e.target.value })} placeholder="VD: Đá vui vẻ, thiếu 2 người đá cánh, mang áo tối màu." />
        </Field>
      </div>
    </Modal>
  );
}

function GameCard({ g, busy, onJoin, act, onEdit, onAttach }) {
  const [sl, st] = GAME_STATUS[g.status] || [g.status, ''];
  const [ml, mt] = MEMBER_STATUS[g.myStatus] || [];
  const inGame = g.myStatus === 'ACCEPTED';
  const asked = g.myStatus === 'PENDING';
  const notice = useLateNotice(g);
  const canJoin = Boolean(onJoin) && !g.host && g.status === 'OPEN' && !inGame && !asked;
  const pct = g.neededPlayers ? Math.min(100, Math.round((g.acceptedPlayers / g.neededPlayers) * 100)) : 0;
  return (
    <article className="card card-pad stack pickup-card" style={{ '--stack-gap': '10px' }}>
      <div className="row-between" style={{ gap: 8, flexWrap: 'wrap' }}>
        <div className="row" style={{ '--row-gap': '6px', flexWrap: 'wrap' }}>
          <span className="badge badge-info">{g.sportName}</span>
          <span className={`badge ${st}`}>{sl}</span>
          {g.status !== 'CANCELLED' && (g.hasCourt
            ? <span className="badge badge-ok"><CalendarCheck size={12} /> {g.bookingStatus === 'PENDING' ? 'Đang giữ sân' : 'Đã đặt sân'}</span>
            : <span className="badge badge-warn">Chưa chốt sân</span>)}
          {g.host && <span className="badge">Kèo của bạn</span>}
          {ml && <span className={`badge ${mt}`}>{ml}</span>}
        </div>
        {g.distanceKm != null && <small className="muted"><MapPin size={12} style={{ verticalAlign: -1 }} /> {formatKm(g.distanceKm)}</small>}
      </div>
      <div>
        <h3 className="h4" style={{ margin: 0 }}>
          {g.venueId ? <Link to={`/venues/${g.venueId}`}>{g.venueName}</Link> : placeOf(g)}
          {g.courtName ? <small className="muted"> · {g.courtName}</small> : null}
        </h3>
        <small className="muted">{g.venueId ? g.venueAddress : [g.area, g.provinceName].filter(Boolean).join(', ') || 'Chủ kèo sẽ chọn sân khi đủ người'}</small>
      </div>
      <div className="row" style={{ '--row-gap': '14px', flexWrap: 'wrap', fontSize: 14 }}>
        <span><CalendarDays size={14} style={{ verticalAlign: -2 }} /> {dayLabel(g.playDate)}</span>
        <span><Clock3 size={14} style={{ verticalAlign: -2 }} /> {g.timeSlot}</span>
        <span><Trophy size={14} style={{ verticalAlign: -2 }} /> {g.level}</span>
      </div>
      <div>
        <div className="row-between" style={{ fontSize: 13 }}><span>Đã nhận {g.acceptedPlayers}/{g.neededPlayers} người</span><strong>{g.spotsLeft > 0 ? `Còn ${g.spotsLeft} chỗ` : 'Đủ người'}</strong></div>
        <div className="pickup-meter" aria-hidden="true"><span style={{ width: `${pct}%` }} /></div>
      </div>
      <div className="row-between" style={{ fontSize: 14 }}>
        <span>Chủ kèo: <strong>{g.hostName}</strong></span>
        <strong>{Number(g.pricePerPlayer) > 0 ? `${formatVnd(g.pricePerPlayer)}/người` : 'Miễn phí'}</strong>
      </div>
      {g.note && <p className="muted" style={{ margin: 0, fontSize: 13.5, whiteSpace: 'pre-line' }}>“{g.note}”</p>}

      {inGame && g.hostPhone && (
        <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
          <a className="btn btn-sm btn-soft" href={telLink(g.hostPhone)}><Phone size={14} /> Gọi chủ kèo</a>
          <a className="btn btn-sm btn-ghost" href={zaloLink(g.hostPhone)} target="_blank" rel="noreferrer"><MessageCircle size={14} /> Zalo</a>
        </div>
      )}

      {g.host && <HostPanel g={g} busy={busy} act={act} onEdit={onEdit} onAttach={onAttach} />}

      {!g.host && (
        <div className="row" style={{ '--row-gap': '8px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          {canJoin && <Button size="sm" icon={UserPlus} disabled={busy} onClick={() => onJoin(g)}>Xin vào kèo</Button>}
          {inGame && !asked && notice.late && <small className="muted" style={{ marginRight: 'auto' }}>Kèo bắt đầu trong vòng {notice.hours} tiếng, không rời kèo được nữa. Có việc gấp hãy gọi chủ kèo.</small>}
          {(asked || (inGame && !notice.late)) && <Button size="sm" variant="ghost" icon={UserMinus} disabled={busy}
            onClick={() => window.confirm(asked ? 'Rút yêu cầu vào kèo này?' : `Rời kèo? Chủ kèo sẽ nhận thông báo. Sau mốc ${notice.hours} tiếng trước giờ chơi sẽ không rời được nữa.`) && act(() => http.post(`/pickups/${g.id}/leave`), asked ? 'Đã rút yêu cầu' : 'Đã rời kèo')}>{asked ? 'Rút yêu cầu' : 'Rời kèo'}</Button>}
        </div>
      )}
      {g.createdAt && <small className="muted">Đăng {timeAgo(g.createdAt)}</small>}
    </article>
  );
}

function HostPanel({ g, busy, act, onEdit, onAttach }) {
  const members = (g.members || []).filter((m) => m.status === 'PENDING' || m.status === 'ACCEPTED');
  const setStatus = (status, msg, confirm) => { if (confirm && !window.confirm(confirm)) return; act(() => http.put(`/pickups/${g.id}/status`, { status }), msg); };
  const live = g.status !== 'CANCELLED';
  const notice = useLateNotice(g);
  const lockedIn = notice.late && members.some((m) => m.status === 'ACCEPTED');
  return (
    <div className="stack pickup-host" style={{ '--stack-gap': '8px' }}>
      {live && !g.hasCourt && (
        <Alert tone={g.status === 'FULL' ? 'ok' : 'info'}>
          {g.status === 'FULL' ? 'Đã đủ người — đặt sân và chốt vào kèo để mọi người yên tâm.' : 'Kèo chưa có sân. Đặt sân bất cứ lúc nào rồi chốt vào kèo.'}
          <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap', marginTop: 8 }}>
            {g.venueId
              ? <Link className="btn btn-sm btn-primary" to={bookLink(g)}><CalendarCheck size={14} /> Đặt sân cho kèo</Link>
              : <Button size="sm" variant="soft" icon={MapPin} onClick={() => onEdit(g)}>Chọn sân muốn chơi</Button>}
            <Button size="sm" variant="ghost" icon={Link2} onClick={() => onAttach(g)}>Chốt lịch đã đặt</Button>
          </div>
        </Alert>
      )}
      {live && g.hasCourt && g.bookingCode && <small className="muted">Lịch sân: <Link to="/my-bookings">{g.bookingCode}</Link>{g.bookingStatus === 'PENDING' ? ' · chờ xác nhận/chuyển cọc' : ''}</small>}

      <strong style={{ fontSize: 14 }}>Người xin vào ({members.length})</strong>
      {members.length === 0 && <small className="muted">Chưa có ai. Kèo đang hiển thị cho người chơi quanh khu vực.</small>}
      {members.map((m) => {
        const [l, t] = MEMBER_STATUS[m.status] || [m.status, ''];
        return (
          <div key={m.id} className="row-between" style={{ gap: 8, flexWrap: 'wrap', fontSize: 14 }}>
            <div style={{ minWidth: 0 }}>
              <strong>{m.name}</strong> <span className="muted">· {m.players} người</span> <span className={`badge ${t}`}>{l}</span>
              {m.message && <small className="muted" style={{ display: 'block' }}>“{m.message}”</small>}
              {m.status === 'ACCEPTED' && m.phone && <small style={{ display: 'block' }}><a href={telLink(m.phone)}><Phone size={12} /> {m.phone}</a> · <a href={zaloLink(m.phone)} target="_blank" rel="noreferrer">Zalo</a></small>}
            </div>
            {m.status === 'PENDING' && live && (
              <div className="row" style={{ '--row-gap': '6px' }}>
                <Button size="sm" variant="ghost" icon={X} disabled={busy} onClick={() => act(() => http.put(`/pickups/members/${m.id}`, { accept: false }), 'Đã từ chối')}>Từ chối</Button>
                <Button size="sm" icon={Check} disabled={busy} onClick={() => act(() => http.put(`/pickups/members/${m.id}`, { accept: true }), `Đã nhận ${m.name} vào kèo`)}>Nhận</Button>
              </div>
            )}
          </div>
        );
      })}
      {live && (
        <div className="row" style={{ '--row-gap': '8px', justifyContent: 'flex-end', flexWrap: 'wrap', marginTop: 4 }}>
          <Button size="sm" variant="ghost" icon={Pencil} disabled={busy} onClick={() => onEdit(g)}>Sửa kèo</Button>
          {g.status === 'CLOSED'
            ? <Button size="sm" variant="soft" disabled={busy} onClick={() => setStatus('OPEN', 'Đã mở lại kèo')}>Mở lại</Button>
            : <Button size="sm" variant="soft" disabled={busy} onClick={() => setStatus('CLOSED', 'Đã ngừng nhận người')}>Ngừng nhận</Button>}
          {!lockedIn && <Button size="sm" variant="ghost" disabled={busy} onClick={() => setStatus('CANCELLED', 'Đã hủy kèo', `Hủy kèo? Mọi người trong kèo sẽ nhận thông báo.${g.hasCourt ? ' Lịch đặt sân của bạn vẫn giữ nguyên.' : ''}`)}>Hủy kèo</Button>}
        </div>
      )}
      {live && lockedIn && (
        <small className="muted" style={{ textAlign: 'right' }}>Kèo bắt đầu trong vòng {notice.hours} tiếng và đã có người nhận lời nên không hủy được. Có việc gấp hãy gọi cho từng người.</small>
      )}
    </div>
  );
}
