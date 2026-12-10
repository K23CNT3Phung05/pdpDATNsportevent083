import { useEffect, useMemo, useState } from 'react';
import { Building2, CheckCircle2, EyeOff, MapPin, Pencil, Search, Star, Trash2, XCircle } from 'lucide-react';
import { Alert, Button, EmptyState, Field, Modal, Skeleton, formatVnd, useToast } from '../../components/ui';
import { http } from '../../services/http';
import { venueImage, venueImageFallback } from '../../utils/sportImages';
import { LocationPicker } from '../../components/maps';
import ImagePicker from '../../components/ImagePicker';
import ReasonField from '../../components/ReasonField';
import { provinceOptions } from '../../utils/provinces';

const asList = (v) => (Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : []);
const STATUS = { PENDING: ['Chờ duyệt', 'badge-warn'], APPROVED: ['Đang hiển thị', 'badge-ok'], REJECTED: ['Từ chối / tạm ẩn', 'badge-danger'] };
const FILTERS = [['PENDING', 'Chờ duyệt'], ['APPROVED', 'Đang hiển thị'], ['REJECTED', 'Từ chối / tạm ẩn'], ['ARCHIVED', 'Chủ sân lưu trữ'], ['ALL', 'Tất cả']];
const REJECT_REASONS = ['Thiếu ảnh thật của sân', 'Giá thuê chưa rõ ràng', 'Sai vị trí ghim / địa chỉ', 'Trùng với sân đã có'];
const HIDE_REASONS = ['Thông tin sai sự thật', 'Nhiều khiếu nại của khách', 'Mời khách giao dịch ngoài ứng dụng', 'Hình ảnh không phù hợp'];

