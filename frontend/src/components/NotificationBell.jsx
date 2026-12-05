import { useEffect, useState } from 'react';
import { Bell, Check } from 'lucide-react';
import { API_BASE_URL } from '../services/api';

export default function NotificationBell() {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const token = localStorage.getItem('token');
  const refresh = async () => {
    if (!token) return;
    try {
      const response = await fetch(`${API_BASE_URL}/notifications`, { headers: { Authorization: `Bearer ${token}` } });
      if (response.ok) setItems(await response.json());
    } catch { /* notification refresh is best effort */ }
  };
  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, 30000);
    return () => window.clearInterval(timer);
  }, [token]);
  const markRead = async (id) => {
    await fetch(`${API_BASE_URL}/notifications/${id}/read`, { method: 'PUT', headers: { Authorization: `Bearer ${token}` } });
    setItems((list) => list.map((item) => item.id === id ? { ...item, read: true } : item));
  };
  if (!token) return null;
  const unread = items.filter((item) => !item.read).length;
  return <div className="relative">
    <button type="button" onClick={() => setOpen((value) => !value)} aria-label={`Thông báo${unread ? `, ${unread} chưa đọc` : ''}`} className="relative grid h-10 w-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"><Bell size={18}/>{unread > 0 && <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-rose-600 px-1 text-center text-[10px] font-black text-white">{unread}</span>}</button>
    {open && <section className="absolute right-0 top-12 z-50 w-[min(90vw,360px)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
      <header className="flex items-center justify-between border-b px-4 py-3"><strong className="text-sm">Thông báo</strong><button className="text-xs font-bold text-teal-700" onClick={refresh}>Làm mới</button></header>
      <div className="max-h-96 overflow-y-auto">{items.length === 0 ? <p className="p-5 text-sm text-slate-500">Chưa có thông báo mới.</p> : items.map((item) => <article key={item.id} className={`border-b px-4 py-3 ${item.read ? '' : 'bg-teal-50/70'}`}><div className="flex items-start justify-between gap-2"><div><p className="text-sm font-bold text-slate-900">{item.title}</p><p className="mt-1 text-xs leading-5 text-slate-600">{item.message}</p><time className="mt-1 block text-[10px] text-slate-400">{new Date(item.createdAt).toLocaleString('vi-VN')}</time></div>{!item.read && <button aria-label="Đánh dấu đã đọc" onClick={() => markRead(item.id)} className="rounded-lg p-1.5 text-teal-700 hover:bg-white"><Check size={16}/></button>}</div></article>)}</div>
    </section>}
  </div>;
}
