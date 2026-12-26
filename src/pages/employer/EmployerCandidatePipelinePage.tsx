import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  GraduationCap,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Sparkles,
  Star,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import type {
  ApplicationStatus,
  EmployerPipelineResponse,
  EnrichedPipelineApplication,
  JobPipelineSummary,
} from '../../types';
import {
  applicationsService,
  notificationsService,
  resumesService,
} from '../../services/api';
import { formatRelativePosted, formatSalaryInr } from '../../utils/domainLogic';
import { useApp } from '../../store/AppContext';
import { InfoTooltip } from '../../components/tour/Tooltip';
import { useTour } from '../../components/tour/TourProvider';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Drawer,
  EmptyState,
  Input,
  ProgressBar,
  Select,
  Skeleton,
} from '../../components/ui';

type StageTab = 'all' | 'applied' | 'viewed' | 'shortlisted' | 'interview' | 'selected' | 'rejected';

const STAGE_TABS: { key: StageTab; label: string }[] = [
  { key: 'all', label: 'All Applicants' },
  { key: 'applied', label: 'New' },
  { key: 'viewed', label: 'Viewed' },
  { key: 'shortlisted', label: 'Shortlisted' },
  { key: 'interview', label: 'Interview' },
  { key: 'selected', label: 'Hired' },
  { key: 'rejected', label: 'Rejected' },
];

const STATUS_TONE: Record<string, 'primary' | 'success' | 'warning' | 'danger' | 'neutral' | 'info'> = {
  applied: 'info',
  viewed: 'neutral',
  shortlisted: 'primary',
  interview: 'warning',
  selected: 'success',
  rejected: 'danger',
  withdrawn: 'neutral',
};

const STATUS_LABEL: Record<string, string> = {
  applied: 'New',
  viewed: 'Viewed',
  shortlisted: 'Shortlisted',
  interview: 'Interview',
  selected: 'Hired',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
};

