import { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Building2, CalendarDays, CalendarRange, ClipboardList, List, Plus, Search } from 'lucide-react';
import { Button, EmptyState } from '../../components/ui';
import { BookingRow, isFresh, isUpcoming, slotStart, today } from './ownerShared';
import OwnerBookingCalendar from './OwnerBookingCalendar';
import OwnerDaySchedule from './OwnerSchedulePage';

const VIEWS = ['day', 'calendar', 'list'];

const FILTERS = [['MONEY', 'Cọc & hoàn tiền'], ['NEW', 'Mới đặt (24h)'], ['PENDING', 'Chờ xác nhận'], ['UPCOMING', 'Sắp tới'], ['TODAY', 'Hôm nay'], ['UNPAID', 'Chưa thu tiền'], ['DONE', 'Hoàn tất'], ['CANCELLED', 'Đã hủy'], ['ALL', 'Tất cả']];
const MONEY_STAGES = ['AWAITING_TRANSFER', 'TRANSFER_CLAIMED', 'REFUND_DUE'];
const PASS = {
  MONEY: (b) => MONEY_STAGES.includes(b.paymentStage),
  NEW: (b) => isFresh(b),
  PENDING: (b) => b.status === 'PENDING',
  UPCOMING: isUpcoming,
  TODAY: (b) => b.bookingDate === today() && b.status !== 'CANCELLED',
  UNPAID: (b) => b.status === 'CONFIRMED' && b.paymentStatus !== 'SUCCESS',
  DONE: (b) => b.status === 'COMPLETED',
  CANCELLED: (b) => b.status === 'CANCELLED',
  ALL: () => true,
};

