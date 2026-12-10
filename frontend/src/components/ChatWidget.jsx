import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, Send, X } from 'lucide-react';
import { getToken, http } from '../services/http';
import { savedLocation } from './maps';

const GREETING = 'Xin chào! Mình là Bé 2 — trợ lý của SportEvent. Mình giúp bạn tìm sân, xem giá theo khung giờ, hủy lịch, check-in, điểm thưởng và giải đấu.';
const QUICK = ['Sân gần tôi', 'Giờ nào đặt sân rẻ nhất?', 'Chính sách hủy lịch', 'Đổi điểm lấy voucher thế nào?', 'Cách đăng ký giải đấu'];
const STATUS = {
  checking: 'Đang kết nối...', offline: 'Chưa kết nối máy chủ', local: 'Trợ lý nội bộ',
  'gemini-configured': 'Gemini sẵn sàng', gemini: 'Gemini đang trả lời', fallback: 'Trợ lý dự phòng',
};

const answerOf = (payload) => {
  if (!payload) return '';
  if (typeof payload === 'string') return payload.trim();
  const direct = payload?.data?.answer ?? payload?.answer ?? payload?.data?.reply ?? payload?.reply ?? payload?.data?.response ?? payload?.response;
  if (typeof direct === 'string' && direct.trim()) return direct.trim();
  const text = payload?.data?.candidates?.[0]?.content?.parts?.[0]?.text ?? payload?.candidates?.[0]?.content?.parts?.[0]?.text;
  return typeof text === 'string' ? text.trim() : '';
};

/** Turns in-app paths in a reply (/venues/12, /tournaments/3, /shop...) into links. */
const PATH = /(\/(?:venues|tournaments)\/\d+|\/(?:venues|tournaments|shop|rewards)\b)/g;
function withLinks(text, onGo) {
  return String(text).split(PATH).map((part, i) => (i % 2
    ? <Link key={i} to={part} onClick={onGo} className="chatw-link">{part.match(/\d+$/) ? 'Xem chi tiết' : part}</Link>
    : part));
}

/** Floating AI assistant ("Bé 2"), available to guests and members on every public page. */
export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('checking');
  const [messages, setMessages] = useState([{ from: 'bot', text: GREETING }]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);
  const inputRef = useRef(null);
  const historyFor = useRef(null); // token whose past conversation is already shown

  // Signed-in members pick up where they left off: the last questions they asked Bé 2 are restored from the server.
  useEffect(() => {
    if (!open) return;
    const token = getToken();
    if (!token || historyFor.current === token) return;
    historyFor.current = token;
    http.get('/ai/history').then((res) => {
      const logs = (Array.isArray(res) ? res : res?.data || []).filter((l) => l?.prompt && l?.response).slice(0, 8).reverse();
      if (!logs.length) return;
      const past = logs.flatMap((l) => [{ from: 'user', text: l.prompt }, { from: 'bot', text: l.response }]);
      setMessages((m) => (m.length === 1 ? [m[0], ...past, { from: 'note', text: 'Phía trên là các câu hỏi gần đây của bạn' }] : m));
    }).catch(() => {});
  }, [open]);

  // A different account (or signing out) must not see the previous person's conversation.
  useEffect(() => {
    const reset = () => {
      if (historyFor.current && historyFor.current !== getToken()) {
        historyFor.current = null;
        setMessages([{ from: 'bot', text: GREETING }]);
      }
    };
    window.addEventListener('auth:changed', reset);
    return () => window.removeEventListener('auth:changed', reset);
  }, []);

  useEffect(() => {
    if (!open || status !== 'checking') return;
    http.get('/ai/status', { auth: false })
      .then((s) => { const d = s?.data ?? s; setStatus(d?.available ? (d.geminiConfigured ? 'gemini-configured' : 'local') : 'offline'); })
      .catch(() => setStatus('offline'));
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
      const me = savedLocation(); // position the customer already shared on this visit, for "sân gần tôi"
      const res = await http.post('/ai/chat', { message: question, history, ...(me ? { lat: me.lat, lng: me.lng } : {}) });
      const answer = answerOf(res);
      const provider = res?.data?.provider ?? res?.provider;
      setStatus(provider === 'GEMINI' ? 'gemini' : status === 'gemini-configured' || status === 'fallback' ? 'fallback' : 'local');
      setMessages((m) => [...m, { from: 'bot', text: answer || 'Mình chưa nhận được câu trả lời, bạn hỏi lại giúp mình nhé.', error: !answer }]);
    } catch (e) {
      const busy = e?.status === 429;
      setMessages((m) => [...m, { from: 'bot', text: busy ? 'Bé 2 đang nhận quá nhiều câu hỏi, bạn thử lại sau ít phút nhé.' : 'Mình chưa kết nối được máy chủ, bạn thử lại sau nhé.', error: true }]);
    } finally {
      setSending(false);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  };

  return (
    <div className="chatw">
      {open && (
        <div className="chatw-box" role="dialog" aria-label="Chat với trợ lý Bé 2">
          <div className="chatw-head">
            <span className="chatw-avatar"><Bot size={18} /></span>
            <div style={{ minWidth: 0 }}>
              <strong>Bé 2 · Trợ lý AI</strong>
              <small className={status === 'offline' ? 'is-off' : ''}>● {STATUS[status]}</small>
            </div>
            <button type="button" className="chatw-x" aria-label="Đóng chat" onClick={() => setOpen(false)}><X size={18} /></button>
          </div>
          <div className="chatw-list" aria-live="polite">
            {messages.map((m, i) => (m.from === 'note'
              ? <div key={i} className="chatw-note">{m.text}</div>
              : <div key={i} className={`chatw-msg ${m.from}${m.error ? ' error' : ''}`}>{m.from === 'bot' ? withLinks(m.text, () => setOpen(false)) : m.text}</div>))}
            {sending && <div className="chatw-msg bot typing" aria-label="Bé 2 đang trả lời"><i /><i /><i /></div>}
            {messages.length === 1 && !sending && (
              <div className="chatw-quick">{QUICK.map((q) => <button key={q} type="button" className="chip" onClick={() => send(q)}>{q}</button>)}</div>
            )}
            <div ref={endRef} />
          </div>
          <form className="chatw-form" onSubmit={(e) => { e.preventDefault(); send(input); }}>
            <input ref={inputRef} className="control" placeholder="Nhập câu hỏi cho Bé 2..." aria-label="Nhập câu hỏi" value={input} disabled={sending} onChange={(e) => setInput(e.target.value)} autoFocus />
            <button type="submit" className="btn btn-primary btn-icon" aria-label="Gửi" disabled={sending || !input.trim()}><Send size={16} /></button>
          </form>
        </div>
      )}
      <button type="button" className={`chatw-fab${open ? ' is-open' : ''}`} aria-label={open ? 'Đóng chat' : 'Mở chat với Bé 2'} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? <X size={24} /> : <Bot size={26} />}
      </button>
    </div>
  );
}
