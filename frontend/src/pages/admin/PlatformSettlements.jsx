import { useEffect, useState } from 'react';
import { CheckCircle2, ImageDown, Landmark, Percent, Scale } from 'lucide-react';
import { Alert, Button, EmptyState, Field, Modal, Skeleton, formatVnd, useToast } from '../../components/ui';
import { http, unwrap } from '../../services/http';
import { saveQrImage } from '../../components/qrImage';
import { thisMonth } from '../../utils/date';
import { useSite } from '../../utils/site';

const fmtDate = (d) => (d ? new Date(String(d)).toLocaleDateString('vi-VN') : '—');
const prevMonth = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const asciiUpper = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toUpperCase();
const DIRECTION = { OWNER_PAYS: ['Chủ sân chuyển cho SportEvent', 'badge-info'], PLATFORM_PAYS: ['SportEvent chuyển cho chủ sân', 'badge-warn'], NONE: ['Bù trừ hết', 'badge-ok'] };

export function TransferQr({ payload, name }) {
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
      <img src={src} alt="Mã VietQR đối soát" width={180} height={180} />
      <Button size="sm" variant="soft" icon={ImageDown} onClick={() => saveQrImage(src, name)}>Lưu ảnh QR</Button>
    </div>
  );
}

/** Commission rates and the account owners pay the platform fee into. */
function FeeSettings({ fees, onSaved }) {
  const site = useSite();
  const toast = useToast();
  const [f, setF] = useState(null);
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (fees) setF({ bookingFeePercent: String(fees.bookingFeePercent ?? ''), shopFeePercent: String(fees.shopFeePercent ?? ''), bankBin: fees.bankBin || '', bankAccountNo: fees.bankAccountNo || '', bankAccountName: fees.bankAccountName || '' });
  }, [fees]);
  if (!f) return <Skeleton height={160} radius={18} />;
  const save = async () => {
    setErr(''); setSaving(true);
    try {
      const body = { ...f, bookingFeePercent: Number(f.bookingFeePercent), shopFeePercent: Number(f.shopFeePercent), bankAccountName: asciiUpper(f.bankAccountName).trim() };
      onSaved(unwrap(await http.put('/admin/platform-fees', body)));
      toast.success('Đã lưu mức phí nền tảng');
    } catch (e) { setErr(e.message); } finally { setSaving(false); }
  };
  return (
    <section className="card card-pad stack" style={{ '--stack-gap': '12px' }}>
      <div className="row" style={{ '--row-gap': '8px' }}><Percent size={17} /><h3 className="h3">Phí nền tảng</h3></div>
      <p className="muted" style={{ fontSize: 13.5 }}>
        SportEvent thu phần trăm trên tiền sân của lịch khách đặt qua app (lịch chủ sân tự nhập cho khách vãng lai không tính phí) và trên đơn hàng shop hoàn tất (không tính phí ship).
        Cuối tháng bù trừ với tiền voucher SportEvent đã tài trợ: chỉ còn một lần chuyển khoản theo chiều chênh lệch.
      </p>
      <div className="form-grid-2">
        <Field label="Phí lịch đặt sân qua app (%)" hint="Từ 0 đến 20%">
          <input className="control" inputMode="decimal" maxLength={4} value={f.bookingFeePercent} onChange={(e) => setF({ ...f, bookingFeePercent: e.target.value.replace(/[^\d.]/g, '') })} />
        </Field>
        <Field label="Phí đơn hàng shop (%)" hint="Từ 0 đến 20%">
          <input className="control" inputMode="decimal" maxLength={4} value={f.shopFeePercent} onChange={(e) => setF({ ...f, shopFeePercent: e.target.value.replace(/[^\d.]/g, '') })} />
        </Field>
      </div>
      <div className="row" style={{ '--row-gap': '8px' }}><Landmark size={16} /><strong>Tài khoản nhận phí của SportEvent</strong></div>
      <div className="form-grid-2">
        <Field label="Ngân hàng">
          <select className="control" value={f.bankBin} onChange={(e) => setF({ ...f, bankBin: e.target.value })}>
            <option value="">— Chọn ngân hàng —</option>
            {(site?.banks || []).map((b) => <option key={b.bin} value={b.bin}>{b.name}</option>)}
          </select>
        </Field>
        <Field label="Số tài khoản">
          <input className="control" inputMode="numeric" maxLength={19} value={f.bankAccountNo} onChange={(e) => setF({ ...f, bankAccountNo: e.target.value.replace(/\D/g, '') })} />
        </Field>
      </div>
      <Field label="Tên chủ tài khoản" hint="Viết hoa không dấu, đúng như trên ứng dụng ngân hàng">
        <input className="control" maxLength={60} value={f.bankAccountName} onChange={(e) => setF({ ...f, bankAccountName: asciiUpper(e.target.value) })} placeholder="NGUYEN VAN A" />
      </Field>
      {!fees.hasBank && <Alert tone="warn">Chưa có tài khoản nhận phí: chủ sân sẽ không có mã QR để chuyển phí nền tảng.</Alert>}
      {err && <Alert tone="danger">{err}</Alert>}
      <div><Button loading={saving} onClick={save}>Lưu</Button></div>
    </section>
  );
}

