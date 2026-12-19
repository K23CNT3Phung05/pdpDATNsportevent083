import { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { CheckCircle2, Phone, Trophy, XCircle } from 'lucide-react';
import { Alert, Button, EmptyState, Field, Modal, formatVnd, timeAgo } from '../../components/ui';
import { http } from '../../services/http';
import ReasonField from '../../components/ReasonField';
import { RENTAL_STATUS, dayLabel } from './ownerShared';

const FILTERS = [['PENDING', 'Chờ duyệt'], ['APPROVED', 'Đã duyệt'], ['REJECTED', 'Từ chối / hủy'], ['ALL', 'Tất cả']];
const REJECT_NOTES = ['Khung giờ đã có khách đặt cố định', 'Sân bảo trì ngày này', 'Sân không đủ tiêu chuẩn thi đấu giải'];

/** Organizers ask to rent a court for a tournament match; the owner agrees a price (a booking is created) or declines. */
export default function OwnerRentalsPage() {
  const { rentals = [], run, busy } = useOutletContext();
  const [filter, setFilter] = useState('PENDING');
  const [deciding, setDeciding] = useState(null);
  const [error, setError] = useState('');

  const list = useMemo(() => rentals.filter((r) => filter === 'ALL' || r.status === filter || (filter === 'REJECTED' && r.status === 'CANCELLED')), [rentals, filter]);
  const counts = useMemo(() => ({
    PENDING: rentals.filter((r) => r.status === 'PENDING').length,
    APPROVED: rentals.filter((r) => r.status === 'APPROVED').length,
  }), [rentals]);
  const approvedValue = rentals.filter((r) => r.status === 'APPROVED').reduce((s, r) => s + Number(r.agreedPrice || r.listedPrice || 0), 0);

  // An organizer who rents several slots of one day sends them together; the owner can answer them in one go.
  const sameDay = (r) => rentals.filter((x) => x.status === 'PENDING' && x.tournamentId === r.tournamentId && x.venueId === r.venueId && x.playDate === r.playDate);
  const open = (r, mode, group = [r]) => { setError(''); setDeciding({ r, group, mode, price: r.listedPrice || '', note: '' }); };
  const submit = async () => {
    const { r, group, mode, price, note } = deciding;
    if (mode === 'reject' && !note.trim()) { setError('Vui lòng ghi lý do để BTC chọn sân khác.'); return; }
    const single = group.length === 1;
    const ok = await run(
      async () => {
        for (const x of group) {
          await http.put(`/owner/rental-requests/${x.id}/${mode}`, { agreedPrice: single && mode === 'approve' && price !== '' ? Number(price) : null, note: note.trim() || null });
        }
      },
      mode === 'approve'
        ? (single ? 'Đã duyệt — sân được giữ cho trận đấu và BTC đã nhận thông báo' : `Đã duyệt ${group.length} khung giờ ngày ${dayLabel(r.playDate)}`)
        : 'Đã từ chối và báo cho BTC',
    );
    if (ok) setDeciding(null);
  };

  return (
    <div className="stack" style={{ '--stack-gap': '18px' }}>
      <div>
        <span className="eyebrow-tag">Thuê sân tổ chức giải</span>
        <h1 className="h2" style={{ marginTop: 6 }}>Yêu cầu từ ban tổ chức</h1>
        <p className="muted" style={{ fontSize: 14 }}>Ban tổ chức giải gửi yêu cầu thuê sân cho từng trận. Duyệt sẽ tự tạo lịch đặt (thu tiền tại sân) và khóa khung giờ đó với khách lẻ.</p>
      </div>
      <div className="stat-grid">
        <div className={`stat-tile${counts.PENDING ? ' tone-warn' : ''}`}><small>Đang chờ bạn duyệt</small><strong>{counts.PENDING}</strong></div>
        <div className="stat-tile tone-ok"><small>Trận đã nhận</small><strong>{counts.APPROVED}</strong></div>
        <div className="stat-tile"><small>Giá trị đã nhận</small><strong>{formatVnd(approvedValue)}</strong></div>
      </div>
      <div className="segmented" style={{ width: 'fit-content', maxWidth: '100%', overflowX: 'auto' }}>
        {FILTERS.map(([id, l]) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)} style={{ whiteSpace: 'nowrap' }}>{l}{counts[id] ? ` (${counts[id]})` : ''}</button>)}
      </div>
      <section className="card card-pad">
        {list.length === 0 ? (
          <EmptyState icon={Trophy} title={filter === 'PENDING' ? 'Không có yêu cầu đang chờ' : 'Chưa có yêu cầu'}>Khi ban tổ chức chọn sân của bạn cho trận đấu, yêu cầu sẽ hiện ở đây kèm thông báo.</EmptyState>
        ) : (
          <div className="stack" style={{ '--stack-gap': '0' }}>
            {list.map((r) => {
              const [label, tone] = RENTAL_STATUS[r.status] || [r.status, ''];
              const group = r.status === 'PENDING' ? sameDay(r) : [];
              return (
                <div key={r.id} className="reg-row">
                  <div style={{ minWidth: 0 }}>
                    <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 15 }}>{r.tournamentName}</strong>
                      <span className={`badge ${tone}`}>{label}</span>
                    </div>
                    <small className="muted" style={{ display: 'block', marginTop: 2 }}>
                      {r.matchLabel || 'Trận đấu'} · {r.venueName} · <strong style={{ color: 'var(--ink)' }}>{dayLabel(r.playDate)} {r.timeSlot}</strong>
                    </small>
                    <small className="muted" style={{ display: 'block' }}>
                      BTC: {r.organizerName}{r.organizerPhone && <> · <a href={`tel:${r.organizerPhone}`}><Phone size={11} style={{ verticalAlign: -1 }} /> {r.organizerPhone}</a></>} · gửi {timeAgo(r.createdAt)}
                    </small>
                    {r.note && <small style={{ display: 'block', marginTop: 4 }}>“{r.note}”</small>}
                    {r.ownerNote && <small style={{ display: 'block', color: r.status === 'REJECTED' ? 'var(--danger)' : 'var(--muted)' }}>Bạn ghi: {r.ownerNote}</small>}
                  </div>
                  <div className="row" style={{ '--row-gap': '10px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    <div style={{ textAlign: 'right' }}>
                      <strong>{formatVnd(r.agreedPrice || r.listedPrice)}</strong>
                      <small className="muted" style={{ display: 'block', fontSize: 12 }}>{r.agreedPrice ? 'Giá đã chốt' : 'Giá niêm yết khung giờ'}</small>
                    </div>
                    {r.status === 'PENDING' && <>
                      <Button size="sm" variant="ghost" icon={XCircle} disabled={busy} onClick={() => open(r, 'reject')}>Từ chối</Button>
                      <Button size="sm" icon={CheckCircle2} disabled={busy} onClick={() => open(r, 'approve')}>Duyệt</Button>
                      {group.length > 1 && <Button size="sm" variant="ghost" icon={CheckCircle2} disabled={busy} onClick={() => open(r, 'approve', group)}>Duyệt cả {group.length} khung ngày này</Button>}
                    </>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <Modal open={!!deciding} onClose={() => setDeciding(null)} title={deciding?.mode === 'approve' ? 'Duyệt cho thuê sân' : 'Từ chối yêu cầu'}
        footer={<><Button variant="ghost" onClick={() => setDeciding(null)}>Quay lại</Button>
          <Button variant={deciding?.mode === 'approve' ? 'primary' : 'danger'} loading={busy} onClick={submit}>{deciding?.mode === 'approve' ? 'Duyệt & giữ sân' : 'Từ chối'}</Button></>}>
        {deciding && (
          <div className="stack" style={{ '--stack-gap': '12px' }}>
            {error && <Alert tone="danger">{error}</Alert>}
            <p className="muted" style={{ fontSize: 14 }}>
              {deciding.r.tournamentName} · {deciding.r.matchLabel || 'Trận đấu'} · {deciding.r.venueName} · {dayLabel(deciding.r.playDate)}{' '}
              {deciding.group.length > 1 ? `${deciding.group.length} khung: ${deciding.group.map((x) => x.timeSlot).join(', ')}` : deciding.r.timeSlot}
            </p>
            {deciding.mode === 'approve' && deciding.group.length > 1 ? <>
              <Alert tone="info">Mỗi khung được giữ theo giá niêm yết, tổng {formatVnd(deciding.group.reduce((s, x) => s + Number(x.listedPrice || 0), 0))}. Muốn giảm giá riêng khung nào thì bấm Duyệt ở từng khung.</Alert>
              <Field label="Lời nhắn cho BTC (không bắt buộc)"><input className="control" maxLength={300} value={deciding.note} onChange={(e) => setDeciding({ ...deciding, note: e.target.value })} placeholder="Ví dụ: có sẵn bóng thi đấu và áo bib" /></Field>
            </> : deciding.mode === 'approve' ? <>
              <Field label="Giá thuê chốt với BTC (đ)" hint={`Giá niêm yết khung giờ: ${formatVnd(deciding.r.listedPrice)}. Có thể giảm cho giải đấu.`}>
                <input className="control" type="number" min="0" step="10000" value={deciding.price} onChange={(e) => setDeciding({ ...deciding, price: e.target.value })} />
              </Field>
              <Field label="Lời nhắn cho BTC (không bắt buộc)"><input className="control" maxLength={300} value={deciding.note} onChange={(e) => setDeciding({ ...deciding, note: e.target.value })} placeholder="Ví dụ: có sẵn bóng thi đấu và áo bib" /></Field>
            </> : <>
              <ReasonField label="Lý do gửi BTC" required value={deciding.note} onChange={(note) => setDeciding({ ...deciding, note })} suggestions={REJECT_NOTES} maxLength={300}
                placeholder="VD: Hôm đó sân kín cả buổi, BTC có thể dời sang Chủ nhật được không?" />
            </>}
          </div>
        )}
      </Modal>
    </div>
  );
}
