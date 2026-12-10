import { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { EyeOff, Flag, MessageSquareReply, MessageSquareText, Star } from 'lucide-react';
import { Alert, Button, EmptyState, Field, Modal, timeAgo } from '../../components/ui';
import { http } from '../../services/http';
import { ComplaintConversation } from '../../components/ComplaintThread';
import { COMPLAINT_STATUS, COMPLAINT_TARGET } from './ownerShared';

const REPLY_TEMPLATES = [
  'Cảm ơn bạn đã tin tưởng và đánh giá sân! Hẹn gặp lại bạn ở trận tới.',
  'Cảm ơn góp ý của bạn, sân sẽ khắc phục ngay trong tuần này.',
  'Rất tiếc về trải nghiệm chưa tốt. Bạn vui lòng liên hệ hotline của sân để được hỗ trợ bù giờ.',
];

function Stars({ value }) {
  return (
    <span className="row" style={{ '--row-gap': '1px', color: '#f59e0b' }} aria-label={`${value} sao`}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} size={14} fill={i <= value ? 'currentColor' : 'none'} strokeWidth={1.8} />)}
    </span>
  );
}

/** Customers' reviews of the owner's courts (with public replies) and complaints filed about them. */
export default function OwnerFeedbackPage() {
  const { reviews = [], complaints = [], venues, run, busy } = useOutletContext();
  const [tab, setTab] = useState('reviews');
  const [filter, setFilter] = useState('unreplied');
  const [venue, setVenue] = useState('all');
  const [replying, setReplying] = useState(null);
  const [error, setError] = useState('');

  const scoped = useMemo(() => reviews.filter((r) => venue === 'all' || String(r.venueId) === venue), [reviews, venue]);
  const list = useMemo(() => scoped.filter((r) => (filter === 'unreplied' ? !r.ownerReply && !r.hidden : filter === 'low' ? r.rating <= 3 : true))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))), [scoped, filter]);
  const visible = scoped.filter((r) => !r.hidden);
  const avg = visible.length ? visible.reduce((s, r) => s + Number(r.rating || 0), 0) / visible.length : 0;
  const replied = visible.filter((r) => r.ownerReply).length;
  const dist = [5, 4, 3, 2, 1].map((s) => [s, visible.filter((r) => r.rating === s).length]);
  const openComplaints = complaints.filter((c) => c.status === 'OPEN' || c.status === 'IN_PROGRESS').length;

  const save = async (text) => {
    setError('');
    const ok = await run(() => http.put(`/owner/reviews/${replying.id}/reply`, { reply: text }), text ? 'Đã đăng phản hồi — khách nhận được thông báo' : 'Đã gỡ phản hồi');
    if (ok) setReplying(null);
  };

  return (
    <div className="stack" style={{ '--stack-gap': '18px' }}>
      <div>
        <span className="eyebrow-tag">Đánh giá & phản ánh</span>
        <h1 className="h2" style={{ marginTop: 6 }}>Khách nói gì về sân của bạn</h1>
        <p className="muted" style={{ fontSize: 14 }}>Phản hồi hiển thị công khai ngay dưới đánh giá. Phản ánh do quản trị viên xử lý; bạn nhận thông báo để phối hợp.</p>
      </div>
      <div className="stat-grid">
        <div className="stat-tile"><small>Điểm trung bình</small><strong>{visible.length ? avg.toFixed(1) : '—'} <span style={{ fontSize: 14, color: '#f59e0b' }}>★</span></strong><span className="muted" style={{ fontSize: 12.5 }}>{visible.length} đánh giá hiển thị</span></div>
        <div className={`stat-tile${visible.length - replied ? ' tone-warn' : ' tone-ok'}`}><small>Tỷ lệ đã phản hồi</small><strong>{visible.length ? Math.round((replied / visible.length) * 100) : 0}%</strong><span className="muted" style={{ fontSize: 12.5 }}>{visible.length - replied} chưa phản hồi</span></div>
        <div className={`stat-tile${openComplaints ? ' tone-danger' : ''}`}><small>Phản ánh đang xử lý</small><strong>{openComplaints}</strong><span className="muted" style={{ fontSize: 12.5 }}>{complaints.length} phản ánh tất cả</span></div>
      </div>

      <div className="segmented" role="tablist" style={{ width: 'fit-content' }}>
        <button type="button" role="tab" aria-selected={tab === 'reviews'} onClick={() => setTab('reviews')}><MessageSquareText size={14} /> Đánh giá ({reviews.length})</button>
        <button type="button" role="tab" aria-selected={tab === 'complaints'} onClick={() => setTab('complaints')}><Flag size={14} /> Phản ánh ({complaints.length})</button>
      </div>

      {tab === 'reviews' && (
        <div className="admin-dash-grid" style={{ alignItems: 'start' }}>
          <section className="card card-pad stack" style={{ '--stack-gap': '12px' }}>
            <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
              <div className="segmented">
                {[['unreplied', 'Chưa phản hồi'], ['low', '≤ 3 sao'], ['all', 'Tất cả']].map(([id, l]) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{l}</button>)}
              </div>
              {venues.length > 1 && (
                <select className="control" style={{ width: 220 }} value={venue} onChange={(e) => setVenue(e.target.value)} aria-label="Lọc theo sân">
                  <option value="all">Tất cả sân</option>
                  {venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                </select>
              )}
            </div>
            {list.length === 0 ? (
              <EmptyState icon={MessageSquareText} title={filter === 'unreplied' ? 'Bạn đã phản hồi hết' : 'Chưa có đánh giá'}>Khách chỉ đánh giá được sau khi đã chơi xong tại sân.</EmptyState>
            ) : list.map((r) => (
              <article key={r.id} className="reg-row" style={{ alignItems: 'flex-start' }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
                    <strong>{r.reviewerName}</strong><Stars value={r.rating} />
                    {r.hidden && <span className="badge badge-danger"><EyeOff size={11} /> Admin đã ẩn</span>}
                  </div>
                  <small className="muted">{r.venueName} · {timeAgo(r.createdAt)}</small>
                  <p style={{ fontSize: 14, marginTop: 4 }}>{r.comment || <em className="muted">Không có nội dung</em>}</p>
                  {r.hidden && r.hiddenReason && <small style={{ color: 'var(--danger)' }}>Lý do ẩn: {r.hiddenReason}</small>}
                  {r.ownerReply && <div className="review-reply"><small>Phản hồi của bạn · {timeAgo(r.ownerRepliedAt)}</small>{r.ownerReply}</div>}
                </div>
                {!r.hidden && (
                  <Button size="sm" variant={r.ownerReply ? 'ghost' : 'soft'} icon={MessageSquareReply} onClick={() => { setError(''); setReplying({ ...r, text: r.ownerReply || '' }); }}>
                    {r.ownerReply ? 'Sửa' : 'Phản hồi'}
                  </Button>
                )}
              </article>
            ))}
          </section>
          <aside className="card card-pad stack" style={{ '--stack-gap': '10px' }}>
            <h2 className="h3">Phân bố số sao</h2>
            {dist.map(([s, n]) => (
              <div key={s} className="insight-row">
                <span className="insight-label">{s} sao</span>
                <span className="meter"><i style={{ width: `${visible.length ? (n / visible.length) * 100 : 0}%` }} /></span>
                <span className="insight-value">{n}</span>
              </div>
            ))}
            <p className="muted" style={{ fontSize: 12.5 }}>Đánh giá vi phạm (quảng cáo, xúc phạm) do quản trị viên ẩn. Nếu thấy đánh giá sai sự thật, gửi phản ánh từ trang đánh giá công khai.</p>
          </aside>
        </div>
      )}

      {tab === 'complaints' && (
        <section className="card card-pad">
          {complaints.length === 0 ? <EmptyState icon={Flag} title="Không có phản ánh">Tốt lắm! Chưa có khách nào phản ánh về sân của bạn.</EmptyState> : (
            <div className="stack" style={{ '--stack-gap': '0' }}>
              {complaints.map((c) => {
                const [label, tone] = COMPLAINT_STATUS[c.status] || [c.status, ''];
                return (
                  <article key={c.id} className="reg-row" style={{ alignItems: 'flex-start' }}>
                    <div style={{ minWidth: 0 }}>
                      <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
                        <strong>{c.subject}</strong><span className={`badge ${tone}`}>{label}</span><span className="badge">{COMPLAINT_TARGET[c.targetType]}</span>
                      </div>
                      <small className="muted">{c.code} · {c.targetLabel} · {c.reporterName} · {timeAgo(c.createdAt)}</small>
                      <p style={{ fontSize: 14, marginTop: 4 }}>{c.content}</p>
                      {c.resolution && <div className="review-reply"><small>Kết luận của quản trị viên</small>{c.resolution}</div>}
                      <ComplaintConversation complaint={c} side="PARTNER" />
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      <Modal open={!!replying} onClose={() => setReplying(null)} title="Phản hồi đánh giá"
        footer={<>
          {replying?.ownerReply && <Button variant="ghost" disabled={busy} onClick={() => save(null)} style={{ marginRight: 'auto' }}>Gỡ phản hồi</Button>}
          <Button variant="ghost" onClick={() => setReplying(null)}>Hủy</Button>
          <Button loading={busy} onClick={() => (replying.text.trim().length < 5 ? setError('Phản hồi cần ít nhất 5 ký tự.') : save(replying.text.trim()))}>Đăng phản hồi</Button>
        </>}>
        {replying && (
          <div className="stack" style={{ '--stack-gap': '12px' }}>
            {error && <Alert tone="danger">{error}</Alert>}
            <div className="card-pad" style={{ background: 'var(--surface-2, #f6f8f7)', borderRadius: 12 }}>
              <div className="row" style={{ '--row-gap': '8px' }}><strong>{replying.reviewerName}</strong><Stars value={replying.rating} /></div>
              <p style={{ fontSize: 14, marginTop: 4 }}>{replying.comment}</p>
            </div>
            <div className="row" style={{ '--row-gap': '6px', flexWrap: 'wrap' }}>
              {REPLY_TEMPLATES.map((t, i) => <button key={t} type="button" className="chip" onClick={() => setReplying({ ...replying, text: t })}>Mẫu {i + 1}</button>)}
            </div>
            <Field label="Nội dung phản hồi (hiển thị công khai)">
              <textarea className="control" rows={4} maxLength={1000} value={replying.text} onChange={(e) => setReplying({ ...replying, text: e.target.value })} />
            </Field>
          </div>
        )}
      </Modal>
    </div>
  );
}
