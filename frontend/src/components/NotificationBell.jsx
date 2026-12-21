import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, BellOff, BellRing, CalendarCheck, Check, CheckCheck, CreditCard, ShieldAlert, ShoppingBag, Trash2, Trophy, Users } from 'lucide-react';
import { http } from '../services/http';
import { useAuth } from '../context/AuthContext';
import { timeAgo, useDismiss, useToast } from './ui';

const TYPE_ICONS = [
  [/PICKUP/i, Users],
  [/BOOK|SLOT|VENUE/i, CalendarCheck],
  [/TOURN|TEAM|MATCH|REGIS/i, Trophy],
  [/ORDER|SHOP|PRODUCT/i, ShoppingBag],
  [/PAY/i, CreditCard],
  [/SECUR|ACCOUNT/i, ShieldAlert],
];
const iconFor = (type = '') => (TYPE_ICONS.find(([re]) => re.test(type)) || [null, Bell])[1];
/** Where a notification leads, so "Xem" opens the page that needs action. */
function linkFor(type = '', role = '') {
  const owner = role === 'OWNER';
  const customer = role === 'CUSTOMER';
  if (/PICKUP/i.test(type)) return customer ? '/ghep-keo?tab=mine' : null;
  if (/COMPLAINT/i.test(type)) return role === 'ADMIN' ? '/admin/complaints' : owner ? '/owner/feedback' : role === 'ORGANIZER' ? '/organizer/dashboard' : customer ? '/profile' : null;
  if (/BOOK|PAY/i.test(type)) return owner ? '/owner/bookings' : customer ? '/my-bookings' : null;
  if (/ORDER|SHOP/i.test(type)) return owner ? '/owner/orders' : customer ? '/profile' : null;
  if (/RENTAL/i.test(type)) return owner ? '/owner/rentals' : role === 'ORGANIZER' ? '/organizer/dashboard' : null;
  if (/TOURN|TEAM|MATCH|REGIS/i.test(type)) return role === 'ORGANIZER' ? '/organizer/dashboard' : '/tournaments';
  if (/VENUE|REVIEW/i.test(type)) return owner ? '/owner/venues' : null;
  return null;
}

