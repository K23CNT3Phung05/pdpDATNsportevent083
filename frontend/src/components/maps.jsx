import { useCallback, useEffect, useRef, useState } from 'react';
import { Crosshair, ExternalLink, LocateFixed, MapPin, Navigation, Search } from 'lucide-react';
import { Modal } from './ui';

/*
 * Maps used across the app.
 * - Customers see a venue on the real Google Maps (keyless embed) from the arrow button next to "Đặt sân"; directions open Google Maps.
 * - Owners pin their venue's position on a Leaflet / OpenStreetMap map (free, no API key).
 */

export const HCM_CENTER = { lat: 10.7769, lng: 106.7009 };
export const hasCoords = (p) => p != null && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng)) && p.lat !== '' && p.lng !== '';

/** Great-circle distance in km. */
export function km(a, b) {
  const r = (x) => (x * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
export const formatKm = (d) => (d == null ? '' : d < 1 ? `${Math.round(d * 1000)} m` : `${d.toFixed(d < 10 ? 1 : 0)} km`);

export const directionsUrl = (v, from) => (hasCoords(v)
  ? `https://www.google.com/maps/dir/?api=1${from ? `&origin=${from.lat},${from.lng}` : ''}&destination=${v.lat},${v.lng}`
  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([v.name, v.address].filter(Boolean).join(', '))}`);
export const googleMapsUrl = (p) => `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;

const GEO_KEY = 'geo.me';
/** Last position the user shared in this browser session (homepage, venue list and venue page reuse it). */
export const savedLocation = () => { try { const p = JSON.parse(sessionStorage.getItem(GEO_KEY) || 'null'); return hasCoords(p) ? p : null; } catch { return null; } };

/** Browser GPS with Vietnamese error messages. `locate()` asks for permission; the result is kept for the session. */
export function useMyLocation() {
  const [me, setMe] = useState(savedLocation);
  const [state, setState] = useState(me ? 'ok' : 'idle'); // idle | asking | ok | denied | error
  const [error, setError] = useState('');
  const locate = useCallback(() => new Promise((resolve) => {
    if (!navigator.geolocation) { setState('error'); setError('Trình duyệt không hỗ trợ định vị.'); resolve(null); return; }
    setState('asking'); setError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: Math.round(pos.coords.accuracy || 0) };
        sessionStorage.setItem(GEO_KEY, JSON.stringify(p));
        setMe(p); setState('ok'); resolve(p);
      },
      (e) => {
        setState(e.code === 1 ? 'denied' : 'error');
        setError(e.code === 1 ? 'Bạn chưa cho phép truy cập vị trí. Bấm biểu tượng vị trí trên thanh địa chỉ để cho phép.' : 'Không lấy được vị trí hiện tại. Hãy thử lại ở nơi có tín hiệu GPS/wifi tốt hơn.');
        resolve(null);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  }), []);
  return { me, state, error, locate };
}

const ASKED_KEY = 'geo.asked';
/**
 * Locate the customer by themselves as soon as the page opens: no "Gần tôi" click needed.
 * - Permission already granted: read the position silently.
 * - Not decided yet: show the browser's permission prompt once per session (dismissing it is remembered for the session).
 * - Blocked: do nothing; the page keeps working without distances.
 * Also follows the permission if the customer allows it later from the address bar.
 */
export function useAutoLocation(geo, enabled = true) {
  const { me, locate } = geo;
  useEffect(() => {
    if (!enabled || me || !navigator.geolocation) return undefined;
    let status;
    let alive = true;
    const askOnce = () => {
      if (sessionStorage.getItem(ASKED_KEY)) return;
      sessionStorage.setItem(ASKED_KEY, '1');
      locate();
    };
    const onChange = () => { if (status?.state === 'granted') locate(); };
    if (!navigator.permissions?.query) { askOnce(); return undefined; }
    navigator.permissions.query({ name: 'geolocation' }).then((s) => {
      if (!alive) return;
      status = s;
      if (s.state === 'granted') locate();
      else if (s.state === 'prompt') askOnce();
      s.addEventListener('change', onChange);
    }).catch(askOnce);
    return () => { alive = false; status?.removeEventListener('change', onChange); };
  }, [enabled]); // eslint-disable-line react-hooks/exhaustive-deps
}

let leafletPromise;
/** Leaflet and its stylesheet load only when a map is on screen. */
export function loadLeaflet() {
  if (!leafletPromise) leafletPromise = Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')]).then(([m]) => m.default || m);
  return leafletPromise;
}

const TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function pinIcon(L, { label, tone = 'brand', active = false } = {}) {
  return L.divIcon({
    className: 'map-pin-wrap',
    html: `<span class="map-pin is-${tone}${active ? ' is-active' : ''}">${label ? `<b>${escapeHtml(label)}</b>` : ''}</span>`,
    iconSize: [30, 40], iconAnchor: [15, 38],
  });
}
/** Keyless Google Maps embed of one place. */
export function GoogleMapEmbed({ lat, lng, query, zoom = 16, height = 280, title = 'Bản đồ Google Maps' }) {
  const q = hasCoords({ lat, lng }) ? `${lat},${lng}` : encodeURIComponent(query || '');
  return (
    <iframe className="gmap-frame" title={title} style={{ height }} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen
      src={`https://maps.google.com/maps?q=${q}&z=${zoom}&hl=vi&output=embed`} />
  );
}

/**
 * Arrow button placed next to "Đặt sân": opens the venue on Google Maps with a directions button. No location is asked
 * for; Google Maps starts the route from where the customer is. Safe inside a card that is itself a link.
 */
export function VenueMapButton({ venue, size = 'sm', label = false }) {
  const [open, setOpen] = useState(false);
  const stop = (e) => e.stopPropagation(); // the dialog is portalled, but React still bubbles its clicks up to a parent <Link>
  return (
    <span onClick={stop} onKeyDown={stop} style={{ display: 'contents' }}>
      <button type="button" className={`btn btn-ghost btn-${size}${label ? '' : ' btn-icon'} map-arrow-btn`} aria-label={`Xem bản đồ đường tới ${venue.name}`} title="Xem bản đồ tới sân"
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true); }}>
        <Navigation size={16} />{label && ' Bản đồ tới sân'}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} size="lg" title={venue.name}
        footer={<>
          <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Đóng</button>
          <a href={directionsUrl(venue)} target="_blank" rel="noopener noreferrer" className="btn btn-primary"><Navigation size={16} /> Chỉ đường bằng Google Maps</a>
        </>}>
        {open && (
          <div className="stack" style={{ '--stack-gap': '10px' }}>
            <p className="muted" style={{ fontSize: 14 }}><MapPin size={14} style={{ verticalAlign: -2 }} /> {venue.address}</p>
            <GoogleMapEmbed lat={venue.lat} lng={venue.lng} query={[venue.name, venue.address].filter(Boolean).join(', ')} height={380} title={`Bản đồ tới ${venue.name}`} />
            <small className="muted">Bấm “Chỉ đường” để Google Maps dẫn đường từ vị trí hiện tại của bạn tới sân.</small>
          </div>
        )}
      </Modal>
    </span>
  );
}

