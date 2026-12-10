import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2, CheckCircle2, ClipboardList, Handshake, MessageSquareWarning, Trophy } from 'lucide-react';
import { EmptyState, Skeleton, formatVnd, timeAgo } from '../../components/ui';
import { http } from '../../services/http';
import { RevenueBars } from '../owner/ownerShared';

const asList = (v) => (Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : []);
const SUSPECT = /(\d[\s.-]?){9,}|https?:\/\/|zalo|facebook|telegram/i;
const ACTION_LABEL = {
  VENUE_APPROVED: 'Duyệt sân', VENUE_REJECTED: 'Từ chối sân', VENUE_HIDDEN: 'Tạm ẩn sân', VENUE_PENDING: 'Sân chờ duyệt',
  TOURNAMENT_OPEN: 'Duyệt giải', TOURNAMENT_REJECTED: 'Từ chối giải', TOURNAMENT_CANCELLED: 'Hủy giải',
  REVIEW_HIDDEN: 'Ẩn đánh giá', REVIEW_RESTORED: 'Hiện đánh giá',
};
const ymd = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };

/** Admin overview: platform numbers, a to-do list across all review queues, and the moderation log. */
export default function AdminDashboardPage() {
  const [stats, setStats] = useState(null);
  const [queues, setQueues] = useState({ requests: 0, reviews: 0 });
  const [bookings, setBookings] = useState([]);
  const [logs, setLogs] = useState(null);

  useEffect(() => {
    http.get('/admin/dashboard/stats').then((d) => setStats(d?.data && !('totalUsers' in d) ? d.data : d || {})).catch(() => setStats({}));
    http.get('/admin/logs').then((d) => setLogs(asList(d).slice(0, 10))).catch(() => setLogs([]));
    http.get('/admin/bookings').then((d) => setBookings(asList(d))).catch(() => {});
    Promise.all([
      http.get('/admin/role-requests?status=PENDING').catch(() => []),
      http.get('/admin/reviews').catch(() => []),
    ]).then(([r, rv]) => setQueues({
      requests: asList(r).length,
      reviews: asList(rv).filter((x) => !x.hidden && (SUSPECT.test(x.comment || '') || Number(x.rating) <= 1)).length,
    }));
  }, []);

  const week = useMemo(() => {
    const from = ymd(Date.now() - 6 * 86400000);
    const today = ymd(new Date());
    const live = bookings.filter((b) => b.status !== 'CANCELLED');
    const recent = live.filter((b) => String(b.createdAt || b.bookingDate).slice(0, 10) >= from);
    return {
      today: live.filter((b) => b.bookingDate === today).length,
      recent: recent.length,
      cancelled: bookings.filter((b) => b.status === 'CANCELLED').length,
      discount: live.reduce((s, b) => s + Number(b.discountAmount || 0), 0),
    };
  }, [bookings]);

  // Booking value per day (by play date) for the last 14 days, and the busiest venues over 30 days.
  const trend = useMemo(() => {
    const live = bookings.filter((b) => b.status !== 'CANCELLED');
    const days = Array.from({ length: 14 }, (_, i) => ymd(Date.now() - (13 - i) * 86400000)).map((date) => {
      const on = live.filter((b) => String(b.bookingDate) === date);
      return { date, value: on.reduce((s, b) => s + Number(b.totalPrice || 0), 0), count: on.length };
    });
    const from30 = ymd(Date.now() - 29 * 86400000);
    const byVenue = new Map();
    live.filter((b) => String(b.bookingDate) >= from30 && String(b.bookingDate) <= ymd(new Date())).forEach((b) => {
      const k = b.venueName || `Sân #${b.venueId}`;
      byVenue.set(k, (byVenue.get(k) || 0) + 1);
    });
    const top = [...byVenue.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    return { days, top, total: days.reduce((s, d) => s + d.value, 0), count: days.reduce((s, d) => s + d.count, 0) };
  }, [bookings]);

  const todo = [
    [Handshake, 'Yêu cầu đối tác chờ duyệt', queues.requests, '/admin/role-requests'],
    [Building2, 'Sân chờ duyệt / duyệt lại', stats?.pendingVenues || 0, '/admin/venues'],
    [Trophy, 'Giải đấu chờ duyệt', stats?.pendingTournaments || 0, '/admin/tournaments'],
    [MessageSquareWarning, 'Đánh giá bị gắn cờ', queues.reviews, '/admin/reviews'],
  ];
  const totalTodo = todo.reduce((s, t) => s + Number(t[2] || 0), 0);

  return (
    <div className="stack" style={{ '--stack-gap': '20px', fontFamily: 'var(--font)' }}>
      <div>
        <span className="eyebrow-tag">Trung tâm quản trị</span>
        <h1 className="h2" style={{ marginTop: 6 }}>Tổng quan hệ thống</h1>
        <p className="muted" style={{ fontSize: 14 }}>Admin xét duyệt đối tác, kiểm duyệt nội dung và theo dõi toàn hệ thống. Chủ sân và ban tổ chức tự vận hành sân, giải của mình.</p>
      </div>

      {stats === null ? <div className="stat-grid">{[0, 1, 2, 3].map((i) => <Skeleton key={i} height={92} radius={16} />)}</div> : (
        <div className="stat-grid">
          <div className="stat-tile"><small>Người dùng</small><strong>{stats.totalUsers ?? 0}</strong></div>
          <div className="stat-tile"><small>Sân đang hoạt động</small><strong>{stats.totalVenues ?? 0}</strong></div>
          <div className="stat-tile"><small>Giải đấu</small><strong>{stats.totalTournaments ?? 0}</strong></div>
          <div className="stat-tile"><small>Lượt đặt sân · hôm nay {week.today}</small><strong>{stats.totalBookings ?? 0}</strong></div>
          <div className="stat-tile"><small>Đơn cửa hàng</small><strong>{stats.totalOrders ?? 0}</strong></div>
          <div className="stat-tile tone-ok"><small>Giá trị giao dịch đã thanh toán</small><strong>{formatVnd(stats.totalRevenue)}</strong></div>
        </div>
      )}

      <div className="admin-dash-grid">
        <section className="card card-pad stack" style={{ '--stack-gap': '12px' }}>
          <div className="row-between">
            <h2 className="h3">Việc cần xử lý</h2>
            <span className={`badge ${totalTodo ? 'badge-warn' : 'badge-ok'}`}>{totalTodo ? `${totalTodo} việc` : 'Đã xử lý hết'}</span>
          </div>
          {todo.map(([Icon, label, n, to]) => (
            <Link key={to} to={to} className="todo-row">
              <span className={`todo-icon${n ? ' is-hot' : ''}`}><Icon size={17} /></span>
              <span style={{ flex: 1 }}>{label}</span>
              <strong>{n}</strong>
              <ArrowRight size={15} className="muted" />
            </Link>
          ))}
        </section>

        <section className="card card-pad stack" style={{ '--stack-gap': '12px' }}>
          <h2 className="h3">Đặt sân 7 ngày qua</h2>
          <div className="stat-grid">
            <div className="stat-tile"><small>Lịch mới</small><strong>{week.recent}</strong></div>
            <div className="stat-tile"><small>Lịch đã hủy (tổng)</small><strong>{week.cancelled}</strong></div>
            <div className="stat-tile"><small>Voucher đã giảm cho khách</small><strong>{formatVnd(week.discount)}</strong></div>
          </div>
          <Link to="/admin/management" className="btn btn-soft btn-sm" style={{ width: 'fit-content' }}><ClipboardList size={15} /> Xem toàn bộ lịch đặt & vận hành</Link>
        </section>
      </div>

      <div className="admin-dash-grid">
        <section className="card card-pad stack" style={{ '--stack-gap': '12px' }}>
          <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
            <h2 className="h3">Giá trị lịch đặt 14 ngày qua</h2>
            <small className="muted">{trend.count} lịch · {formatVnd(trend.total)}</small>
          </div>
          <RevenueBars days={trend.days} />
          <small className="muted">Tính theo ngày chơi, không gồm lịch đã hủy. Rê chuột lên cột để xem chi tiết.</small>
        </section>
        <section className="card card-pad stack" style={{ '--stack-gap': '12px' }}>
          <h2 className="h3">Sân được đặt nhiều nhất (30 ngày)</h2>
          {trend.top.length === 0 ? <EmptyState icon={Building2} title="Chưa có lịch đặt">Số liệu hiện khi khách bắt đầu đặt sân.</EmptyState> : trend.top.map(([name, n]) => (
            <div key={name} className="stack" style={{ '--stack-gap': '4px' }}>
              <div className="row-between" style={{ gap: 10, fontSize: 13.5 }}><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span><strong>{n} lịch</strong></div>
              <div className="meter"><i style={{ width: `${(n / trend.top[0][1]) * 100}%` }} /></div>
            </div>
          ))}
        </section>
      </div>

      <section className="card card-pad stack" style={{ '--stack-gap': '10px' }}>
        <h2 className="h3">Nhật ký quản trị</h2>
        {logs === null ? <Skeleton height={120} radius={14} /> : logs.length === 0 ? (
          <EmptyState icon={CheckCircle2} title="Chưa có thao tác nào">Các lần duyệt, từ chối, ẩn nội dung sẽ được ghi lại ở đây.</EmptyState>
        ) : logs.map((l) => (
          <div key={l.id} className="row-between" style={{ gap: 12, padding: '10px 0', borderTop: '1px solid var(--line)' }}>
            <div className="row" style={{ '--row-gap': '10px', minWidth: 0 }}>
              <span className={`badge ${/HIDDEN|REJECTED|CANCELLED/.test(l.action) ? 'badge-danger' : /OPEN|APPROVED|RESTORED/.test(l.action) ? 'badge-ok' : ''}`}>{ACTION_LABEL[l.action] || l.action}</span>
              <span style={{ fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis' }}>{l.description}</span>
            </div>
            <small className="muted" style={{ whiteSpace: 'nowrap' }}>{l.createdAt ? timeAgo(l.createdAt) : ''}</small>
          </div>
        ))}
      </section>
    </div>
  );
}
