import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Download, Eye, FileText, Newspaper, Package, Pencil, Plus, Search, Ticket, Trash2, Trophy, Wallet } from 'lucide-react';
import VoucherSettlements from './VoucherSettlements';
import { Alert, Button, EmptyState, Field, Modal, Skeleton, formatVnd, useToast } from '../../components/ui';
import { http } from '../../services/http';
import { thisMonth, today } from '../../utils/date';
import ImagePicker from '../../components/ImagePicker';
import { PAY_STAGE } from '../owner/ownerShared';

const asList = (v) => (Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : Array.isArray(v?.content) ? v.content : []);
const fmtDate = (d) => (d ? new Date(`${String(d).slice(0, 10)}T00:00:00`).toLocaleDateString('vi-VN') : '—');
const BOOKING_STATUS = { PENDING: ['Chờ xác nhận', 'badge-warn'], CONFIRMED: ['Đã xác nhận', 'badge-info'], COMPLETED: ['Hoàn tất', 'badge-ok'], CANCELLED: ['Đã hủy', 'badge-danger'] };
const PAY_STATUS = { PENDING: 'Chưa thanh toán', SUCCESS: 'Đã thanh toán', FAILED: 'Thanh toán lỗi', REFUNDED: 'Đã hoàn tiền' };
const PAY_METHOD = { CASH: 'Tiền mặt tại sân', BANK_TRANSFER: 'Chuyển khoản', VNPAY: 'VNPAY', MOMO: 'MoMo' };
const ORDER_STATUS = { PENDING: 'Chờ xử lý', READY_FOR_PICKUP: 'Sẵn sàng tại quầy', SHIPPING: 'Đang giao', COMPLETED: 'Hoàn tất', CANCELLED: 'Đã hủy' };
const DELIVERY_NEXT = { PENDING: ['PENDING', 'SHIPPING', 'CANCELLED'], SHIPPING: ['SHIPPING', 'COMPLETED'] };
const NEWS_CATEGORY = { TOURNAMENT: 'Giải đấu', TIPS: 'Mẹo luyện tập', COMMUNITY: 'Cộng đồng' };
const TABS = [['bookings', 'Lịch đặt toàn hệ thống', CalendarDays], ['payments', 'Thanh toán', Wallet], ['vouchers', 'Đối soát voucher', Ticket],['sports', 'Môn thể thao', Trophy], ['shop', 'Cửa hàng hệ thống', Package], ['news', 'Tin tức', Newspaper]];
const EMPTY = {
  sport: { name: '', description: '' },
  product: { name: '', category: 'Cầu lông', brand: '', price: 500000, stockQuantity: 10, description: '', imageUrl: '' },
  news: { title: '', category: 'COMMUNITY', summary: '', content: '', author: '', imageUrl: '' },
};
const csvCell = (value) => {
  const raw = String(value ?? '');
  const safe = /^[\t\r ]*[=+\-@]/.test(raw) ? `'${raw}` : raw; // block spreadsheet formula injection
  return `"${safe.replaceAll('"', '""')}"`;
};

