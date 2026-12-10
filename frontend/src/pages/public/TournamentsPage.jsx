import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, MapPin, Search, Trophy, Users } from 'lucide-react';
import { EmptyState, Reveal, Skeleton, formatVnd } from '../../components/ui';
import { http } from '../../services/http';
import { sportImage } from '../../utils/sportImages';

const asList = (v) => (Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : []);
const TOUR_BADGE = {
  OPEN: ['Đang mở đăng ký', 'badge-ok'], APPROVED: ['Sắp mở đăng ký', 'badge-info'], UPCOMING: ['Đã chốt danh sách', 'badge-info'],
  ONGOING: ['Đang thi đấu', 'badge-warn'], COMPLETED: ['Đã kết thúc', ''],
};
const GROUPS = [['open', 'Đang nhận đăng ký'], ['live', 'Sắp & đang diễn ra'], ['done', 'Đã kết thúc'], ['all', 'Tất cả']];
const inGroup = (t, g) => (g === 'all' && ['OPEN', 'APPROVED', 'UPCOMING', 'ONGOING', 'COMPLETED'].includes(t.status))
  || (g === 'open' && ['OPEN', 'APPROVED'].includes(t.status))
  || (g === 'live' && ['UPCOMING', 'ONGOING'].includes(t.status))
  || (g === 'done' && t.status === 'COMPLETED');
const FALLBACK = 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=900&q=70';

/** Public tournament list: filter by sport and stage, then open a tournament to see details and register. */
export default function TournamentsPage() {
  const [items, setItems] = useState(null);
  const [group, setGroup] = useState('open');
  const [sport, setSport] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    http.get('/tournaments', { auth: false }).then((d) => setItems(asList(d))).catch(() => setItems([]));
  }, []);

  const sports = useMemo(() => [...new Set((items || []).map((t) => t.sport).filter(Boolean))], [items]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (items || [])
      .filter((t) => inGroup(t, group))
      .filter((t) => !sport || t.sport === sport)
      .filter((t) => !q || [t.name, t.location, t.creatorName].some((v) => String(v || '').toLowerCase().includes(q)))
      .sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)) * (group === 'done' ? -1 : 1));
  }, [items, group, sport, query]);

  return (
    <section className="container page stack" style={{ '--stack-gap': '22px' }}>
      <Reveal className="stack" style={{ '--stack-gap': '8px' }}>
        <span className="eyebrow-tag">Giải đấu phong trào</span>
        <h1 className="h1">Tìm giải, lập đội và tranh tài</h1>
        <p className="lead" style={{ maxWidth: 640 }}>Đăng ký online trong 1 phút, theo dõi lịch thi đấu và bảng xếp hạng cập nhật trực tiếp từ ban tổ chức.</p>
      </Reveal>

      <div className="card card-pad stack" style={{ '--stack-gap': '14px' }}>
        <div className="row" style={{ '--row-gap': '10px', flexWrap: 'wrap' }}>
          <div className="control-wrap" style={{ position: 'relative', display: 'flex', alignItems: 'center', flex: '1 1 280px' }}>
            <Search size={17} /><input className="control" style={{ paddingLeft: 42 }} placeholder="Tên giải, địa điểm, ban tổ chức..." value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Tìm giải đấu" />
          </div>
          <div className="segmented" style={{ maxWidth: '100%', overflowX: 'auto' }}>
            {GROUPS.map(([v, l]) => <button key={v} type="button" aria-pressed={group === v} onClick={() => setGroup(v)} style={{ whiteSpace: 'nowrap' }}>{l}</button>)}
          </div>
        </div>
        {sports.length > 1 && (
          <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
            <button type="button" className="chip" aria-pressed={!sport} onClick={() => setSport('')}>Tất cả môn</button>
            {sports.map((s) => <button key={s} type="button" className="chip" aria-pressed={sport === s} onClick={() => setSport(s)}>{s}</button>)}
          </div>
        )}
      </div>

      {items === null ? (
        <div className="reward-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>{[0, 1, 2].map((i) => <Skeleton key={i} height={360} radius={20} />)}</div>
      ) : shown.length === 0 ? (
        <div className="card card-pad"><EmptyState icon={Trophy} title="Chưa có giải phù hợp">Thử đổi bộ lọc hoặc quay lại sau — giải mới được ban tổ chức đăng thường xuyên.</EmptyState></div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))', gap: 18 }}>
          {shown.map((t, i) => {
            const [label, tone] = TOUR_BADGE[t.status] || [t.status, ''];
            const pct = Math.min(100, Math.round((Number(t.currentTeams || 0) / Math.max(1, t.maxTeams)) * 100));
            const left = Math.max(0, t.maxTeams - Number(t.currentTeams || 0));
            return (
              <Reveal key={t.id} delay={Math.min(i, 6) * 50}>
                <Link to={`/tournaments/${t.id}`} className="card card-hover" style={{ display: 'grid', overflow: 'hidden', height: '100%' }}>
                  <div className="media" style={{ height: 180 }}>
                    <img src={t.imageUrl || t.image || sportImage(t.sport)} alt="" loading="lazy" onError={(e) => { e.currentTarget.src = FALLBACK; }} />
                    <span className="badge" style={{ position: 'absolute', left: 12, top: 12, background: 'rgba(11,26,48,.78)', color: '#fff', border: '1px solid rgba(217,178,106,.45)' }}>{t.sport}</span>
                    <span className={`badge ${tone}`} style={{ position: 'absolute', right: 12, top: 12 }}>{label}</span>
                  </div>
                  <div className="card-pad stack" style={{ '--stack-gap': '10px' }}>
                    <strong style={{ fontSize: 17, lineHeight: 1.35 }}>{t.name}</strong>
                    <div className="stack muted" style={{ '--stack-gap': '4px', fontSize: 13.5 }}>
                      <span><CalendarDays size={14} style={{ verticalAlign: -2 }} /> {new Date(t.startDate).toLocaleDateString('vi-VN')} – {new Date(t.endDate).toLocaleDateString('vi-VN')}</span>
                      {t.location && <span><MapPin size={14} style={{ verticalAlign: -2 }} /> {t.location}</span>}
                      <span><Users size={14} style={{ verticalAlign: -2 }} /> {t.currentTeams || 0}/{t.maxTeams} đội{t.status === 'OPEN' ? (left ? ` · còn ${left} suất` : ' · đã đủ đội') : ''}</span>
                    </div>
                    <div className="meter"><i style={{ width: `${pct}%` }} /></div>
                    <div className="row-between" style={{ marginTop: 4 }}>
                      <div><small className="muted" style={{ display: 'block', fontSize: 12 }}>Lệ phí</small><strong style={{ color: 'var(--brand-700)', fontSize: 18 }}>{Number(t.fee) ? `${formatVnd(t.fee)}/đội` : 'Miễn phí'}</strong></div>
                      <span className={`btn btn-sm ${t.status === 'OPEN' ? 'btn-primary' : 'btn-soft'}`}>{t.status === 'OPEN' ? 'Đăng ký ngay' : 'Xem chi tiết'}</span>
                    </div>
                  </div>
                </Link>
              </Reveal>
            );
          })}
        </div>
      )}
    </section>
  );
}
