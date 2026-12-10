import { useEffect, useMemo, useState } from 'react';
import { Ban, CalendarDays, CheckCircle2, MapPin, Search, Trophy, Users, XCircle } from 'lucide-react';
import { Alert, Button, EmptyState, Modal, Skeleton, formatVnd, useToast } from '../../components/ui';
import { http } from '../../services/http';
import ReasonField from '../../components/ReasonField';
import { sportImage } from '../../utils/sportImages';

const asList = (v) => (Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : []);
const STATUS = {
  PENDING: ['Chờ duyệt', 'badge-warn'], APPROVED: ['Đã duyệt', 'badge-info'], OPEN: ['Đang mở đăng ký', 'badge-ok'],
  UPCOMING: ['Đã chốt danh sách', 'badge-info'], ONGOING: ['Đang thi đấu', 'badge-info'], COMPLETED: ['Đã kết thúc', ''],
  CANCELLED: ['Đã hủy', 'badge-danger'], REJECTED: ['Bị từ chối', 'badge-danger'],
};
const GROUPS = {
  PENDING: (t) => t.status === 'PENDING',
  LIVE: (t) => ['APPROVED', 'OPEN', 'UPCOMING', 'ONGOING'].includes(t.status),
  DONE: (t) => t.status === 'COMPLETED',
  STOPPED: (t) => ['CANCELLED', 'REJECTED'].includes(t.status),
  ALL: () => true,
};
const FILTERS = [['LIVE', 'Đang hoạt động'], ['PENDING', 'Chờ duyệt'], ['DONE', 'Đã kết thúc'], ['STOPPED', 'Từ chối / hủy'], ['ALL', 'Tất cả']];
const REJECT_REASONS = ['Thiếu điều lệ / giải thưởng', 'Lệ phí chưa hợp lý', 'Thời gian, địa điểm chưa rõ', 'Trùng giải đã có'];
const CANCEL_REASONS = ['Nội dung giải sai sự thật', 'Thu lệ phí nhưng không tổ chức', 'Nhiều khiếu nại từ các đội', 'Vi phạm quy định cộng đồng'];
const fmt = (d) => (d ? new Date(d).toLocaleDateString('vi-VN') : '—');

