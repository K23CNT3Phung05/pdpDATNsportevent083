import { useEffect, useState } from 'react';
import { Building2, CheckCircle2, Clock3, Mail, MapPin, Phone, Trophy, XCircle } from 'lucide-react';
import { Alert, Button, EmptyState, Field, Modal, Skeleton, timeAgo, useToast } from '../../components/ui';
import { ROLE_LABELS } from '../../context/AuthContext';
import { http } from '../../services/http';

const FILTERS = [['PENDING', 'Chờ duyệt'], ['APPROVED', 'Đã duyệt'], ['REJECTED', 'Từ chối'], ['', 'Tất cả']];
const STATUS = { PENDING: ['Chờ duyệt', 'badge-warn'], APPROVED: ['Đã duyệt', 'badge-ok'], REJECTED: ['Từ chối', 'badge-danger'], CANCELLED: ['Khách đã hủy', ''] };

/** Admin: review customers' requests to become venue owners or tournament organizers. */
export default function AdminRoleRequestsPage() {
  const toast = useToast();
  const [filter, setFilter] = useState('PENDING');
  const [items, setItems] = useState(null);
  const [review, setReview] = useState(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => {
    setItems(null);
    http.get(`/admin/role-requests${filter ? `?status=${filter}` : ''}`)
      .then((list) => setItems(Array.isArray(list) ? list : []))
      .catch((e) => { setItems([]); toast.error('Không tải được yêu cầu', e.message); });
  };
  useEffect(load, [filter]); // eslint-disable-line react-hooks/exhaustive-deps

  const decide = async (status) => {
    if (status === 'REJECTED' && !note.trim()) { setError('Vui lòng ghi lý do từ chối để người dùng biết cần bổ sung gì.'); return; }
    setBusy(true);
    try {
      await http.put(`/admin/role-requests/${review.id}`, { status, note: note.trim() || null });
      toast.success(status === 'APPROVED' ? `Đã cấp quyền ${ROLE_LABELS[review.requestedRole]}` : 'Đã từ chối yêu cầu', review.userName);
      setReview(null);
      window.dispatchEvent(new Event('admin:role-requests'));
      load();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  return (
    <div className="stack" style={{ '--stack-gap': '20px', fontFamily: 'var(--font)' }}>
      <div>
        <span className="eyebrow-tag">Xét duyệt đối tác</span>
        <h1 className="h2" style={{ marginTop: 6 }}>Yêu cầu nâng cấp tài khoản</h1>
        <p className="muted" style={{ fontSize: 14 }}>Mọi người đăng ký đều là khách hàng. Duyệt yêu cầu để cấp quyền Chủ sân hoặc Ban tổ chức; sau đó đối tác tự vận hành sân, giải của mình.</p>
      </div>
      <div className="segmented" style={{ width: 'fit-content' }}>
        {FILTERS.map(([v, l]) => <button key={v || 'all'} type="button" aria-pressed={filter === v} onClick={() => setFilter(v)}>{l}</button>)}
      </div>

      {items === null ? (
        <div className="stack">{[0, 1, 2].map((i) => <Skeleton key={i} height={110} radius={18} />)}</div>
      ) : items.length === 0 ? (
        <div className="card card-pad"><EmptyState icon={CheckCircle2} title="Không có yêu cầu nào">{filter === 'PENDING' ? 'Tất cả yêu cầu đã được xử lý.' : 'Chưa có yêu cầu ở trạng thái này.'}</EmptyState></div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 380px), 1fr))', gap: 14 }}>
          {items.map((r) => {
            const [label, tone] = STATUS[r.status] || [r.status, ''];
            const Icon = r.requestedRole === 'OWNER' ? Building2 : Trophy;
            return (
              <article key={r.id} className="card card-pad stack" style={{ '--stack-gap': '10px' }}>
                <div className="row-between">
                  <span className="badge badge-info"><Icon size={13} /> {ROLE_LABELS[r.requestedRole]}</span>
                  <span className={`badge ${tone}`}>{label}</span>
                </div>
                <div>
                  <strong style={{ fontSize: 16 }}>{r.organizationName}</strong>
                  <p className="muted" style={{ fontSize: 13 }}>{r.userName} · hiện là {ROLE_LABELS[r.currentRole] || r.currentRole} · gửi {timeAgo(r.createdAt)}</p>
                </div>
                <div className="stack" style={{ '--stack-gap': '4px', fontSize: 13, color: 'var(--ink-2)' }}>
                  <span><Mail size={13} style={{ verticalAlign: -2 }} /> {r.userEmail}</span>
                  {(r.contactPhone || r.userPhone) && <span><Phone size={13} style={{ verticalAlign: -2 }} /> {r.contactPhone || r.userPhone}</span>}
                  {r.organizationAddress && <span><MapPin size={13} style={{ verticalAlign: -2 }} /> {r.organizationAddress}</span>}
                </div>
                <p style={{ fontSize: 13.5, padding: 10, borderRadius: 12, background: 'var(--surface-2)' }}>{r.reason}</p>
                {r.adminNote && <p style={{ fontSize: 12.5, color: r.status === 'REJECTED' ? 'var(--danger)' : 'var(--muted)' }}>Ghi chú: {r.adminNote}</p>}
                {r.status === 'PENDING' && <Button onClick={() => { setReview(r); setNote(''); setError(''); }}><Clock3 size={15} /> Xét duyệt</Button>}
              </article>
            );
          })}
        </div>
      )}

      <Modal open={Boolean(review)} onClose={() => setReview(null)} title={`Xét duyệt: ${review?.organizationName || ''}`}
        footer={<>
          <Button variant="danger" loading={busy} onClick={() => decide('REJECTED')}><XCircle size={15} /> Từ chối</Button>
          <Button loading={busy} onClick={() => decide('APPROVED')}><CheckCircle2 size={15} /> Duyệt & cấp quyền</Button>
        </>}>
        {review && (
          <div className="stack">
            <p>Cấp quyền <strong>{ROLE_LABELS[review.requestedRole]}</strong> cho <strong>{review.userName}</strong> ({review.userEmail}).</p>
            {review.requestedRole === 'OWNER' && <Alert tone="info">Thông tin cơ sở sẽ được chép vào hồ sơ kinh doanh và đánh dấu đã xác minh.</Alert>}
            <Alert tone="danger">{error}</Alert>
            <Field label="Ghi chú gửi người dùng" htmlFor="rr-note" hint="Bắt buộc khi từ chối"><textarea id="rr-note" rows={3} className="control" value={note} onChange={(e) => { setNote(e.target.value); setError(''); }} /></Field>
          </div>
        )}
      </Modal>
    </div>
  );
}
