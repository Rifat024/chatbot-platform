import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
  useCallback,
} from 'react';
import { apiGet, apiPost, TOKEN_KEY, ApiEnvelope } from '../api/client';

export interface User {
  id: string;
  email: string;
  name: string;
}

interface AuthState {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<string | null>;
  register: (email: string, password: string, name: string) => Promise<string | null>;
  logout: () => void;
}

const AuthCtx = createContext<AuthState>(null as any);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const loadMe = useCallback(async () => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setLoading(false);
      return;
    }
    const res = await apiGet<{ user: User }>('/auth/me');
    if (res.type === 'SUCCESS') setUser(res.payload.user);
    else localStorage.removeItem(TOKEN_KEY);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadMe();
    const onUnauth = () => setUser(null);
    window.addEventListener('chatbot:unauthorized', onUnauth);
    return () => window.removeEventListener('chatbot:unauthorized', onUnauth);
  }, [loadMe]);

  function apply(res: ApiEnvelope<{ token: string; user: User }>): string | null {
    if (res.type === 'SUCCESS') {
      localStorage.setItem(TOKEN_KEY, res.payload.token);
      setUser(res.payload.user);
      return null;
    }
    return String(res.payload);
  }

  const login = async (email: string, password: string) =>
    apply(await apiPost('/auth/login', { email, password }));

  const register = async (email: string, password: string, name: string) =>
    apply(await apiPost('/auth/register', { email, password, name }));

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  };

  return (
    <AuthCtx.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);