/** Admin: review new venue listings, and take down listings that break the rules. */
export default function AdminVenuesPage() {
  const toast = useToast();
  const [venues, setVenues] = useState(null);
  const [filter, setFilter] = useState('PENDING');
  const [query, setQuery] = useState('');
  const [action, setAction] = useState(null); // { type: 'reject' | 'hide', venue }
  const [reason, setReason] = useState('');
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => http.get('/admin/venues').then((d) => setVenues(asList(d))).catch((e) => { setVenues([]); toast.error('Không tải được danh sách sân', e.message); });
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const counts = useMemo(() => {
    const list = venues || [];
    return {
      PENDING: list.filter((v) => v.active !== false && v.status === 'PENDING').length,
      APPROVED: list.filter((v) => v.active !== false && v.status === 'APPROVED').length,
      REJECTED: list.filter((v) => v.active !== false && v.status === 'REJECTED').length,
      ARCHIVED: list.filter((v) => v.active === false).length,
      ALL: list.length,
    };
  }, [venues]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (venues || [])
      .filter((v) => filter === 'ALL' || (filter === 'ARCHIVED' ? v.active === false : v.active !== false && v.status === filter))
      .filter((v) => !q || [v.name, v.address, v.provinceName, v.ownerName, v.sportName].some((s) => String(s || '').toLowerCase().includes(q)))
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }, [venues, filter, query]);

  const run = async (fn, ok) => {
    setBusy(true); setError('');
    try { await fn(); toast.success(ok); setAction(null); setEditing(null); await load(); }
    catch (e) { setError(e.message); toast.error('Không thực hiện được', e.message); }
    finally { setBusy(false); }
  };
  const approve = (v) => run(() => http.put(`/admin/venues/${v.id}/approval`, { status: 'APPROVED', reason: '' }), `Đã duyệt sân ${v.name}`);
  const submitAction = () => {
    if (!reason.trim()) { setError('Vui lòng ghi lý do để chủ sân biết cần sửa gì.'); return; }
    const v = action.venue;
    if (action.type === 'hide') run(() => http.put(`/admin/venues/${v.id}/hide`, { reason: reason.trim() }), `Đã tạm ẩn ${v.name}`);
    else run(() => http.put(`/admin/venues/${v.id}/approval`, { status: 'REJECTED', reason: reason.trim() }), 'Đã gửi lý do từ chối cho chủ sân');
  };
  const remove = (v) => {
    if (!window.confirm(`Xóa sân “${v.name}”? Sân có lịch sử đặt sẽ được lưu trữ thay vì xóa hẳn.`)) return;
    run(() => http.delete(`/admin/venues/${v.id}`), 'Đã xóa / lưu trữ sân');
  };
  const saveEdit = (e) => {
    e.preventDefault();
    const { lat, lng, ...f } = editing;
    run(() => http.put(`/admin/venues/${editing.id}`, {
      name: f.name, address: f.address, provinceName: f.provinceName, sportName: f.sportName, description: f.description, imageUrl: f.imageUrl,
      pricePerHour: Number(f.pricePerHour), slots: String(f.slots || '').split(/[\n,]+/).map((s) => s.trim()).filter(Boolean).join(','),
      latitude: lat === '' || lat == null ? null : Number(lat), longitude: lng === '' || lng == null ? null : Number(lng),
    }), 'Đã lưu thông tin sân');
  };

  return (
    <div className="stack" style={{ '--stack-gap': '20px', fontFamily: 'var(--font)' }}>
      <div>
        <span className="eyebrow-tag">Kiểm duyệt cơ sở</span>
        <h1 className="h2" style={{ marginTop: 6 }}>Sân thể thao</h1>
        <p className="muted" style={{ fontSize: 14 }}>Sân của chủ sân đã xác minh hiển thị ngay. Admin tạm ẩn sân vi phạm (lịch khách đã đặt vẫn giữ nguyên); chủ sân sửa và gửi lại thì sân vào mục Chờ duyệt. Sân tham khảo do hệ thống nhập cũng cần bổ sung giá, giờ và ghim vị trí trước khi duyệt.</p>
      </div>

      <div className="row" style={{ '--row-gap': '10px', flexWrap: 'wrap' }}>
        <div className="segmented" style={{ maxWidth: '100%', overflowX: 'auto' }}>
          {FILTERS.map(([v, l]) => <button key={v} type="button" aria-pressed={filter === v} onClick={() => setFilter(v)} style={{ whiteSpace: 'nowrap' }}>{l} ({counts[v]})</button>)}
        </div>
        <div className="control-wrap" style={{ position: 'relative', display: 'flex', alignItems: 'center', flex: '1 1 240px' }}>
          <Search size={17} /><input className="control" style={{ paddingLeft: 42 }} placeholder="Tên sân, địa chỉ, chủ sân..." value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Tìm sân" />
        </div>
      </div>

      {venues === null ? (
        <div className="stack">{[0, 1, 2].map((i) => <Skeleton key={i} height={130} radius={18} />)}</div>
      ) : shown.length === 0 ? (
        <div className="card card-pad"><EmptyState icon={Building2} title="Không có sân nào">{filter === 'PENDING' ? 'Không còn sân nào chờ duyệt lại.' : 'Thử bộ lọc khác.'}</EmptyState></div>
      ) : (
        <div className="stack" style={{ '--stack-gap': '12px' }}>
          {shown.map((v) => {
            const [label, tone] = v.active === false ? ['Chủ sân lưu trữ', ''] : STATUS[v.status] || [v.status, ''];
            return (
              <article key={v.id} className="card admin-venue">
                <img src={venueImage(v, 400)} alt="" loading="lazy" onError={venueImageFallback(v, 400)} />
                <div className="stack" style={{ '--stack-gap': '6px', minWidth: 0 }}>
                  <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: 16 }}>{v.name}</strong>
                    <span className={`badge ${tone}`}>{label}</span>
                    <span className="badge">{v.sportName}</span>
                  </div>
                  <span className="muted" style={{ fontSize: 13 }}><MapPin size={13} style={{ verticalAlign: -2 }} /> {v.address}{v.provinceName ? ` · ${v.provinceName}` : ''}</span>
                  <span style={{ fontSize: 13 }}>
                    Chủ sân <strong>{v.ownerName || `#${v.ownerId}`}</strong> · {Number(v.pricePerHour) > 0 ? `${formatVnd(v.pricePerHour)}/giờ` : <span style={{ color: 'var(--danger)' }}>chưa có giá</span>}
                    {' · '}{(v.slots || []).length} khung giờ
                    {Number(v.reviews) > 0 && <> · <Star size={12} style={{ verticalAlign: -1, color: '#f5a524' }} /> {Number(v.rating || 0).toFixed(1)} ({v.reviews})</>}
                  </span>
                  {(v.lat == null || v.lng == null) && v.status === 'PENDING' && <small style={{ color: 'var(--warn)' }}>Chưa ghim vị trí trên bản đồ — cần ghim trước khi duyệt.</small>}
                  {v.rejectionReason && <small style={{ color: 'var(--danger)' }}>{v.rejectionReason}</small>}
                </div>
                <div className="admin-venue-actions">
                  {v.active !== false && v.status === 'PENDING' && <>
                    <Button size="sm" icon={CheckCircle2} disabled={busy} onClick={() => approve(v)}>Duyệt</Button>
                    <Button size="sm" variant="ghost" icon={XCircle} disabled={busy} onClick={() => { setError(''); setReason(''); setAction({ type: 'reject', venue: v }); }}>Từ chối</Button>
                  </>}
                  {v.active !== false && v.status === 'APPROVED' && <Button size="sm" variant="ghost" icon={EyeOff} disabled={busy} onClick={() => { setError(''); setReason(''); setAction({ type: 'hide', venue: v }); }}>Tạm ẩn</Button>}
                  {v.active !== false && v.status === 'REJECTED' && <Button size="sm" variant="soft" icon={CheckCircle2} disabled={busy} onClick={() => approve(v)}>Duyệt lại</Button>}
                  <Button size="sm" variant="ghost" icon={Pencil} onClick={() => { setError(''); setEditing({ ...v, slots: (v.slots || []).join('\n'), lat: v.lat ?? '', lng: v.lng ?? '' }); }}>Sửa</Button>
                  <Button size="sm" variant="ghost" icon={Trash2} disabled={busy} onClick={() => remove(v)} aria-label={`Xóa ${v.name}`} />
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal open={!!action} onClose={() => setAction(null)} title={action?.type === 'hide' ? `Tạm ẩn: ${action?.venue.name}` : `Từ chối: ${action?.venue.name || ''}`}
        footer={<><Button variant="ghost" onClick={() => setAction(null)}>Hủy</Button><Button variant="danger" loading={busy} onClick={submitAction}>{action?.type === 'hide' ? 'Tạm ẩn sân' : 'Gửi từ chối'}</Button></>}>
        {action && (
          <div className="stack" style={{ '--stack-gap': '12px' }}>
            {action.type === 'hide'
              ? <Alert tone="warn">Sân biến mất khỏi trang đặt sân ngay. Lịch khách đã đặt vẫn giữ nguyên; chủ sân nhận thông báo kèm lý do.</Alert>
              : <p className="muted" style={{ fontSize: 14 }}>Chủ sân nhận lý do, chỉnh sửa và gửi lại để duyệt.</p>}
            <ReasonField label="Lý do gửi chủ sân" required value={reason} onChange={(v) => { setReason(v); setError(''); }}
              suggestions={action.type === 'hide' ? HIDE_REASONS : REJECT_REASONS} maxLength={200} placeholder="Nêu cụ thể điểm cần bổ sung/sửa để chủ sân gửi lại." />
            {error && <Alert tone="danger">{error}</Alert>}
          </div>
        )}
      </Modal>

      <Modal open={!!editing} onClose={() => setEditing(null)} size="lg" title="Sửa thông tin sân"
        footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Hủy</Button><Button type="submit" form="admin-venue-form" loading={busy}>Lưu</Button></>}>
        {editing && (
          <form id="admin-venue-form" className="stack" style={{ '--stack-gap': '12px' }} onSubmit={saveEdit}>
            {error && <Alert tone="danger">{error}</Alert>}
            <div className="form-grid-2">
              <Field label="Tên sân"><input className="control" required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></Field>
              <Field label="Môn"><input className="control" value={editing.sportName || ''} onChange={(e) => setEditing({ ...editing, sportName: e.target.value })} /></Field>
              <Field label="Địa chỉ"><input className="control" required value={editing.address || ''} onChange={(e) => setEditing({ ...editing, address: e.target.value })} /></Field>
              <Field label="Tỉnh / thành">
                <select className="control" value={editing.provinceName || ''} onChange={(e) => setEditing({ ...editing, provinceName: e.target.value })}>
                  <option value="" disabled>Chọn tỉnh / thành</option>
                  {provinceOptions(editing.provinceName).map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
              </Field>
              <Field label="Giá mỗi giờ (đ)"><input className="control" type="number" min="0" required value={editing.pricePerHour} onChange={(e) => setEditing({ ...editing, pricePerHour: e.target.value })} /></Field>
            </div>
            <Field label="Ảnh sân">
              <ImagePicker value={editing.imageUrl || ''} label="ảnh sân" groups={['venue']} onChange={(url) => setEditing((e) => ({ ...e, imageUrl: url }))} />
            </Field>
            <Field label="Vị trí trên bản đồ" hint="Sân chỉ hiển thị cho khách khi đã có vị trí.">
              <LocationPicker address={editing.address} value={{ lat: editing.lat, lng: editing.lng }} height={260}
                onChange={(p) => setEditing((e) => ({ ...e, lat: p.lat, lng: p.lng }))} />
            </Field>
            <Field label="Khung giờ (mỗi dòng một khung)"><textarea className="control" rows={4} value={editing.slots} onChange={(e) => setEditing({ ...editing, slots: e.target.value })} /></Field>
            <Field label="Mô tả"><textarea className="control" rows={3} value={editing.description || ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></Field>
            <p className="muted" style={{ fontSize: 12.5 }}>Đổi giá, khung giờ hoặc vị trí có thể đưa sân về trạng thái chờ duyệt.</p>
          </form>
        )}
      </Modal>
    </div>
  );
}
