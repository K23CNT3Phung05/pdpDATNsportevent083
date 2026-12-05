import React, { useEffect, useState } from 'react';
import adminApi from '../../services/api';
import AdminBookingsPanel from './AdminBookingsPanel';

const money = (v) => `${Number(v || 0).toLocaleString('vi-VN')}đ`;

export default function AdminManagementPage() {
  const [tab, setTab] = useState('bookings');
  const [bookings, setBookings] = useState([]);
  const [sports, setSports] = useState([]);
  const [products, setProducts] = useState([]);
  const [venues, setVenues] = useState([]);
  const [orders, setOrders] = useState([]);
  const [newsList, setNewsList] = useState([]);

  const emptySport = { name: '', description: '' };
  const emptyProduct = { name: '', category: 'Cầu lông', brand: '', price: 500000, stockQuantity: 10, description: '', imageUrl: '', fulfillmentType: 'DELIVERY', venueId: '' };
  const emptyNews = { title: '', category: 'COMMUNITY', summary: '', content: '', author: '', imageUrl: '' };
  const [sportForm, setSportForm] = useState(emptySport);
  const [productForm, setProductForm] = useState(emptyProduct);
  const [newsForm, setNewsForm] = useState(emptyNews);
  const [editingSportId, setEditingSportId] = useState(null);
  const [editingProductId, setEditingProductId] = useState(null);
  const [editingNewsId, setEditingNewsId] = useState(null);
  const [actionError, setActionError] = useState('');

  const loadAll = async () => {
    const [bRes, sRes, pRes, oRes, nRes, vRes] = await Promise.allSettled([
      adminApi.getAllBookings(),
      adminApi.getSports(),
      adminApi.getProducts(),
      adminApi.getAllOrders(),
      adminApi.getNews(),
      adminApi.getAllVenues(),
    ]);
    if (bRes.status === 'fulfilled') setBookings(bRes.value.data);
    if (sRes.status === 'fulfilled') setSports(sRes.value.data);
    if (pRes.status === 'fulfilled') setProducts(pRes.value.data);
    if (oRes.status === 'fulfilled') setOrders(oRes.value.data);
    if (nRes.status === 'fulfilled') setNewsList(nRes.value.data);
    if (vRes.status === 'fulfilled') setVenues(vRes.value.data);
  };

  useEffect(() => { loadAll(); }, []);

  const handleAddSport = async (e) => {
    e.preventDefault();
    try {
      setActionError('');
      if (editingSportId) await adminApi.updateSport(editingSportId, sportForm);
      else await adminApi.createSport(sportForm);
      setSportForm(emptySport); setEditingSportId(null); await loadAll();
    } catch (err) { setActionError(err?.response?.data?.message || 'Không lưu được môn thể thao.'); }
  };

  const handleAddProduct = async (e) => {
    e.preventDefault();
    try {
      setActionError('');
      const data = { ...productForm, venueId: productForm.venueId ? Number(productForm.venueId) : null, price: Number(productForm.price), stockQuantity: Number(productForm.stockQuantity) };
      if (editingProductId) await adminApi.updateProduct(editingProductId, data);
      else await adminApi.createProduct(data);
      setProductForm(emptyProduct); setEditingProductId(null); await loadAll();
    } catch (err) { setActionError(err?.response?.data?.message || 'Không lưu được sản phẩm.'); }
  };

  const handleAddNews = async (e) => {
    e.preventDefault();
    try {
      setActionError('');
      if (editingNewsId) await adminApi.updateNews(editingNewsId, newsForm);
      else await adminApi.createNews(newsForm);
      setNewsForm(emptyNews); setEditingNewsId(null); await loadAll();
    } catch (err) { setActionError(err?.response?.data?.message || 'Không lưu được bài viết.'); }
  };

  return (
    <div className="space-y-6">
      {actionError && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">{actionError}</div>}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'bookings', label: `Giám sát Đặt sân (${bookings.length})` },
          { id: 'sports', label: `Môn thể thao (${sports.length})` },
          { id: 'shop', label: `Cửa hàng & Đơn hàng (${products.length}/${orders.length})` },
          { id: 'news', label: `Tin tức (${newsList.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition ${
              tab === t.id ? 'bg-green-600 text-white shadow' : 'bg-white border border-gray-200 text-gray-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'bookings' && <AdminBookingsPanel bookings={bookings} refresh={loadAll} />}

      {tab === 'sports' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <form onSubmit={handleAddSport} className="bg-white p-6 rounded-2xl border border-gray-200 space-y-3 h-fit">
            <h2 className="text-lg font-bold">{editingSportId ? 'Cập nhật môn thể thao' : 'Thêm môn thể thao'}</h2>
            <input value={sportForm.name} onChange={(e) => setSportForm({ ...sportForm, name: e.target.value })} placeholder="Tên môn thể thao *" className="w-full px-3 py-2 border rounded-xl text-sm" required />
            <textarea value={sportForm.description} onChange={(e) => setSportForm({ ...sportForm, description: e.target.value })} placeholder="Mô tả..." className="w-full px-3 py-2 border rounded-xl text-sm" rows={3} />
            <button type="submit" className="w-full py-2 bg-green-600 text-white rounded-xl font-bold text-sm">{editingSportId ? 'Lưu thay đổi' : 'Thêm môn'}</button>
            {editingSportId && <button type="button" onClick={() => { setEditingSportId(null); setSportForm(emptySport); }} className="w-full py-2 bg-gray-100 text-gray-700 rounded-xl font-bold text-sm">Hủy sửa</button>}
          </form>
          <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-gray-200 space-y-2">
            <h2 className="text-lg font-bold mb-3">Danh mục môn thể thao</h2>
            {sports.map((s) => (
              <div key={s.id} className="p-3 border rounded-xl flex justify-between items-center">
                <div>
                  <p className="font-bold text-sm">{s.name}</p>
                  <p className="text-xs text-gray-500">{s.description}</p>
                </div>
                <div className="flex gap-2"><button onClick={() => { setEditingSportId(s.id); setSportForm({ name: s.name || '', description: s.description || '' }); }} className="px-3 py-1 bg-emerald-50 text-emerald-800 rounded-lg text-xs font-bold">Sửa</button><button onClick={() => adminApi.deleteSport(s.id).then(loadAll).catch((err) => setActionError(err?.response?.data?.message || 'Không xóa được môn thể thao.'))} className="px-3 py-1 bg-rose-50 text-rose-700 rounded-lg text-xs font-bold">Xóa</button></div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'shop' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <form onSubmit={handleAddProduct} className="bg-white p-6 rounded-2xl border border-gray-200 space-y-3 h-fit">
              <h2 className="text-lg font-bold">{editingProductId ? 'Cập nhật sản phẩm' : 'Thêm sản phẩm Shop'}</h2>
              <input value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} placeholder="Tên sản phẩm *" className="w-full px-3 py-2 border rounded-xl text-sm" required />
              <div className="grid grid-cols-2 gap-2">
                <input value={productForm.category} onChange={(e) => setProductForm({ ...productForm, category: e.target.value })} placeholder="Danh mục" className="px-3 py-2 border rounded-xl text-sm" />
                <input value={productForm.brand} onChange={(e) => setProductForm({ ...productForm, brand: e.target.value })} placeholder="Thương hiệu" className="px-3 py-2 border rounded-xl text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="number" value={productForm.price} onChange={(e) => setProductForm({ ...productForm, price: e.target.value })} placeholder="Giá" className="px-3 py-2 border rounded-xl text-sm" required />
                <input type="number" value={productForm.stockQuantity} onChange={(e) => setProductForm({ ...productForm, stockQuantity: e.target.value })} placeholder="Tồn kho" className="px-3 py-2 border rounded-xl text-sm" required />
              </div>
              <textarea value={productForm.description} onChange={(e) => setProductForm({ ...productForm, description: e.target.value })} placeholder="Mô tả..." className="w-full px-3 py-2 border rounded-xl text-sm" rows={2} />
              <input value={productForm.imageUrl} onChange={(e) => setProductForm({ ...productForm, imageUrl: e.target.value })} placeholder="Đường dẫn ảnh sản phẩm" className="w-full px-3 py-2 border rounded-xl text-sm" />
              <select value={productForm.fulfillmentType} onChange={(e) => setProductForm({ ...productForm, fulfillmentType: e.target.value, venueId: e.target.value === 'ON_SITE' ? productForm.venueId : '' })} className="w-full px-3 py-2 border rounded-xl text-sm">
                <option value="DELIVERY">Giao tận nhà</option>
                <option value="ON_SITE">Nhận tại sân (đồ ăn / nước)</option>
              </select>
              {productForm.fulfillmentType === 'ON_SITE' && <select value={productForm.venueId} onChange={(e) => setProductForm({ ...productForm, venueId: e.target.value })} className="w-full px-3 py-2 border rounded-xl text-sm" required>
                <option value="">Chọn sân đã duyệt</option>
                {venues.filter((venue) => venue.status === 'APPROVED').map((venue) => <option key={venue.id} value={venue.id}>{venue.name}</option>)}
              </select>}
              <button type="submit" className="w-full py-2 bg-green-600 text-white rounded-xl font-bold text-sm">{editingProductId ? 'Lưu thay đổi' : 'Thêm sản phẩm'}</button>
              {editingProductId && <button type="button" onClick={() => { setEditingProductId(null); setProductForm(emptyProduct); }} className="w-full py-2 bg-gray-100 text-gray-700 rounded-xl font-bold text-sm">Hủy sửa</button>}
            </form>
            <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-gray-200 space-y-2">
              <h2 className="text-lg font-bold mb-3">Danh sách sản phẩm</h2>
              {products.map((p) => (
                <div key={p.id} className="p-3 border rounded-xl flex justify-between items-center text-sm">
                  <div>
                    <p className="font-bold">{p.name}</p>
                    <p className="text-xs text-gray-500">{p.category} · {money(p.price)} · Kho: {p.stockQuantity} · {p.fulfillmentType === 'ON_SITE' ? `Tại sân${p.venueName ? `: ${p.venueName}` : ''}` : 'Giao tận nhà'}</p>
                  </div>
                  <div className="flex gap-2"><button onClick={() => { setEditingProductId(p.id); setProductForm({ ...emptyProduct, ...p, venueId: p.venueId ? String(p.venueId) : '' }); }} className="px-3 py-1 bg-emerald-50 text-emerald-800 rounded-lg text-xs font-bold">Sửa</button><button onClick={() => adminApi.deleteProduct(p.id).then(loadAll).catch((err) => setActionError(err?.response?.data?.message || 'Không xóa được sản phẩm.'))} className="px-3 py-1 bg-rose-50 text-rose-700 rounded-lg text-xs font-bold">Xóa</button></div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-gray-200">
            <h2 className="text-lg font-bold mb-3">Đơn hàng cửa hàng</h2>
            {orders.length === 0 ? <p className="text-sm text-gray-400">Chưa có đơn hàng nào.</p> : orders.map((o) => (
                  <div key={o.id} className="p-3 border rounded-xl flex flex-wrap justify-between items-center gap-3 mb-2 text-sm">
                <div>
                  <p className="font-bold">{o.orderCode || o.id} — {o.productName} (x{o.quantity})</p>
                    <p className="text-xs text-gray-500">{o.fulfillmentType === 'ON_SITE' ? `Nhận tại ${o.venueName || o.shippingAddress}` : `Giao đến ${o.shippingAddress} · ${o.phone}`} · {money(o.totalAmount)}</p>
                </div>
                <select value={o.status} onChange={(e) => adminApi.updateOrderStatus(o.id, e.target.value).then(loadAll).catch((err) => setActionError(err?.response?.data?.message || 'Không cập nhật được đơn hàng.'))} className="px-2 py-1 border rounded-lg text-xs font-bold">
                  {(o.fulfillmentType === 'ON_SITE'
                    ? ({ PENDING: ['PENDING', 'READY_FOR_PICKUP', 'CANCELLED'], READY_FOR_PICKUP: ['READY_FOR_PICKUP', 'COMPLETED'], COMPLETED: ['COMPLETED'], CANCELLED: ['CANCELLED'] }[o.status] || [o.status])
                    : ({ PENDING: ['PENDING', 'SHIPPING', 'CANCELLED'], SHIPPING: ['SHIPPING', 'COMPLETED'], COMPLETED: ['COMPLETED'], CANCELLED: ['CANCELLED'] }[o.status] || [o.status])
                  ).map((status) => <option key={status} value={status}>{({ PENDING: 'Chờ xử lý', READY_FOR_PICKUP: 'Sẵn sàng nhận tại sân', SHIPPING: 'Đang giao', COMPLETED: 'Hoàn tất', CANCELLED: 'Đã hủy' })[status] || status}</option>)}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'news' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <form onSubmit={handleAddNews} className="bg-white p-6 rounded-2xl border border-gray-200 space-y-3 h-fit">
            <h2 className="text-lg font-bold">{editingNewsId ? 'Cập nhật bài viết' : 'Đăng bài tin tức'}</h2>
            <input value={newsForm.title} onChange={(e) => setNewsForm({ ...newsForm, title: e.target.value })} placeholder="Tiêu đề *" className="w-full px-3 py-2 border rounded-xl text-sm" required />
            <select value={newsForm.category} onChange={(e) => setNewsForm({ ...newsForm, category: e.target.value })} className="w-full px-3 py-2 border rounded-xl text-sm">
              <option value="TOURNAMENT">Giải đấu</option>
              <option value="TIPS">Mẹo luyện tập</option>
              <option value="COMMUNITY">Cộng đồng</option>
            </select>
            <input value={newsForm.summary} onChange={(e) => setNewsForm({ ...newsForm, summary: e.target.value })} placeholder="Tóm tắt ngắn" className="w-full px-3 py-2 border rounded-xl text-sm" />
            <textarea value={newsForm.content} onChange={(e) => setNewsForm({ ...newsForm, content: e.target.value })} placeholder="Nội dung bài viết *" className="w-full px-3 py-2 border rounded-xl text-sm" rows={4} required />
            <input value={newsForm.author} onChange={(e) => setNewsForm({ ...newsForm, author: e.target.value })} placeholder="Tác giả" className="w-full px-3 py-2 border rounded-xl text-sm" />
            <input value={newsForm.imageUrl} onChange={(e) => setNewsForm({ ...newsForm, imageUrl: e.target.value })} placeholder="Đường dẫn ảnh" className="w-full px-3 py-2 border rounded-xl text-sm" />
            <button type="submit" className="w-full py-2 bg-green-600 text-white rounded-xl font-bold text-sm">{editingNewsId ? 'Lưu thay đổi' : 'Đăng bài'}</button>
            {editingNewsId && <button type="button" onClick={() => { setEditingNewsId(null); setNewsForm(emptyNews); }} className="w-full py-2 bg-gray-100 text-gray-700 rounded-xl font-bold text-sm">Hủy sửa</button>}
          </form>
          <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-gray-200 space-y-2">
            <h2 className="text-lg font-bold mb-3">Danh sách tin tức</h2>
            {newsList.map((n) => (
              <div key={n.id} className="p-3 border rounded-xl flex justify-between items-center text-sm">
                <div>
                  <p className="font-bold">{n.title}</p>
                  <p className="text-xs text-gray-500">{n.category} · {n.date || n.publishedDate}</p>
                </div>
                <div className="flex gap-2"><button onClick={() => { setEditingNewsId(n.id); setNewsForm({ ...emptyNews, title: n.title || '', category: n.category || 'COMMUNITY', summary: n.summary || '', content: n.content || '', author: n.author || '', imageUrl: n.imageUrl || n.image || '' }); }} className="px-3 py-1 bg-emerald-50 text-emerald-800 rounded-lg text-xs font-bold">Sửa</button><button onClick={() => adminApi.deleteNews(n.id).then(loadAll).catch((err) => setActionError(err?.response?.data?.message || 'Không xóa được bài viết.'))} className="px-3 py-1 bg-rose-50 text-rose-700 rounded-lg text-xs font-bold">Xóa</button></div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
