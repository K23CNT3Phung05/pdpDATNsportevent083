// Single fetch wrapper for the whole app: JSON in/out, bearer token, readable Vietnamese errors,
// and a global "auth:expired" signal when the server rejects the session.

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

const SESSION_KEYS = ['token', 'role', 'user'];

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

// CN: Dang nhap chi giu trong lan mo trinh duyet hien tai: thoat trinh duyet / tat may thi phai dang nhap lai.
// The token stays in localStorage so every tab shares it, next to a session cookie the browser deletes when it closes.
// Token without that cookie = the browser was closed since the login: sign out (and revoke the token on the server).
const ALIVE_COOKIE = 'se_session';
const browserSessionAlive = () => document.cookie.split('; ').includes(`${ALIVE_COOKIE}=1`);
const markSessionAlive = () => { document.cookie = `${ALIVE_COOKIE}=1; path=/; SameSite=Lax`; };
const endSessionCookie = () => { document.cookie = `${ALIVE_COOKIE}=; path=/; max-age=0; SameSite=Lax`; };

if (typeof window !== 'undefined' && localStorage.getItem('token') && !browserSessionAlive()) {
  const stale = localStorage.getItem('token');
  SESSION_KEYS.forEach((key) => localStorage.removeItem(key));
  fetch(`${API_BASE_URL}/auth/logout`, {
    method: 'POST', keepalive: true,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${stale}` },
    body: JSON.stringify({ token: stale }),
  }).catch(() => { /* server offline: the token still expires on its own */ });
}

export function getToken() {
  return localStorage.getItem('token');
}

export function readSession() {
  const token = getToken();
  if (!token) return null;
  let user = null;
  try { user = JSON.parse(localStorage.getItem('user') || 'null'); } catch { user = null; }
  const role = normalizeRole(localStorage.getItem('role') || user?.role);
  return { token, role, user: user ? { ...user, role } : { role } };
}

/** Persist the AuthResponse returned by /auth/login or /auth/register. */
// CN: Luu phien dang nhap (token, vai tro) vao trinh duyet
export function saveSession(auth) {
  const role = normalizeRole(auth.role);
  markSessionAlive();
  localStorage.setItem('token', auth.token);
  localStorage.setItem('role', role);
  localStorage.setItem('user', JSON.stringify({
    id: auth.userId,
    userId: auth.userId,
    fullName: auth.fullName,
    email: auth.email,
    role,
  }));
  window.dispatchEvent(new Event('auth:changed'));
}

export function clearSession() {
  SESSION_KEYS.forEach((key) => localStorage.removeItem(key));
  endSessionCookie();
  window.dispatchEvent(new Event('auth:changed'));
}

export function normalizeRole(role) {
  return String(role || '').replace(/^ROLE_/, '').toUpperCase();
}

/** Some endpoints wrap results in ApiResponse { status, message, data, timestamp }. */
export function unwrap(payload) {
  if (payload && typeof payload === 'object' && 'data' in payload && ('timestamp' in payload || 'status' in payload)) {
    return payload.data;
  }
  return payload;
}

const STATUS_MESSAGES = {
  400: 'Dữ liệu chưa hợp lệ.',
  401: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  403: 'Bạn không có quyền thực hiện thao tác này.',
  404: 'Không tìm thấy dữ liệu yêu cầu.',
  409: 'Thao tác bị xung đột với dữ liệu hiện tại.',
  500: 'Máy chủ đang gặp sự cố. Vui lòng thử lại sau.',
};

/**
 * apiRequest('/venues') → parsed JSON (or null for empty responses).
 * Pass `body` as a plain object (sent as JSON) or FormData (sent as multipart).
 */
// CN: Goi API backend: tu gan token dang nhap vao header Authorization
export async function apiRequest(path, { method = 'GET', body, headers = {}, signal, auth = true } = {}) {
  const token = auth ? getToken() : null;
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      signal,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError('Không thể kết nối tới máy chủ. Kiểm tra mạng hoặc thử lại sau.', 0);
  }

  const text = await response.text();
  let data = null;
  if (text) {
    try { data = JSON.parse(text); } catch { data = text; }
  }

  if (!response.ok) {
    if (response.status === 401 && token) {
      window.dispatchEvent(new Event('auth:expired'));
    }
    const message = (data && typeof data === 'object' && (data.message || data.error)) || STATUS_MESSAGES[response.status] || `Lỗi ${response.status}`;
    throw new ApiError(message, response.status, data);
  }
  return data;
}

/** Revoke the token on the server (best effort) and clear the local session. */
export async function signOut() {
  if (getToken()) {
    try { await apiRequest('/auth/logout', { method: 'POST', body: { token: getToken() } }); } catch { /* expire locally even when the server is offline */ }
  }
  clearSession();
}

export const http = {
  get: (path, options) => apiRequest(path, { ...options, method: 'GET' }),
  post: (path, body, options) => apiRequest(path, { ...options, method: 'POST', body }),
  put: (path, body, options) => apiRequest(path, { ...options, method: 'PUT', body }),
  patch: (path, body, options) => apiRequest(path, { ...options, method: 'PATCH', body }),
  delete: (path, options) => apiRequest(path, { ...options, method: 'DELETE' }),
};
