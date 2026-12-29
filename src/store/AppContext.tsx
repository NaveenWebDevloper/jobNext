import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import type {
  AdminSubRole,
  FeatureFlags,
  NotificationItem,
  NotificationPreferences,
  User,
  UserRole,
} from '../types';
import { DEFAULT_FEATURE_FLAGS } from '../data/seedData';
import { authService, contentService, notificationsService } from '../services/api';
import { getAuthToken } from '../services/http';
import {
  getBrowserNotificationPermission,
  requestBrowserNotificationPermission,
  showBrowserNotification,
  type BrowserNotifPermission,
} from '../utils/browserNotifications';
import {
  initNotificationAudioUnlock,
  playNotificationSound,
  type SoundCue,
} from '../utils/notificationSound';

export interface ToastItem {
  id: string;
  title: string;
  body?: string;
  link?: string;
  tone: 'success' | 'info' | 'warning' | 'danger';
}

export interface ShowToastOptions {
  body?: string;
  link?: string;
  soundCue?: SoundCue | false;
  durationMs?: number;
}

interface AppContextValue {
  user: User | null;
  impersonatingFrom: User | null;
  authLoading: boolean;
  darkMode: boolean;
  liteMode: boolean;
  soundEnabled: boolean;
  browserNotifPermission: BrowserNotifPermission;
  featureFlags: FeatureFlags;
  notifications: NotificationItem[];
  unreadCount: number;
  toasts: ToastItem[];
  toggleDarkMode: () => void;
  toggleLiteMode: () => void;
  toggleSoundEnabled: () => Promise<void>;
  requestBrowserPermission: () => Promise<BrowserNotifPermission>;
  showToast: (title: string, tone?: ToastItem['tone'], options?: ShowToastOptions) => void;
  dismissToast: (id: string) => void;
  refreshSession: (opts?: { silent?: boolean }) => Promise<void>;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  updateNotificationPreferences: (prefs: Partial<NotificationPreferences>) => Promise<void>;
  demoLogin: (role: UserRole, subRole?: AdminSubRole) => Promise<User>;
  logout: () => Promise<void>;
  exitImpersonation: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function navigateSpa(link?: string) {
  if (!link) return;
  window.dispatchEvent(new CustomEvent('jobznext:navigate', { detail: link }));
}

function mapNotifTone(n: NotificationItem): ToastItem['tone'] {
  if (n.soundCue === 'success') return 'success';
  if (n.soundCue === 'alert' || n.priority === 'high') return 'warning';
  if (n.type === 'application' || n.type === 'interview') return 'info';
  return 'info';
}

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
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('jobznext_sound');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [browserNotifPermission, setBrowserNotifPermission] = useState<BrowserNotifPermission>(() =>
    getBrowserNotificationPermission()
  );
  const [featureFlags, setFeatureFlags] = useState<FeatureFlags>(DEFAULT_FEATURE_FLAGS);
  const [realtimeSocketEnabled, setRealtimeSocketEnabled] = useState<boolean>(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const bootstrappedForUserRef = useRef<string | null>(null);
  const userRef = useRef<User | null>(null);
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  const lastNotifPollAtRef = useRef<number>(0);
  const hasBootstrappedSessionRef = useRef<boolean>(false);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    initNotificationAudioUnlock();
  }, []);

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

  const showToast = useCallback(
    (title: string, tone: ToastItem['tone'] = 'info', options?: ShowToastOptions) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [
        ...prev.slice(-4),
        { id, title, body: options?.body, link: options?.link, tone },
      ]);
      if (options?.soundCue && soundEnabledRef.current) {
        playNotificationSound(options.soundCue);
      }
      const timeout = options?.durationMs ?? 4500;
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, timeout);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const announceNewNotifications = useCallback(
    (items: NotificationItem[]) => {
      const currentUser = userRef.current;
      const browserEnabled = currentUser?.notificationPreferences?.browserPush !== false;
      const allowSound =
        soundEnabledRef.current && currentUser?.notificationPreferences?.soundEnabled !== false;

      const fresh = items.filter((n) => !n.read && !seenNotifIdsRef.current.has(n.id));
      for (const n of items) {
        seenNotifIdsRef.current.add(n.id);
      }

      if (fresh.length === 0) return;

      const latest = fresh[0];
      if (allowSound) {
        playNotificationSound(latest.soundCue || (latest.priority === 'high' ? 'alert' : 'default'));
      }

      for (const n of fresh.slice(0, 3)) {
        showToast(n.title, mapNotifTone(n), {
          body: n.body,
          link: n.link,
          durationMs: 5500,
        });
        if (browserEnabled) {
          showBrowserNotification({
            title: n.title,
            body: n.body,
            tag: n.id,
            onClick: () => navigateSpa(n.link),
          });
        }
      }
    },
    [showToast]
  );

  const refreshNotifications = useCallback(
    async (uid?: string) => {
      const targetId = uid || userRef.current?.id;
      if (!targetId) {
        setNotifications([]);
        return;
      }
      lastNotifPollAtRef.current = Date.now();
      try {
        const items = await notificationsService.listNotifications(targetId, { limit: 30 });
        setNotifications(items);

        if (bootstrappedForUserRef.current !== targetId) {
          seenNotifIdsRef.current = new Set(items.map((n) => n.id));
          bootstrappedForUserRef.current = targetId;
        } else {
          announceNewNotifications(items);
        }
      } catch {
        // ignore transient network errors during background poll
      }
    },
    [announceNewNotifications]
  );

  const refreshSession = useCallback(async (opts?: { silent?: boolean }) => {
    const isInitialLoad = !hasBootstrappedSessionRef.current;
    const shouldShowLoader = opts?.silent === false || (isInitialLoad && opts?.silent !== true);
    if (shouldShowLoader) {
      setAuthLoading(true);
    }
    try {
      const [{ user: u, impersonatingFrom: imp }, pub] = await Promise.all([
        authService.getCurrentSession(),
        contentService.getPublicConfig(),
      ]);
      setUser(u);
      userRef.current = u;
      setImpersonatingFrom(imp);
      setFeatureFlags({ ...DEFAULT_FEATURE_FLAGS, ...(pub.featureFlags || {}) });
      setRealtimeSocketEnabled(Boolean(pub.realtimeSocket));
      if (u) {
        if (u.notificationPreferences?.soundEnabled !== undefined) {
          setSoundEnabled(u.notificationPreferences.soundEnabled);
        }
        lastNotifPollAtRef.current = Date.now();
        const items = await notificationsService.listNotifications(u.id, { limit: 30 });
        setNotifications(items);
        seenNotifIdsRef.current = new Set(items.map((n) => n.id));
        bootstrappedForUserRef.current = u.id;
      } else {
        setNotifications([]);
        seenNotifIdsRef.current = new Set();
        bootstrappedForUserRef.current = null;
      }
      hasBootstrappedSessionRef.current = true;
    } catch (err) {
      console.error('[AppContext] Failed to refresh session:', err);
      if (isInitialLoad) {
        setUser(null);
        setImpersonatingFrom(null);
        setNotifications([]);
      }
    } finally {
      if (shouldShowLoader) {
        setAuthLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    refreshSession({ silent: false });
  }, [refreshSession]);

  // Real-time Socket.IO listener (stateful Node only, lazy-loaded) + visibility-aware polling fallback (Vercel serverless)
  useEffect(() => {
    if (!user?.id) return;
    const uid = user.id;
    let disposed = false;
    let socket: Socket | null = null;
    let socketConnected = false;

    if (realtimeSocketEnabled) {
      const token = getAuthToken();
      void import('socket.io-client')
        .then(({ io }) => {
          if (disposed) return;
          socket = io({
            path: '/socket.io',
            auth: { token },
            transports: ['websocket', 'polling'],
            reconnectionAttempts: 2,
            autoConnect: true,
          });
          socket.on('connect', () => {
            socketConnected = true;
          });
          socket.on('disconnect', () => {
            socketConnected = false;
          });
          socket.on('notification:new', () => {
            void refreshNotifications(uid);
          });
          socket.on('message:new', (payload) => {
            window.dispatchEvent(new CustomEvent('jobznext:message', { detail: payload }));
            void refreshNotifications(uid);
          });
        })
        .catch(() => {
          // ignore lazy socket client load errors
        });
    }

    const interval = setInterval(() => {
      if (
        !socketConnected &&
        document.visibilityState === 'visible' &&
        (typeof navigator === 'undefined' || navigator.onLine !== false)
      ) {
        void refreshNotifications(uid);
      }
    }, 45000);

    const onVisibilityOrFocus = () => {
      if (document.visibilityState !== 'visible') return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (Date.now() - lastNotifPollAtRef.current < 10000) return;
      void refreshNotifications(uid);
    };
    window.addEventListener('focus', onVisibilityOrFocus);
    document.addEventListener('visibilitychange', onVisibilityOrFocus);

    return () => {
      disposed = true;
      socket?.disconnect();
      clearInterval(interval);
      window.removeEventListener('focus', onVisibilityOrFocus);
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
    };
  }, [user?.id, realtimeSocketEnabled, refreshNotifications]);

  const toggleSoundEnabled = useCallback(async () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    try {
      localStorage.setItem('jobznext_sound', String(next));
    } catch {
      // ignore
    }
    if (next) {
      playNotificationSound('success');
    }
    if (userRef.current) {
      try {
        const updated = await notificationsService.updatePreferences({ soundEnabled: next });
        setUser(updated);
      } catch {
        // ignore
      }
    }
  }, [soundEnabled]);

  const requestBrowserPermission = useCallback(async () => {
    const perm = await requestBrowserNotificationPermission();
    setBrowserNotifPermission(perm);
    if (perm === 'granted') {
      showBrowserNotification({
        title: 'JobzNext Desktop Alerts Enabled',
        body: 'You will now receive instant alerts for applications, interviews, and messages.',
      });
      if (soundEnabledRef.current) {
        playNotificationSound('success');
      }
      if (userRef.current) {
        try {
          const updated = await notificationsService.updatePreferences({ browserPush: true });
          setUser(updated);
        } catch {
          // ignore
        }
      }
    }
    return perm;
  }, []);

  const markNotificationRead = useCallback(async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    await notificationsService.markRead(id);
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    if (!userRef.current) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    await notificationsService.markAllRead(userRef.current.id);
  }, []);

  const deleteNotification = useCallback(async (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    await notificationsService.deleteNotification(id);
  }, []);

  const updateNotificationPreferences = useCallback(
    async (prefs: Partial<NotificationPreferences>) => {
      const updated = await notificationsService.updatePreferences(prefs);
      setUser(updated);
      if (prefs.soundEnabled !== undefined) {
        setSoundEnabled(prefs.soundEnabled);
        try {
          localStorage.setItem('jobznext_sound', String(prefs.soundEnabled));
        } catch {
          // ignore
        }
      }
    },
    []
  );

  const toggleDarkMode = useCallback(() => setDarkMode((d) => !d), []);
  const toggleLiteMode = useCallback(() => setLiteMode((l) => !l), []);
  const refreshNotificationsStable = useCallback(() => refreshNotifications(), [refreshNotifications]);

  const demoLogin = useCallback(async (role: UserRole, subRole?: AdminSubRole) => {
    const logged = await authService.demoLogin(role, subRole);
    setUser(logged);
    userRef.current = logged;
    setImpersonatingFrom(null);
    const items = await notificationsService.listNotifications(logged.id);
    setNotifications(items);
    seenNotifIdsRef.current = new Set(items.map((n) => n.id));
    bootstrappedForUserRef.current = logged.id;
    showToast(`Signed in as ${logged.name}`, 'success');
    return logged;
  }, [showToast]);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    userRef.current = null;
    setImpersonatingFrom(null);
    setNotifications([]);
    seenNotifIdsRef.current = new Set();
    bootstrappedForUserRef.current = null;
    showToast('Signed out', 'info');
  }, [showToast]);

  const exitImpersonation = useCallback(async () => {
    const admin = await authService.exitImpersonation();
    setUser(admin);
    userRef.current = admin;
    setImpersonatingFrom(null);
    showToast('Returned to Admin console', 'info');
  }, [showToast]);

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  const contextValue = useMemo(
    () => ({
      user,
      impersonatingFrom,
      authLoading,
      darkMode,
      liteMode,
      soundEnabled,
      browserNotifPermission,
      featureFlags,
      notifications,
      unreadCount,
      toasts,
      toggleDarkMode,
      toggleLiteMode,
      toggleSoundEnabled,
      requestBrowserPermission,
      showToast,
      dismissToast,
      refreshSession,
      refreshNotifications: refreshNotificationsStable,
      markNotificationRead,
      markAllNotificationsRead,
      deleteNotification,
      updateNotificationPreferences,
      demoLogin,
      logout,
      exitImpersonation,
    }),
    [
      user,
      impersonatingFrom,
      authLoading,
      darkMode,
      liteMode,
      soundEnabled,
      browserNotifPermission,
      featureFlags,
      notifications,
      unreadCount,
      toasts,
      toggleDarkMode,
      toggleLiteMode,
      toggleSoundEnabled,
      requestBrowserPermission,
      showToast,
      dismissToast,
      refreshSession,
      refreshNotificationsStable,
      markNotificationRead,
      markAllNotificationsRead,
      deleteNotification,
      updateNotificationPreferences,
      demoLogin,
      logout,
      exitImpersonation,
    ]
  );

  return (
    <AppContext.Provider value={contextValue}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
