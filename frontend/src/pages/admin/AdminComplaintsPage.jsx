import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Flag, Loader, Search, XCircle } from 'lucide-react';
import { Alert, Button, EmptyState, Modal, Skeleton, timeAgo, useToast } from '../../components/ui';
import { http } from '../../services/http';
import ReasonField from '../../components/ReasonField';
import { ComplaintConversation } from '../../components/ComplaintThread';
import { COMPLAINT_STATUS, COMPLAINT_TARGET } from '../owner/ownerShared';

const asList = (v) => (Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : []);
const FILTERS = [['ACTIVE', 'Cần xử lý'], ['OPEN', 'Mới gửi'], ['IN_PROGRESS', 'Đang xử lý'], ['DONE', 'Đã đóng'], ['ALL', 'Tất cả']];
const PASS = {
  ACTIVE: (c) => c.status === 'OPEN' || c.status === 'IN_PROGRESS',
  OPEN: (c) => c.status === 'OPEN',
  IN_PROGRESS: (c) => c.status === 'IN_PROGRESS',
  DONE: (c) => c.status === 'RESOLVED' || c.status === 'REJECTED',
  ALL: () => true,
};
const TEMPLATES = {
  RESOLVED: ['Đã liên hệ đối tác, đối tác xác nhận lỗi và hoàn tiền/bù giờ cho bạn.', 'Đã ẩn nội dung vi phạm và nhắc nhở người đăng.', 'Đã cảnh cáo đối tác; tái phạm sẽ bị tạm khóa trên hệ thống.'],
  REJECTED: ['Sau khi xác minh, chưa đủ căn cứ cho thấy có vi phạm.', 'Nội dung khiếu nại thuộc thỏa thuận riêng giữa hai bên, ngoài phạm vi xử lý của hệ thống.'],
  IN_PROGRESS: ['Đã tiếp nhận, đang liên hệ đối tác để xác minh.'],
};

