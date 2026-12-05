import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Download, FileText, Search, X, RefreshCw, Eye, Check, Ban, CreditCard } from 'lucide-react';
import adminApi from '../../services/api';

const statusLabel = { PENDING: 'Chờ xác nhận', CONFIRMED: 'Đã xác nhận', COMPLETED: 'Hoàn tất', CANCELLED: 'Đã hủy' };
const paymentLabel = { PENDING: 'Chờ thanh toán', SUCCESS: 'Đã thanh toán', FAILED: 'Thanh toán lỗi' };
const money = (value) => `${Number(value || 0).toLocaleString('vi-VN')} ₫`;
const dateLabel = (value) => value ? new Date(`${value}T00:00:00`).toLocaleDateString('vi-VN') : '—';
const dateKey = (year, month, day) => `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
const csvCell = (value) => {
  const raw = String(value ?? '');
  const safe = typeof value === 'string' && /^[\t\r ]*[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
};

export default function AdminBookingsPanel({ bookings = [], refresh }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [view, setView] = useState('list');
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('vi');
    return bookings.filter((booking) => {
      const searchable = [booking.bookingCode, booking.customerName, booking.customerPhone, booking.customerEmail, booking.venueName, booking.venueAddress]
        .filter(Boolean).join(' ').toLocaleLowerCase('vi');
      return (!needle || searchable.includes(needle))
        && (statusFilter === 'ALL' || booking.status === statusFilter)
        && (!fromDate || booking.bookingDate >= fromDate)
        && (!toDate || booking.bookingDate <= toDate);
    }).sort((a, b) => `${b.bookingDate || ''}${b.startTime || ''}`.localeCompare(`${a.bookingDate || ''}${a.startTime || ''}`));
  }, [bookings, query, statusFilter, fromDate, toDate]);

  const stats = useMemo(() => ({
    total: filtered.length,
    pending: filtered.filter((booking) => booking.status === 'PENDING').length,
    confirmed: filtered.filter((booking) => booking.status === 'CONFIRMED').length,
    collected: filtered.filter((booking) => booking.paymentStatus === 'SUCCESS').reduce((sum, booking) => sum + Number(booking.totalPrice || 0), 0),
  }), [filtered]);

  const calendar = useMemo(() => {
    const year = month.getFullYear();
    const monthIndex = month.getMonth();
    const totalDays = new Date(year, monthIndex + 1, 0).getDate();
    const offset = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
    return [...Array(offset).fill(null), ...Array.from({ length: totalDays }, (_, index) => index + 1)];
  }, [month]);

  const monthBookings = useMemo(() => filtered.reduce((byDate, booking) => {
    if (booking.bookingDate?.startsWith(`${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`)) {
      byDate[booking.bookingDate] = [...(byDate[booking.bookingDate] || []), booking];
    }
    return byDate;
  }, {}), [filtered, month]);

  const exportCsv = () => {
    const headers = ['Mã đặt', 'Sân', 'Địa chỉ', 'Khách hàng', 'Điện thoại', 'Email', 'Ngày', 'Khung giờ', 'Tổng tiền', 'Thanh toán', 'Trạng thái đơn', 'Ghi chú'];
    const rows = filtered.map((booking) => [booking.bookingCode, booking.venueName, booking.venueAddress, booking.customerName, booking.customerPhone, booking.customerEmail, booking.bookingDate, booking.timeSlot, booking.totalPrice, booking.paymentMethod, booking.status, booking.note]);
    const csv = '\uFEFF' + [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `sportevent-dat-san-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const updateBooking = async (booking, status, paymentStatus = null) => {
    setBusy(true); setError('');
    try {
      const { data } = await adminApi.updateBookingStatus(booking.id, { status, paymentStatus });
      setSelected(data);
      await refresh?.();
    } catch (e) {
      setError(e?.response?.data?.message || 'Không cập nhật được đơn đặt sân.');
    } finally {
      setBusy(false);
    }
  };

  const monthName = month.toLocaleDateString('vi-VN', { month: 'long', year: 'numeric' });

  return <section id="admin-bookings-print" className="space-y-5">
    <style>{`.print-only{display:none}@media print {body *{visibility:hidden!important}#admin-bookings-print,#admin-bookings-print *{visibility:visible!important}#admin-bookings-print{position:absolute;left:0;top:0;width:100%;padding:0!important}#admin-bookings-print .admin-no-print{display:none!important}#admin-bookings-print .print-table{display:none!important}#admin-bookings-print .print-only{display:block!important}#admin-bookings-print table{font-size:10px}#admin-bookings-print th,#admin-bookings-print td{padding:6px!important}.admin-print-title{display:block!important}}`}</style>
    <div className="flex flex-wrap items-end justify-between gap-4 rounded-3xl bg-gradient-to-r from-violet-700 via-indigo-600 to-blue-600 p-6 text-white shadow-lg">
      <div><p className="text-sm font-semibold text-white/75">Vận hành & chăm sóc khách</p><h2 className="mt-1 text-2xl font-black">Quản lý đặt sân</h2><p className="mt-1 text-sm text-white/80">Lọc lịch, theo dõi thu tiền và phản hồi từng đơn trong một màn hình.</p></div>
      <div className="admin-no-print flex flex-wrap gap-2"><button onClick={refresh} className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-3 py-2 text-sm font-bold hover:bg-white/25"><RefreshCw size={16}/> Làm mới</button><button onClick={exportCsv} className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-3 py-2 text-sm font-bold text-emerald-950 hover:bg-emerald-300"><Download size={16}/> Excel / CSV</button><button onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm font-bold text-indigo-700 hover:bg-indigo-50"><FileText size={16}/> In / Lưu PDF</button></div>
    </div>

    <h1 className="admin-print-title hidden text-xl font-bold text-slate-900">Báo cáo lịch đặt sân · {new Date().toLocaleDateString('vi-VN')}</h1>
    {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800">{error}</div>}

    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {[['Đơn theo bộ lọc', stats.total, 'bg-indigo-50 text-indigo-800'], ['Chờ xác nhận', stats.pending, 'bg-amber-50 text-amber-800'], ['Đã xác nhận', stats.confirmed, 'bg-emerald-50 text-emerald-800'], ['Đã thu', money(stats.collected), 'bg-sky-50 text-sky-800']].map(([label, value, color]) => <article key={label} className={`rounded-2xl border border-white p-4 shadow-sm ${color}`}><p className="text-xs font-bold opacity-75">{label}</p><p className="mt-2 text-2xl font-black">{value}</p></article>)}
    </div>

    <div className="admin-no-print space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="grid gap-3 lg:grid-cols-[minmax(230px,1fr)_190px_170px_170px_auto]">
        <label className="relative"><Search size={17} className="absolute left-3 top-3 text-slate-400"/><input className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-indigo-500" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm mã đặt, tên khách, số điện thoại, sân"/></label>
        <select className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="ALL">Tất cả trạng thái</option><option value="PENDING">Chờ xác nhận</option><option value="CONFIRMED">Đã xác nhận</option><option value="COMPLETED">Hoàn tất</option><option value="CANCELLED">Đã hủy</option></select>
        <label className="text-xs font-semibold text-slate-500">Từ ngày<input className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)}/></label>
        <label className="text-xs font-semibold text-slate-500">Đến ngày<input className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-800" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)}/></label>
        <div className="flex rounded-xl bg-slate-100 p-1"><button onClick={() => setView('list')} className={`rounded-lg px-3 py-2 text-sm font-bold ${view === 'list' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500'}`}>Danh sách</button><button onClick={() => setView('calendar')} className={`inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-bold ${view === 'calendar' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500'}`}><CalendarDays size={15}/> Lịch</button></div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500"><span>Đang hiển thị {filtered.length} / {bookings.length} đơn</span><button onClick={() => { setQuery(''); setStatusFilter('ALL'); setFromDate(''); setToDate(''); }} className="font-bold text-indigo-700 hover:underline">Xóa bộ lọc</button></div>
    </div>

    <div className="print-only"><table className="w-full border-collapse text-left text-sm"><thead><tr><th>Mã đặt</th><th>Sân</th><th>Khách</th><th>Ngày / giờ</th><th>Thanh toán</th><th>Tổng tiền</th><th>Trạng thái</th></tr></thead><tbody>{filtered.map((booking) => <tr key={booking.id}><td>{booking.bookingCode || booking.id}</td><td>{booking.venueName}</td><td>{booking.customerName} · {booking.customerPhone}</td><td>{dateLabel(booking.bookingDate)} · {booking.timeSlot}</td><td>{paymentLabel[booking.paymentStatus] || booking.paymentStatus}</td><td>{money(booking.totalPrice)}</td><td>{statusLabel[booking.status] || booking.status}</td></tr>)}</tbody></table></div>

    {view === 'list' ? <div className="print-table overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {filtered.length === 0 ? <div className="py-16 text-center text-sm text-slate-500">Không có đơn đặt nào khớp điều kiện lọc.</div> : <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Mã đặt</th><th className="px-4 py-3">Sân / Khách</th><th className="px-4 py-3">Ngày & giờ</th><th className="px-4 py-3">Thanh toán</th><th className="px-4 py-3">Tổng tiền</th><th className="px-4 py-3">Trạng thái</th><th className="admin-no-print px-4 py-3">Chi tiết</th></tr></thead><tbody>{filtered.map((booking) => <tr key={booking.id} className="border-t border-slate-100 hover:bg-indigo-50/40"><td className="px-4 py-3 font-bold text-indigo-700">{booking.bookingCode || `#${booking.id}`}</td><td className="px-4 py-3"><p className="font-bold text-slate-800">{booking.venueName}</p><p className="mt-1 text-xs text-slate-500">{booking.customerName} · {booking.customerPhone}</p></td><td className="px-4 py-3">{dateLabel(booking.bookingDate)}<p className="mt-1 text-xs text-slate-500">{booking.timeSlot}</p></td><td className="px-4 py-3">{booking.paymentMethod === 'CASH' ? 'Tiền mặt' : booking.paymentMethod || '—'}<p className="mt-1 text-xs text-slate-500">{paymentLabel[booking.paymentStatus] || booking.paymentStatus}</p></td><td className="px-4 py-3 font-bold">{money(booking.totalPrice)}</td><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${booking.status === 'PENDING' ? 'bg-amber-100 text-amber-800' : booking.status === 'CONFIRMED' ? 'bg-emerald-100 text-emerald-800' : booking.status === 'CANCELLED' ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-700'}`}>{statusLabel[booking.status] || booking.status}</span></td><td className="admin-no-print px-4 py-3"><button onClick={() => setSelected(booking)} className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100"><Eye size={14}/> Chi tiết</button></td></tr>)}</tbody></table></div>}
    </div> : <div className="admin-no-print rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-4 flex items-center justify-between"><button aria-label="Tháng trước" onClick={() => setMonth((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1))} className="rounded-lg border p-2 text-slate-600 hover:bg-slate-50"><ChevronLeft size={18}/></button><h3 className="font-black capitalize text-slate-800">{monthName}</h3><button aria-label="Tháng sau" onClick={() => setMonth((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1))} className="rounded-lg border p-2 text-slate-600 hover:bg-slate-50"><ChevronRight size={18}/></button></div>
      <div className="grid grid-cols-7 gap-2">{['T2','T3','T4','T5','T6','T7','CN'].map((day) => <div key={day} className="pb-1 text-center text-xs font-bold text-slate-500">{day}</div>)}{calendar.map((day, index) => { const key = day ? dateKey(month.getFullYear(), month.getMonth(), day) : `blank-${index}`; const dayBookings = day ? (monthBookings[key] || []) : []; return <div key={key} className={`min-h-28 rounded-xl border p-2 ${day ? 'border-slate-100 bg-white' : 'border-transparent bg-slate-50/50'}`}><span className="text-xs font-bold text-slate-500">{day || ''}</span><div className="mt-1 space-y-1">{dayBookings.slice(0, 3).map((booking) => <button key={booking.id} onClick={() => setSelected(booking)} className={`block w-full truncate rounded-md px-1.5 py-1 text-left text-[10px] font-bold ${booking.status === 'PENDING' ? 'bg-amber-50 text-amber-800' : booking.status === 'CONFIRMED' ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-600'}`} title={`${booking.timeSlot} · ${booking.venueName}`}>{booking.startTime?.slice(0,5) || ''} {booking.customerName}</button>)}{dayBookings.length > 3 && <button onClick={() => { setFromDate(key); setToDate(key); setView('list'); }} className="text-[10px] font-bold text-indigo-700">+{dayBookings.length - 3} lịch nữa</button>}</div></div>; })}</div>
    </div>}

    {selected && <div className="admin-no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4" onMouseDown={(event) => event.target === event.currentTarget && setSelected(null)}><section role="dialog" aria-modal="true" aria-label="Chi tiết đơn đặt sân" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"><header className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-wide text-indigo-700">Chi tiết đơn</p><h2 className="mt-1 text-xl font-black text-slate-900">{selected.bookingCode || `#${selected.id}`}</h2><p className="mt-1 text-sm text-slate-500">{statusLabel[selected.status] || selected.status} · {paymentLabel[selected.paymentStatus] || selected.paymentStatus}</p></div><button onClick={() => setSelected(null)} aria-label="Đóng" className="rounded-xl bg-slate-100 p-2 text-slate-500"><X size={18}/></button></header><div className="mt-5 grid gap-3 sm:grid-cols-2">{[['Cơ sở sân', selected.venueName], ['Địa chỉ', selected.venueAddress], ['Khách hàng', selected.customerName], ['Điện thoại', selected.customerPhone], ['Email', selected.customerEmail], ['Ngày chơi', dateLabel(selected.bookingDate)], ['Khung giờ', selected.timeSlot], ['Phương thức', selected.paymentMethod === 'CASH' ? 'Tiền mặt' : selected.paymentMethod], ['Tổng tiền', money(selected.totalPrice)], ['Ghi chú', selected.note || 'Không có ghi chú']].map(([label, value]) => <div key={label} className="rounded-xl bg-slate-50 p-3"><p className="text-xs font-semibold text-slate-500">{label}</p><p className="mt-1 break-words text-sm font-bold text-slate-800">{value || '—'}</p></div>)}</div><div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">{selected.status === 'PENDING' && <><button disabled={busy} onClick={() => updateBooking(selected, 'CONFIRMED')} className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"><Check size={16}/> Xác nhận đơn</button><button disabled={busy} onClick={() => updateBooking(selected, 'CANCELLED')} className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-bold text-rose-700 disabled:opacity-50"><Ban size={16}/> Từ chối</button></>}{selected.status === 'CONFIRMED' && selected.paymentStatus !== 'SUCCESS' && <button disabled={busy} onClick={() => updateBooking(selected, 'CONFIRMED', 'SUCCESS')} className="inline-flex items-center gap-1 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"><CreditCard size={16}/> Xác nhận đã thu tiền</button>}{selected.status === 'CONFIRMED' && selected.paymentStatus === 'SUCCESS' && <button disabled={busy} onClick={() => updateBooking(selected, 'COMPLETED', 'SUCCESS')} className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">Hoàn tất lịch</button>}</div></section></div>}
  </section>;
}