/** Admin "Vận hành": watch bookings across the platform (owners operate them), and keep the shared catalogues. */
export default function AdminManagementPage() {
  const toast = useToast();
  const [tab, setTab] = useState('bookings');
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null); // { kind: 'sport'|'product'|'news', id, values }
  const [confirm, setConfirm] = useState(null); // { title, message, run }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    const [bookings, sports, products, orders, news] = await Promise.all(
      ['/admin/bookings', '/sports', '/shop/products', '/shop/orders', '/news'].map((p) => http.get(p).then(asList).catch(() => [])),
    );
    setData({ bookings, sports, products, orders, news });
  };
  useEffect(() => { load(); }, []);

  const save = async () => {
    const { kind, id, values } = form;
    const base = { sport: '/sports', product: '/shop/products', news: '/news' }[kind];
    const body = kind === 'product'
      ? { ...values, price: Number(values.price), stockQuantity: Number(values.stockQuantity), fulfillmentType: 'DELIVERY', venueId: null }
      : values;
    setBusy(true); setError('');
    try {
      if (id) await http.put(`${base}/${id}`, body); else await http.post(base, body);
      toast.success(id ? 'Đã lưu thay đổi' : 'Đã thêm mới', values.name || values.title);
      setForm(null); await load();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const runConfirm = async () => {
    setBusy(true);
    try { await confirm.run(); toast.success(confirm.done); setConfirm(null); await load(); }
    catch (e) { toast.error('Không thực hiện được', e.message); } finally { setBusy(false); }
  };
  const askDelete = (label, path, name) => setConfirm({ title: `Xóa ${label}?`, message: `"${name}" sẽ bị xóa vĩnh viễn.`, done: `Đã xóa ${label}`, run: () => http.delete(path) });
  const set = (k) => (e) => setForm((f) => ({ ...f, values: { ...f.values, [k]: e.target.value } }));

  const counts = data ? { bookings: data.bookings.length, payments: data.bookings.filter((b) => b.paymentStatus === 'SUCCESS').length + data.orders.filter((o) => o.paymentStatus === 'SUCCESS').length, sports: data.sports.length, shop: data.products.length, news: data.news.length } : {};

  return (
    <div className="stack" style={{ '--stack-gap': '20px', fontFamily: 'var(--font)' }}>
      <div>
        <span className="eyebrow-tag">Vận hành hệ thống</span>
        <h1 className="h2" style={{ marginTop: 6 }}>Vận hành</h1>
        <p className="muted" style={{ fontSize: 14 }}>Theo dõi lịch đặt trên toàn nền tảng và quản lý danh mục dùng chung: môn thể thao, cửa hàng giao tận nhà, tin tức; đối soát tiền voucher SportEvent với chủ sân. Chủ sân tự xác nhận và thu tiền lịch của sân mình.</p>
      </div>

      <div className="segmented" role="tablist" style={{ maxWidth: '100%', overflowX: 'auto', width: 'fit-content' }}>
        {TABS.map(([id, label, Icon]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} style={{ whiteSpace: 'nowrap' }}>
            <Icon size={14} style={{ display: 'inline', verticalAlign: -2 }} /> {label}{data && counts[id] != null ? ` (${counts[id]})` : ''}
          </button>
        ))}
      </div>

      {!data ? <Skeleton height={320} radius={18} /> : (
        <>
          {tab === 'bookings' && <BookingsMonitor bookings={data.bookings} />}
          {tab === 'payments' && <PaymentsMonitor bookings={data.bookings} orders={data.orders} />}
          {tab === 'vouchers' && <VoucherSettlements />}

          {tab === 'sports' && (
            <section className="card card-pad stack" style={{ '--stack-gap': '12px' }}>
              <div className="row-between">
                <h2 className="h3">Danh mục môn thể thao</h2>
                <Button size="sm" icon={Plus} onClick={() => { setError(''); setForm({ kind: 'sport', values: { ...EMPTY.sport } }); }}>Thêm môn</Button>
              </div>
              {data.sports.length === 0 ? <EmptyState icon={Trophy} title="Chưa có môn nào" /> : data.sports.map((s) => (
                <div key={s.id} className="row-between" style={{ padding: '10px 0', borderTop: '1px solid var(--line)' }}>
                  <div style={{ minWidth: 0 }}><strong>{s.name}</strong><div className="muted" style={{ fontSize: 13 }}>{s.description || 'Chưa có mô tả'}</div></div>
                  <div className="row" style={{ '--row-gap': '6px' }}>
                    <Button size="sm" variant="ghost" icon={Pencil} onClick={() => { setError(''); setForm({ kind: 'sport', id: s.id, values: { name: s.name || '', description: s.description || '' } }); }}>Sửa</Button>
                    <Button size="sm" variant="ghost" icon={Trash2} onClick={() => askDelete('môn thể thao', `/sports/${s.id}`, s.name)}>Xóa</Button>
                  </div>
                </div>
              ))}
            </section>
          )}

          {tab === 'shop' && (
            <ShopAdmin
              products={data.products} orders={data.orders}
              onAdd={() => { setError(''); setForm({ kind: 'product', values: { ...EMPTY.product } }); }}
              onEdit={(p) => { setError(''); setForm({ kind: 'product', id: p.id, values: { name: p.name || '', category: p.category || '', brand: p.brand || '', price: p.price || 0, stockQuantity: p.stockQuantity ?? 0, description: p.description || '', imageUrl: p.imageUrl || '' } }); }}
              onDelete={(p) => askDelete('sản phẩm', `/shop/products/${p.id}`, p.name)}
              onOrderStatus={(o, status) => setConfirm({ title: `Chuyển đơn ${o.orderCode || o.id} sang "${ORDER_STATUS[status]}"?`, message: status === 'CANCELLED' ? 'Đơn bị hủy sẽ không thể khôi phục.' : 'Khách sẽ thấy trạng thái mới trong đơn hàng của mình.', done: 'Đã cập nhật đơn hàng', run: () => http.put(`/shop/orders/${o.id}/status`, { status }) })}
            />
          )}

          {tab === 'news' && (
            <section className="card card-pad stack" style={{ '--stack-gap': '12px' }}>
              <div className="row-between">
                <h2 className="h3">Tin tức</h2>
                <Button size="sm" icon={Plus} onClick={() => { setError(''); setForm({ kind: 'news', values: { ...EMPTY.news } }); }}>Đăng bài</Button>
              </div>
              {data.news.length === 0 ? <EmptyState icon={Newspaper} title="Chưa có bài viết" /> : data.news.map((n) => (
                <div key={n.id} className="row-between" style={{ padding: '10px 0', borderTop: '1px solid var(--line)' }}>
                  <div style={{ minWidth: 0 }}>
                    <strong>{n.title}</strong>
                    <div className="muted" style={{ fontSize: 13 }}>{NEWS_CATEGORY[n.category] || n.category} · {fmtDate(n.publishedDate || n.date)}{n.author ? ` · ${n.author}` : ''}</div>
                  </div>
                  <div className="row" style={{ '--row-gap': '6px' }}>
                    <Button size="sm" variant="ghost" icon={Pencil} onClick={() => { setError(''); setForm({ kind: 'news', id: n.id, values: { title: n.title || '', category: n.category || 'COMMUNITY', summary: n.summary || '', content: n.content || '', author: n.author || '', imageUrl: n.imageUrl || n.image || '' } }); }}>Sửa</Button>
                    <Button size="sm" variant="ghost" icon={Trash2} onClick={() => askDelete('bài viết', `/news/${n.id}`, n.title)}>Xóa</Button>
                  </div>
                </div>
              ))}
            </section>
          )}
        </>
      )}

      <Modal open={!!form} onClose={() => setForm(null)} size="lg"
        title={form ? `${form.id ? 'Sửa' : 'Thêm'} ${{ sport: 'môn thể thao', product: 'sản phẩm giao tận nhà', news: 'bài viết' }[form.kind]}` : ''}
        footer={<><Button variant="ghost" onClick={() => setForm(null)}>Hủy</Button><Button loading={busy} onClick={save}>{form?.id ? 'Lưu thay đổi' : 'Thêm'}</Button></>}>
        {form && (
          <div className="stack" style={{ '--stack-gap': '12px' }}>
            {form.kind === 'sport' && <>
              <Field label="Tên môn *"><input className="control" value={form.values.name} onChange={set('name')} maxLength={80} /></Field>
              <Field label="Mô tả"><textarea className="control" rows={3} value={form.values.description} onChange={set('description')} /></Field>
            </>}
            {form.kind === 'product' && <>
              <Alert tone="info">Sản phẩm của hệ thống được giao tận nhà. Đồ bán tại quầy do chủ sân tự đăng trong trang quản lý sân.</Alert>
              <Field label="Tên sản phẩm *"><input className="control" value={form.values.name} onChange={set('name')} /></Field>
              <div className="form-grid-2">
                <Field label="Danh mục"><input className="control" value={form.values.category} onChange={set('category')} /></Field>
                <Field label="Thương hiệu"><input className="control" value={form.values.brand} onChange={set('brand')} /></Field>
                <Field label="Giá (đ) *"><input className="control" type="number" min="0" step="1000" value={form.values.price} onChange={set('price')} /></Field>
                <Field label="Tồn kho *"><input className="control" type="number" min="0" value={form.values.stockQuantity} onChange={set('stockQuantity')} /></Field>
              </div>
              <Field label="Ảnh sản phẩm">
                <ImagePicker value={form.values.imageUrl} label="ảnh sản phẩm" groups={['gear', 'drink', 'food']} onChange={(url) => setForm((f) => ({ ...f, values: { ...f.values, imageUrl: url } }))} />
              </Field>
              <Field label="Mô tả"><textarea className="control" rows={2} value={form.values.description} onChange={set('description')} /></Field>
            </>}
            {form.kind === 'news' && <>
              <Field label="Tiêu đề *"><input className="control" value={form.values.title} onChange={set('title')} /></Field>
              <div className="form-grid-2">
                <Field label="Chuyên mục"><select className="control" value={form.values.category} onChange={set('category')}>{Object.entries(NEWS_CATEGORY).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
                <Field label="Tác giả"><input className="control" value={form.values.author} onChange={set('author')} placeholder="Ban Biên Tập SportEvent" /></Field>
              </div>
              <Field label="Tóm tắt"><input className="control" value={form.values.summary} onChange={set('summary')} /></Field>
              <Field label="Nội dung *"><textarea className="control" rows={6} value={form.values.content} onChange={set('content')} /></Field>
              <Field label="Ảnh bài viết">
                <ImagePicker value={form.values.imageUrl} label="ảnh bài viết" groups={['event', 'venue']} onChange={(url) => setForm((f) => ({ ...f, values: { ...f.values, imageUrl: url } }))} />
              </Field>
            </>}
            {error && <Alert tone="danger">{error}</Alert>}
          </div>
        )}
      </Modal>

      <Modal open={!!confirm} onClose={() => setConfirm(null)} title={confirm?.title || ''}
        footer={<><Button variant="ghost" onClick={() => setConfirm(null)}>Quay lại</Button><Button variant="danger" loading={busy} onClick={runConfirm}>Đồng ý</Button></>}>
        <p className="muted" style={{ fontSize: 14 }}>{confirm?.message}</p>
      </Modal>
    </div>
  );
}

/** Read-only monitor: filter, export and inspect any booking. Owners confirm and collect payment themselves. */
/** Every recorded payment on the platform: court bookings and shop orders, by method and month, with a CSV export. */
function PaymentsMonitor({ bookings, orders }) {
  const [month, setMonth] = useState(thisMonth());
  const [method, setMethod] = useState('ALL');
  const rows = useMemo(() => [
    ...bookings.filter((b) => b.paymentStatus === 'SUCCESS' && b.status !== 'CANCELLED').map((b) => ({
      key: `b${b.id}`, code: b.bookingCode, kind: 'Tiền sân', who: b.customerName, where: b.venueName, day: String(b.bookingDate), amount: Number(b.totalPrice || 0), method: b.paymentMethod,
    })),
    ...orders.filter((o) => o.paymentStatus === 'SUCCESS' && o.status !== 'CANCELLED').map((o) => ({
      key: `o${o.id}`, code: o.orderCode, kind: o.fulfillmentType === 'ON_SITE' ? 'Quầy tại sân' : 'Cửa hàng', who: o.phone || '—', where: o.venueName || 'Giao tận nhà', day: String(o.createdAt || '').slice(0, 10), amount: Number(o.totalAmount || 0), method: o.paymentMethod,
    })),
  ].filter((r) => (!month || r.day.startsWith(month)) && (method === 'ALL' || r.method === method)).sort((a, b) => b.day.localeCompare(a.day)), [bookings, orders, month, method]);
  const total = rows.reduce((s, r) => s + r.amount, 0);
  const byMethod = Object.entries(rows.reduce((m, r) => ({ ...m, [r.method || 'KHÁC']: (m[r.method || 'KHÁC'] || 0) + r.amount }), {}));
  const unpaid = bookings.filter((b) => b.paymentStatus !== 'SUCCESS' && b.status === 'CONFIRMED' && (!month || String(b.bookingDate).startsWith(month)));
  const exportCsv = () => {
    const csv = '﻿' + [['Mã', 'Loại', 'Người trả', 'Nơi', 'Ngày', 'Số tiền', 'Phương thức'], ...rows.map((r) => [r.code, r.kind, r.who, r.where, r.day, r.amount, PAY_METHOD[r.method] || r.method])].map((r) => r.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `thanh-toan-${month || 'tat-ca'}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <div className="stack" style={{ '--stack-gap': '14px' }}>
      <div className="row" style={{ '--row-gap': '10px', flexWrap: 'wrap' }}>
        <input type="month" className="control" style={{ width: 220 }} value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Tháng" />
        <select className="control" style={{ width: 190 }} value={method} onChange={(e) => setMethod(e.target.value)} aria-label="Phương thức">
          <option value="ALL">Mọi phương thức</option>
          {Object.entries(PAY_METHOD).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <Button variant="soft" size="sm" icon={Download} onClick={exportCsv} disabled={!rows.length}>Xuất CSV</Button>
      </div>
      <div className="stat-grid">
        <div className="stat-tile tone-ok"><small>Tổng giao dịch thành công</small><strong>{formatVnd(total)}</strong></div>
        <div className="stat-tile"><small>Số giao dịch</small><strong>{rows.length}</strong></div>
        {byMethod.map(([m, v]) => <div key={m} className="stat-tile"><small>{PAY_METHOD[m] || m}</small><strong>{formatVnd(v)}</strong></div>)}
        <div className={`stat-tile${unpaid.length ? ' tone-warn' : ''}`}><small>Lịch đã xác nhận chưa thu</small><strong>{unpaid.length}</strong></div>
      </div>
      <section className="card" style={{ overflow: 'hidden' }}>
        {rows.length === 0 ? <div className="card-pad"><EmptyState icon={Wallet} title="Không có giao dịch">Thử chọn tháng khác.</EmptyState></div> : (
          <div className="table-wrap"><table className="table table-wide">
            <thead><tr><th>Mã</th><th>Loại</th><th>Người trả</th><th>Nơi</th><th>Ngày</th><th>Phương thức</th><th style={{ textAlign: 'right' }}>Số tiền</th></tr></thead>
            <tbody>{rows.slice(0, 200).map((r) => (
              <tr key={r.key}><td>{r.code}</td><td>{r.kind}</td><td>{r.who}</td><td>{r.where}</td><td>{fmtDate(r.day)}</td><td>{PAY_METHOD[r.method] || r.method}</td><td style={{ textAlign: 'right' }}><strong>{formatVnd(r.amount)}</strong></td></tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
      <p className="muted" style={{ fontSize: 12.5 }}>Giao dịch tiền mặt/chuyển khoản do chủ sân xác nhận đã thu; cổng thanh toán trực tuyến (VNPay/MoMo) chưa tích hợp ở bản demo.</p>
    </div>
  );
}

function BookingsMonitor({ bookings }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('ALL');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [selected, setSelected] = useState(null);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bookings.filter((b) => (status === 'ALL' || b.status === status)
      && (!from || b.bookingDate >= from) && (!to || b.bookingDate <= to)
      && (!q || [b.bookingCode, b.customerName, b.customerPhone, b.customerEmail, b.venueName].some((s) => String(s || '').toLowerCase().includes(q))))
      .sort((a, b) => `${b.bookingDate}${b.startTime}`.localeCompare(`${a.bookingDate}${a.startTime}`));
  }, [bookings, query, status, from, to]);
  const live = shown.filter((b) => b.status !== 'CANCELLED');
  const stats = {
    pending: shown.filter((b) => b.status === 'PENDING').length,
    paid: live.filter((b) => b.paymentStatus === 'SUCCESS').reduce((s, b) => s + Number(b.totalPrice || 0), 0),
    unpaid: live.filter((b) => b.paymentStatus !== 'SUCCESS').reduce((s, b) => s + Number(b.totalPrice || 0), 0),
  };

  const exportCsv = () => {
    const head = ['Mã đặt', 'Sân', 'Khách hàng', 'Điện thoại', 'Ngày', 'Khung giờ', 'Giá gốc', 'Giảm voucher', 'Tổng tiền', 'Phương thức', 'Thanh toán', 'Trạng thái', 'Lý do hủy'];
    const rows = shown.map((b) => [b.bookingCode, b.venueName, b.customerName, b.customerPhone, b.bookingDate, b.timeSlot, b.basePrice, b.discountAmount, b.totalPrice,
      PAY_METHOD[b.paymentMethod] || b.paymentMethod, PAY_STATUS[b.paymentStatus] || b.paymentStatus, BOOKING_STATUS[b.status]?.[0] || b.status, b.cancelReason]);
    const csv = '﻿' + [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `lich-dat-san-${today()}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="stack" style={{ '--stack-gap': '14px' }}>
      <div className="stat-grid">
        <div className="stat-tile"><small>Lịch theo bộ lọc</small><strong>{shown.length}</strong></div>
        <div className={`stat-tile${stats.pending ? ' tone-warn' : ''}`}><small>Chờ chủ sân xác nhận</small><strong>{stats.pending}</strong></div>
        <div className="stat-tile tone-ok"><small>Đã thanh toán</small><strong>{formatVnd(stats.paid)}</strong></div>
        <div className="stat-tile"><small>Chưa thanh toán</small><strong>{formatVnd(stats.unpaid)}</strong></div>
      </div>

      <div className="card card-pad stack" style={{ '--stack-gap': '10px' }}>
        <div className="row" style={{ '--row-gap': '10px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div className="control-wrap" style={{ flex: '1 1 260px' }}>
            <Search size={17} /><input className="control" placeholder="Mã đặt, khách, số điện thoại, sân..." value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Tìm lịch đặt" />
          </div>
          <Field label="Từ ngày"><input className="control" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="Đến ngày"><input className="control" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
          <Button variant="soft" icon={Download} onClick={exportCsv} disabled={!shown.length}>Xuất Excel</Button>
          <Button variant="ghost" icon={FileText} onClick={() => window.print()}>In</Button>
        </div>
        <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
          {[['ALL', 'Tất cả'], ...Object.entries(BOOKING_STATUS).map(([k, [l]]) => [k, l])].map(([k, l]) => (
            <button key={k} type="button" className="chip" aria-pressed={status === k} onClick={() => setStatus(k)}>{l}</button>
          ))}
          {(query || from || to || status !== 'ALL') && <button type="button" className="chip" onClick={() => { setQuery(''); setFrom(''); setTo(''); setStatus('ALL'); }}>Xóa bộ lọc</button>}
        </div>
      </div>

      {shown.length === 0 ? <div className="card card-pad"><EmptyState icon={CalendarDays} title="Không có lịch đặt khớp bộ lọc" /></div> : (
        <div className="card table-wrap">
          <table className="table table-wide">
            <thead><tr><th>Mã đặt</th><th>Sân / khách</th><th>Ngày & giờ</th><th>Thanh toán</th><th style={{ textAlign: 'right' }}>Tổng tiền</th><th>Trạng thái</th><th /></tr></thead>
            <tbody>
              {shown.map((b) => {
                const [label, tone] = BOOKING_STATUS[b.status] || [b.status, ''];
                return (
                  <tr key={b.id}>
                    <td><strong style={{ color: 'var(--brand-700)' }}>{b.bookingCode || `#${b.id}`}</strong></td>
                    <td><strong>{b.venueName}</strong><div className="muted" style={{ fontSize: 12.5 }}>{b.customerName} · {b.customerPhone}</div></td>
                    <td>{fmtDate(b.bookingDate)}<div className="muted" style={{ fontSize: 12.5 }}>{b.timeSlot}{b.courtName ? ` · ${b.courtName}` : ''}</div></td>
                    <td>{PAY_METHOD[b.paymentMethod] || b.paymentMethod || '—'}<div className="muted" style={{ fontSize: 12.5 }}>{PAY_STAGE[b.paymentStage]?.[0] || PAY_STATUS[b.paymentStatus] || b.paymentStatus}</div></td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{formatVnd(b.totalPrice)}</td>
                    <td><span className={`badge ${tone}`}>{label}</span></td>
                    <td><Button size="sm" variant="ghost" icon={Eye} onClick={() => setSelected(b)}>Chi tiết</Button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!selected} onClose={() => setSelected(null)} size="lg" title={selected ? `Lịch ${selected.bookingCode || `#${selected.id}`}` : ''}
        footer={<Button variant="ghost" onClick={() => setSelected(null)}>Đóng</Button>}>
        {selected && (
          <div className="stack" style={{ '--stack-gap': '12px' }}>
            <div className="form-grid-2">
              {[['Sân', selected.venueName], ['Địa chỉ', selected.venueAddress], ['Khách hàng', selected.customerName], ['Liên hệ', [selected.customerPhone, selected.customerEmail].filter(Boolean).join(' · ')],
                ['Ngày chơi', fmtDate(selected.bookingDate)], ['Khung giờ', [selected.timeSlot, selected.courtName].filter(Boolean).join(' · ')], ['Phương thức', PAY_METHOD[selected.paymentMethod] || selected.paymentMethod], ['Thanh toán', PAY_STATUS[selected.paymentStatus] || selected.paymentStatus],
                ...(PAY_STAGE[selected.paymentStage] ? [['Tiền cọc / hoàn', [PAY_STAGE[selected.paymentStage][0], Number(selected.depositAmount) > 0 ? `cọc ${formatVnd(selected.depositAmount)}` : '', Number(selected.paidAmount) > 0 ? `đã nhận ${formatVnd(selected.paidAmount)}` : '', Number(selected.refundAmount) > 0 ? `hoàn ${formatVnd(selected.refundAmount)}` : ''].filter(Boolean).join(' · ')]] : [])]
                .map(([k, v]) => <div key={k}><small className="muted">{k}</small><div style={{ fontWeight: 600 }}>{v || '—'}</div></div>)}
            </div>
            <div className="price-lines">
              {selected.basePrice != null && <div className="row-between"><span>Giá gốc</span><span>{formatVnd(selected.basePrice)}</span></div>}
              {selected.priceRulesNote && <div className="row-between"><span>Điều chỉnh khung giờ</span><span>{selected.priceRulesNote}</span></div>}
              {Number(selected.discountAmount) > 0 && <div className="row-between"><span>Voucher {selected.voucherCode}</span><span>−{formatVnd(selected.discountAmount)}</span></div>}
              <div className="row-between is-total"><span>Tổng</span><span>{formatVnd(selected.totalPrice)}</span></div>
            </div>
            {selected.note && <Alert tone="info">Ghi chú của khách: {selected.note}</Alert>}
            {selected.cancelReason && <Alert tone="danger">Lý do hủy: {selected.cancelReason}</Alert>}
            <p className="muted" style={{ fontSize: 13 }}>Chủ sân xác nhận, thu tiền và hoàn tất lịch này. Khi có khiếu nại, admin liên hệ chủ sân hoặc tạm ẩn sân vi phạm ở mục Sân thể thao.</p>
          </div>
        )}
      </Modal>
    </div>
  );
}

/** Platform shop: admin runs the home-delivery catalogue and its orders; on-site items belong to owners. */
function ShopAdmin({ products, orders, onAdd, onEdit, onDelete, onOrderStatus }) {
  const [scope, setScope] = useState('DELIVERY');
  const list = products.filter((p) => (scope === 'DELIVERY' ? p.fulfillmentType !== 'ON_SITE' : p.fulfillmentType === 'ON_SITE'));
  const delivery = orders.filter((o) => o.fulfillmentType !== 'ON_SITE').sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const onSite = orders.length - delivery.length;

  return (
    <div className="stack" style={{ '--stack-gap': '16px' }}>
      <section className="card card-pad stack" style={{ '--stack-gap': '12px' }}>
        <div className="row-between" style={{ flexWrap: 'wrap' }}>
          <div className="segmented">
            <button type="button" aria-pressed={scope === 'DELIVERY'} onClick={() => setScope('DELIVERY')}>Giao tận nhà (hệ thống)</button>
            <button type="button" aria-pressed={scope === 'ON_SITE'} onClick={() => setScope('ON_SITE')}>Bán tại quầy (chủ sân)</button>
          </div>
          {scope === 'DELIVERY' && <Button size="sm" icon={Plus} onClick={onAdd}>Thêm sản phẩm</Button>}
        </div>
        {scope === 'ON_SITE' && <p className="muted" style={{ fontSize: 13 }}>Chủ sân tự quản lý đồ bán tại quầy. Admin chỉ gỡ sản phẩm vi phạm.</p>}
        {list.length === 0 ? <EmptyState icon={Package} title="Chưa có sản phẩm" /> : list.map((p) => (
          <div key={p.id} className="row-between" style={{ padding: '10px 0', borderTop: '1px solid var(--line)' }}>
            <div className="row" style={{ '--row-gap': '12px', minWidth: 0 }}>
              {p.imageUrl ? <img src={p.imageUrl} alt="" style={{ width: 48, height: 48, flexShrink: 0, borderRadius: 10, objectFit: 'cover' }} onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} /> : null}
              <div style={{ minWidth: 0 }}>
                <strong>{p.name}</strong>
                <div className="muted" style={{ fontSize: 13 }}>
                  {[p.category, p.brand].filter(Boolean).join(' · ')} · {formatVnd(p.price)} · {Number(p.stockQuantity) > 0 ? `Còn ${p.stockQuantity}` : <span style={{ color: 'var(--danger)' }}>Hết hàng</span>}
                  {p.venueName ? ` · ${p.venueName}` : ''}
                </div>
              </div>
            </div>
            <div className="row" style={{ '--row-gap': '6px' }}>
              {scope === 'DELIVERY' && <Button size="sm" variant="ghost" icon={Pencil} onClick={() => onEdit(p)}>Sửa</Button>}
              <Button size="sm" variant="ghost" icon={Trash2} onClick={() => onDelete(p)}>{scope === 'DELIVERY' ? 'Xóa' : 'Gỡ'}</Button>
            </div>
          </div>
        ))}
      </section>

      <section className="card card-pad stack" style={{ '--stack-gap': '10px' }}>
        <div className="row-between"><h2 className="h3">Đơn giao tận nhà</h2>{onSite > 0 && <small className="muted">{onSite} đơn nhận tại quầy do chủ sân xử lý</small>}</div>
        {delivery.length === 0 ? <EmptyState icon={Package} title="Chưa có đơn giao tận nhà" /> : delivery.map((o) => {
          const next = DELIVERY_NEXT[o.status];
          return (
            <div key={o.id} className="row-between" style={{ padding: '10px 0', borderTop: '1px solid var(--line)', flexWrap: 'wrap' }}>
              <div style={{ minWidth: 0 }}>
                <strong>{o.orderCode || `#${o.id}`}</strong> · {o.productName} × {o.quantity}
                <div className="muted" style={{ fontSize: 13 }}>Giao đến {o.shippingAddress || '—'} · {o.phone} · {formatVnd(o.totalAmount)} · {PAY_METHOD[o.paymentMethod] || o.paymentMethod} ({PAY_STATUS[o.paymentStatus] || o.paymentStatus})</div>
              </div>
              {next ? (
                <select className="control" style={{ width: 'auto', minHeight: 38 }} value={o.status} onChange={(e) => e.target.value !== o.status && onOrderStatus(o, e.target.value)} aria-label="Trạng thái đơn">
                  {next.map((s) => <option key={s} value={s}>{ORDER_STATUS[s]}</option>)}
                </select>
              ) : <span className={`badge ${o.status === 'COMPLETED' ? 'badge-ok' : o.status === 'CANCELLED' ? 'badge-danger' : ''}`}>{ORDER_STATUS[o.status] || o.status}</span>}
            </div>
          );
        })}
      </section>
    </div>
  );
}
