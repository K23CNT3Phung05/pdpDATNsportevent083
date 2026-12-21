import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, Award, CalendarDays, CheckCircle2, ClipboardList, Flag, Gift, Medal, MapPin, Minus, Navigation, Plus, ScrollText, Trophy, UserRound, Users, Wallet,
} from 'lucide-react';
import { Alert, Button, EmptyState, Field, Modal, PageLoader, Reveal, formatHourDate, formatVnd, useToast } from '../../components/ui';
import ComplaintDialog from '../../components/ComplaintDialog';
import { useAuth } from '../../context/AuthContext';
import { http } from '../../services/http';
import { isName, isPhone } from '../../utils/inputGuard';
import { sportImage } from '../../utils/sportImages';
import { GoogleMapEmbed, directionsUrl, formatKm, hasCoords, km } from '../../components/maps';

const asList = (v) => (Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : []);
const TOUR_BADGE = {
  OPEN: ['Đang mở đăng ký', 'badge-ok'], APPROVED: ['Sắp mở đăng ký', 'badge-info'], UPCOMING: ['Đã chốt danh sách', 'badge-info'],
  ONGOING: ['Đang thi đấu', 'badge-warn'], COMPLETED: ['Đã kết thúc', ''],
};
const REG_BADGE = { PENDING: ['Chờ ban tổ chức duyệt', 'badge-warn'], APPROVED: ['Đã được duyệt', 'badge-ok'], REJECTED: ['Bị từ chối', 'badge-danger'] };
const FALLBACK = 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1400&q=70';
const fmtDate = (d) => new Date(d).toLocaleDateString('vi-VN');
const fmtTime = (v) => formatHourDate(v, { weekday: true });

