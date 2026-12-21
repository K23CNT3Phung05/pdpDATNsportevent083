import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock3, Copy, ImageDown, Landmark, ShieldCheck } from 'lucide-react';
import { Alert, Button, Modal, Skeleton, formatVnd, useToast } from './ui';
import { http } from '../services/http';
import { saveQrImage } from './qrImage';

/**
 * Pay a booking (or a weekly series) by bank transfer with VietQR.
 * The amount, the account and the transfer content all come from the server; the page only draws the QR code.
 * After "Tôi đã chuyển khoản" the dialog keeps checking until the owner confirms the money arrived.
 */
export default function TransferDialog({ bookingId, orderId, open, onClose, onChanged }) {
  const forOrder = Boolean(orderId);
  const seller = forOrder ? 'shop' : 'chủ sân';
  const toast = useToast();
  const [info, setInfo] = useState(null);
  const [qr, setQr] = useState('');
  const [error, setError] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [now, setNow] = useState(Date.now());
  const lastStage = useRef('');

  const load = (quiet) => http.get(forOrder ? `/shop/orders/${orderId}/transfer` : `/bookings/${bookingId}/transfer`)
    .then((data) => {
      setInfo(data);
      setError('');
      if (lastStage.current && lastStage.current !== data.stage && ['DEPOSIT_PAID', 'PAID'].includes(data.stage)) onChanged?.();
      lastStage.current = data.stage;
    })
    .catch((e) => { if (!quiet) setError(e.message); });

  useEffect(() => {
    if (!open || (!bookingId && !orderId)) return undefined;
    setInfo(null); setQr(''); setError(''); lastStage.current = '';
    load(false);
    const poll = setInterval(() => load(true), 10000);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => { clearInterval(poll); clearInterval(tick); };
  }, [open, bookingId, orderId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!info?.qrPayload) { setQr(''); return; }
    let alive = true;
    import('qrcode')
      .then(({ default: QRCode }) => QRCode.toDataURL(info.qrPayload, { width: 520, margin: 1, errorCorrectionLevel: 'M' }))
      .then((url) => alive && setQr(url))
      .catch(() => alive && setQr(''));
    return () => { alive = false; };
  }, [info?.qrPayload]);

  const copy = (text, what) => {
    navigator.clipboard?.writeText(String(text)).then(() => toast.success(`Đã sao chép ${what}`)).catch(() => {});
  };

  const claim = async () => {
    setClaiming(true);
    try {
      await http.post(forOrder ? `/shop/orders/${orderId}/transfer-claim` : `/bookings/${bookingId}/transfer-claim`);
      toast.success(forOrder ? 'Đã báo shop' : 'Đã báo chủ sân', forOrder ? 'Shop kiểm tra tài khoản rồi xác nhận đơn.' : 'Lịch được giữ trong lúc chủ sân kiểm tra tài khoản.');
      await load(false);
      onChanged?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setClaiming(false);
    }
  };

  const holdLeft = info?.holdUntil && !info.transferClaimedAt ? Math.max(0, new Date(info.holdUntil).getTime() - now) : null;
  const mm = holdLeft == null ? '' : `${String(Math.floor(holdLeft / 60000)).padStart(2, '0')}:${String(Math.floor((holdLeft % 60000) / 1000)).padStart(2, '0')}`;
  const paid = info && ['DEPOSIT_PAID', 'PAID'].includes(info.stage);
  const waiting = info?.stage === 'TRANSFER_CLAIMED';
  const expired = holdLeft === 0 && info?.stage === 'AWAITING_TRANSFER';

  return (
    <Modal open={open} onClose={onClose} title="Thanh toán chuyển khoản (VietQR)"
      footer={paid
        ? <Button onClick={onClose}>Xong</Button>
        : <>
            <Button variant="ghost" onClick={onClose}>Để sau</Button>
            {info?.stage === 'AWAITING_TRANSFER' && !expired && <Button loading={claiming} onClick={claim}>Tôi đã chuyển khoản</Button>}
          </>}>
      {error && <Alert tone="danger">{error}</Alert>}
      {!info && !error && <div className="stack"><Skeleton height={260} radius={16} /><Skeleton height={80} radius={12} /></div>}
      {info && (
        <div className="transfer-box">
          {paid ? (
            <div className="row" style={{ '--row-gap': '12px' }}>
              <span className="empty-icon" style={{ width: 52, height: 52, margin: 0 }}><CheckCircle2 size={28} /></span>
              <div>
                <strong style={{ fontSize: 16 }}>{forOrder ? 'Shop đã nhận tiền' : 'Chủ sân đã nhận tiền'}</strong>
                <p className="muted" style={{ fontSize: 13.5 }}>{forOrder ? `Mã xác nhận đơn: ${info.bookingCode}. Đơn đã thanh toán xong, đưa mã này khi nhận hàng.` : `Lịch ${info.bookingCode} đã được xác nhận. Hẹn gặp bạn ở ${info.venueName}!`}</p>
              </div>
            </div>
          ) : (
            <>
              {forOrder && !waiting && <Alert tone="info">Đơn {info.bookingCode} đã được ghi nhận. Quét mã, giữ nguyên số tiền và nội dung rồi bấm “Tôi đã chuyển khoản”. Khi tiền vào, đơn tự chuyển sang đã thanh toán — trang tự cập nhật.</Alert>}
              {holdLeft != null && !expired && (
                <div className="hold-timer"><Clock3 size={16} /> Giữ chỗ còn <strong>{mm}</strong> — chuyển khoản và bấm “Tôi đã chuyển khoản” trước khi hết giờ.</div>
              )}
              {expired && <Alert tone="warn">Đã hết thời gian giữ chỗ. Lịch sẽ tự hủy; nếu bạn vừa chuyển, hãy liên hệ chủ sân.</Alert>}
              {waiting && <Alert tone="info">Bạn đã báo chuyển khoản. Đang chờ {forOrder ? 'shop ' : ''}{info.venueName} kiểm tra tài khoản và xác nhận — trang tự cập nhật.</Alert>}
              <div className="transfer-grid">
                <div className="transfer-qr">
                  {qr ? <img src={qr} alt="Mã VietQR chuyển khoản" /> : <Skeleton width={220} height={220} radius={12} />}
                  {qr && <Button size="sm" variant="soft" icon={ImageDown} onClick={() => saveQrImage(qr, `VietQR-${info.content || 'coc'}`)}>Lưu ảnh QR</Button>}
                  <small className="muted">App ngân hàng → Quét QR → chọn ảnh đã lưu</small>
                </div>
                <dl className="transfer-lines">
                  <div><dt>Số tiền</dt><dd><strong className="text-brand" style={{ fontSize: 20 }}>{formatVnd(info.amount)}</strong>
                    <button type="button" className="icon-btn" aria-label="Sao chép số tiền" onClick={() => copy(info.amount, 'số tiền')}><Copy size={14} /></button></dd></div>
                  <div><dt>Ngân hàng</dt><dd><Landmark size={14} /> {info.bankName}</dd></div>
                  <div><dt>Số tài khoản</dt><dd><code>{info.accountNo}</code>
                    <button type="button" className="icon-btn" aria-label="Sao chép số tài khoản" onClick={() => copy(info.accountNo, 'số tài khoản')}><Copy size={14} /></button></dd></div>
                  <div><dt>Chủ tài khoản</dt><dd>{info.accountName}</dd></div>
                  <div><dt>Nội dung</dt><dd><code>{info.content}</code>
                    <button type="button" className="icon-btn" aria-label="Sao chép nội dung" onClick={() => copy(info.content, 'nội dung')}><Copy size={14} /></button></dd></div>
                  {info.bookingCount > 1 && <div><dt>Gồm</dt><dd>{info.bookingCount} buổi của lịch cố định {info.seriesCode}</dd></div>}
                </dl>
              </div>
              <p className="muted" style={{ fontSize: 12.5, display: 'flex', gap: 6 }}>
                <ShieldCheck size={15} style={{ flexShrink: 0 }} /> Giữ nguyên số tiền và nội dung để {seller} đối soát. Tiền vào thẳng tài khoản của {forOrder ? `shop ${info.venueName}` : seller}; SportEvent không giữ tiền và không bao giờ hỏi mật khẩu/OTP ngân hàng.
              </p>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
