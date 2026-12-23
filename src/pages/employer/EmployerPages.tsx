import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  Download,
  FileSpreadsheet,
  Plus,
  Printer,
  ShieldCheck,
  Sparkles,
  Upload,
  Users,
} from 'lucide-react';
import type {
  Application,
  ApplicationStatus,
  Company,
  Job,
  JobStatus,
  JobType,
  QualificationLevel,
  SectorId,
  TransactionRecord,
  WorkMode,
} from '../../types';
import { ALL_DISTRICTS, SECTORS } from '../../data/masters';
import {
  applicationsService,
  companiesService,
  contentService,
  jobsService,
  paymentsService,
} from '../../services/api';
import { callAiEndpoint } from '../../services/aiClient';
import { formatSalaryInr } from '../../utils/domainLogic';
import { useApp } from '../../store/AppContext';
import {
  AlertBox,
  Badge,
  Button,
  Card,
  Drawer,
  EmptyState,
  Input,
  Modal,
  Select,
  Skeleton,
} from '../../components/ui';
import { StatCard } from '../../components/cards/DomainCards';

const APP_CHART_DATA = [
  { day: 'Mon', views: 120, applies: 18 },
  { day: 'Tue', views: 165, applies: 24 },
  { day: 'Wed', views: 148, applies: 21 },
  { day: 'Thu', views: 210, applies: 34 },
  { day: 'Fri', views: 195, applies: 29 },
  { day: 'Sat', views: 140, applies: 22 },
  { day: 'Sun', views: 98, applies: 14 },
];

export function EmployerDashboardPage() {
  const { user } = useApp();
  const [company, setCompany] = useState<Company | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [apps, setApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = 'Employer Dashboard — JobzNext';
    if (!user?.companyId) {
      setLoading(false);
      return;
    }
    Promise.all([
      companiesService.getCompanyById(user.companyId),
      jobsService.getEmployerJobs(user.companyId),
      applicationsService.getCompanyApplications(user.companyId),
    ]).then(([c, j, a]) => {
      setCompany(c.company);
      setJobs(j);
      setApps(a);
      setLoading(false);
    });
  }, [user?.companyId]);

  if (loading) return <Skeleton className="h-64" />;

  const activeJobs = jobs.filter((j) => j.status === 'active');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[var(--text)]">{company?.name || 'Employer Dashboard'}</h1>
          <div className="mt-1 flex items-center gap-2 text-xs">
            {company?.verified ? (
              <Badge tone="success"><ShieldCheck className="h-3.5 w-3.5" /> Verified Employer</Badge>
            ) : (
              <Badge tone="warning">Verification: {company?.verificationStatus || 'pending'}</Badge>
            )}
            <span className="text-[var(--muted)]">Plan: {company?.plan} · {company?.credits || 0} Resume Credits</span>
          </div>
        </div>
        <Link to="/employer/post-job">
          <Button>
            <Plus className="h-4 w-4" /> Post a Job
          </Button>
        </Link>
      </div>

      {!company?.verified && (
        <AlertBox tone="warning" title="Complete GST/CIN Verification">
          Unverified employers have masked contact details on public listings.{' '}
          <Link to="/employer/company" className="underline font-semibold">Upload GST/PAN in Company & Team →</Link>
        </AlertBox>
      )}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label="Active Jobs" value={activeJobs.length} subtext={`${jobs.length} total posted`} />
        <StatCard label="New Applicants" value={apps.filter((a) => a.status === 'applied').length} subtext={`${apps.length} total applications`} />
        <StatCard label="Interviews Scheduled" value={apps.filter((a) => a.status === 'interview').length} subtext="Next: 22 Dec" />
        <StatCard label="Resume Credits" value={company?.credits || 0} subtext="Buy more in Plans" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-8">
          <h2 className="mb-4 text-sm font-bold">Views & Applications (Last 7 Days)</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={APP_CHART_DATA}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="views" fill="#94a3b8" radius={[4, 4, 0, 0]} name="Job Views" />
                <Bar dataKey="applies" fill="#275df5" radius={[4, 4, 0, 0]} name="Applications" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-4 space-y-3">
          <h2 className="text-sm font-bold">Tasks & Action Items</h2>
          <div className="space-y-2 text-xs">
            <Link to="/employer/candidates" className="block rounded-xl border border-[var(--border)] p-3 hover:border-[var(--primary)]">
              <p className="font-bold">Review {apps.filter((a) => a.status === 'applied').length} New Candidates</p>
              <p className="text-[var(--muted)]">Move qualified talent to Shortlisted</p>
            </Link>
            <Link to="/employer/interviews" className="block rounded-xl border border-[var(--border)] p-3 hover:border-[var(--primary)]">
              <p className="font-bold">Host a Regional Walk-In Drive</p>
              <p className="text-[var(--muted)]">Attract ITI, Diploma & Graduate walk-ins</p>
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}

