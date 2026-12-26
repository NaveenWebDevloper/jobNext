import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  Bell,
  Briefcase,
  Calendar,
  CheckCircle2,
  Compass,
  Download,
  ExternalLink,
  Flag,
  Flame,
  Laptop,
  MapPin,
  MessageSquare,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import type { Application, CandidatePerformanceData, Job, JobAlert, MessageThread, SectorId } from '../../types';
import { ALL_DISTRICTS, SECTORS } from '../../data/masters';
import { useGeolocation } from '../../hooks/useGeolocation';
import {
  alertsService,
  applicationsService,
  authService,
  candidateService,
  interviewsService,
  jobsService,
  notificationsService,
  type InterviewRecord,
} from '../../services/api';
import { computeJobMatch, computeProfileCompleteness, getCompanyAvatarMeta } from '../../utils/domainLogic';
import { useI18n } from '../../i18n';
import { useApp } from '../../store/AppContext';
import { NotificationPreferencesCard } from '../../components/NotificationPreferencesCard';
import { GettingStartedChecklist } from '../../components/tour/GettingStartedChecklist';
import { useTour } from '../../components/tour/TourProvider';
import { VisibilityPrivacySection } from './profile/VisibilityPrivacySection';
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
  const { offerTourOnce } = useTour();
  const { coords, nearestDistrict, status: geoStatus, requestLocation, clearLocation } = useGeolocation();
  const [apps, setApps] = useState<Application[]>([]);
  const [recJobs, setRecJobs] = useState<(Job & { matchScore?: number; distanceKm?: number; matchReasons?: string[] })[]>([]);
  const [perf, setPerf] = useState<CandidatePerformanceData | null>(null);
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
      jobsService.getRecommendedJobs({
        lat: coords?.lat,
        lng: coords?.lng,
        limit: 6,
      }),
      candidateService.getPerformance(7).catch(() => null),
    ]).then(([a, j, p]) => {
      setApps(a);
      setRecJobs(j.items);
      setPerf(p);
      setLoading(false);
    });
  }, [user, coords?.lat, coords?.lng]);

  useEffect(() => {
    if (!loading && user) {
      const t = setTimeout(() => offerTourOnce('tour_seeker_start'), 900);
      return () => clearTimeout(t);
    }
  }, [loading, user, offerTourOnce]);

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

      <GettingStartedChecklist
        title="Get Started on JobzNext"
        subtitle="Complete these steps to boost your recruiter search visibility and interview calls."
        tourId="tour_seeker_start"
        steps={[
          {
            id: 'profile',
            label: `Complete Profile (${completeness.percent}% / 75%+)`,
            completed: completeness.percent >= 75,
            to: '/dashboard/profile',
            ctaLabel: 'Fill Profile',
            coachMarkId: 'cm_profile_privacy',
          },
          {
            id: 'resume',
            label: 'Upload or Build ATS Resume',
            completed: Boolean(user?.resumes && user.resumes.length > 0),
            to: '/dashboard/profile?tab=resume',
            ctaLabel: 'Open Builder',
            coachMarkId: 'cm_profile_ats',
          },
          {
            id: 'alerts',
            label: 'Check Activity & Refresh Profile',
            completed: Boolean(perf && perf.activity.score >= 50),
            to: '/dashboard/performance',
            ctaLabel: 'View Score',
            coachMarkId: 'cm_perf_gauge',
          },
          {
            id: 'apply',
            label: 'Apply to Your First Job',
            completed: apps.length > 0,
            to: '/jobs',
            ctaLabel: 'Browse Jobs',
          },
        ]}
      />

      <Card data-tour="seeker-completeness" className="p-5">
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

      {perf && (
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[var(--primary)]" />
                <h2 className="text-sm font-bold text-[var(--text)]">Profile Performance (90 Days)</h2>
                <Badge
                  tone={
                    perf.activity.level === 'HIGH'
                      ? 'success'
                      : perf.activity.level === 'MEDIUM'
                        ? 'warning'
                        : 'danger'
                  }
                >
                  Activity: {perf.activity.level}
                </Badge>
              </div>
              <p className="text-xs text-[var(--muted)]">
                <strong className="text-[var(--text)] tabular-nums">{perf.summary90d.searchAppearances}</strong> search appearances ·{' '}
                <strong className="text-[var(--text)] tabular-nums">{perf.summary90d.recruiterActions}</strong> recruiter actions ·{' '}
                <strong className="text-[var(--text)]">{perf.earlyAccessRoles.length}</strong> early access roles
              </p>
            </div>
            <Link to="/dashboard/performance">
              <Button size="sm" variant="outline">
                View Full Performance →
              </Button>
            </Link>
          </div>
        </Card>
      )}

      {user && (() => {
        const ps = user.profile?.privacySettings || {};
        const visibility = ps.profileVisibility || user.profile?.privacyMode || 'all';
        const showPhone = ps.showPhone !== false;
        const showEmail = ps.showEmail !== false;
        const showResume = ps.showResume !== false;
        const isSharingAllowed = visibility !== 'hidden' && (showPhone || showEmail);

        const handleQuickToggleContact = async () => {
          const nextAllow = !isSharingAllowed;
          await candidateService.saveSection({
            privacyMode: visibility === 'hidden' && nextAllow ? 'all' : visibility,
            privacySettings: {
              profileVisibility: visibility === 'hidden' && nextAllow ? 'all' : visibility,
              showPhone: nextAllow,
              showEmail: nextAllow,
              showResume,
              allowDocumentSharing: ps.allowDocumentSharing ?? true,
            },
          });
          await refreshSession();
          showToast(
            nextAllow
              ? 'Contact sharing enabled for Admin-verified employers'
              : 'Contact details masked from recruiters',
            nextAllow ? 'success' : 'info'
          );
        };

        return (
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[var(--primary)]" />
                  <h2 className="text-sm font-bold text-[var(--text)]">
                    Recruiter Contact & Profile Privacy
                  </h2>
                  <Badge tone={isSharingAllowed ? 'success' : 'warning'}>
                    {isSharingAllowed ? 'Sharing Allowed' : 'Contact Masked'}
                  </Badge>
                </div>
                <p className="text-xs text-[var(--muted)]">
                  Phone ({showPhone ? 'Visible' : 'Hidden'}) · Email ({showEmail ? 'Visible' : 'Hidden'}) · Resume ({showResume ? 'Downloadable' : 'Restricted'}) for Admin-verified companies.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => void handleQuickToggleContact()}>
                  {isSharingAllowed ? 'Mask Contact Info' : 'Allow Contact Sharing'}
                </Button>
                <Link to="/dashboard/profile?section=privacy">
                  <Button size="sm" variant="soft">Privacy Settings</Button>
                </Link>
              </div>
            </div>
          </Card>
        );
      })()}

      <div data-tour="seeker-recs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[var(--text)]">Recommended Jobs For You</h2>
            <p className="text-xs text-[var(--muted)]">
              Ranked using your skills, resume, preferences{coords && nearestDistrict ? `, and GPS (${nearestDistrict})` : ''}.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {coords ? (
              <Button size="sm" variant="soft" onClick={clearLocation}>
                <MapPin className="h-3.5 w-3.5" /> GPS: {nearestDistrict || 'Active'} (Clear)
              </Button>
            ) : (
              <Button
                size="sm"
                variant="outline"
                disabled={geoStatus === 'requesting'}
                onClick={async () => {
                  const loc = await requestLocation();
                  if (loc) showToast('Location enabled! Refreshing nearby recommendations.', 'success');
                  else showToast('Location permission denied. Using profile district instead.', 'info');
                }}
              >
                <Compass className="h-3.5 w-3.5" />
                {geoStatus === 'requesting' ? 'Detecting...' : 'Enable Location for Nearby Jobs'}
              </Button>
            )}
            <Link to="/jobs" className="text-xs font-semibold text-[var(--primary)] hover:underline">
              Explore all →
            </Link>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {recJobs.map((j) => (
            <JobCard
              key={j.id}
              job={j}
              matchScore={j.matchScore ?? computeJobMatch(j, user?.profile).score}
              distanceKm={j.distanceKm}
              matchReasons={j.matchReasons}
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
      const items = await jobsService.getJobsByIds(ids);
      setSavedJobs(items);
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
  const { user, showToast } = useApp();
  const [threads, setThreads] = useState<MessageThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string>('');
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [filterQ, setFilterQ] = useState('');
  const [msgText, setMsgText] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadThreads = async () => {
    if (!user) return;
    const t = await notificationsService.listThreads(user.id, 'jobseeker');
    setThreads(t);
    if (!activeThreadId && t[0]) setActiveThreadId(t[0].id);
  };

  useEffect(() => {
    document.title = 'Messages — JobzNext';
    void loadThreads();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    const onRealtimeMessage = (ev: Event) => {
      const detail = (ev as CustomEvent<{ threadId: string; message: MessageThread['messages'][number] }>).detail;
      if (!detail?.threadId || !detail?.message) {
        void loadThreads();
        return;
      }
      setThreads((prev) => {
        if (!prev.some((t) => t.id === detail.threadId)) {
          void loadThreads();
          return prev;
        }
        return prev.map((t) => {
          if (t.id !== detail.threadId) return t;
          if (t.messages.some((m) => m.id === detail.message.id)) return t;
          return { ...t, messages: [...t.messages, detail.message], lastMessageAt: detail.message.sentAt };
        });
      });
    };
    window.addEventListener('jobznext:message', onRealtimeMessage);
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadThreads();
      }
    }, 20000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void loadThreads();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('jobznext:message', onRealtimeMessage);
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const activeThread = threads.find((t) => t.id === activeThreadId) || null;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeThread?.messages.length, activeThreadId]);

  const sendMessageText = async (text: string) => {
    if (!user || !activeThread || !text.trim() || sending) return;
    setSending(true);
    try {
      const updated = await notificationsService.sendMessage(activeThread.id, user.id, 'jobseeker', text.trim());
      setMsgText('');
      setThreads((prev) =>
        prev.map((t) =>
          t.id === updated.id
            ? { ...t, messages: updated.messages, lastMessageAt: updated.lastMessageAt }
            : t
        )
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to send message', 'danger');
    } finally {
      setSending(false);
    }
  };

  const sendMsg = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendMessageText(msgText);
  };

  const visibleThreads = filterQ.trim()
    ? threads.filter((t) =>
        `${t.companyName} ${t.jobTitle}`.toLowerCase().includes(filterQ.trim().toLowerCase())
      )
    : threads;

  const quickReplies = [
    'Yes, I am interested in this role!',
    'I am available for an interview.',
    'Could you share shift & salary details?',
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold text-[var(--text)] flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-[var(--primary)]" /> Recruiter Messages
          </h1>
          <p className="text-xs text-[var(--muted)]">
            Realtime, zero-fee protected conversations with verified employers
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:h-[calc(100vh-11.5rem)] lg:min-h-[520px]">
        {/* Left Sidebar: Chats List */}
        <Card className={`p-3 lg:col-span-4 flex-col gap-3 lg:h-full overflow-hidden ${mobileShowChat ? 'hidden lg:flex' : 'flex'}`}>
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">
              Conversations ({threads.length})
            </h2>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="text"
              value={filterQ}
              onChange={(e) => setFilterQ(e.target.value)}
              placeholder="Search company or job..."
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-1.5 pl-8 pr-3 text-xs focus:border-[var(--primary)] focus:outline-none"
            />
          </div>
          <div className="space-y-1.5 flex-1 min-h-0 overflow-y-auto pr-0.5">
            {visibleThreads.length === 0 ? (
              <p className="py-10 text-center text-xs text-[var(--muted)]">
                No conversations yet. Employers can message you once you apply or get shortlisted.
              </p>
            ) : (
              visibleThreads.map((t) => {
                const last = t.messages[t.messages.length - 1];
                const isActive = t.id === activeThreadId;
                const meta = getCompanyAvatarMeta(t.companyName || 'CO');
                const ext = t as MessageThread & {
                  companyLogoUrl?: string;
                  companyLogoInitials?: string;
                  companyLogoColor?: string;
                };
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setActiveThreadId(t.id);
                      setMobileShowChat(true);
                    }}
                    className={`w-full rounded-xl border p-3 text-left text-xs transition-all cursor-pointer ${
                      isActive
                        ? 'border-[var(--primary)] bg-[var(--primary-soft)]/50 shadow-xs'
                        : 'border-[var(--border)] hover:bg-[var(--surface-muted)]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <Avatar
                        initials={ext.companyLogoInitials || meta.initials}
                        color={ext.companyLogoColor || meta.color}
                        size="sm"
                        src={ext.companyLogoUrl}
                        alt={t.companyName}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <p className="font-bold text-[var(--text)] truncate">{t.companyName}</p>
                          {t.lastMessageAt && (
                            <span className="shrink-0 text-[10px] text-[var(--muted)]">
                              {new Date(t.lastMessageAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-semibold text-[var(--primary)] truncate">{t.jobTitle}</p>
                        {last && (
                          <p className="mt-1 truncate text-[11px] text-[var(--muted)]">{last.text}</p>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </Card>

        {/* Right Panel: Interactive Chat Window */}
        <Card className={`p-4 lg:col-span-8 flex-col justify-between min-h-[460px] lg:min-h-[520px] lg:h-full overflow-hidden ${mobileShowChat ? 'flex' : 'hidden lg:flex'}`}>
          {!activeThread ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 py-12 text-center text-xs text-[var(--muted)]">
              <MessageSquare className="h-8 w-8 text-[var(--muted)]/50" />
              <p className="font-semibold text-[var(--text)]">Select a conversation</p>
              <p>Employers can message you once you apply or get shortlisted.</p>
            </div>
          ) : (() => {
            const activeMeta = getCompanyAvatarMeta(activeThread.companyName || 'CO');
            const extActive = activeThread as MessageThread & {
              jobId?: string;
              companyLogoUrl?: string;
              companyLogoInitials?: string;
              companyLogoColor?: string;
            };
            const threadJobId = extActive.jobId;
            return (
              <>
                <div className="flex flex-col flex-1 min-h-0">
                  {/* Chat Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3 mb-3">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => setMobileShowChat(false)}
                        aria-label="Back to conversations"
                        className="rounded-lg border border-[var(--border)] p-1.5 text-[var(--muted)] hover:text-[var(--text)] lg:hidden cursor-pointer"
                      >
                        <ArrowLeft className="h-4 w-4" />
                      </button>
                      <Avatar
                        initials={extActive.companyLogoInitials || activeMeta.initials}
                        color={extActive.companyLogoColor || activeMeta.color}
                        size="md"
                        src={extActive.companyLogoUrl}
                        alt={activeThread.companyName}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[var(--text)] truncate">{activeThread.companyName}</p>
                        <p className="text-xs text-[var(--muted)] truncate">{activeThread.jobTitle}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {threadJobId && (
                        <Link to={`/jobs/${threadJobId}`}>
                          <Button size="sm" variant="outline">
                            View Job <ExternalLink className="h-3 w-3" />
                          </Button>
                        </Link>
                      )}
                      <Link to="/report">
                        <Button size="sm" variant="ghost" title="Report suspicious fee demand">
                          <Flag className="h-3.5 w-3.5 text-[var(--danger)]" /> Report
                        </Button>
                      </Link>
                    </div>
                  </div>

                  {/* Safety Banner */}
                  <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                      Zero-Fee Safety: Never pay any registration, training, or deposit fee.
                    </span>
                    <span className="hidden sm:inline text-[10px] opacity-75">Phone numbers masked</span>
                  </div>

                  {/* Messages Feed */}
                  <div className="flex flex-col flex-1 min-h-0 gap-2.5 overflow-y-auto pr-1 py-1">
                    {activeThread.messages.length === 0 ? (
                      <p className="py-10 text-center text-xs text-[var(--muted)]">
                        No messages yet in this conversation.
                      </p>
                    ) : (
                      activeThread.messages.map((m) => {
                        const isMe = m.senderRole === 'jobseeker';
                        return (
                          <div
                            key={m.id}
                            className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                          >
                            <div
                              className={`w-fit max-w-[75%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed shadow-xs ${
                                isMe
                                  ? 'rounded-br-sm bg-[var(--primary)] text-white'
                                  : 'rounded-bl-sm bg-[var(--surface-muted)] text-[var(--text)] border border-[var(--border)]'
                              }`}
                            >
                              <p className="whitespace-pre-wrap break-words">{m.text}</p>
                            </div>
                            <span className="mt-1 px-1 text-[10px] text-[var(--muted)]">
                              {isMe ? 'You' : activeThread.companyName} ·{' '}
                              {new Date(m.sentAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        );
                      })
                    )}
                    <div ref={bottomRef} />
                  </div>
                </div>

                {/* Quick Replies & Composer */}
                <div className="mt-3 space-y-2.5 border-t border-[var(--border)] pt-3">
                  <div className="flex flex-wrap gap-1.5">
                    {quickReplies.map((qr) => (
                      <button
                        key={qr}
                        type="button"
                        disabled={sending}
                        onClick={() => void sendMessageText(qr)}
                        className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1 text-[11px] font-medium text-[var(--text)] hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors cursor-pointer"
                      >
                        {qr}
                      </button>
                    ))}
                  </div>
                  <form onSubmit={sendMsg} className="flex gap-2">
                    <input
                      type="text"
                      value={msgText}
                      onChange={(e) => setMsgText(e.target.value)}
                      placeholder={`Reply to ${activeThread.companyName}...`}
                      className="flex-1 rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-xs focus:border-[var(--primary)] focus:outline-none"
                    />
                    <Button type="submit" size="sm" disabled={sending || !msgText.trim()}>
                      <Send className="h-3.5 w-3.5" /> {sending ? 'Sending...' : 'Send'}
                    </Button>
                  </form>
                </div>
              </>
            );
          })()}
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

      {user && <VisibilityPrivacySection user={user} />}

      <NotificationPreferencesCard />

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

export function SeekerInterviewsPage() {
  const { showToast } = useApp();
  const [interviews, setInterviews] = useState<InterviewRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      setInterviews(await interviewsService.list());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    document.title = 'Interview Invitations — JobzNext';
    void load();
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold text-[var(--text)]">Interview Invitations ({interviews.length})</h1>
      {loading ? (
        <Skeleton className="h-44" />
      ) : interviews.length === 0 ? (
        <EmptyState
          title="No interviews scheduled yet"
          description="When employers shortlist and schedule an interview with you, invitations appear here."
          actionLabel="Browse Jobs"
          onAction={() => (window.location.href = '/jobs')}
        />
      ) : (
        <div className="space-y-3">
          {interviews.map((iv) => (
            <Card key={iv.id} className="p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-base font-bold text-[var(--text)]">{iv.jobTitle}</p>
                <p className="text-xs text-[var(--muted)]">
                  {iv.companyName} · {iv.scheduledAt.replace('T', ' ').slice(0, 16)} · {iv.mode.toUpperCase()}
                </p>
                <p className="mt-1 text-xs font-medium text-[var(--primary)]">{iv.locationOrLink}</p>
                {iv.notes && <p className="mt-1 text-xs text-[var(--muted)]">Note: {iv.notes}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={iv.status === 'confirmed' ? 'success' : iv.status === 'cancelled' ? 'danger' : 'primary'}>
                  {iv.status}
                </Badge>
                {iv.status === 'scheduled' && (
                  <>
                    <Button
                      size="sm"
                      onClick={async () => {
                        await interviewsService.update(iv.id, { status: 'confirmed' });
                        showToast('Interview attendance confirmed!', 'success');
                        void load();
                      }}
                    >
                      Confirm
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        await interviewsService.update(iv.id, { status: 'reschedule_requested' });
                        showToast('Reschedule request sent to recruiter.', 'info');
                        void load();
                      }}
                    >
                      Request Reschedule
                    </Button>
                  </>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