export default function NotificationBell() {
  const { isAuthenticated, role } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const ref = useDismiss(open, setOpen);
  const supported = typeof window !== 'undefined' && 'Notification' in window;
  const [permission, setPermission] = useState(supported ? Notification.permission : 'denied');
  const seen = useRef(null); // ids already shown, so only new ones pop up on the device

  const refresh = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const list = await http.get('/notifications');
      const next = Array.isArray(list) ? list : [];
      if (seen.current && supported && Notification.permission === 'granted' && document.visibilityState !== 'visible') {
        next.filter((n) => !n.read && !seen.current.has(n.id)).slice(0, 3).forEach((n) => {
          try {
            const pop = new Notification(n.title || 'SportEvent', { body: n.message || '', tag: `se-${n.id}` });
            pop.onclick = () => { window.focus(); const to = linkFor(n.type, role); if (to) navigate(to); pop.close(); };
          } catch { /* some browsers only allow notifications from a service worker */ }
        });
      }
      seen.current = new Set(next.map((n) => n.id));
      setItems(next);
    } catch { /* refresh is best effort */ }
  }, [isAuthenticated, supported, role, navigate]);

  useEffect(() => {
    if (!isAuthenticated) { setItems([]); seen.current = null; return undefined; }
    refresh();
    // With device notifications on, keep checking in a background tab so new ones can pop up.
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible' || (supported && Notification.permission === 'granted')) refresh();
    }, 30000);
    return () => window.clearInterval(timer);
  }, [isAuthenticated, refresh, supported]);

  const enableDevice = async () => {
    if (!supported) return;
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === 'granted') toast.success('Đã bật thông báo trên thiết bị', 'Thông báo mới sẽ hiện cả khi bạn đang ở tab khác.');
    else toast.error('Chưa bật được thông báo', 'Trình duyệt đang chặn: bấm biểu tượng ổ khóa cạnh địa chỉ trang → Thông báo → Cho phép.');
  };

  useEffect(() => { if (open) { setLoading(true); refresh().finally(() => setLoading(false)); } }, [open, refresh]);

  const markRead = async (id) => {
    setItems((list) => list.map((item) => (item.id === id ? { ...item, read: true } : item)));
    try { await http.put(`/notifications/${id}/read`); } catch (error) { toast.error('Không cập nhật được thông báo', error.message); refresh(); }
  };

  const markAll = async () => {
    setItems((list) => list.map((item) => ({ ...item, read: true })));
    try { await http.put('/notifications/read-all'); } catch (error) { toast.error('Không cập nhật được thông báo', error.message); refresh(); }
  };

  const removeAll = async () => {
    if (!window.confirm(`Xóa tất cả ${items.length} thông báo? Không khôi phục được.`)) return;
    setItems([]);
    try { await http.delete('/notifications'); } catch (error) { toast.error('Không xóa được thông báo', error.message); refresh(); }
  };

  const remove = async (id) => {
    setItems((list) => list.filter((item) => item.id !== id));
    try { await http.delete(`/notifications/${id}`); } catch (error) { toast.error('Không xóa được thông báo', error.message); refresh(); }
  };

  if (!isAuthenticated) return null;
  const unread = items.filter((item) => !item.read).length;

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        type="button"
        className={`icon-btn${unread ? ' has-unread' : ''}`}
        onClick={() => setOpen((value) => !value)}
        aria-label={`Thông báo${unread ? `, ${unread} chưa đọc` : ''}`}
        aria-expanded={open}
      >
        <Bell size={19} />
        {unread > 0 && <span className="count">{unread > 99 ? '99+' : unread}</span>}
      </button>

      {open && (
        <section className="menu notif-panel" aria-label="Danh sách thông báo"
          // Phones: the bell is not at the screen edge, so pin the panel to both edges just under it.
          style={typeof window !== 'undefined' && window.innerWidth < 600 && ref.current
            ? { position: 'fixed', left: 12, right: 12, width: 'auto', top: ref.current.getBoundingClientRect().bottom + 8 } : undefined}>
          <header className="notif-head">
            <div>
              <strong style={{ fontSize: 15 }}>Thông báo</strong>
              <div className="muted" style={{ fontSize: 12 }}>{unread ? `${unread} chưa đọc` : 'Bạn đã xem hết'}</div>
            </div>
            {/* One corner button: read everything first, then the same spot clears the list. */}
            {unread > 0 ? (
              <button type="button" className="btn btn-soft btn-sm" onClick={markAll}><CheckCheck size={15} /> Đọc tất cả</button>
            ) : items.length > 0 ? (
              <button type="button" className="btn btn-sm notif-clear" onClick={removeAll}><Trash2 size={15} /> Xóa tất cả</button>
            ) : null}
          </header>
          {supported && permission !== 'granted' && (
            <div style={{ padding: '10px 16px', borderBottom: '1px solid var(--line)' }}>
              <button type="button" className="btn btn-ghost btn-sm" style={{ width: '100%' }} onClick={enableDevice}>
                <BellRing size={15} /> Bật thông báo trên thiết bị
              </button>
            </div>
          )}
          <div className="notif-list">
            {loading && items.length === 0 ? (
              <div style={{ padding: 24, display: 'grid', placeItems: 'center' }}><span className="spinner" /></div>
            ) : items.length === 0 ? (
              <div className="empty" style={{ padding: '36px 20px' }}>
                <span className="empty-icon"><BellOff size={26} /></span>
                <h3>Chưa có thông báo</h3>
                <p>Cập nhật về lịch đặt sân, giải đấu và đơn hàng sẽ hiện ở đây.</p>
              </div>
            ) : items.map((item) => {
              const Icon = iconFor(item.type);
              return (
                <article key={item.id} className={`notif-item${item.read ? '' : ' is-unread'}`}>
                  <span className="notif-icon"><Icon size={17} /></span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: 14, fontWeight: item.read ? 600 : 700 }}>{item.title}</p>
                    <p className="muted" style={{ marginTop: 2, fontSize: 13, lineHeight: 1.5 }}>{item.message}</p>
                    <time className="muted" style={{ display: 'block', marginTop: 4, fontSize: 11.5 }} dateTime={item.createdAt}>{timeAgo(item.createdAt)}
                      {linkFor(item.type, role) && <> · <button type="button" className="chatw-link" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', fontSize: 12 }}
                        onClick={() => { if (!item.read) markRead(item.id); setOpen(false); navigate(linkFor(item.type, role)); }}>Xem</button></>}
                    </time>
                  </div>
                  <div className="notif-actions">
                    {!item.read && <button type="button" className="btn btn-ghost btn-icon btn-sm" style={{ width: 32, minHeight: 32 }} aria-label="Đánh dấu đã đọc" onClick={() => markRead(item.id)}><Check size={15} /></button>}
                    <button type="button" className="btn btn-ghost btn-icon btn-sm" style={{ width: 32, minHeight: 32 }} aria-label="Xóa thông báo" onClick={() => remove(item.id)}><Trash2 size={15} /></button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
