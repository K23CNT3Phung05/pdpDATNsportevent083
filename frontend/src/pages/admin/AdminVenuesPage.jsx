import React, { useEffect, useState } from 'react';
import adminApi from '../../services/api';

const currency = (v) => Number(v) > 0 ? `${Number(v).toLocaleString('vi-VN')} ₫` : 'Chưa xác minh giá';
const initialForm = { name: '', address: '', description: '', pricePerHour: 0, sportName: '', provinceName: '', imageUrl: '', slots: '', lat: '', lng: '' };

export default function AdminVenuesPage() {
  const [venues, setVenues] = useState([]);
  const [showAll, setShowAll] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const load = async () => {
    try { const { data } = await (showAll ? adminApi.getAllVenues() : adminApi.getPendingVenues()); setVenues(data); }
    catch (e) { setError(e?.response?.data?.message || 'Không tải được danh sách sân.'); }
  };
  useEffect(() => { load(); }, [showAll]);
  const approval = async (venue, status) => {
    const reason = status === 'REJECTED' ? window.prompt('Lý do từ chối để chủ sân biết và chỉnh sửa:') : '';
    if (status === 'REJECTED' && !reason?.trim()) return;
    setBusy(true); setError('');
    try { await adminApi.approveVenue(venue.id, status, reason); setNotice(status === 'APPROVED' ? 'Đã duyệt sân.' : 'Đã gửi lý do từ chối.'); await load(); }
    catch (e) { setError(e?.response?.data?.message || 'Không cập nhật được trạng thái sân.'); }
    finally { setBusy(false); }
  };
  const save = async (event) => {
    event.preventDefault(); setBusy(true); setError('');
    try { const { lat, lng, ...fields } = form; const { data } = await adminApi.updateVenue(editing, { ...fields, latitude: lat === '' ? null : Number(lat), longitude: lng === '' ? null : Number(lng), pricePerHour: Number(form.pricePerHour) }); setNotice(data.status === 'PENDING' ? 'Đã lưu. Sân đang chờ duyệt lại vì thông tin giá, giờ hoặc vị trí đã đổi.' : 'Đã cập nhật thông tin sân.'); setEditing(null); await load(); }
    catch (e) { setError(e?.response?.data?.message || 'Không lưu được sân.'); }
    finally { setBusy(false); }
  };
  const remove = async (venue) => {
    if (!window.confirm(`Xóa sân “${venue.name}”? Sân có lịch sử đặt hoặc mặt hàng liên quan sẽ được giữ để bảo toàn dữ liệu.`)) return;
    setError('');
    try { await adminApi.deleteVenue(venue.id); setNotice('Đã xóa sân.'); await load(); }
    catch (e) { setError(e?.response?.data?.message || 'Không xóa được sân.'); }
  };
  const input = 'w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-50';

  return <div className="space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm font-semibold text-teal-700">Quản lý cơ sở thể thao</p><h1 className="mt-1 text-2xl font-black text-slate-900">Sân & địa điểm</h1></div><div className="flex gap-2"><button onClick={() => setShowAll(false)} className={`rounded-xl px-4 py-2 text-sm font-bold ${!showAll ? 'bg-teal-700 text-white' : 'bg-white text-slate-600'}`}>Chờ duyệt</button><button onClick={() => setShowAll(true)} className={`rounded-xl px-4 py-2 text-sm font-bold ${showAll ? 'bg-teal-700 text-white' : 'bg-white text-slate-600'}`}>Tất cả ({venues.length})</button></div></header>
    {notice && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">{notice}</div>}
    {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">{error}</div>}
    {editing && <form onSubmit={save} className="grid gap-3 rounded-2xl border border-teal-100 bg-white p-5 shadow-sm sm:grid-cols-2"><h2 className="text-lg font-black sm:col-span-2">Chỉnh sửa thông tin sân</h2><input className={input} required placeholder="Tên sân" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}/><input className={input} required placeholder="Địa chỉ" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })}/><input className={input} placeholder="Môn thể thao" value={form.sportName} onChange={(e) => setForm({ ...form, sportName: e.target.value })}/><input className={input} placeholder="Tỉnh/thành" value={form.provinceName} onChange={(e) => setForm({ ...form, provinceName: e.target.value })}/><input className={input} type="number" min="0" required placeholder="Giá mỗi giờ" value={form.pricePerHour} onChange={(e) => setForm({ ...form, pricePerHour: e.target.value })}/><input className={input} placeholder="Đường dẫn ảnh" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}/><div className="grid gap-3 sm:col-span-2 sm:grid-cols-2"><label className="text-xs font-semibold text-slate-600">Vĩ độ<input className={`${input} mt-1`} type="number" step="any" placeholder="10.7769" value={form.lat ?? ""} onChange={(e) => setForm({ ...form, lat: e.target.value })}/></label><label className="text-xs font-semibold text-slate-600">Kinh độ<input className={`${input} mt-1`} type="number" step="any" placeholder="106.7009" value={form.lng ?? ""} onChange={(e) => setForm({ ...form, lng: e.target.value })}/></label><p className="text-xs text-slate-500 sm:col-span-2">Chỉ duyệt khi đã xác nhận giá, giờ hoạt động và tọa độ thật từ cơ sở.</p></div><input className={`${input} sm:col-span-2`} placeholder="Khung giờ hoạt động" value={form.slots} onChange={(e) => setForm({ ...form, slots: e.target.value })}/><textarea className={`${input} sm:col-span-2`} rows={3} placeholder="Mô tả" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}/><div className="flex gap-2 sm:col-span-2"><button disabled={busy} className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-bold text-white">Lưu thay đổi</button><button type="button" onClick={() => setEditing(null)} className="rounded-xl bg-slate-100 px-5 py-2.5 text-sm font-bold">Hủy</button></div></form>}
    {venues.length === 0 ? <div className="rounded-2xl border border-slate-200 bg-white py-14 text-center text-slate-500">Không có sân nào trong danh sách này.</div> : <div className="grid gap-4 lg:grid-cols-2">{venues.map((v) => <article key={v.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-black text-slate-900">{v.name}</h2><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">{v.status}</span></div><p className="mt-1 text-sm text-slate-500">{v.sportName || 'Thể thao tổng hợp'} · {currency(v.pricePerHour)}/giờ</p><p className="mt-1 text-sm text-slate-500">{v.address} {v.provinceName ? `· ${v.provinceName}` : ''}</p><p className="mt-2 text-xs font-semibold text-slate-400">Chủ sân: {v.ownerName || `Mã ${v.ownerId}`}</p></div></div><div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">{v.status !== 'APPROVED' && <button disabled={busy} onClick={() => approval(v, 'APPROVED')} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white">Duyệt sân</button>}{v.status !== 'REJECTED' && <button disabled={busy} onClick={() => approval(v, 'REJECTED')} className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800">Từ chối</button>}<button onClick={() => {setEditing(v.id); setForm({ ...initialForm, ...v, slots: Array.isArray(v.slots) ? v.slots.join(",") : (v.slots || "") }); window.scrollTo({ top: 0, behavior: 'smooth' });}} className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700">Sửa thông tin</button><button onClick={() => remove(v)} className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">Xóa</button></div></article>)}</div>}
  </div>;
}
