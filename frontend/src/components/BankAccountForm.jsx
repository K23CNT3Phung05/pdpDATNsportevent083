import { useEffect, useState } from 'react';
import { Landmark, ShieldCheck } from 'lucide-react';
import { http } from '../services/http';
import { Alert, Button, Field, useToast } from './ui';
import { useSite } from '../utils/site';

/** Strip Vietnamese accents and upper-case: banks print account names as ASCII capitals. */
const asciiUpper = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toUpperCase();
const pick = (p = {}) => ({ bankBin: p.bankBin || '', accountNo: p.bankAccountNo || '', accountName: p.bankAccountName || '' });

/**
 * The bank account customers transfer deposits to (VietQR). Only the owner, the customer who booked
 * and admins ever see it; the server checks the account number and name format.
 */
export default function BankAccountForm({ profile = {}, onSaved }) {
  const site = useSite();
  const toast = useToast();
  const [f, setF] = useState(() => pick(profile));
  const [saving, setSaving] = useState(false);
  useEffect(() => { setF(pick(profile)); }, [profile]);
  const linked = Boolean(profile.bankAccountNo);

  const save = async (clear = false) => {
    if (clear && !window.confirm('Gỡ tài khoản ngân hàng? Các sân đang bật đặt cọc sẽ chuyển về thu tại sân, shop chỉ nhận tiền mặt.')) return;
    const body = clear ? { bankBin: '', accountNo: '', accountName: '' } : { ...f, accountName: asciiUpper(f.accountName).trim() };
    if (!clear && (!body.bankBin || !/^\d{6,19}$/.test(body.accountNo) || body.accountName.length < 3)) {
      toast.error('Kiểm tra lại thông tin', 'Chọn ngân hàng, số tài khoản 6–19 chữ số và tên chủ tài khoản.');
      return;
    }
    setSaving(true);
    try {
      await http.put('/user/bank-account', body);
      toast.success(clear ? 'Đã gỡ tài khoản ngân hàng' : 'Đã lưu tài khoản nhận tiền');
      onSaved?.();
    } catch (err) { toast.error('Không lưu được', err.message); } finally { setSaving(false); }
  };

  return (
    <form className="card card-pad stack" style={{ '--stack-gap': '14px' }} onSubmit={(e) => { e.preventDefault(); save(false); }}>
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
        <h2 className="h3"><Landmark size={18} style={{ verticalAlign: -3 }} /> Tài khoản nhận tiền (VietQR)</h2>
        <span className={`badge ${linked ? 'badge-ok' : 'badge-warn'}`}>{linked ? `${profile.bankName || 'Ngân hàng'} ••••${String(profile.bankAccountNo).slice(-4)}` : 'Chưa khai báo'}</span>
      </div>
      <p className="muted" style={{ fontSize: 13.5, margin: 0 }}>
        Khách quét mã VietQR chuyển thẳng vào tài khoản này khi đặt cọc sân hoặc mua hàng ở shop của bạn và chọn chuyển khoản — nền tảng không giữ tiền.
        Bạn kiểm tra tiền vào rồi xác nhận trong Lịch đặt hoặc Đơn hàng (nếu đã bật báo có ngân hàng, hệ thống tự xác nhận).
      </p>
      <div className="form-grid-2">
        <Field label="Ngân hàng">
          <select className="control" required value={f.bankBin} onChange={(e) => setF({ ...f, bankBin: e.target.value })}>
            <option value="">— Chọn ngân hàng —</option>
            {(site?.banks || []).map((b) => <option key={b.bin} value={b.bin}>{b.name}</option>)}
          </select>
        </Field>
        <Field label="Số tài khoản">
          <input className="control" inputMode="numeric" required maxLength={19} value={f.accountNo} onChange={(e) => setF({ ...f, accountNo: e.target.value.replace(/\D/g, '') })} />
        </Field>
      </div>
      <Field label="Tên chủ tài khoản" hint="Viết hoa không dấu, đúng như trên ứng dụng ngân hàng — khách sẽ đối chiếu tên này trước khi chuyển.">
        <input className="control" required maxLength={60} value={f.accountName} onChange={(e) => setF({ ...f, accountName: asciiUpper(e.target.value) })} placeholder="NGUYEN VAN A" />
      </Field>
      <Alert tone="info"><ShieldCheck size={14} style={{ verticalAlign: -2 }} /> Chỉ khách có lịch hoặc đơn cần chuyển khoản mới thấy số tài khoản này. Hãy dùng tài khoản đứng tên bạn hoặc cơ sở kinh doanh.</Alert>
      <div className="row" style={{ '--row-gap': '10px', flexWrap: 'wrap' }}>
        <Button type="submit" icon={Landmark} loading={saving}>Lưu tài khoản</Button>
        {linked && <Button type="button" variant="ghost" disabled={saving} onClick={() => save(true)}>Gỡ tài khoản</Button>}
      </div>
    </form>
  );
}
