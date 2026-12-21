import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Send, Ticket, Undo2 } from 'lucide-react';
import { Alert, Button, EmptyState, Field, Modal, Skeleton, formatVnd, useToast } from '../../components/ui';
import { http, unwrap } from '../../services/http';

// CN: Admin tung dot voucher khuyen mai: chon muc giam, doi tuong (tat ca / theo hang / theo email), han dung; thu hoi duoc
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const plusDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return ymd(d); };
const dmy = (s) => (s ? String(s).slice(0, 10).split('-').reverse().join('/') : '—');
const TIERS = [['MEMBER', 'Thành viên'], ['SILVER', 'Bạc'], ['GOLD', 'Vàng'], ['DIAMOND', 'Kim cương']];
const STATUS = { ACTIVE: ['Đang chạy', 'badge-ok'], EXPIRED: ['Hết hạn', 'badge-warn'], REVOKED: ['Đã thu hồi', 'badge-danger'] };
const EMPTY = { title: '', discountType: 'AMOUNT', discountValue: '', maxDiscount: '', minSpend: '', expiresOn: plusDays(30), audience: 'ALL', tier: 'MEMBER', emails: '' };
const digits = (v) => v.replace(/\D/g, '').slice(0, 9);

export default function AdminVouchersPage() {
  const toast = useToast();
  const [list, setList] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [reach, setReach] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [sending, setSending] = useState(false);
  const [revoking, setRevoking] = useState(null);

  const load = () => http.get('/admin/voucher-campaigns').then((r) => setList(unwrap(r) || [])).catch((e) => { setList([]); toast.error('Không tải được danh sách', e.message); });
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const body = useMemo(() => ({
    title: form.title.trim(), discountType: form.discountType, discountValue: Number(form.discountValue) || null,
    maxDiscount: form.discountType === 'PERCENT' ? Number(form.maxDiscount) || null : null, minSpend: Number(form.minSpend) || 0,
    expiresOn: form.expiresOn, audience: form.audience, tier: form.tier, emails: form.emails,
  }), [form]);

  // Live count of customers this campaign reaches.
  useEffect(() => {
    if (form.audience === 'EMAILS' && !form.emails.trim()) { setReach(null); return undefined; }
    const t = setTimeout(() => {
      http.post('/admin/voucher-campaigns/preview', body).then((r) => setReach(unwrap(r))).catch(() => setReach(null));
    }, 350);
    return () => clearTimeout(t);
  }, [form.audience, form.tier, form.emails]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const offer = form.discountType === 'PERCENT'
    ? `Giảm ${form.discountValue || '…'}% tối đa ${form.maxDiscount ? formatVnd(form.maxDiscount) : '…'}`
    : `Giảm ${form.discountValue ? formatVnd(form.discountValue) : '…'}`;
  const condition = Number(form.minSpend) > 0 ? `cho lịch từ ${formatVnd(form.minSpend)}` : 'cho mọi lịch đặt sân';
  const blocker = !form.title.trim() ? 'Nhập tên đợt khuyến mãi'
    : !Number(form.discountValue) ? 'Nhập mức giảm'
      : form.discountType === 'PERCENT' && !Number(form.maxDiscount) ? 'Nhập mức giảm tối đa'
        : reach?.unknownEmails?.length ? 'Có email không phải khách hàng'
          : reach && reach.count === 0 ? 'Không có khách nào nhận' : '';

  const send = async () => {
    setSending(true);
    try {
      const c = unwrap(await http.post('/admin/voucher-campaigns', body));
      toast.success('Đã gửi voucher', `${c.issued} khách nhận "${c.title}" và có thông báo trong tài khoản.`);
      setConfirm(false); setForm({ ...EMPTY, expiresOn: plusDays(30) }); load();
    } catch (e) { toast.error('Chưa gửi được', e.message); setConfirm(false); }
    finally { setSending(false); }
  };

  const revoke = async (c) => {
    setRevoking(c.id);
    try { unwrap(await http.put(`/admin/voucher-campaigns/${c.id}/revoke`, {})); toast.success('Đã thu hồi', 'Voucher chưa dùng của đợt này không còn dùng được.'); load(); }
    catch (e) { toast.error('Chưa thu hồi được', e.message); }
    finally { setRevoking(null); }
  };

  const totals = (list || []).reduce((s, c) => ({ issued: s.issued + c.issued, used: s.used + c.used, given: s.given + c.discountGiven }), { issued: 0, used: 0, given: 0 });

  return (
    <div className="stack" style={{ '--stack-gap': '20px', fontFamily: 'var(--font)' }}>
      <div>
        <span className="eyebrow-tag">Trung tâm quản trị</span>
        <h1 className="h2" style={{ marginTop: 6 }}>Voucher khuyến mãi</h1>
        <p className="muted" style={{ fontSize: 14 }}>Tặng voucher giảm tiền sân cho khách theo từng đợt. Voucher do SportEvent chi trả, chỉ dùng ở sân tham gia ưu đãi; phần giảm được trừ vào phí nền tảng của chủ sân khi <Link to="/admin/management" className="text-brand">đối soát hàng tháng</Link>.</p>
      </div>

      <div className="stat-grid">
        <div className="stat-tile"><small>Voucher đã phát</small><strong>{totals.issued}</strong><small className="muted">{list?.length ?? 0} đợt khuyến mãi</small></div>
        <div className="stat-tile"><small>Đã được dùng</small><strong>{totals.used}</strong><small className="muted">{totals.issued ? Math.round((totals.used * 100) / totals.issued) : 0}% số voucher đã phát</small></div>
        <div className="stat-tile"><small>Tiền đã giảm cho khách</small><strong>{formatVnd(totals.given)}</strong><small className="muted">SportEvent bù lại cho chủ sân</small></div>
      </div>

      <form className="card card-pad stack" style={{ '--stack-gap': '14px' }} onSubmit={(e) => { e.preventDefault(); if (!blocker) setConfirm(true); }}>
        <h2 className="h3">Tạo đợt mới</h2>
        <Field label="Tên đợt (khách sẽ thấy)" htmlFor="vc-title">
          <input id="vc-title" className="control" maxLength={120} value={form.title} onChange={set('title')} placeholder="Ví dụ: Mừng Giáng sinh, giảm giá cuối tuần" />
        </Field>
        <div className="form-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
          <Field label="Kiểu giảm">
            <div className="segmented" role="group" aria-label="Kiểu giảm">
              <button type="button" aria-pressed={form.discountType === 'AMOUNT'} onClick={() => setForm({ ...form, discountType: 'AMOUNT', discountValue: '' })}>Giảm số tiền</button>
              <button type="button" aria-pressed={form.discountType === 'PERCENT'} onClick={() => setForm({ ...form, discountType: 'PERCENT', discountValue: '' })}>Giảm %</button>
            </div>
          </Field>
          <Field label={form.discountType === 'PERCENT' ? 'Phần trăm giảm (1–50)' : 'Số tiền giảm (đ)'} htmlFor="vc-value">
            <input id="vc-value" className="control" inputMode="numeric" value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: form.discountType === 'PERCENT' ? digits(e.target.value).slice(0, 2) : digits(e.target.value) })} placeholder={form.discountType === 'PERCENT' ? '10' : '30000'} />
          </Field>
          {form.discountType === 'PERCENT' && (
            <Field label="Giảm tối đa (đ)" htmlFor="vc-max">
              <input id="vc-max" className="control" inputMode="numeric" value={form.maxDiscount} onChange={(e) => setForm({ ...form, maxDiscount: digits(e.target.value) })} placeholder="50000" />
            </Field>
          )}
          <Field label="Lịch tối thiểu (đ)" htmlFor="vc-min">
            <input id="vc-min" className="control" inputMode="numeric" value={form.minSpend} onChange={(e) => setForm({ ...form, minSpend: digits(e.target.value) })} placeholder="Để trống: mọi lịch" />
          </Field>
          <Field label="Dùng đến hết ngày" htmlFor="vc-exp">
            <input id="vc-exp" className="control" type="date" min={plusDays(1)} max={plusDays(180)} value={form.expiresOn} onChange={set('expiresOn')} />
          </Field>
        </div>
        <Field label="Gửi cho">
          <div className="segmented" role="group" aria-label="Đối tượng">
            {[['ALL', 'Tất cả khách hàng'], ['TIER', 'Theo hạng thành viên'], ['EMAILS', 'Khách chọn theo email']].map(([id, label]) => (
              <button key={id} type="button" aria-pressed={form.audience === id} onClick={() => setForm({ ...form, audience: id })}>{label}</button>
            ))}
          </div>
        </Field>
        {form.audience === 'TIER' && (
          <Field label="Hạng" htmlFor="vc-tier">
            <select id="vc-tier" className="control" value={form.tier} onChange={set('tier')} style={{ maxWidth: 260 }}>
              {TIERS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </Field>
        )}
        {form.audience === 'EMAILS' && (
          <Field label="Email khách hàng" hint="Mỗi email một dòng hoặc cách nhau bằng dấu phẩy, tối đa 200" htmlFor="vc-emails">
            <textarea id="vc-emails" className="control" rows={3} value={form.emails} onChange={set('emails')} placeholder="khach1@gmail.com, khach2@gmail.com" />
          </Field>
        )}
        {reach?.unknownEmails?.length > 0 && <Alert tone="danger">Không phải tài khoản khách hàng đang hoạt động: {reach.unknownEmails.join(', ')}</Alert>}

        <div className="row-between" style={{ flexWrap: 'wrap', gap: 12, paddingTop: 4, borderTop: '1px solid var(--line)' }}>
          <div className="row" style={{ '--row-gap': '10px', paddingTop: 10 }}>
            <Ticket size={18} className="text-brand" />
            <span><strong>{offer}</strong> {condition} · dùng đến {dmy(form.expiresOn)} · <strong>{reach ? `${reach.count} khách nhận` : '…'}</strong></span>
          </div>
          <Button type="submit" icon={Send} disabled={Boolean(blocker)} title={blocker || undefined} style={{ marginTop: 10 }}>Gửi voucher</Button>
        </div>
      </form>

      <div className="card card-pad stack">
        <h2 className="h3">Các đợt đã gửi</h2>
        {list === null ? <Skeleton height={120} radius={12} /> : list.length === 0 ? (
          <EmptyState icon={Ticket} title="Chưa có đợt khuyến mãi nào">Tạo đợt đầu tiên ở trên, khách sẽ nhận voucher và thông báo ngay.</EmptyState>
        ) : (
          <div className="table-wrap"><table className="table table-wide">
            <thead><tr style={{ whiteSpace: 'nowrap' }}><th>Đợt</th><th>Mức giảm</th><th>Gửi cho</th><th style={{ textAlign: 'right' }}>Đã phát</th><th style={{ textAlign: 'right' }}>Đã dùng</th><th style={{ textAlign: 'right' }}>Đã giảm</th><th>Hạn dùng</th><th>Trạng thái</th><th /></tr></thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id}>
                  <td><strong>{c.title}</strong><br /><small className="muted">{dmy(c.createdAt)} · {c.createdBy}</small></td>
                  <td>{c.offer}</td>
                  <td>{c.audienceLabel}</td>
                  <td style={{ textAlign: 'right' }}>{c.issued}</td>
                  <td style={{ textAlign: 'right' }}>{c.used}</td>
                  <td style={{ textAlign: 'right' }}>{formatVnd(c.discountGiven)}</td>
                  <td>{dmy(c.expiresAt)}</td>
                  <td><span className={`badge ${STATUS[c.status]?.[1] || ''}`}>{STATUS[c.status]?.[0] || c.status}</span></td>
                  <td>{c.status === 'ACTIVE' && <Button size="sm" variant="ghost" icon={Undo2} loading={revoking === c.id} onClick={() => revoke(c)}>Thu hồi</Button>}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>

      <Modal open={confirm} onClose={() => !sending && setConfirm(false)} title="Gửi voucher cho khách?"
        footer={<><Button variant="ghost" onClick={() => setConfirm(false)} disabled={sending}>Xem lại</Button><Button icon={Send} loading={sending} onClick={send}>Gửi cho {reach?.count ?? 0} khách</Button></>}>
        <p><strong>{form.title}</strong>: {offer} {condition}, dùng đến hết ngày {dmy(form.expiresOn)}.</p>
        <p className="muted" style={{ fontSize: 14 }}>Mỗi khách nhận một mã riêng và một thông báo. Sau khi gửi không sửa được mức giảm; nếu cần, hãy thu hồi rồi tạo đợt mới.</p>
      </Modal>
    </div>
  );
}
