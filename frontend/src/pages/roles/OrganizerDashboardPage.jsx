import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BadgeCheck, Building2, CalendarClock, CalendarPlus, CheckCircle2, Download, Eye, Flag, Medal, Pencil, Phone, Plus, Search, Send, Shuffle,
  Trash2, Trophy, Undo2, Users, Wallet, XCircle,
} from 'lucide-react';
import { Alert, Button, EmptyState, Field, Modal, Reveal, Skeleton, formatHourDate, formatVnd, timeAgo, useToast } from '../../components/ui';
import { initials, useAuth } from '../../context/AuthContext';
import { http } from '../../services/http';
import { plusDays, today } from '../../utils/date';
import ImagePicker from '../../components/ImagePicker';
import { LocationPicker, hasCoords } from '../../components/maps';
import ReasonField from '../../components/ReasonField';
import { ComplaintConversation } from '../../components/ComplaintThread';
import { COMPLAINT_STATUS } from '../owner/ownerShared';

const asList = (v) => (Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : []);
const TOUR_STATUS = {
  PENDING: ['Chờ duyệt', 'badge-warn'], APPROVED: ['Đã duyệt', 'badge-info'], OPEN: ['Đang mở đăng ký', 'badge-ok'],
  UPCOMING: ['Đã chốt danh sách', 'badge-info'], ONGOING: ['Đang thi đấu', 'badge-info'], COMPLETED: ['Đã kết thúc', ''],
  CANCELLED: ['Đã hủy', 'badge-danger'], REJECTED: ['Bị từ chối', 'badge-danger'],
};
const LIFECYCLE = [['OPEN', 'Mở đăng ký'], ['UPCOMING', 'Chốt danh sách'], ['ONGOING', 'Đang thi đấu'], ['COMPLETED', 'Kết thúc'], ['CANCELLED', 'Hủy giải']];
const REG_STATUS = { PENDING: ['Chờ duyệt', 'badge-warn'], APPROVED: ['Đã duyệt', 'badge-ok'], REJECTED: ['Từ chối', 'badge-danger'] };
const TABS = [
  ['teams', 'Đội đăng ký', Users], ['fees', 'Lệ phí', Wallet], ['matches', 'Lịch thi đấu', CalendarClock], ['venues', 'Thuê sân', Building2],
  ['standings', 'Bảng xếp hạng', Trophy], ['awards', 'Tổng kết', Medal], ['complaints', 'Phản ánh', Flag], ['info', 'Thông tin giải', Pencil],
];
const RENTAL_STATUS = { PENDING: ['Chờ chủ sân duyệt', 'badge-warn'], APPROVED: ['Đã giữ sân', 'badge-ok'], REJECTED: ['Chủ sân từ chối', 'badge-danger'], CANCELLED: ['Đã hủy', ''] };
const REJECT_REASONS = ['Thiếu thông tin thành viên', 'Không đúng hạng mục', 'Giải đã đủ đội', 'Trùng đội đã đăng ký'];

const emptyTour = () => ({ name: '', sport: 'Bóng đá', location: '', lat: '', lng: '', startDate: plusDays(14), endDate: plusDays(21), maxTeams: 16, fee: 1000000, categories: 'Sân 7 người', description: '', rules: '', prizes: '', imageUrl: '' });
const fmtTime = (v) => formatHourDate(v);
const isPaid = (r) => r.paymentStatus === 'SUCCESS';