export function EmployerPostJobPage() {
  const { user, showToast } = useApp();
  const [step, setStep] = useState(1);
  const [title, setTitle] = useState('');
  const [titleTe, setTitleTe] = useState('');
  const [sector, setSector] = useState<SectorId>('it-software');
  const [district, setDistrict] = useState('Hyderabad');
  const [jobType, setJobType] = useState<JobType>('full-time');
  const [workMode, setWorkMode] = useState<WorkMode>('onsite');
  const [qualification, setQualification] = useState<QualificationLevel>('Degree');
  const [salaryMin, setSalaryMin] = useState(25000);
  const [salaryMax, setSalaryMax] = useState(45000);
  const [description, setDescription] = useState('');
  const [skillsText, setSkillsText] = useState('Communication, Teamwork, Excel');
  const [isWalkIn, setIsWalkIn] = useState(false);
  const [isOverseas, setIsOverseas] = useState(false);
  const [tier, setTier] = useState<'free' | 'standard' | 'featured'>('free');
  const [safetyOk, setSafetyOk] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);

  const handleAiGenerateJd = async () => {
    if (!title.trim()) {
      showToast('Enter a Job Title first', 'warning');
      return;
    }
    setAiLoading(true);
    try {
      const res = await callAiEndpoint<{ description: string; skills: string[] }>('job-description', {
        title,
        sector,
        district,
        experience: '0-3 years',
        salary: `₹${salaryMin} - ₹${salaryMax}/mo`,
        language: 'en',
      });
      setDescription(res.description);
      if (res.skills?.length) setSkillsText(res.skills.join(', '));
      showToast(res.source === 'gemini' ? 'JD drafted by Gemini AI' : 'JD drafted from offline template', 'success');
    } finally {
      setAiLoading(false);
    }
  };

  const handlePublish = async (asDraft = false) => {
    if (!user?.companyId) return;
    if (!asDraft && !safetyOk) {
      showToast('Confirm the Zero-Fee Employer Safety Checklist first.', 'warning');
      return;
    }
    const distObj = ALL_DISTRICTS.find((d) => d.nameEn === district);
    const created = await jobsService.createJob({
      companyId: user.companyId,
      companyName: 'Your Company',
      companyVerified: true,
      title: title || 'Associate Executive',
      titleTe: titleTe || title || 'అసోసియేట్ ఎగ్జిక్యూటివ్',
      sector,
      roleCategory: title,
      district,
      state: distObj?.state || 'TS',
      workMode,
      jobType,
      qualification,
      experienceMin: 0,
      experienceMax: 3,
      salaryMin: Number(salaryMin),
      salaryMax: Number(salaryMax),
      salaryPeriod: jobType === 'daily-wage' ? 'daily' : 'monthly',
      vacancies: 5,
      skills: skillsText.split(',').map((s) => s.trim()).filter(Boolean),
      description: description || 'Regional role across AP/TS.',
      descriptionTe: description || 'ఏపీ & తెలంగాణలో ఉద్యోగ అవకాశం.',
      fresherFriendly: true,
      womenFriendly: true,
      isWalkIn,
      isOverseas,
      isGovernment: sector === 'government',
      tier,
      status: asDraft ? 'draft' : 'active',
      screeningQuestions: [{ id: 'sq-1', question: `Can you work in ${district}?`, type: 'yes_no', mustHaveAnswer: 'Yes' }],
      expiresAt: new Date(Date.now() + 30 * 86400000).toISOString(),
    });
    showToast(
      created.status === 'pending_review'
        ? 'Job flagged for moderation review due to risk keywords.'
        : asDraft
          ? 'Saved to Drafts'
          : 'Job published live!',
      'success'
    );
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">Post a Job (Step {step} of 3)</h1>
        <div className="flex gap-1.5 text-xs">
          {[1, 2, 3].map((n) => (
            <span
              key={n}
              className={`rounded-full px-3 py-1 font-bold ${step === n ? 'bg-[var(--primary)] text-white' : 'bg-[var(--surface-muted)] text-[var(--muted)]'}`}
            >
              {n === 1 ? '1. Basics' : n === 2 ? '2. Details & AI' : '3. Preview & Plan'}
            </span>
          ))}
        </div>
      </div>

      <Card className="p-6 space-y-5">
        {step === 1 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Job Title (English)" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Industrial Electrician / React Developer" required />
            <Input label="Job Title (Telugu — optional)" value={titleTe} onChange={(e) => setTitleTe(e.target.value)} placeholder="ఉదా. ఎలక్ట్రీషియన్" />
            <Select label="Sector" value={sector} onChange={(e) => setSector(e.target.value as SectorId)}>
              {SECTORS.map((s) => (
                <option key={s.id} value={s.id}>{s.nameEn}</option>
              ))}
            </Select>
            <Select label="District" value={district} onChange={(e) => setDistrict(e.target.value)}>
              {ALL_DISTRICTS.map((d) => (
                <option key={d.id} value={d.nameEn}>{d.nameEn} ({d.state})</option>
              ))}
            </Select>
            <Select label="Job Type" value={jobType} onChange={(e) => setJobType(e.target.value as JobType)}>
              <option value="full-time">Full-time</option>
              <option value="part-time">Part-time</option>
              <option value="contract">Contract</option>
              <option value="internship">Internship</option>
              <option value="daily-wage">Daily-wage</option>
              <option value="apprenticeship">Apprenticeship</option>
            </Select>
            <Select label="Work Mode" value={workMode} onChange={(e) => setWorkMode(e.target.value as WorkMode)}>
              <option value="onsite">On-site</option>
              <option value="hybrid">Hybrid</option>
              <option value="remote">Remote / WFH</option>
            </Select>
            <Select label="Minimum Qualification" value={qualification} onChange={(e) => setQualification(e.target.value as QualificationLevel)}>
              <option value="10th">10th</option>
              <option value="Intermediate">Intermediate</option>
              <option value="ITI">ITI</option>
              <option value="Diploma">Diploma</option>
              <option value="Degree">Degree</option>
              <option value="PG">PG</option>
            </Select>
            <div className="grid grid-cols-2 gap-2">
              <Input label="Min Salary (₹)" type="number" value={salaryMin} onChange={(e) => setSalaryMin(Number(e.target.value))} />
              <Input label="Max Salary (₹)" type="number" value={salaryMax} onChange={(e) => setSalaryMax(Number(e.target.value))} />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold">Job Description</label>
              <Button variant="soft" size="sm" onClick={handleAiGenerateJd} disabled={aiLoading}>
                <Sparkles className="h-3.5 w-3.5" />
                {aiLoading ? 'Drafting...' : 'AI Description Helper'}
              </Button>
            </div>
            <textarea
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe day-to-day responsibilities, shift timings, and benefits..."
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-sm"
            />
            <Input label="Key Skills (comma separated)" value={skillsText} onChange={(e) => setSkillsText(e.target.value)} />
            <div className="flex flex-wrap gap-4 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={isWalkIn} onChange={(e) => setIsWalkIn(e.target.checked)} />
                <span>Include Walk-in Interview Details</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={isOverseas} onChange={(e) => setIsOverseas(e.target.checked)} />
                <span>Overseas Job (Requires MEA Licence check)</span>
              </label>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4">
              <p className="text-xs text-[var(--muted)]">Live Preview</p>
              <h2 className="mt-1 text-lg font-bold">{title || 'Job Title'}</h2>
              <p className="text-xs text-[var(--muted)]">
                {district} · {formatSalaryInr(salaryMin, salaryMax, jobType === 'daily-wage' ? 'daily' : 'monthly')} · {qualification}
              </p>
              <p className="mt-2 text-xs leading-relaxed">{description || 'Job description preview...'}</p>
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs">
              {[
                { id: 'free', label: 'Free Listing', price: '₹0' },
                { id: 'standard', label: 'Standard Boost', price: '₹999' },
                { id: 'featured', label: 'Featured Top Pin', price: '₹2,499' },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setTier(p.id as typeof tier)}
                  className={`rounded-xl border p-3 text-left cursor-pointer ${
                    tier === p.id ? 'border-[var(--primary)] bg-[var(--primary-soft)] font-bold' : 'border-[var(--border)]'
                  }`}
                >
                  <p>{p.label}</p>
                  <p className="mt-1 text-sm">{p.price}</p>
                </button>
              ))}
            </div>

            <label className="flex items-start gap-2 rounded-xl border border-emerald-300 bg-[var(--success-soft)] p-3 text-xs cursor-pointer">
              <input type="checkbox" checked={safetyOk} onChange={(e) => setSafetyOk(e.target.checked)} />
              <span>
                Employer Safety Declaration: We confirm we will NEVER charge candidates any registration, training, or placement fee.
              </span>
            </label>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-[var(--border)] pt-4">
          <div className="flex gap-2">
            {step > 1 && <Button variant="outline" size="sm" onClick={() => setStep((s) => s - 1)}>Back</Button>}
            <Button variant="ghost" size="sm" onClick={() => handlePublish(true)}>Save Draft</Button>
          </div>
          {step < 3 ? (
            <Button size="sm" onClick={() => setStep((s) => s + 1)}>Continue</Button>
          ) : (
            <Button size="sm" onClick={() => handlePublish(false)}>Publish Job</Button>
          )}
        </div>
      </Card>
    </div>
  );
}

