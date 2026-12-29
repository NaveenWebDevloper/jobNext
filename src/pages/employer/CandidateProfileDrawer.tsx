import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Award,
  BadgeCheck,
  Bookmark,
  Briefcase,
  Building2,
  Car,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  FolderGit2,
  Globe,
  GraduationCap,
  Languages,
  Linkedin,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Send,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type { Job } from '../../types';
import {
  notificationsService,
  recruiterService,
  resumesService,
  type RecruiterFolder,
  type ResdexCandidateProfileResponse,
  type ResdexSkillDetail,
} from '../../services/api';
import { formatRelativePosted } from '../../utils/domainLogic';
import { useApp } from '../../store/AppContext';
import { Avatar, Badge, Button, Drawer, Input } from '../../components/ui';
import { ResumeTemplateRenderer } from '../seeker/profile/ResumeTemplates';

type DrawerTab = 'overview' | 'experience' | 'resume' | 'workspace';

interface CandidateProfileDrawerProps {
  profileData: ResdexCandidateProfileResponse | null;
  loading?: boolean;
  onClose: () => void;
  folders: RecruiterFolder[];
  setFolders: React.Dispatch<React.SetStateAction<RecruiterFolder[]>>;
  employerJobs: Job[];
  selectedJobId?: string;
  onRefreshForJob: (candidateId: string, jobId?: string) => Promise<void>;
}

const LEVEL_STYLES: Record<string, string> = {
  expert: 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300',
  advanced: 'border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300',
  intermediate: 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
  beginner: 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text)]',
};

const MATCH_WEIGHTS: { key: string; label: string; max: number }[] = [
  { key: 'skills', label: 'Skills Match', max: 30 },
  { key: 'experience', label: 'Experience', max: 20 },
  { key: 'designation', label: 'Role / Title', max: 15 },
  { key: 'location', label: 'Location', max: 10 },
  { key: 'education', label: 'Education', max: 10 },
  { key: 'salary', label: 'Salary Fit', max: 10 },
  { key: 'notice', label: 'Notice Period', max: 5 },
];

const ACTION_LABELS: Record<string, string> = {
  profile_view: 'Viewed profile',
  resume_download: 'Downloaded resume',
  shortlist: 'Shortlisted candidate',
  contact: 'Viewed contact',
  job_invite: 'Sent job invite',
};

function formatSalaryLabel(amount: number, period?: string): string {
  if (!amount || amount <= 0) return 'Not specified';
  const suffix =
    period === 'annual' ? '/yr' : period === 'daily' ? '/day' : period === 'hourly' ? '/hr' : '/mo';
  return `₹${amount.toLocaleString('en-IN')}${suffix}`;
}

