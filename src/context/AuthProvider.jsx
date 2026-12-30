import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthContext } from './AuthContext';
import {
  loginAccount,
  logoutAccount,
  registerAccount,
  requestPasswordReset,
  confirmPasswordReset,
  restoreAccount,
} from '../services/auth';
import {
  clearOfflineData,
  getOfflineSession,
  saveOfflineSession,
} from '../services/offlineStore';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState('');

  useEffect(() => {
    let active = true;
    restoreAccount()
      .then(async (account) => {
        try {
          await saveOfflineSession({ user: account });
        } catch {
          if (active) setSessionError('Offline access could not be prepared on this device.');
        }
        if (active) {
          setUser(account);
        }
      })
      .catch(async (error) => {
        if (active) {
          if (!error.response) {
            try {
              const cachedSession = await getOfflineSession();
              if (active && cachedSession?.user) {
                setUser(cachedSession.user);
                setSessionError('');
                return;
              }
            } catch {
              if (active) setSessionError('Protected offline data could not be opened on this device.');
            }
          }
          if (active) {
            setUser(null);
            if (!error.response || error.response.status >= 500) {
              setSessionError('Could not reach MediRecord to restore your session.');
            }
          }
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (identifier, password) => {
    const account = await loginAccount(identifier, password);
    setSessionError('');
    try {
      await saveOfflineSession({ user: account });
    } catch {
      setSessionError('You are signed in, but protected offline access is unavailable on this device.');
    }
    setUser(account);
    return account;
  }, []);

  const register = useCallback((values) => registerAccount(values), []);

  const logout = useCallback(async () => {
    try {
      await logoutAccount();
    } finally {
      try {
        await clearOfflineData();
      } finally {
        setUser(null);
      }
    }
  }, []);

  const value = useMemo(() => ({
    user,
    loading,
    sessionError,
    login,
    register,
    logout,
    requestPasswordReset,
    confirmPasswordReset,
  }), [user, loading, sessionError, login, register, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