function CandidateInspectorContent({
  app,
  companyVerified,
  noteDraft,
  setNoteDraft,
  savingNote,
  onSaveNote,
  onRate,
  onMoveStatus,
  onOpenChat,
  onScheduleInterview,
  onDownloadResume,
}: {
  app: EnrichedPipelineApplication;
  companyVerified: boolean;
  noteDraft: string;
  setNoteDraft: (val: string) => void;
  savingNote: boolean;
  onSaveNote: () => Promise<void>;
  onRate: (rating: number) => Promise<void>;
  onMoveStatus: (status: ApplicationStatus) => Promise<void>;
  onOpenChat: () => Promise<void>;
  onScheduleInterview: () => void;
  onDownloadResume: () => Promise<void>;
}) {
  const c = app.candidate;
  const rating = app.recruiterRating || 0;

  return (
    <div className="space-y-5 text-xs">
      {/* Header Profile Summary */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] pb-4">
        <div className="flex items-start gap-3 min-w-0">
          <Avatar
            initials={c?.avatarInitials || app.seekerName.slice(0, 2).toUpperCase()}
            color={c?.avatarColor || '#0052CC'}
            src={c?.avatarUrl}
            size="lg"
            alt={app.seekerName}
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-extrabold text-[var(--text)]">{app.seekerName}</h3>
              <Badge tone={STATUS_TONE[app.status] || 'neutral'}>
                {STATUS_LABEL[app.status] || app.status}
              </Badge>
              <Badge tone={app.matchScore >= 75 ? 'success' : 'primary'}>
                {app.matchScore}% Match
              </Badge>
            </div>
            <p className="mt-0.5 text-xs font-medium text-[var(--muted)]">
              {c?.headline || `Applicant for ${app.jobTitle}`}
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--muted)]">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                {c?.district || app.seekerDistrict || 'AP / TS'}
              </span>
              <span className="inline-flex items-center gap-1">
                <Briefcase className="h-3 w-3" />
                {c?.experienceYears ?? 0} yrs exp
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" />
                Notice: {c?.noticePeriod || 'Immediate'}
              </span>
              <span>Applied {formatRelativePosted(app.appliedAt)}</span>
            </p>
          </div>
        </div>

        {/* 1-5 Star Rating */}
        <div className="flex flex-col items-end gap-1">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--muted)]">
            Recruiter Rating
            <InfoTooltip
              label="Recruiter Rating help"
              text="Private 1–5 star rating visible only to your hiring team for sorting top applicants."
            />
          </span>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                aria-label={`Rate ${star} stars`}
                onClick={() => void onRate(star)}
                className="cursor-pointer p-0.5 transition-transform hover:scale-110"
              >
                <Star
                  className={`h-4 w-4 ${
                    star <= rating ? 'fill-amber-400 text-amber-400' : 'text-[var(--border)]'
                  }`}
                />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Primary Hiring Action Bar */}
      <div className="space-y-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-[var(--text)]">Move Stage</span>
          <div className="flex flex-wrap gap-1.5">
            {(['viewed', 'shortlisted', 'interview', 'selected', 'rejected'] as ApplicationStatus[]).map((st) => (
              <Button
                key={st}
                size="sm"
                variant={app.status === st ? 'primary' : 'outline'}
                onClick={() => void onMoveStatus(st)}
              >
                {STATUS_LABEL[st]}
              </Button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-[var(--border)] pt-2.5">
          <Button size="sm" variant="soft" onClick={() => void onOpenChat()}>
            <MessageSquare className="h-3.5 w-3.5" /> Message Candidate
          </Button>
          <Button size="sm" variant="outline" onClick={onScheduleInterview}>
            <Calendar className="h-3.5 w-3.5" /> Schedule Interview
          </Button>
          {app.resumeId && (
            <Button size="sm" variant="outline" onClick={() => void onDownloadResume()}>
              <Download className="h-3.5 w-3.5" /> Download Resume ({app.resumeName || 'Resume'})
            </Button>
          )}
        </div>
      </div>

      {/* Scheduled Interview Banner */}
      {app.nextInterview && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/60 bg-[var(--accent-soft)] p-3 text-xs">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[var(--accent)] shrink-0" />
            <span>
              <strong>Interview ({app.nextInterview.mode})</strong> scheduled for{' '}
              {new Date(app.nextInterview.scheduledAt).toLocaleString('en-IN')}
              {app.nextInterview.locationOrLink ? ` · ${app.nextInterview.locationOrLink}` : ''}
            </span>
          </div>
          <Badge tone="warning">{app.nextInterview.status}</Badge>
        </div>
      )}

      {/* Contact & Reachability */}
      <div className="rounded-xl border border-[var(--border)] p-3.5 space-y-2">
        <p className="font-bold text-[var(--text)]">Contact Details</p>
        {c?.phone || c?.email ? (
          <div className="flex flex-wrap gap-4 text-xs">
            {c.phone && (
              <a
                href={`tel:${c.phone}`}
                className="inline-flex items-center gap-1.5 font-semibold text-[var(--primary)] hover:underline"
              >
                <Phone className="h-3.5 w-3.5" /> {c.phone}
              </a>
            )}
            {c.email && (
              <a
                href={`mailto:${c.email}`}
                className="inline-flex items-center gap-1.5 font-semibold text-[var(--primary)] hover:underline"
              >
                <Mail className="h-3.5 w-3.5" /> {c.email}
              </a>
            )}
          </div>
        ) : (
          <p className="flex items-center gap-1.5 text-[var(--muted)]">
            <Lock className="h-3.5 w-3.5 shrink-0" />
            <span>
              {c?.contactMaskedReason ||
                (companyVerified
                  ? 'Contact details not shared by candidate.'
                  : 'Complete company verification to view direct phone/email.')}
            </span>
          </p>
        )}
      </div>

      {/* Career Metrics Grid */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/40 p-2.5">
          <p className="text-[11px] text-[var(--muted)]">Experience</p>
          <p className="font-bold text-[var(--text)]">{c?.experienceYears ?? 0} Years</p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/40 p-2.5">
          <p className="text-[11px] text-[var(--muted)]">Qualification</p>
          <p className="font-bold text-[var(--text)] truncate">{c?.qualification || 'Not specified'}</p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/40 p-2.5">
          <p className="text-[11px] text-[var(--muted)]">Expected Pay</p>
          <p className="font-bold text-[var(--text)] truncate">
            {c?.expectedSalaryMin
              ? `₹${c.expectedSalaryMin.toLocaleString('en-IN')}`
              : 'Flexible'}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/40 p-2.5">
          <p className="text-[11px] text-[var(--muted)]">Languages</p>
          <p className="font-bold text-[var(--text)] truncate">
            {c?.languages?.length ? c.languages.join(', ') : '—'}
          </p>
        </div>
      </div>

      {/* Skill Match Breakdown */}
      <div className="rounded-xl border border-[var(--border)] p-3.5 space-y-2.5">
        <p className="font-bold text-[var(--text)]">Skill Match Breakdown</p>
        {app.matchedSkills.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-[var(--success)] mr-1">Matched:</span>
            {app.matchedSkills.map((sk) => (
              <Badge key={sk} tone="success">{sk}</Badge>
            ))}
          </div>
        )}
        {app.missingSkills.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-[var(--muted)] mr-1">Missing from JD:</span>
            {app.missingSkills.map((sk) => (
              <Badge key={sk} tone="neutral">{sk}</Badge>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[11px] font-semibold text-[var(--muted)] mr-1">All Candidate Skills:</span>
          {app.seekerSkills.length > 0 ? (
            app.seekerSkills.map((sk) => <Badge key={sk} tone="info">{sk}</Badge>)
          ) : (
            <span className="text-[var(--muted)]">No skills listed</span>
          )}
        </div>
      </div>

      {/* Work Experience & Education */}
      {((c?.workExperience && c.workExperience.length > 0) ||
        (c?.educationList && c.educationList.length > 0)) && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {c?.workExperience && c.workExperience.length > 0 && (
            <div className="rounded-xl border border-[var(--border)] p-3.5 space-y-2">
              <p className="font-bold text-[var(--text)] flex items-center gap-1.5">
                <Briefcase className="h-3.5 w-3.5 text-[var(--primary)]" /> Work History
              </p>
              <div className="space-y-2">
                {c.workExperience.slice(0, 3).map((w, idx) => (
                  <div key={idx} className="border-l-2 border-[var(--primary)]/30 pl-2.5">
                    <p className="font-semibold text-[var(--text)]">{w.role || w.title || 'Role'}</p>
                    <p className="text-[11px] text-[var(--muted)]">
                      {w.company || w.companyName || 'Company'}
                      {w.duration ? ` · ${w.duration}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {c?.educationList && c.educationList.length > 0 && (
            <div className="rounded-xl border border-[var(--border)] p-3.5 space-y-2">
              <p className="font-bold text-[var(--text)] flex items-center gap-1.5">
                <GraduationCap className="h-3.5 w-3.5 text-[var(--primary)]" /> Education
              </p>
              <div className="space-y-2">
                {c.educationList.slice(0, 3).map((ed, idx) => (
                  <div key={idx} className="border-l-2 border-[var(--border)] pl-2.5">
                    <p className="font-semibold text-[var(--text)]">
                      {ed.degree || ed.qualification || 'Degree'}
                    </p>
                    <p className="text-[11px] text-[var(--muted)]">
                      {ed.institution || 'Institution'}
                      {ed.year ? ` · ${ed.year}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Cover Note & Screening Answers */}
      {(app.coverNote || Object.keys(app.screeningAnswers || {}).length > 0) && (
        <div className="rounded-xl border border-[var(--border)] p-3.5 space-y-2.5">
          <p className="font-bold text-[var(--text)] flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 text-[var(--primary)]" /> Application Responses
          </p>
          {app.coverNote && (
            <p className="rounded-lg bg-[var(--surface-muted)] p-2.5 text-[var(--text)]">
              <strong>Cover Note:</strong> {app.coverNote}
            </p>
          )}
          {Object.keys(app.screeningAnswers || {}).length > 0 && (
            <div className="space-y-1.5">
              {Object.entries(app.screeningAnswers || {}).map(([q, ans]) => (
                <div key={q} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--bg)] px-2.5 py-1.5">
                  <span className="text-[var(--muted)]">{q}</span>
                  <Badge tone="primary">{ans}</Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Private Recruiter Notes */}
      <div className="rounded-xl border border-[var(--border)] p-3.5 space-y-2">
        <div className="flex items-center justify-between">
          <label className="font-bold text-[var(--text)]">Recruiter Private Notes</label>
          <Button size="sm" variant="outline" disabled={savingNote} onClick={() => void onSaveNote()}>
            {savingNote ? 'Saving...' : 'Save Note'}
          </Button>
        </div>
        <textarea
          rows={3}
          value={noteDraft}
          onChange={(e) => setNoteDraft(e.target.value)}
          placeholder="Add interview feedback, salary discussion notes, or shift fit..."
          className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs focus:border-[var(--primary)] focus:outline-none"
        />
      </div>

      {/* Timeline */}
      {app.timeline && app.timeline.length > 0 && (
        <div className="rounded-xl border border-[var(--border)] p-3.5 space-y-2">
          <p className="font-bold text-[var(--text)]">Activity Timeline</p>
          <div className="space-y-2">
            {app.timeline.slice().reverse().map((ev, idx) => (
              <div key={idx} className="flex items-start justify-between gap-2 text-[11px]">
                <div>
                  <span className="font-semibold text-[var(--text)]">{ev.label}</span>
                  {ev.note && <p className="text-[var(--muted)]">Note: {ev.note}</p>}
                </div>
                <span className="shrink-0 text-[var(--muted)]">{formatRelativePosted(ev.at)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function EmployerCandidatePipelinePage() {
  const { user, showToast } = useApp();
  const { triggerCoachMarkOnce } = useTour();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlJobId = searchParams.get('jobId') || '';
  const [pipeline, setPipeline] = useState<EmployerPipelineResponse | null>(null);
  const [loading, setLoading] = useState(true);

  // Overview filters (View A)
  const [jobSearch, setJobSearch] = useState('');
  const [jobStatusFilter, setJobStatusFilter] = useState<'all' | 'active' | 'paused' | 'closed'>('all');

  // Per-job workspace filters (View B)
  const [stageTab, setStageTab] = useState<StageTab>('all');
  const [query, setQuery] = useState('');
  const [minMatch, setMinMatch] = useState(0);
  const [noticeFilter, setNoticeFilter] = useState('');
  const [sortBy, setSortBy] = useState<'match' | 'newest' | 'exp' | 'rating'>('match');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeAppId, setActiveAppId] = useState<string | null>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const loadPipeline = useCallback(async () => {
    if (!user?.companyId) {
      setLoading(false);
      return;
    }
    try {
      const data = await applicationsService.getEmployerPipeline(
        user.companyId,
        urlJobId || undefined
      );
      setPipeline(data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load pipeline', 'danger');
    } finally {
      setLoading(false);
    }
  }, [user?.companyId, urlJobId, showToast]);

  useEffect(() => {
    document.title = 'Candidate Pipeline — JobzNext Employer';
    setLoading(true);
    setSelectedIds([]);
    setStageTab('all');
    void loadPipeline();
  }, [loadPipeline]);

  useEffect(() => {
    if (!loading && urlJobId && pipeline) {
      const t = setTimeout(() => triggerCoachMarkOnce('cm_pipeline_funnel'), 700);
      return () => clearTimeout(t);
    }
  }, [loading, urlJobId, pipeline, triggerCoachMarkOnce]);

  const jobsSummary = pipeline?.jobsSummary || [];
  const selectedJob: JobPipelineSummary | null = useMemo(() => {
    if (!urlJobId) return null;
    return jobsSummary.find((j) => j.id === urlJobId) || null;
  }, [jobsSummary, urlJobId]);

  const allJobApps = useMemo(() => pipeline?.applications || [], [pipeline?.applications]);

  const stageCounts = useMemo(() => {
    const counts: Record<StageTab, number> = {
      all: allJobApps.length,
      applied: 0,
      viewed: 0,
      shortlisted: 0,
      interview: 0,
      selected: 0,
      rejected: 0,
    };
    for (const a of allJobApps) {
      if (a.status in counts) {
        counts[a.status as StageTab] += 1;
      }
    }
    return counts;
  }, [allJobApps]);

  const filteredApps = useMemo(() => {
    return allJobApps
      .filter((a) => {
        if (stageTab !== 'all' && a.status !== stageTab) return false;
        if (minMatch > 0 && (a.matchScore || 0) < minMatch) return false;
        if (noticeFilter && (a.candidate?.noticePeriod || '').toLowerCase() !== noticeFilter.toLowerCase()) {
          return false;
        }
        if (query.trim()) {
          const q = query.trim().toLowerCase();
          const hay = [
            a.seekerName,
            a.seekerDistrict,
            a.candidate?.headline,
            a.candidate?.qualification,
            ...(a.seekerSkills || []),
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'match') return (b.matchScore || 0) - (a.matchScore || 0);
        if (sortBy === 'exp') return (b.candidate?.experienceYears || 0) - (a.candidate?.experienceYears || 0);
        if (sortBy === 'rating') return (b.recruiterRating || 0) - (a.recruiterRating || 0);
        return new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime();
      });
  }, [allJobApps, stageTab, minMatch, noticeFilter, query, sortBy]);

  const activeApp = useMemo(() => {
    if (filteredApps.length === 0) return null;
    return filteredApps.find((a) => a.id === activeAppId) || filteredApps[0];
  }, [filteredApps, activeAppId]);

  useEffect(() => {
    setNoteDraft(activeApp?.employerNotes || '');
  }, [activeApp?.id, activeApp?.employerNotes]);

  const selectJob = (jobId: string) => {
    const next = new URLSearchParams(searchParams);
    if (jobId) next.set('jobId', jobId);
    else next.delete('jobId');
    setSearchParams(next);
    setActiveAppId(null);
  };

  const handleOpenCandidate = async (app: EnrichedPipelineApplication, openMobile = false) => {
    setActiveAppId(app.id);
    if (openMobile) setMobileDrawerOpen(true);
    if (app.status === 'applied') {
      try {
        await applicationsService.updateApplicationStatus(app.id, 'viewed');
        setPipeline((prev) =>
          prev
            ? {
                ...prev,
                applications: prev.applications.map((item) =>
                  item.id === app.id ? { ...item, status: 'viewed' } : item
                ),
              }
            : prev
        );
      } catch {
        // non-blocking auto-view marker
      }
    }
  };

  const handleMoveStatus = async (appId: string, status: ApplicationStatus) => {
    try {
      await applicationsService.updateApplicationStatus(appId, status);
      showToast(`Moved candidate to ${STATUS_LABEL[status] || status}`, 'success');
      await loadPipeline();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Status update failed', 'danger');
    }
  };

  const handleBulkMove = async (status: ApplicationStatus) => {
    if (selectedIds.length === 0) return;
    try {
      await applicationsService.bulkUpdateStatus(selectedIds, status);
      showToast(`Moved ${selectedIds.length} candidate(s) to ${STATUS_LABEL[status] || status}`, 'success');
      setSelectedIds([]);
      await loadPipeline();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Bulk update failed', 'danger');
    }
  };

  const handleSaveNote = async () => {
    if (!activeApp) return;
    setSavingNote(true);
    try {
      await applicationsService.updateApplicationStatus(activeApp.id, undefined, { notes: noteDraft });
      showToast('Recruiter notes saved', 'success');
      await loadPipeline();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save notes', 'danger');
    } finally {
      setSavingNote(false);
    }
  };

  const handleRate = async (rating: number) => {
    if (!activeApp) return;
    try {
      await applicationsService.updateApplicationStatus(activeApp.id, undefined, { rating });
      setPipeline((prev) =>
        prev
          ? {
              ...prev,
              applications: prev.applications.map((item) =>
                item.id === activeApp.id ? { ...item, recruiterRating: rating } : item
              ),
            }
          : prev
      );
      showToast(`Rated ${rating}/5 stars`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Rating failed', 'danger');
    }
  };

  const exportCsv = () => {
    const rows = [
      'Name,Job,District,Experience,Notice Period,Match,Status,Phone,Email',
      ...filteredApps.map(
        (a) =>
          `"${a.seekerName}","${a.jobTitle}","${a.candidate?.district || a.seekerDistrict}",${a.candidate?.experienceYears ?? 0},"${a.candidate?.noticePeriod || ''}",${a.matchScore}%,"${a.status}","${a.candidate?.phone || ''}","${a.candidate?.email || ''}"`
      ),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = selectedJob ? `pipeline-${selectedJob.id}.csv` : 'all-candidates-pipeline.csv';
    link.click();
  };

  if (loading && !pipeline) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-14" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-44" />
          <Skeleton className="h-44" />
        </div>
      </div>
    );
  }

  // VIEW A: Per-Job Pipeline Directory (default overview when no jobId selected)
  if (!urlJobId) {
    const filteredJobs = jobsSummary.filter((j) => {
      if (jobStatusFilter !== 'all' && j.status !== jobStatusFilter) return false;
      if (jobSearch.trim()) {
        const q = jobSearch.trim().toLowerCase();
        if (!`${j.title} ${j.district} ${j.sector}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });

    const totalViews = jobsSummary.reduce((sum, j) => sum + j.views, 0);
    const totalApplies = jobsSummary.reduce((sum, j) => sum + j.appliesCount, 0);
    const totalNew = jobsSummary.reduce((sum, j) => sum + j.stages.applied, 0);

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--text)]">
              Hiring Pipeline by Job
            </h1>
            <p className="text-xs text-[var(--muted)]">
              Select a job to track views, bookmarks, applicant details, and move candidates across hiring stages.
            </p>
          </div>
          <Link to="/employer/post-job">
            <Button size="sm">Post a New Job</Button>
          </Link>
        </div>

        {/* Summary KPI Bar */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Card className="p-4">
            <p className="text-[11px] font-semibold text-[var(--muted)]">Total Job Posts</p>
            <p className="mt-1 text-2xl font-extrabold text-[var(--text)] tabular-nums">{jobsSummary.length}</p>
          </Card>
          <Card className="p-4">
            <p className="text-[11px] font-semibold text-[var(--muted)]">Total Job Views</p>
            <p className="mt-1 text-2xl font-extrabold text-[var(--primary)] tabular-nums">{totalViews.toLocaleString('en-IN')}</p>
          </Card>
          <Card className="p-4">
            <p className="text-[11px] font-semibold text-[var(--muted)]">Total Applications</p>
            <p className="mt-1 text-2xl font-extrabold text-[var(--text)] tabular-nums">{totalApplies.toLocaleString('en-IN')}</p>
          </Card>
          <Card className="p-4">
            <p className="text-[11px] font-semibold text-[var(--muted)]">New / Unreviewed</p>
            <p className="mt-1 text-2xl font-extrabold text-[var(--accent)] tabular-nums">{totalNew}</p>
          </Card>
        </div>

        {/* Job Search & Status Filter */}
        <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
          <Input
            value={jobSearch}
            onChange={(e) => setJobSearch(e.target.value)}
            placeholder="Search job title or district..."
            className="sm:!w-80"
          />
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'active', 'paused', 'closed'] as const).map((st) => (
              <Button
                key={st}
                size="sm"
                variant={jobStatusFilter === st ? 'primary' : 'outline'}
                onClick={() => setJobStatusFilter(st)}
              >
                {st === 'all' ? 'All Jobs' : st.charAt(0).toUpperCase() + st.slice(1)}
              </Button>
            ))}
          </div>
        </Card>

        {filteredJobs.length === 0 ? (
          <EmptyState
            title="No matching jobs found"
            description="Post a job or clear filters to view per-job hiring pipelines."
            actionLabel="Post a Job"
            onAction={() => navigate('/employer/post-job')}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {filteredJobs.map((job) => {
              const inProgress = job.stages.shortlisted + job.stages.interview;
              return (
                <Card
                  key={job.id}
                  className="p-5 space-y-4 hover:border-[var(--primary)]/60 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-extrabold text-[var(--text)] truncate">
                          {job.title}
                        </h2>
                        <Badge tone={job.status === 'active' ? 'success' : 'neutral'}>
                          {job.status}
                        </Badge>
                        {job.stages.applied > 0 && (
                          <Badge tone="warning">{job.stages.applied} New</Badge>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[var(--muted)]">
                        {job.district}, {job.state} ·{' '}
                        {formatSalaryInr(job.salaryMin, job.salaryMax, job.salaryPeriod)} ·{' '}
                        {job.openings} Opening{job.openings > 1 ? 's' : ''}
                      </p>
                    </div>
                    <Button size="sm" onClick={() => selectJob(job.id)}>
                      Open Pipeline ({job.appliesCount})
                    </Button>
                  </div>

                  {/* Per-Job 5-Metric Visual Funnel */}
                  <div className="grid grid-cols-2 gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-center sm:grid-cols-5">
                    <div>
                      <p className="text-[11px] text-[var(--muted)] flex items-center justify-center gap-1">
                        <Eye className="h-3 w-3" /> Views
                      </p>
                      <p className="mt-0.5 text-sm font-extrabold tabular-nums">{job.views}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[var(--muted)] flex items-center justify-center gap-1">
                        <Bookmark className="h-3 w-3" /> Saved
                      </p>
                      <p className="mt-0.5 text-sm font-extrabold tabular-nums">{job.savedCount}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[var(--muted)] flex items-center justify-center gap-1">
                        <Users className="h-3 w-3" /> Applied
                      </p>
                      <p className="mt-0.5 text-sm font-extrabold text-[var(--primary)] tabular-nums">
                        {job.appliesCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[var(--muted)]">Shortlist</p>
                      <p className="mt-0.5 text-sm font-extrabold tabular-nums">{inProgress}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[var(--muted)]">Hired</p>
                      <p className="mt-0.5 text-sm font-extrabold text-[var(--success)] tabular-nums">
                        {job.stages.selected}/{job.openings}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--muted)]">
                    <span>
                      View-to-Apply Conversion:{' '}
                      <strong className="text-[var(--text)]">{job.conversionRate}%</strong>
                    </span>
                    <div className="flex items-center gap-3">
                      <Link
                        to={`/jobs/${job.id}`}
                        className="inline-flex items-center gap-1 font-semibold text-[var(--primary)] hover:underline"
                      >
                        Job Listing <ExternalLink className="h-3 w-3" />
                      </Link>
                      <Link
                        to={`/employer/find-candidates`}
                        className="inline-flex items-center gap-1 font-semibold text-[var(--primary)] hover:underline"
                      >
                        <Sparkles className="h-3 w-3" /> Source Talent
                      </Link>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // VIEW B: Dedicated Per-Job Candidate Pipeline Split-Pane Workspace
  const hiredProgress = selectedJob
    ? Math.min(100, Math.round((selectedJob.stages.selected / Math.max(1, selectedJob.openings)) * 100))
    : 0;

  return (
    <div className="space-y-5">
      {/* Top Breadcrumb + Job Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="outline" size="sm" onClick={() => selectJob('')}>
            <ArrowLeft className="h-3.5 w-3.5" /> All Jobs
          </Button>
          <Select
            value={urlJobId}
            onChange={(e) => selectJob(e.target.value)}
            className="sm:!w-72"
            aria-label="Switch Job Pipeline"
          >
            {jobsSummary.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title} ({j.appliesCount} applied)
              </option>
            ))}
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedJob && (
            <Link to={`/jobs/${selectedJob.id}`}>
              <Button variant="ghost" size="sm">
                <ExternalLink className="h-3.5 w-3.5" /> View Job
              </Button>
            </Link>
          )}
          <Link to={`/employer/post-job?edit=${urlJobId}`}>
            <Button variant="outline" size="sm">Edit Job</Button>
          </Link>
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <Download className="h-3.5 w-3.5" /> Export CSV
          </Button>
        </div>
      </div>

      {/* Per-Job Engagement Funnel Card */}
      {selectedJob && (
        <Card data-tour="cm-pipeline-funnel" className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-extrabold text-[var(--text)]">
                  {selectedJob.title}
                </h1>
                <Badge tone={selectedJob.status === 'active' ? 'success' : 'neutral'}>
                  {selectedJob.status}
                </Badge>
              </div>
              <p className="mt-0.5 text-xs text-[var(--muted)]">
                {selectedJob.district}, {selectedJob.state} ·{' '}
                {formatSalaryInr(selectedJob.salaryMin, selectedJob.salaryMax, selectedJob.salaryPeriod)} ·{' '}
                Posted {formatRelativePosted(selectedJob.postedAt)}
              </p>
            </div>
            <div className="w-full sm:w-52 space-y-1">
              <div className="flex justify-between text-[11px] font-semibold">
                <span className="text-[var(--muted)]">Positions Filled</span>
                <span className="text-[var(--text)] tabular-nums">
                  {selectedJob.stages.selected} / {selectedJob.openings}
                </span>
              </div>
              <ProgressBar value={hiredProgress} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3">
              <p className="text-[11px] text-[var(--muted)] flex items-center gap-1">
                <Eye className="h-3.5 w-3.5 text-[var(--primary)]" /> Members Viewed Job
              </p>
              <p className="mt-1 text-xl font-extrabold text-[var(--text)] tabular-nums">
                {selectedJob.views}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3">
              <p className="text-[11px] text-[var(--muted)] flex items-center gap-1">
                <Bookmark className="h-3.5 w-3.5 text-[var(--accent)]" /> Saved / Bookmarked
              </p>
              <p className="mt-1 text-xl font-extrabold text-[var(--text)] tabular-nums">
                {selectedJob.savedCount}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--primary-soft)]/50 p-3">
              <p className="text-[11px] text-[var(--primary)] font-semibold flex items-center gap-1">
                <Users className="h-3.5 w-3.5" /> Total Applied
              </p>
              <p className="mt-1 text-xl font-extrabold text-[var(--primary)] tabular-nums">
                {selectedJob.appliesCount}{' '}
                <span className="text-xs font-semibold text-[var(--muted)]">
                  ({selectedJob.conversionRate}% conv.)
                </span>
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3">
              <p className="text-[11px] text-[var(--muted)] flex items-center gap-1">
                <UserCheck className="h-3.5 w-3.5 text-amber-500" /> Shortlist & Interview
              </p>
              <p className="mt-1 text-xl font-extrabold text-[var(--text)] tabular-nums">
                {selectedJob.stages.shortlisted + selectedJob.stages.interview}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--success-soft)]/50 p-3">
              <p className="text-[11px] text-[var(--success)] font-semibold flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" /> Hired / Selected
              </p>
              <p className="mt-1 text-xl font-extrabold text-[var(--success)] tabular-nums">
                {selectedJob.stages.selected}
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* Stage Filter Tabs (Replaces Drag-and-Drop Kanban) */}
      <div className="flex flex-wrap gap-2">
        {STAGE_TABS.map((t) => (
          <Button
            key={t.key}
            size="sm"
            variant={stageTab === t.key ? 'primary' : 'outline'}
            onClick={() => {
              setStageTab(t.key);
              setSelectedIds([]);
            }}
          >
            {t.label} ({stageCounts[t.key]})
          </Button>
        ))}
      </div>

      {/* Filter & Sort Strip */}
      <Card className="p-3.5 grid grid-cols-1 gap-3 sm:grid-cols-4">
        <Input
          label="Search Applicant / Skills"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Name, skill, headline, city..."
        />
        <Select label="Min Match Score" value={String(minMatch)} onChange={(e) => setMinMatch(Number(e.target.value))}>
          <option value="0">Any Match</option>
          <option value="50">50%+</option>
          <option value="70">70%+</option>
          <option value="85">85%+</option>
        </Select>
        <Select label="Notice Period" value={noticeFilter} onChange={(e) => setNoticeFilter(e.target.value)}>
          <option value="">Any Notice Period</option>
          <option value="Immediate">Immediate</option>
          <option value="15 Days">15 Days</option>
          <option value="30 Days">30 Days</option>
          <option value="60 Days">60 Days</option>
        </Select>
        <Select
          label="Sort Candidates"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'match' | 'newest' | 'exp' | 'rating')}
        >
          <option value="match">Best Match Score</option>
          <option value="newest">Newest Applied</option>
          <option value="exp">Most Experience</option>
          <option value="rating">Highest Rating</option>
        </Select>
      </Card>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--primary)] bg-[var(--primary-soft)] px-4 py-2.5 text-xs">
          <span className="font-bold text-[var(--text)]">
            {selectedIds.length} candidate{selectedIds.length > 1 ? 's' : ''} selected
          </span>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => void handleBulkMove('shortlisted')}>
              Shortlist Selected
            </Button>
            <Button size="sm" variant="outline" onClick={() => void handleBulkMove('interview')}>
              Move to Interview
            </Button>
            <Button size="sm" variant="outline" onClick={() => void handleBulkMove('rejected')}>
              Reject Selected
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelectedIds([])}>
              Clear
            </Button>
          </div>
        </div>
      )}

      {/* Split-Pane Applicant List + Detailed Inspector */}
      {filteredApps.length === 0 ? (
        <EmptyState
          title="No applicants in this stage"
          description={
            allJobApps.length === 0
              ? 'No candidates have applied to this job yet. Share the job link or source matching candidates in Find Candidates.'
              : 'Try clearing stage or search filters to inspect other applicants.'
          }
          actionLabel={allJobApps.length === 0 ? 'Find Candidates' : 'Reset Filters'}
          onAction={() => {
            if (allJobApps.length === 0) {
              navigate('/employer/find-candidates');
            } else {
              setStageTab('all');
              setQuery('');
              setMinMatch(0);
              setNoticeFilter('');
            }
          }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          {/* Left Pane: Scannable Applicant List */}
          <div className="space-y-3 lg:col-span-5">
            {filteredApps.map((app) => {
              const isSelected = activeApp?.id === app.id;
              const cand = app.candidate;
              return (
                <Card
                  key={app.id}
                  className={`p-4 transition-all cursor-pointer ${
                    isSelected
                      ? 'border-2 border-[var(--primary)] bg-[var(--primary-soft)]/25 shadow-sm'
                      : 'hover:border-[var(--primary)]/50'
                  }`}
                  onClick={() => void handleOpenCandidate(app, window.innerWidth < 1024)}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(app.id)}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        setSelectedIds((prev) =>
                          e.target.checked ? [...prev, app.id] : prev.filter((id) => id !== app.id)
                        )
                      }
                      aria-label={`Select ${app.seekerName}`}
                      className="mt-1 cursor-pointer"
                    />
                    <Avatar
                      initials={cand?.avatarInitials || app.seekerName.slice(0, 2).toUpperCase()}
                      color={cand?.avatarColor || '#0052CC'}
                      src={cand?.avatarUrl}
                      size="md"
                      alt={app.seekerName}
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <p className="text-sm font-extrabold text-[var(--text)] truncate">
                          {app.seekerName}
                        </p>
                        <div className="flex items-center gap-1.5">
                          <Badge tone={app.matchScore >= 75 ? 'success' : 'primary'}>
                            {app.matchScore}%
                          </Badge>
                          <Badge tone={STATUS_TONE[app.status] || 'neutral'}>
                            {STATUS_LABEL[app.status] || app.status}
                          </Badge>
                        </div>
                      </div>

                      <p className="text-xs text-[var(--muted)] truncate">
                        {cand?.headline || `${cand?.qualification || 'Candidate'}`}
                      </p>

                      <p className="text-[11px] text-[var(--muted)] flex flex-wrap gap-x-2 gap-y-0.5 tabular-nums">
                        <span>{cand?.experienceYears ?? 0} yrs</span>
                        <span>· {cand?.district || app.seekerDistrict || 'AP / TS'}</span>
                        <span>· {cand?.noticePeriod || 'Immediate'}</span>
                        {cand?.expectedSalaryMin ? (
                          <span>· ₹{cand.expectedSalaryMin.toLocaleString('en-IN')}/mo</span>
                        ) : null}
                      </p>

                      {app.seekerSkills.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {app.seekerSkills.slice(0, 3).map((sk) => (
                            <span
                              key={sk}
                              className="rounded-md bg-[var(--surface-muted)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text)]"
                            >
                              {sk}
                            </span>
                          ))}
                          {app.seekerSkills.length > 3 && (
                            <span className="text-[10px] text-[var(--muted)]">
                              +{app.seekerSkills.length - 3} more
                            </span>
                          )}
                        </div>
                      )}

                      {/* 1-Click Quick Stage Actions */}
                      <div
                        className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2 mt-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center gap-1 text-[10px] text-[var(--muted)]">
                          <span>{formatRelativePosted(app.appliedAt)}</span>
                          {app.recruiterRating ? (
                            <span className="inline-flex items-center gap-0.5 font-bold text-amber-500">
                              · ★ {app.recruiterRating}
                            </span>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {app.status !== 'shortlisted' && (
                            <button
                              type="button"
                              onClick={() => void handleMoveStatus(app.id, 'shortlisted')}
                              className="rounded-lg border border-[var(--primary)]/30 bg-[var(--primary-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--primary)] hover:brightness-95 cursor-pointer"
                            >
                              Shortlist
                            </button>
                          )}
                          {app.status !== 'interview' && (
                            <button
                              type="button"
                              onClick={() => void handleMoveStatus(app.id, 'interview')}
                              className="rounded-lg border border-amber-300 bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-bold text-[#C2410C] dark:text-[#FFA800] hover:brightness-95 cursor-pointer"
                            >
                              Interview
                            </button>
                          )}
                          {app.status !== 'rejected' && (
                            <button
                              type="button"
                              aria-label={`Reject ${app.seekerName}`}
                              onClick={() => void handleMoveStatus(app.id, 'rejected')}
                              className="rounded-lg border border-[var(--border)] px-1.5 py-0.5 text-[11px] text-[var(--muted)] hover:border-[var(--danger)] hover:text-[var(--danger)] cursor-pointer"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Right Pane: Live Candidate Inspector (Desktop) */}
          {activeApp && (
            <Card className="hidden lg:block lg:col-span-7 p-6 sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto">
              <CandidateInspectorContent
                app={activeApp}
                companyVerified={Boolean(pipeline?.companyVerified)}
                noteDraft={noteDraft}
                setNoteDraft={setNoteDraft}
                savingNote={savingNote}
                onSaveNote={handleSaveNote}
                onRate={handleRate}
                onMoveStatus={(st) => handleMoveStatus(activeApp.id, st)}
                onOpenChat={async () => {
                  try {
                    const thr = await notificationsService.createOrGetThread({
                      seekerId: activeApp.seekerId,
                      jobId: activeApp.jobId,
                      jobTitle: activeApp.jobTitle,
                    });
                    navigate(`/employer/messages?threadId=${thr.id}`);
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Could not open chat', 'danger');
                  }
                }}
                onScheduleInterview={() => navigate(`/employer/interviews?appId=${activeApp.id}`)}
                onDownloadResume={async () => {
                  if (!activeApp.resumeId) return;
                  try {
                    await resumesService.downloadResume(
                      activeApp.resumeId,
                      activeApp.resumeName || 'resume.pdf'
                    );
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Resume download failed', 'danger');
                  }
                }}
              />
            </Card>
          )}
        </div>
      )}

      {/* Mobile / Tablet Slide-over Inspector Drawer */}
      <Drawer
        open={mobileDrawerOpen && Boolean(activeApp)}
        onClose={() => setMobileDrawerOpen(false)}
        title={activeApp?.seekerName || 'Candidate Details'}
      >
        {activeApp && (
          <CandidateInspectorContent
            app={activeApp}
            companyVerified={Boolean(pipeline?.companyVerified)}
            noteDraft={noteDraft}
            setNoteDraft={setNoteDraft}
            savingNote={savingNote}
            onSaveNote={handleSaveNote}
            onRate={handleRate}
            onMoveStatus={(st) => handleMoveStatus(activeApp.id, st)}
            onOpenChat={async () => {
              try {
                const thr = await notificationsService.createOrGetThread({
                  seekerId: activeApp.seekerId,
                  jobId: activeApp.jobId,
                  jobTitle: activeApp.jobTitle,
                });
                navigate(`/employer/messages?threadId=${thr.id}`);
              } catch (err) {
                showToast(err instanceof Error ? err.message : 'Could not open chat', 'danger');
              }
            }}
            onScheduleInterview={() => navigate(`/employer/interviews?appId=${activeApp.id}`)}
            onDownloadResume={async () => {
              if (!activeApp.resumeId) return;
              try {
                await resumesService.downloadResume(
                  activeApp.resumeId,
                  activeApp.resumeName || 'resume.pdf'
                );
              } catch (err) {
                showToast(err instanceof Error ? err.message : 'Resume download failed', 'danger');
              }
            }}
          />
        )}
      </Drawer>
    </div>
  );
}