/** Every booking on the owner's courts, with approve / collect / complete / cancel in place. */
export default function OwnerBookingsPage() {
  const { venues, activeVenues = [], bookings, blocks = [], busy, actions, venueActions } = useOutletContext();
  const [view, setView] = useState(() => (VIEWS.includes(localStorage.getItem('owner.bookings.view')) ? localStorage.getItem('owner.bookings.view') : 'day'));
  const changeView = (v) => { setView(v); localStorage.setItem('owner.bookings.view', v); };
  const [filter, setFilter] = useState(() => (bookings.some(PASS.MONEY) ? 'MONEY' : bookings.some((b) => b.status === 'PENDING') ? 'PENDING' : bookings.some(isFresh) ? 'NEW' : 'UPCOMING'));
  const [venue, setVenue] = useState('');
  const [query, setQuery] = useState('');

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const key = (b) => `${b.bookingDate} ${slotStart(b)}`;
    const list = bookings.filter(PASS[filter])
      .filter((b) => !venue || String(b.venueId) === venue)
      .filter((b) => !q || [b.bookingCode, b.customerName, b.customerPhone, b.venueName, b.voucherCode].some((v) => String(v || '').toLowerCase().includes(q)));
    if (filter === 'NEW') return list.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    return list.sort((a, b) => (['DONE', 'CANCELLED', 'ALL'].includes(filter) ? key(b).localeCompare(key(a)) : key(a).localeCompare(key(b))));
  }, [bookings, filter, venue, query]);
  const count = (f) => (['MONEY', 'NEW', 'PENDING', 'UNPAID', 'TODAY'].includes(f) ? bookings.filter(PASS[f]).length : 0);
  // "Chờ xác nhận" / "Cọc & hoàn tiền" only matter when there is something in them; hide the tabs otherwise.
  const filters = FILTERS.filter(([v]) => !['PENDING', 'MONEY'].includes(v) || count(v) > 0 || filter === v);
  const calVenues = venue ? activeVenues.filter((v) => String(v.id) === venue) : activeVenues;

  return (
    <div className="stack" style={{ '--stack-gap': '16px' }}>
      <div className="row-between" style={{ flexWrap: 'wrap', alignItems: 'flex-end', gap: 12 }}>
        <div>
          <span className="eyebrow-tag">Lịch đặt</span>
          <h1 className="h2" style={{ marginTop: 6 }}>Lịch đặt của khách</h1>
          <p className="muted" style={{ fontSize: 14 }}>
            {view === 'day'
              ? 'Từng khung giờ trong ngày của mọi sân con: đặt hộ khách gọi điện, khóa giờ bảo trì, bấm ca đã đặt để thu tiền hoặc hủy.'
              : view === 'calendar'
                ? 'Xem ngày nào sân kín, khung giờ nào đã có khách, giờ nào còn trống. Khách đặt khung trống thì lịch tự xác nhận; bấm vào ca để thu tiền hoặc hủy nếu sân có sự cố.'
                : 'Lịch khách đặt tự xác nhận. Ghi nhận đã thu tiền khi khách trả, hoàn tất sau khi khách chơi xong để khách được cộng điểm, hủy kèm lý do nếu sân có sự cố.'}
          </p>
        </div>
        <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
          {activeVenues.length > 1 && view !== 'list' && (
            <select className="control" style={{ width: 230 }} value={venue} onChange={(e) => setVenue(e.target.value)} aria-label="Chọn sân trên lịch">
              <option value="">Tất cả {activeVenues.length} sân</option>
              {activeVenues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          )}
          <div className="segmented" role="group" aria-label="Kiểu hiển thị">
            <button type="button" aria-pressed={view === 'day'} onClick={() => changeView('day')}><CalendarDays size={15} /> Ngày</button>
            <button type="button" aria-pressed={view === 'calendar'} onClick={() => changeView('calendar')}><CalendarRange size={15} /> Tháng</button>
            <button type="button" aria-pressed={view === 'list'} onClick={() => changeView('list')}><List size={15} /> Danh sách{count('NEW') ? ` (${count('NEW')} mới)` : ''}</button>
          </div>
        </div>
      </div>
      {view !== 'list' ? (
        <div className="card card-pad">
          {calVenues.length === 0
            ? <EmptyState icon={Building2} title="Chưa có sân đang kinh doanh" action={<Button icon={Plus} onClick={venueActions.add}>Thêm sân</Button>}>Thêm sân và khung giờ để xem lịch.</EmptyState>
            : view === 'day'
              ? <OwnerDaySchedule venues={calVenues} bookings={bookings} blocks={blocks} actions={actions} venueActions={venueActions} />
              : <OwnerBookingCalendar venues={calVenues} bookings={bookings} blocks={blocks} actions={actions} venueActions={venueActions} />}
        </div>
      ) : (
      <div className="card card-pad stack" style={{ '--stack-gap': '14px' }}>
        <div className="row" style={{ '--row-gap': '10px', flexWrap: 'wrap' }}>
          <div className="control-wrap" style={{ flex: '1 1 260px' }}>
            <Search size={17} /><input className="control" placeholder="Mã lịch, tên khách, SĐT, voucher..." value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Tìm lịch đặt" />
          </div>
          {venues.length > 1 && (
            <select className="control" style={{ width: 230 }} value={venue} onChange={(e) => setVenue(e.target.value)} aria-label="Lọc theo sân">
              <option value="">Tất cả sân</option>
              {venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          )}
        </div>
        <div className="segmented" style={{ width: 'fit-content', maxWidth: '100%', overflowX: 'auto' }}>
          {filters.map(([v, l]) => <button key={v} type="button" aria-pressed={filter === v} onClick={() => setFilter(v)} style={{ whiteSpace: 'nowrap' }}>{l}{count(v) ? ` (${count(v)})` : ''}</button>)}
        </div>
        {shown.length === 0 ? <EmptyState icon={ClipboardList} title="Không có lịch nào">Thử chọn bộ lọc khác.</EmptyState> : (
          <div className="stack" style={{ '--stack-gap': '0px' }}>
            {shown.map((b) => <BookingRow key={b.id} b={b} busy={busy} actions={actions} />)}
          </div>
        )}
      </div>
      )}
    </div>
  );
}
