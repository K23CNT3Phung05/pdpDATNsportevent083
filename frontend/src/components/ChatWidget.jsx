import { Fragment, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bot, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getToken, http } from '../services/http';
import { savedLocation } from './maps';

const NAME = 'Trợ lý SportEvent';

/** Suggested first questions, by role: what each kind of user most often needs help with. */
const QUICK = {
  OWNER: ['Hôm nay sân có mấy lịch?', 'Khách gọi điện thì đặt hộ thế nào?', 'Cách khóa giờ khi sân bảo trì', 'Đặt giá theo khung giờ ở đâu?', 'Làm sao để nhận cọc VietQR?'],
  ORGANIZER: ['Cách tạo giải đấu', 'Duyệt đội đăng ký thế nào?', 'Nhập kết quả trận đấu ở đâu?', 'Thuê sân cho giải thế nào?'],
  ADMIN: ['Duyệt yêu cầu làm chủ sân ở đâu?', 'Cách tạm ẩn một sân vi phạm', 'Xử lý khiếu nại thế nào?'],
  CUSTOMER: ['Lịch của tôi', 'Sân gần tôi', 'Cách đặt cọc VietQR', 'Hủy lịch thế nào?', 'Đổi điểm lấy voucher', 'Luật việt vị là gì?'],
  GUEST: ['Sân gần tôi', 'Cách đặt sân', 'Giờ nào đặt sân rẻ nhất?', 'Cách đăng ký giải đấu', 'Kỹ thuật đập cầu cầu lông'],
};
const GREETING = {
  OWNER: 'Xin chào! Mình hướng dẫn bạn dùng Kênh chủ sân: xác nhận lịch, khóa giờ, đặt hộ, check-in, giá theo khung giờ, nhận cọc và xem doanh thu.',
  ORGANIZER: 'Xin chào! Mình hướng dẫn bạn tạo giải, duyệt đội, thu lệ phí, xếp lịch thi đấu và thuê sân cho giải.',
  ADMIN: 'Xin chào! Mình hướng dẫn các mục quản trị: duyệt đối tác, tài khoản, sân, giải đấu, đánh giá và khiếu nại.',
  CUSTOMER: 'Xin chào! Mình giúp bạn tìm sân, đặt sân, đặt cọc, hủy lịch, check-in, điểm thưởng, giải đấu, và trả lời các câu hỏi về thể thao.',
  GUEST: 'Xin chào! Mình giúp bạn tìm sân, đặt sân, đăng ký giải, và trả lời các câu hỏi về thể thao.',
};
const greet = (role) => [{ from: 'bot', text: GREETING[role] || GREETING.GUEST }];

/** In-app paths in a reply (/venues/12, /tournaments/3, /shop...) become links. */
const PATH = /(\/(?:venues|tournaments)\/\d+|\/(?:venues|tournaments|shop|rewards|ghep-keo|partner|my-bookings|profile)\b)/g;
const linked = (text, onGo, key) => String(text).split(PATH).map((part, i) => (i % 2
  ? <Link key={`${key}-${i}`} to={part} onClick={onGo} className="chatw-link">{/\d+$/.test(part) ? 'Xem chi tiết' : part}</Link>
  : <Fragment key={`${key}-${i}`}>{part}</Fragment>));
/** **bold** and links inside one line. */
const inline = (text, onGo, key) => String(text).split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2
  ? <strong key={`${key}-b${i}`}>{linked(part, onGo, `${key}-b${i}`)}</strong>
  : <Fragment key={`${key}-t${i}`}>{linked(part, onGo, `${key}-t${i}`)}</Fragment>));

/** The small part of Markdown Gemini uses in chat: paragraphs, "- " / "• " / "1. " lists and bold. */
function Rich({ text, onGo }) {
  const blocks = [];
  String(text).replace(/\r/g, '').split('\n').forEach((raw) => {
    const line = raw.replace(/^#{1,6}\s+/, '').trimEnd();
    const bullet = line.match(/^\s*(?:[-*•–])\s+(.*)$/);
    const number = line.match(/^\s*(\d+)[.)]\s+(.*)$/);
    const last = blocks[blocks.length - 1];
    if (bullet || number) {
      const kind = bullet ? 'ul' : 'ol';
      if (last?.kind === kind) last.items.push(bullet ? bullet[1] : number[2]);
      else blocks.push({ kind, items: [bullet ? bullet[1] : number[2]] });
    } else if (line.trim()) {
      if (last?.kind === 'p' && !last.closed) last.lines.push(line.trim());
      else blocks.push({ kind: 'p', lines: [line.trim()] });
    } else if (last) last.closed = true;
  });
  return blocks.map((b, i) => {
    if (b.kind === 'p') return <p key={i}>{b.lines.map((l, j) => <Fragment key={j}>{j > 0 && <br />}{inline(l, onGo, `${i}-${j}`)}</Fragment>)}</p>;
    const List = b.kind;
    return <List key={i}>{b.items.map((it, j) => <li key={j}>{inline(it, onGo, `${i}-${j}`)}</li>)}</List>;
  });
}