/** Public tournament page: details, teams, fixtures, standings and online team registration. */
export default function TournamentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const toast = useToast();
  const { user, isAuthenticated, viewOnly, roleLabel } = useAuth();
  const [tour, setTour] = useState(undefined);
  const [matches, setMatches] = useState([]);
  const [standings, setStandings] = useState([]);
  const [mine, setMine] = useState([]);
  const [tab, setTab] = useState('overview');
  const [form, setForm] = useState(null);
  const [myTeams, setMyTeams] = useState([]);
  // Picking one of the user's saved teams ("Đội của tôi") fills the form with it.
  const pickTeam = (teamId) => {
    const t = myTeams.find((x) => String(x.id) === teamId);
    if (!t) return;
    setForm((f) => ({ ...f, teamName: t.name || f.teamName, captainName: t.captainName || f.captainName, phone: t.phone || f.phone, memberCount: t.memberCount || f.memberCount }));
  };
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const [report, setReport] = useState(null);

  const load = async () => {
    const t = await http.get(`/tournaments/${id}`, { auth: false }).catch(() => null);
    setTour(t?.data ?? t ?? null);
    const [m, s] = await Promise.all([
      http.get(`/matches/tournament/${id}`, { auth: false }).catch(() => []),
      http.get(`/tournaments/${id}/standings`, { auth: false }).catch(() => []),
    ]);
    setMatches(asList(m));
    setStandings(asList(s));
    if (isAuthenticated) http.get('/tournaments/my-registrations').then((r) => setMine(asList(r).filter((x) => String(x.tournamentId) === String(id)))).catch(() => {});
  };
  useEffect(() => { load(); }, [id, isAuthenticated]); // eslint-disable-line react-hooks/exhaustive-deps

  const teams = useMemo(() => asList(tour?.registeredTeamsList), [tour]);

  // Courts on SportEvent within 10 km of the playing ground, same sport first, for teams who want to practise there.
  const [venues, setVenues] = useState([]);
  useEffect(() => { http.get('/venues', { auth: false }).then((v) => setVenues(asList(v))).catch(() => {}); }, []);
  const nearby = useMemo(() => {
    if (!hasCoords(tour)) return [];
    const sport = String(tour.sport || '').toLowerCase();
    return venues.filter((v) => hasCoords(v))
      .map((v) => ({ v, d: km(tour, v) }))
      .filter((x) => x.d <= 10)
      .sort((a, b) => Number(String(b.v.sportName || '').toLowerCase() === sport) - Number(String(a.v.sportName || '').toLowerCase() === sport) || a.d - b.d)
      .slice(0, 4);
  }, [tour, venues]);
  const approvedTeams = teams.filter((t) => t.status === 'APPROVED');
  const rounds = useMemo(() => {
    const map = new Map();
    matches.forEach((m) => { const k = m.roundName || 'Khác'; if (!map.has(k)) map.set(k, []); map.get(k).push(m); });
    return [...map.entries()];
  }, [matches]);

  if (tour === undefined) return <PageLoader />;
  if (!tour) {
    return <section className="container page"><div className="card card-pad"><EmptyState icon={Trophy} title="Không tìm thấy giải đấu" action={<Link className="btn btn-primary" to="/tournaments">Xem các giải khác</Link>}>Giải có thể đã bị ẩn hoặc đường dẫn không đúng.</EmptyState></div></section>;
  }

  const [label, tone] = TOUR_BADGE[tour.status] || [tour.status, ''];
  const cats = asList(tour.categories).length ? asList(tour.categories) : ['Hạng mục chung'];
  const fee = Number(tour.fee || tour.entryFee || 0);
  const taken = Number(tour.currentTeams || 0);
  const left = Math.max(0, tour.maxTeams - taken);
  const isOrganizer = user && (Number(user.id || user.userId) === Number(tour.organizerId));
  const activeMine = mine.find((r) => r.status !== 'REJECTED');
  const canRegister = tour.status === 'OPEN' && left > 0 && !activeMine && !isOrganizer && new Date(tour.startDate) > new Date();

  const openForm = () => {
    if (!isAuthenticated) { navigate('/login', { state: { from: pathname } }); return; }
    setError('');
    setForm({ teamName: '', captainName: user?.fullName || '', phone: user?.phone || '', email: user?.email || '', category: cats[0], memberCount: 7, members: '', paymentMethod: 'BANK_TRANSFER', note: '' });
    http.get('/teams/my-teams').then((r) => setMyTeams(asList(r))).catch(() => setMyTeams([]));
    if (!user?.phone) {
      http.get('/user/me').then((me) => {
        const p = me?.data ?? me;
        if (p?.phone) setForm((f) => (f && !f.phone ? { ...f, phone: p.phone } : f));
      }).catch(() => {});
    }
  };
  const listed = form ? form.members.split('\n').filter((l) => l.trim()).length : 0;

  // CN: Dang ky giai dau: gui doi va hang muc len /api/tournaments/register
  const submit = async (e) => {
    e.preventDefault();
    if (!isName(form.captainName)) { setError('Tên trưởng đoàn chỉ gồm chữ cái và khoảng trắng.'); return; }
    if (!isPhone(form.phone)) { setError('Số điện thoại chưa đúng định dạng (10–11 số, bắt đầu bằng 0).'); return; }
    setBusy(true); setError('');
    try {
      const res = await http.post('/tournaments/register', { ...form, tournamentId: tour.id, phone: form.phone.replace(/[\s.]/g, ''), memberCount: Math.max(Number(form.memberCount) || 1, listed) });
      setDone(res?.data ?? res);
      setForm(null);
      toast.success('Đã gửi đăng ký', 'Ban tổ chức sẽ duyệt và thông báo cho bạn.');
      load();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const TABS = [['overview', 'Tổng quan', ScrollText], ['teams', `Đội tham gia (${teams.length})`, Users], ['matches', `Lịch thi đấu (${matches.length})`, CalendarDays], ['standings', 'Bảng xếp hạng', Trophy]];

  return (
    <section className="container page">
      <Link to="/tournaments" className="btn btn-ghost btn-sm" style={{ marginBottom: 12 }}><ArrowLeft size={15} /> Tất cả giải đấu</Link>
      <Reveal className="vd-hero">
        <img src={tour.imageUrl || tour.image || sportImage(tour.sport, 1400)} alt="" onError={(e) => { e.currentTarget.src = FALLBACK; }} />
        <div className="vd-hero-info">
          <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}><span className="badge">{tour.sport}</span><span className={`badge ${tone}`} style={{ background: undefined }}>{label}</span></div>
          <h1 className="h1">{tour.name}</h1>
          <p style={{ opacity: .9, fontSize: 14.5 }}><CalendarDays size={15} style={{ verticalAlign: -2 }} /> {fmtDate(tour.startDate)} – {fmtDate(tour.endDate)}{tour.location ? <> · <MapPin size={15} style={{ verticalAlign: -2 }} /> {tour.location}</> : null}</p>
        </div>
      </Reveal>

      <div className="vd-layout">
        <div className="stack" style={{ '--stack-gap': '16px' }}>
          <div className="segmented" role="tablist" style={{ display: 'flex', overflowX: 'auto', maxWidth: '100%' }}>
            {TABS.map(([v, l, Icon]) => <button key={v} type="button" role="tab" aria-selected={tab === v} onClick={() => setTab(v)} style={{ whiteSpace: 'nowrap' }}><Icon size={14} style={{ display: 'inline', verticalAlign: -2 }} /> {l}</button>)}
          </div>

          {tab === 'overview' && (
            <div className="stack" style={{ '--stack-gap': '14px' }}>
              {tour.awards && (
                <div className="card card-pad stack" style={{ '--stack-gap': '14px' }}>
                  <h2 className="h3"><Trophy size={18} style={{ display: 'inline', verticalAlign: -3 }} /> Kết quả chung cuộc</h2>
                  <div className="podium">
                    <div className="podium-step is-2"><Medal size={26} color="#94a3b8" /><small>Á quân</small><strong>{tour.awards.runnerUp || '—'}</strong></div>
                    <div className="podium-step is-1"><Trophy size={32} color="#d4a017" /><small>Vô địch</small><strong style={{ fontSize: 17 }}>{tour.awards.champion}</strong></div>
                    <div className="podium-step is-3"><Medal size={26} color="#c2773a" /><small>Hạng ba</small><strong>{tour.awards.thirdPlace || '—'}</strong></div>
                  </div>
                  {(tour.awards.topScorer || tour.awards.bestPlayer) && (
                    <div className="row" style={{ '--row-gap': '10px', flexWrap: 'wrap' }}>
                      {tour.awards.topScorer && <span className="badge badge-ok badge-wrap"><Award size={13} /> Vua phá lưới: {tour.awards.topScorer}</span>}
                      {tour.awards.bestPlayer && <span className="badge badge-info badge-wrap"><Award size={13} /> Cầu thủ xuất sắc: {tour.awards.bestPlayer}</span>}
                    </div>
                  )}
                  {tour.awards.note && <p className="muted" style={{ fontSize: 14 }}>{tour.awards.note}</p>}
                </div>
              )}
              <div className="card card-pad stack" style={{ '--stack-gap': '10px' }}>
                <h2 className="h3">Giới thiệu</h2>
                <p style={{ color: 'var(--ink-2)', lineHeight: 1.7, whiteSpace: 'pre-line' }}>{tour.description || 'Ban tổ chức chưa thêm mô tả.'}</p>
                <div className="row" style={{ '--row-gap': '6px', flexWrap: 'wrap' }}>{cats.map((c) => <span key={c} className="badge badge-info">{c}</span>)}</div>
              </div>
              {tour.rules && <div className="card card-pad stack" style={{ '--stack-gap': '8px' }}><h2 className="h3"><ClipboardList size={18} style={{ display: 'inline', verticalAlign: -3 }} /> Điều lệ</h2><p style={{ color: 'var(--ink-2)', lineHeight: 1.7, whiteSpace: 'pre-line' }}>{tour.rules}</p></div>}
              {tour.prizes && <div className="card card-pad stack" style={{ '--stack-gap': '8px' }}><h2 className="h3"><Gift size={18} style={{ display: 'inline', verticalAlign: -3 }} /> Giải thưởng</h2><p style={{ color: 'var(--ink-2)', lineHeight: 1.7, whiteSpace: 'pre-line' }}>{tour.prizes}</p></div>}
            </div>
          )}

          {tab === 'teams' && (
            <div className="card" style={{ overflow: 'hidden' }}>
              {teams.length === 0 ? <div className="card-pad"><EmptyState icon={Users} title="Chưa có đội đăng ký">Hãy là đội đầu tiên ghi danh!</EmptyState></div> : teams.map((t, i) => (
                <div key={t.id} className="hist-row" style={{ padding: '12px 18px' }}>
                  <span className="avatar" style={{ borderRadius: 10 }}>{i + 1}</span>
                  <div style={{ minWidth: 0 }}><strong>{t.teamName}</strong><p className="muted" style={{ fontSize: 12.5 }}>{t.category} · Trưởng đoàn {t.captain}</p></div>
                  <span className={`badge ${t.status === 'APPROVED' ? 'badge-ok' : 'badge-warn'}`} style={{ marginLeft: 'auto' }}>{t.status === 'APPROVED' ? 'Đã duyệt' : 'Chờ duyệt'}</span>
                </div>
              ))}
            </div>
          )}

          {tab === 'matches' && (matches.length === 0
            ? <div className="card card-pad"><EmptyState icon={CalendarDays} title="Chưa có lịch thi đấu">Lịch sẽ được ban tổ chức công bố sau khi chốt danh sách đội.</EmptyState></div>
            : rounds.map(([round, list]) => (
              <div key={round} className="stack" style={{ '--stack-gap': '8px' }}>
                <h3 className="h3">{round}</h3>
                {list.map((m) => {
                  const fin = m.status === 'COMPLETED';
                  return (
                    <div key={m.id} className="match-row" style={{ gridTemplateColumns: '150px minmax(0,1fr) auto minmax(0,1fr)' }}>
                      <div className="when muted" style={{ fontSize: 12.5 }} title={m.location}><strong style={{ color: 'var(--ink)' }}>{fmtTime(m.matchTime)}</strong><span>{m.location}</span></div>
                      <span className="team right">{m.team1Name}</span>
                      <span className={`match-score${fin ? ' done' : ''}`}>{fin ? `${m.team1Score} - ${m.team2Score}` : 'vs'}</span>
                      <span className="team">{m.team2Name}</span>
                    </div>
                  );
                })}
              </div>
            )))}

          {tab === 'standings' && (
            <div className="card" style={{ overflow: 'hidden' }}>
              {standings.length === 0 ? <div className="card-pad"><EmptyState icon={Trophy} title="Chưa có kết quả">Bảng xếp hạng cập nhật ngay khi có tỷ số trận đầu tiên.</EmptyState></div> : (
                <div className="table-wrap"><table className="table">
                  <thead><tr><th>#</th><th>Đội</th><th>Trận</th><th>T-H-B</th><th>Hiệu số</th><th>Điểm</th></tr></thead>
                  <tbody>{standings.map((s, i) => <tr key={s.teamName} className={i < 2 ? 'top' : ''}><td>{i + 1}</td><td><strong>{s.teamName}</strong></td><td>{s.played}</td><td>{s.won}-{s.drawn}-{s.lost}</td><td>{s.goalDifference > 0 ? `+${s.goalDifference}` : s.goalDifference}</td><td><strong style={{ color: 'var(--brand-700)' }}>{s.points}</strong></td></tr>)}</tbody>
                </table></div>
              )}
            </div>
          )}
        </div>

        <aside className="vd-book">
          <div className="card card-pad stack" style={{ '--stack-gap': '14px' }}>
            <div><small className="muted" style={{ fontSize: 12.5 }}>Lệ phí tham gia</small><div style={{ fontSize: 28, fontWeight: 800, color: 'var(--brand-700)', letterSpacing: '-.02em' }}>{fee ? formatVnd(fee) : 'Miễn phí'}<small style={{ fontSize: 13, color: 'var(--muted)', fontWeight: 600 }}>{fee ? ' / đội' : ''}</small></div></div>
            <div>
              <div className="row-between" style={{ fontSize: 13.5 }}><span><strong>{taken}</strong>/{tour.maxTeams} đội đã đăng ký</span><span className="muted">{approvedTeams.length} đã duyệt</span></div>
              <div className={`meter${left <= 2 ? ' warn' : ''}`} style={{ marginTop: 8 }}><i style={{ width: `${Math.min(100, (taken / Math.max(1, tour.maxTeams)) * 100)}%` }} /></div>
              {tour.status === 'OPEN' && <p style={{ fontSize: 12.5, marginTop: 6, color: left <= 2 ? 'var(--warn)' : 'var(--muted)', fontWeight: 600 }}>{left ? `Còn ${left} suất` : 'Đã đủ số đội'}</p>}
            </div>
            <div className="stack" style={{ '--stack-gap': '6px', fontSize: 13.5, color: 'var(--ink-2)' }}>
              <span><CalendarDays size={14} style={{ verticalAlign: -2 }} /> {fmtDate(tour.startDate)} – {fmtDate(tour.endDate)}</span>
              {tour.location && <span><MapPin size={14} style={{ verticalAlign: -2 }} /> {tour.location}</span>}
              <span><UserRound size={14} style={{ verticalAlign: -2 }} /> Ban tổ chức: {tour.creatorName || 'SportEvent'}</span>
            </div>

            {activeMine ? (
              <Alert tone={activeMine.status === 'APPROVED' ? 'ok' : 'info'}>
                Đội <strong>{activeMine.teamName}</strong> ({activeMine.regCode}): {REG_BADGE[activeMine.status]?.[0]}.
                {Number(activeMine.fee) > 0 && <> Lệ phí: <strong>{activeMine.paymentStatus === 'SUCCESS' ? 'đã đóng' : 'chưa đóng'}</strong>.</>}
              </Alert>
            ) : mine.some((r) => r.status === 'REJECTED') && <Alert tone="danger">Đăng ký trước bị từ chối: {mine.find((r) => r.status === 'REJECTED')?.rejectionReason}. Bạn có thể đăng ký lại.</Alert>}

            {isOrganizer ? <Link to="/organizer/dashboard" className="btn btn-primary btn-block">Quản lý giải này</Link>
              : viewOnly ? <Alert tone="info">Tài khoản {roleLabel.toLowerCase()} chỉ xem giải. Đội đăng ký bằng tài khoản khách hàng.</Alert>
              : <Button block size="lg" icon={canRegister ? Users : undefined} disabled={!canRegister && isAuthenticated} onClick={openForm}>
                {canRegister || !isAuthenticated ? (isAuthenticated ? 'Đăng ký đội' : 'Đăng nhập để đăng ký') : activeMine ? 'Bạn đã đăng ký giải này' : tour.status === 'OPEN' && !left ? 'Đã đủ đội' : 'Không nhận đăng ký'}
              </Button>}
            <p className="muted" style={{ fontSize: 12 }}>Đăng ký miễn phí; lệ phí đóng cho ban tổ chức sau khi đội được duyệt.</p>
            {isAuthenticated && !viewOnly && (
              <button type="button" className="link-btn muted" style={{ fontSize: 12.5 }} onClick={() => setReport({ type: 'TOURNAMENT', id: tour.id, label: tour.name })}>
                <Flag size={12} style={{ verticalAlign: -2 }} /> Báo cáo giải đấu
              </button>
            )}
          </div>

          {(hasCoords(tour) || tour.location) && (
            <div className="card card-pad stack" style={{ '--stack-gap': '12px', marginTop: 14 }}>
              <h2 className="h3">Sân thi đấu</h2>
              {tour.location && <p className="muted" style={{ fontSize: 13.5 }}><MapPin size={14} style={{ verticalAlign: -2 }} /> {tour.location}</p>}
              <GoogleMapEmbed lat={tour.lat} lng={tour.lng} query={tour.location} height={200} title={`Bản đồ sân thi đấu ${tour.name}`} />
              <a href={directionsUrl({ name: tour.location, lat: tour.lat, lng: tour.lng })} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-block">
                <Navigation size={16} /> Chỉ đường tới sân thi đấu
              </a>
              {nearby.length > 0 && (
                <div className="stack" style={{ '--stack-gap': '8px' }}>
                  <strong style={{ fontSize: 14 }}>Sân gần đó để tập luyện</strong>
                  {nearby.map(({ v, d }) => (
                    <Link key={v.id} to={`/venues/${v.id}`} className="row-between" style={{ fontSize: 13.5, gap: 10 }}>
                      <span style={{ minWidth: 0 }}><strong style={{ display: 'block' }}>{v.name}</strong><small className="muted">{v.sportName}{v.pricePerHour ? ` · ${formatVnd(v.pricePerHour)}/giờ` : ''}</small></span>
                      <small className="muted" style={{ whiteSpace: 'nowrap' }}>{formatKm(d)}</small>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </aside>
      </div>

      <ComplaintDialog target={report} onClose={() => setReport(null)} />

      <Modal size="lg" open={Boolean(form)} onClose={() => setForm(null)} title={`Đăng ký: ${tour.name}`}
        footer={<><Button variant="ghost" onClick={() => setForm(null)}>Hủy</Button><Button type="submit" form="reg-form" loading={busy} icon={CheckCircle2}>Gửi đăng ký</Button></>}>
        {form && (
          <form id="reg-form" onSubmit={submit} className="stack" style={{ '--stack-gap': '12px' }}>
            <Alert tone="danger">{error}</Alert>
            {myTeams.length > 0 && (
              <Field label="Chọn đội của bạn" htmlFor="r-myteam" hint="Lấy sẵn tên đội, trưởng đoàn, số điện thoại và số thành viên từ mục Đội của tôi.">
                <select id="r-myteam" className="control" defaultValue="" onChange={(e) => pickTeam(e.target.value)}>
                  <option value="">Nhập thông tin đội mới</option>
                  {myTeams.map((t) => <option key={t.id} value={t.id}>{t.name}{t.sport ? ` · ${t.sport}` : ''}</option>)}
                </select>
              </Field>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
              <Field label="Tên đội / VĐV *" htmlFor="r-team"><input id="r-team" required maxLength={150} className="control" value={form.teamName} onChange={(e) => setForm({ ...form, teamName: e.target.value })} /></Field>
              <Field label="Hạng mục" htmlFor="r-cat"><select id="r-cat" className="control" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{cats.map((c) => <option key={c}>{c}</option>)}</select></Field>
              <Field label="Trưởng đoàn *" htmlFor="r-cap"><input id="r-cap" required maxLength={120} autoComplete="name" className="control" value={form.captainName} onChange={(e) => setForm({ ...form, captainName: e.target.value })} /></Field>
              <Field label="Số điện thoại *" htmlFor="r-phone"><input id="r-phone" required type="tel" maxLength={13} className="control" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
            </div>
            <Field label="Email liên hệ" htmlFor="r-mail"><input id="r-mail" type="email" className="control" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
            <Field label="Số thành viên (kể cả trưởng đoàn)" htmlFor="r-count" hint={listed > Number(form.memberCount) ? `Danh sách có ${listed} người, sẽ ghi nhận ${listed}.` : undefined}>
              <div className="qty" style={{ width: 'fit-content' }}>
                <button type="button" aria-label="Giảm" onClick={() => setForm({ ...form, memberCount: Math.max(1, Number(form.memberCount) - 1) })}><Minus size={15} /></button>
                <input id="r-count" type="number" min={1} max={60} value={form.memberCount} onChange={(e) => setForm({ ...form, memberCount: e.target.value })} style={{ width: 56, textAlign: 'center', border: 0, background: 'transparent', fontWeight: 700 }} />
                <button type="button" aria-label="Tăng" onClick={() => setForm({ ...form, memberCount: Math.min(60, Number(form.memberCount) + 1) })}><Plus size={15} /></button>
              </div>
            </Field>
            <Field label="Danh sách thành viên (mỗi dòng một người)" htmlFor="r-mem" hint="Không bắt buộc — có thể bổ sung với ban tổ chức sau.">
              <textarea id="r-mem" rows={4} maxLength={2000} className="control" placeholder={'Nguyễn Văn A - số 10\nTrần Văn B - thủ môn'} value={form.members} onChange={(e) => setForm({ ...form, members: e.target.value })} />
            </Field>
            {fee > 0 && (
              <Field label="Cách đóng lệ phí">
                <div className="segmented" style={{ width: 'fit-content' }}>
                  {[['BANK_TRANSFER', 'Chuyển khoản'], ['CASH', 'Tiền mặt']].map(([v, l]) => <button key={v} type="button" aria-pressed={form.paymentMethod === v} onClick={() => setForm({ ...form, paymentMethod: v })}><Wallet size={14} style={{ display: 'inline', verticalAlign: -2 }} /> {l}</button>)}
                </div>
              </Field>
            )}
            <Field label="Ghi chú cho ban tổ chức" htmlFor="r-note"><textarea id="r-note" rows={2} maxLength={500} className="control" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(done)} onClose={() => setDone(null)} title="Đăng ký thành công 🎉" footer={<Button onClick={() => { setDone(null); setTab('teams'); }}>Xem danh sách đội</Button>}>
        {done && (
          <div className="stack" style={{ '--stack-gap': '8px', fontSize: 14 }}>
            <p>Mã đăng ký: <strong style={{ fontSize: 18, color: 'var(--brand-700)' }}>{done.regCode}</strong></p>
            <p>Đội <strong>{done.teamName}</strong> · {done.memberCount} thành viên · {done.category}</p>
            {Number(done.fee) > 0 && <Alert tone="info">Lệ phí {formatVnd(done.fee)} — đóng {done.paymentMethod === 'CASH' ? 'tiền mặt' : 'chuyển khoản'} cho ban tổ chức sau khi đội được duyệt. Ghi mã <strong>{done.regCode}</strong> trong nội dung chuyển khoản.</Alert>}
            <p className="muted">Theo dõi trạng thái ở mục <Link to="/profile">Tài khoản → Giải đấu</Link>.</p>
          </div>
        )}
      </Modal>
    </section>
  );
}
