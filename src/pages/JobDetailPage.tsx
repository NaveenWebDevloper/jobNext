import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Bookmark,
  Briefcase,
  Calendar,
  CheckCircle2,
  Copy,
  Flag,
  MapPin,
  Plane,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import type { Company, Job } from '../types';
import {
  applicationsService,
  authService,
  companiesService,
  contentService,
  jobsService,
} from '../services/api';
import { callAiEndpoint } from '../services/aiClient';
import { computeJobMatch, formatSalaryInr } from '../utils/domainLogic';
import { useI18n } from '../i18n';
import { useApp } from '../store/AppContext';
import { showBrowserNotification } from '../utils/browserNotifications';
import { StructuredJobDescription } from '../components/StructuredJobDescription';
import {
  AlertBox,
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Skeleton,
} from '../components/ui';
import { JobCard } from '../components/cards/DomainCards';

export function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { lang } = useI18n();
  const { user, showToast, refreshSession, refreshNotifications } = useApp();
  const navigate = useNavigate();

  const [job, setJob] = useState<Job | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [similarJobs, setSimilarJobs] = useState<Job[]>([]);
  const [alreadyApplied, setAlreadyApplied] = useState(false);
  const [loading, setLoading] = useState(true);

  const [applyOpen, setApplyOpen] = useState(false);
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [coverNote, setCoverNote] = useState('');
  const [aiNoteLoading, setAiNoteLoading] = useState(false);
  const [aiNoteSource, setAiNoteSource] = useState<'gemini' | 'mock' | null>(null);
  const [screeningAnswers, setScreeningAnswers] = useState<Record<string, string>>({});
  const [overseasAck, setOverseasAck] = useState(false);
  const [submittingApply, setSubmittingApply] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Asked for registration or interview fee');
  const [reportDetails, setReportDetails] = useState('');

  useEffect(() => {
    let mounted = true;
    async function load() {
      if (!id) return;
      setLoading(true);
      try {
        const j = await jobsService.getJobById(id);
        if (!mounted) return;
        setJob(j);
        if (j) {
          document.title = `${j.title} at ${j.companyName} — JobzNext`;
          const [compRes, simRes] = await Promise.all([
            companiesService.getCompanyById(j.companyId),
            jobsService.searchJobs({ sector: j.sector, limit: 4 }),
          ]);
          if (!mounted) return;
          setCompany(compRes.company);
          setSimilarJobs(simRes.items.filter((s) => s.id !== j.id).slice(0, 3));

          if (user?.role === 'jobseeker') {
            const apps = await applicationsService.getSeekerApplications(user.id);
            if (mounted) {
              setAlreadyApplied(apps.some((a) => a.jobId === j.id && a.status !== 'withdrawn'));
              const defRes = user.resumes?.find((r) => r.isDefault) || user.resumes?.[0];
              if (defRes) setSelectedResumeId(defRes.id);
            }
            const recent = user.recentlyViewedJobIds || [];
            if (!recent.includes(j.id)) {
              authService.updateUser(user.id, {
                recentlyViewedJobIds: [j.id, ...recent].slice(0, 8),
              });
            }
          }
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, [id, user?.id, user?.role]);

  // Inject JSON-LD JobPosting schema (removed when expired) + canonical & Open Graph meta
  useEffect(() => {
    if (!job) return;
    const expired =
      job.status === 'expired' ||
      job.status === 'closed' ||
      (Boolean(job.expiresAt) && new Date(job.expiresAt) <= new Date());

    document.title = `${job.title} at ${job.companyName} (${job.district}) — JobzNext`;

    const upsertMeta = (attr: 'name' | 'property', key: string, content: string) => {
      let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.content = content;
    };

    upsertMeta('name', 'description', `${job.title} in ${job.district}, ${job.state} at ${job.companyName}. ${job.description.slice(0, 140)}`);
    upsertMeta('name', 'robots', expired ? 'noindex, nofollow' : 'index, follow');
    upsertMeta('property', 'og:title', `${job.title} — ${job.companyName}`);
    upsertMeta('property', 'og:description', job.description.slice(0, 160));

    let canonical = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = window.location.href;

    const prev = document.getElementById('jobznext-jobposting-ld');
    if (prev) prev.remove();

    if (expired) {
      return;
    }

    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'jobznext-jobposting-ld';
    script.text = JSON.stringify({
      '@context': 'https://schema.org/',
      '@type': 'JobPosting',
      title: job.title,
      description: job.description,
      datePosted: job.postedAt,
      validThrough: job.expiresAt,
      employmentType: job.jobType.toUpperCase().replace('-', '_'),
      hiringOrganization: {
        '@type': 'Organization',
        name: job.companyName,
      },
      jobLocation: {
        '@type': 'Place',
        address: {
          '@type': 'PostalAddress',
          addressLocality: job.district,
          addressRegion: job.state === 'AP' ? 'Andhra Pradesh' : 'Telangana',
          addressCountry: 'IN',
        },
      },
    });
    document.head.appendChild(script);
    return () => {
      script.remove();
    };
  }, [job]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[1120px] px-4 py-8 space-y-4">
        <Skeleton className="h-36" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!job) {
    return (
      <div className="mx-auto max-w-[1120px] px-4 py-12">
        <EmptyState
          title="Job not found"
          description="This job listing may have been closed or removed."
          actionLabel="Browse all jobs"
          onAction={() => navigate('/jobs')}
        />
      </div>
    );
  }

  const isExpired = job.status === 'expired' || job.status === 'closed';
  const match = user?.role === 'jobseeker' ? computeJobMatch(job, user.profile) : null;
  const isSaved = user?.savedJobIds?.includes(job.id);
  const isFollowing = user?.followedCompanyIds?.includes(job.companyId);

  const handleToggleSave = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    const cur = user.savedJobIds || [];
    const next = cur.includes(job.id) ? cur.filter((x) => x !== job.id) : [...cur, job.id];
    await authService.updateUser(user.id, { savedJobIds: next });
    await refreshSession();
    showToast(cur.includes(job.id) ? 'Removed from saved' : 'Saved job', 'success');
  };

  const handleToggleFollow = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    const cur = user.followedCompanyIds || [];
    const next = cur.includes(job.companyId)
      ? cur.filter((x) => x !== job.companyId)
      : [...cur, job.companyId];
    await authService.updateUser(user.id, { followedCompanyIds: next });
    await refreshSession();
    showToast(cur.includes(job.companyId) ? 'Unfollowed company' : `Following ${job.companyName}`, 'success');
  };

  const handleGenerateCoverNote = async () => {
    setAiNoteLoading(true);
    try {
      const res = await callAiEndpoint<{ note: string }>('cover-note', {
        jobTitle: job.title,
        companyName: job.companyName,
        skills: user?.profile?.skills.map((s) => s.name) || job.skills,
        experience: user?.profile ? `${user.profile.experienceYears} years` : 'Fresher',
      });
      setCoverNote(res.note);
      setAiNoteSource(res.source);
    } catch {
      showToast('Could not generate cover note right now.', 'danger');
    } finally {
      setAiNoteLoading(false);
    }
  };

  const handleSubmitApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    if (job.isOverseas && !overseasAck) {
      showToast('Please acknowledge the MEA Overseas zero-fee safety notice.', 'warning');
      return;
    }
    setSubmittingApply(true);
    try {
      const chosenResume = user.resumes?.find((r) => r.id === selectedResumeId) || user.resumes?.[0];
      await applicationsService.applyToJob({
        job,
        seeker: user,
        resumeId: chosenResume?.id || 'quick-profile',
        resumeName: chosenResume?.name || `${user.name}_QuickProfile.pdf`,
        coverNote,
        screeningAnswers,
        matchScore: match?.score || 75,
      });
      setAlreadyApplied(true);
      setApplyOpen(false);
      showToast(`Applied to ${job.title}!`, 'success', {
        body: `Confirmation email sent. Track your status at ${job.companyName}.`,
        link: '/dashboard/applications',
        soundCue: 'success',
      });
      if (user.notificationPreferences?.browserPush !== false) {
        showBrowserNotification({
          title: `Application Submitted: ${job.title}`,
          body: `Your application to ${job.companyName} was sent.`,
        });
      }
      void refreshNotifications();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Application failed', 'danger');
    } finally {
      setSubmittingApply(false);
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(window.location.href);
    showToast('Job link copied to clipboard', 'success');
  };

  const handleShareWhatsApp = () => {
    const text = `Check out this job on JobzNext: ${job.title} at ${job.companyName} in ${job.district} — ${window.location.href}`;
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    navigator.clipboard?.writeText(text);
    const win = window.open(url, '_blank', 'noopener,noreferrer');
    showToast(win ? 'Opening WhatsApp share...' : 'WhatsApp share text copied to clipboard.', 'info');
  };

  const handleDownloadWalkInIcs = () => {
    if (!job.walkInDetails) return;
    const rawDate = String(job.walkInDetails.date || new Date().toISOString().slice(0, 10)).replace(/-/g, '');
    const startUtc = `${rawDate}T043000Z`;
    const endUtc = `${rawDate}T113000Z`;
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'BEGIN:VEVENT',
      `SUMMARY:Walk-in Interview: ${job.title} at ${job.companyName}`,
      `LOCATION:${job.walkInDetails.venue}`,
      `DESCRIPTION:Time: ${job.walkInDetails.time}. Never pay money for a job.`,
      `DTSTART:${startUtc}`,
      `DTEND:${endUtc}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\n');
    const blob = new Blob([ics], { type: 'text/calendar' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${job.id}-walkin.ics`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    await contentService.submitSupportTicket({
      userId: user?.id,
      email: user?.email || 'anonymous@jobznext.com',
      category: 'abuse_report',
      subject: `Job Report (${job.id}): ${reportReason}`,
      description: reportDetails || reportReason,
      targetJobId: job.id,
    });
    setReportOpen(false);
    showToast('Thank you! Trust & Safety team will review this job.', 'success');
  };

  return (
    <div className="mx-auto max-w-[1120px] px-4 pt-6 pb-24 md:py-8">
      <nav className="mb-4 text-xs text-[var(--muted)]" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-[var(--primary)]">Home</Link>
        <span className="mx-2">/</span>
        <Link to="/jobs" className="hover:text-[var(--primary)]">Jobs</Link>
        <span className="mx-2">/</span>
        <span className="text-[var(--text)] font-medium">{job.title}</span>
      </nav>

      {isExpired && (
        <AlertBox tone="warning" title="This job listing has expired or closed" className="mb-5">
          Applications are closed for this posting. Explore similar active roles below.
        </AlertBox>
      )}

      {job.isOverseas && (
        <AlertBox tone="danger" title="Overseas Job Safety & MEA Licence Verification" className="mb-5">
          <p>
            Country: <strong>{job.overseasDetails?.country}</strong> · MEA Licence:{' '}
            <strong>{job.overseasDetails?.meaLicenceNo}</strong>. Always verify the Recruiting Agent on emigrate.gov.in before sharing your passport or signing contracts. Never pay illegal agent fees.
          </p>
        </AlertBox>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-6">
          {/* Summary Card */}
          <Card className="p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-extrabold text-[var(--text)]">
                    {lang === 'te' ? job.titleTe : job.title}
                  </h1>
                  {job.companyVerified ? (
                    <Badge tone="success">
                      <ShieldCheck className="h-3.5 w-3.5" /> Verified Employer
                    </Badge>
                  ) : (
                    <Badge tone="warning">Verification Pending</Badge>
                  )}
                </div>
                <p className="mt-1 text-sm font-semibold text-[var(--primary)]">{job.companyName}</p>
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--muted)] tabular-nums">
                  <span className="inline-flex items-center gap-1 font-medium text-[var(--text)]">
                    <MapPin className="h-3.5 w-3.5" />
                    {job.district}{job.mandal ? `, ${job.mandal}` : ''} ({job.state})
                  </span>
                  <span>·</span>
                  <span className="font-bold text-[var(--text)]">
                    {formatSalaryInr(job.salaryMin, job.salaryMax, job.salaryPeriod, lang)}
                  </span>
                  <span>·</span>
                  <span>{job.experienceMin === 0 ? 'Fresher friendly' : `${job.experienceMin}-${job.experienceMax} yrs exp`}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" /> {job.vacancies} openings
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" onClick={handleToggleSave}>
                  <Bookmark className={`h-3.5 w-3.5 ${isSaved ? 'fill-current text-[var(--primary)]' : ''}`} />
                  {isSaved ? 'Saved' : 'Save'}
                </Button>
                <Button variant="outline" size="sm" onClick={handleShareWhatsApp}>
                  <Share2 className="h-3.5 w-3.5" />
                  WhatsApp
                </Button>
                <Button variant="outline" size="sm" onClick={handleCopyLink} aria-label="Copy link">
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            {match && (
              <div className="mt-4 rounded-xl bg-[var(--primary-soft)] px-4 py-2.5 text-xs text-[var(--text)] flex items-center justify-between">
                <span>
                  <strong>{match.score}% profile match</strong> — You have {match.matchedSkills} of {match.totalSkills} required skills
                </span>
                <Link to="/dashboard/profile" className="font-semibold text-[var(--primary)] hover:underline">
                  Update skills
                </Link>
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[var(--border)] pt-5">
              {alreadyApplied ? (
                <Button variant="soft" disabled>
                  <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
                  Already Applied
                </Button>
              ) : (
                <Button
                  size="lg"
                  disabled={isExpired}
                  onClick={() => {
                    if (!user) {
                      showToast('Sign in or use 1-tap Demo Seeker login to apply', 'info');
                      navigate('/login');
                      return;
                    }
                    setApplyOpen(true);
                  }}
                >
                  Apply Now
                </Button>
              )}
              <Button variant="ghost" size="sm" onClick={() => setReportOpen(true)}>
                <Flag className="h-3.5 w-3.5 text-[var(--danger)]" />
                Report job
              </Button>
            </div>
          </Card>

          {/* Walk-In Block */}
          {job.isWalkIn && job.walkInDetails && (
            <Card className="border-amber-200 bg-[var(--accent-soft)] p-5 dark:border-amber-900/40">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-bold text-amber-800 dark:text-amber-300">Direct Walk-in Interview</p>
                  <h2 className="mt-1 text-base font-bold text-[var(--text)]">
                    {job.walkInDetails.date} · {job.walkInDetails.time}
                  </h2>
                  <p className="mt-1 text-xs text-[var(--text)]">Venue: {job.walkInDetails.venue}</p>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    Contact: {job.companyVerified ? job.walkInDetails.contactPerson : 'Masked until shortlisted'}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={handleDownloadWalkInIcs}>
                    <Calendar className="h-3.5 w-3.5" />
                    Add to calendar
                  </Button>
                </div>
              </div>
            </Card>
          )}

          {/* Description & Skills */}
          <Card className="p-6 space-y-5">
            <div>
              <h2 className="text-lg font-bold text-[var(--text)] mb-3">Job Description</h2>
              <StructuredJobDescription
                text={(lang === 'te' ? job.descriptionTe : job.description) || job.description}
              />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[var(--text)]">Required Skills & Attributes</h3>
              <p className="mt-2 text-sm text-[var(--muted)]">{(job.skills || []).join(' · ')}</p>
            </div>
            <div className="grid grid-cols-2 gap-4 border-t border-[var(--border)] pt-4 text-xs sm:grid-cols-4">
              <div>
                <p className="text-[var(--muted)]">Job Type</p>
                <p className="mt-0.5 font-semibold capitalize">{job.jobType}</p>
              </div>
              <div>
                <p className="text-[var(--muted)]">Work Mode</p>
                <p className="mt-0.5 font-semibold capitalize">{job.workMode}</p>
              </div>
              <div>
                <p className="text-[var(--muted)]">Qualification</p>
                <p className="mt-0.5 font-semibold">{job.qualification}</p>
              </div>
              <div>
                <p className="text-[var(--muted)]">Posted</p>
                <p className="mt-0.5 font-semibold">{job.postedAt.slice(0, 10)}</p>
              </div>
            </div>
          </Card>

          {/* Safety Notice */}
          <AlertBox tone="danger" title="Never pay money for a job">
            Legitimate employers on JobzNext never ask for registration fees, laptop deposits, or UPI transfers.{' '}
            <button type="button" onClick={() => setReportOpen(true)} className="underline font-semibold cursor-pointer">
              Report suspicious activity
            </button>
          </AlertBox>

          {/* Similar Jobs */}
          {similarJobs.length > 0 && (
            <div>
              <h2 className="mb-3 text-lg font-bold text-[var(--text)]">Similar Jobs</h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {similarJobs.map((sj) => (
                  <JobCard key={sj.id} job={sj} />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar: Company Card */}
        <aside className="lg:col-span-4 space-y-4">
          {company && (
            <Card className="p-5">
              <div className="flex items-center gap-3">
                <Avatar initials={company.logoInitials} color={company.logoColor} size="lg" src={company.logoUrl} alt={company.name} />
                <div>
                  <h2 className="text-base font-bold text-[var(--text)]">{company.name}</h2>
                  <p className="text-xs text-[var(--muted)]">
                    ★ {company.rating} ({company.reviewCount} reviews) · Trust Score {company.trustScore}/100
                  </p>
                </div>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-[var(--muted)]">{company.description}</p>
              <div className="mt-3 space-y-1 text-xs text-[var(--muted)]">
                <p>Location: {company.district}, {company.state}</p>
                <p>Size: {company.size} employees</p>
                {!company.verified && (
                  <p className="text-amber-600 font-medium">
                    Contact details masked until employer GST/CIN verification completes.
                  </p>
                )}
              </div>
              <div className="mt-4 flex gap-2">
                <Link to={`/companies/${company.id}`} className="flex-1">
                  <Button variant="outline" size="sm" className="w-full">Company Profile</Button>
                </Link>
                <Button variant="soft" size="sm" onClick={handleToggleFollow}>
                  {isFollowing ? 'Following' : 'Follow'}
                </Button>
              </div>
            </Card>
          )}
        </aside>
      </div>

      {/* Sticky Mobile Apply Bar */}
      <div className="no-print fixed bottom-14 left-0 right-0 z-20 flex items-center justify-between gap-3 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-sm px-4 py-2.5 shadow-[0_-2px_10px_rgba(15,23,42,0.06)] md:hidden">
        <div className="min-w-0">
          <p className="text-xs font-bold text-[var(--text)] truncate">{job.title}</p>
          <p className="text-[11px] text-[var(--muted)]">{formatSalaryInr(job.salaryMin, job.salaryMax, job.salaryPeriod, lang)}</p>
        </div>
        <Button
          size="sm"
          className="shrink-0"
          disabled={alreadyApplied || isExpired}
          onClick={() => (user ? setApplyOpen(true) : navigate('/login'))}
        >
          {alreadyApplied ? 'Applied' : 'Apply Now'}
        </Button>
      </div>

      {/* Quick Apply Modal */}
      <Modal open={applyOpen} onClose={() => setApplyOpen(false)} title={`Apply to ${job.title}`}>
        <form onSubmit={handleSubmitApply} className="space-y-4">
          <div className="rounded-xl bg-[var(--danger-soft)] p-3 text-xs text-[var(--danger)] flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>Reminder: Never pay any fee to attend interviews or receive offers.</span>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold">Select Resume</label>
            {user?.resumes && user.resumes.length > 0 ? (
              <select
                value={selectedResumeId}
                onChange={(e) => setSelectedResumeId(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
              >
                {user.resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.sizeKb} KB)
                  </option>
                ))}
              </select>
            ) : (
              <p className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-xs text-[var(--muted)]">
                Quick Profile will be attached ({user?.name} · {user?.profile?.currentDistrict}).
              </p>
            )}
          </div>

          {job.screeningQuestions.map((sq) => (
            <div key={sq.id}>
              <label className="mb-1 block text-xs font-semibold text-[var(--text)]">{sq.question}</label>
              {sq.type === 'yes_no' ? (
                <div className="flex gap-3 text-xs">
                  {['Yes', 'No'].map((opt) => (
                    <label key={opt} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name={sq.id}
                        value={opt}
                        required
                        checked={screeningAnswers[sq.id] === opt}
                        onChange={() => setScreeningAnswers((p) => ({ ...p, [sq.id]: opt }))}
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <Input
                  required
                  value={screeningAnswers[sq.id] || ''}
                  onChange={(e) => setScreeningAnswers((p) => ({ ...p, [sq.id]: e.target.value }))}
                  placeholder="Your answer..."
                />
              )}
            </div>
          ))}

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold">Short Cover Note (optional)</label>
              <button
                type="button"
                onClick={handleGenerateCoverNote}
                disabled={aiNoteLoading}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {aiNoteLoading ? 'Drafting...' : 'AI Cover Note'}
              </button>
            </div>
            <textarea
              rows={3}
              value={coverNote}
              onChange={(e) => setCoverNote(e.target.value)}
              placeholder="Briefly share why you are a good fit..."
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-xs"
            />
            {aiNoteSource && (
              <p className="mt-1 text-[11px] text-[var(--muted)]">
                {aiNoteSource === 'gemini' ? 'Generated by Gemini AI' : 'Offline template draft'}
              </p>
            )}
          </div>

          {job.isOverseas && (
            <label className="flex items-start gap-2 rounded-xl border border-amber-300 bg-[var(--accent-soft)] p-3 text-xs cursor-pointer">
              <input type="checkbox" checked={overseasAck} onChange={(e) => setOverseasAck(e.target.checked)} />
              <span>
                <Plane className="inline h-3.5 w-3.5 mr-1" />
                I have checked the MEA Recruiting Agent Licence ({job.overseasDetails?.meaLicenceNo}) and understand I should not pay unreceipted cash fees.
              </span>
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setApplyOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={submittingApply}>
              {submittingApply ? 'Submitting...' : 'Submit Application'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Report Job Modal */}
      <Modal open={reportOpen} onClose={() => setReportOpen(false)} title="Report Job Listing">
        <form onSubmit={handleSubmitReport} className="space-y-4">
          <div className="text-xs text-[var(--muted)]">
            Help protect job seekers across Andhra Pradesh & Telangana. Reports are reviewed by our moderation team.
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Reason</label>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
            >
              <option>Asked for registration or interview fee</option>
              <option>Fake or misleading salary / company</option>
              <option>Unsafe workplace or harassment</option>
              <option>Unverified overseas agent</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Additional details</label>
            <textarea
              rows={3}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Share phone number, message, or details..."
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setReportOpen(false)}>Cancel</Button>
            <Button type="submit" variant="danger">Submit Report</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
