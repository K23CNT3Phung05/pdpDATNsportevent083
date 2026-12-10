import { MessageCircle, Phone } from 'lucide-react';
import { telLink, zaloLink } from '../utils/site';

/** Call / Zalo buttons for a phone number. Renders nothing without a number. */
export default function ContactButtons({ phone, label = 'Gọi', size = 'sm', compact = false }) {
  if (!phone) return null;
  const cls = `btn btn-soft${size === 'sm' ? ' btn-sm' : ''}`;
  return (
    <span className="contact-buttons">
      <a className={cls} href={telLink(phone)} aria-label={`Gọi ${phone}`}><Phone size={15} />{compact ? '' : ` ${label} ${phone}`}</a>
      <a className={cls} href={zaloLink(phone)} target="_blank" rel="noopener noreferrer" aria-label={`Nhắn Zalo ${phone}`}><MessageCircle size={15} /> Zalo</a>
    </span>
  );
}
