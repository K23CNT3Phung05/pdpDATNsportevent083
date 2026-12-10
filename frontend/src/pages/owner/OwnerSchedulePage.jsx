import { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Building2, Plus } from 'lucide-react';
import { Button, EmptyState } from '../../components/ui';
import { dayLabel, plusDays, today } from './ownerShared';
import { SlotGrid } from './OwnerVenueDetailPage';

/** Day grid for every court: free / pending / confirmed / done per slot. */
export default function OwnerSchedulePage() {
  const { activeVenues, bookings, blocks = [], actions, venueActions } = useOutletContext();
  const [day, setDay] = useState(today());
  const [venue, setVenue] = useState('all');
  const dayBookings = useMemo(() => bookings.filter((b) => b.bookingDate === day && b.status !== 'CANCELLED'), [bookings, day]);
  const list = venue === 'all' ? activeVenues : activeVenues.filter((v) => String(v.id) === venue);
  const totalSlots = list.reduce((s, v) => s + (v.slots || []).length, 0);
  const taken = dayBookings.filter((b) => list.some((v) => v.id === b.venueId)).length;

  return (
    <div className="stack" style={{ '--stack-gap': '18px' }}>
      <div className="row-between" style={{ flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div>
          <span className="eyebrow-tag">Lịch sân</span>
          <h1 className="h2" style={{ marginTop: 6 }}>{dayLabel(day)}</h1>
          <p className="muted" style={{ fontSize: 14 }}>{taken}/{totalSlots} ca đã có khách · bấm ô đã đặt để xác nhận, thu tiền hoặc hủy; trên ô trống, bấm “Đặt hộ” khi khách gọi điện hoặc đến quầy, “Khóa” khi bảo trì.</p>
        </div>
        <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
          <div className="segmented">
            {[[today(), 'Hôm nay'], [plusDays(1), 'Ngày mai'], [plusDays(2), dayLabel(plusDays(2))]].map(([d, l]) => (
              <button key={d} type="button" aria-pressed={day === d} onClick={() => setDay(d)}>{l}</button>
            ))}
          </div>
          <input type="date" className="control" style={{ width: 160 }} value={day} onChange={(e) => e.target.value && setDay(e.target.value)} aria-label="Chọn ngày" />
          {activeVenues.length > 1 && (
            <select className="control" style={{ width: 220 }} value={venue} onChange={(e) => setVenue(e.target.value)} aria-label="Chọn sân">
              <option value="all">Tất cả {activeVenues.length} sân</option>
              {activeVenues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          )}
        </div>
      </div>
      <div className="row" style={{ '--row-gap': '14px', flexWrap: 'wrap', fontSize: 12.5 }}>
        <span className="row" style={{ '--row-gap': '6px' }}><i className="sched-dot is-free" /> Còn trống</span>
        <span className="row" style={{ '--row-gap': '6px' }}><i className="sched-dot is-pending" /> Chờ xác nhận</span>
        <span className="row" style={{ '--row-gap': '6px' }}><i className="sched-dot is-confirmed" /> Đã xác nhận</span>
        <span className="row" style={{ '--row-gap': '6px' }}><i className="sched-dot is-done" /> Hoàn tất</span>
        <span className="row" style={{ '--row-gap': '6px' }}><i className="sched-dot is-blocked" /> Tạm khóa (bảo trì)</span>
      </div>
      {activeVenues.length === 0 ? (
        <div className="card card-pad"><EmptyState icon={Building2} title="Chưa có sân" action={<Button icon={Plus} onClick={venueActions.add}>Thêm sân</Button>}>Thêm sân để bắt đầu nhận lịch.</EmptyState></div>
      ) : (
        <div className="stack" style={{ '--stack-gap': '12px' }}>
          {list.map((v) => <SlotGrid key={v.id} venue={v} bookings={dayBookings} onOpen={actions.open} day={day} blocks={blocks} onBlock={venueActions.block} onUnblock={venueActions.unblock} onWalkIn={venueActions.walkIn} />)}
        </div>
      )}
    </div>
  );
}
