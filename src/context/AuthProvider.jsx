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

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState('');

  useEffect(() => {
    let active = true;
    restoreAccount()
      .then((account) => {
        if (active) setUser(account);
      })
      .catch((error) => {
        if (active) {
          setUser(null);
          if (!error.response || error.response.status >= 500) {
            setSessionError('Could not reach MediRecord to restore your session.');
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
    setUser(account);
    return account;
  }, []);

  const register = useCallback((values) => registerAccount(values), []);

  const logout = useCallback(async () => {
    try {
      await logoutAccount();
    } finally {
      setUser(null);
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
