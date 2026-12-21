import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Camera, CameraOff, Clock3, ImageUp, Phone, ScanLine, Search, Undo2, UserCheck, UserX, Wallet } from 'lucide-react';
import { Alert, Button, EmptyState, formatVnd, useToast } from '../../components/ui';
import { http, unwrap } from '../../services/http';
import { readQrFromFile } from '../../components/qrImage';
import { BookingDetail, CHECKIN_EARLY_MINUTES, checkInTime, slotRange, today } from './ownerShared';

const hhmm = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const nowMinutes = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
/** What is still to collect at the counter: the bill minus any deposit already received. */
const due = (b) => Number(b.remainingAmount ?? b.totalPrice ?? 0);
const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();

/** Where a booking of today stands at the counter right now. */
function arrivalState(b, mins) {
  const [start, end] = slotRange(b);
  if (b.checkedInAt) return { key: 'in', label: `Đã đến ${checkInTime(b)}`, tone: 'badge-ok' };
  if (b.status === 'COMPLETED') return { key: 'done', label: 'Hoàn tất', tone: 'badge-ok' };
  if (end <= mins) return { key: 'absent', label: 'Vắng mặt', tone: 'badge-danger' };
  if (start - CHECKIN_EARLY_MINUTES > mins) return { key: 'later', label: `Check-in từ ${hhmm(start - CHECKIN_EARLY_MINUTES)}`, tone: '' };
  return { key: 'open', label: start <= mins ? 'Đang trong giờ chơi' : `Sắp tới giờ (${hhmm(start)})`, tone: 'badge-warn' };
}

const FILTERS = [['todo', 'Cần check-in'], ['in', 'Đã đến'], ['absent', 'Vắng mặt'], ['all', 'Tất cả']];
const inFilter = (key, f) => f === 'all' || (f === 'todo' ? key === 'open' || key === 'later' : f === 'in' ? key === 'in' || key === 'done' : key === f);

/** Camera QR reader: draws video frames to a canvas and decodes them with jsQR (works in every modern browser). */
function useQrScanner(onCode) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  const [active, setActive] = useState(false);
  const [error, setError] = useState('');

  const stop = useCallback(() => {
    clearInterval(timerRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setActive(false);
  }, []);

  const start = useCallback(async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Trình duyệt không hỗ trợ camera (cần mở trang qua HTTPS hoặc localhost). Hãy nhập mã hoặc bấm “Khách đã đến” trong danh sách.');
      return;
    }
    try {
      const [{ default: jsQR }, stream] = await Promise.all([
        import('jsqr'),
        navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }),
      ]);
      streamRef.current = stream;
      const video = videoRef.current;
      video.srcObject = stream;
      await video.play();
      setActive(true);
      timerRef.current = setInterval(() => {
        const canvas = canvasRef.current;
        if (!video.videoWidth || !canvas) return;
        const w = 480;
        const h = Math.round((video.videoHeight / video.videoWidth) * w);
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(video, 0, 0, w, h);
        const found = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
        if (found?.data) { stop(); onCode(found.data); }
      }, 250);
    } catch (e) {
      stop();
      setError(e?.name === 'NotAllowedError' ? 'Bạn chưa cho phép trang dùng camera. Bấm biểu tượng camera trên thanh địa chỉ để cho phép, hoặc check-in thủ công trong danh sách.'
        : e?.name === 'NotFoundError' ? 'Không tìm thấy camera trên thiết bị này. Hãy check-in thủ công trong danh sách.'
          : 'Không mở được camera. Hãy check-in thủ công trong danh sách.');
    }
  }, [onCode, stop]);

  useEffect(() => stop, [stop]);
  return { videoRef, canvasRef, active, error, start, stop };
}

/**
 * Counter check-in. The quickest path is manual: find the customer in today's list (name, phone or code) and press
 * “Khách đã đến”. Scanning the booking QR or typing its code does the same. A check-in made by mistake can be undone the same day.
 */
