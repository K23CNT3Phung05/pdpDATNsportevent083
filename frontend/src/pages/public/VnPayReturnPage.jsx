import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CheckCircle2, CircleAlert } from 'lucide-react';
import { formatVnd } from '../../components/ui';
import { http } from '../../services/http';

/** Where VNPay sends the customer back: the server checks the signature and records the payment. */
export default function VnPayReturnPage() {
  const { search } = useLocation();
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!search) { setResult({ paid: false, message: 'Không có thông tin giao dịch.' }); return; }
    http.get(`/payments/vnpay/return${search}`, { auth: false })
      .then((r) => setResult(r || { paid: false, message: 'Không đọc được kết quả.' }))
      .catch((e) => setResult({ paid: false, message: e.message }));
  }, [search]);

  const ok = result?.paid;
  return (
    <section className="container page" style={{ maxWidth: 560 }}>
      <div className="card card-pad stack" style={{ '--stack-gap': '14px', textAlign: 'center', justifyItems: 'center' }}>
        {result === null ? <span className="spinner" aria-label="Đang kiểm tra giao dịch" /> : (
          <>
            {ok ? <CheckCircle2 size={40} color="var(--ok, #1f7a4d)" /> : <CircleAlert size={40} color="var(--danger)" />}
            <h1 className="h2">{ok ? 'Thanh toán thành công' : 'Thanh toán chưa hoàn tất'}</h1>
            <p className="muted">{result.message}</p>
            {result.bookingCode && (
              <p style={{ fontVariantNumeric: 'tabular-nums' }}>Lịch <b>{result.bookingCode}</b>{result.amount ? ` · ${formatVnd(result.amount)}` : ''}</p>
            )}
            <Link to="/my-bookings" className="btn btn-primary">Về lịch của tôi</Link>
          </>
        )}
      </div>
    </section>
  );
}
