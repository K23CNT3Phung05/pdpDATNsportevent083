import { useEffect, useRef, useState } from 'react';
import { http } from '../services/http';
import { useSite } from '../utils/site';

let gsiPromise;
/** Google Identity Services script, loaded once and only when a client id is configured. */
function loadGsi() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google);
  if (!gsiPromise) {
    gsiPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.defer = true;
      s.onload = () => resolve(window.google);
      s.onerror = () => { gsiPromise = null; reject(new Error('Không tải được Google Sign-In.')); };
      document.head.appendChild(s);
    });
  }
  return gsiPromise;
}

/**
 * "Tiếp tục với Google". Renders nothing unless the server has GOOGLE_CLIENT_ID set.
 * Google returns a signed ID token; the server verifies it and returns the normal login response.
 */
export default function GoogleSignIn({ onSuccess, onError, text = 'continue_with' }) {
  const site = useSite();
  const ref = useRef(null);
  const cb = useRef({ onSuccess, onError });
  cb.current = { onSuccess, onError };
  const [failed, setFailed] = useState(false);
  const clientId = site.googleClientId;

  useEffect(() => {
    if (!clientId) return undefined;
    let alive = true;
    loadGsi().then((google) => {
      if (!alive || !ref.current) return;
      google.accounts.id.initialize({
        client_id: clientId,
        ux_mode: 'popup',
        callback: async ({ credential }) => {
          try {
            const data = await http.post('/auth/google', { credential }, { auth: false });
            cb.current.onSuccess?.(data);
          } catch (e) { cb.current.onError?.(e.message || 'Đăng nhập Google thất bại.'); }
        },
      });
      const width = Math.min(400, ref.current.offsetWidth || 360);
      google.accounts.id.renderButton(ref.current, { theme: 'outline', size: 'large', shape: 'pill', text, locale: 'vi', width });
    }).catch(() => alive && setFailed(true));
    return () => { alive = false; };
  }, [clientId, text]);

  if (!clientId || failed) return null;
  return (
    <>
      <div className="auth-or">hoặc</div>
      <div ref={ref} className="google-btn" />
    </>
  );
}