export function CandidateProfileDrawer({
  profileData,
  loading = false,
  onClose,
  folders,
  setFolders,
  employerJobs,
  selectedJobId,
  onRefreshForJob,
}: CandidateProfileDrawerProps) {
  const navigate = useNavigate();
  const { showToast } = useApp();

  const [tab, setTab] = useState<DrawerTab>('overview');
  const [note, setNote] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [folderIds, setFolderIds] = useState<string[]>([]);
  const [newFolderName, setNewFolderName] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteJobId, setInviteJobId] = useState('');
  const [inviting, setInviting] = useState(false);
  const [copiedField, setCopiedField] = useState<'phone' | 'email' | null>(null);
  const [showInlineResume, setShowInlineResume] = useState(true);
  const [matchJobId, setMatchJobId] = useState(selectedJobId || '');

  const candidate = profileData?.candidate || null;

  useEffect(() => {
    if (profileData) {
      setNote(profileData.note || '');
      setFolderIds(profileData.folderIds || []);
      setMatchJobId(profileData.matchAnalysis?.jobId || selectedJobId || employerJobs[0]?.id || '');
      setInviteJobId(selectedJobId || employerJobs[0]?.id || '');
      setTab('overview');
      setInviteOpen(false);
    }
  }, [profileData?.candidate?.id]);

  const handleCopy = async (value: string, field: 'phone' | 'email') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1800);
      showToast(`${field === 'phone' ? 'Phone' : 'Email'} copied`, 'success');
    } catch {
      showToast('Clipboard copy unavailable', 'info');
    }
  };

  const handleToggleShortlist = async () => {
    if (!candidate) return;
    try {
      let targetFolder = folders[0];
      if (!targetFolder) {
        targetFolder = await recruiterService.createFolder('Shortlisted');
        setFolders((prev) => [targetFolder!, ...prev]);
      }
      const isIn = folderIds.includes(targetFolder.id);
      const updated = await recruiterService.toggleCandidateInFolder(targetFolder.id, candidate.id);
      setFolders((prev) => prev.map((x) => (x.id === targetFolder!.id ? updated : x)));
      setFolderIds((prev) => (isIn ? prev.filter((id) => id !== targetFolder!.id) : [...prev, targetFolder!.id]));
      showToast(isIn ? `Removed from ${targetFolder.name}` : `Saved to ${targetFolder.name}`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Shortlist action failed', 'danger');
    }
  };

  const handleSendInvite = async () => {
    if (!candidate || !inviteJobId) return;
    setInviting(true);
    try {
      const res = await recruiterService.inviteCandidateToJob(candidate.id, inviteJobId);
      showToast(`Invited ${candidate.name} to apply for ${res.jobTitle}`, 'success');
      setInviteOpen(false);
      await onRefreshForJob(candidate.id, matchJobId || inviteJobId);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to send invite', 'danger');
    } finally {
      setInviting(false);
    }
  };

  const isShortlisted = candidate ? folders.some((f) => folderIds.includes(f.id)) : false;
  const statusLabel =
    candidate?.jobSearchStatus === 'open_to_offers'
      ? 'Open to Offers'
      : candidate?.jobSearchStatus === 'not_looking'
        ? 'Not Looking'
        : 'Actively Looking';

  const statusTone =
    candidate?.jobSearchStatus === 'not_looking'
      ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
      : candidate?.jobSearchStatus === 'open_to_offers'
        ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
        : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300';

  const workExps = (candidate?.workExperience || []) as Record<string, unknown>[];
  const eduList = (candidate?.educationList || []) as Record<string, unknown>[];
  const projects = (candidate?.projects || []) as Record<string, unknown>[];
  const certs = (candidate?.certificationsList || []) as Record<string, unknown>[];
  const achievements = (candidate?.achievements || []) as Record<string, unknown>[];
  const skillDetails: ResdexSkillDetail[] =
    candidate?.skillDetails && candidate.skillDetails.length > 0
      ? candidate.skillDetails
      : (candidate?.skills || []).map((name) => ({ name }));

  return (
    <Drawer
      open={Boolean(profileData) || loading}
      onClose={onClose}
      title={candidate ? candidate.name : 'Loading Candidate Profile...'}
      size="lg"
    >
      {loading && !candidate ? (
        <div className="space-y-4">
          <div className="h-24 animate-pulse rounded-2xl bg-[var(--surface-muted)]" />
          <div className="h-10 animate-pulse rounded-xl bg-[var(--surface-muted)]" />
          <div className="h-44 animate-pulse rounded-2xl bg-[var(--surface-muted)]" />
        </div>
      ) : (
        candidate && (
          <div className="space-y-4 text-xs">
            {/* Hero Profile Summary Card */}
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <Avatar
                    initials={candidate.avatarInitials || candidate.name.slice(0, 2).toUpperCase()}
                    color={candidate.avatarColor || '#0052CC'}
                    size="lg"
                    src={candidate.photoUrl}
                    alt={candidate.name}
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-base font-extrabold text-[var(--text)]">{candidate.name}</span>
                      {candidate.emailVerified && (
                        <span title="Verified Email" className="inline-flex items-center text-[var(--primary)]">
                          <BadgeCheck className="h-4 w-4" />
                        </span>
                      )}
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusTone}`}>
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        {statusLabel}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-[var(--primary)]">
                      {candidate.currentDesignation || candidate.headline || 'Job Seeker'}
                      {candidate.currentCompany ? ` · ${candidate.currentCompany}` : ''}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[var(--muted)]">
                      <span className="inline-flex items-center gap-1 text-[var(--text)] font-medium">
                        <MapPin className="h-3 w-3 text-[var(--muted)]" />
                        {candidate.mandal ? `${candidate.mandal}, ` : ''}
                        {candidate.currentDistrict}
                        {candidate.state ? `, ${candidate.state}` : ''}
                      </span>
                      <span>·</span>
                      <span>{candidate.experienceYears === 0 ? 'Fresher' : `${candidate.experienceYears} yrs exp`}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" /> Active {formatRelativePosted(candidate.updatedAt).replace('Posted ', '')}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Completeness / Match Badge */}
                <div className="flex flex-col items-end gap-1 shrink-0">
                  {profileData?.matchAnalysis ? (
                    <Badge tone="primary">{profileData.matchAnalysis.score}% job match</Badge>
                  ) : (
                    <Badge tone="info">{candidate.completenessPercent}% profile</Badge>
                  )}
                  <div className="h-1.5 w-24 overflow-hidden rounded-full bg-[var(--border)]">
                    <div
                      className="h-full rounded-full bg-[var(--primary)] transition-all"
                      style={{
                        width: `${Math.min(100, profileData?.matchAnalysis?.score ?? candidate.completenessPercent)}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Contact + Social Strip */}
              <div className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 sm:grid-cols-2">
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Phone className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
                    {candidate.contactUnlocked && candidate.phone && !candidate.phone.startsWith('Hidden') ? (
                      <a href={`tel:${candidate.phone}`} className="truncate font-semibold text-[var(--text)] hover:text-[var(--primary)]">
                        {candidate.phone}
                      </a>
                    ) : (
                      <span className="truncate text-[var(--muted)] inline-flex items-center gap-1">
                        <Lock className="h-3 w-3" /> {candidate.phone || 'Hidden'}
                      </span>
                    )}
                  </div>
                  {candidate.contactUnlocked && candidate.phone && !candidate.phone.startsWith('Hidden') && (
                    <button
                      type="button"
                      onClick={() => handleCopy(candidate.phone, 'phone')}
                      className="rounded p-1 text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)] cursor-pointer"
                      aria-label="Copy phone"
                    >
                      {copiedField === 'phone' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Mail className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
                    {candidate.contactUnlocked && candidate.email && !candidate.email.startsWith('Hidden') ? (
                      <a href={`mailto:${candidate.email}`} className="truncate font-semibold text-[var(--text)] hover:text-[var(--primary)]">
                        {candidate.email}
                      </a>
                    ) : (
                      <span className="truncate text-[var(--muted)] inline-flex items-center gap-1">
                        <Lock className="h-3 w-3" /> {candidate.email || 'Hidden'}
                      </span>
                    )}
                  </div>
                  {candidate.contactUnlocked && candidate.email && !candidate.email.startsWith('Hidden') && (
                    <button
                      type="button"
                      onClick={() => handleCopy(candidate.email, 'email')}
                      className="rounded p-1 text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)] cursor-pointer"
                      aria-label="Copy email"
                    >
                      {copiedField === 'email' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  )}
                </div>
              </div>

              {(candidate.socialLinks?.linkedinUrl ||
                candidate.socialLinks?.githubUrl ||
                candidate.socialLinks?.portfolioUrl) && (
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {candidate.socialLinks.linkedinUrl && (
                    <a
                      href={candidate.socialLinks.linkedinUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium hover:border-[var(--primary)] hover:text-[var(--primary)]"
                    >
                      <Linkedin className="h-3 w-3" /> LinkedIn <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  )}
                  {candidate.socialLinks.githubUrl && (
                    <a
                      href={candidate.socialLinks.githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium hover:border-[var(--primary)] hover:text-[var(--primary)]"
                    >
                      <FolderGit2 className="h-3 w-3" /> GitHub <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  )}
                  {candidate.socialLinks.portfolioUrl && (
                    <a
                      href={candidate.socialLinks.portfolioUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium hover:border-[var(--primary)] hover:text-[var(--primary)]"
                    >
                      <Globe className="h-3 w-3" /> Portfolio <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  )}
                </div>
              )}

              {/* Primary Action Row */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  size="sm"
                  className="flex-1 min-w-[140px]"
                  onClick={async () => {
                    try {
                      const thr = await notificationsService.createOrGetThread({
                        seekerId: candidate.id,
                        jobId: matchJobId || undefined,
                        jobTitle: 'Direct Recruiter Outreach',
                      });
                      navigate(`/employer/messages?threadId=${thr.id}`);
                    } catch (err) {
                      showToast(err instanceof Error ? err.message : 'Could not start chat', 'danger');
                    }
                  }}
                >
                  <MessageSquare className="h-3.5 w-3.5" /> Message
                </Button>
                <Button size="sm" variant={isShortlisted ? 'soft' : 'outline'} onClick={handleToggleShortlist}>
                  <Bookmark className={`h-3.5 w-3.5 ${isShortlisted ? 'fill-current' : ''}`} />
                  {isShortlisted ? 'Shortlisted' : 'Shortlist'}
                </Button>
                {employerJobs.length > 0 && (
                  <Button size="sm" variant="outline" onClick={() => setInviteOpen((v) => !v)}>
                    <Send className="h-3.5 w-3.5" /> Invite to Job
                  </Button>
                )}
              </div>

              {inviteOpen && employerJobs.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5">
                  <select
                    value={inviteJobId}
                    onChange={(e) => setInviteJobId(e.target.value)}
                    className="flex-1 min-w-[180px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text)]"
                    aria-label="Select job to invite candidate"
                  >
                    {employerJobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.title} ({j.district})
                      </option>
                    ))}
                  </select>
                  <Button size="sm" disabled={inviting || !inviteJobId} onClick={handleSendInvite}>
                    {inviting ? 'Sending...' : 'Send Invite'}
                  </Button>
                </div>
              )}
            </div>

            {/* 4-Tab Navigation */}
            <div className="flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-1 overflow-x-auto">
              {(
                [
                  { id: 'overview', label: 'Overview' },
                  {
                    id: 'experience',
                    label: `Experience & Edu (${workExps.length + eduList.length + projects.length})`,
                  },
                  {
                    id: 'resume',
                    label: `Resume & Docs (${(candidate.resumes?.length || 0) + (candidate.sharedDocuments?.length || 0)})`,
                  },
                  { id: 'workspace', label: 'Recruiter Tools' },
                ] as { id: DrawerTab; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                    tab === item.id
                      ? 'bg-[var(--surface)] text-[var(--primary)] shadow-xs'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* TAB 1: OVERVIEW */}
            {tab === 'overview' && (
              <div className="space-y-4">
                {/* Snapshot Metrics Grid */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  <div className="rounded-xl border border-[var(--border)] p-3">
                    <p className="text-[10px] uppercase tracking-wider text-[var(--muted)]">Experience</p>
                    <p className="mt-0.5 font-bold text-[var(--text)]">
                      {candidate.experienceYears === 0 ? 'Fresher (0 yrs)' : `${candidate.experienceYears} Years`}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--border)] p-3">
                    <p className="text-[10px] uppercase tracking-wider text-[var(--muted)]">Notice Period</p>
                    <p className="mt-0.5 font-bold text-[var(--text)]">{candidate.noticePeriod || 'Immediate'}</p>
                  </div>
                  <div className="rounded-xl border border-[var(--border)] p-3">
                    <p className="text-[10px] uppercase tracking-wider text-[var(--muted)]">Expected Salary</p>
                    <p className="mt-0.5 font-bold text-[var(--text)]">
                      {formatSalaryLabel(candidate.expectedSalary, candidate.salaryPeriod)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--border)] p-3">
                    <p className="text-[10px] uppercase tracking-wider text-[var(--muted)]">Current Salary</p>
                    <p className="mt-0.5 font-bold text-[var(--text)]">
                      {candidate.currentSalary > 0
                        ? formatSalaryLabel(candidate.currentSalary, candidate.salaryPeriod)
                        : 'Not disclosed'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--border)] p-3">
                    <p className="text-[10px] uppercase tracking-wider text-[var(--muted)]">Work Mode & Shift</p>
                    <p className="mt-0.5 font-bold text-[var(--text)] capitalize">
                      {candidate.workMode || 'Onsite'}
                      {candidate.preferredShift ? ` · ${candidate.preferredShift}` : ''}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--border)] p-3">
                    <p className="text-[10px] uppercase tracking-wider text-[var(--muted)]">Education</p>
                    <p className="mt-0.5 font-bold text-[var(--text)] truncate" title={candidate.highestQualification}>
                      {candidate.highestQualification || 'Degree'}
                    </p>
                  </div>
                </div>

                {/* Readiness & Category Pills */}
                {(candidate.seekerCategory ||
                  candidate.trade ||
                  candidate.hasDrivingLicence ||
                  candidate.vehicleAvailable ||
                  candidate.returningAfterBreak ||
                  candidate.willingToRelocate) && (
                  <div className="flex flex-wrap gap-1.5">
                    {candidate.seekerCategory && (
                      <Badge tone="info" >
                        <UserCheck className="h-3 w-3 mr-1 inline" />
                        {candidate.seekerCategory.replace('_', ' ')}
                      </Badge>
                    )}
                    {candidate.trade && <Badge tone="primary">Trade: {candidate.trade}</Badge>}
                    {candidate.hasDrivingLicence && (
                      <Badge tone="success">
                        <Car className="h-3 w-3 mr-1 inline" /> Driving Licence
                      </Badge>
                    )}
                    {candidate.vehicleAvailable && <Badge tone="success">Own Vehicle</Badge>}
                    {candidate.willingToRelocate && <Badge tone="info">Willing to Relocate</Badge>}
                    {candidate.returningAfterBreak && <Badge tone="warning">Returning After Break</Badge>}
                  </div>
                )}

                {/* About / Summary */}
                {candidate.summary && (
                  <div className="rounded-xl border border-[var(--border)] p-3.5 space-y-1">
                    <p className="font-bold text-[var(--text)]">Profile Summary</p>
                    <p className="leading-relaxed text-[var(--muted)] whitespace-pre-line">{candidate.summary}</p>
                  </div>
                )}

                {/* Skills Matrix */}
                <div className="rounded-xl border border-[var(--border)] p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="font-bold text-[var(--text)]">Skills ({skillDetails.length})</p>
                    <span className="text-[10px] text-[var(--muted)]">Proficiency & experience</span>
                  </div>
                  {skillDetails.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {skillDetails.map((sk) => {
                        const cls = LEVEL_STYLES[sk.level || 'beginner'] || LEVEL_STYLES.beginner;
                        return (
                          <span
                            key={sk.name}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium ${cls}`}
                          >
                            <span>{sk.name}</span>
                            {sk.level && (
                              <span className="text-[10px] opacity-80 capitalize">· {sk.level}</span>
                            )}
                            {typeof sk.years === 'number' && sk.years > 0 && (
                              <span className="text-[10px] opacity-80">({sk.years}y)</span>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-[var(--muted)]">No skills listed yet.</p>
                  )}
                </div>

                {/* Preferences & Languages */}
                <div className="rounded-xl border border-[var(--border)] p-3.5 space-y-2.5">
                  <p className="font-bold text-[var(--text)]">Preferences & Languages</p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <p className="text-[10px] uppercase text-[var(--muted)]">Preferred Locations</p>
                      <p className="mt-0.5 font-medium text-[var(--text)]">
                        {candidate.preferredLocations?.length
                          ? candidate.preferredLocations.join(', ')
                          : candidate.currentDistrict}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase text-[var(--muted)]">Languages</p>
                      <p className="mt-0.5 font-medium text-[var(--text)] inline-flex items-center gap-1">
                        <Languages className="h-3.5 w-3.5 text-[var(--muted)]" />
                        {candidate.languages?.length ? candidate.languages.join(', ') : 'Not specified'}
                      </p>
                    </div>
                    {candidate.preferredRoles && candidate.preferredRoles.length > 0 && (
                      <div>
                        <p className="text-[10px] uppercase text-[var(--muted)]">Target Roles</p>
                        <p className="mt-0.5 font-medium text-[var(--text)]">{candidate.preferredRoles.join(', ')}</p>
                      </div>
                    )}
                    {(candidate.industry || candidate.functionalArea) && (
                      <div>
                        <p className="text-[10px] uppercase text-[var(--muted)]">Industry / Function</p>
                        <p className="mt-0.5 font-medium text-[var(--text)]">
                          {[candidate.industry, candidate.functionalArea].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: EXPERIENCE & CREDENTIALS */}
            {tab === 'experience' && (
              <div className="space-y-4">
                {/* Work Experience */}
                <div className="space-y-2">
                  <p className="font-bold text-[var(--text)] flex items-center gap-1.5">
                    <Briefcase className="h-4 w-4 text-[var(--primary)]" /> Work Experience ({workExps.length})
                  </p>
                  {workExps.length > 0 ? (
                    <div className="space-y-2.5">
                      {workExps.map((exp, idx) => {
                        const skillsUsed = Array.isArray(exp.skillsUsed) ? (exp.skillsUsed as string[]) : [];
                        return (
                          <div key={String(exp.id || idx)} className="rounded-xl border border-[var(--border)] p-3 space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="font-bold text-[var(--text)]">
                                  {String(exp.designation || exp.role || 'Role')}
                                </p>
                                <p className="text-[11px] font-medium text-[var(--primary)] flex items-center gap-1">
                                  <Building2 className="h-3 w-3" />
                                  {String(exp.companyName || exp.company || 'Company')}
                                </p>
                              </div>
                              <span className="text-[11px] text-[var(--muted)] whitespace-nowrap">
                                {String(exp.startMonthYear || '')} –{' '}
                                {exp.currentlyWorking ? 'Present' : String(exp.endMonthYear || 'Past')}
                              </span>
                            </div>
                            {Boolean(exp.responsibilities) && (
                              <p className="text-[var(--muted)] leading-relaxed whitespace-pre-line">
                                {String(exp.responsibilities)}
                              </p>
                            )}
                            {Boolean(exp.achievements) && (
                              <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                                Impact: {String(exp.achievements)}
                              </p>
                            )}
                            {skillsUsed.length > 0 && (
                              <div className="flex flex-wrap gap-1 pt-0.5">
                                {skillsUsed.map((sk) => (
                                  <span
                                    key={sk}
                                    className="rounded bg-[var(--surface-muted)] px-2 py-0.5 text-[10px] font-medium text-[var(--text)]"
                                  >
                                    {sk}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="rounded-xl border border-dashed border-[var(--border)] p-3 text-[var(--muted)]">
                      No work experience entries added ({candidate.experienceYears === 0 ? 'Fresher profile' : `${candidate.experienceYears} yrs total`}).
                    </p>
                  )}
                </div>

                {/* Education */}
                <div className="space-y-2">
                  <p className="font-bold text-[var(--text)] flex items-center gap-1.5">
                    <GraduationCap className="h-4 w-4 text-[var(--primary)]" /> Education ({eduList.length})
                  </p>
                  {eduList.length > 0 ? (
                    <div className="space-y-2">
                      {eduList.map((edu, idx) => (
                        <div key={String(edu.id || idx)} className="rounded-xl border border-[var(--border)] p-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-bold text-[var(--text)]">
                                {String(edu.degree || edu.qualification || 'Qualification')}
                                {edu.specialization ? ` · ${String(edu.specialization)}` : ''}
                              </p>
                              <p className="text-[11px] text-[var(--muted)]">
                                {String(edu.institution || 'Institution')}
                                {edu.location ? `, ${String(edu.location)}` : ''}
                              </p>
                            </div>
                            <span className="text-[11px] font-medium text-[var(--muted)]">
                              {String(edu.passingYear || edu.year || '')}
                            </span>
                          </div>
                          {(Boolean(edu.score) || Boolean(edu.status)) && (
                            <p className="mt-1 text-[11px] text-[var(--muted)]">
                              {edu.score ? `Score: ${String(edu.score)}` : ''}
                              {edu.score && edu.status ? ' · ' : ''}
                              {edu.status ? String(edu.status) : ''}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-xl border border-dashed border-[var(--border)] p-3 text-[var(--muted)]">
                      Highest Qualification: {candidate.highestQualification || 'Not specified'}
                    </p>
                  )}
                </div>

                {/* Projects */}
                {projects.length > 0 && (
                  <div className="space-y-2">
                    <p className="font-bold text-[var(--text)] flex items-center gap-1.5">
                      <FolderGit2 className="h-4 w-4 text-[var(--primary)]" /> Projects ({projects.length})
                    </p>
                    <div className="space-y-2">
                      {projects.map((pr, idx) => {
                        const techs = Array.isArray(pr.technologies) ? (pr.technologies as string[]) : [];
                        return (
                          <div key={String(pr.id || idx)} className="rounded-xl border border-[var(--border)] p-3 space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <p className="font-bold text-[var(--text)]">{String(pr.title || 'Project')}</p>
                              <div className="flex items-center gap-2 text-[11px]">
                                {Boolean(pr.githubUrl) && (
                                  <a
                                    href={String(pr.githubUrl)}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-[var(--primary)] hover:underline inline-flex items-center gap-0.5"
                                  >
                                    Code <ExternalLink className="h-2.5 w-2.5" />
                                  </a>
                                )}
                                {Boolean(pr.liveUrl) && (
                                  <a
                                    href={String(pr.liveUrl)}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-[var(--primary)] hover:underline inline-flex items-center gap-0.5"
                                  >
                                    Live <ExternalLink className="h-2.5 w-2.5" />
                                  </a>
                                )}
                              </div>
                            </div>
                            {Boolean(pr.description) && (
                              <p className="text-[var(--muted)] leading-relaxed">{String(pr.description)}</p>
                            )}
                            {techs.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {techs.map((t) => (
                                  <span
                                    key={t}
                                    className="rounded bg-[var(--surface-muted)] px-2 py-0.5 text-[10px] font-medium"
                                  >
                                    {t}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Certifications & Achievements */}
                {(certs.length > 0 || achievements.length > 0) && (
                  <div className="space-y-2">
                    <p className="font-bold text-[var(--text)] flex items-center gap-1.5">
                      <Award className="h-4 w-4 text-[var(--primary)]" /> Certifications & Achievements
                    </p>
                    <div className="space-y-2">
                      {certs.map((c, idx) => (
                        <div key={String(c.id || idx)} className="rounded-xl border border-[var(--border)] p-3 flex items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-[var(--text)]">{String(c.name || 'Certification')}</p>
                            <p className="text-[11px] text-[var(--muted)]">
                              {String(c.issuingOrg || '')}
                              {c.credentialId ? ` · ID: ${String(c.credentialId)}` : ''}
                            </p>
                          </div>
                          <span className="text-[11px] text-[var(--muted)]">{String(c.issueDate || '')}</span>
                        </div>
                      ))}
                      {achievements.map((a, idx) => (
                        <div key={String(a.id || idx)} className="rounded-xl border border-[var(--border)] p-3">
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-bold text-[var(--text)]">{String(a.title || 'Achievement')}</p>
                            <span className="text-[11px] text-[var(--muted)]">{String(a.date || '')}</span>
                          </div>
                          {Boolean(a.description) && (
                            <p className="mt-1 text-[var(--muted)]">{String(a.description)}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: RESUME & DOCS */}
            {tab === 'resume' && (
              <div className="space-y-4">
                {candidate.resumes && candidate.resumes.length > 0 ? (
                  <div className="space-y-2">
                    <p className="font-bold text-[var(--text)]">Uploaded & Built Resumes</p>
                    {candidate.resumes.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] p-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileText className="h-4 w-4 shrink-0 text-[var(--primary)]" />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[var(--text)]">{r.name}</p>
                            <p className="text-[11px] text-[var(--muted)]">
                              {r.isDefault ? 'Default Resume' : 'Resume'}
                              {r.sizeKb ? ` · ${r.sizeKb} KB` : ''}
                              {r.uploadedAt ? ` · ${new Date(r.uploadedAt).toLocaleDateString('en-IN')}` : ''}
                            </p>
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            try {
                              await resumesService.downloadResume(r.id, r.name || 'resume.pdf');
                            } catch (err) {
                              showToast(err instanceof Error ? err.message : 'Resume download failed', 'danger');
                            }
                          }}
                        >
                          <Download className="h-3.5 w-3.5" /> Download
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-[var(--border)] p-4 text-center text-[var(--muted)]">
                    No resume file uploaded or candidate privacy restricts resume access.
                  </div>
                )}

                {/* Inline Resume Preview */}
                {candidate.defaultResumeData && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="font-bold text-[var(--text)] flex items-center gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-[var(--primary)]" /> Inline Resume Preview
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowInlineResume((v) => !v)}
                        className="text-[11px] font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                      >
                        {showInlineResume ? 'Hide Preview' : 'Show Preview'}
                      </button>
                    </div>
                    {showInlineResume && (
                      <div className="max-h-[460px] overflow-auto rounded-2xl border border-[var(--border)] bg-white p-2 shadow-inner">
                        <ResumeTemplateRenderer
                          templateId={candidate.defaultResumeTemplateId || 'classic-ats'}
                          data={candidate.defaultResumeData}
                        />
                      </div>
                    )}
                  </div>
                )}

                {/* Shared Vault Documents */}
                <div className="space-y-2 border-t border-[var(--border)] pt-3">
                  <p className="font-bold text-[var(--text)] flex items-center gap-1.5">
                    <FileCheck2 className="h-4 w-4 text-[var(--primary)]" /> Shared Certificates & Documents (
                    {candidate.sharedDocuments?.length || 0})
                  </p>
                  {candidate.sharedDocuments && candidate.sharedDocuments.length > 0 ? (
                    <div className="space-y-2">
                      {candidate.sharedDocuments.map((doc) => (
                        <div
                          key={doc.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] p-2.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[var(--text)]">{doc.name}</p>
                            <p className="text-[10px] text-[var(--muted)] capitalize">
                              {doc.category} · {doc.sizeKb} KB
                              {doc.expiryDate ? ` · Exp: ${doc.expiryDate}` : ''}
                            </p>
                          </div>
                          <Badge tone={doc.verificationStatus === 'verified' ? 'success' : 'info'}>
                            {doc.verificationStatus}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[var(--muted)]">No shared vault documents available for this candidate.</p>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: RECRUITER WORKSPACE */}
            {tab === 'workspace' && (
              <div className="space-y-4">
                {/* 7-Factor Job Match Analyzer */}
                {employerJobs.length > 0 && (
                  <div className="rounded-xl border border-[var(--border)] p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-bold text-[var(--text)] flex items-center gap-1.5">
                        <Sparkles className="h-4 w-4 text-[var(--primary)]" /> Job Fit Breakdown
                      </p>
                      <select
                        value={matchJobId}
                        onChange={async (e) => {
                          const nextId = e.target.value;
                          setMatchJobId(nextId);
                          await onRefreshForJob(candidate.id, nextId || undefined);
                        }}
                        className="max-w-[230px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs text-[var(--text)]"
                        aria-label="Select job for match score"
                      >
                        <option value="">Select job to score...</option>
                        {employerJobs.map((j) => (
                          <option key={j.id} value={j.id}>
                            {j.title}
                          </option>
                        ))}
                      </select>
                    </div>

                    {profileData?.matchAnalysis ? (
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] text-[var(--muted)]">
                            Overall match for <strong>{profileData.matchAnalysis.jobTitle}</strong>
                          </span>
                          <Badge tone="primary">{profileData.matchAnalysis.score}%</Badge>
                        </div>
                        <div className="space-y-1.5">
                          {MATCH_WEIGHTS.map((factor) => {
                            const val = Number(profileData.matchAnalysis?.breakdown?.[factor.key] || 0);
                            const pct = Math.min(100, Math.round((val / factor.max) * 100));
                            return (
                              <div key={factor.key} className="space-y-0.5">
                                <div className="flex justify-between text-[11px]">
                                  <span className="text-[var(--muted)]">{factor.label}</span>
                                  <span className="font-semibold tabular-nums">
                                    {val}/{factor.max}
                                  </span>
                                </div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                                  <div
                                    className="h-full rounded-full bg-[var(--primary)]"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        {profileData.matchAnalysis.reasons.length > 0 && (
                          <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                            {profileData.matchAnalysis.reasons.join(' · ')}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-[var(--muted)]">Pick an active job above to inspect the 7-factor match score.</p>
                    )}
                  </div>
                )}

                {/* Existing Company Pipeline Applications */}
                <div className="rounded-xl border border-[var(--border)] p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="font-bold text-[var(--text)] flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 text-[var(--primary)]" /> Pipeline History (
                      {profileData?.companyApplications?.length || 0})
                    </p>
                    <Link to="/employer/candidates" className="text-[11px] font-semibold text-[var(--primary)] hover:underline">
                      Open Pipeline
                    </Link>
                  </div>
                  {profileData?.companyApplications && profileData.companyApplications.length > 0 ? (
                    <div className="space-y-1.5">
                      {profileData.companyApplications.map((app) => (
                        <div
                          key={app.id}
                          className="flex items-center justify-between rounded-lg bg-[var(--surface-muted)] px-2.5 py-2"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[var(--text)]">{app.jobTitle}</p>
                            <p className="text-[10px] text-[var(--muted)]">
                              Applied {app.appliedAt ? new Date(app.appliedAt).toLocaleDateString('en-IN') : ''}
                            </p>
                          </div>
                          <Badge tone="info">{app.stage}</Badge>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[var(--muted)]">Has not applied to your company&apos;s jobs yet.</p>
                  )}
                </div>

                {/* Shortlist Folders */}
                <div className="space-y-2 border-t border-[var(--border)] pt-3">
                  <p className="font-bold text-[var(--text)]">Shortlist Folders</p>
                  <div className="flex flex-wrap gap-1.5">
                    {folders.map((f) => {
                      const inFolder = folderIds.includes(f.id);
                      return (
                        <Button
                          key={f.id}
                          size="sm"
                          variant={inFolder ? 'primary' : 'outline'}
                          onClick={async () => {
                            const updated = await recruiterService.toggleCandidateInFolder(f.id, candidate.id);
                            setFolders((prev) => prev.map((x) => (x.id === f.id ? updated : x)));
                            setFolderIds((prev) =>
                              inFolder ? prev.filter((id) => id !== f.id) : [...prev, f.id]
                            );
                          }}
                        >
                          {f.name}
                        </Button>
                      );
                    })}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      value={newFolderName}
                      onChange={(e) => setNewFolderName(e.target.value)}
                      placeholder="New shortlist folder..."
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        if (!newFolderName.trim()) return;
                        const created = await recruiterService.createFolder(newFolderName.trim());
                        setFolders((prev) => [created, ...prev]);
                        setNewFolderName('');
                      }}
                    >
                      Create
                    </Button>
                  </div>
                </div>

                {/* Private Recruiter Note */}
                <div className="space-y-2 border-t border-[var(--border)] pt-3">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-[var(--text)]">Recruiter Note</label>
                    {profileData?.noteMeta?.updatedAt && (
                      <span className="text-[10px] text-[var(--muted)]">
                        Saved by {profileData.noteMeta.updatedByName} ·{' '}
                        {new Date(profileData.noteMeta.updatedAt).toLocaleDateString('en-IN')}
                      </span>
                    )}
                  </div>
                  <textarea
                    rows={3}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Add private screening observations, interview feedback, or salary notes..."
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs text-[var(--text)]"
                  />
                  <Button
                    size="sm"
                    disabled={savingNote}
                    onClick={async () => {
                      setSavingNote(true);
                      try {
                        await recruiterService.saveNote(candidate.id, note);
                        showToast('Recruiter note saved!', 'success');
                      } finally {
                        setSavingNote(false);
                      }
                    }}
                  >
                    {savingNote ? 'Saving...' : 'Save Note'}
                  </Button>
                </div>

                {/* Team Activity Log */}
                {profileData?.teamActivity && profileData.teamActivity.length > 0 && (
                  <div className="space-y-2 border-t border-[var(--border)] pt-3">
                    <p className="font-bold text-[var(--text)] flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4 text-[var(--primary)]" /> Recent Team Activity
                    </p>
                    <div className="space-y-1.5">
                      {profileData.teamActivity.map((act, idx) => (
                        <div
                          key={`${act.action}-${act.viewedAt}-${idx}`}
                          className="flex items-center justify-between text-[11px] text-[var(--muted)]"
                        >
                          <span>
                            <strong className="text-[var(--text)]">{act.actorName}</strong>{' '}
                            {ACTION_LABELS[act.action] || act.action}
                          </span>
                          <span>{formatRelativePosted(act.viewedAt).replace('Posted ', '')}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )
      )}
    </Drawer>
  );
}
