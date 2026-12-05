import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { signOut as signOutSession } from '../../services/api';

const API = import.meta.env.VITE_API_BASE_URL || '/api';
const money = (value) => `${Number(value || 0).toLocaleString('vi-VN')} ₫`;
const freshVenue = () => ({ name: '', address: '', provinceName: '', sportName: 'Bóng đá', pricePerHour: 200000, description: '', imageUrl: '', slots: '', lat: '', lng: '' });
const freshProduct = () => ({ name: '', category: 'Nước uống', brand: 'Quầy sân', price: 15000, stockQuantity: 20, description: '', imageUrl: '', venueId: '', fulfillmentType: 'ON_SITE' });
const labelStatus = { READY_FOR_PICKUP: 'Sẵn sàng nhận tại sân', PENDING: 'Chờ xử lý', APPROVED: 'Đang hoạt động', REJECTED: 'Cần chỉnh sửa', CONFIRMED: 'Đã xác nhận', COMPLETED: 'Hoàn tất', CANCELLED: 'Đã hủy', SUCCESS: 'Đã thanh toán', FAILED: 'Thanh toán lỗi' };
const labelOrderStatus = { PENDING: 'Chờ quầy xử lý', READY_FOR_PICKUP: 'Sẵn sàng nhận tại sân', COMPLETED: 'Khách đã nhận', CANCELLED: 'Đã hủy', SHIPPING: 'Đang giao' };
const ownerVerification = { NOT_SUBMITTED: ['Chưa nộp hồ sơ', 'bg-slate-100 text-slate-700'], PENDING: ['Đang chờ xác minh', 'bg-amber-100 text-amber-800'], VERIFIED: ['Đã xác minh hồ sơ', 'bg-emerald-100 text-emerald-800'], REJECTED: ['Cần bổ sung thông tin', 'bg-rose-100 text-rose-800'] };

