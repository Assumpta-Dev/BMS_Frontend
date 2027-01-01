import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { api } from './api';

export type Role = 'SYSTEM_ADMIN' | 'MANAGER' | 'RECEPTION' | 'SALES' | 'KITCHEN' | 'STORE_MANAGER';
export interface User { id: string; name: string; email: string; role: Role; businessName: string | null; businessPhone: string | null; businessAddress: string | null; subscriptionActive?: boolean; }

const USER_KEY = 'bms_user';

const VALID_ROLES = new Set<Role>(['SYSTEM_ADMIN', 'MANAGER', 'RECEPTION', 'SALES', 'KITCHEN', 'STORE_MANAGER']);

function readCached(): User | null {
  try {
    const raw = JSON.parse(localStorage.getItem(USER_KEY) || 'null');
    if (raw && typeof raw.id === 'string' && typeof raw.name === 'string' && VALID_ROLES.has(raw.role)) {
      return raw as User;
    }
    localStorage.removeItem(USER_KEY);
    return null;
  } catch {
    return null;
  }
}

interface AuthCtx {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string, portal: 'admin' | 'staff') => Promise<void>;
  logout: () => void;
}
const Ctx = createContext<AuthCtx>(null!);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  // Seed from cache so the UI renders immediately on reload
  const [user, setUser] = useState<User | null>(readCached);
  // Only show a hard loading state when there's a token but no cached user yet
  const [loading, setLoading] = useState(() => !!localStorage.getItem('token') && !readCached());

  useEffect(() => {
    if (!localStorage.getItem('token')) return;
    // Silently verify + refresh user data in background
    api<User>('/auth/me')
      .then((u) => { setUser(u); localStorage.setItem(USER_KEY, JSON.stringify(u)); })
      .catch((e) => { if (e?.message?.includes('401')) { localStorage.removeItem('token'); localStorage.removeItem(USER_KEY); setUser(null); } })
      .finally(() => setLoading(false));
  }, []);

  const login: AuthCtx['login'] = async (email, password, portal) => {
    const r = await api<{ token: string; user: User }>('/auth/login', { method: 'POST', body: { email, password, portal } });
    localStorage.setItem('token', r.token);
    localStorage.setItem(USER_KEY, JSON.stringify(r.user));
    setUser(r.user);
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem(USER_KEY);
    setUser(null);
  };

  return <Ctx.Provider value={{ user, loading, login, logout }}>{children}</Ctx.Provider>;
}
