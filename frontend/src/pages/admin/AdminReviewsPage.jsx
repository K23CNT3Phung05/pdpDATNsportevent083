import { useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, MessageSquareWarning, Search, ShieldCheck, Star } from 'lucide-react';
import { Alert, Button, EmptyState, Modal, Skeleton, timeAgo, useToast } from '../../components/ui';
import { http } from '../../services/http';
import ReasonField from '../../components/ReasonField';

const asList = (v) => (Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : []);
const HIDE_REASONS = ['Quảng cáo / mời giao dịch ngoài ứng dụng', 'Ngôn từ xúc phạm', 'Nội dung sai sự thật', 'Spam, lặp lại', 'Lộ thông tin cá nhân'];
// Phone numbers, links and contact-app names are the usual signs of spam or off-platform deals.
const SUSPECT = /(\d[\s.-]?){9,}|https?:\/\/|zalo|facebook|telegram|lừa đảo|ngu|đồ\s?chó/i;
const isSuspect = (r) => SUSPECT.test(r.comment || '') || Number(r.rating) <= 1;

const FILTERS = [['FLAG', 'Cần xem xét'], ['VISIBLE', 'Đang hiển thị'], ['HIDDEN', 'Đã ẩn'], ['ALL', 'Tất cả']];
const PASS = { FLAG: (r) => !r.hidden && isSuspect(r), VISIBLE: (r) => !r.hidden, HIDDEN: (r) => r.hidden, ALL: () => true };

/** Admin content moderation: hide venue reviews that break the rules, with a reason sent to the reviewer. */
export default function AdminReviewsPage() {
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [filter, setFilter] = useState('FLAG');
  const [query, setQuery] = useState('');
  const [hiding, setHiding] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = () => http.get('/admin/reviews').then((d) => setItems(asList(d))).catch((e) => { setItems([]); toast.error('Không tải được đánh giá', e.message); });
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (items || []).filter(PASS[filter])
      .filter((r) => !q || [r.comment, r.venueName, r.reviewerName].some((s) => String(s || '').toLowerCase().includes(q)));
  }, [items, filter, query]);

  const setVisibility = async (r, hidden, why) => {
    setBusy(true); setError('');
    try {
      await http.put(`/admin/reviews/${r.id}/visibility`, { hidden, reason: why || null });
      toast.success(hidden ? 'Đã ẩn đánh giá và báo cho người viết' : 'Đã hiển thị lại đánh giá');
      setHiding(null); await load();
    } catch (e) { setError(e.message); toast.error('Không thực hiện được', e.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="stack" style={{ '--stack-gap': '20px', fontFamily: 'var(--font)' }}>
      <div>
        <span className="eyebrow-tag">Kiểm duyệt nội dung</span>
        <h1 className="h2" style={{ marginTop: 6 }}>Đánh giá của khách</h1>
        <p className="muted" style={{ fontSize: 14 }}>Hệ thống tự gắn cờ đánh giá có số điện thoại, đường link, tên ứng dụng nhắn tin hoặc 1 sao. Đánh giá bị ẩn không hiển thị công khai và không tính vào điểm sao của sân.</p>
      </div>

      <div className="row" style={{ '--row-gap': '10px', flexWrap: 'wrap' }}>
        <div className="segmented" style={{ maxWidth: '100%', overflowX: 'auto' }}>
          {FILTERS.map(([v, l]) => <button key={v} type="button" aria-pressed={filter === v} onClick={() => setFilter(v)} style={{ whiteSpace: 'nowrap' }}>{l} ({(items || []).filter(PASS[v]).length})</button>)}
        </div>
        <div className="control-wrap" style={{ position: 'relative', display: 'flex', alignItems: 'center', flex: '1 1 240px' }}>
          <Search size={17} /><input className="control" style={{ paddingLeft: 42 }} placeholder="Nội dung, tên sân, người viết..." value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Tìm đánh giá" />
        </div>
      </div>

      {items === null ? (
        <div className="stack">{[0, 1, 2].map((i) => <Skeleton key={i} height={96} radius={18} />)}</div>
      ) : shown.length === 0 ? (
        <div className="card card-pad"><EmptyState icon={ShieldCheck} title={filter === 'FLAG' ? 'Không có nội dung đáng ngờ' : 'Không có đánh giá'}>{filter === 'FLAG' ? 'Mọi đánh giá hiện đều ổn.' : 'Thử bộ lọc khác.'}</EmptyState></div>
      ) : (
        <div className="stack" style={{ '--stack-gap': '10px' }}>
          {shown.map((r) => (
            <article key={r.id} className="card card-pad reg-row" style={{ opacity: r.hidden ? 0.75 : 1 }}>
              <div className="stack" style={{ '--stack-gap': '6px', minWidth: 0 }}>
                <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
                  <span className="row" style={{ '--row-gap': '2px', color: '#f5a524' }}>
                    {[1, 2, 3, 4, 5].map((i) => <Star key={i} size={14} fill={i <= r.rating ? 'currentColor' : 'none'} />)}
                  </span>
                  <strong>{r.venueName}</strong>
                  {r.hidden ? <span className="badge badge-danger">Đã ẩn</span> : isSuspect(r) && <span className="badge badge-warn"><MessageSquareWarning size={12} /> Nghi vấn</span>}
                </div>
                <p style={{ fontSize: 14 }}>{r.comment || <span className="muted">(Không có nội dung)</span>}</p>
                <small className="muted">{r.reviewerName} · {timeAgo(r.createdAt)}{r.hiddenReason ? ` · Lý do ẩn: ${r.hiddenReason}` : ''}</small>
              </div>
              {r.hidden
                ? <Button size="sm" variant="soft" icon={Eye} disabled={busy} onClick={() => setVisibility(r, false)}>Hiện lại</Button>
                : <Button size="sm" variant="ghost" icon={EyeOff} disabled={busy} onClick={() => { setError(''); setReason(''); setHiding(r); }}>Ẩn</Button>}
            </article>
          ))}
        </div>
      )}

      <Modal open={!!hiding} onClose={() => setHiding(null)} title="Ẩn đánh giá vi phạm"
        footer={<><Button variant="ghost" onClick={() => setHiding(null)}>Hủy</Button><Button variant="danger" loading={busy} onClick={() => (reason.trim() ? setVisibility(hiding, true, reason.trim()) : setError('Vui lòng chọn hoặc ghi lý do.'))}>Ẩn đánh giá</Button></>}>
        {hiding && (
          <div className="stack" style={{ '--stack-gap': '12px' }}>
            <p style={{ fontSize: 14, padding: 10, borderRadius: 12, background: 'var(--surface-2)' }}>“{hiding.comment}”</p>
            <ReasonField label="Lý do gửi người viết" required value={reason} onChange={(v) => { setReason(v); setError(''); }} suggestions={HIDE_REASONS} maxLength={200}
              placeholder="Viết rõ phần nào vi phạm để người viết sửa và đăng lại." />
            {error && <Alert tone="danger">{error}</Alert>}
          </div>
        )}
      </Modal>
    </div>
  );
}