export function EmployerJobsPage() {
  const { user, showToast } = useApp();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [tab, setTab] = useState<JobStatus | 'all'>('all');

  const load = async () => {
    if (!user?.companyId) return;
    setJobs(await jobsService.getEmployerJobs(user.companyId));
  };

  useEffect(() => {
    document.title = 'My Jobs — JobzNext Employer';
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.companyId]);

  const filtered = tab === 'all' ? jobs : jobs.filter((j) => j.status === tab);

  const handleBulkCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    showToast(`Validated CSV "${file.name}" — ready for import.`, 'success');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold">My Jobs ({jobs.length})</h1>
        <div className="flex gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] px-3.5 py-1.5 text-xs font-semibold">
            <FileSpreadsheet className="h-3.5 w-3.5" /> Bulk CSV Upload
            <input type="file" accept=".csv" onChange={handleBulkCsv} className="hidden" />
          </label>
          <Link to="/employer/post-job">
            <Button size="sm">Post New Job</Button>
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(['all', 'active', 'pending_review', 'paused', 'expired', 'draft', 'closed'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setTab(st)}
            className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize cursor-pointer ${
              tab === st ? 'bg-[var(--primary)] border-[var(--primary)] text-white' : 'border-[var(--border)]'
            }`}
          >
            {st.replace('_', ' ')}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="No jobs in this tab" description="Post a new job or switch status tabs." />
      ) : (
        <div className="space-y-3">
          {filtered.map((j) => (
            <Card key={j.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold">{j.title}</span>
                  <Badge tone={j.status === 'active' ? 'success' : 'neutral'}>{j.status}</Badge>
                </div>
                <p className="mt-0.5 text-xs text-[var(--muted)] tabular-nums">
                  {j.district} · {j.views} views · {j.appliesCount} applies
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    await jobsService.updateJobStatus(j.id, j.status === 'paused' ? 'active' : 'paused');
                    load();
                  }}
                >
                  {j.status === 'paused' ? 'Resume' : 'Pause'}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    await jobsService.updateJobStatus(j.id, 'closed');
                    load();
                  }}
                >
                  Close
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

const KANBAN_COLS: { status: ApplicationStatus; label: string }[] = [
  { status: 'applied', label: 'New' },
  { status: 'shortlisted', label: 'Shortlisted' },
  { status: 'interview', label: 'Interview' },
  { status: 'selected', label: 'Hired' },
  { status: 'rejected', label: 'Rejected' },
];

export function EmployerCandidatesPage() {
  const { user, showToast } = useApp();
  const [apps, setApps] = useState<Application[]>([]);
  const [selectedApp, setSelectedApp] = useState<Application | null>(null);
  const [noteInput, setNoteInput] = useState('');

  const load = async () => {
    if (!user?.companyId) return;
    setApps(await applicationsService.getCompanyApplications(user.companyId));
  };

  useEffect(() => {
    document.title = 'Candidates Kanban — JobzNext Employer';
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.companyId]);

  const moveStatus = async (appId: string, status: ApplicationStatus) => {
    await applicationsService.updateApplicationStatus(appId, status, noteInput || undefined);
    showToast(`Moved candidate to ${status}`, 'success');
    load();
  };

  const exportCsv = () => {
    const rows = ['Name,Job,District,Match,Status', ...apps.map((a) => `${a.seekerName},${a.jobTitle},${a.seekerDistrict},${a.matchScore}%,${a.status}`)];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'candidates-pipeline.csv';
    a.click();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold">Candidate Pipeline ({apps.length})</h1>
        <Button variant="outline" size="sm" onClick={exportCsv}>
          <Download className="h-3.5 w-3.5" /> Export CSV
        </Button>
      </div>

      {/* Kanban Board */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
        {KANBAN_COLS.map((col) => {
          const colApps = apps.filter((a) => a.status === col.status || (col.status === 'applied' && a.status === 'viewed'));
          return (
            <div
              key={col.status}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const draggedId = e.dataTransfer.getData('text/plain');
                if (draggedId) moveStatus(draggedId, col.status);
              }}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 min-h-[320px]"
            >
              <div className="mb-3 flex items-center justify-between text-xs font-bold">
                <span>{col.label}</span>
                <Badge>{colApps.length}</Badge>
              </div>
              <div className="space-y-2.5">
                {colApps.map((a) => (
                  <div
                    key={a.id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', a.id)}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-xs shadow-xs cursor-grab"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedApp(a);
                        setNoteInput(a.employerNotes || '');
                      }}
                      className="text-left font-bold text-[var(--text)] hover:text-[var(--primary)] cursor-pointer"
                    >
                      {a.seekerName}
                    </button>
                    <p className="mt-0.5 text-[11px] text-[var(--muted)] truncate">{a.jobTitle}</p>
                    <p className="mt-1 text-[11px] font-semibold text-[var(--primary)] tabular-nums">
                      {a.matchScore}% match · {a.seekerDistrict}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <Drawer open={Boolean(selectedApp)} onClose={() => setSelectedApp(null)} title={selectedApp?.seekerName || 'Candidate'}>
        {selectedApp && (
          <div className="space-y-4 text-xs">
            <div>
              <p className="font-bold text-sm">{selectedApp.jobTitle}</p>
              <p className="text-[var(--muted)]">{selectedApp.seekerDistrict} · Match: {selectedApp.matchScore}%</p>
              <p className="mt-1">Resume: <strong>{selectedApp.resumeName}</strong></p>
              <p className="mt-1">Skills: {(selectedApp.seekerSkills || []).join(', ')}</p>
            </div>
            <div>
              <p className="font-bold mb-1">Screening Answers</p>
              {Object.entries(selectedApp.screeningAnswers).map(([k, v]) => (
                <p key={k} className="text-[var(--muted)]">{k}: {v}</p>
              ))}
            </div>
            <div>
              <label className="font-bold block mb-1">Recruiter Notes</label>
              <textarea
                rows={3}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] p-2.5"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {KANBAN_COLS.map((c) => (
                <Button key={c.status} variant="outline" size="sm" onClick={() => moveStatus(selectedApp.id, c.status)}>
                  Move to {c.label}
                </Button>
              ))}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}

export function EmployerFindCandidatesPage() {
  const { showToast } = useApp();
  const [districtFilter, setDistrictFilter] = useState('');
  const [unlockedIds, setUnlockedIds] = useState<string[]>([]);
  const mockPool = [
    { id: 'cand-1', name: 'Suresh N.', role: 'Industrial Electrician (ITI)', district: 'Guntur', exp: '2 yrs', skills: ['3-Phase Wiring', 'Panel Repair'], phone: '+91 90000 71111' },
    { id: 'cand-2', name: 'Keerthi R.', role: 'React & TypeScript Developer', district: 'Hyderabad', exp: '1 yr', skills: ['React', 'TypeScript', 'SQL'], phone: '+91 90000 72222' },
    { id: 'cand-3', name: 'Murali K.', role: 'Staff Nurse (B.Sc)', district: 'Visakhapatnam', exp: '3 yrs', skills: ['ICU Care', 'Patient Monitoring'], phone: '+91 90000 73333' },
  ].filter((c) => !districtFilter || c.district === districtFilter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold">Find Candidates (Resume Database)</h1>
          <p className="text-xs text-[var(--muted)]">Respecting seeker privacy settings. Unlocking contact consumes 1 credit.</p>
        </div>
        <Select value={districtFilter} onChange={(e) => setDistrictFilter(e.target.value)} className="!w-48">
          <option value="">All Districts</option>
          <option value="Hyderabad">Hyderabad</option>
          <option value="Guntur">Guntur</option>
          <option value="Visakhapatnam">Visakhapatnam</option>
        </Select>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {mockPool.map((c) => {
          const unlocked = unlockedIds.includes(c.id);
          return (
            <Card key={c.id} className="p-5 flex flex-col justify-between">
              <div>
                <p className="text-sm font-bold">{unlocked ? c.name : 'Verified Candidate (Anonymised)'}</p>
                <p className="text-xs font-semibold text-[var(--primary)]">{c.role}</p>
                <p className="mt-1 text-xs text-[var(--muted)]">{c.district} · {c.exp}</p>
                <p className="mt-2 text-xs">Skills: {(c.skills || []).join(' · ')}</p>
                {unlocked && <p className="mt-2 text-xs font-bold text-[var(--success)]">Phone: {c.phone}</p>}
              </div>
              <Button
                variant={unlocked ? 'soft' : 'primary'}
                size="sm"
                className="mt-4"
                onClick={() => {
                  if (!unlocked) {
                    setUnlockedIds((p) => [...p, c.id]);
                    showToast('1 credit used — contact unlocked!', 'success');
                  }
                }}
              >
                {unlocked ? 'Contact Unlocked' : 'View Contact (1 Credit)'}
              </Button>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export function EmployerInterviewsPage() {
  const { user, showToast } = useApp();
  const [title, setTitle] = useState('');
  const [district, setDistrict] = useState('Hyderabad');
  const [date, setDate] = useState('2026-12-28');
  const [venue, setVenue] = useState('');

  const handleCreateWalkIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.companyId) return;
    await contentService.createWalkIn({
      title,
      titleTe: title,
      companyId: user.companyId,
      companyName: 'Your Company',
      verified: true,
      type: 'walk-in',
      district,
      state: 'TS',
      venue,
      date,
      time: '10:00 AM – 04:00 PM',
      roles: ['Associate', 'Technician'],
      qualification: 'Degree',
      salaryRange: '₹18,000 – ₹30,000/mo',
    });
    setTitle('');
    setVenue('');
    showToast('Walk-in drive published to Public Walk-ins calendar!', 'success');
  };

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-xl font-extrabold">Interviews & Walk-In Drives</h1>
      <Card className="p-6 space-y-4">
        <h2 className="text-sm font-bold flex items-center gap-2">
          <Calendar className="h-4 w-4 text-[var(--primary)]" /> Create Walk-In / Campus Drive Event
        </h2>
        <form onSubmit={handleCreateWalkIn} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input label="Event Title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Mega Walk-in for ITI & Graduates" required />
          <Select label="District" value={district} onChange={(e) => setDistrict(e.target.value)}>
            {ALL_DISTRICTS.map((d) => (
              <option key={d.id} value={d.nameEn}>{d.nameEn}</option>
            ))}
          </Select>
          <Input label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          <Input label="Venue Address" value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="Ameerpet / Sri City Gate 2" required />
          <div className="sm:col-span-2">
            <Button type="submit">Publish Walk-In Event</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

export function EmployerBillingPage() {
  const { user, showToast } = useApp();
  const [txns, setTxns] = useState<TransactionRecord[]>([]);
  const [gstin, setGstin] = useState('36AABCU1000R1Z5');
  const [coupon, setCoupon] = useState('TELUGU20');
  const [checkoutPlan, setCheckoutPlan] = useState<{ name: string; price: number; credits: number } | null>(null);
  const [invoiceTxn, setInvoiceTxn] = useState<TransactionRecord | null>(null);

  const load = async () => {
    if (!user?.companyId) return;
    setTxns(await paymentsService.getCompanyTransactions(user.companyId));
  };

  useEffect(() => {
    document.title = 'Plans & Billing — JobzNext Employer';
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.companyId]);

  const confirmMockRazorpay = async () => {
    if (!user?.companyId || !checkoutPlan) return;
    await paymentsService.checkoutPlan({
      companyId: user.companyId,
      companyName: 'Deccan TechLabs Pvt Ltd',
      planName: checkoutPlan.name,
      baseAmount: checkoutPlan.price,
      gstin,
      couponCode: coupon,
      isIntraState: gstin.startsWith('36') || gstin.startsWith('37'),
      creditsToAdd: checkoutPlan.credits,
    });
    setCheckoutPlan(null);
    showToast('Payment successful (Test Mode)! GST Invoice generated.', 'success');
    load();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-extrabold">Plans, Credits & GST Billing</h1>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          { name: 'Starter Free', price: 0, credits: 10, desc: '3 active jobs · Basic screening' },
          { name: 'Growth Hiring Plan', price: 4999, credits: 100, desc: '15 active jobs · 100 resume unlocks · Walk-in boost' },
          { name: 'Enterprise Bulk', price: 14999, credits: 500, desc: 'Unlimited jobs · 500 credits · Agency multi-client' },
        ].map((p) => (
          <Card key={p.name} className="p-5 flex flex-col justify-between">
            <div>
              <h2 className="text-base font-bold">{p.name}</h2>
              <p className="mt-1 text-2xl font-extrabold tabular-nums">₹{p.price.toLocaleString('en-IN')}</p>
              <p className="mt-2 text-xs text-[var(--muted)]">{p.desc}</p>
            </div>
            {p.price > 0 && (
              <Button size="sm" className="mt-4" onClick={() => setCheckoutPlan({ name: p.name, price: p.price, credits: p.credits })}>
                <CreditCard className="h-3.5 w-3.5" /> Buy Now (Test Checkout)
              </Button>
            )}
          </Card>
        ))}
      </div>

      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-bold">Billing Details & Invoices</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 max-w-xl">
          <Input label="Company GSTIN (for CGST/SGST vs IGST)" value={gstin} onChange={(e) => setGstin(e.target.value)} />
          <Input label="Promo Coupon (Try TELUGU20)" value={coupon} onChange={(e) => setCoupon(e.target.value)} />
        </div>
        <div className="space-y-2 pt-2">
          {txns.map((tx) => (
            <div key={tx.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] p-3 text-xs">
              <div>
                <p className="font-bold">{tx.planName}</p>
                <p className="text-[var(--muted)] tabular-nums">
                  Base ₹{tx.amountInr} + GST ₹{tx.cgst + tx.sgst + tx.igst} = <strong>₹{tx.totalInr}</strong> · {tx.createdAt.slice(0, 10)}
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => setInvoiceTxn(tx)}>
                <Printer className="h-3.5 w-3.5" /> GST Invoice
              </Button>
            </div>
          ))}
        </div>
      </Card>

      <Modal open={Boolean(checkoutPlan)} onClose={() => setCheckoutPlan(null)} title="Razorpay Test Checkout (Mock)">
        {checkoutPlan && (
          <div className="space-y-4 text-xs">
            <p className="text-sm font-bold">{checkoutPlan.name} — ₹{checkoutPlan.price.toLocaleString('en-IN')} + 18% GST</p>
            <p className="text-[var(--muted)]">Coupon applied: {coupon || 'None'} · GSTIN: {gstin}</p>
            <AlertBox tone="info">Simulated payment gateway for AI Studio demo. No real money is charged.</AlertBox>
            <Button className="w-full" onClick={confirmMockRazorpay}>Complete Test Payment</Button>
          </div>
        )}
      </Modal>

      <Modal open={Boolean(invoiceTxn)} onClose={() => setInvoiceTxn(null)} title="Tax Invoice (GST)">
        {invoiceTxn && (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-[var(--border)] bg-white p-5 text-slate-900 space-y-2">
              <p className="text-base font-extrabold">JobzNext Tax Invoice #{invoiceTxn.id}</p>
              <p>Billed To: {invoiceTxn.companyName} (GSTIN: {invoiceTxn.gstin || 'N/A'})</p>
              <p>Plan: {invoiceTxn.planName}</p>
              <p>Taxable Value: ₹{invoiceTxn.amountInr}</p>
              <p>CGST (9%): ₹{invoiceTxn.cgst} · SGST (9%): ₹{invoiceTxn.sgst} · IGST (18%): ₹{invoiceTxn.igst}</p>
              <p className="text-sm font-bold pt-2 border-t">Total Paid: ₹{invoiceTxn.totalInr}</p>
            </div>
            <Button onClick={() => window.print()} className="w-full">
              <Printer className="h-4 w-4" /> Print / Download PDF
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}

export function EmployerCompanyTeamPage() {
  const { user, showToast } = useApp();
  const [company, setCompany] = useState<Company | null>(null);
  const [gst, setGst] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'recruiter' | 'viewer'>('recruiter');
  const [team, setTeam] = useState([
    { email: 'hr@deccantechlabs.jobznext.com', role: 'owner' },
  ]);

  useEffect(() => {
    if (!user?.companyId) return;
    companiesService.getCompanyById(user.companyId).then((res) => {
      setCompany(res.company);
      setGst(res.company?.gstNumber || '');
    });
  }, [user?.companyId]);

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-xl font-extrabold">Company Profile, Verification & Team</h1>
      {company && (
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Building2 className="h-6 w-6 text-[var(--primary)]" />
              <div>
                <h2 className="text-base font-bold">{company.name}</h2>
                <p className="text-xs text-[var(--muted)]">{company.address}</p>
              </div>
            </div>
            <Badge tone={company.verified ? 'success' : 'warning'}>{company.verificationStatus}</Badge>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="GSTIN / CIN / PAN" value={gst} onChange={(e) => setGst(e.target.value)} />
            <div>
              <label className="mb-1.5 block text-xs font-semibold">Upload Verification Document (Mock)</label>
              <label className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border)] py-2.5 text-xs font-semibold">
                <Upload className="h-3.5 w-3.5" /> Choose GST/PAN PDF
                <input type="file" className="hidden" onChange={() => showToast('Verification document queued for Admin review!', 'success')} />
              </label>
            </div>
          </div>
          <Button
            size="sm"
            onClick={async () => {
              await companiesService.updateCompany(company.id, { gstNumber: gst });
              showToast('Company details saved!', 'success');
            }}
          >
            Save Company Info
          </Button>
        </Card>
      )}

      <Card className="p-6 space-y-4">
        <h2 className="text-sm font-bold flex items-center gap-2">
          <Users className="h-4 w-4 text-[var(--primary)]" /> Team Members
        </h2>
        <div className="space-y-2">
          {team.map((m) => (
            <div key={m.email} className="flex items-center justify-between rounded-xl border border-[var(--border)] p-3 text-xs">
              <span>{m.email}</span>
              <Badge tone="primary" className="capitalize">{m.role}</Badge>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Input value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="colleague@company.com" className="!w-64" />
          <Select value={inviteRole} onChange={(e) => setInviteRole(e.target.value as 'recruiter' | 'viewer')} className="!w-36">
            <option value="recruiter">Recruiter</option>
            <option value="viewer">Viewer</option>
          </Select>
          <Button
            size="sm"
            onClick={() => {
              if (!inviteEmail.includes('@')) return;
              setTeam([...team, { email: inviteEmail, role: inviteRole }]);
              setInviteEmail('');
              showToast('Team invite sent!', 'success');
            }}
          >
            Invite
          </Button>
        </div>
      </Card>
    </div>
  );
}
