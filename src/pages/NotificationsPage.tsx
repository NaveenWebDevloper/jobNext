import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  BellRing,
  CheckCheck,
  Settings,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { NotificationPreferencesCard } from '../components/NotificationPreferencesCard';
import { Badge, Button, Card, EmptyState } from '../components/ui';

const TYPE_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'application', label: 'Applications' },
  { id: 'interview', label: 'Interviews' },
  { id: 'message', label: 'Messages' },
  { id: 'alert', label: 'Job Alerts' },
  { id: 'system', label: 'System & Billing' },
] as const;

export function NotificationsPage() {
  const {
    notifications,
    unreadCount,
    soundEnabled,
    toggleSoundEnabled,
    browserNotifPermission,
    requestBrowserPermission,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    refreshNotifications,
  } = useApp();
  const navigate = useNavigate();

  const [filter, setFilter] = useState<string>('all');
  const [showPrefs, setShowPrefs] = useState(false);

  useEffect(() => {
    document.title = 'Notifications Center — JobzNext';
    void refreshNotifications();
  }, [refreshNotifications]);

  const filtered = notifications.filter((n) => {
    if (filter === 'all') return true;
    if (filter === 'unread') return !n.read;
    if (filter === 'system') return n.type === 'system' || n.type === 'job' || n.type === 'promo';
    return n.type === filter;
  });

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-[var(--text)] flex items-center gap-2">
            <Bell className="h-5 w-5 text-[var(--primary)]" />
            Notifications Center
            {unreadCount > 0 && <Badge tone="primary">{unreadCount} unread</Badge>}
          </h1>
          <p className="text-xs text-[var(--muted)]">
            Real-time application updates, interview invites, job alerts, and security notices.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void toggleSoundEnabled()}
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            {soundEnabled ? 'Sound On' : 'Muted'}
          </Button>
          {browserNotifPermission === 'default' && (
            <Button size="sm" onClick={() => void requestBrowserPermission()}>
              <BellRing className="h-3.5 w-3.5" />
              Enable Desktop Alerts
            </Button>
          )}
          {unreadCount > 0 && (
            <Button variant="outline" size="sm" onClick={() => void markAllNotificationsRead()}>
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </Button>
          )}
          <Button
            variant={showPrefs ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setShowPrefs((s) => !s)}
          >
            <Settings className="h-3.5 w-3.5" />
            Preferences
          </Button>
        </div>
      </div>

      {showPrefs && <NotificationPreferencesCard />}

      <div className="flex flex-wrap gap-1.5">
        {TYPE_FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              filter === f.id
                ? 'bg-[var(--primary)] text-white'
                : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--text)]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No notifications in this view"
          description="When you register, apply to jobs, receive interview invites, or get messages, updates will appear here immediately."
          icon={<Bell className="h-6 w-6" />}
        />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((n) => (
            <Card
              key={n.id}
              className={`p-4 transition-colors ${
                n.read ? 'opacity-85' : 'border-[var(--primary)]/40 bg-[var(--primary-soft)]/30'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (!n.read) void markNotificationRead(n.id);
                    if (n.link) navigate(n.link);
                  }}
                  className="min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    {!n.read && <span className="h-2 w-2 rounded-full bg-[var(--primary)] shrink-0" />}
                    <p className="text-sm font-bold text-[var(--text)]">{n.title}</p>
                    <Badge tone="neutral">{n.type}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-[var(--muted)] leading-relaxed">{n.body}</p>
                  <div className="mt-2 flex items-center gap-3 text-[11px] text-[var(--muted)]">
                    <span>
                      {new Date(n.createdAt).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    {n.link && <span className="font-semibold text-[var(--primary)]">Open →</span>}
                  </div>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  {!n.read && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void markNotificationRead(n.id)}
                      title="Mark as read"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void deleteNotification(n.id)}
                    title="Delete notification"
                    className="text-[var(--muted)] hover:text-[var(--danger)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