/** Floating chatbot connected to Google Gemini, on every page and for every role. */
export default function ChatWidget() {
  const { role: authRole } = useAuth();
  const role = authRole || 'GUEST';
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(null); // { available, geminiConfigured, model } from /ai/status
  const [lastProvider, setLastProvider] = useState(null);
  const [messages, setMessages] = useState(() => greet(role));
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);
  const inputRef = useRef(null);
  const historyFor = useRef(null); // token whose past conversation is already shown

  // Signed-in users pick up where they left off: their last questions are restored from the server.
  useEffect(() => {
    if (!open) return;
    const token = getToken();
    if (!token || historyFor.current === token) return;
    historyFor.current = token;
    http.get('/ai/history').then((res) => {
      const logs = (Array.isArray(res) ? res : res?.data || []).filter((l) => l?.prompt && l?.response).slice(0, 6).reverse();
      if (!logs.length) return;
      const past = logs.flatMap((l) => [{ from: 'user', text: l.prompt }, { from: 'bot', text: l.response }]);
      setMessages((m) => (m.length === 1 ? [m[0], ...past, { from: 'note', text: 'Phía trên là các câu hỏi gần đây của bạn' }] : m));
    }).catch(() => {});
  }, [open]);

  // Another account (or signing out) starts a fresh conversation with its own greeting.
  useEffect(() => {
    historyFor.current = null;
    setMessages(greet(role));
  }, [role]);

  useEffect(() => {
    if (!open || status) return;
    http.get('/ai/status', { auth: false })
      .then((s) => setStatus(s?.data ?? s))
      .catch(() => setStatus({ available: false }));
  }, [open, status]);

  useEffect(() => {
    if (!open) return undefined;
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, messages, sending]);

  const send = async (raw) => {
    const question = raw.trim();
    if (!question || sending) return;
    const history = messages.slice(1).filter((m) => !m.error && m.from !== 'note').slice(-10).map((m) => ({ role: m.from === 'user' ? 'user' : 'model', text: m.text }));
    setMessages((m) => [...m, { from: 'user', text: question }]);
    setInput('');
    setSending(true);
    try {
      const me = savedLocation(); // position already shared on this visit, for "sân gần tôi"
      const res = await http.post('/ai/chat', { message: question, history, page: location.pathname, ...(me ? { lat: me.lat, lng: me.lng } : {}) });
      const data = res?.data ?? res;
      const answer = String(data?.answer || '').trim();
      setLastProvider(data?.provider || null);
      setMessages((m) => [...m, { from: 'bot', text: answer || 'Mình chưa nhận được câu trả lời, bạn hỏi lại giúp mình nhé.', error: !answer }]);
    } catch (e) {
      const busy = e?.status === 429;
      setMessages((m) => [...m, { from: 'bot', text: busy ? 'Đang có quá nhiều câu hỏi, bạn thử lại sau ít phút nhé.' : 'Mình chưa kết nối được máy chủ, bạn thử lại sau nhé.', error: true }]);
    } finally {
      setSending(false);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  };

  const restart = () => { setMessages(greet(role)); setLastProvider(null); setInput(''); };

  const gemini = status?.geminiConfigured;
  const statusText = !status ? 'Đang kết nối…'
    : !status.available ? 'Chưa kết nối máy chủ'
      : gemini && lastProvider === 'LOCAL' ? 'Gemini chưa phản hồi · đang trả lời dự phòng'
        : gemini ? `Kết nối Google Gemini · ${status.model}`
          : 'Chế độ dự phòng · chưa có khóa Gemini';
  const close = () => setOpen(false);
  const fresh = messages.length === 1;

  return (
    <div className="chatw">
      {open && (
        <div className="chatw-box" role="dialog" aria-label={`Chat với ${NAME}`}>
          <div className="chatw-head">
            <span className="chatw-avatar"><Sparkles size={18} /></span>
            <div style={{ minWidth: 0 }}>
              <strong>{NAME}</strong>
              <small className={status && (!status.available || !gemini || lastProvider === 'LOCAL') ? 'is-off' : ''}>● {statusText}</small>
            </div>
            {!fresh && <button type="button" className="chatw-x" aria-label="Cuộc trò chuyện mới" title="Cuộc trò chuyện mới" onClick={restart}><RotateCcw size={16} /></button>}
            <button type="button" className="chatw-x" aria-label="Đóng chat" onClick={close}><X size={18} /></button>
          </div>
          <div className="chatw-list" aria-live="polite">
            {messages.map((m, i) => (m.from === 'note'
              ? <div key={i} className="chatw-note">{m.text}</div>
              : <div key={i} className={`chatw-msg ${m.from}${m.error ? ' error' : ''}`}>{m.from === 'bot' ? <Rich text={m.text} onGo={close} /> : m.text}</div>))}
            {sending && <div className="chatw-msg bot typing" aria-label="Đang trả lời"><i /><i /><i /></div>}
            {fresh && !sending && (
              <div className="chatw-quick">{(QUICK[role] || QUICK.GUEST).map((q) => <button key={q} type="button" className="chip" onClick={() => send(q)}>{q}</button>)}</div>
            )}
            <div ref={endRef} />
          </div>
          <form className="chatw-form" onSubmit={(e) => { e.preventDefault(); send(input); }}>
            <input ref={inputRef} className="control" placeholder="Hỏi về sân, lịch đặt, cách dùng web…" aria-label="Nhập câu hỏi" maxLength={1000} value={input} disabled={sending} onChange={(e) => setInput(e.target.value)} autoFocus />
            <button type="submit" className="btn btn-primary btn-icon" aria-label="Gửi" disabled={sending || !input.trim()}><Send size={16} /></button>
          </form>
        </div>
      )}
      <button type="button" className={`chatw-fab${open ? ' is-open' : ''}`} aria-label={open ? 'Đóng chat' : `Mở chat với ${NAME}`} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? <X size={24} /> : <Bot size={26} />}
      </button>
    </div>
  );
}
