import { useCallback, useEffect, useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { Button, timeAgo, useToast } from './ui';
import { http } from '../services/http';

const SIDE_LABEL = { REPORTER: 'Người khiếu nại', PARTNER: 'Đối tác', ADMIN: 'Quản trị viên' };

/** "Trao đổi (n)" toggle that opens the thread under a complaint; flags when the other side wrote last. */
export function ComplaintConversation({ complaint, side, admin = false, onChanged }) {
  const [open, setOpen] = useState(false);
  const n = complaint.messageCount || 0;
  const waiting = n > 0 && complaint.lastMessageSide && complaint.lastMessageSide !== side
    && complaint.status !== 'RESOLVED' && complaint.status !== 'REJECTED';
  return (
    <div style={{ marginTop: 8 }}>
      <button type="button" className="btn btn-sm btn-ghost" onClick={() => setOpen((o) => !o)}>
        <MessageSquare size={14} />
        {open ? 'Ẩn trao đổi' : `Trao đổi${n ? ` (${n})` : ''}`}
      </button>
      {waiting && !open && <span className="badge badge-warn" style={{ marginLeft: 8 }}>Có tin nhắn mới</span>}
      {open && <ComplaintThread complaint={complaint} admin={admin} onChanged={onChanged} />}
    </div>
  );
}

/**
 * The conversation of one complaint: reporter, partner responsible and admin write to each other in their own words,
 * like a support ticket. Closed cases are read-only except for admins.
 */
export default function ComplaintThread({ complaint, admin = false, onChanged }) {
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const closed = complaint.status === 'RESOLVED' || complaint.status === 'REJECTED';
  const canWrite = admin || !closed;

  const load = useCallback(() => http.get(`/complaints/${complaint.id}/messages`)
    .then((d) => setItems(Array.isArray(d) ? d : []))
    .catch(() => setItems([])), [complaint.id]);
  useEffect(() => { load(); }, [load]);

  const send = async () => {
    if (text.trim().length < 2) return;
    setBusy(true);
    try {
      const d = await http.post(`/complaints/${complaint.id}/messages`, { content: text.trim() });
      setItems(Array.isArray(d) ? d : []);
      setText('');
      onChanged?.();
    } catch (e) { toast.error('Không gửi được', e.message); } finally { setBusy(false); }
  };

  return (
    <div className="complaint-thread">
      <div className="complaint-msgs">
        {items == null && <small className="muted">Đang tải trao đổi...</small>}
        {items?.length === 0 && <small className="muted">Chưa có trao đổi nào. {canWrite ? 'Bạn có thể bổ sung thông tin hoặc đặt câu hỏi ở đây.' : ''}</small>}
        {items?.map((m) => (
          <div key={m.id} className={`complaint-msg is-${m.side.toLowerCase()}${m.mine ? ' is-mine' : ''}`}>
            <small><strong>{m.mine ? 'Bạn' : m.authorName}</strong>{!m.mine && m.side !== 'ADMIN' ? ` · ${SIDE_LABEL[m.side]}` : ''} · {timeAgo(m.createdAt)}</small>
            <p>{m.content}</p>
          </div>
        ))}
      </div>
      {canWrite ? (
        <div className="complaint-compose">
          <textarea className="control" rows={2} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)}
            placeholder={admin ? 'Hỏi thêm thông tin hoặc thông báo hướng xử lý...' : 'Bổ sung thông tin, trả lời câu hỏi...'}
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) send(); }} />
          <Button size="sm" icon={Send} loading={busy} disabled={text.trim().length < 2} onClick={send}>Gửi</Button>
        </div>
      ) : <small className="muted">Khiếu nại đã đóng. Nếu vấn đề còn tiếp diễn, hãy gửi khiếu nại mới.</small>}
    </div>
  );
}
