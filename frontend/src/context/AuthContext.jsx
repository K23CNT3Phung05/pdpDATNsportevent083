import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { clearSession, http, normalizeRole, readSession, saveSession } from '../services/http';
import { signOut as serverSignOut } from '../services/http';

const AuthContext = createContext(null);

export const ROLE_LABELS = {
  ADMIN: 'Quản trị viên',
  OWNER: 'Chủ sân',
  ORGANIZER: 'Ban tổ chức',
  CUSTOMER: 'Khách hàng',
};

export const ROLE_HOME = {
  ADMIN: '/admin/dashboard',
  OWNER: '/owner/dashboard',
  ORGANIZER: '/organizer/dashboard',
  CUSTOMER: '/profile',
};

/** Each role keeps its own account page. */
export const ACCOUNT_PATH = {
  ADMIN: '/admin/account',
  OWNER: '/owner/profile',
  ORGANIZER: '/organizer/account',
  CUSTOMER: '/profile',
};

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => readSession());
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    const sync = () => setSession(readSession());
    const onExpired = () => {
      clearSession();
      setExpired(true);
    };
    window.addEventListener('auth:changed', sync);
    window.addEventListener('storage', sync); // login/logout in another tab
    window.addEventListener('auth:expired', onExpired);
    return () => {
      window.removeEventListener('auth:changed', sync);
      window.removeEventListener('storage', sync);
      window.removeEventListener('auth:expired', onExpired);
    };
  }, []);

  // Keep role/name in sync with the server, e.g. after an admin approves a partner request.
  const refreshProfile = useCallback(async () => {
    const current = readSession();
    if (!current?.token) return;
    try {
      const me = await http.get('/user/me');
      const role = normalizeRole(me.role);
      if (role !== current.role || me.fullName !== current.user?.fullName) {
        saveSession({ token: current.token, role, userId: me.id, fullName: me.fullName, email: me.email });
      }
    } catch { /* 401 is handled globally via auth:expired */ }
  }, []);

  useEffect(() => {
    refreshProfile();
    const onFocus = () => { if (document.visibilityState === 'visible') refreshProfile(); };
    window.addEventListener('focus', onFocus);
    window.addEventListener('auth:refresh', refreshProfile);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('auth:refresh', refreshProfile);
    };
  }, [refreshProfile]);

  // CN: Dang nhap thanh cong: luu nguoi dung vao bo nho chung cua ung dung
  const login = useCallback((authResponse) => {
    saveSession(authResponse);
    setExpired(false);
  }, []);

  // CN: Dang xuat: xoa phien va goi API huy token
  const logout = useCallback(async () => {
    await serverSignOut();
  }, []);

  const value = useMemo(() => {
    const role = session?.role || '';
    return {
      session,
      user: session?.user || null,
      role,
      roleLabel: ROLE_LABELS[role] || 'Thành viên',
      homePath: ROLE_HOME[role] || '/',
      accountPath: ACCOUNT_PATH[role] || '/profile',
      isAuthenticated: Boolean(session?.token),
      // Owners, organizers and admins browse the public pages but do not book, buy or join as players.
      viewOnly: Boolean(session?.token) && role !== 'CUSTOMER',
      expired,
      acknowledgeExpired: () => setExpired(false),
      login,
      logout,
      refreshProfile,
    };
  }, [session, expired, login, logout, refreshProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}

export function initials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SE';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase();
}