/** Address search on OpenStreetMap (Vietnam only), used to jump the picker to the right street before pinning. */
async function searchAddress(q, signal) {
  const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=vn&accept-language=vi&q=${encodeURIComponent(q)}`, { signal });
  if (!res.ok) throw new Error('Không tìm được địa chỉ lúc này.');
  return (await res.json()).map((r) => ({ lat: Number(r.lat), lng: Number(r.lon), label: r.display_name }));
}
const round6 = (n) => Math.round(n * 1e6) / 1e6;

/**
 * Pick a venue's exact position: search the address, use the current GPS position, or click / drag the pin on the map.
 * value: { lat, lng } (numbers or ''), onChange({ lat, lng }).
 */
export function LocationPicker({ value, onChange, address = '', height = 300, gpsLabel = 'Tôi đang ở sân', pinHint = 'Bấm lên bản đồ để ghim vị trí sân', pinnedLabel = 'Đã ghim vị trí sân — kéo ghim nếu cần chỉnh', onAddress }) {
  const box = useRef(null);
  const map = useRef(null);
  const pin = useRef(null);
  const Lref = useRef(null);
  const [q, setQ] = useState('');
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [msg, setMsg] = useState('');
  const geo = useMyLocation();
  const picked = hasCoords(value) ? { lat: Number(value.lat), lng: Number(value.lng) } : null;
  const change = useRef(onChange);
  change.current = onChange;

  const placePin = useCallback((p, pan = true) => {
    const L = Lref.current;
    if (!L || !map.current) return;
    if (!pin.current) {
      pin.current = L.marker([p.lat, p.lng], { draggable: true, icon: pinIcon(L, { tone: 'brand', active: true }), title: 'Kéo để chỉnh vị trí sân' }).addTo(map.current);
      pin.current.on('dragend', () => { const ll = pin.current.getLatLng(); change.current({ lat: round6(ll.lat), lng: round6(ll.lng) }); });
    } else pin.current.setLatLng([p.lat, p.lng]);
    if (pan) map.current.setView([p.lat, p.lng], Math.max(map.current.getZoom(), 17));
  }, []);

  useEffect(() => {
    let alive = true;
    loadLeaflet().then((L) => {
      if (!alive || !box.current || map.current) return;
      Lref.current = L;
      const start = picked || savedLocation() || HCM_CENTER;
      map.current = L.map(box.current, { scrollWheelZoom: true }).setView([start.lat, start.lng], picked ? 17 : 12);
      L.tileLayer(TILE_URL, { maxZoom: 19, attribution: TILE_ATTR }).addTo(map.current);
      map.current.on('click', (e) => change.current({ lat: round6(e.latlng.lat), lng: round6(e.latlng.lng) }));
      if (picked) placePin(picked, false);
      setTimeout(() => map.current?.invalidateSize(), 80);
    }).catch(() => setMsg('Không tải được bản đồ. Kiểm tra mạng rồi mở lại form, hoặc bấm “Tôi đang ở sân” để lấy vị trí hiện tại.'));
    return () => { alive = false; map.current?.remove(); map.current = null; pin.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the pin in step with the value (typed coordinates, search result, GPS).
  useEffect(() => { if (picked) placePin(picked, !pin.current || pin.current.getLatLng().distanceTo([picked.lat, picked.lng]) > 30); }, [picked?.lat, picked?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  const runSearch = async (e) => {
    e?.preventDefault();
    const text = (q || address).trim();
    if (!text) { setMsg('Nhập địa chỉ sân để tìm.'); return; }
    setSearching(true); setMsg(''); setResults(null);
    try {
      const list = await searchAddress(text);
      setResults(list);
      if (!list.length) setMsg('Không thấy địa chỉ này. Thử bỏ số nhà, chỉ nhập tên đường và quận, rồi ghim chính xác trên bản đồ.');
      else if (map.current) map.current.setView([list[0].lat, list[0].lng], 17);
    } catch (err) { setMsg(err.message); } finally { setSearching(false); }
  };
  const useGps = async () => {
    const p = await geo.locate();
    if (p) { change.current({ lat: round6(p.lat), lng: round6(p.lng) }); setMsg(p.accuracy ? `Đã lấy vị trí hiện tại (sai số khoảng ${p.accuracy} m). Kéo ghim cho đúng chỗ nếu cần.` : ''); }
  };

  return (
    <div className="stack" style={{ '--stack-gap': '8px' }}>
      <div className="row" style={{ '--row-gap': '8px', flexWrap: 'wrap' }}>
        <div className="control-wrap" style={{ flex: '1 1 240px' }}>
          <Search size={16} />
          <input className="control" value={q} placeholder={address ? `Tìm: ${address}` : 'Tìm địa chỉ, tên đường, phường...'} aria-label="Tìm địa chỉ trên bản đồ"
            onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') runSearch(e); }} />
        </div>
        <button type="button" className="btn btn-soft btn-sm" onClick={runSearch} disabled={searching}><Search size={14} /> {searching ? 'Đang tìm...' : 'Tìm'}</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={useGps} disabled={geo.state === 'asking'}><LocateFixed size={14} /> {geo.state === 'asking' ? 'Đang định vị...' : gpsLabel}</button>
      </div>
      {results?.length > 0 && (
        <ul className="map-results">
          {results.map((r) => (
            <li key={`${r.lat},${r.lng}`}><button type="button" onClick={() => { change.current({ lat: round6(r.lat), lng: round6(r.lng) }); setResults(null); onAddress?.(r.label); setMsg(onAddress ? 'Đã đưa ghim tới địa chỉ. Kéo ghim cho đúng chỗ nhận nếu cần.' : 'Đã đưa ghim tới địa chỉ. Phóng to và kéo ghim đúng cổng sân.'); }}>
              <MapPin size={14} /> <span>{r.label}</span>
            </button></li>
          ))}
        </ul>
      )}
      <div className="map-picker">
        <div ref={box} className="map-box" style={{ height }} role="application" aria-label="Bản đồ ghim vị trí sân. Bấm lên bản đồ để đặt ghim." />
        {!picked && <span className="map-hint"><Crosshair size={14} /> {pinHint}</span>}
      </div>
      {(geo.error || msg) && <small className="muted" role="status">{geo.error || msg}</small>}
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 6, fontSize: 13 }}>
        <span className={picked ? '' : 'muted'}><MapPin size={13} style={{ verticalAlign: -2 }} /> {picked ? pinnedLabel : 'Chưa ghim vị trí'}</span>
        {picked && <a href={googleMapsUrl(picked)} target="_blank" rel="noopener noreferrer" className="link-btn">Kiểm tra trên Google Maps <ExternalLink size={12} style={{ verticalAlign: -1 }} /></a>}
      </div>
    </div>
  );
}
