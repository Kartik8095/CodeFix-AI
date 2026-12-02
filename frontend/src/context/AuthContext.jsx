import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../utils/apiClient.js';

const TOKEN_STORAGE_KEY = 'codefix_auth_token';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() =>
    typeof window !== 'undefined'
      ? window.localStorage.getItem(TOKEN_STORAGE_KEY) || ''
      : ''
  );
  const [user, setUser] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(() => Boolean(token));

  const persistSession = useCallback((nextToken, nextUser) => {
    setToken(nextToken);
    setUser(nextUser);
    if (typeof window !== 'undefined') {
      if (nextToken) {
        window.localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
      } else {
        window.localStorage.removeItem(TOKEN_STORAGE_KEY);
      }
    }
  }, []);

  const logout = useCallback(() => {
    persistSession('', null);
  }, [persistSession]);

  useEffect(() => {
    let active = true;

    async function verifyStoredToken() {
      if (!token) {
        setIsAuthLoading(false);
        return;
      }

      setIsAuthLoading(true);
      try {
        const data = await apiRequest('/api/auth/me', { token });
        if (active) {
          setUser(data.user);
        }
      } catch {
        if (active) {
          persistSession('', null);
        }
      } finally {
        if (active) {
          setIsAuthLoading(false);
        }
      }
    }

    verifyStoredToken();
    return () => {
      active = false;
    };
  }, [token, persistSession]);

  const login = useCallback(
    async ({ email, password }) => {
      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      persistSession(data.token, data.user);
      return data.user;
    },
    [persistSession]
  );

  const register = useCallback(
    async ({ name, email, password }) => {
      const data = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: { name, email, password },
      });
      persistSession(data.token, data.user);
      return data.user;
    },
    [persistSession]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(user && token),
        isAuthLoading,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
