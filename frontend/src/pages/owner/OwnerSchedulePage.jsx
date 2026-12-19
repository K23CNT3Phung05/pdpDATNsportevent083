import { useMemo, useState } from 'react';
import { dayLabel, plusDays, today } from './ownerShared';
import { SlotGrid } from './OwnerVenueDetailPage';

/** "Ngày" view of the bookings page: one day's slot grid for every court (or the chosen venue). */
export default function OwnerDaySchedule({ venues, bookings, blocks = [], actions, venueActions }) {
  const [day, setDay] = useState(today());
  const dayBookings = useMemo(() => bookings.filter((b) => b.bookingDate === day && b.status !== 'CANCELLED'), [bookings, day]);
  const totalSlots = venues.reduce((s, v) => s + (v.slots || []).length, 0);
  const taken = dayBookings.filter((b) => venues.some((v) => v.id === b.venueId)).length;

  return (
    <div className="stack" style={{ '--stack-gap': '14px' }}>
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h2 className="h3">{dayLabel(day)}</h2>
          <p className="muted small">{taken}/{totalSlots} ca đã có khách · bấm ô đã đặt để thu tiền hoặc hủy; trên ô trống, bấm “Đặt hộ” khi khách gọi điện hoặc đến quầy, “Khóa” khi bảo trì.</p>
        </div>
        <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
          <div className="segmented">
            {[[today(), 'Hôm nay'], [plusDays(1), 'Ngày mai'], [plusDays(2), dayLabel(plusDays(2))]].map(([d, l]) => (
              <button key={d} type="button" aria-pressed={day === d} onClick={() => setDay(d)}>{l}</button>
            ))}
          </div>
          <input type="date" className="control" style={{ width: 160 }} value={day} onChange={(e) => e.target.value && setDay(e.target.value)} aria-label="Chọn ngày" />
        </div>
      </div>
      <div className="row" style={{ '--row-gap': '14px', flexWrap: 'wrap', fontSize: 12.5 }}>
        <span className="row" style={{ '--row-gap': '6px' }}><i className="sched-dot is-free" /> Còn trống</span>
        <span className="row" style={{ '--row-gap': '6px' }}><i className="sched-dot is-pending" /> Chờ xác nhận</span>
        <span className="row" style={{ '--row-gap': '6px' }}><i className="sched-dot is-confirmed" /> Đã xác nhận</span>
        <span className="row" style={{ '--row-gap': '6px' }}><i className="sched-dot is-done" /> Hoàn tất</span>
        <span className="row" style={{ '--row-gap': '6px' }}><i className="sched-dot is-blocked" /> Tạm khóa (bảo trì)</span>
      </div>
      <div className="stack" style={{ '--stack-gap': '12px' }}>
        {venues.map((v) => <SlotGrid key={v.id} venue={v} bookings={dayBookings} onOpen={actions.open} day={day} blocks={blocks} onBlock={venueActions.block} onUnblock={venueActions.unblock} onWalkIn={venueActions.walkIn} />)}
      </div>
    </div>
  );
}
