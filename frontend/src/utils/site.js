import { useEffect, useState } from 'react';
import { http } from '../services/http';

/** Public settings from the server (contact details, Google sign-in, bank list), fetched once per page load. */
let cached = null;
let pending = null;

export function loadSite() {
  if (cached) return Promise.resolve(cached);
  if (!pending) {
    pending = http.get('/public/site', { auth: false })
      .then((s) => { cached = s || {}; return cached; })
      .catch(() => { pending = null; return {}; });
  }
  return pending;
}

export function useSite() {
  const [site, setSite] = useState(cached || {});
  useEffect(() => {
    let alive = true;
    loadSite().then((s) => alive && setSite(s));
    return () => { alive = false; };
  }, []);
  return site;
}

/** "0905 123 456" / "+84905123456" → "0905123456" for tel: and Zalo links. */
export function cleanPhone(phone) {
  if (!phone) return '';
  let p = String(phone).replace(/[^\d+]/g, '');
  if (p.startsWith('+84')) p = `0${p.slice(3)}`;
  if (p.startsWith('84') && p.length >= 11) p = `0${p.slice(2)}`;
  return p;
}

export const zaloLink = (phone) => `https://zalo.me/${cleanPhone(phone)}`;
export const telLink = (phone) => `tel:${cleanPhone(phone)}`;
