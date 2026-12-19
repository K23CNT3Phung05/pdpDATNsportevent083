import { useEffect, useState } from 'react';
import { ImageDown } from 'lucide-react';
import { Button, Modal, Skeleton, useToast } from './ui';
import { saveQrImage } from './qrImage';

/** Same prefix the server strips in CheckInService.QR_PREFIX. */
export const CHECKIN_QR_PREFIX = 'SE083:CHECKIN:';

/** Shows the QR code a customer presents at the counter; the owner scans it in "Check-in khách". */
export default function BookingQrDialog({ booking, onClose }) {
  const [src, setSrc] = useState('');
  const [error, setError] = useState('');
  const toast = useToast();
  const save = async () => {
    const how = await saveQrImage(src, `QR-checkin-${booking.bookingCode}`);
    if (how === 'downloaded') toast.success('Đã tải ảnh mã QR', 'Ảnh nằm trong thư mục Tải về; trên điện thoại có thể lưu vào Ảnh để mở nhanh khi đến sân.');
  };

  useEffect(() => {
    if (!booking) return undefined;
    let alive = true;
    setSrc(''); setError('');
    import('qrcode')
      .then(({ default: QRCode }) => QRCode.toDataURL(CHECKIN_QR_PREFIX + booking.bookingCode, { width: 520, margin: 1, errorCorrectionLevel: 'M' }))
      .then((url) => { if (alive) setSrc(url); })
      .catch(() => { if (alive) setError('Không tạo được mã QR. Hãy đọc mã lịch cho nhân viên quầy.'); });
    return () => { alive = false; };
  }, [booking]);

  return (
    <Modal open={!!booking} onClose={onClose} title="Mã check-in tại sân">
      {booking && (
        <div className="booking-qr">
          {src ? <img src={src} alt={`Mã QR check-in lịch ${booking.bookingCode}`} /> : !error && <Skeleton width={260} height={260} radius={12} />}
          {error && <p style={{ color: 'var(--danger)', fontSize: 14 }}>{error}</p>}
          {src && <Button size="sm" variant="soft" icon={ImageDown} onClick={save}>Lưu ảnh QR vào máy</Button>}
          <code>{booking.bookingCode}</code>
          <p style={{ fontWeight: 700 }}>{booking.venueName}</p>
          <p className="muted" style={{ fontSize: 14 }}>{new Date(`${booking.bookingDate}T00:00:00`).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit' })} · {booking.timeSlot}</p>
          <p className="muted" style={{ fontSize: 13, maxWidth: 340 }}>
            Đưa mã này cho nhân viên quầy quét khi đến sân (mở từ 60 phút trước giờ chơi). Tăng độ sáng màn hình nếu quét chưa được.
          </p>
        </div>
      )}
    </Modal>
  );
}