/** Admin desk for complaints and violation reports: take a case, then resolve or reject it with an answer for the reporter. */
export default function AdminComplaintsPage() {
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [filter, setFilter] = useState('ACTIVE');
  const [type, setType] = useState('ALL');
  const [query, setQuery] = useState('');
  const [deciding, setDeciding] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = () => http.get('/admin/complaints').then((d) => setItems(asList(d))).catch((e) => { setItems([]); toast.error('Không tải được khiếu nại', e.message); });
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (items || []).filter(PASS[filter]).filter((c) => type === 'ALL' || c.targetType === type)
      .filter((c) => !q || [c.code, c.subject, c.content, c.targetLabel, c.reporterName, c.reporterEmail].some((s) => String(s || '').toLowerCase().includes(q)));
  }, [items, filter, type, query]);

  const decide = async () => {
    const { c, status, resolution } = deciding;
    if (status !== 'IN_PROGRESS' && !resolution.trim()) { setError('Vui lòng ghi kết quả xử lý để gửi người khiếu nại.'); return; }
    setBusy(true); setError('');
    try {
      await http.put(`/admin/complaints/${c.id}`, { status, resolution: resolution.trim() || null });
      toast.success(status === 'IN_PROGRESS' ? 'Đã tiếp nhận — người khiếu nại được thông báo' : status === 'RESOLVED' ? 'Đã giải quyết khiếu nại' : 'Đã từ chối khiếu nại');
      setDeciding(null); window.dispatchEvent(new Event('admin:complaints')); await load();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const open = (c, status) => { setError(''); setDeciding({ c, status, resolution: status === 'IN_PROGRESS' ? '' : c.resolution || '' }); };
  const count = (k) => (items || []).filter(PASS[k]).length;

  return (
    <div className="stack" style={{ '--stack-gap': '20px', fontFamily: 'var(--font)' }}>
      <div>
        <span className="eyebrow-tag">Khiếu nại & báo cáo vi phạm</span>
        <h1 className="h2" style={{ marginTop: 6 }}>Hộp thư khiếu nại</h1>
        <p className="muted" style={{ fontSize: 14 }}>Khách hàng và đối tác gửi khiếu nại về lịch đặt, sân, giải đấu, đánh giá hoặc đơn hàng. Mỗi quyết định được gửi cho người khiếu nại, đối tác liên quan và ghi vào nhật ký quản trị.</p>
      </div>
      <div className="stat-grid">
        <div className={`stat-tile${count('OPEN') ? ' tone-danger' : ''}`}><small>Mới gửi, chưa tiếp nhận</small><strong>{count('OPEN')}</strong></div>
        <div className="stat-tile tone-warn"><small>Đang xử lý</small><strong>{count('IN_PROGRESS')}</strong></div>
        <div className="stat-tile tone-ok"><small>Đã đóng</small><strong>{count('DONE')}</strong></div>
      </div>
      <div className="row" style={{ '--row-gap': '10px', flexWrap: 'wrap' }}>
        <div className="segmented" style={{ maxWidth: '100%', overflowX: 'auto' }}>
          {FILTERS.map(([v, l]) => <button key={v} type="button" aria-pressed={filter === v} onClick={() => setFilter(v)} style={{ whiteSpace: 'nowrap' }}>{l} ({count(v)})</button>)}
        </div>
        <select className="control" style={{ width: 170 }} value={type} onChange={(e) => setType(e.target.value)} aria-label="Loại đối tượng">
          <option value="ALL">Mọi đối tượng</option>
          {Object.entries(COMPLAINT_TARGET).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <div className="control-wrap" style={{ position: 'relative', display: 'flex', alignItems: 'center', flex: '1 1 220px' }}>
          <Search size={17} /><input className="control" style={{ paddingLeft: 42 }} placeholder="Mã, nội dung, người gửi..." value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Tìm khiếu nại" />
        </div>
      </div>

      {items === null ? (
        <div className="stack">{[0, 1, 2].map((i) => <Skeleton key={i} height={110} radius={18} />)}</div>
      ) : shown.length === 0 ? (
        <div className="card card-pad"><EmptyState icon={Flag} title={filter === 'ACTIVE' ? 'Không còn khiếu nại cần xử lý' : 'Không có khiếu nại'}>Thử bộ lọc khác.</EmptyState></div>
      ) : (
        <div className="stack" style={{ '--stack-gap': '10px' }}>
          {shown.map((c) => {
            const [label, tone] = COMPLAINT_STATUS[c.status] || [c.status, ''];
            return (
              <article key={c.id} className="card card-pad reg-row" style={{ alignItems: 'flex-start' }}>
                <div className="stack" style={{ '--stack-gap': '6px', minWidth: 0 }}>
                  <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
                    <strong>{c.subject}</strong><span className={`badge ${tone}`}>{label}</span><span className="badge">{COMPLAINT_TARGET[c.targetType] || c.targetType}</span>
                  </div>
                  <small className="muted">{c.code} · {c.targetLabel} · gửi {timeAgo(c.createdAt)}</small>
                  <p style={{ fontSize: 14 }}>{c.content}</p>
                  <small className="muted">Người gửi: <strong style={{ color: 'var(--ink)' }}>{c.reporterName}</strong>{c.reporterEmail ? ` · ${c.reporterEmail}` : ''}</small>
                  {c.resolution && <div className="review-reply"><small>Kết quả xử lý{c.handledAt ? ` · ${timeAgo(c.handledAt)}` : ''}</small>{c.resolution}</div>}
                  <ComplaintConversation complaint={c} side="ADMIN" admin onChanged={load} />
                </div>
                {(c.status === 'OPEN' || c.status === 'IN_PROGRESS') && (
                  <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    {c.status === 'OPEN' && <Button size="sm" variant="soft" icon={Loader} disabled={busy} onClick={() => open(c, 'IN_PROGRESS')}>Tiếp nhận</Button>}
                    <Button size="sm" variant="ghost" icon={XCircle} disabled={busy} onClick={() => open(c, 'REJECTED')}>Từ chối</Button>
                    <Button size="sm" icon={CheckCircle2} disabled={busy} onClick={() => open(c, 'RESOLVED')}>Giải quyết</Button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <Modal open={!!deciding} onClose={() => setDeciding(null)}
        title={deciding?.status === 'IN_PROGRESS' ? 'Tiếp nhận khiếu nại' : deciding?.status === 'RESOLVED' ? 'Giải quyết khiếu nại' : 'Từ chối khiếu nại'}
        footer={<><Button variant="ghost" onClick={() => setDeciding(null)}>Hủy</Button>
          <Button variant={deciding?.status === 'REJECTED' ? 'danger' : 'primary'} loading={busy} onClick={decide}>Xác nhận</Button></>}>
        {deciding && (
          <div className="stack" style={{ '--stack-gap': '12px' }}>
            <p className="muted" style={{ fontSize: 14 }}>{deciding.c.code} · {deciding.c.subject} · {deciding.c.targetLabel}</p>
            <ReasonField label={deciding.status === 'IN_PROGRESS' ? 'Lời nhắn cho người khiếu nại (không bắt buộc)' : 'Kết quả xử lý gửi người khiếu nại'}
              required={deciding.status !== 'IN_PROGRESS'} rows={4} maxLength={1000} value={deciding.resolution}
              onChange={(v) => { setDeciding({ ...deciding, resolution: v }); setError(''); }} suggestions={TEMPLATES[deciding.status] || []}
              placeholder="Viết cụ thể đã xác minh gì và kết quả cho người khiếu nại." />
            {error && <Alert tone="danger">{error}</Alert>}
          </div>
        )}
      </Modal>
    </div>
  );
}