/** Organizer workspace: run tournaments, approve teams, track entry fees and fixtures. No shop access. */
export default function OrganizerDashboardPage() {
  const toast = useToast();
  const { user } = useAuth();
  const [sports, setSports] = useState([]);
  const [tours, setTours] = useState(null);
  const [regsByTour, setRegsByTour] = useState({});
  const [selectedId, setSelectedId] = useState(null);
  const [tab, setTab] = useState('teams');
  const [matches, setMatches] = useState([]);
  const [standings, setStandings] = useState([]);
  const [busy, setBusy] = useState(false);

  const [regFilter, setRegFilter] = useState('ALL');
  const [query, setQuery] = useState('');
  const [rejecting, setRejecting] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [roster, setRoster] = useState(null);
  const [tourForm, setTourForm] = useState(null); // { mode: 'create' | 'edit', data }
  const [formError, setFormError] = useState('');
  const [matchForm, setMatchForm] = useState(null);
  const [genForm, setGenForm] = useState(null);
  const [scoreFor, setScoreFor] = useState(null);
  const [rentals, setRentals] = useState([]);
  const [allVenues, setAllVenues] = useState([]);
  const [rentalForm, setRentalForm] = useState(null);
  const [rentalSlots, setRentalSlots] = useState(null);
  const [awards, setAwards] = useState(null);
  const loadRentals = useCallback(() => http.get('/organizer/rental-requests').then((d) => setRentals(asList(d))).catch(() => {}), []);
  const [complaints, setComplaints] = useState([]);
  const loadComplaints = useCallback(() => http.get('/complaints/about-me').then((d) => setComplaints(asList(d))).catch(() => {}), []);
  useEffect(() => { loadComplaints(); }, [loadComplaints]);

  const loadTours = useCallback(async (keepId) => {
    const list = asList(await http.get('/tournaments/my-tournaments').catch(() => []));
    // Live events first (soonest first), then waiting for review, then finished ones.
    const rank = (t) => (['ONGOING', 'OPEN', 'UPCOMING', 'APPROVED'].includes(t.status) ? 0 : ['PENDING', 'REJECTED'].includes(t.status) ? 1 : 2);
    list.sort((a, b) => rank(a) - rank(b) || String(a.startDate).localeCompare(String(b.startDate)));
    setTours(list);
    const entries = await Promise.all(list.map((t) => http.get(`/tournaments/${t.id}/registrations`).then((r) => [t.id, asList(r)]).catch(() => [t.id, []])));
    setRegsByTour(Object.fromEntries(entries));
    // Default to the live event with the most teams waiting for a decision.
    const pendingOf = (t) => (Object.fromEntries(entries)[t.id] || []).filter((r) => r.status === 'PENDING').length;
    const live = list.filter((t) => ['OPEN', 'UPCOMING', 'ONGOING'].includes(t.status));
    const pick = [...live].sort((a, b) => pendingOf(b) - pendingOf(a))[0] || list[0];
    setSelectedId((cur) => keepId ?? cur ?? pick?.id ?? null);
  }, []);

  const loadDetail = useCallback(async (id) => {
    if (!id) return;
    const [m, s, r] = await Promise.all([
      http.get(`/matches/tournament/${id}`).catch(() => []),
      http.get(`/tournaments/${id}/standings`).catch(() => []),
      http.get(`/tournaments/${id}/registrations`).catch(() => null),
    ]);
    setMatches(asList(m));
    setStandings(asList(s));
    if (r) setRegsByTour((prev) => ({ ...prev, [id]: asList(r) }));
  }, []);

  useEffect(() => {
    loadTours();
    loadRentals();
    http.get('/sports', { auth: false }).then((s) => setSports(asList(s))).catch(() => {});
    http.get('/venues', { auth: false }).then((v) => setAllVenues(asList(v))).catch(() => {});
  }, [loadTours, loadRentals]);
  useEffect(() => { loadDetail(selectedId); }, [selectedId, loadDetail]);
  // Free / taken slots of the court and day chosen in the rental form.
  useEffect(() => {
    if (!rentalForm?.venueId || !rentalForm?.playDate) { setRentalSlots(null); return undefined; }
    let alive = true;
    setRentalSlots(null);
    http.get(`/pricing/venues/${rentalForm.venueId}?date=${rentalForm.playDate}`, { auth: false })
      .then((p) => alive && setRentalSlots((p?.data ?? p)?.slots || []))
      .catch(() => alive && setRentalSlots([]));
    return () => { alive = false; };
  }, [rentalForm?.venueId, rentalForm?.playDate]);

  const tour = tours?.find((t) => t.id === selectedId) || null;
  const tourComplaints = complaints.filter((c) => c.targetType === 'TOURNAMENT' && c.targetId === selectedId);
  const regs = regsByTour[selectedId] || [];
  const approved = regs.filter((r) => r.status === 'APPROVED');
  const fee = Number(tour?.fee || 0);

  const money = useMemo(() => {
    const paid = approved.filter(isPaid);
    const unpaid = approved.filter((r) => !isPaid(r));
    const collected = paid.reduce((s, r) => s + Number(r.fee || 0), 0);
    const outstanding = unpaid.reduce((s, r) => s + Number(r.fee || 0), 0);
    return { paid, unpaid, collected, outstanding, expected: collected + outstanding, members: approved.reduce((s, r) => s + Number(r.memberCount || 1), 0) };
  }, [approved]);

  const overall = useMemo(() => {
    const all = Object.values(regsByTour).flat();
    const appr = all.filter((r) => r.status === 'APPROVED');
    return {
      running: (tours || []).filter((t) => ['OPEN', 'UPCOMING', 'ONGOING'].includes(t.status)).length,
      teams: appr.length,
      pending: all.filter((r) => r.status === 'PENDING').length,
      collected: appr.filter(isPaid).reduce((s, r) => s + Number(r.fee || 0), 0),
      outstanding: appr.filter((r) => !isPaid(r)).reduce((s, r) => s + Number(r.fee || 0), 0),
    };
  }, [regsByTour, tours]);

  const shownRegs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return regs
      .filter((r) => regFilter === 'ALL' || (regFilter === 'UNPAID' ? r.status === 'APPROVED' && !isPaid(r) : r.status === regFilter))
      .filter((r) => !q || [r.teamName, r.captainName, r.phone, r.regCode].some((v) => String(v || '').toLowerCase().includes(q)))
      .sort((a, b) => (a.status === 'PENDING' ? -1 : 0) - (b.status === 'PENDING' ? -1 : 0));
  }, [regs, regFilter, query]);

  const run = async (fn, okTitle, okBody) => {
    setBusy(true);
    try { await fn(); if (okTitle) toast.success(okTitle, okBody); await loadDetail(selectedId); }
    catch (e) { toast.error('Không thực hiện được', e.message); }
    finally { setBusy(false); }
  };

  const decide = (r, status, reason) => run(async () => {
    await http.put(`/tournaments/registrations/${r.id}/status`, { status, reason: reason || '' });
    setRejecting(null);
  }, status === 'APPROVED' ? 'Đã duyệt đội' : 'Đã từ chối đội', r.teamName);

  const setPaid = (r, paid) => run(
    () => http.patch(`/tournaments/registrations/${r.id}/payment-status`, { paymentStatus: paid ? 'SUCCESS' : 'PENDING' }),
    paid ? 'Đã ghi nhận lệ phí' : 'Đã chuyển về chưa thu', `${r.teamName} · ${formatVnd(r.fee)}`,
  );

  const exportCsv = () => {
    const head = ['Mã', 'Đội', 'Trưởng đoàn', 'SĐT', 'Hạng mục', 'Thành viên', 'Trạng thái', 'Lệ phí', 'Thanh toán', 'Ngày thu'];
    const rows = regs.map((r) => [r.regCode, r.teamName, r.captainName, r.phone, r.category, r.memberCount || 1, REG_STATUS[r.status]?.[0] || r.status, r.fee || 0, isPaid(r) ? 'Đã đóng' : 'Chưa đóng', r.paidAt ? new Date(r.paidAt).toLocaleString('vi-VN') : '']);
    const csv = [head, ...rows].map((row) => row.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `doi-dang-ky-${tour?.id || 'giai'}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  };

  const saveTour = async (e) => {
    e.preventDefault();
    const d = tourForm.data;
    if (d.endDate < d.startDate) { setFormError('Ngày kết thúc phải sau ngày bắt đầu.'); return; }
    if (!String(d.location || '').trim()) { setFormError('Vui lòng nhập địa điểm thi đấu.'); return; }
    if (!hasCoords({ lat: d.lat, lng: d.lng })) { setFormError('Vui lòng ghim vị trí sân thi đấu trên bản đồ để các đội tìm đường.'); return; }
    setBusy(true); setFormError('');
    try {
      const { lat, lng, ...rest } = d;
      const body = {
        ...rest, location: d.location.trim(), latitude: Number(lat), longitude: Number(lng),
        maxTeams: Number(d.maxTeams), fee: Number(d.fee || 0), categories: Array.isArray(d.categories) ? d.categories.join(', ') : d.categories,
      };
      const saved = tourForm.mode === 'create' ? await http.post('/tournaments', body) : await http.put(`/tournaments/${tour.id}`, body);
      toast.success(tourForm.mode === 'create' ? 'Đã tạo giải và mở đăng ký' : 'Đã lưu thông tin giải', d.name);
      setTourForm(null);
      await loadTours(saved?.id ?? saved?.data?.id ?? selectedId);
    } catch (err) { setFormError(err.message); } finally { setBusy(false); }
  };

  const changeStatus = (status) => run(async () => {
    await http.put(`/tournaments/${tour.id}`, { ...tour, categories: (tour.categories || []).join(', '), imageUrl: tour.imageUrl || tour.image, status });
    await loadTours(tour.id);
  }, 'Đã cập nhật trạng thái giải', TOUR_STATUS[status]?.[0]);

  const saveMatch = (e) => { e.preventDefault(); run(async () => {
    if (matchForm.team1Name === matchForm.team2Name) throw new Error('Hai đội phải khác nhau.');
    await http.post('/matches', { ...matchForm, tournamentId: tour.id });
    setMatchForm(null);
  }, 'Đã thêm trận đấu'); };

  const generate = (e) => { e.preventDefault(); run(async () => {
    const list = asList(await http.post(`/matches/tournament/${tour.id}/generate`, { ...genForm, perDay: Number(genForm.perDay), minutesApart: Number(genForm.minutesApart) }));
    setGenForm(null);
    toast.success(`Đã xếp ${list.length} trận vòng tròn`, 'Mỗi đội gặp nhau một lần.');
  }); };

  const saveScore = (e) => { e.preventDefault(); run(async () => {
    await http.put(`/matches/${scoreFor.id}/result`, { team1Score: Number(scoreFor.s1), team2Score: Number(scoreFor.s2), status: 'COMPLETED' });
    setScoreFor(null);
  }, 'Đã lưu tỷ số', 'Bảng xếp hạng đã cập nhật.'); };

  const tourRentals = rentals.filter((r) => r.tournamentId === selectedId);
  const venueChoices = useMemo(() => {
    const sport = String(tour?.sport || '').toLowerCase();
    return [...allVenues].filter((v) => Number(v.pricePerHour) > 0 && (v.slots || []).length)
      .sort((a, b) => Number(String(b.sportName || '').toLowerCase() === sport) - Number(String(a.sportName || '').toLowerCase() === sport) || String(a.name).localeCompare(String(b.name), 'vi'));
  }, [allVenues, tour?.sport]);
  const pinVenues = useMemo(() => {
    const sport = String(tourForm?.data?.sport || '').toLowerCase();
    return allVenues.filter((v) => hasCoords(v))
      .sort((a, b) => Number(String(b.sportName || '').toLowerCase() === sport) - Number(String(a.sportName || '').toLowerCase() === sport) || String(a.name).localeCompare(String(b.name), 'vi'));
  }, [allVenues, tourForm?.data?.sport]);
  const openRental = () => {
    const first = venueChoices[0];
    const start = tour.startDate < today() ? today() : tour.startDate;
    setFormError('');
    setRentalForm({ venueId: first ? String(first.id) : '', playDate: start, timeSlots: [], matchLabel: '', note: '' });
  };
  const freeRentalSlots = (rentalSlots || []).filter((s) => !s.booked && !s.past).map((s) => s.slot);
  const toggleRentalSlot = (slot) => setRentalForm((f) => ({
    ...f, timeSlots: f.timeSlots.includes(slot) ? f.timeSlots.filter((x) => x !== slot) : [...f.timeSlots, slot],
  }));
  const rentalTotal = (rentalSlots || []).filter((s) => rentalForm?.timeSlots.includes(s.slot)).reduce((sum, s) => sum + Number(s.finalPrice || 0), 0);
  const sendRental = async (e) => {
    e.preventDefault();
    if (!rentalForm.timeSlots.length) { setFormError('Chọn ít nhất một khung giờ còn trống.'); return; }
    setBusy(true); setFormError('');
    try {
      // Keep the day's order so the owner reads the slots from morning to night.
      const timeSlots = freeRentalSlots.filter((s) => rentalForm.timeSlots.includes(s));
      await http.post('/organizer/rental-requests', { ...rentalForm, timeSlots, venueId: Number(rentalForm.venueId), tournamentId: tour.id });
      toast.success(timeSlots.length > 1 ? `Đã gửi yêu cầu thuê ${timeSlots.length} khung giờ` : 'Đã gửi yêu cầu thuê sân', 'Chủ sân sẽ duyệt và báo giá qua thông báo.');
      setRentalForm(null); await loadRentals();
    } catch (err) { setFormError(err.message); } finally { setBusy(false); }
  };
  const cancelRental = (r) => {
    if (!window.confirm(`Hủy yêu cầu thuê ${r.venueName} ngày ${new Date(r.playDate).toLocaleDateString('vi-VN')}?`)) return;
    run(async () => { await http.put(`/organizer/rental-requests/${r.id}/cancel`); await loadRentals(); }, 'Đã hủy yêu cầu thuê sân');
  };
  const openAwards = () => {
    const a = tour.awards || {};
    setFormError('');
    setAwards({
      champion: a.champion || standings[0]?.teamName || '', runnerUp: a.runnerUp || standings[1]?.teamName || '', thirdPlace: a.thirdPlace || standings[2]?.teamName || '',
      topScorer: a.topScorer || '', bestPlayer: a.bestPlayer || '', note: a.note || '', complete: true,
    });
  };
  const saveAwards = async (e) => {
    e.preventDefault();
    if (!awards.champion.trim()) { setFormError('Vui lòng nhập đội vô địch.'); return; }
    setBusy(true); setFormError('');
    try {
      await http.put(`/tournaments/${tour.id}/awards`, awards);
      toast.success('Đã công bố kết quả', awards.complete ? 'Giải chuyển sang “Đã kết thúc”; các đội nhận thông báo.' : 'Các đội nhận thông báo.');
      setAwards(null); await loadTours(tour.id);
    } catch (err) { setFormError(err.message); } finally { setBusy(false); }
  };
  const teamNames = [...new Set([...approved.map((r) => r.teamName), ...standings.map((s) => s.teamName)])];

  const removeMatch = (m) => { if (window.confirm(`Xóa trận ${m.team1Name} – ${m.team2Name}?`)) run(() => http.delete(`/matches/${m.id}`), 'Đã xóa trận'); };

  const rounds = useMemo(() => {
    const map = new Map();
    matches.forEach((m) => { const k = m.roundName || 'Khác'; if (!map.has(k)) map.set(k, []); map.get(k).push(m); });
    return [...map.entries()];
  }, [matches]);

  const name = user?.fullName || 'Ban tổ chức';
  const capacity = tour ? Math.min(100, Math.round((approved.length / Math.max(1, tour.maxTeams)) * 100)) : 0;
  const collectedPct = money.expected ? Math.round((money.collected / money.expected) * 100) : 0;
  const setTF = (patch) => setTourForm((f) => ({ ...f, data: { ...f.data, ...patch } }));

  return (
    <section className="container page stack" style={{ '--stack-gap': '22px' }}>
      <Reveal className="card card-pad row-between" style={{ flexWrap: 'wrap' }}>
        <div className="row" style={{ '--row-gap': '16px' }}>
          <span className="avatar avatar-lg" style={{ width: 64, height: 64, fontSize: 22, borderRadius: 20 }}>{initials(name)}</span>
          <div>
            <span className="eyebrow-tag">Ban tổ chức giải</span>
            <h1 className="h2">{name}</h1>
            <p className="muted" style={{ fontSize: 14 }}>Tạo giải, duyệt đội, theo dõi lệ phí và điều hành lịch thi đấu.</p>
          </div>
        </div>
        <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
          <Link to="/tournaments" className="btn btn-soft"><Eye size={16} /> Trang giải công khai</Link>
          <Button icon={Plus} onClick={() => { setFormError(''); setTourForm({ mode: 'create', data: emptyTour() }); }}>Tạo giải mới</Button>
        </div>
      </Reveal>

      <div className="stat-grid">
        <div className="stat-tile"><small>Giải đang chạy</small><strong>{overall.running}</strong></div>
        <div className="stat-tile"><small>Đội đã duyệt</small><strong>{overall.teams}</strong></div>
        <div className={`stat-tile${overall.pending ? ' tone-warn' : ''}`}><small>Đội chờ duyệt</small><strong>{overall.pending}</strong></div>
        <div className="stat-tile tone-ok"><small>Lệ phí đã thu</small><strong>{formatVnd(overall.collected)}</strong></div>
        <div className={`stat-tile${overall.outstanding ? ' tone-danger' : ''}`}><small>Lệ phí còn nợ</small><strong>{formatVnd(overall.outstanding)}</strong></div>
      </div>

      {tours === null ? (
        <div className="stack">{[0, 1].map((i) => <Skeleton key={i} height={120} radius={20} />)}</div>
      ) : tours.length === 0 ? (
        <div className="card card-pad"><EmptyState icon={Trophy} title="Bạn chưa có giải đấu nào" action={<Button icon={Plus} onClick={() => setTourForm({ mode: 'create', data: emptyTour() })}>Tạo giải đầu tiên</Button>}>Tạo giải để bắt đầu nhận đăng ký từ các đội.</EmptyState></div>
      ) : (
        <>
          <div className="tour-strip" role="listbox" aria-label="Chọn giải đấu">
            {tours.map((t) => {
              const list = regsByTour[t.id] || [];
              const ok = list.filter((r) => r.status === 'APPROVED');
              const pend = list.filter((r) => r.status === 'PENDING').length;
              const [label, tone] = TOUR_STATUS[t.status] || [t.status, ''];
              return (
                <button key={t.id} type="button" className="tour-pick" aria-pressed={t.id === selectedId} onClick={() => { setSelectedId(t.id); setRegFilter('ALL'); }}>
                  <div className="row-between"><span className="badge">{t.sport}</span><span className={`badge ${tone}`}>{label}</span></div>
                  <strong>{t.name}</strong>
                  <small className="muted">{new Date(t.startDate).toLocaleDateString('vi-VN')} · {ok.length}/{t.maxTeams} đội{pend ? ` · ${pend} chờ duyệt` : ''}</small>
                  <div className="meter"><i style={{ width: `${Math.min(100, (ok.length / Math.max(1, t.maxTeams)) * 100)}%` }} /></div>
                </button>
              );
            })}
          </div>

          {tour && (
            <div className="stack" style={{ '--stack-gap': '16px' }}>
              <div className="segmented" role="tablist" style={{ display: 'flex', overflowX: 'auto', maxWidth: '100%' }}>
                {TABS.map(([id, label, Icon]) => (
                  <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} style={{ whiteSpace: 'nowrap' }}>
                    <Icon size={14} style={{ display: 'inline', verticalAlign: -2 }} /> {label}
                    {id === 'teams' && regs.some((r) => r.status === 'PENDING') ? ` (${regs.filter((r) => r.status === 'PENDING').length})` : ''}
                    {id === 'complaints' && tourComplaints.length ? ` (${tourComplaints.length})` : ''}
                  </button>
                ))}
              </div>

              {tab === 'complaints' && (
                <div className="card card-pad stack" style={{ '--stack-gap': '12px' }}>
                  <div>
                    <h3 className="h4" style={{ margin: 0 }}>Phản ánh về giải này</h3>
                    <p className="muted" style={{ fontSize: 13 }}>Quản trị viên xử lý phản ánh; bạn có thể trình bày, cung cấp thông tin trong phần trao đổi.</p>
                  </div>
                  {tourComplaints.length === 0 ? <EmptyState icon={Flag} title="Chưa có phản ánh">Chưa có ai phản ánh về giải này.</EmptyState> : tourComplaints.map((c) => {
                    const [label, tone] = COMPLAINT_STATUS[c.status] || [c.status, ''];
                    return (
                      <article key={c.id} className="rule-row" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
                        <div style={{ flex: 1, minWidth: 220 }}>
                          <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}><strong>{c.subject}</strong><span className={`badge ${tone}`}>{label}</span></div>
                          <small className="muted">{c.code} · {c.reporterName} · {timeAgo(c.createdAt)}</small>
                          <p style={{ fontSize: 14, marginTop: 4 }}>{c.content}</p>
                          {c.resolution && <div className="review-reply"><small>Kết luận của quản trị viên</small>{c.resolution}</div>}
                          <ComplaintConversation complaint={c} side="PARTNER" onChanged={loadComplaints} />
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {tab === 'teams' && (
                <div className="stack" style={{ '--stack-gap': '14px' }}>
                  <div className="card card-pad row-between" style={{ flexWrap: 'wrap', gap: 16 }}>
                    <div style={{ flex: '1 1 260px' }}>
                      <div className="row-between"><strong>Suất tham dự</strong><span className="muted" style={{ fontSize: 13 }}>{approved.length}/{tour.maxTeams} đội · {money.members} thành viên</span></div>
                      <div className="meter" style={{ marginTop: 8 }}><i style={{ width: `${capacity}%` }} /></div>
                    </div>
                    <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
                      <div className="control-wrap" style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                        <Search size={16} /><input className="control" style={{ paddingLeft: 40, minWidth: 220 }} placeholder="Tìm đội, SĐT, mã..." value={query} onChange={(e) => setQuery(e.target.value)} />
                      </div>
                      <Button variant="soft" icon={Download} onClick={exportCsv} disabled={!regs.length}>Xuất Excel</Button>
                    </div>
                  </div>
                  <div className="segmented" style={{ width: 'fit-content', maxWidth: '100%', overflowX: 'auto' }}>
                    {[['ALL', `Tất cả (${regs.length})`], ['PENDING', `Chờ duyệt (${regs.filter((r) => r.status === 'PENDING').length})`], ['APPROVED', `Đã duyệt (${approved.length})`], ['UNPAID', `Chưa đóng phí (${money.unpaid.length})`], ['REJECTED', 'Từ chối']].map(([v, l]) => (
                      <button key={v} type="button" aria-pressed={regFilter === v} onClick={() => setRegFilter(v)} style={{ whiteSpace: 'nowrap' }}>{l}</button>
                    ))}
                  </div>
                  <div className="card" style={{ overflow: 'hidden' }}>
                    {shownRegs.length === 0 ? <div className="card-pad"><EmptyState icon={Users} title="Không có đội nào">Chưa có đơn đăng ký phù hợp bộ lọc.</EmptyState></div> : shownRegs.map((r) => {
                      const [label, tone] = REG_STATUS[r.status] || [r.status, ''];
                      return (
                        <div key={r.id} className="reg-row">
                          <div style={{ minWidth: 0 }}>
                            <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
                              <strong style={{ fontSize: 15 }}>{r.teamName}</strong>
                              <span className={`badge ${tone}`}>{label}</span>
                              <span className="badge"><Users size={12} /> {r.memberCount || 1} người</span>
                            </div>
                            <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>{r.regCode} · {r.category} · Trưởng đoàn {r.captainName} · gửi {timeAgo(r.createdAt)}</p>
                            {r.rejectionReason && r.status === 'REJECTED' && <p style={{ fontSize: 12.5, color: 'var(--danger)' }}>Lý do: {r.rejectionReason}</p>}
                          </div>
                          <div style={{ fontSize: 13 }}>
                            <strong style={{ color: isPaid(r) ? 'var(--brand-700)' : 'var(--warn)' }}>{formatVnd(r.fee)} · {isPaid(r) ? 'Đã đóng' : 'Chưa đóng'}</strong>
                            <p className="muted"><a href={`tel:${r.phone}`}><Phone size={12} /> {r.phone}</a> · {r.paymentMethod === 'CASH' ? 'Tiền mặt' : 'Chuyển khoản'}</p>
                          </div>
                          <div className="actions">
                            <Button size="sm" variant="ghost" icon={Eye} onClick={() => setRoster(r)}>Chi tiết</Button>
                            {r.status === 'PENDING' && <>
                              <Button size="sm" variant="ghost" icon={XCircle} disabled={busy} onClick={() => { setRejecting(r); setRejectReason(''); }}>Từ chối</Button>
                              <Button size="sm" icon={CheckCircle2} disabled={busy || approved.length >= tour.maxTeams} onClick={() => decide(r, 'APPROVED')}>Duyệt</Button>
                            </>}
                            {r.status === 'APPROVED' && !isPaid(r) && Number(r.fee) > 0 && <Button size="sm" variant="soft" icon={Wallet} disabled={busy} onClick={() => setPaid(r, true)}>Đã thu tiền</Button>}
                            {r.status === 'REJECTED' && <Button size="sm" variant="ghost" icon={Undo2} disabled={busy} onClick={() => decide(r, 'PENDING')}>Xét lại</Button>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {approved.length >= tour.maxTeams && regs.some((r) => r.status === 'PENDING') && <Alert tone="warn">Giải đã đủ {tour.maxTeams} đội. Tăng số đội tối đa ở tab “Thông tin giải” nếu muốn nhận thêm.</Alert>}
                </div>
              )}

              {tab === 'fees' && (
                <div className="stack" style={{ '--stack-gap': '16px' }}>
                  <div className="stat-grid">
                    <div className="stat-tile"><small>Lệ phí mỗi đội</small><strong>{formatVnd(fee)}</strong></div>
                    <div className="stat-tile"><small>Tổng phải thu ({approved.length} đội)</small><strong>{formatVnd(money.expected)}</strong></div>
                    <div className="stat-tile tone-ok"><small>Đã thu · {money.paid.length} đội</small><strong>{formatVnd(money.collected)}</strong></div>
                    <div className={`stat-tile${money.outstanding ? ' tone-danger' : ''}`}><small>Còn thiếu · {money.unpaid.length} đội</small><strong>{formatVnd(money.outstanding)}</strong></div>
                    <div className="stat-tile"><small>Tổng thành viên</small><strong>{money.members}</strong></div>
                  </div>
                  <div className="card card-pad">
                    <div className="row-between"><strong>Tiến độ thu lệ phí</strong><span className="muted" style={{ fontSize: 13 }}>{collectedPct}%</span></div>
                    <div className="meter" style={{ marginTop: 8, height: 12 }}><i style={{ width: `${collectedPct}%` }} /></div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 380px), 1fr))', gap: 14, alignItems: 'start' }}>
                    <div className="card card-pad stack" style={{ '--stack-gap': '6px' }}>
                      <h3 className="h3" style={{ color: 'var(--warn)' }}>Chưa đóng ({money.unpaid.length})</h3>
                      {money.unpaid.length === 0 ? <p className="muted" style={{ fontSize: 14 }}>Tất cả đội đã đóng lệ phí 🎉</p> : money.unpaid.map((r) => (
                        <div key={r.id} className="hist-row">
                          <div style={{ minWidth: 0 }}><strong>{r.teamName}</strong><p className="muted" style={{ fontSize: 12.5 }}>{r.captainName} · <a href={`tel:${r.phone}`}>{r.phone}</a> · {r.memberCount || 1} người</p></div>
                          <div className="row" style={{ marginLeft: 'auto', '--row-gap': '8px' }}><strong style={{ color: 'var(--warn)' }}>{formatVnd(r.fee)}</strong><Button size="sm" variant="soft" disabled={busy} onClick={() => setPaid(r, true)}>Xác nhận đã thu</Button></div>
                        </div>
                      ))}
                    </div>
                    <div className="card card-pad stack" style={{ '--stack-gap': '6px' }}>
                      <h3 className="h3" style={{ color: 'var(--brand-700)' }}>Đã đóng ({money.paid.length})</h3>
                      {money.paid.length === 0 ? <p className="muted" style={{ fontSize: 14 }}>Chưa có đội nào đóng lệ phí.</p> : money.paid.map((r) => (
                        <div key={r.id} className="hist-row">
                          <div style={{ minWidth: 0 }}><strong>{r.teamName}</strong><p className="muted" style={{ fontSize: 12.5 }}>{r.paymentMethod === 'CASH' ? 'Tiền mặt' : 'Chuyển khoản'}{r.paidAt ? ` · ${new Date(r.paidAt).toLocaleString('vi-VN')}` : ''} · {r.memberCount || 1} người</p></div>
                          <div className="row" style={{ marginLeft: 'auto', '--row-gap': '8px' }}><strong style={{ color: 'var(--brand-700)' }}>{formatVnd(r.fee)}</strong>{Number(r.fee) > 0 && <Button size="sm" variant="ghost" title="Chuyển về chưa thu" disabled={busy} onClick={() => setPaid(r, false)}><Undo2 size={14} /></Button>}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <Button variant="soft" icon={Download} onClick={exportCsv} disabled={!regs.length} style={{ width: 'fit-content' }}>Xuất danh sách lệ phí (Excel)</Button>
                </div>
              )}

              {tab === 'matches' && (
                <div className="stack" style={{ '--stack-gap': '14px' }}>
                  <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
                    <Button icon={Shuffle} disabled={approved.length < 2} onClick={() => setGenForm({ firstKickoff: `${tour.startDate}T08:00`, perDay: 4, minutesApart: 90, location: tour.location || '' })}>Tự xếp lịch vòng tròn</Button>
                    <Button variant="soft" icon={CalendarPlus} disabled={approved.length < 2} onClick={() => setMatchForm({ roundName: 'Vòng bảng', team1Name: approved[0]?.teamName || '', team2Name: approved[1]?.teamName || '', matchTime: `${tour.startDate}T08:00`, location: tour.location || '' })}>Thêm trận thủ công</Button>
                    {approved.length < 2 && <span className="muted" style={{ fontSize: 13 }}>Cần ít nhất 2 đội đã duyệt.</span>}
                  </div>
                  {matches.length === 0 ? <div className="card card-pad"><EmptyState icon={CalendarClock} title="Chưa có lịch thi đấu">Dùng “Tự xếp lịch vòng tròn” để tạo lịch cho tất cả đội đã duyệt chỉ với một cú bấm.</EmptyState></div> : rounds.map(([round, list]) => (
                    <div key={round} className="stack" style={{ '--stack-gap': '8px' }}>
                      <h3 className="h3">{round} <span className="muted" style={{ fontSize: 13, fontWeight: 600 }}>· {list.length} trận</span></h3>
                      {list.map((m) => {
                        const done = m.status === 'COMPLETED';
                        return (
                          <div key={m.id} className="match-row">
                            <div className="when muted" style={{ fontSize: 12.5 }} title={m.location}><strong style={{ color: 'var(--ink)' }}>{fmtTime(m.matchTime)}</strong><span>{m.location}</span></div>
                            <span className="team right">{m.team1Name}</span>
                            <span className={`match-score${done ? ' done' : ''}`}>{done ? `${m.team1Score} - ${m.team2Score}` : 'vs'}</span>
                            <span className="team">{m.team2Name}</span>
                            <div className="actions row" style={{ '--row-gap': '4px' }}>
                              <Button size="sm" variant={done ? 'ghost' : 'soft'} onClick={() => setScoreFor({ ...m, s1: m.team1Score ?? 0, s2: m.team2Score ?? 0 })}>{done ? 'Sửa tỷ số' : 'Nhập tỷ số'}</Button>
                              <Button size="sm" variant="ghost" aria-label="Xóa trận" onClick={() => removeMatch(m)}><Trash2 size={14} /></Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}

              {tab === 'venues' && (
                <div className="stack" style={{ '--stack-gap': '14px' }}>
                  <div className="card card-pad row-between" style={{ flexWrap: 'wrap', gap: 12 }}>
                    <div style={{ flex: '1 1 300px' }}>
                      <strong>Thuê sân cho các trận đấu</strong>
                      <p className="muted" style={{ fontSize: 13.5 }}>Chọn sân, ngày và khung giờ còn trống rồi gửi yêu cầu. Khi chủ sân duyệt, khung giờ được giữ riêng cho giải với giá đã chốt (thanh toán tại sân).</p>
                    </div>
                    <Button icon={Send} disabled={['COMPLETED', 'CANCELLED', 'PENDING', 'REJECTED'].includes(tour.status) || tour.endDate < today()} onClick={openRental}>Gửi yêu cầu thuê sân</Button>
                  </div>
                  <div className="card" style={{ overflow: 'hidden' }}>
                    {tourRentals.length === 0 ? <div className="card-pad"><EmptyState icon={Building2} title="Chưa thuê sân nào">Gửi yêu cầu để giữ sân cho từng trận của giải.</EmptyState></div> : tourRentals.map((r) => {
                      const [label, tone] = RENTAL_STATUS[r.status] || [r.status, ''];
                      return (
                        <div key={r.id} className="reg-row">
                          <div style={{ minWidth: 0 }}>
                            <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
                              <strong style={{ fontSize: 15 }}>{r.venueName}</strong><span className={`badge ${tone}`}>{label}</span>
                            </div>
                            <p className="muted" style={{ fontSize: 13, marginTop: 2 }}>{r.matchLabel || 'Trận đấu'} · <strong style={{ color: 'var(--ink)' }}>{new Date(r.playDate).toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' })} {r.timeSlot}</strong> · {r.venueAddress}</p>
                            {r.ownerNote && <p style={{ fontSize: 12.5, color: r.status === 'REJECTED' ? 'var(--danger)' : 'var(--ink-2)' }}>Chủ sân: {r.ownerNote}</p>}
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <strong>{formatVnd(r.agreedPrice || r.listedPrice)}</strong>
                            <p className="muted" style={{ fontSize: 12 }}>{r.agreedPrice ? 'Giá chủ sân chốt' : 'Giá niêm yết'}</p>
                          </div>
                          <div className="actions">
                            {r.status === 'PENDING' && <Button size="sm" variant="ghost" icon={XCircle} disabled={busy} onClick={() => cancelRental(r)}>Hủy yêu cầu</Button>}
                            <Link to={`/venues/${r.venueId}`} className="btn btn-sm btn-ghost"><Eye size={14} /> Xem sân</Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {tab === 'awards' && (
                <div className="stack" style={{ '--stack-gap': '14px' }}>
                  {tour.awards ? (
                    <div className="card card-pad stack" style={{ '--stack-gap': '12px' }}>
                      <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
                        <h3 className="h3">Kết quả đã công bố</h3>
                        <Button size="sm" variant="soft" icon={Pencil} onClick={openAwards}>Sửa kết quả</Button>
                      </div>
                      <div className="podium">
                        <div className="podium-step is-2"><Medal size={24} color="#94a3b8" /><small>Á quân</small><strong>{tour.awards.runnerUp || '—'}</strong></div>
                        <div className="podium-step is-1"><Trophy size={30} color="#d4a017" /><small>Vô địch</small><strong>{tour.awards.champion}</strong></div>
                        <div className="podium-step is-3"><Medal size={24} color="#c2773a" /><small>Hạng ba</small><strong>{tour.awards.thirdPlace || '—'}</strong></div>
                      </div>
                      <p className="muted" style={{ fontSize: 13.5 }}>{[tour.awards.topScorer && `Vua phá lưới: ${tour.awards.topScorer}`, tour.awards.bestPlayer && `Cầu thủ xuất sắc: ${tour.awards.bestPlayer}`].filter(Boolean).join(' · ')}</p>
                    </div>
                  ) : (
                    <div className="card card-pad">
                      <EmptyState icon={Medal} title="Chưa công bố kết quả"
                        action={<Button icon={Trophy} disabled={tour.startDate > today() || tour.status === 'CANCELLED'} onClick={openAwards}>Tổng kết & trao giải</Button>}>
                        {tour.startDate > today() ? 'Giải chưa bắt đầu — bạn công bố kết quả sau khi thi đấu.' : 'Nhập đội vô địch, á quân, hạng ba và giải cá nhân. Hệ thống gợi ý theo bảng xếp hạng hiện tại.'}
                      </EmptyState>
                    </div>
                  )}
                  <div className="stat-grid">
                    <div className="stat-tile"><small>Đội tham dự</small><strong>{approved.length}</strong></div>
                    <div className="stat-tile"><small>Trận đã đấu</small><strong>{matches.filter((m) => m.status === 'COMPLETED').length}/{matches.length}</strong></div>
                    <div className="stat-tile"><small>Bàn thắng</small><strong>{matches.filter((m) => m.status === 'COMPLETED').reduce((s, m) => s + Number(m.team1Score || 0) + Number(m.team2Score || 0), 0)}</strong></div>
                    <div className="stat-tile tone-ok"><small>Lệ phí đã thu</small><strong>{formatVnd(money.collected)}</strong></div>
                    <div className="stat-tile"><small>Sân đã thuê</small><strong>{tourRentals.filter((r) => r.status === 'APPROVED').length}</strong></div>
                  </div>
                </div>
              )}

              {tab === 'standings' && (
                <div className="card" style={{ overflow: 'hidden' }}>
                  {standings.length === 0 ? <div className="card-pad"><EmptyState icon={Trophy} title="Chưa có kết quả">Bảng xếp hạng tự tính khi bạn nhập tỷ số các trận.</EmptyState></div> : (
                    <div className="table-wrap">
                      <table className="table">
                        <thead><tr><th>#</th><th>Đội</th><th>Trận</th><th>Thắng</th><th>Hòa</th><th>Thua</th><th>Bàn thắng</th><th>Hiệu số</th><th>Điểm</th></tr></thead>
                        <tbody>{standings.map((s, i) => (
                          <tr key={s.teamName} className={i < 2 ? 'top' : ''}>
                            <td>{i + 1}</td><td><strong>{s.teamName}</strong></td><td>{s.played}</td><td>{s.won}</td><td>{s.drawn}</td><td>{s.lost}</td>
                            <td>{s.goalsFor ?? '—'}:{s.goalsAgainst ?? '—'}</td><td>{s.goalDifference > 0 ? `+${s.goalDifference}` : s.goalDifference}</td><td><strong style={{ color: 'var(--brand-700)' }}>{s.points}</strong></td>
                          </tr>
                        ))}</tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {tab === 'info' && (
                <div className="stack" style={{ '--stack-gap': '14px' }}>
                  <div className="card card-pad stack" style={{ '--stack-gap': '10px' }}>
                    <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
                      <div><h3 className="h3">{tour.name}</h3><p className="muted" style={{ fontSize: 13.5 }}>{tour.location} · {new Date(tour.startDate).toLocaleDateString('vi-VN')} – {new Date(tour.endDate).toLocaleDateString('vi-VN')} · {formatVnd(fee)}/đội</p></div>
                      <div className="row" style={{ '--row-gap': '8px' }}>
                        <Link to={`/tournaments/${tour.id}`} className="btn btn-ghost btn-sm"><Eye size={15} /> Xem công khai</Link>
                        <Button size="sm" variant="soft" icon={Pencil} onClick={() => { setFormError(''); setTourForm({ mode: 'edit', data: { ...emptyTour(), ...tour, lat: tour.lat ?? '', lng: tour.lng ?? '', categories: (tour.categories || []).join(', '), imageUrl: tour.imageUrl || tour.image || '' } }); }}>Sửa thông tin</Button>
                      </div>
                    </div>
                    {tour.status === 'PENDING' && <Alert tone="warn">Giải đang chờ quản trị viên duyệt.</Alert>}
                    {tour.status === 'REJECTED' && <Alert tone="danger">Bị từ chối: {tour.rejectionReason || 'không rõ lý do'}. Sửa thông tin để gửi lại.</Alert>}
                  </div>
                  {!['PENDING', 'REJECTED'].includes(tour.status) && (
                    <div className="card card-pad stack" style={{ '--stack-gap': '10px' }}>
                      <strong>Trạng thái giải</strong>
                      <p className="muted" style={{ fontSize: 13.5 }}>“Chốt danh sách” dừng nhận đăng ký mới. “Kết thúc” khóa lịch thi đấu và giữ nguyên bảng xếp hạng.</p>
                      <div className="row" style={{ '--row-gap': '6px', flexWrap: 'wrap' }}>
                        {LIFECYCLE.map(([s, l]) => <button key={s} type="button" className="chip" aria-pressed={tour.status === s} disabled={busy} onClick={() => tour.status !== s && (s !== 'CANCELLED' || window.confirm('Hủy giải đấu này? Các đội sẽ thấy giải đã hủy.')) && changeStatus(s)}>{l}</button>)}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}

      <Modal size="lg" open={Boolean(rentalForm)} onClose={() => setRentalForm(null)} title="Yêu cầu thuê sân cho giải"
        footer={<><Button variant="ghost" onClick={() => setRentalForm(null)}>Hủy</Button><Button type="submit" form="rental-form" icon={Send} loading={busy}>Gửi chủ sân</Button></>}>
        {rentalForm && tour && (
          <form id="rental-form" className="stack" style={{ '--stack-gap': '12px' }} onSubmit={sendRental}>
            <Alert tone="danger">{formError}</Alert>
            <div className="form-grid-2">
              <Field label="Sân" htmlFor="rt-venue">
                <select id="rt-venue" className="control" value={rentalForm.venueId} onChange={(e) => setRentalForm({ ...rentalForm, venueId: e.target.value, timeSlots: [] })} required>
                  {venueChoices.map((v) => <option key={v.id} value={v.id}>{v.name} · {v.sportName}{v.provinceName ? ` · ${v.provinceName}` : ''}</option>)}
                </select>
              </Field>
              <Field label="Ngày thi đấu" htmlFor="rt-date" hint={`Trong thời gian giải: ${new Date(tour.startDate).toLocaleDateString('vi-VN')} – ${new Date(tour.endDate).toLocaleDateString('vi-VN')}`}>
                <input id="rt-date" type="date" className="control" min={tour.startDate < today() ? today() : tour.startDate} max={tour.endDate} value={rentalForm.playDate} onChange={(e) => setRentalForm({ ...rentalForm, playDate: e.target.value, timeSlots: [] })} required />
              </Field>
            </div>
            <div>
              <div className="row" style={{ '--row-gap': '8px', justifyContent: 'space-between', flexWrap: 'wrap', marginBottom: 8 }}>
                <strong style={{ fontSize: 14 }}>Khung giờ <span className="muted" style={{ fontWeight: 400 }}>· chọn một hoặc nhiều khung</span></strong>
                {freeRentalSlots.length > 1 && (
                  <div className="row" style={{ '--row-gap': '6px' }}>
                    <Button size="sm" variant="ghost" onClick={() => setRentalForm({ ...rentalForm, timeSlots: freeRentalSlots })}>Cả ngày ({freeRentalSlots.length} khung)</Button>
                    {rentalForm.timeSlots.length > 0 && <Button size="sm" variant="ghost" onClick={() => setRentalForm({ ...rentalForm, timeSlots: [] })}>Bỏ chọn</Button>}
                  </div>
                )}
              </div>
              {rentalSlots === null ? <Skeleton height={60} radius={14} /> : rentalSlots.length === 0 ? <Alert tone="warn">Sân chưa mở khung giờ cho ngày này.</Alert> : (
                <div className="slot-grid">
                  {rentalSlots.map((s) => {
                    const off = s.booked || s.past;
                    return (
                      <button key={s.slot} type="button" className="slot" disabled={off} aria-pressed={rentalForm.timeSlots.includes(s.slot)} onClick={() => toggleRentalSlot(s.slot)}>
                        <b>{s.slot}</b><span>{off ? (s.past ? 'Đã qua' : s.blocked ? 'Tạm khóa' : 'Đã kín') : formatVnd(s.finalPrice)}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              {rentalForm.timeSlots.length > 0 && (
                <p className="muted" style={{ fontSize: 13, marginTop: 8 }}>
                  Đã chọn <strong style={{ color: 'var(--ink)' }}>{rentalForm.timeSlots.length} khung</strong> · giá niêm yết {formatVnd(rentalTotal)}. Chủ sân có thể chốt giá khác cho giải.
                </p>
              )}
            </div>
            <Field label="Trận đấu" htmlFor="rt-match" hint="Ví dụ: Bán kết 1 · FC A vs FC B">
              <input id="rt-match" className="control" list="rt-matches" maxLength={150} value={rentalForm.matchLabel} onChange={(e) => setRentalForm({ ...rentalForm, matchLabel: e.target.value })} />
              <datalist id="rt-matches">{matches.map((m) => <option key={m.id} value={`${m.roundName || 'Trận'} · ${m.team1Name} vs ${m.team2Name}`} />)}</datalist>
            </Field>
            <Field label="Ghi chú cho chủ sân" htmlFor="rt-note" hint="Không bắt buộc"><textarea id="rt-note" rows={2} className="control" maxLength={500} value={rentalForm.note} onChange={(e) => setRentalForm({ ...rentalForm, note: e.target.value })} placeholder="Số người, nhu cầu trọng tài, bóng thi đấu..." /></Field>
          </form>
        )}
      </Modal>

      <Modal size="lg" open={Boolean(awards)} onClose={() => setAwards(null)} title="Tổng kết & trao giải"
        footer={<><Button variant="ghost" onClick={() => setAwards(null)}>Hủy</Button><Button type="submit" form="awards-form" icon={Trophy} loading={busy}>Công bố kết quả</Button></>}>
        {awards && (
          <form id="awards-form" className="stack" style={{ '--stack-gap': '12px' }} onSubmit={saveAwards}>
            <Alert tone="danger">{formError}</Alert>
            <datalist id="aw-teams">{teamNames.map((n) => <option key={n} value={n} />)}</datalist>
            <div className="form-grid-2">
              <Field label="Vô địch" htmlFor="aw-1"><input id="aw-1" className="control" list="aw-teams" required maxLength={150} value={awards.champion} onChange={(e) => setAwards({ ...awards, champion: e.target.value })} /></Field>
              <Field label="Á quân" htmlFor="aw-2"><input id="aw-2" className="control" list="aw-teams" maxLength={150} value={awards.runnerUp} onChange={(e) => setAwards({ ...awards, runnerUp: e.target.value })} /></Field>
              <Field label="Hạng ba" htmlFor="aw-3"><input id="aw-3" className="control" list="aw-teams" maxLength={150} value={awards.thirdPlace} onChange={(e) => setAwards({ ...awards, thirdPlace: e.target.value })} /></Field>
              <Field label="Vua phá lưới / ghi điểm" htmlFor="aw-4"><input id="aw-4" className="control" maxLength={150} value={awards.topScorer} onChange={(e) => setAwards({ ...awards, topScorer: e.target.value })} placeholder="Tên (đội) · số bàn" /></Field>
              <Field label="Cầu thủ xuất sắc nhất" htmlFor="aw-5"><input id="aw-5" className="control" maxLength={150} value={awards.bestPlayer} onChange={(e) => setAwards({ ...awards, bestPlayer: e.target.value })} /></Field>
            </div>
            <Field label="Lời cảm ơn / ghi chú" htmlFor="aw-6"><textarea id="aw-6" rows={2} className="control" maxLength={1000} value={awards.note} onChange={(e) => setAwards({ ...awards, note: e.target.value })} /></Field>
            <label className="row" style={{ '--row-gap': '8px', fontSize: 14 }}>
              <input type="checkbox" checked={awards.complete} onChange={(e) => setAwards({ ...awards, complete: e.target.checked })} /> Đồng thời chuyển giải sang “Đã kết thúc”
            </label>
            <p className="muted" style={{ fontSize: 12.5 }}>Kết quả hiển thị trên trang giải công khai và gửi thông báo cho mọi đội đã đăng ký.</p>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(rejecting)} onClose={() => setRejecting(null)} title={`Từ chối ${rejecting?.teamName || ''}?`}
        footer={<><Button variant="ghost" onClick={() => setRejecting(null)}>Quay lại</Button><Button variant="danger" loading={busy} disabled={!rejectReason.trim()} onClick={() => decide(rejecting, 'REJECTED', rejectReason.trim())}>Từ chối đội</Button></>}>
        <div className="stack" style={{ '--stack-gap': '10px' }}>
          <p className="muted" style={{ fontSize: 14 }}>Lý do sẽ được gửi thông báo tới đội — viết rõ để đội biết cần bổ sung gì.</p>
          <ReasonField label="Lý do từ chối" required value={rejectReason} onChange={setRejectReason} suggestions={REJECT_REASONS} maxLength={300}
            placeholder="VD: Danh sách mới có 5 người, giải yêu cầu tối thiểu 7 — bổ sung rồi đăng ký lại nhé." />
        </div>
      </Modal>

      <Modal open={Boolean(roster)} onClose={() => setRoster(null)} title={roster?.teamName || ''}>
        {roster && (
          <div className="stack" style={{ '--stack-gap': '8px', fontSize: 14 }}>
            <p><strong>Mã đăng ký:</strong> {roster.regCode} · {REG_STATUS[roster.status]?.[0]}</p>
            <p><strong>Trưởng đoàn:</strong> {roster.captainName} · <a href={`tel:${roster.phone}`}>{roster.phone}</a>{roster.email ? ` · ${roster.email}` : ''}</p>
            <p><strong>Hạng mục:</strong> {roster.category} · <strong>{roster.memberCount || 1}</strong> thành viên</p>
            <p><strong>Lệ phí:</strong> {formatVnd(roster.fee)} · {isPaid(roster) ? `Đã đóng${roster.paidAt ? ` lúc ${new Date(roster.paidAt).toLocaleString('vi-VN')}` : ''}` : 'Chưa đóng'}</p>
            {roster.members ? (
              <div><strong>Danh sách thành viên</strong>
                <ol style={{ margin: '6px 0 0 18px', display: 'grid', gap: 2 }}>{roster.members.split('\n').filter((l) => l.trim()).map((l, i) => <li key={i}>{l}</li>)}</ol>
              </div>
            ) : <p className="muted">Đội chưa gửi danh sách thành viên chi tiết.</p>}
            {roster.note && <p className="muted">Ghi chú: {roster.note}</p>}
          </div>
        )}
      </Modal>

      <Modal size="lg" open={Boolean(tourForm)} onClose={() => setTourForm(null)} title={tourForm?.mode === 'create' ? 'Tạo giải đấu mới' : 'Sửa thông tin giải'}
        footer={<><Button variant="ghost" onClick={() => setTourForm(null)}>Hủy</Button><Button type="submit" form="tour-form" loading={busy} icon={BadgeCheck}>{tourForm?.mode === 'create' ? 'Tạo & mở đăng ký' : 'Lưu thay đổi'}</Button></>}>
        {tourForm && (
          <form id="tour-form" onSubmit={saveTour} className="stack" style={{ '--stack-gap': '12px' }}>
            <Alert tone="danger">{formError}</Alert>
            <Field label="Tên giải *" htmlFor="tf-name"><input id="tf-name" required className="control" value={tourForm.data.name} onChange={(e) => setTF({ name: e.target.value })} /></Field>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
              <Field label="Môn thể thao" htmlFor="tf-sport"><select id="tf-sport" className="control" value={tourForm.data.sport} onChange={(e) => setTF({ sport: e.target.value })}>{(sports.length ? sports : [{ id: 0, name: 'Bóng đá' }]).map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}</select></Field>
              <Field label="Số đội tối đa *" htmlFor="tf-max"><input id="tf-max" type="number" min={2} max={256} required className="control" value={tourForm.data.maxTeams} onChange={(e) => setTF({ maxTeams: e.target.value })} /></Field>
              <Field label="Lệ phí / đội (đ)" htmlFor="tf-fee" hint={Number(tourForm.data.fee) ? formatVnd(tourForm.data.fee) : 'Miễn phí'}><input id="tf-fee" type="number" min={0} step={50000} className="control" value={tourForm.data.fee} onChange={(e) => setTF({ fee: e.target.value })} /></Field>
              <Field label="Ngày bắt đầu *" htmlFor="tf-start"><input id="tf-start" type="date" min={tourForm.mode === 'create' ? today() : undefined} required className="control" value={tourForm.data.startDate} onChange={(e) => setTF({ startDate: e.target.value })} /></Field>
              <Field label="Ngày kết thúc *" htmlFor="tf-end"><input id="tf-end" type="date" required className="control" value={tourForm.data.endDate} onChange={(e) => setTF({ endDate: e.target.value })} /></Field>
            </div>
            {pinVenues.length > 0 && (
              <Field label="Thi đấu tại sân trên SportEvent" htmlFor="tf-venue" hint="Chọn sân thì địa điểm và vị trí bản đồ tự điền. Thi đấu nơi khác thì nhập và ghim bên dưới.">
                <select id="tf-venue" className="control" value=""
                  onChange={(e) => { const v = pinVenues.find((x) => String(x.id) === e.target.value); if (v) setTF({ location: [v.name, v.address].filter(Boolean).join(', '), lat: v.lat, lng: v.lng }); }}>
                  <option value="">Chọn sân...</option>
                  {pinVenues.map((v) => <option key={v.id} value={v.id}>{v.name} · {v.sportName}{v.provinceName ? ` · ${v.provinceName}` : ''}</option>)}
                </select>
              </Field>
            )}
            <Field label="Địa điểm thi đấu *" htmlFor="tf-loc" hint="Tên sân và địa chỉ, ví dụ: Sân Hoa Lư, 2 Đinh Tiên Hoàng, Quận 1">
              <input id="tf-loc" required maxLength={255} className="control" value={tourForm.data.location} onChange={(e) => setTF({ location: e.target.value })} />
            </Field>
            <Field label="Vị trí sân thi đấu trên bản đồ *" hint="Tìm theo địa chỉ hoặc bấm/kéo ghim tới đúng cổng sân. Các đội dùng vị trí này để chỉ đường và tìm sân tập gần đó.">
              <LocationPicker address={tourForm.data.location} value={{ lat: tourForm.data.lat, lng: tourForm.data.lng }}
                onChange={(p) => { setFormError(''); setTF({ lat: p.lat, lng: p.lng }); }} />
            </Field>
            <Field label="Hạng mục" htmlFor="tf-cat" hint="Cách nhau bằng dấu phẩy, ví dụ: Đôi nam, Đôi nữ"><input id="tf-cat" className="control" value={tourForm.data.categories} onChange={(e) => setTF({ categories: e.target.value })} /></Field>
            <Field label="Giới thiệu" htmlFor="tf-desc"><textarea id="tf-desc" rows={3} className="control" value={tourForm.data.description || ''} onChange={(e) => setTF({ description: e.target.value })} /></Field>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
              <Field label="Điều lệ" htmlFor="tf-rules"><textarea id="tf-rules" rows={3} className="control" value={tourForm.data.rules || ''} onChange={(e) => setTF({ rules: e.target.value })} /></Field>
              <Field label="Giải thưởng" htmlFor="tf-prize"><textarea id="tf-prize" rows={3} className="control" value={tourForm.data.prizes || ''} onChange={(e) => setTF({ prizes: e.target.value })} /></Field>
            </div>
            <Field label="Ảnh bìa giải">
              <ImagePicker value={tourForm.data.imageUrl || ''} label="ảnh bìa" groups={['event', 'venue']} onChange={(url) => setTF({ imageUrl: url })} />
            </Field>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(genForm)} onClose={() => setGenForm(null)} title="Tự xếp lịch vòng tròn"
        footer={<><Button variant="ghost" onClick={() => setGenForm(null)}>Hủy</Button><Button type="submit" form="gen-form" loading={busy} icon={Shuffle}>Xếp lịch</Button></>}>
        {genForm && (
          <form id="gen-form" onSubmit={generate} className="stack" style={{ '--stack-gap': '12px' }}>
            <Alert tone="info">{approved.length} đội đã duyệt sẽ gặp nhau một lần ({(approved.length * (approved.length - 1)) / 2} trận). Cặp đã có lịch sẽ được bỏ qua.</Alert>
            <Field label="Trận đầu tiên" htmlFor="g-first"><input id="g-first" type="datetime-local" required className="control" value={genForm.firstKickoff} onChange={(e) => setGenForm({ ...genForm, firstKickoff: e.target.value })} /></Field>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <Field label="Số trận mỗi ngày" htmlFor="g-day"><input id="g-day" type="number" min={1} max={12} className="control" value={genForm.perDay} onChange={(e) => setGenForm({ ...genForm, perDay: e.target.value })} /></Field>
              <Field label="Cách nhau (phút)" htmlFor="g-gap"><input id="g-gap" type="number" min={30} max={360} step={15} className="control" value={genForm.minutesApart} onChange={(e) => setGenForm({ ...genForm, minutesApart: e.target.value })} /></Field>
            </div>
            <Field label="Sân thi đấu" htmlFor="g-loc"><input id="g-loc" className="control" value={genForm.location} onChange={(e) => setGenForm({ ...genForm, location: e.target.value })} /></Field>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(matchForm)} onClose={() => setMatchForm(null)} title="Thêm trận đấu"
        footer={<><Button variant="ghost" onClick={() => setMatchForm(null)}>Hủy</Button><Button type="submit" form="match-form" loading={busy}>Thêm trận</Button></>}>
        {matchForm && (
          <form id="match-form" onSubmit={saveMatch} className="stack" style={{ '--stack-gap': '12px' }}>
            <Field label="Vòng đấu" htmlFor="m-round"><input id="m-round" className="control" value={matchForm.roundName} onChange={(e) => setMatchForm({ ...matchForm, roundName: e.target.value })} /></Field>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              {['team1Name', 'team2Name'].map((k, i) => (
                <Field key={k} label={`Đội ${i + 1}`} htmlFor={`m-${k}`}><select id={`m-${k}`} className="control" value={matchForm[k]} onChange={(e) => setMatchForm({ ...matchForm, [k]: e.target.value })}>{approved.map((r) => <option key={r.id} value={r.teamName}>{r.teamName}</option>)}</select></Field>
              ))}
            </div>
            <Field label="Thời gian" htmlFor="m-time"><input id="m-time" type="datetime-local" required className="control" value={matchForm.matchTime} onChange={(e) => setMatchForm({ ...matchForm, matchTime: e.target.value })} /></Field>
            <Field label="Sân" htmlFor="m-loc"><input id="m-loc" className="control" value={matchForm.location} onChange={(e) => setMatchForm({ ...matchForm, location: e.target.value })} /></Field>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(scoreFor)} onClose={() => setScoreFor(null)} title="Nhập tỷ số"
        footer={<><Button variant="ghost" onClick={() => setScoreFor(null)}>Hủy</Button><Button type="submit" form="score-form" loading={busy}>Lưu kết quả</Button></>}>
        {scoreFor && (
          <form id="score-form" onSubmit={saveScore} style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'end', gap: 12 }}>
            <Field label={scoreFor.team1Name} htmlFor="s1"><input id="s1" type="number" min={0} max={99} required className="control" style={{ textAlign: 'center', fontSize: 22, fontWeight: 800 }} value={scoreFor.s1} onChange={(e) => setScoreFor({ ...scoreFor, s1: e.target.value })} /></Field>
            <strong style={{ paddingBottom: 12 }}>–</strong>
            <Field label={scoreFor.team2Name} htmlFor="s2"><input id="s2" type="number" min={0} max={99} required className="control" style={{ textAlign: 'center', fontSize: 22, fontWeight: 800 }} value={scoreFor.s2} onChange={(e) => setScoreFor({ ...scoreFor, s2: e.target.value })} /></Field>
          </form>
        )}
      </Modal>
    </section>
  );
}
