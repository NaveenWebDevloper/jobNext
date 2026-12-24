import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import type {
  AdminSubRole,
  FeatureFlags,
  NotificationItem,
  User,
  UserRole,
} from '../types';
import { DEFAULT_FEATURE_FLAGS } from '../data/seedData';
import { authService, contentService, notificationsService } from '../services/api';
import { getAuthToken } from '../services/http';

export interface ToastItem {
  id: string;
  title: string;
  tone: 'success' | 'info' | 'warning' | 'danger';
}

interface AppContextValue {
  user: User | null;
  impersonatingFrom: User | null;
  authLoading: boolean;
  darkMode: boolean;
  liteMode: boolean;
  featureFlags: FeatureFlags;
  notifications: NotificationItem[];
  unreadCount: number;
  toasts: ToastItem[];
  toggleDarkMode: () => void;
  toggleLiteMode: () => void;
  showToast: (title: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;
  refreshSession: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  demoLogin: (role: UserRole, subRole?: AdminSubRole) => Promise<User>;
  logout: () => Promise<void>;
  exitImpersonation: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [impersonatingFrom, setImpersonatingFrom] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('jobznext_dark') === 'true';
    } catch {
      return false;
    }
  });
  const [liteMode, setLiteMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('jobznext_lite') === 'true';
    } catch {
      return false;
    }
  });
  const [featureFlags, setFeatureFlags] = useState<FeatureFlags>(DEFAULT_FEATURE_FLAGS);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('jobznext_dark', String(darkMode));
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem('jobznext_lite', String(liteMode));
    } catch {
      // ignore
    }
  }, [liteMode]);

  const showToast = useCallback((title: string, tone: ToastItem['tone'] = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, title, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshNotifications = useCallback(async (uid?: string) => {
    const targetId = uid || user?.id;
    if (!targetId) {
      setNotifications([]);
      return;
    }
    const items = await notificationsService.listNotifications(targetId);
    setNotifications(items);
  }, [user?.id]);

  const refreshSession = useCallback(async () => {
    setAuthLoading(true);
    try {
      const [{ user: u, impersonatingFrom: imp }, pub] = await Promise.all([
        authService.getCurrentSession(),
        contentService.getPublicConfig(),
      ]);
      setUser(u);
      setImpersonatingFrom(imp);
      setFeatureFlags(pub.featureFlags);
      if (u) {
        const items = await notificationsService.listNotifications(u.id);
        setNotifications(items);
      } else {
        setNotifications([]);
      }
    } catch (err) {
      console.error('[AppContext] Failed to refresh session:', err);
      setUser(null);
      setImpersonatingFrom(null);
      setNotifications([]);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  // Real-time Socket.IO listener on stateful Node servers (silently skips if serverless)
  useEffect(() => {
    if (!user?.id) return;
    const token = getAuthToken();
    const socket = io({
      path: '/socket.io',
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 2,
      autoConnect: true,
    });
    socket.on('notification:new', () => {
      void refreshNotifications(user.id);
    });
    socket.on('message:new', (payload) => {
      window.dispatchEvent(new CustomEvent('jobznext:message', { detail: payload }));
    });
    socket.on('connect_error', () => {
      socket.disconnect();
    });
    return () => {
      socket.disconnect();
    };
  }, [user?.id, refreshNotifications]);

  const demoLogin = async (role: UserRole, subRole?: AdminSubRole) => {
    const logged = await authService.demoLogin(role, subRole);
    setUser(logged);
    setImpersonatingFrom(null);
    const items = await notificationsService.listNotifications(logged.id);
    setNotifications(items);
    showToast(`Signed in as ${logged.name}`, 'success');
    return logged;
  };

  const logout = async () => {
    await authService.logout();
    setUser(null);
    setImpersonatingFrom(null);
    setNotifications([]);
    showToast('Signed out', 'info');
  };

  const exitImpersonation = async () => {
    const admin = await authService.exitImpersonation();
    setUser(admin);
    setImpersonatingFrom(null);
    showToast('Returned to Admin console', 'info');
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <AppContext.Provider
      value={{
        user,
        impersonatingFrom,
        authLoading,
        darkMode,
        liteMode,
        featureFlags,
        notifications,
        unreadCount,
        toasts,
        toggleDarkMode: () => setDarkMode((d) => !d),
        toggleLiteMode: () => setLiteMode((l) => !l),
        showToast,
        dismissToast,
        refreshSession,
        refreshNotifications: () => refreshNotifications(),
        demoLogin,
        logout,
        exitImpersonation,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