/**
 * Admin: the platform's books, month by month. Each owner owes the commission and is owed the voucher
 * discounts; the two are set off and one transfer settles the rest.
 */
export default function PlatformSettlements() {
  const toast = useToast();
  const [month, setMonth] = useState(prevMonth());
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = async (m = month) => {
    setError('');
    try { setData(unwrap(await http.get(`/admin/settlements?month=${encodeURIComponent(m)}`))); }
    catch (e) { setData({ owners: [] }); setError(e.message); }
  };
  useEffect(() => { setData(null); load(month); }, [month]); // eslint-disable-line react-hooks/exhaustive-deps

  const settle = async (row) => {
    setBusy(true);
    try {
      setData(unwrap(await http.post('/admin/settlements/settle', { ownerId: row.ownerId, month })));
      toast.success('Đã đối soát', row.ownerName);
      setOpen(null);
    } catch (e) { toast.error('Không ghi nhận được', e.message); } finally { setBusy(false); }
  };

  const current = open && data?.owners?.find((o) => o.ownerId === open);
  const rest = (o) => o.net - o.settledNet;
  const [yy, mm] = month.split('-');

  return (
    <div className="stack" style={{ '--stack-gap': '14px' }}>
      <div className="row" style={{ '--row-gap': '10px', flexWrap: 'wrap' }}>
        <input type="month" className="control" style={{ width: 220 }} value={month} max={thisMonth()} onChange={(e) => e.target.value && setMonth(e.target.value)} aria-label="Tháng đối soát" />
        <span className="muted" style={{ fontSize: 13.5 }}>Lịch đã chơi và đơn hoàn tất trong tháng {Number(mm)}/{yy}</span>
      </div>
      {error && <Alert tone="danger">{error}</Alert>}
      {!data?.fees ? (error ? null : <Skeleton height={220} radius={18} />) : (
        <>
          <div className="stat-grid">
            <div className="stat-tile"><small>Phí lịch đặt ({data.fees.bookingFeePercent}%)</small><strong>{formatVnd(data.bookingFee)}</strong></div>
            <div className="stat-tile"><small>Phí đơn hàng ({data.fees.shopFeePercent}%)</small><strong>{formatVnd(data.shopFee)}</strong></div>
            <div className="stat-tile"><small>Voucher SportEvent tài trợ</small><strong>−{formatVnd(data.voucher)}</strong></div>
            <div className={`stat-tile ${data.profit >= 0 ? 'tone-ok' : 'tone-warn'}`}><small>Lợi nhuận nền tảng</small><strong>{formatVnd(data.profit)}</strong></div>
          </div>
          {data.open > 0 && (
            <Alert tone="info">Còn {data.open} chủ sân chưa đối soát: chủ sân cần chuyển {formatVnd(data.ownersOwe)}, SportEvent cần chuyển {formatVnd(data.platformOwes)}.</Alert>
          )}
          <section className="card" style={{ overflow: 'hidden' }}>
            {data.owners.length === 0 ? <div className="card-pad"><EmptyState icon={Scale} title="Chưa có khoản nào">Tháng này chưa có lịch qua app hay đơn hàng hoàn tất.</EmptyState></div> : (
              <div className="table-wrap"><table className="table table-wide">
                <thead><tr><th>Chủ sân</th><th style={{ textAlign: 'right' }}>Phí lịch</th><th style={{ textAlign: 'right' }}>Phí đơn</th><th style={{ textAlign: 'right' }}>Voucher</th><th style={{ textAlign: 'right' }}>Chênh lệch</th><th>Chiều chuyển</th><th /></tr></thead>
                <tbody>{data.owners.map((o) => {
                  const [dl, dt] = DIRECTION[o.direction] || [o.direction, ''];
                  return (
                    <tr key={o.ownerId}>
                      <td><b>{o.ownerName}</b><br /><small className="muted">{o.ownerEmail}</small></td>
                      <td style={{ textAlign: 'right' }}>{formatVnd(o.bookingFee)}<br /><small className="muted">{o.bookingCount} lịch</small></td>
                      <td style={{ textAlign: 'right' }}>{formatVnd(o.shopFee)}<br /><small className="muted">{o.orderCount} đơn</small></td>
                      <td style={{ textAlign: 'right' }}>−{formatVnd(o.voucherAmount)}</td>
                      <td style={{ textAlign: 'right' }}><strong>{formatVnd(Math.abs(rest(o)))}</strong></td>
                      <td>{o.status === 'SETTLED' ? <span className="badge badge-ok">Đã đối soát {fmtDate(o.settledAt)}</span> : <span className={`badge ${dt}`}>{dl}</span>}</td>
                      <td><Button size="sm" variant={o.status === 'OPEN' ? 'primary' : 'soft'} onClick={() => setOpen(o.ownerId)}>{o.status === 'OPEN' ? 'Đối soát' : 'Chi tiết'}</Button></td>
                    </tr>
                  );
                })}</tbody>
              </table></div>
            )}
          </section>
          <FeeSettings fees={data.fees} onSaved={() => load(month)} />
        </>
      )}

      <Modal open={!!current} onClose={() => !busy && setOpen(null)} title={current ? `Đối soát tháng ${Number(mm)}/${yy} · ${current.ownerName}` : ''} size="lg">
        {current && (
          <div className="stack" style={{ '--stack-gap': '14px' }}>
            <div className="ship-quote">
              <div className="row-between"><span className="muted">Tiền sân {current.bookingCount} lịch qua app: {formatVnd(current.bookingBase)} × {current.bookingFeePercent}%</span><strong>{formatVnd(current.bookingFee)}</strong></div>
              <div className="row-between"><span className="muted">Đơn hàng {current.orderCount} đơn: {formatVnd(current.shopBase)} × {current.shopFeePercent}%</span><strong>{formatVnd(current.shopFee)}</strong></div>
              <div className="row-between"><span className="muted">Voucher SportEvent tài trợ cho khách của sân</span><strong>−{formatVnd(current.voucherAmount)}</strong></div>
              {current.settledNet !== 0 && <div className="row-between"><span className="muted">Đã đối soát trước đó</span><strong>{formatVnd(current.settledNet)}</strong></div>}
              <div className="row-between ship-quote-total"><span>{(DIRECTION[current.direction] || [''])[0]}</span><strong>{formatVnd(Math.abs(rest(current)))}</strong></div>
            </div>
            {current.status === 'OPEN' && current.direction !== 'NONE' && (
              <div className="row" style={{ '--row-gap': '18px', flexWrap: 'wrap', alignItems: 'flex-start' }}>
                {current.qrPayload && <TransferQr payload={current.qrPayload} name={`VietQR-doisoat-${month}-${current.ownerId}`} />}
                <div className="stack" style={{ '--stack-gap': '6px', flex: 1, minWidth: 220 }}>
                  <span>Ngân hàng: <b>{current.payToBank || '—'}</b></span>
                  <span>Số tài khoản: <b>{current.payToAccountNo || '—'}</b></span>
                  <span>Chủ tài khoản: <b>{current.payToAccountName || '—'}</b></span>
                  <span>Nội dung: <b>{current.transferContent}</b></span>
                  {!current.qrPayload && <Alert tone="warn">{current.direction === 'OWNER_PAYS' ? 'Chưa khai báo tài khoản nhận phí của SportEvent ở phần Phí nền tảng bên dưới.' : 'Chủ sân chưa khai báo tài khoản ngân hàng nhận tiền.'}</Alert>}
                  <small className="muted">{current.direction === 'OWNER_PAYS' ? 'Chủ sân thấy cùng mã QR này trong trang Doanh thu. Khi tiền về tài khoản, bấm xác nhận.' : 'Quét mã để chuyển cho chủ sân, rồi bấm xác nhận.'}</small>
                </div>
              </div>
            )}
            <div className="row" style={{ '--row-gap': '8px', justifyContent: 'flex-end' }}>
              <Button variant="soft" onClick={() => setOpen(null)} disabled={busy}>Đóng</Button>
              {current.status === 'OPEN' && <Button icon={CheckCircle2} onClick={() => settle(current)} loading={busy}>
                {current.direction === 'OWNER_PAYS' ? 'Đã nhận tiền phí' : current.direction === 'PLATFORM_PAYS' ? 'Đã chuyển cho chủ sân' : 'Chốt tháng'}
              </Button>}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
