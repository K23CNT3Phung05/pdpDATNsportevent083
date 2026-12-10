import { useEffect, useState } from 'react';
import { Flag } from 'lucide-react';
import { Alert, Button, Field, Modal, useToast } from './ui';
import { http } from '../services/http';

const PRESETS = {
  BOOKING: ['Sân không đúng như mô tả', 'Chủ sân hủy lịch không báo trước', 'Thu tiền sai so với hóa đơn', 'Sân không mở cửa đúng giờ'],
  VENUE: ['Thông tin sân sai sự thật', 'Thu phụ phí ngoài bảng giá', 'Cơ sở vật chất không an toàn', 'Thái độ phục vụ kém'],
  TOURNAMENT: ['Giải không diễn ra như thông báo', 'Không hoàn lệ phí khi giải hủy', 'Điều lệ thay đổi bất hợp lý', 'Kết quả không minh bạch'],
  REVIEW: ['Đánh giá chứa quảng cáo / lừa đảo', 'Ngôn từ xúc phạm', 'Đánh giá sai sự thật'],
  ORDER: ['Hàng không đúng mô tả', 'Không nhận được hàng', 'Tính sai tiền'],
  OTHER: ['Lỗi ứng dụng', 'Góp ý dịch vụ'],
};
const TITLES = { BOOKING: 'Khiếu nại lịch đặt', VENUE: 'Báo cáo sân', TOURNAMENT: 'Báo cáo giải đấu', REVIEW: 'Báo cáo đánh giá vi phạm', ORDER: 'Khiếu nại đơn hàng', OTHER: 'Gửi khiếu nại' };

/** Files a complaint or violation report about one target; the admin team handles it and replies by notification. */
export default function ComplaintDialog({ target, onClose, onSent }) {
  const toast = useToast();
  const type = target?.type || 'OTHER';
  const [subject, setSubject] = useState('');
  const [content, setContent] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { if (target) { setSubject(''); setContent(''); setError(''); } }, [target]);

  const submit = async (e) => {
    e.preventDefault();
    if (subject.trim().length < 5) { setError('Chọn hoặc nhập vấn đề (ít nhất 5 ký tự).'); return; }
    if (content.trim().length < 15) { setError('Vui lòng mô tả chi tiết hơn (ít nhất 15 ký tự) để quản trị viên xác minh.'); return; }
    setBusy(true); setError('');
    try {
      const saved = await http.post('/complaints', { targetType: type, targetId: target.id ?? null, subject: subject.trim(), content: content.trim() });
      toast.success(`Đã gửi khiếu nại ${saved?.code || saved?.data?.code || ''}`, 'Quản trị viên sẽ phản hồi qua thông báo.');
      onSent?.(); onClose();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <Modal open={!!target} onClose={onClose} title={TITLES[type]}
      footer={<><Button variant="ghost" onClick={onClose}>Hủy</Button><Button type="submit" form="complaint-form" icon={Flag} loading={busy}>Gửi khiếu nại</Button></>}>
      {target && (
        <form id="complaint-form" className="stack" style={{ '--stack-gap': '12px' }} onSubmit={submit}>
          {target.label && <p className="muted" style={{ fontSize: 14 }}>Về: <strong style={{ color: 'var(--ink)' }}>{target.label}</strong></p>}
          <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
            {PRESETS[type].map((p) => <button key={p} type="button" className="chip" aria-pressed={subject === p} onClick={() => setSubject(p)}>{p}</button>)}
          </div>
          <Field label="Vấn đề"><input className="control" maxLength={120} value={subject} onChange={(e) => setSubject(e.target.value)} /></Field>
          <Field label="Mô tả chi tiết" hint="Thời gian, sự việc, số tiền... càng rõ càng được xử lý nhanh.">
            <textarea className="control" rows={4} maxLength={2000} value={content} onChange={(e) => setContent(e.target.value)} />
          </Field>
          {error && <Alert tone="danger">{error}</Alert>}
          <small className="muted">Khiếu nại được gửi tới quản trị viên; đối tác liên quan nhận thông báo để phối hợp nhưng không thấy email của bạn.</small>
        </form>
      )}
    </Modal>
  );
}