export default function OwnerDashboardPage() {
  const navigate = useNavigate();
  const token = localStorage.getItem('token');
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
  const [tab, setTab] = useState('venues');
  const [venues, setVenues] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [sports, setSports] = useState([]);
  const [ownerProfile, setOwnerProfile] = useState({});
  const [businessForm, setBusinessForm] = useState({ businessName: '', businessAddress: '', taxCode: '' });
  const [venueForm, setVenueForm] = useState(freshVenue());
  const [productForm, setProductForm] = useState(freshProduct());
  const [editingVenue, setEditingVenue] = useState(null);
  const [editingProduct, setEditingProduct] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    setError('');
    const requests = [
      fetch(`${API}/venues/my-venues`, { headers }),
      fetch(`${API}/bookings/owner-bookings`, { headers }),
      fetch(`${API}/shop/owner/products`, { headers }),
      fetch(`${API}/shop/owner/orders`, { headers }),
      fetch(`${API}/user/me`, { headers }),
      fetch(`${API}/sports`),
    ];
    try {
      const results = await Promise.all(requests);
      const failed = results.find((response) => !response.ok);
      if (failed) throw new Error(failed.status === 401 || failed.status === 403 ? 'Phiên đăng nhập hoặc quyền chủ sân không hợp lệ.' : 'Không tải được dữ liệu quản lý.');
      const [v, b, p, o, profile, sportList] = await Promise.all(results.map((response) => response.json()));
      setVenues(v); setBookings(b); setProducts(p); setOrders(o);
      setSports(sportList);
      setOwnerProfile(profile);
      setBusinessForm({ businessName: profile.businessName || '', businessAddress: profile.businessAddress || '', taxCode: profile.taxCode || '' });
    } catch (e) { setError(e.message || 'Không thể tải dữ liệu.'); }
    finally { setLoading(false); }
  };

  useEffect(() => { loadData(); }, []);

  const revenue = useMemo(() => bookings.filter((b) => b.status !== 'CANCELLED' && b.paymentStatus === 'SUCCESS').reduce((sum, b) => sum + Number(b.totalPrice || 0), 0), [bookings]);
  const shopRevenue = useMemo(() => orders.filter((o) => !o.bookingId && o.status === 'COMPLETED' && o.paymentStatus === 'SUCCESS').reduce((sum, o) => sum + Number(o.totalAmount || 0), 0), [orders]);

  const saveVenue = async (event) => {
    event.preventDefault(); setError(''); setNotice('');
    try {
      const slots = (venueForm.slots || '').split(/[\n,]+/).map((slot) => slot.trim()).filter(Boolean).join(',');
      const { lat, lng, ...venueFields } = venueForm;
      const response = await fetch(`${API}/venues${editingVenue ? `/${editingVenue}` : ''}`, { method: editingVenue ? 'PUT' : 'POST', headers, body: JSON.stringify({ ...venueFields, latitude: lat === '' ? null : Number(lat), longitude: lng === '' ? null : Number(lng), slots, pricePerHour: Number(venueForm.pricePerHour) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Không lưu được sân.');
      setNotice(data.status === 'PENDING' ? 'Đã lưu thông tin. Sân đang chờ admin duyệt trước khi tiếp tục nhận khách.' : (editingVenue ? 'Đã cập nhật thông tin sân.' : 'Đã gửi sân mới để admin duyệt.')); setVenueForm(freshVenue()); setEditingVenue(null); await loadData();
    } catch (e) { setError(e.message); }
  };

  const saveBusinessProfile = async (event) => {
    event.preventDefault(); setError(''); setNotice('');
    try {
      const response = await fetch(`${API}/user/me`, { method: 'PUT', headers, body: JSON.stringify({
        fullName: ownerProfile.fullName, email: ownerProfile.email, phone: ownerProfile.phone,
        ...businessForm,
      }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Không lưu được hồ sơ kinh doanh.');
      setOwnerProfile(data);
      setBusinessForm({ businessName: data.businessName || '', businessAddress: data.businessAddress || '', taxCode: data.taxCode || '' });
      setNotice(data.ownerVerificationStatus === 'PENDING' ? 'Đã gửi hồ sơ kinh doanh cho quản trị viên xác minh.' : 'Đã cập nhật hồ sơ kinh doanh.');
    } catch (e) { setError(e.message || 'Không lưu được hồ sơ.'); }
  };

  const removeVenue = async (venue) => {
    if (!window.confirm(`Xóa sân “${venue.name}”? Các sân có lịch sử đặt sân sẽ được hệ thống bảo vệ.`)) return;
    try {
      const response = await fetch(`${API}/venues/${venue.id}`, { method: 'DELETE', headers });
      const data = await response.json(); if (!response.ok) throw new Error(data.message || 'Không xóa được sân.');
      setNotice('Đã lưu trữ sân. Lịch sử và hóa đơn cũ vẫn được giữ.'); await loadData();
    } catch (e) { setError(e.message); }
  };

  const saveProduct = async (event) => {
    event.preventDefault(); setError(''); setNotice('');
    try {
      const body = { ...productForm, venueId: Number(productForm.venueId), price: Number(productForm.price), stockQuantity: Number(productForm.stockQuantity) };
      const path = `${API}/shop/owner/products${editingProduct ? `/${editingProduct}` : ''}`;
      const response = await fetch(path, { method: editingProduct ? 'PUT' : 'POST', headers, body: JSON.stringify(body) });
      const data = await response.json(); if (!response.ok) throw new Error(data.message || 'Không lưu được sản phẩm.');
      setNotice(editingProduct ? 'Đã cập nhật mặt hàng.' : 'Đã thêm mặt hàng vào cửa hàng của sân.'); setProductForm(freshProduct()); setEditingProduct(null); await loadData();
    } catch (e) { setError(e.message); }
  };

  const removeProduct = async (product) => {
    if (!window.confirm(`Xóa “${product.name}” khỏi quầy?`)) return;
    try {
      const response = await fetch(`${API}/shop/owner/products/${product.id}`, { method: 'DELETE', headers });
      const data = await response.json(); if (!response.ok) throw new Error(data.message || 'Không xóa được sản phẩm.');
      setNotice('Đã ngừng bán mặt hàng. Lịch sử đơn cũ vẫn được giữ.'); await loadData();
    } catch (e) { setError(e.message); }
  };

  const updateBooking = async (booking, status, paymentStatus) => {
    try {
      const response = await fetch(`${API}/bookings/${booking.id}/status`, { method: 'PUT', headers, body: JSON.stringify({ status, paymentStatus }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.message || 'Không cập nhật được lịch đặt.');
      setNotice('Đã cập nhật lịch đặt sân.'); await loadData();
    } catch (e) { setError(e.message); }
  };

  const updateOrder = async (order, status) => {
    try {
      const response = await fetch(`${API}/shop/owner/orders/${order.id}/status`, { method: 'PUT', headers, body: JSON.stringify({ status }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.message || 'Không cập nhật được đơn hàng.');
      setNotice('Đã cập nhật đơn hàng.'); await loadData();
    } catch (e) { setError(e.message); }
  };

  const confirmOrderPayment = async (order) => {
    try {
      const response = await fetch(`${API}/shop/owner/orders/${order.id}/payment`, { method: 'PUT', headers, body: JSON.stringify({ paymentStatus: 'SUCCESS' }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.message || 'Không xác nhận được thanh toán.');
      setNotice('Đã ghi nhận thanh toán đơn quầy.'); await loadData();
    } catch (e) { setError(e.message); }
  };

  const tabs = [{ id: 'venues', title: 'Sân của tôi' }, { id: 'bookings', title: `Lịch đặt (${bookings.length})` }, { id: 'shop', title: `Quầy đồ ăn & nước (${products.length})` }, { id: 'orders', title: `Đơn quầy (${orders.length})` }, { id: 'profile', title: 'Hồ sơ kinh doanh' }];
  const field = 'w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-50';
  const card = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';

  return <main className="min-h-[75vh] bg-slate-50 px-4 py-8 sm:px-6">
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-r from-teal-800 to-emerald-600 p-6 text-white shadow-lg shadow-teal-900/10 sm:p-8">
        <div><p className="text-xs font-bold uppercase tracking-[.2em] text-teal-100">Khu vực kinh doanh</p><h1 className="mt-2 text-2xl font-black sm:text-3xl">Quản lý sân & quầy tại sân</h1><p className="mt-2 text-sm text-teal-50">Theo dõi sân, lịch đặt và bán đồ ăn, nước uống trong một nơi.</p></div>
        <div className="flex gap-2"><Link to="/" className="rounded-xl bg-white/15 px-4 py-2 text-sm font-bold hover:bg-white/25">Trang chủ</Link><button onClick={async () => { await signOutSession(); navigate('/'); }} className="rounded-xl bg-white px-4 py-2 text-sm font-bold text-teal-800">Đăng xuất</button></div>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[['Sân đang quản lý', venues.length, 'cơ sở'], ['Lịch đặt', bookings.length, 'yêu cầu'], ['Doanh thu đặt sân', money(revenue), 'đã xác nhận thanh toán'], ['Doanh thu quầy', money(shopRevenue), 'đơn quầy đã thu tiền']].map(([label, value, hint]) => <div key={label} className={`${card} transition hover:-translate-y-0.5 hover:shadow-md`}><p className="text-sm font-semibold text-slate-500">{label}</p><p className="mt-2 text-2xl font-black text-slate-900">{value}</p><p className="mt-1 text-xs text-slate-400">{hint}</p></div>)}
      </section>

      <section className={`${card} flex flex-wrap items-center justify-between gap-4`}><div><p className="text-sm font-bold text-slate-700">Hồ sơ cơ sở kinh doanh</p><p className="mt-1 text-sm text-slate-500">{ownerProfile.businessName || 'Chưa khai báo tên cơ sở'} · {ownerProfile.businessAddress || 'Chưa có địa chỉ'}</p>{ownerProfile.ownerVerificationNote && <p className="mt-1 text-xs font-semibold text-rose-700">Ghi chú quản trị: {ownerProfile.ownerVerificationNote}</p>}</div><div className="flex items-center gap-3"><span className={`rounded-full px-3 py-1.5 text-xs font-bold ${ownerVerification[ownerProfile.ownerVerificationStatus]?.[1] || ownerVerification.NOT_SUBMITTED[1]}`}>{ownerVerification[ownerProfile.ownerVerificationStatus]?.[0] || ownerVerification.NOT_SUBMITTED[0]}</span><button onClick={() => setTab('profile')} className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white">Cập nhật hồ sơ</button></div></section>

      {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">✓ {notice}</div>}
      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">{error}</div>}
      <nav className="flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2">{tabs.map((item) => <button key={item.id} onClick={() => setTab(item.id)} className={`shrink-0 rounded-xl px-4 py-2.5 text-sm font-bold transition ${tab === item.id ? 'bg-teal-700 text-white shadow' : 'text-slate-600 hover:bg-slate-100'}`}>{item.title}</button>)}</nav>
      {loading && <p className="py-8 text-center text-sm text-slate-500">Đang tải dữ liệu…</p>}

      {!loading && tab === 'profile' && <section className={`${card} mx-auto max-w-3xl space-y-5`}><div><p className="text-sm font-semibold text-teal-700">Thông tin doanh nghiệp</p><h2 className="mt-1 text-xl font-black text-slate-900">Hồ sơ chủ sân</h2><p className="mt-1 text-sm text-slate-500">Điền thông tin cơ sở để quản trị viên xem xét trước khi hiển thị hồ sơ đối tác.</p></div><div className="grid gap-3 sm:grid-cols-3"><div className="rounded-xl bg-slate-50 p-3"><p className="text-xs font-semibold text-slate-500">Người đại diện</p><p className="mt-1 text-sm font-bold">{ownerProfile.fullName || '—'}</p></div><div className="rounded-xl bg-slate-50 p-3"><p className="text-xs font-semibold text-slate-500">Email tài khoản</p><p className="mt-1 break-all text-sm font-bold">{ownerProfile.email || '—'}</p></div><div className="rounded-xl bg-slate-50 p-3"><p className="text-xs font-semibold text-slate-500">Số điện thoại</p><p className="mt-1 text-sm font-bold">{ownerProfile.phone || 'Chưa cập nhật'}</p></div></div><form onSubmit={saveBusinessProfile} className="space-y-3"><input className={field} required maxLength={150} placeholder="Tên cơ sở / doanh nghiệp *" value={businessForm.businessName} onChange={(e) => setBusinessForm({ ...businessForm, businessName: e.target.value })}/><input className={field} required maxLength={255} placeholder="Địa chỉ kinh doanh *" value={businessForm.businessAddress} onChange={(e) => setBusinessForm({ ...businessForm, businessAddress: e.target.value })}/><input className={field} required maxLength={30} placeholder="Mã số thuế *" value={businessForm.taxCode} onChange={(e) => setBusinessForm({ ...businessForm, taxCode: e.target.value })}/>{ownerProfile.ownerVerificationNote && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{ownerProfile.ownerVerificationNote}</p>}<div className="flex flex-wrap items-center justify-between gap-3"><p className="max-w-xl text-xs leading-5 text-slate-500">Trạng thái hiện tại: <strong>{ownerVerification[ownerProfile.ownerVerificationStatus]?.[0] || ownerVerification.NOT_SUBMITTED[0]}</strong>. Hồ sơ thay đổi sẽ được gửi lại để xem xét.</p><button className="rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white">Gửi hồ sơ xác minh</button></div></form></section>}

      {!loading && tab === 'venues' && <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
        <form onSubmit={saveVenue} className={`${card} h-fit space-y-3`}><h2 className="text-lg font-black text-slate-900">{editingVenue ? 'Chỉnh sửa sân' : 'Thêm sân mới'}</h2><input className={field} required placeholder="Tên sân" value={venueForm.name} onChange={(e) => setVenueForm({ ...venueForm, name: e.target.value })}/><input className={field} required placeholder="Địa chỉ" value={venueForm.address} onChange={(e) => setVenueForm({ ...venueForm, address: e.target.value })}/><div className="grid grid-cols-2 gap-2"><input className={field} placeholder="Tỉnh / thành phố" value={venueForm.provinceName} onChange={(e) => setVenueForm({ ...venueForm, provinceName: e.target.value })}/><select className={field} value={venueForm.sportName} onChange={(e) => setVenueForm({ ...venueForm, sportName: e.target.value })}>{sports.map((s) => <option key={s.id}>{s.name}</option>)}</select></div><input className={field} type="number" min="0" required placeholder="Giá thuê mỗi giờ" value={venueForm.pricePerHour} onChange={(e) => setVenueForm({ ...venueForm, pricePerHour: e.target.value })}/><div className="grid grid-cols-2 gap-2"><label className="text-xs font-semibold text-slate-600">Vĩ độ<input className={`${field} mt-1`} type="number" step="any" placeholder="10.7769" value={venueForm.lat ?? ""} onChange={(e) => setVenueForm({ ...venueForm, lat: e.target.value })}/></label><label className="text-xs font-semibold text-slate-600">Kinh độ<input className={`${field} mt-1`} type="number" step="any" placeholder="106.7009" value={venueForm.lng ?? ""} onChange={(e) => setVenueForm({ ...venueForm, lng: e.target.value })}/></label></div><p className="-mt-2 text-xs text-slate-500">Nhập tọa độ từ Google Maps để khách xem khoảng cách và chỉ đường đúng vị trí.</p><textarea className={field} rows={4} placeholder="Mỗi dòng một khung giờ, ví dụ 06:00 - 07:30&#10;07:30 - 09:00. Xóa dòng để bỏ khung giờ." value={Array.isArray(venueForm.slots) ? venueForm.slots.join('\n') : (venueForm.slots || '').replaceAll(',', '\n')} onChange={(e) => setVenueForm({ ...venueForm, slots: e.target.value })}/><p className="-mt-2 text-xs text-slate-500">Thêm, sửa hoặc xóa từng khung giờ. Để trống nếu tạm ngừng nhận đặt sân.</p><input className={field} placeholder="Đường dẫn ảnh sân" value={venueForm.imageUrl} onChange={(e) => setVenueForm({ ...venueForm, imageUrl: e.target.value })}/><textarea className={field} rows={3} placeholder="Mô tả tiện ích" value={venueForm.description} onChange={(e) => setVenueForm({ ...venueForm, description: e.target.value })}/><div className="flex gap-2"><button className="flex-1 rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white hover:bg-teal-800">{editingVenue ? 'Lưu thay đổi' : 'Gửi sân để duyệt'}</button>{editingVenue && <button type="button" onClick={() => {setEditingVenue(null);setVenueForm(freshVenue());}} className="rounded-xl bg-slate-100 px-4 text-sm font-bold">Hủy</button>}</div><p className="text-xs leading-5 text-slate-500">Sân mới sẽ xuất hiện công khai sau khi admin duyệt.</p></form>
        <div className="space-y-3">{venues.length === 0 ? <div className={`${card} py-12 text-center text-slate-500`}>Chưa có sân. Thêm sân đầu tiên bằng biểu mẫu bên cạnh.</div> : venues.map((v) => <article key={v.id} className={`${card} flex flex-wrap items-center justify-between gap-4 ${v.active === false ? 'opacity-70' : ''}`}><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-black text-slate-900">{v.name}</h3><span className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-bold text-teal-800">{v.active === false ? 'Đã lưu trữ' : labelStatus[v.status] || v.status}</span></div><p className="mt-1 text-sm text-slate-500">{v.sportName} · {v.address} · {Number(v.pricePerHour) > 0 ? `${money(v.pricePerHour)}/giờ` : "Chưa xác minh giá"}</p>{v.rejectionReason && <p className="mt-1 text-xs text-rose-600">Ghi chú: {v.rejectionReason}</p>}</div><div className="flex gap-2"><button onClick={() => {setEditingVenue(v.id); setVenueForm({ ...freshVenue(), ...v, slots: Array.isArray(v.slots) ? v.slots.join("\n") : (v.slots || "") });}} className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700">{v.active === false ? 'Sửa / mở lại' : 'Sửa sân'}</button>{v.active !== false && <button onClick={() => removeVenue(v)} className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">Lưu trữ</button>}</div></article>)}</div>
      </div>}

      {!loading && tab === 'bookings' && <div className={`${card} space-y-3`}><h2 className="text-lg font-black">Lịch khách đặt sân</h2>{bookings.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">Chưa có lịch đặt sân.</p> : bookings.map((b) => <article key={b.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-100 p-4"><div><p className="text-xs font-bold text-teal-700">{b.bookingCode || `#${b.id}`} · {labelStatus[b.status] || b.status}</p><h3 className="mt-1 font-bold text-slate-900">{b.venueName} — {b.customerName}</h3><p className="mt-1 text-sm text-slate-500">{b.customerPhone} · {b.bookingDate} · {b.timeSlot} · Tổng hóa đơn {money(b.totalPrice)} · {labelStatus[b.paymentStatus] || b.paymentStatus}</p>{b.shopOrders?.length > 0 && <p className="mt-1 text-xs text-teal-700">Gồm tại quầy: {b.shopOrders.map((item) => `${item.productName} × ${item.quantity}`).join(', ')} ({money(b.shopTotal)})</p>}</div><div className="flex flex-wrap gap-2">{b.status === 'PENDING' && <><button onClick={() => updateBooking(b,'CONFIRMED',null)} className="rounded-lg bg-teal-700 px-3 py-2 text-xs font-bold text-white">Xác nhận</button><button onClick={() => updateBooking(b,'CANCELLED',null)} className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">Từ chối</button></>}{b.status === 'CONFIRMED' && b.paymentStatus !== 'SUCCESS' && <button onClick={() => updateBooking(b,'CONFIRMED','SUCCESS')} className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">Xác nhận đã thu / nhận chuyển khoản</button>}{b.status === 'CONFIRMED' && b.paymentStatus === 'SUCCESS' && <button onClick={() => updateBooking(b,'COMPLETED','SUCCESS')} className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-800">Hoàn tất</button>}</div></article>)}</div>}

      {!loading && tab === 'shop' && <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
        <form onSubmit={saveProduct} className={`${card} h-fit space-y-3`}><h2 className="text-lg font-black">{editingProduct ? 'Sửa mặt hàng' : 'Thêm mặt hàng vào cửa hàng'}</h2>{venues.filter((v) => v.active !== false).length === 0 ? <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Bạn cần có sân đang hoạt động để kinh doanh mặt hàng.</p> : <><select className={field} required value={productForm.venueId} onChange={(e) => setProductForm({ ...productForm, venueId: e.target.value })}><option value="">Chọn sân kinh doanh</option>{venues.filter((v) => v.active !== false).map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select><input className={field} required placeholder="Tên mặt hàng" value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}/><div className="grid grid-cols-2 gap-2"><select className={field} value={productForm.category} onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}>{['Nước uống','Đồ ăn','Dụng cụ thể thao','Trang phục','Phụ kiện','Dịch vụ'].map((c) => <option key={c}>{c}</option>)}</select><input className={field} placeholder="Thương hiệu" value={productForm.brand} onChange={(e) => setProductForm({ ...productForm, brand: e.target.value })}/></div><select className={field} value={productForm.fulfillmentType} onChange={(e) => setProductForm({ ...productForm, fulfillmentType: e.target.value })}><option value="ON_SITE">Nhận tại sân / quầy</option><option value="DELIVERY">Giao tận nhà</option></select><div className="grid grid-cols-2 gap-2"><input className={field} type="number" min="0" required placeholder="Giá bán" value={productForm.price} onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}/><input className={field} type="number" min="0" required placeholder="Tồn kho" value={productForm.stockQuantity} onChange={(e) => setProductForm({ ...productForm, stockQuantity: e.target.value })}/></div><input className={field} placeholder="Đường dẫn ảnh" value={productForm.imageUrl} onChange={(e) => setProductForm({ ...productForm, imageUrl: e.target.value })}/><textarea className={field} rows={3} placeholder="Mô tả mặt hàng" value={productForm.description} onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}/><div className="flex gap-2"><button disabled={!venues.some((v) => v.active !== false)} className="flex-1 rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{editingProduct ? 'Lưu mặt hàng' : 'Thêm mặt hàng'}</button>{editingProduct && <button type="button" onClick={() => {setEditingProduct(null);setProductForm(freshProduct());}} className="rounded-xl bg-slate-100 px-4 text-sm font-bold">Hủy</button>}</div></>}</form>
        <div className="space-y-3">{products.length === 0 ? <div className={`${card} py-12 text-center text-slate-500`}>Chưa có mặt hàng nào. Thêm đồ ăn, nước uống, dụng cụ hoặc trang phục.</div> : products.map((p) => <article key={p.id} className={`${card} flex flex-wrap items-center justify-between gap-4`}><div><h3 className="font-black text-slate-900">{p.name}</h3><p className="mt-1 text-sm text-slate-500">{p.category} · {money(p.price)} · Còn {p.stockQuantity} · {p.fulfillmentType === 'DELIVERY' ? 'Giao tận nhà' : 'Nhận tại sân'}</p><p className="text-xs text-slate-400">{venues.find((v) => v.id === p.venueId)?.name || 'Sân của tôi'}</p></div><div className="flex gap-2"><button onClick={() => {setEditingProduct(p.id);setProductForm({ ...freshProduct(), ...p, venueId: String(p.venueId || '') });}} className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold">Sửa</button><button onClick={() => removeProduct(p)} className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">Ngừng bán</button></div></article>)}</div>
      </div>}

      {!loading && tab === 'orders' && <div className={`${card} space-y-3`}><h2 className="text-lg font-black">Đơn hàng cửa hàng</h2>{orders.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">Chưa có đơn hàng nào.</p> : orders.map((o) => <article key={o.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-100 p-4"><div><p className="text-xs font-bold text-teal-700">{o.orderCode || `#${o.id}`} · {labelOrderStatus[o.status] || o.status}</p><h3 className="mt-1 font-bold">{o.productName} × {o.quantity}</h3><p className="mt-1 text-sm text-slate-500">{o.fulfillmentType === 'DELIVERY' ? `Giao tới ${o.shippingAddress} · ${o.phone}` : `Nhận tại ${o.venueName || o.shippingAddress}`} · {money(o.totalAmount)} · {o.paymentMethod === 'BANK_TRANSFER' ? 'Chuyển khoản' : 'Tiền mặt'} — {labelStatus[o.paymentStatus] || o.paymentStatus}</p>{o.bookingId && <p className="text-xs text-teal-700">Đơn này thuộc hóa đơn đặt sân #{o.bookingId}</p>}</div><div className="flex flex-wrap gap-2">{!o.bookingId && o.paymentStatus !== 'SUCCESS' && <button onClick={() => confirmOrderPayment(o)} className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">Xác nhận đã nhận tiền</button>}{o.status === 'PENDING' ? <><button onClick={() => updateOrder(o, o.fulfillmentType === 'DELIVERY' ? 'SHIPPING' : 'READY_FOR_PICKUP')} className="rounded-lg bg-teal-700 px-3 py-2 text-xs font-bold text-white">{o.fulfillmentType === 'DELIVERY' ? 'Bàn giao vận chuyển' : 'Báo món đã sẵn sàng'}</button><button onClick={() => updateOrder(o,'CANCELLED')} className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">Hủy đơn</button></> : ['READY_FOR_PICKUP','SHIPPING'].includes(o.status) ? <button onClick={() => updateOrder(o,'COMPLETED')} className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">Xác nhận đã giao/nhận</button> : null}</div></article>)}</div>}
    </div>
  </main>;
}