/** Admin: watch organizers' tournaments (they open at once) and cancel ones that break the rules. */
export default function AdminTournamentsPage() {
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [filter, setFilter] = useState('LIVE');
  const [query, setQuery] = useState('');
  const [action, setAction] = useState(null); // { type: 'reject' | 'cancel', t }
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => http.get('/admin/tournaments').then((d) => {
    const list = asList(d);
    setItems(list);
    if (list.some((t) => t.status === 'PENDING')) setFilter((f) => (f === 'LIVE' ? 'PENDING' : f));
  }).catch((e) => { setItems([]); toast.error('Không tải được giải đấu', e.message); });
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (items || []).filter(GROUPS[filter])
      .filter((t) => !q || [t.name, t.location, t.creatorName, t.sport].some((s) => String(s || '').toLowerCase().includes(q)))
      .sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)));
  }, [items, filter, query]);

  const setStatus = async (t, status, why, ok) => {
    setBusy(true); setError('');
    try { await http.put(`/admin/tournaments/${t.id}/status`, { status, reason: why || '' }); toast.success(ok, t.name); setAction(null); await load(); }
    catch (e) { setError(e.message); toast.error('Không thực hiện được', e.message); }
    finally { setBusy(false); }
  };
  const submit = () => {
    if (!reason.trim()) { setError('Vui lòng ghi lý do gửi ban tổ chức.'); return; }
    if (action.type === 'cancel') setStatus(action.t, 'CANCELLED', reason.trim(), 'Đã hủy giải');
    else setStatus(action.t, 'REJECTED', reason.trim(), 'Đã từ chối giải');
  };

  return (
    <div className="stack" style={{ '--stack-gap': '20px', fontFamily: 'var(--font)' }}>
      <div>
        <span className="eyebrow-tag">Kiểm duyệt giải đấu</span>
        <h1 className="h2" style={{ marginTop: 6 }}>Giải đấu</h1>
        <p className="muted" style={{ fontSize: 14 }}>Ban tổ chức đã được xác minh khi duyệt yêu cầu đối tác nên giải mở đăng ký ngay. Admin theo dõi và hủy giải vi phạm kèm lý do — ban tổ chức nhận thông báo và giải biến mất khỏi trang công khai.</p>
      </div>

      <div className="row" style={{ '--row-gap': '10px', flexWrap: 'wrap' }}>
        <div className="segmented" style={{ maxWidth: '100%', overflowX: 'auto' }}>
          {FILTERS.map(([v, l]) => <button key={v} type="button" aria-pressed={filter === v} onClick={() => setFilter(v)} style={{ whiteSpace: 'nowrap' }}>{l} ({(items || []).filter(GROUPS[v]).length})</button>)}
        </div>
        <div className="control-wrap" style={{ position: 'relative', display: 'flex', alignItems: 'center', flex: '1 1 240px' }}>
          <Search size={17} /><input className="control" style={{ paddingLeft: 42 }} placeholder="Tên giải, địa điểm, ban tổ chức..." value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Tìm giải" />
        </div>
      </div>

      {items === null ? (
        <div className="stack">{[0, 1, 2].map((i) => <Skeleton key={i} height={130} radius={18} />)}</div>
      ) : shown.length === 0 ? (
        <div className="card card-pad"><EmptyState icon={Trophy} title="Không có giải nào">{filter === 'PENDING' ? 'Không còn giải chờ duyệt.' : 'Thử bộ lọc khác.'}</EmptyState></div>
      ) : (
        <div className="stack" style={{ '--stack-gap': '12px' }}>
          {shown.map((t) => {
            const [label, tone] = STATUS[t.status] || [t.status, ''];
            return (
              <article key={t.id} className="card admin-venue">
                <img src={t.imageUrl || t.image || sportImage(t.sport, 400)} alt="" loading="lazy" onError={(e) => { e.currentTarget.src = sportImage(t.sport, 400); }} />
                <div className="stack" style={{ '--stack-gap': '6px', minWidth: 0 }}>
                  <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: 16 }}>{t.name}</strong>
                    <span className={`badge ${tone}`}>{label}</span>
                    <span className="badge">{t.sport}</span>
                  </div>
                  <span className="muted" style={{ fontSize: 13 }}>
                    <CalendarDays size={13} style={{ verticalAlign: -2 }} /> {fmt(t.startDate)} – {fmt(t.endDate)}
                    {t.location && <> · <MapPin size={13} style={{ verticalAlign: -2 }} /> {t.location}</>}
                  </span>
                  <span style={{ fontSize: 13 }}>
                    Ban tổ chức <strong>{t.creatorName || `#${t.organizerId}`}</strong> · <Users size={12} style={{ verticalAlign: -1 }} /> {t.currentTeams || 0}/{t.maxTeams} đội · {Number(t.fee) ? `${formatVnd(t.fee)}/đội` : 'Miễn phí'}
                  </span>
                  {t.rejectionReason && <small style={{ color: 'var(--danger)' }}>Lý do: {t.rejectionReason}</small>}
                </div>
                <div className="admin-venue-actions">
                  {t.status === 'PENDING' && <>
                    <Button size="sm" icon={CheckCircle2} disabled={busy} onClick={() => setStatus(t, 'APPROVED', '', 'Đã duyệt — giải mở đăng ký')}>Duyệt</Button>
                    <Button size="sm" variant="ghost" icon={XCircle} disabled={busy} onClick={() => { setError(''); setReason(''); setAction({ type: 'reject', t }); }}>Từ chối</Button>
                  </>}
                  {['APPROVED', 'OPEN', 'UPCOMING', 'ONGOING'].includes(t.status) && (
                    <Button size="sm" variant="ghost" icon={Ban} disabled={busy} onClick={() => { setError(''); setReason(''); setAction({ type: 'cancel', t }); }}>Hủy giải vi phạm</Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal open={!!action} onClose={() => setAction(null)} title={action?.type === 'cancel' ? `Hủy giải: ${action?.t.name}` : `Từ chối: ${action?.t.name || ''}`}
        footer={<><Button variant="ghost" onClick={() => setAction(null)}>Quay lại</Button><Button variant="danger" loading={busy} onClick={submit}>{action?.type === 'cancel' ? 'Hủy giải' : 'Gửi từ chối'}</Button></>}>
        {action && (
          <div className="stack" style={{ '--stack-gap': '12px' }}>
            {action.type === 'cancel'
              ? <Alert tone="warn">Không thể hoàn tác. Giải bị gỡ khỏi trang công khai{Number(action.t.currentTeams) ? ` và ${action.t.currentTeams} đội đã đăng ký cần được ban tổ chức hoàn phí` : ''}.</Alert>
              : <p className="muted" style={{ fontSize: 14 }}>Ban tổ chức nhận lý do để chỉnh sửa và tạo lại giải.</p>}
            <ReasonField label="Lý do gửi ban tổ chức" required value={reason} onChange={(v) => { setReason(v); setError(''); }}
              suggestions={action.type === 'cancel' ? CANCEL_REASONS : REJECT_REASONS} maxLength={200} placeholder="Nêu cụ thể điểm cần sửa để BTC chỉnh và gửi lại." />
            {error && <Alert tone="danger">{error}</Alert>}
          </div>
        )}
      </Modal>
    </div>
  );
}
