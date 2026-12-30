import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken as persistToken } from '../lib/api.js';

const AuthContext = createContext(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function AuthProvider({ children }) {
  const [token, setTokenState] = useState(() => getToken());
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(getToken()));

  useEffect(() => {
    if (!token) {
      setUser(null);
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    api('/api/auth/me', { token })
      .then((data) => {
        if (cancelled) return;
        setUser(data.user || null);
        if (!data.user) {
          persistToken('');
          setTokenState('');
        }
      })
      .catch((error) => {
        if (cancelled) return;
        if (error?.status === 401) {
          persistToken('');
          setTokenState('');
        }
        setUser(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [token]);

  const login = useCallback(async (email, password) => {
    const data = await api('/api/auth/login', { method: 'POST', body: { email, password }, token: '' });
    persistToken(data.token);
    setTokenState(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (name, email, password) => {
    const data = await api('/api/auth/register', { method: 'POST', body: { name, email, password }, token: '' });
    persistToken(data.token);
    setTokenState(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    persistToken('');
    setTokenState('');
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    if (!getToken()) return null;
    const data = await api('/api/auth/me');
    setUser(data.user || null);
    return data.user || null;
  }, []);

  const value = useMemo(() => ({
    user, token, loading, login, register, logout, refreshUser, isAdmin: user?.role === 'admin',
  }), [user, token, loading, login, register, logout, refreshUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
