import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BellRing,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Info,
  MapPin,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
} from 'lucide-react';
import type { CandidatePerformanceData } from '../../types';
import { candidateService } from '../../services/api';
import { formatRelativePosted, formatSalaryInr } from '../../utils/domainLogic';
import { useApp } from '../../store/AppContext';
import { ActivityGauge } from '../../components/ActivityGauge';
import { InfoTooltip } from '../../components/tour/Tooltip';
import { useTour } from '../../components/tour/TourProvider';
import { Avatar, Badge, Button, Card, ProgressBar, Skeleton } from '../../components/ui';

export function ProfilePerformancePage() {
  const { user, browserNotifPermission, requestBrowserPermission, refreshSession, showToast } = useApp();
  const { triggerCoachMarkOnce } = useTour();
  const [days, setDays] = useState<7 | 30 | 90>(7);
  const [data, setData] = useState<CandidatePerformanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [trendOpen, setTrendOpen] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sharingId, setSharingId] = useState<string | null>(null);
  const carouselRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async (selectedDays: 7 | 30 | 90) => {
    try {
      const res = await candidateService.getPerformance(selectedDays);
      setData(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load profile performance', 'danger');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    document.title = 'Profile Performance — JobzNext';
    void load(days);
  }, [days, load]);

  useEffect(() => {
    if (!loading && data) {
      const t = setTimeout(() => triggerCoachMarkOnce('cm_perf_gauge'), 800);
      return () => clearTimeout(t);
    }
  }, [loading, data, triggerCoachMarkOnce]);

  const handleRefreshProfile = async () => {
    setRefreshing(true);
    try {
      const res = await candidateService.refreshProfileFreshness();
      await Promise.all([load(days), refreshSession()]);
      showToast(
        res.xpAwarded > 0
          ? `Profile refreshed! +${res.xpAwarded} XP awarded for staying active.`
          : 'Profile freshness updated!',
        'success',
        { soundCue: 'success' }
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not refresh profile', 'danger');
    } finally {
      setRefreshing(false);
    }
  };

  const handleShareInterest = async (jobId: string, jobTitle: string, companyName: string) => {
    setSharingId(jobId);
    try {
      await candidateService.shareInterest(jobId);
      setData((prev) =>
        prev
          ? {
              ...prev,
              earlyAccessRoles: prev.earlyAccessRoles.map((r) =>
                r.id === jobId ? { ...r, alreadyInterested: true } : r
              ),
            }
          : prev
      );
      showToast(`Interest shared with ${companyName}!`, 'success', {
        body: `Recruiters for "${jobTitle}" have been notified.`,
        soundCue: 'success',
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not share interest', 'danger');
    } finally {
      setSharingId(null);
    }
  };

  const scrollCarousel = (dir: -1 | 1) => {
    if (!carouselRef.current) return;
    carouselRef.current.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-72" />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Skeleton className="h-80 lg:col-span-8" />
          <Skeleton className="h-80 lg:col-span-4" />
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { summary90d, window: win, activity, completeness, topInsights, recentActivity, earlyAccessRoles } = data;
  const topMissing = completeness.nextSteps[0];

  const actionLabelMap: Record<string, string> = {
    profile_view: 'viewed your profile',
    resume_download: 'downloaded your resume',
    shortlist: 'shortlisted your profile',
    search_appearance: 'matched your profile in search',
  };

  return (
    <div className="space-y-5 max-w-6xl">
      <div>
        <h1 className="text-2xl font-extrabold text-[var(--text)] flex items-center gap-2">
          Profile performance
        </h1>
        <p className="text-xs text-[var(--muted)]">
          Summary of how your profile performed in recruiter searches and hiring actions.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Left Main Column */}
        <div className="space-y-5 lg:col-span-8">
          {/* 1. 90-Day Summary KPI Card */}
          <Card className="overflow-hidden">
            <div className="p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex flex-wrap items-center gap-8 sm:gap-12">
                  <div>
                    <p className="text-3xl font-extrabold text-[var(--text)] tabular-nums">
                      {summary90d.searchAppearances}
                    </p>
                    <p className="mt-1 text-xs font-medium text-[var(--muted)] leading-snug">
                      Search<br />appearances
                    </p>
                  </div>
                  <div className="h-10 w-px bg-[var(--border)] hidden sm:block" />
                  <div>
                    <p className="text-3xl font-extrabold text-[var(--text)] tabular-nums">
                      {summary90d.recruiterActions}
                    </p>
                    <p className="mt-1 text-xs font-medium text-[var(--muted)] leading-snug">
                      Recruiter<br />actions
                    </p>
                  </div>
                </div>
                <span className="text-xs font-medium text-[var(--muted)]">
                  Summary of last 90 days
                </span>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                <Badge tone="primary">Profile Views: {summary90d.breakdown.profileViews}</Badge>
                <Badge tone="info">Resume Downloads: {summary90d.breakdown.resumeDownloads}</Badge>
                <Badge tone="success">Shortlists: {summary90d.breakdown.shortlists}</Badge>
                <Badge tone="neutral">Recruiter Messages: {summary90d.breakdown.recruiterMessages}</Badge>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--primary-soft)]/45 px-5 py-3 text-xs">
              <div>
                <p className="font-semibold text-[var(--text)]">
                  Get up to <strong className="text-[#FF5500]">2X more</strong> recruiter actions with an ATS-ready resume.{' '}
                  <Link to="/dashboard/profile?tab=resume" className="font-bold text-[var(--primary)] hover:underline">
                    Optimize Resume Now →
                  </Link>
                </p>
                <p className="text-[11px] text-[var(--muted)]">Free JobzNext AI Career Boost</p>
              </div>
              <Sparkles className="h-4 w-4 text-[var(--primary)] shrink-0" />
            </div>
          </Card>

          {/* 2. Search Appearances Period Accordion + Chart */}
          <Card className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-[var(--text)]">
                  <span className="tabular-nums">{win.searchAppearances} Search appearances in last</span>
                  <select
                    aria-label="Select timeframe"
                    value={days}
                    onChange={(e) => setDays(Number(e.target.value) as 7 | 30 | 90)}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-bold text-[var(--primary)] focus:border-[var(--primary)] focus:outline-none cursor-pointer"
                  >
                    <option value={7}>7 Days</option>
                    <option value={30}>30 Days</option>
                    <option value={90}>90 Days</option>
                  </select>
                </div>
                <p
                  className={`mt-1 text-xs font-semibold ${
                    win.deltaPercent > 0
                      ? 'text-[var(--success)]'
                      : win.deltaPercent < 0
                        ? 'text-[var(--danger)]'
                        : 'text-[var(--muted)]'
                  }`}
                >
                  {win.deltaPercent > 0 ? `+${win.deltaPercent}%` : `${win.deltaPercent}%`} since previous {days} days
                </p>
              </div>

              <button
                type="button"
                onClick={() => setTrendOpen((o) => !o)}
                aria-label="Toggle performance trend chart"
                className="rounded-full border border-[var(--border)] p-1.5 text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
              >
                {trendOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
            </div>

            {trendOpen && (
              <div className="space-y-4 border-t border-[var(--border)] pt-4">
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={win.series}>
                      <defs>
                        <linearGradient id="jnPerfSearchGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#0052CC" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#0052CC" stopOpacity={0.02} />
                        </linearGradient>
                        <linearGradient id="jnPerfActionGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#FF6B00" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#FF6B00" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--muted)' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--muted)' }} width={28} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="searchAppearances"
                        name="Search Appearances"
                        stroke="#0052CC"
                        strokeWidth={2}
                        fill="url(#jnPerfSearchGrad)"
                      />
                      <Area
                        type="monotone"
                        dataKey="recruiterActions"
                        name="Recruiter Actions"
                        stroke="#FF6B00"
                        strokeWidth={2}
                        fill="url(#jnPerfActionGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5 space-y-2">
                    <p className="font-bold text-[var(--text)]">Top Searching / Viewing Companies</p>
                    {topInsights.companies.length === 0 ? (
                      <p className="text-[var(--muted)]">
                        Keep your profile updated and skills complete to appear in more employer searches.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {topInsights.companies.map((c) => (
                          <Link
                            key={c.companyId}
                            to={`/companies/${c.companyId}`}
                            className="flex items-center justify-between gap-2 rounded-lg px-2 py-1 hover:bg-[var(--surface)]"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <Avatar initials={c.logoInitials} color={c.logoColor} size="sm" />
                              <span className="font-semibold truncate">{c.companyName}</span>
                            </span>
                            <Badge tone="primary">{c.count}</Badge>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5 space-y-2">
                    <p className="font-bold text-[var(--text)]">Keywords Recruiters Matched You On</p>
                    {topInsights.keywords.length === 0 ? (
                      <p className="text-[var(--muted)]">
                        Add 5+ specific technical or trade skills to increase keyword match appearances.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {topInsights.keywords.map((k) => (
                          <Badge key={k.keyword} tone="info">
                            {k.keyword} ({k.count})
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </Card>

          {/* 3. Early Access Roles Carousel */}
          <Card className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                  <Rocket className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-[var(--text)]">
                    {earlyAccessRoles.length} Early access roles from top companies
                  </h2>
                  <p className="text-xs text-[var(--muted)]">
                    See matching roles where verified recruiters are actively looking — share your interest directly.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollCarousel(-1)}
                  aria-label="Scroll roles left"
                  className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] hover:border-[var(--primary)] cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollCarousel(1)}
                  aria-label="Scroll roles right"
                  className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] hover:border-[var(--primary)] cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <Link to="/jobs" className="text-xs font-bold text-[var(--primary)] hover:underline ml-1">
                  View all
                </Link>
              </div>
            </div>

            {earlyAccessRoles.length === 0 ? (
              <p className="py-4 text-center text-xs text-[var(--muted)]">
                Complete your preferred district and skills to unlock personalized early-access roles.
              </p>
            ) : (
              <div
                ref={carouselRef}
                className="flex gap-3.5 overflow-x-auto pb-2 no-scrollbar snap-x"
              >
                {earlyAccessRoles.map((role) => (
                  <div
                    key={role.id}
                    className="w-[300px] shrink-0 snap-start rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col justify-between gap-3 hover:border-[var(--primary)]/60 transition-colors"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            to={`/jobs/${role.id}`}
                            className="font-bold text-sm text-[var(--text)] hover:text-[var(--primary)] line-clamp-1"
                          >
                            {role.title}
                          </Link>
                          <p className="text-xs text-[var(--muted)] truncate">{role.companyName}</p>
                        </div>
                        <span className="text-[11px] text-[var(--muted)] shrink-0">
                          {formatRelativePosted(role.postedAt)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-soft)] px-2 py-0.5 font-bold text-[#C2410C] dark:text-[#FFA800]">
                          <Star className="h-3 w-3 fill-current" /> {role.companyRating.toFixed(1)}
                        </span>
                        {role.companyVerified && (
                          <Badge tone="success">
                            <ShieldCheck className="h-3 w-3" /> Verified
                          </Badge>
                        )}
                        <Badge tone="primary">{role.matchScore}% match</Badge>
                      </div>

                      <div className="space-y-1 text-xs text-[var(--muted)]">
                        <p className="flex items-center gap-1.5">
                          <Briefcase className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {role.experienceMin}-{role.experienceMax} Yrs ·{' '}
                            {formatSalaryInr(
                              role.salaryMin,
                              role.salaryMax,
                              role.salaryPeriod as 'monthly' | 'daily' | 'yearly'
                            )}
                          </span>
                        </p>
                        <p className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 shrink-0" />
                          <span>{role.district}, {role.state}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <Avatar
                          initials={role.companyLogoInitials}
                          color={role.companyLogoColor}
                          size="sm"
                          src={role.companyLogoUrl}
                          alt={role.companyName}
                        />
                        <Link
                          to={`/jobs/${role.id}`}
                          className="text-[11px] font-semibold text-[var(--primary)] hover:underline truncate"
                        >
                          View details
                        </Link>
                      </div>
                      <Button
                        size="sm"
                        variant={role.alreadyInterested ? 'soft' : 'outline'}
                        disabled={role.alreadyInterested || sharingId === role.id}
                        onClick={() => void handleShareInterest(role.id, role.title, role.companyName)}
                      >
                        {role.alreadyInterested
                          ? 'Interest Shared ✓'
                          : sharingId === role.id
                            ? 'Sharing...'
                            : 'Share interest'}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* 4. Recent Recruiter Activity Log */}
          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-bold text-[var(--text)] flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[var(--primary)]" />
              Recent Recruiter Activity
            </h2>
            {recentActivity.length === 0 ? (
              <p className="py-4 text-center text-xs text-[var(--muted)]">
                No recruiter activity recorded yet. Complete your profile and enable contact sharing to attract recruiters.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {recentActivity.map((ev) => (
                  <div key={ev.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar
                        initials={ev.companyLogoInitials}
                        color={ev.companyLogoColor}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-[var(--text)] truncate">
                          <strong>{ev.companyName}</strong> {actionLabelMap[ev.action] || ev.action}
                        </p>
                        {ev.keywords && (
                          <p className="text-[11px] text-[var(--muted)] truncate">
                            Matched: {ev.keywords}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] text-[var(--muted)]">
                      {formatRelativePosted(ev.viewedAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right Sidebar Column */}
        <div className="space-y-5 lg:col-span-4">
          {/* 1. Activity Level Semicircular Gauge + Tips */}
          <Card data-tour="cm-perf-gauge" className="p-5 space-y-5">
            <div>
              <h2 className="text-sm font-bold text-[var(--text)] flex items-center gap-1.5">
                Activity level
                <InfoTooltip
                  label="How activity level is calculated"
                  text="Scored out of 100 across Profile & Resume (30), Search Activity (25), Login Streak (15), Searchability (15), and Inbox Replies (15)."
                />
              </h2>
              <div className="mt-3">
                <ActivityGauge level={activity.level} score={activity.score} />
              </div>
              <p className="mt-2 text-center text-xs text-[var(--muted)]">
                High activity level gets you more attention from recruiters
              </p>
              {activity.breakdown && (
                <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-[11px]">
                  {[
                    ['Profile & Resume', activity.breakdown.profileReadiness],
                    ['Search Activity', activity.breakdown.engagement],
                    ['Login Streak', activity.breakdown.login],
                    ['Searchability', activity.breakdown.visibility],
                    ['Inbox Replies', activity.breakdown.responsiveness],
                  ].map(([label, item]) => {
                    const b = item as { score: number; max: number };
                    return (
                      <div key={String(label)} className="flex items-center justify-between gap-1">
                        <span className="text-[var(--muted)] truncate">{String(label)}</span>
                        <span className="font-bold text-[var(--text)] tabular-nums">
                          {b.score}/{b.max}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-3 border-t border-[var(--border)] pt-4">
              <p className="text-xs font-bold text-[var(--text)]">Tips to improve your activity level</p>
              <div className="space-y-3 text-xs">
                {activity.tips.map((tip) => (
                  <div key={tip.id} className="flex items-start gap-2.5">
                    {tip.status === 'done' ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success)]" />
                    ) : tip.status === 'waiting' ? (
                      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--muted)]" />
                    ) : (
                      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-[var(--text)] leading-snug">{tip.title}</p>
                      <p className="mt-0.5 text-[11px] text-[var(--muted)]">{tip.subtitle}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-3">
                        {tip.canRefresh && (
                          <button
                            type="button"
                            disabled={refreshing}
                            onClick={() => void handleRefreshProfile()}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--primary)] hover:underline cursor-pointer"
                          >
                            <RefreshCw className={`h-3 w-3 ${refreshing ? 'animate-spin' : ''}`} />
                            {refreshing ? 'Refreshing...' : 'Refresh profile now'}
                          </button>
                        )}
                        {tip.link && tip.actionLabel && (
                          <Link
                            to={tip.link}
                            className="text-[11px] font-bold text-[var(--primary)] hover:underline"
                          >
                            {tip.actionLabel}
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Instant Browser & Email Alerts Prompt */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--primary-soft)]/50 p-3 text-xs">
              {browserNotifPermission === 'default' ? (
                <button
                  type="button"
                  onClick={() => void requestBrowserPermission()}
                  className="flex items-center gap-2 text-left cursor-pointer w-full"
                >
                  <BellRing className="h-4 w-4 text-[var(--primary)] shrink-0" />
                  <span>
                    <strong className="text-[var(--primary)] underline">Enable instant alerts</strong> to get notified with sound whenever recruiters view your profile.
                  </span>
                </button>
              ) : (
                <p className="text-[var(--muted)]">
                  Signed in as <strong className="text-[var(--text)]">{user?.email}</strong> ·{' '}
                  <Link to="/dashboard/notifications" className="font-semibold text-[var(--primary)] hover:underline">
                    View Notifications
                  </Link>
                </p>
              )}
            </div>
          </Card>

          {/* 2. Profile Completeness Card */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[var(--text)]">
                Profile completeness {completeness.percent}%
              </h2>
              <Badge tone={completeness.percent >= 80 ? 'success' : 'warning'}>
                {completeness.percent >= 80 ? 'Strong' : 'Boost'}
              </Badge>
            </div>
            <ProgressBar value={completeness.percent} />

            {topMissing ? (
              <Link
                to="/dashboard/profile"
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-xs hover:border-[var(--primary)] transition-colors"
              >
                <div>
                  <p className="font-bold text-[var(--text)]">{topMissing.label}</p>
                  <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                    Boost your profile strength by +{topMissing.boost}% to rank higher in searches.
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 text-[var(--muted)] shrink-0" />
              </Link>
            ) : (
              <p className="text-xs text-[var(--success)] font-semibold">
                100% Complete — Your profile is fully optimized for recruiter discovery!
              </p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