export default function OwnerCheckInPage() {
  const { bookings = [], load } = useOutletContext();
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('todo');
  const [code, setCode] = useState('');
  const [result, setResult] = useState(null);
  const [lookupError, setLookupError] = useState('');
  const [collect, setCollect] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [mins, setMins] = useState(nowMinutes());
  useEffect(() => { const t = setInterval(() => setMins(nowMinutes()), 30000); return () => clearInterval(t); }, []);

  /** Mark one booking as arrived; collectPayment records the counter payment at the same time. */
  // CN: Chu san check-in khach (quet QR / tim ma lich)
  const checkIn = useCallback(async (b, collectPayment) => {
    setBusyId(b.id); setLookupError('');
    try {
      const saved = unwrap(await http.post('/owner/check-in', { code: b.bookingCode, collectPayment: !!collectPayment && b.paymentStatus !== 'SUCCESS' }));
      toast.success(`Đã check-in ${saved.customerName || 'khách'}`, `${saved.venueName}${saved.courtName ? ` · ${saved.courtName}` : ''} · ${saved.timeSlot}${collectPayment && b.paymentStatus !== 'SUCCESS' ? ` · đã thu ${formatVnd(due(b))}` : ''}`);
      setResult(null); setCode('');
      await load();
    } catch (e) { toast.error('Không check-in được', e.message); } finally { setBusyId(null); }
  }, [load, toast]);

  const undo = async (b) => {
    if (!window.confirm(`Hủy check-in của ${b.customerName || 'khách'} (${b.timeSlot})? Dùng khi bấm nhầm; tiền đã thu vẫn được giữ nguyên.`)) return;
    setBusyId(b.id);
    try { await http.delete(`/owner/check-in/${b.id}`); toast.info('Đã hủy check-in'); await load(); }
    catch (e) { toast.error('Không hủy được', e.message); } finally { setBusyId(null); }
  };

  const lookup = useCallback(async (raw) => {
    const value = String(raw || '').trim();
    if (!value) return;
    setLookupError(''); setResult(null); setBusyId('lookup');
    try {
      const r = unwrap(await http.get(`/owner/check-in?code=${encodeURIComponent(value)}`));
      setResult(r);
      setCode(r?.booking?.bookingCode || value);
      setCollect(r?.booking?.paymentStatus !== 'SUCCESS');
    } catch (e) { setLookupError(e.message); } finally { setBusyId(null); }
  }, []);
  const scanner = useQrScanner(lookup);
  // QR from a photo: a screenshot the customer sent over Zalo/Messenger, or a picture taken earlier.
  const fileRef = useRef(null);
  const scanFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    scanner.stop();
    setResult(null); setLookupError(''); setBusyId('lookup');
    try {
      const text = await readQrFromFile(file);
      if (!text) { setLookupError('Không đọc được mã QR trong ảnh. Chọn ảnh rõ hơn, chụp thẳng và đủ sáng, hoặc nhập mã lịch.'); setBusyId(null); return; }
      await lookup(text);
    } catch { setLookupError('Không mở được ảnh này. Hãy chọn ảnh PNG hoặc JPG.'); setBusyId(null); }
  };

  const todays = useMemo(() => bookings
    .filter((b) => b.bookingDate === today() && b.status !== 'CANCELLED')
    .map((b) => ({ b, st: arrivalState(b, mins) }))
    .sort((x, y) => slotRange(x.b)[0] - slotRange(y.b)[0]), [bookings, mins]);
  const count = (...keys) => todays.filter((t) => keys.includes(t.st.key)).length;
  const q = fold(query.trim());
  const shown = todays.filter(({ b, st }) => (q
    ? [b.customerName, b.customerPhone, b.bookingCode, b.venueName].some((v) => fold(v).includes(q))
    : inFilter(st.key, filter)));

  const r = result?.booking;
  return (
    <div className="stack" style={{ '--stack-gap': '18px' }}>
      <div>
        <span className="eyebrow-tag">Check-in tại quầy</span>
        <h1 className="h2" style={{ marginTop: 6 }}>Check-in khách đến sân</h1>
        <p className="muted" style={{ fontSize: 14 }}>
          Khách đến quầy: tìm tên, số điện thoại hoặc mã lịch rồi bấm <strong>Khách đã đến</strong>. Có thể quét mã QR khách đưa nếu muốn. Check-in mở từ {CHECKIN_EARLY_MINUTES} phút trước giờ chơi đến hết giờ.
        </p>
      </div>

      <div className="stat-grid">
        <div className="stat-tile"><small>Khách hôm nay</small><strong>{todays.length}</strong></div>
        <div className="stat-tile tone-ok"><small>Đã đến</small><strong>{count('in', 'done')}</strong></div>
        <div className={`stat-tile${count('open') ? ' tone-warn' : ''}`}><small>Đang chờ ở quầy</small><strong>{count('open')}</strong></div>
        <div className={`stat-tile${count('absent') ? ' tone-danger' : ''}`}><small>Vắng mặt</small><strong>{count('absent')}</strong></div>
      </div>

      <div className="checkin-grid">
        <section className="card card-pad stack" style={{ '--stack-gap': '10px' }}>
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', '--row-gap': '8px' }}>
            <h2 className="h3 row" style={{ '--row-gap': '8px' }}><Clock3 size={18} /> Khách đặt hôm nay</h2>
            <div className="segmented">
              {FILTERS.map(([v, l]) => <button key={v} type="button" aria-pressed={!q && filter === v} onClick={() => { setFilter(v); setQuery(''); }}>{l}</button>)}
            </div>
          </div>
          <div className="control-wrap">
            <Search size={17} />
            <input className="control" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm tên khách, số điện thoại hoặc mã lịch" aria-label="Tìm khách hôm nay" />
          </div>

          {todays.length === 0 ? (
            <EmptyState icon={UserX} title="Hôm nay chưa có lịch đặt">Lịch đặt trong ngày sẽ hiện ở đây theo thứ tự giờ chơi.</EmptyState>
          ) : shown.length === 0 ? (
            <EmptyState icon={Search} title={q ? 'Không thấy khách phù hợp' : 'Không có khách trong mục này'}>{q ? 'Thử tìm theo số điện thoại hoặc mã lịch.' : 'Chọn mục “Tất cả” để xem cả ngày.'}</EmptyState>
          ) : shown.map(({ b, st }) => {
            const unpaid = b.paymentStatus !== 'SUCCESS';
            const busy = busyId === b.id;
            return (
              <div key={b.id} className="checkin-row">
                <div style={{ minWidth: 0 }}>
                  <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: 15 }}>{b.timeSlot}</strong>
                    <span className={`badge ${st.tone}`}>{st.label}</span>
                    {b.courtName && <span className="badge badge-info">{b.courtName}</span>}
                    {unpaid && st.key !== 'absent' && <span className="badge"><Wallet size={12} /> {Number(b.paidAmount) > 0 ? `đã cọc · còn ${formatVnd(due(b))}` : `chưa thu ${formatVnd(due(b))}`}</span>}
                  </div>
                  <div style={{ marginTop: 3, fontSize: 14 }}><strong>{b.customerName || 'Khách'}</strong>
                    {b.customerPhone && <a href={`tel:${b.customerPhone}`} className="muted" style={{ marginLeft: 8, fontSize: 13, whiteSpace: 'nowrap' }}><Phone size={12} style={{ verticalAlign: -1 }} /> {b.customerPhone}</a>}
                  </div>
                  <small className="muted">{b.venueName} · {b.bookingCode}</small>
                  {b.note && <small className="row-note" title={b.note}>📝 {b.note}</small>}
                </div>
                <div className="checkin-actions">
                  {st.key === 'open' && <>
                    {unpaid && <Button size="sm" icon={Wallet} loading={busy} onClick={() => checkIn(b, true)}>Đã đến · thu tiền</Button>}
                    <Button size="sm" variant={unpaid ? 'soft' : 'primary'} icon={UserCheck} loading={busy && !unpaid} disabled={busy} onClick={() => checkIn(b, false)}>{unpaid ? 'Đã đến, thu sau' : 'Khách đã đến'}</Button>
                  </>}
                  {st.key === 'in' && <Button size="sm" variant="ghost" icon={Undo2} disabled={busy} onClick={() => undo(b)}>Hủy check-in</Button>}
                </div>
              </div>
            );
          })}
        </section>

        <section className="card card-pad stack" style={{ '--stack-gap': '12px' }}>
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', '--row-gap': '8px' }}>
            <h2 className="h3 row" style={{ '--row-gap': '8px' }}><ScanLine size={18} /> Quét QR hoặc nhập mã</h2>
            <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
              {scanner.active
                ? <Button size="sm" variant="ghost" icon={CameraOff} onClick={scanner.stop}>Tắt camera</Button>
                : <Button size="sm" variant="soft" icon={Camera} onClick={scanner.start}>Mở camera</Button>}
              <Button size="sm" variant="ghost" icon={ImageUp} onClick={() => fileRef.current?.click()}>Chọn ảnh QR</Button>
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={scanFile} aria-label="Chọn ảnh có mã QR" />
            </div>
          </div>
          {/* The same <video> element stays mounted whether the camera is on or off, so the stream is never lost on re-render. */}
          <div className={`qr-viewport${scanner.active ? ' is-active' : ''}`} hidden={!scanner.active}>
            <video ref={scanner.videoRef} muted playsInline aria-label="Khung quét mã QR" />
            <span className="qr-frame" aria-hidden="true" />
            <canvas ref={scanner.canvasRef} hidden />
          </div>
          {!scanner.active && <p className="muted" style={{ fontSize: 13.5 }}>Không bắt buộc. Khách mở mã QR ở mục “Lịch đặt” trên điện thoại; bấm “Mở camera” và đưa mã vào khung, hoặc “Chọn ảnh QR” nếu khách gửi ảnh mã.</p>}
          {scanner.error && <Alert tone="warn">{scanner.error}</Alert>}
          <form className="row" style={{ '--row-gap': '8px' }} onSubmit={(e) => { e.preventDefault(); lookup(code); }}>
            <input className="control" style={{ flex: 1 }} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Mã lịch, ví dụ SE-OWN0002" aria-label="Mã lịch đặt" maxLength={60} />
            <Button type="submit" icon={Search} loading={busyId === 'lookup'} disabled={!code.trim()}>Tra cứu</Button>
          </form>
          {lookupError && <Alert tone="danger">{lookupError}</Alert>}

          {r && (
            <div className="checkin-result stack" style={{ '--stack-gap': '12px' }}>
              <BookingDetail b={r} />
              {result.problem ? <Alert tone="danger">{result.problem}</Alert> : result.warning && <Alert tone="warn">{result.warning}</Alert>}
              {result.canCheckIn && (
                <>
                  {r.paymentStatus !== 'SUCCESS' && (
                    <label className="row" style={{ '--row-gap': '8px', fontSize: 14 }}>
                      <input type="checkbox" checked={collect} onChange={(e) => setCollect(e.target.checked)} />
                      Thu {Number(r.paidAmount) > 0 ? 'nốt' : 'tiền luôn'} {formatVnd(due(r))} tại quầy
                    </label>
                  )}
                  <div className="row" style={{ '--row-gap': '8px', justifyContent: 'flex-end' }}>
                    <Button variant="ghost" onClick={() => { setResult(null); setCode(''); }}>Bỏ qua</Button>
                    <Button icon={UserCheck} loading={busyId === r.id} onClick={() => checkIn(r, collect)}>Xác nhận khách đã đến</Button>
                  </div>
                </>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
