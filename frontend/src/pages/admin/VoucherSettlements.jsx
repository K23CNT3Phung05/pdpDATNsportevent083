import { useEffect, useState } from 'react';
import { CheckCircle2, ImageDown, Ticket } from 'lucide-react';
import { Alert, Button, EmptyState, Modal, Skeleton, formatVnd, useToast } from '../../components/ui';
import { http, unwrap } from '../../services/http';
import { saveQrImage } from '../../components/qrImage';
import { thisMonth } from '../../utils/date';

const fmtDate = (d) => (d ? new Date(`${String(d).slice(0, 10)}T00:00:00`).toLocaleDateString('vi-VN') : '—');
const prevMonth = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };

/** QR image for one owner's transfer, drawn from the VietQR payload the server built. */
function TransferQr({ payload, name }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let alive = true;
    import('qrcode')
      .then(({ default: QRCode }) => QRCode.toDataURL(payload, { width: 360, margin: 1, errorCorrectionLevel: 'M' }))
      .then((url) => alive && setSrc(url))
      .catch(() => alive && setSrc(''));
    return () => { alive = false; };
  }, [payload]);
  if (!src) return <Skeleton width={180} height={180} radius={12} />;
  return (
    <div className="stack" style={{ '--stack-gap': '8px', alignItems: 'center' }}>
      <img src={src} alt="Mã VietQR chuyển tiền voucher" width={180} height={180} />
      <Button size="sm" variant="soft" icon={ImageDown} onClick={() => saveQrImage(src, name)}>Lưu ảnh QR</Button>
    </div>
  );
}

/**
 * Admin: monthly settlement of SportEvent vouchers. The platform funds every voucher discount,
 * so after a month closes it transfers each venue owner the discounts of their completed bookings.
 */
