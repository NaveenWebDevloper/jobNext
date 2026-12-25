import React, { useState } from 'react';
import { BellRing, Mail, Volume2 } from 'lucide-react';
import type { NotificationPreferences } from '../types';
import { useApp } from '../store/AppContext';
import { showBrowserNotification } from '../utils/browserNotifications';
import { playNotificationSound } from '../utils/notificationSound';
import { Badge, Button, Card } from './ui';

const DEFAULT_PREFS: NotificationPreferences = {
  inApp: true,
  email: true,
  browserPush: true,
  soundEnabled: true,
  categories: {
    applications: true,
    interviews: true,
    messages: true,
    jobAlerts: true,
    profileViews: true,
    billing: true,
    security: true,
    system: true,
  },
};

export function NotificationPreferencesCard() {
  const {
    user,
    featureFlags,
    soundEnabled,
    browserNotifPermission,
    requestBrowserPermission,
    updateNotificationPreferences,
    showToast,
  } = useApp();
  const [saving, setSaving] = useState(false);

  const prefs: NotificationPreferences = {
    ...DEFAULT_PREFS,
    ...(user?.notificationPreferences || {}),
    categories: {
      ...DEFAULT_PREFS.categories,
      ...(user?.notificationPreferences?.categories || {}),
    },
  };

  const patchPrefs = async (patch: Partial<NotificationPreferences>) => {
    setSaving(true);
    try {
      await updateNotificationPreferences(patch);
      showToast('Notification preferences updated', 'success');
    } catch {
      showToast('Failed to update notification preferences', 'danger');
    } finally {
      setSaving(false);
    }
  };

  const toggleCategory = async (key: keyof NotificationPreferences['categories']) => {
    await patchPrefs({
      categories: {
        ...prefs.categories,
        [key]: !prefs.categories[key],
      },
    });
  };

  const categoryRows: { key: keyof NotificationPreferences['categories']; label: string; desc: string }[] = [
    { key: 'applications', label: 'Applications & Hiring Updates', desc: 'Job applications, shortlists, rejections, and selections' },
    { key: 'interviews', label: 'Interview Invites & Schedules', desc: 'Scheduled interviews, confirmations, reschedules, and reminders' },
    { key: 'messages', label: 'Direct Recruiter / Candidate Chat', desc: 'Real-time messages and unread email alerts' },
    { key: 'jobAlerts', label: 'Job Alerts & Followed Companies', desc: 'Instant and daily job matches matching your alerts' },
    { key: 'profileViews', label: 'Profile Views & Resume Downloads', desc: 'When a verified recruiter views your profile or downloads your resume' },
    ...(featureFlags.paidPlans
      ? [{ key: 'billing' as const, label: 'Billing, Invoices & Refunds', desc: 'Payment receipts, plan activations, and credit notes' }]
      : []),
    { key: 'system', label: 'System, Verification & Support', desc: 'Company verification, job moderation, and support ticket replies' },
  ];

  return (
    <Card className="p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[var(--text)] flex items-center gap-2">
            <BellRing className="h-4 w-4 text-[var(--primary)]" />
            Notifications, Email & Sound Alerts
          </h2>
          <p className="text-xs text-[var(--muted)]">
            Control real-time browser pop-ups, notification chimes, and email alerts.
          </p>
        </div>
        {saving && <Badge tone="info">Saving…</Badge>}
      </div>

      {/* Master Channels */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border)] p-3 text-xs cursor-pointer">
          <div>
            <p className="font-semibold text-[var(--text)] flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 text-[var(--primary)]" /> Email Notifications
            </p>
            <p className="mt-0.5 text-[var(--muted)]">Receive detailed emails for actions & updates</p>
          </div>
          <input
            type="checkbox"
            checked={prefs.email}
            onChange={() => void patchPrefs({ email: !prefs.email })}
          />
        </label>

        <label className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border)] p-3 text-xs cursor-pointer">
          <div>
            <p className="font-semibold text-[var(--text)] flex items-center gap-1.5">
              <Volume2 className="h-3.5 w-3.5 text-[var(--primary)]" /> Notification Sound Chime
            </p>
            <p className="mt-0.5 text-[var(--muted)]">Play crisp chime when live alerts arrive</p>
          </div>
          <input
            type="checkbox"
            checked={soundEnabled}
            onChange={() => void patchPrefs({ soundEnabled: !soundEnabled })}
          />
        </label>
      </div>

      {/* Browser Desktop Permission + Live Test Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5 text-xs">
        <div>
          <p className="font-semibold text-[var(--text)]">
            Browser Desktop Notifications:{' '}
            <Badge
              tone={
                browserNotifPermission === 'granted'
                  ? 'success'
                  : browserNotifPermission === 'denied'
                    ? 'danger'
                    : 'warning'
              }
            >
              {browserNotifPermission === 'unsupported'
                ? 'Unsupported'
                : browserNotifPermission.toUpperCase()}
            </Badge>
          </p>
          <p className="mt-1 text-[var(--muted)]">
            {browserNotifPermission === 'denied'
              ? 'Blocked in browser settings. Allow notifications in your browser address bar to enable desktop pop-ups.'
              : 'Show native browser pop-ups for new applications, interviews, and chat messages.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {browserNotifPermission === 'default' && (
            <Button size="sm" onClick={() => void requestBrowserPermission()}>
              Enable Desktop Alerts
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              playNotificationSound('success');
              showToast('Test Notification', 'success', {
                body: 'Pop-up toast and notification chime are working!',
              });
              if (browserNotifPermission === 'granted') {
                showBrowserNotification({
                  title: 'JobzNext Test Alert',
                  body: 'Desktop notifications & sound are active.',
                });
              }
            }}
          >
            Test Sound & Pop-up
          </Button>
        </div>
      </div>

      {/* Category Granular Toggles */}
      <div className="space-y-2">
        <p className="text-xs font-bold text-[var(--text)]">Notification Categories</p>
        <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
          {categoryRows.map((row) => (
            <label
              key={row.key}
              className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs cursor-pointer hover:bg-[var(--surface-muted)]/40"
            >
              <div>
                <p className="font-semibold text-[var(--text)]">{row.label}</p>
                <p className="text-[11px] text-[var(--muted)]">{row.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={prefs.categories[row.key]}
                onChange={() => void toggleCategory(row.key)}
              />
            </label>
          ))}
        </div>
        <p className="text-[11px] text-[var(--muted)]">
          Note: Critical account security alerts (password resets, OTPs, lockouts) and payment receipts are always sent.
        </p>
      </div>
    </Card>
  );
}

