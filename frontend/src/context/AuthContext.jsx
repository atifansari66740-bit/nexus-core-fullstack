import { setActiveIdentity, clearActiveIdentity } from '../lib/accountIdentity';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [workspace, setWorkspace] = useState(null);
  const [role, setRole] = useState('owner');
  const [loading, setLoading] = useState(true);

  const syncUserToLocalHeader = useCallback((u) => {
    if (!u) return;
    try {
      const existing = JSON.parse(localStorage.getItem('nexus_profile_v1') || '{}');
      const merged = {
        ...existing,
        name: u.full_name || existing.name || 'Nexus Architect',
        email: u.email || existing.email || '',
        role: u.role_title || existing.role || 'Principal System Architect',
        bio: u.bio ?? existing.bio ?? '',
        avatar: u.avatar_url || existing.avatar || '',
        status: u.account_status || existing.status || 'active',
      };
      localStorage.removeItem('nexusCoreAvatar_v1');
      localStorage.setItem('nexus_profile_v1', JSON.stringify(merged));
      window.dispatchEvent(new Event('nexus:profile-updated'));
    } catch {
      // ignore local sync errors
    }
  }, []);

  const verifySession = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setWorkspace(null);
      setLoading(false);
      return;
    }

    try {
      const res = await apiRequest('/auth/me');
      setUser(res.user);
      setWorkspace(res.workspace || null);
      setRole(res.role || 'owner');
      syncUserToLocalHeader(res.user);
    } catch {
      setStoredToken('');
      setUser(null);
      setWorkspace(null);
    } finally {
      setLoading(false);
    }
  }, [syncUserToLocalHeader]);

  useEffect(() => {
    verifySession();
    const handleUnauth = () => {
      setUser(null);
      setWorkspace(null);
    };
    window.addEventListener('nexus:unauthorized', handleUnauth);
    return () => window.removeEventListener('nexus:unauthorized', handleUnauth);
  }, [verifySession]);

  const login = async ({ email, password }) => {
    const res = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(res.token);
    setUser(res.user);
    setWorkspace(res.workspace || null);
    setRole(res.role || 'owner');
    syncUserToLocalHeader(res.user);
    return res;
  };

  const register = async ({ fullName, email, password, workspaceName }) => {
    const res = await apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ fullName, email, password, workspaceName }),
    });
    setStoredToken(res.token);
    setUser(res.user);
    setWorkspace(res.workspace || null);
    setRole(res.role || 'owner');
    syncUserToLocalHeader(res.user);
    return res;
  };

  const updateAccountProfile = async (updates) => {
    const res = await apiRequest('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    setUser(res.user);
    syncUserToLocalHeader(res.user);
    return res;
  };

  const logout = () => {
    if (getStoredToken()) {
      apiRequest('/auth/logout', { method: 'POST' }).catch(() => {});
    }
    clearActiveIdentity();
    setStoredToken('');
    setUser(null);
    setWorkspace(null);
  };

  if (typeof user !== 'undefined' && user) {
    setActiveIdentity(user, typeof workspace !== 'undefined' ? workspace : null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        workspace,
        role,
        loading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        verifySession,
        updateAccountProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
