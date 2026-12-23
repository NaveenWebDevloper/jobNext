import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Award,
  Bell,
  Briefcase,
  CheckCircle2,
  Download,
  Flame,
  Laptop,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { Application, Job, JobAlert, MessageThread, SectorId } from '../../types';
import { ALL_DISTRICTS, SECTORS } from '../../data/masters';
import {
  alertsService,
  applicationsService,
  authService,
  jobsService,
  notificationsService,
} from '../../services/api';
import { computeJobMatch, computeProfileCompleteness } from '../../utils/domainLogic';
import { useI18n } from '../../i18n';
import { useApp } from '../../store/AppContext';
import {
  AlertBox,
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  ProgressBar,
  Select,
  Skeleton,
} from '../../components/ui';
import { JobCard, StatCard } from '../../components/cards/DomainCards';

export function SeekerHomePage() {
  const { user, refreshSession, showToast } = useApp();
  const [apps, setApps] = useState<Application[]>([]);
  const [recJobs, setRecJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [obStep, setObStep] = useState(1);
  const [obCategory, setObCategory] = useState<'fresher' | 'experienced' | 'returning' | 'blue_collar'>('fresher');
  const [obDistrict, setObDistrict] = useState('Hyderabad');
  const [obSector, setObSector] = useState<SectorId>('it-software');

  useEffect(() => {
    document.title = 'Dashboard — JobzNext';
    if (!user) return;
    if (user.profile && !user.profile.onboardingCompleted) {
      setOnboardingOpen(true);
    }
    Promise.all([
      applicationsService.getSeekerApplications(user.id),
      jobsService.searchJobs({ district: user.profile?.preferredDistricts?.[0], limit: 4 }),
    ]).then(([a, j]) => {
      setApps(a);
      setRecJobs(j.items);
      setLoading(false);
    });
  }, [user]);

  const completeness = computeProfileCompleteness(user);

  const finishOnboarding = async () => {
    if (!user?.profile) return;
    await authService.updateUser(user.id, {
      profile: {
        ...user.profile,
        seekerCategory: obCategory,
        preferredDistricts: [obDistrict],
        preferredSectors: [obSector],
        onboardingCompleted: true,
      },
    });
    await refreshSession();
    setOnboardingOpen(false);
    showToast('Preferences saved!', 'success');
  };

  if (loading) return <Skeleton className="h-64" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[var(--text)]">Welcome, {user?.name}</h1>
          <p className="text-xs text-[var(--muted)]">
            Track applications, manage job alerts, and keep your profile 100% ready.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="warning">
            <Flame className="h-3.5 w-3.5" /> {user?.profile?.streakDays || 1} day streak
          </Badge>
          <Badge tone="primary">
            <Award className="h-3.5 w-3.5" /> {user?.profile?.xp || 50} XP
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label="Profile Strength" value={`${completeness.percent}%`} subtext="Next: add skills/resume" />
        <StatCard label="Applications" value={apps.length} subtext={`${apps.filter((a) => a.status === 'interview').length} interviews`} />
        <StatCard label="Saved Jobs" value={user?.savedJobIds?.length || 0} subtext="Ready to apply" />
        <StatCard label="Referral Points" value="150" subtext="Invite friends to earn XP" />
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[var(--text)]">Profile Completeness ({completeness.percent}%)</h2>
            <p className="text-xs text-[var(--muted)]">
              {completeness.nextSteps[0]?.label || 'Your profile is complete! Employers can discover you easily.'}
            </p>
          </div>
          <Link to="/dashboard/profile">
            <Button size="sm">Edit Profile & Resume</Button>
          </Link>
        </div>
        <div className="mt-3">
          <ProgressBar value={completeness.percent} />
        </div>
      </Card>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-[var(--text)]">Recommended Jobs Near You</h2>
          <Link to="/jobs" className="text-xs font-semibold text-[var(--primary)] hover:underline">
            Explore all →
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {recJobs.map((j) => (
            <JobCard
              key={j.id}
              job={j}
              matchScore={computeJobMatch(j, user?.profile).score}
            />
          ))}
        </div>
      </div>

      {/* 3-Step Skippable Onboarding Wizard */}
      <Modal open={onboardingOpen} onClose={() => setOnboardingOpen(false)} title={`Quick Setup (Step ${obStep} of 3)`}>
        <div className="space-y-4">
          {obStep === 1 && (
            <div className="space-y-2">
              <p className="text-sm font-semibold">Which best describes you?</p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'fresher', label: 'Fresher / Student' },
                  { id: 'experienced', label: 'Experienced Professional' },
                  { id: 'blue_collar', label: 'ITI / Trade / Technician' },
                  { id: 'returning', label: 'Woman Returning to Work' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setObCategory(opt.id as typeof obCategory)}
                    className={`rounded-xl border p-3 text-left text-xs font-semibold cursor-pointer ${
                      obCategory === opt.id ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]' : 'border-[var(--border)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {obStep === 2 && (
            <Select label="Preferred Sector" value={obSector} onChange={(e) => setObSector(e.target.value as SectorId)}>
              {SECTORS.map((s) => (
                <option key={s.id} value={s.id}>{s.nameEn}</option>
              ))}
            </Select>
          )}
          {obStep === 3 && (
            <Select label="Preferred District" value={obDistrict} onChange={(e) => setObDistrict(e.target.value)}>
              {ALL_DISTRICTS.map((d) => (
                <option key={d.id} value={d.nameEn}>{d.nameEn} ({d.state})</option>
              ))}
            </Select>
          )}
          <div className="flex justify-between pt-2">
            <Button variant="ghost" size="sm" onClick={() => setOnboardingOpen(false)}>Skip for now</Button>
            {obStep < 3 ? (
              <Button size="sm" onClick={() => setObStep((s) => s + 1)}>Next</Button>
            ) : (
              <Button size="sm" onClick={finishOnboarding}>Save Preferences</Button>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}

export function SeekerApplicationsPage() {
  const { user, showToast } = useApp();
  const [apps, setApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const list = await applicationsService.getSeekerApplications(user.id);
    setApps(list);
    setLoading(false);
  };

  useEffect(() => {
    document.title = 'My Applications — JobzNext';
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const handleWithdraw = async (appId: string) => {
    await applicationsService.updateApplicationStatus(appId, 'withdrawn', 'Withdrawn by candidate');
    showToast('Application withdrawn', 'info');
    load();
  };

  const statusTone = (status: Application['status']) => {
    if (status === 'selected') return 'success';
    if (status === 'interview' || status === 'shortlisted') return 'primary';
    if (status === 'rejected' || status === 'withdrawn') return 'danger';
    return 'neutral';
  };

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold text-[var(--text)]">My Applications ({apps.length})</h1>
      {loading ? (
        <Skeleton className="h-48" />
      ) : apps.length === 0 ? (
        <EmptyState
          title="No applications yet"
          description="Apply to verified jobs across Andhra Pradesh & Telangana in 2 taps."
          actionLabel="Browse Jobs"
          onAction={() => (window.location.href = '/jobs')}
        />
      ) : (
        <div className="space-y-4">
          {apps.map((app) => (
            <Card key={app.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Link to={`/jobs/${app.jobId}`} className="text-base font-bold text-[var(--text)] hover:text-[var(--primary)]">
                    {app.jobTitle}
                  </Link>
                  <p className="text-xs text-[var(--muted)]">
                    {app.companyName} · Resume: {app.resumeName} · Match {app.matchScore}%
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={statusTone(app.status)} className="capitalize">{app.status}</Badge>
                  {app.status !== 'withdrawn' && app.status !== 'selected' && (
                    <Button variant="outline" size="sm" onClick={() => handleWithdraw(app.id)}>
                      Withdraw
                    </Button>
                  )}
                </div>
              </div>

              {app.interviewSlot && (
                <div className="mt-3 rounded-xl bg-[var(--primary-soft)] p-3 text-xs">
                  <strong>Interview Scheduled:</strong> {app.interviewSlot.date} at {app.interviewSlot.time} ({app.interviewSlot.mode}) — {app.interviewSlot.locationOrLink}
                </div>
              )}

              {/* Vertical Status Timeline */}
              <div className="mt-4 border-l-2 border-[var(--border)] pl-4 space-y-2.5">
                {(app.timeline || []).map((ev, idx) => (
                  <div key={idx} className="relative text-xs">
                    <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-[var(--primary)]" />
                    <p className="font-semibold text-[var(--text)]">{ev.label}</p>
                    <p className="text-[11px] text-[var(--muted)]">{ev.at.slice(0, 10)}</p>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function SeekerSavedJobsPage() {
  const { user, refreshSession, showToast } = useApp();
  const navigate = useNavigate();
  const [savedJobs, setSavedJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = 'Saved Jobs — JobzNext';
    async function load() {
      const ids = user?.savedJobIds || [];
      if (ids.length === 0) {
        setSavedJobs([]);
        setLoading(false);
        return;
      }
      const res = await jobsService.searchJobs({ limit: 400 });
      setSavedJobs(res.items.filter((j) => ids.includes(j.id)));
      setLoading(false);
    }
    load();
  }, [user?.savedJobIds]);

  const unsave = async (jobId: string) => {
    if (!user) return;
    const next = (user.savedJobIds || []).filter((id) => id !== jobId);
    await authService.updateUser(user.id, { savedJobIds: next });
    await refreshSession();
    showToast('Removed from saved jobs', 'info');
  };

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold text-[var(--text)]">Saved Jobs ({savedJobs.length})</h1>
      {loading ? (
        <Skeleton className="h-44" />
      ) : savedJobs.length === 0 ? (
        <EmptyState
          title="No saved jobs"
          description="Tap the bookmark icon on any job card to save it for later."
          actionLabel="Find Jobs"
          onAction={() => navigate('/jobs')}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {savedJobs.map((j) => (
            <JobCard key={j.id} job={j} saved onToggleSave={unsave} />
          ))}
        </div>
      )}
    </div>
  );
}

export function SeekerAlertsPage() {
  const { user, showToast } = useApp();
  const [alerts, setAlerts] = useState<JobAlert[]>([]);
  const [title, setTitle] = useState('');
  const [keywords, setKeywords] = useState('');
  const [district, setDistrict] = useState('Hyderabad');
  const [frequency, setFrequency] = useState<JobAlert['frequency']>('daily');
  const [whatsapp, setWhatsapp] = useState(true);
  const [sms, setSms] = useState(false);

  const load = async () => {
    if (!user) return;
    setAlerts(await alertsService.listAlerts(user.id));
  };

  useEffect(() => {
    document.title = 'Job Alerts — JobzNext';
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
      await alertsService.createAlert({
        userId: user.id,
        title: title.trim() || `${keywords} in ${district}`,
        keywords,
        district,
        frequency,
        channels: { email: true, inApp: true, sms, whatsapp },
        active: true,
      });
      setTitle('');
      setKeywords('');
      showToast('Job alert created', 'success');
      load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Alert limit reached', 'danger');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-[var(--text)]">Job Alerts ({alerts.length}/10)</h1>
          <p className="text-xs text-[var(--muted)]">Receive instant, daily, or weekly alerts via App, Email, SMS, or WhatsApp.</p>
        </div>
      </div>

      <Card className="p-5">
        <h2 className="mb-3 text-sm font-bold">Create New Job Alert</h2>
        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input label="Alert Name" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Vizag Electrician" required />
          <Input label="Keywords / Skills" value={keywords} onChange={(e) => setKeywords(e.target.value)} placeholder="React, Electrician, Nurse" required />
          <Select label="District" value={district} onChange={(e) => setDistrict(e.target.value)}>
            {ALL_DISTRICTS.map((d) => (
              <option key={d.id} value={d.nameEn}>{d.nameEn}</option>
            ))}
          </Select>
          <Select label="Frequency" value={frequency} onChange={(e) => setFrequency(e.target.value as JobAlert['frequency'])}>
            <option value="instant">Instant</option>
            <option value="daily">Daily Digest</option>
            <option value="weekly">Weekly Summary</option>
          </Select>
          <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center justify-between gap-4 pt-1">
            <div className="flex flex-wrap gap-4 text-xs">
              <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked disabled /> In-App & Email</label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={whatsapp} onChange={(e) => setWhatsapp(e.target.checked)} /> WhatsApp Alerts
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={sms} onChange={(e) => setSms(e.target.checked)} /> SMS Alerts
              </label>
            </div>
            <Button type="submit" size="sm">
              <Plus className="h-3.5 w-3.5" /> Create Alert
            </Button>
          </div>
        </form>
      </Card>

      <div className="space-y-3">
        {alerts.map((a) => (
          <Card key={a.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[var(--primary)]" />
                <span className="text-sm font-bold text-[var(--text)]">{a.title}</span>
                <Badge tone={a.active ? 'success' : 'neutral'}>{a.active ? 'Active' : 'Paused'}</Badge>
              </div>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Keywords: {a.keywords} · District: {a.district || 'Any'} · {a.frequency} · Channels:{' '}
                {[
                  a.channels.email && 'Email',
                  a.channels.inApp && 'In-App',
                  a.channels.whatsapp && 'WhatsApp',
                  a.channels.sms && 'SMS',
                ]
                  .filter(Boolean)
                  .join(', ')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  await alertsService.toggleAlert(a.id, !a.active);
                  load();
                }}
              >
                {a.active ? 'Pause' : 'Resume'}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Delete alert ${a.title}`}
                onClick={async () => {
                  await alertsService.deleteAlert(a.id);
                  showToast('Alert deleted', 'info');
                  load();
                }}
              >
                <Trash2 className="h-4 w-4 text-[var(--danger)]" />
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function SeekerMessagesPage() {
  const { user, notifications, refreshNotifications, showToast } = useApp();
  const [threads, setThreads] = useState<MessageThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string>('');
  const [msgText, setMsgText] = useState('');

  const loadThreads = async () => {
    if (!user) return;
    const t = await notificationsService.listThreads(user.id, 'jobseeker');
    setThreads(t);
    if (!activeThreadId && t[0]) setActiveThreadId(t[0].id);
  };

  useEffect(() => {
    document.title = 'Notifications & Messages — JobzNext';
    loadThreads();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const activeThread = threads.find((t) => t.id === activeThreadId);

  const sendMsg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeThread || !msgText.trim()) return;
    await notificationsService.sendMessage(activeThread.id, user.id, 'jobseeker', msgText.trim());
    setMsgText('');
    showToast('Message sent', 'success');
    loadThreads();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-extrabold text-[var(--text)]">Notifications & Messages</h1>
        <Button
          variant="outline"
          size="sm"
          onClick={async () => {
            if (!user) return;
            await notificationsService.markAllRead(user.id);
            await refreshNotifications();
            showToast('All notifications marked read', 'success');
          }}
        >
          <CheckCircle2 className="h-3.5 w-3.5" /> Mark all read
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-4 lg:col-span-5 space-y-2">
          <h2 className="text-sm font-bold mb-2">Recent Alerts & Updates</h2>
          {notifications.length === 0 ? (
            <p className="text-xs text-[var(--muted)] py-4">No notifications yet.</p>
          ) : (
            notifications.map((n) => (
              <div key={n.id} className={`rounded-xl border border-[var(--border)] p-3 text-xs ${n.read ? 'opacity-75' : 'bg-[var(--primary-soft)]/40'}`}>
                <p className="font-bold text-[var(--text)]">{n.title}</p>
                <p className="mt-0.5 text-[var(--muted)]">{n.body}</p>
              </div>
            ))
          )}
        </Card>

        <Card className="p-4 lg:col-span-7 flex flex-col justify-between min-h-[340px]">
          <div>
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3 mb-3">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-[var(--primary)]" />
                <span className="text-sm font-bold">
                  {activeThread ? `${activeThread.companyName} · ${activeThread.jobTitle}` : 'Recruiter Messages'}
                </span>
              </div>
              <span className="text-[11px] text-[var(--muted)]">Phone numbers masked for safety</span>
            </div>
            {!activeThread ? (
              <p className="py-12 text-center text-xs text-[var(--muted)]">
                Employers can message you once you apply or get shortlisted.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                {activeThread.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-xs ${
                      m.senderRole === 'jobseeker'
                        ? 'ml-auto bg-[var(--primary)] text-white'
                        : 'bg-[var(--surface-muted)] text-[var(--text)]'
                    }`}
                  >
                    <p>{m.text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
          {activeThread && (
            <form onSubmit={sendMsg} className="mt-4 flex gap-2 border-t border-[var(--border)] pt-3">
              <input
                type="text"
                value={msgText}
                onChange={(e) => setMsgText(e.target.value)}
                placeholder="Reply to recruiter..."
                className="flex-1 rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-xs"
              />
              <Button type="submit" size="sm">
                <Send className="h-3.5 w-3.5" /> Send
              </Button>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}

export function SeekerSettingsPage() {
  const { user, darkMode, toggleDarkMode, liteMode, toggleLiteMode, refreshSession, logout, showToast } = useApp();
  const { lang, setLang } = useI18n();
  const navigate = useNavigate();

  const handleExportData = () => {
    const blob = new Blob([JSON.stringify(user, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `jobznext-my-data-${user?.id || 'user'}.json`;
    a.click();
    showToast('Personal data exported as JSON', 'success');
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <h1 className="text-xl font-extrabold text-[var(--text)]">Account & Privacy Settings</h1>

      <Card className="p-5 space-y-4">
        <h2 className="text-sm font-bold">Language, Theme & Network</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
          <Select label="Preferred Language" value={lang} onChange={(e) => setLang(e.target.value as 'en' | 'te')}>
            <option value="en">English</option>
            <option value="te">తెలుగు (Telugu)</option>
          </Select>
          <div>
            <p className="mb-1.5 font-semibold">Appearance</p>
            <Button variant="outline" size="sm" className="w-full" onClick={toggleDarkMode}>
              {darkMode ? 'Dark Mode On' : 'Light Mode On'}
            </Button>
          </div>
          <div>
            <p className="mb-1.5 font-semibold">Lite Mode (Low Bandwidth)</p>
            <Button variant="outline" size="sm" className="w-full" onClick={toggleLiteMode}>
              {liteMode ? 'Lite Mode ON' : 'Standard Mode'}
            </Button>
          </div>
        </div>
      </Card>

      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-bold flex items-center gap-2">
          <Laptop className="h-4 w-4 text-[var(--primary)]" /> Active Sessions
        </h2>
        <div className="space-y-2">
          {(user?.sessions || []).map((s) => (
            <div key={s.id} className="flex items-center justify-between rounded-xl border border-[var(--border)] p-3 text-xs">
              <div>
                <p className="font-semibold text-[var(--text)]">
                  {s.device} {s.current && <Badge tone="success">Current</Badge>}
                </p>
                <p className="text-[var(--muted)]">{s.location} · Last active {s.lastActiveAt.slice(0, 10)}</p>
              </div>
            </div>
          ))}
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={async () => {
            if (!user) return;
            await authService.logoutAllSessions(user.id);
            await refreshSession();
            showToast('Logged out of all other devices', 'success');
          }}
        >
          Log out of all other devices
        </Button>
      </Card>

      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-bold flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[var(--success)]" /> DPDP Data Rights
        </h2>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" size="sm" onClick={handleExportData}>
            <Download className="h-3.5 w-3.5" /> Download my data (JSON)
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={async () => {
              if (!user) return;
              await authService.deleteAccount(user.id);
              await logout();
              navigate('/');
            }}
          >
            Delete my account
          </Button>
        </div>
      </Card>
    </div>
  );
}
