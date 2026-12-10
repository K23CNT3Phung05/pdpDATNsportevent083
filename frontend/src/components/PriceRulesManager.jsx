import { useEffect, useMemo, useState } from 'react';
import { BadgePercent, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import { Alert, Button, EmptyState, Field, Modal, Skeleton, formatVnd, useToast } from './ui';
import { http } from '../services/http';

const DAYS = [[1, 'T2'], [2, 'T3'], [3, 'T4'], [4, 'T5'], [5, 'T6'], [6, 'T7'], [7, 'CN']];
const PRESETS = [
  { label: 'Giờ vàng sáng', name: 'Giờ vàng buổi sáng', days: [1, 2, 3, 4, 5], startTime: '05:00', endTime: '09:00', percent: -20 },
  { label: 'Thấp điểm trưa', name: 'Giờ thấp điểm trưa', days: [1, 2, 3, 4, 5], startTime: '09:00', endTime: '16:00', percent: -15 },
  { label: 'Cao điểm tối', name: 'Cao điểm buổi tối', days: [1, 2, 3, 4, 5], startTime: '17:00', endTime: '21:00', percent: 10 },
  { label: 'Ưu đãi cuối tuần', name: 'Ưu đãi cuối tuần', days: [6, 7], startTime: '', endTime: '', percent: -10 },
  { label: 'Khuya giảm sâu', name: 'Khuyến mãi khuya', days: [1, 2, 3, 4, 5, 6, 7], startTime: '21:00', endTime: '23:30', percent: -25 },
];
const EMPTY = { name: '', days: [1, 2, 3, 4, 5, 6, 7], startTime: '', endTime: '', percent: -10, active: true };
const hm = (t) => (t ? String(t).slice(0, 5) : '');

/** Owner tool: time-slot and weekend price rules for each venue, with a live price preview. */
export default function PriceRulesManager({ venues = [] }) {
  const toast = useToast();
  const bookable = venues.filter((v) => v.status === 'APPROVED' || v.status === undefined);
  const [venueId, setVenueId] = useState(bookable[0]?.id || venues[0]?.id || '');
  const [rules, setRules] = useState(null);
  const [preview, setPreview] = useState(null);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [previewDay, setPreviewDay] = useState('weekday');

  const venue = venues.find((v) => String(v.id) === String(venueId));

  const previewDate = useMemo(() => {
    const d = new Date();
    const want = previewDay === 'weekend' ? 6 : 1;
    while (d.getDay() !== want) d.setDate(d.getDate() + 1);
    d.setDate(d.getDate() + 7);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  }, [previewDay]);

  const load = async () => {
    if (!venueId) return;
    setRules(null);
    try {
      setRules(await http.get(`/owner/venues/${venueId}/price-rules`));
    } catch (e) {
      setRules([]);
      toast.error('Không tải được bảng giá', e.message);
    }
  };
  const loadPreview = () => {
    if (!venueId || venue?.status === 'PENDING' || venue?.status === 'REJECTED') { setPreview(null); return; }
    http.get(`/pricing/venues/${venueId}?date=${previewDate}`).then(setPreview).catch(() => setPreview(null));
  };

  useEffect(() => { load(); }, [venueId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(loadPreview, [venueId, previewDate, rules]); // eslint-disable-line react-hooks/exhaustive-deps

  const open = (rule, preset) => {
    setError('');
    if (rule) {
      setEditing(rule);
      setForm({ name: rule.name, days: rule.days, startTime: hm(rule.startTime), endTime: hm(rule.endTime), percent: rule.percent, active: rule.active });
    } else {
      setEditing({});
      setForm(preset ? { ...EMPTY, ...preset } : EMPTY);
    }
  };

  const toggleDay = (d) => setForm((f) => ({ ...f, days: f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d].sort() }));

  const save = async () => {
    if (!form.name.trim()) { setError('Vui lòng nhập tên khung giá.'); return; }
    if (form.days.length === 0) { setError('Chọn ít nhất một ngày áp dụng.'); return; }
    if (Boolean(form.startTime) !== Boolean(form.endTime)) { setError('Nhập đủ giờ bắt đầu và kết thúc, hoặc để trống cả hai để áp dụng cả ngày.'); return; }
    const pct = Number(form.percent);
    if (!pct || pct < -70 || pct > 100) { setError('Phần trăm phải khác 0, từ -70% đến +100%.'); return; }
    setSaving(true);
    const body = { name: form.name.trim(), days: form.days, startTime: form.startTime || null, endTime: form.endTime || null, percent: pct, active: form.active };
    try {
      if (editing?.id) await http.put(`/owner/price-rules/${editing.id}`, body);
      else await http.post(`/owner/venues/${venueId}/price-rules`, body);
      toast.success(editing?.id ? 'Đã cập nhật khung giá' : 'Đã thêm khung giá');
      setEditing(null);
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (rule) => {
    try {
      await http.put(`/owner/price-rules/${rule.id}`, { name: rule.name, days: rule.days, startTime: rule.startTime, endTime: rule.endTime, percent: rule.percent, active: !rule.active });
      load();
    } catch (e) { toast.error('Không cập nhật được', e.message); }
  };

  const remove = async (rule) => {
    if (!window.confirm(`Xóa khung giá “${rule.name}”?`)) return;
    try { await http.delete(`/owner/price-rules/${rule.id}`); toast.info('Đã xóa khung giá'); load(); } catch (e) { toast.error('Không xóa được', e.message); }
  };

  const applyDefaults = async () => {
    try { setRules(await http.post(`/owner/venues/${venueId}/price-rules/defaults`)); toast.success('Đã áp dụng bảng giá gợi ý'); } catch (e) { toast.error('Không áp dụng được', e.message); }
  };

  if (venues.length === 0) {
    return <div className="card card-pad"><EmptyState icon={BadgePercent} title="Bạn chưa có sân nào">Thêm sân ở tab “Sân của tôi” rồi quay lại để cài giá theo khung giờ.</EmptyState></div>;
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 420px), 1fr))', gap: 20, alignItems: 'start' }}>
      <section className="card card-pad stack" style={{ '--stack-gap': '14px' }}>
        <div className="row-between" style={{ flexWrap: 'wrap' }}>
          <div>
            <h2 className="h3">Giá theo khung giờ & cuối tuần</h2>
            <p className="muted" style={{ fontSize: 13.5 }}>Giảm giá giờ vắng để lấp sân, phụ thu giờ cao điểm. Các khung trùng nhau được cộng dồn.</p>
          </div>
          <Button icon={Plus} onClick={() => open(null)}>Thêm khung giá</Button>
        </div>
        {venues.length > 1 && (
          <Field label="Sân áp dụng" htmlFor="pr-venue">
            <select id="pr-venue" className="control" value={venueId} onChange={(e) => setVenueId(e.target.value)}>
              {venues.map((v) => <option key={v.id} value={v.id}>{v.name}{v.status && v.status !== 'APPROVED' ? ' (chưa hoạt động)' : ''}</option>)}
            </select>
          </Field>
        )}
        <div className="row" style={{ '--row-gap': '6px', flexWrap: 'wrap' }}>
          <span className="muted" style={{ fontSize: 12.5 }}>Mẫu nhanh:</span>
          {PRESETS.map((p) => <button key={p.label} type="button" className="chip" style={{ minHeight: 30, fontSize: 12 }} onClick={() => open(null, p)}>{p.label} {p.percent > 0 ? '+' : ''}{p.percent}%</button>)}
        </div>
        {rules === null ? (
          <div className="stack" style={{ '--stack-gap': '8px' }}>{[0, 1, 2].map((i) => <Skeleton key={i} height={58} radius={14} />)}</div>
        ) : rules.length === 0 ? (
          <EmptyState icon={Sparkles} title="Chưa có khung giá" action={<Button variant="soft" onClick={applyDefaults}>Dùng bảng giá gợi ý</Button>}>
            Sân đang dùng một mức giá cho mọi giờ. Bảng gợi ý: sáng T2–T6 -20%, trưa -15%, tối +10%, cuối tuần -10%.
          </EmptyState>
        ) : (
          <div className="stack" style={{ '--stack-gap': '8px' }}>
            {rules.map((r) => (
              <div key={r.id} className="rule-row" style={{ opacity: r.active ? 1 : 0.55 }}>
                <span className={`rule-pct${r.percent > 0 ? ' is-up' : ''}`}>{r.percent > 0 ? '+' : ''}{r.percent}%</span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <strong style={{ fontSize: 14.5 }}>{r.name}</strong>
                  <p className="muted" style={{ fontSize: 12.5 }}>{r.summary}{!r.active && ' · đang tắt'}</p>
                </div>
                <label className="row" style={{ '--row-gap': '6px', fontSize: 12, cursor: 'pointer' }} title="Bật/tắt">
                  <input type="checkbox" checked={r.active} onChange={() => toggleActive(r)} /> Bật
                </label>
                <button type="button" className="icon-btn" aria-label={`Sửa ${r.name}`} onClick={() => open(r)}><Pencil size={16} /></button>
                <button type="button" className="icon-btn" aria-label={`Xóa ${r.name}`} onClick={() => remove(r)} style={{ color: 'var(--danger)' }}><Trash2 size={16} /></button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card card-pad stack" style={{ '--stack-gap': '14px' }}>
        <div className="row-between" style={{ flexWrap: 'wrap' }}>
          <div>
            <h2 className="h3">Khách sẽ thấy giá như sau</h2>
            <p className="muted" style={{ fontSize: 13.5 }}>Giá niêm yết {formatVnd(venue?.pricePerHour)}/giờ · ngày {new Date(previewDate).toLocaleDateString('vi-VN')}</p>
          </div>
          <div className="segmented">
            <button type="button" aria-pressed={previewDay === 'weekday'} onClick={() => setPreviewDay('weekday')}>Ngày thường</button>
            <button type="button" aria-pressed={previewDay === 'weekend'} onClick={() => setPreviewDay('weekend')}>Thứ 7</button>
          </div>
        </div>
        {!preview ? (
          <Alert tone="info">{venue?.status && venue.status !== 'APPROVED' ? 'Sân chưa hoạt động nên chưa xem trước được giá.' : 'Đang tải xem trước...'}</Alert>
        ) : preview.slots.length === 0 ? (
          <Alert tone="warn">Sân chưa có khung giờ mở bán.</Alert>
        ) : (
          <div className="slot-grid">
            {preview.slots.map((s) => (
              <div key={s.slot} className="slot" style={{ cursor: 'default' }} title={s.rules.join(', ')}>
                {s.percent !== 0 && <span className={`slot-tag${s.percent > 0 ? ' is-up' : ''}`}>{s.percent > 0 ? '+' : ''}{s.percent}%</span>}
                <b>{s.slot}</b>
                <span>{formatVnd(s.finalPrice)}</span>
                {s.finalPrice !== s.basePrice && <s>{formatVnd(s.basePrice)}</s>}
              </div>
            ))}
          </div>
        )}
      </section>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? 'Sửa khung giá' : 'Thêm khung giá'}
        footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Hủy</Button><Button loading={saving} onClick={save}>Lưu</Button></>}>
        <div className="stack" style={{ '--stack-gap': '14px' }}>
          <Alert tone="danger">{error}</Alert>
          <Field label="Tên hiển thị cho khách" htmlFor="pr-name"><input id="pr-name" className="control" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="VD: Giờ vàng buổi sáng" /></Field>
          <div>
            <span className="field-label" style={{ display: 'block', marginBottom: 6 }}>Ngày áp dụng</span>
            <div className="row" style={{ '--row-gap': '6px', flexWrap: 'wrap' }}>
              {DAYS.map(([d, l]) => <button key={d} type="button" className="chip" aria-pressed={form.days.includes(d)} onClick={() => toggleDay(d)} style={{ minWidth: 46, justifyContent: 'center' }}>{l}</button>)}
            </div>
            <div className="row" style={{ '--row-gap': '10px', marginTop: 8, fontSize: 12.5 }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setForm({ ...form, days: [1, 2, 3, 4, 5] })}>T2–T6</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setForm({ ...form, days: [6, 7] })}>Cuối tuần</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setForm({ ...form, days: [1, 2, 3, 4, 5, 6, 7] })}>Cả tuần</button>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <Field label="Từ giờ" htmlFor="pr-start" hint="Trống = cả ngày"><input id="pr-start" type="time" className="control" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} /></Field>
            <Field label="Đến giờ" htmlFor="pr-end"><input id="pr-end" type="time" className="control" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} /></Field>
          </div>
          <Field label="Điều chỉnh giá (%)" htmlFor="pr-pct" hint="Số âm là giảm giá (VD -20), số dương là phụ thu (VD 10). Áp dụng cho ca có giờ bắt đầu nằm trong khoảng trên.">
            <div className="row" style={{ '--row-gap': '8px' }}>
              <div className="segmented">
                <button type="button" aria-pressed={Number(form.percent) < 0} onClick={() => setForm({ ...form, percent: -Math.abs(Number(form.percent) || 10) })}>Giảm giá</button>
                <button type="button" aria-pressed={Number(form.percent) > 0} onClick={() => setForm({ ...form, percent: Math.abs(Number(form.percent) || 10) })}>Phụ thu</button>
              </div>
              <input id="pr-pct" type="number" className="control" min={-70} max={100} value={form.percent} onChange={(e) => setForm({ ...form, percent: e.target.value })} style={{ maxWidth: 110 }} />
            </div>
          </Field>
          {venue?.pricePerHour > 0 && Number(form.percent) !== 0 && (
            <p className="muted" style={{ fontSize: 13 }}>Ví dụ ca 1 giờ: {formatVnd(venue.pricePerHour)} → <strong style={{ color: Number(form.percent) < 0 ? 'var(--brand-700)' : 'var(--warn)' }}>{formatVnd(Math.round((venue.pricePerHour * (100 + Number(form.percent))) / 100 / 1000) * 1000)}</strong></p>
          )}
          <label className="row" style={{ '--row-gap': '8px', fontSize: 14 }}><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Đang áp dụng</label>
        </div>
      </Modal>
    </div>
  );
}
