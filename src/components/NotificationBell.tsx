import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, BellRing, CheckCheck, Volume2, VolumeX } from 'lucide-react';
import { useApp } from '../store/AppContext';

export function NotificationBell({ darkHeader = false }: { darkHeader?: boolean }) {
  const {
    user,
    notifications,
    unreadCount,
    soundEnabled,
    toggleSoundEnabled,
    browserNotifPermission,
    requestBrowserPermission,
    markNotificationRead,
    markAllNotificationsRead,
  } = useApp();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const notificationsHref =
    user?.role === 'admin'
      ? '/admin/notifications'
      : user?.role === 'employer' || user?.role === 'agency' || user?.role === 'recruiter'
        ? '/employer/notifications'
        : '/dashboard/notifications';

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Notifications"
        className={`relative flex h-8 w-8 items-center justify-center rounded-full transition-colors cursor-pointer ${
          darkHeader
            ? 'text-slate-300 hover:bg-slate-800 hover:text-white'
            : 'text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]'
        }`}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--danger)] px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] p-3 shadow-2xl z-50">
          <div className="mb-2 flex items-center justify-between border-b border-[var(--border)] pb-2">
            <span className="text-xs font-bold text-[var(--text)]">
              Notifications ({unreadCount} unread)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void toggleSoundEnabled()}
                title={soundEnabled ? 'Mute notification sounds' : 'Unmute notification sounds'}
                className="rounded-lg p-1 text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)] cursor-pointer"
              >
                {soundEnabled ? <Volume2 className="h-3.5 w-3.5 text-[var(--primary)]" /> : <VolumeX className="h-3.5 w-3.5" />}
              </button>
              {user && unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void markAllNotificationsRead()}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                >
                  <CheckCheck className="h-3 w-3" />
                  Mark all read
                </button>
              )}
            </div>
          </div>

          {user && browserNotifPermission === 'default' && (
            <button
              type="button"
              onClick={() => void requestBrowserPermission()}
              className="mb-2 flex w-full items-center justify-between gap-2 rounded-xl border border-blue-200 bg-[var(--primary-soft)] px-3 py-2 text-left text-[11px] font-semibold text-[var(--primary)] hover:brightness-95 cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                <BellRing className="h-3.5 w-3.5 shrink-0" />
                Enable browser pop-up alerts & sound
              </span>
              <span className="underline shrink-0">Enable</span>
            </button>
          )}

          {notifications.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--muted)]">
              {user
                ? 'You are all caught up.'
                : 'Sign in to view job alerts, application updates & interview reminders.'}
            </p>
          ) : (
            <div className="max-h-72 space-y-1.5 overflow-y-auto pr-0.5">
              {notifications.slice(0, 6).map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    if (!n.read) void markNotificationRead(n.id);
                    setOpen(false);
                    navigate(n.link || notificationsHref);
                  }}
                  className={`block w-full rounded-xl p-2.5 text-left text-xs transition-colors hover:bg-[var(--surface-muted)] cursor-pointer ${
                    n.read ? 'opacity-75' : 'bg-[var(--primary-soft)]/55'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-[var(--text)] leading-snug">{n.title}</p>
                    {!n.read && (
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[var(--primary)]" />
                    )}
                  </div>
                  <p className="mt-0.5 text-[var(--muted)] line-clamp-2">{n.body}</p>
                  <p className="mt-1 text-[10px] text-[var(--muted)]">
                    {new Date(n.createdAt).toLocaleString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </button>
              ))}
            </div>
          )}

          {user && (
            <div className="mt-2 border-t border-[var(--border)] pt-2 text-center">
              <Link
                to={notificationsHref}
                onClick={() => setOpen(false)}
                className="text-xs font-semibold text-[var(--primary)] hover:underline"
              >
                View all notifications →
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

