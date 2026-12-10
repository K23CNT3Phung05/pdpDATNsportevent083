import { useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { ArrowRight, Building2, Clock3, Package, Plus, Wallet } from 'lucide-react';
import { Alert, Button, EmptyState, formatVnd } from '../../components/ui';
import { BookingRow, VERIFY, isFresh, liveStatus, revenueFor, today } from './ownerShared';
import CourtBoard from './CourtBoard';

const STATE = {
  busy: ['Đang có khách', 'is-busy'],
  free: ['Đang trống', 'is-free'],
  closed: ['Hết giờ hôm nay', 'is-closed'],
  hidden: ['Bị ẩn / chờ duyệt', 'is-hidden'],
  archived: ['Ngừng kinh doanh', 'is-closed'],
};
const FILTERS = [['all', 'Tất cả'], ['busy', 'Đang có khách'], ['free', 'Đang trống']];

/** Live board: which court is playing right now, which is free, what needs the owner's attention. */
export default function OwnerOverviewPage() {
  const { venues, activeVenues, bookings, orders, blocks = [], profile, busy, actions, venueActions } = useOutletContext();
  const [now, setNow] = useState(() => new Date());
  const [filter, setFilter] = useState('all');
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t); }, []);

  const board = useMemo(() => activeVenues.map((v) => ({ v, s: liveStatus(v, bookings, now) })), [activeVenues, bookings, now]);
  const counts = { all: board.length, busy: board.filter((x) => x.s.state === 'busy').length, free: board.filter((x) => x.s.state === 'free').length };
  const shown = board.filter((x) => filter === 'all' || x.s.state === filter)
    .sort((a, b) => ['busy', 'free', 'closed', 'hidden'].indexOf(a.s.state) - ['busy', 'free', 'closed', 'hidden'].indexOf(b.s.state));
  const d = today();
  const todayRev = revenueFor({ bookings, orders, from: d, to: d });
  // Customer bookings confirm themselves; the owner looks over the newest ones (and old unconfirmed ones, if any) and cancels on a problem.
  const fresh = bookings.filter((b) => b.status === 'PENDING' || isFresh(b)).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const unpaidToday = bookings.filter((b) => b.bookingDate === d && b.status === 'CONFIRMED' && b.paymentStatus !== 'SUCCESS');
  const pendingOrders = orders.filter((o) => o.status === 'PENDING').length;
  const [vLabel] = VERIFY[profile.ownerVerificationStatus] || VERIFY.NOT_SUBMITTED;
  const clock = now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="stack" style={{ '--stack-gap': '20px' }}>
      <div className="row-between" style={{ flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div>
          <span className="eyebrow-tag">{now.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}</span>
          <h1 className="h2" style={{ marginTop: 6 }}>Tình trạng sân lúc {clock}</h1>
          <p className="muted" style={{ fontSize: 14 }}>Tự cập nhật mỗi phút. Bấm vào một sân để xem lịch, chỉnh giá và quầy hàng của sân đó.</p>
        </div>
        <Button icon={Plus} onClick={venueActions.add}>Thêm sân</Button>
      </div>

      {profile.ownerVerificationStatus && profile.ownerVerificationStatus !== 'VERIFIED' && (
        <Alert tone="warn">Hồ sơ kinh doanh {vLabel.toLowerCase()}. <Link to="/owner/profile" className="btn btn-sm btn-ghost">Cập nhật hồ sơ</Link></Alert>
      )}

      <div className="stat-grid">
        <div className={`stat-tile${counts.busy ? ' tone-warn' : ''}`}><small>Đang có khách</small><strong>{counts.busy}/{board.length} sân</strong></div>
        <div className="stat-tile"><small>Lịch hôm nay</small><strong>{bookings.filter((b) => b.bookingDate === d && b.status !== 'CANCELLED').length}</strong></div>
        <Link to="/owner/bookings" className="stat-tile"><small>Lịch mới đặt (24 giờ)</small><strong>{fresh.length}</strong></Link>
        <div className="stat-tile tone-ok"><small>Đã thu hôm nay</small><strong>{formatVnd(todayRev.total)}</strong></div>
        <div className={`stat-tile${todayRev.unpaid ? ' tone-danger' : ''}`}><small>Chưa thu hôm nay</small><strong>{formatVnd(todayRev.unpaid)}</strong></div>
      </div>

      <CourtBoard venues={activeVenues} bookings={bookings} blocks={blocks} orders={orders} now={now} onOpen={actions.open} />

      <section className="stack" style={{ '--stack-gap': '12px' }}>
        <div className="row-between" style={{ flexWrap: 'wrap' }}>
          <h2 className="h3">Sân của bạn</h2>
          <div className="segmented">
            {FILTERS.map(([k, l]) => <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}>{l} ({counts[k]})</button>)}
          </div>
        </div>
        {venues.length === 0 ? (
          <div className="card card-pad"><EmptyState icon={Building2} title="Bạn chưa có sân nào" action={<Button icon={Plus} onClick={venueActions.add}>Thêm sân đầu tiên</Button>}>Thêm sân, khai báo khung giờ và giá để khách bắt đầu đặt.</EmptyState></div>
        ) : shown.length === 0 ? (
          <div className="card card-pad"><EmptyState icon={Clock3} title={filter === 'busy' ? 'Hiện không sân nào có khách' : 'Không còn sân trống lúc này'} /></div>
        ) : (
          <div className="live-grid">
            {shown.map(({ v, s }) => {
              const [label, cls] = STATE[s.state];
              return (
                <Link key={v.id} to={`/owner/venues/${v.id}`} className={`card live-card ${cls}`}>
                  <div className="row-between">
                    <span className="live-state"><i />{label}</span>
                    <small className="muted">{v.sportName}</small>
                  </div>
                  <strong className="live-name">{v.name}</strong>
                  {s.state === 'busy' ? (
                    <div className="live-now">
                      <span><b>{s.current.customerName || 'Khách'}</b> · {s.current.timeSlot}</span>
                      <small>Còn {s.minutesLeft} phút · {s.current.paymentStatus === 'SUCCESS' ? 'đã thu tiền' : <b style={{ color: 'var(--danger)' }}>chưa thu {formatVnd(s.current.totalPrice)}</b>}</small>
                    </div>
                  ) : s.state === 'free' ? (
                    <div className="live-now">
                      <span>{s.next ? <>Khách tiếp theo <b>{s.next.timeSlot.split('-')[0].trim()}</b> · {s.next.customerName}</> : 'Không còn lịch nào hôm nay'}</span>
                      <small>{s.freeLater.length} khung còn trống để bán</small>
                    </div>
                  ) : (
                    <div className="live-now"><small>{s.state === 'hidden' ? (v.rejectionReason || 'Khách chưa thấy sân này') : 'Mở lại theo khung giờ ngày mai'}</small></div>
                  )}
                  <div>
                    <div className="row-between" style={{ fontSize: 12 }}><span className="muted">Lấp đầy hôm nay</span><b>{s.todays.length}/{(v.slots || []).length} ca · {s.occupancy}%</b></div>
                    <div className="meter" style={{ marginTop: 6 }}><i style={{ width: `${s.occupancy}%` }} /></div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      <div className="admin-dash-grid" style={{ alignItems: 'start' }}>
        <section className="card card-pad stack" style={{ '--stack-gap': '10px' }}>
          <div className="row-between">
            <h2 className="h3">Lịch mới đặt</h2>
            <Link to="/owner/bookings" className="btn btn-sm btn-ghost">Tất cả <ArrowRight size={14} /></Link>
          </div>
          <p className="muted" style={{ fontSize: 13 }}>Khách đặt đúng khung giờ còn trống thì lịch tự xác nhận. Bạn chỉ cần xem qua, nếu sân có sự cố thì hủy kèm lý do.</p>
          {fresh.length === 0 ? <p className="muted" style={{ fontSize: 14 }}>Chưa có lịch mới trong 24 giờ qua.</p>
            : fresh.slice(0, 5).map((b) => <BookingRow key={b.id} b={b} busy={busy} actions={actions} />)}
        </section>
        <section className="card card-pad stack" style={{ '--stack-gap': '10px' }}>
          <h2 className="h3">Cần thu tiền hôm nay</h2>
          {unpaidToday.length === 0 ? <p className="muted" style={{ fontSize: 14 }}>Các lịch hôm nay đã thu đủ.</p> : unpaidToday.map((b) => (
            <div key={b.id} className="todo-row" role="button" tabIndex={0} onClick={() => actions.open(b)} onKeyDown={(e) => e.key === 'Enter' && actions.open(b)} style={{ cursor: 'pointer' }}>
              <span className="todo-icon is-hot"><Wallet size={16} /></span>
              <span style={{ flex: 1, minWidth: 0 }}><b>{b.customerName}</b> · {b.venueName}<br /><small className="muted">{b.timeSlot}</small></span>
              <strong>{formatVnd(b.totalPrice)}</strong>
            </div>
          ))}
          {pendingOrders > 0 && <Link to="/owner/orders" className="todo-row"><span className="todo-icon is-hot"><Package size={16} /></span><span style={{ flex: 1 }}>Đơn quầy chờ chuẩn bị</span><strong>{pendingOrders}</strong><ArrowRight size={15} className="muted" /></Link>}
        </section>
      </div>
    </div>
  );
}