export default function VoucherSettlements() {
  const toast = useToast();
  const [month, setMonth] = useState(prevMonth());
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = async (m = month) => {
    setError('');
    try { setData(unwrap(await http.get(`/admin/voucher-settlements?month=${encodeURIComponent(m)}`))); }
    catch (e) { setData({ owners: [], amount: 0, settledAmount: 0, dueAmount: 0 }); setError(e.message); }
  };
  useEffect(() => { setData(null); load(month); }, [month]); // eslint-disable-line react-hooks/exhaustive-deps

  const settle = async (row) => {
    setBusy(true);
    try {
      setData(unwrap(await http.post('/admin/voucher-settlements/settle', { ownerId: row.ownerId, month })));
      toast.success('Đã ghi nhận thanh toán', `${row.ownerName} · ${formatVnd(row.dueAmount)}`);
      setOpen(null);
    } catch (e) { toast.error('Không ghi nhận được', e.message); } finally { setBusy(false); }
  };

  const current = open && data?.owners?.find((o) => o.ownerId === open);
  const [yy, mm] = month.split('-');

  return (
    <div className="stack" style={{ '--stack-gap': '14px' }}>
      <div className="row" style={{ '--row-gap': '10px', flexWrap: 'wrap' }}>
        <input type="month" className="control" style={{ width: 220 }} value={month} max={thisMonth()} onChange={(e) => e.target.value && setMonth(e.target.value)} aria-label="Tháng đối soát" />
        <span className="muted" style={{ fontSize: 13.5 }}>Lịch hoàn tất có dùng voucher SportEvent trong tháng {Number(mm)}/{yy}</span>
      </div>
      {error && <Alert tone="danger">{error}</Alert>}
      {!data ? <Skeleton height={220} radius={18} /> : (
        <>
          <div className="stat-grid">
            <div className="stat-tile"><small>Tổng tiền voucher</small><strong>{formatVnd(data.amount)}</strong></div>
            <div className="stat-tile tone-ok"><small>Đã chuyển cho chủ sân</small><strong>{formatVnd(data.settledAmount)}</strong></div>
            <div className={`stat-tile${data.dueAmount ? ' tone-warn' : ''}`}><small>Còn phải chuyển</small><strong>{formatVnd(data.dueAmount)}</strong></div>
          </div>
          <section className="card" style={{ overflow: 'hidden' }}>
            {data.owners.length === 0 ? <div className="card-pad"><EmptyState icon={Ticket} title="Không có khoản voucher nào">Tháng này chưa có lịch hoàn tất dùng voucher SportEvent.</EmptyState></div> : (
              <div className="table-wrap"><table className="table table-wide">
                <thead><tr><th>Chủ sân</th><th>Tài khoản nhận</th><th style={{ textAlign: 'right' }}>Lịch</th><th style={{ textAlign: 'right' }}>Tiền voucher</th><th style={{ textAlign: 'right' }}>Còn phải chuyển</th><th>Trạng thái</th><th /></tr></thead>
                <tbody>{data.owners.map((o) => (
                  <tr key={o.ownerId}>
                    <td><b>{o.ownerName}</b><br /><small className="muted">{o.ownerEmail}</small></td>
                    <td>{o.accountNo ? <>{o.bankName} · {o.accountNo}<br /><small className="muted">{o.accountName}</small></> : <small style={{ color: 'var(--danger)' }}>Chưa khai báo tài khoản ngân hàng</small>}</td>
                    <td style={{ textAlign: 'right' }}>{o.bookingCount}</td>
                    <td style={{ textAlign: 'right' }}>{formatVnd(o.amount)}</td>
                    <td style={{ textAlign: 'right' }}><strong>{formatVnd(o.dueAmount)}</strong></td>
                    <td>{o.dueAmount ? <span className="badge badge-warn">Chưa chuyển</span> : <span className="badge badge-ok">Đã chuyển {fmtDate(o.settledAt)}</span>}</td>
                    <td><Button size="sm" variant={o.dueAmount ? 'primary' : 'soft'} onClick={() => setOpen(o.ownerId)}>{o.dueAmount ? 'Thanh toán' : 'Chi tiết'}</Button></td>
                  </tr>
                ))}</tbody>
              </table></div>
            )}
          </section>
          <p className="muted" style={{ fontSize: 12.5 }}>Voucher SportEvent do nền tảng chi trả: khách được giảm, chủ sân vẫn nhận đủ giá sân. Chỉ sân đã bật “Tham gia chương trình ưu đãi SportEvent” mới nhận voucher. Lịch bị hủy không được tính.</p>
        </>
      )}

      <Modal open={!!current} onClose={() => !busy && setOpen(null)} title={current ? `Tiền voucher tháng ${Number(mm)}/${yy} · ${current.ownerName}` : ''} size="lg">
        {current && (
          <div className="stack" style={{ '--stack-gap': '14px' }}>
            <div className="row" style={{ '--row-gap': '18px', flexWrap: 'wrap', alignItems: 'flex-start' }}>
              {current.qrPayload && <TransferQr payload={current.qrPayload} name={`VietQR-voucher-${month}-${current.ownerId}`} />}
              <div className="stack" style={{ '--stack-gap': '6px', flex: 1, minWidth: 220 }}>
                <span>Tiền voucher trong tháng: <strong>{formatVnd(current.amount)}</strong> ({current.bookingCount} lịch)</span>
                <span>{current.dueAmount ? <>Còn phải chuyển: <strong style={{ color: "var(--danger)" }}>{formatVnd(current.dueAmount)}</strong></> : <>Đã chuyển đủ ngày <strong>{fmtDate(current.settledAt)}</strong></>}</span>
                <span>Ngân hàng: <b>{current.bankName || '—'}</b></span>
                <span>Số tài khoản: <b>{current.accountNo || '—'}</b></span>
                <span>Chủ tài khoản: <b>{current.accountName || '—'}</b></span>
                <span>Nội dung: <b>{current.transferContent}</b></span>
                {!current.accountNo && current.dueAmount > 0 && <Alert tone="warn">Chủ sân chưa khai báo tài khoản ngân hàng nhận tiền. Liên hệ chủ sân trước khi chuyển.</Alert>}
              </div>
            </div>
            <div className="table-wrap" style={{ maxHeight: 260, overflowY: 'auto' }}><table className="table">
              <thead><tr><th>Mã lịch</th><th>Sân</th><th>Ngày chơi</th><th>Voucher</th><th style={{ textAlign: 'right' }}>Giảm</th><th>Trạng thái</th></tr></thead>
              <tbody>{current.lines.map((l) => (
                <tr key={l.bookingId}><td style={{ whiteSpace: "nowrap" }}>{l.bookingCode}</td><td>{l.venueName}</td><td>{fmtDate(l.bookingDate)}</td><td style={{ whiteSpace: "nowrap" }}>{l.voucherCode}</td><td style={{ textAlign: 'right' }}>{formatVnd(l.discount)}</td><td>{l.settledAt ? `Đã chuyển ${fmtDate(l.settledAt)}` : 'Chưa chuyển'}</td></tr>
              ))}</tbody>
            </table></div>
            <div className="row" style={{ '--row-gap': '8px', justifyContent: 'flex-end' }}>
              <Button variant="soft" onClick={() => setOpen(null)} disabled={busy}>Đóng</Button>
              {current.dueAmount > 0 && <Button icon={CheckCircle2} onClick={() => settle(current)} loading={busy}>Đã chuyển khoản {formatVnd(current.dueAmount)}</Button>}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
