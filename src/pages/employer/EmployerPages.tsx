import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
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
  Bookmark,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Download,
  Edit2,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  MapPin,
  MessageSquare,
  Plus,
  Printer,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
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
import { useGeolocation } from '../../hooks/useGeolocation';
import {
  applicationsService,
  candidateService,
  companiesService,
  contentService,
  interviewsService,
  jobsService,
  notificationsService,
  paymentsService,
  recruiterService,
  recruitersTeamService,
  resumesService,
  subscriptionsService,
  type EmployerSubscriptionItem,
  type InterviewRecord,
  type RecruiterFolder,
  type RecruiterTeamMember,
  type ResdexCandidateFull,
  type ResdexCandidateSummary,
  type SavedSearchItem,
  type SubscriptionPlanItem,
} from '../../services/api';
import { callAiEndpoint } from '../../services/aiClient';
import { formatRelativePosted, formatSalaryInr } from '../../utils/domainLogic';
import { resizeImageFileToDataUrl } from '../../utils/imageResize';
import { useApp } from '../../store/AppContext';
import {
  AlertBox,
  Avatar,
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

export { EmployerReportsPage } from './EmployerReportsPage';
export { EmployerMessagesPage } from './EmployerMessagesPage';

export function EmployerDashboardPage() {
  const { user } = useApp();
  const [company, setCompany] = useState<Company | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [apps, setApps] = useState<Application[]>([]);
  const [chartData, setChartData] = useState<{ day: string; views: number; applies: number }[]>([]);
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
      recruiterService.getAnalytics(7).catch(() => null),
    ]).then(([c, j, a, analytics]) => {
      setCompany(c.company);
      setJobs(j);
      setApps(a);
      setChartData(analytics?.dailySeries || []);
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
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-bold">Views & Applications (Last 7 Days)</h2>
            <Link to="/employer/reports" className="text-xs font-semibold text-[var(--primary)] hover:underline">
              Full Reports →
            </Link>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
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
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('edit');
  const cloneId = searchParams.get('clone');

  const [step, setStep] = useState(1);
  const [company, setCompany] = useState<Company | null>(null);
  const [title, setTitle] = useState('');
  const [titleTe, setTitleTe] = useState('');
  const [sector, setSector] = useState<SectorId>('it-software');
  const [district, setDistrict] = useState('Hyderabad');
  const [jobType, setJobType] = useState<JobType>('full-time');
  const [workMode, setWorkMode] = useState<WorkMode>('onsite');
  const [qualification, setQualification] = useState<QualificationLevel>('Degree');
  const [experienceMin, setExperienceMin] = useState(0);
  const [experienceMax, setExperienceMax] = useState(3);
  const [vacancies, setVacancies] = useState(5);
  const [salaryMin, setSalaryMin] = useState(25000);
  const [salaryMax, setSalaryMax] = useState(45000);
  const [description, setDescription] = useState('');
  const [descriptionTe, setDescriptionTe] = useState('');
  const [skillsText, setSkillsText] = useState('Communication, Teamwork, Excel');
  const [fresherFriendly, setFresherFriendly] = useState(true);
  const [womenFriendly, setWomenFriendly] = useState(true);
  const [isWalkIn, setIsWalkIn] = useState(false);
  const [isOverseas, setIsOverseas] = useState(false);
  const [screeningQuestions, setScreeningQuestions] = useState<{ id: string; question: string; type: 'yes_no' | 'text'; mustHaveAnswer?: string }[]>([
    { id: 'sq-1', question: 'Can you work in this district?', type: 'yes_no', mustHaveAnswer: 'Yes' },
  ]);
  const [newQuestion, setNewQuestion] = useState('');
  const [tier, setTier] = useState<'free' | 'standard' | 'featured'>('free');
  const [safetyOk, setSafetyOk] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [workLat, setWorkLat] = useState('');
  const [workLng, setWorkLng] = useState('');
  const { requestLocation: detectWorkGps, status: workGeoStatus } = useGeolocation();
  const [submitting, setSubmitting] = useState(false);
  const [submissionKey, setSubmissionKey] = useState(
    () => `job-sub-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  );

  useEffect(() => {
    if (user?.companyId) {
      companiesService.getCompanyById(user.companyId).then((res) => setCompany(res.company)).catch(() => {});
    }
    const sourceId = editId || cloneId;
    if (sourceId) {
      jobsService.getJobById(sourceId).then((j) => {
        if (!j) return;
        setTitle(cloneId ? `${j.title} (Copy)` : j.title);
        setTitleTe(j.titleTe || '');
        setSector(j.sector);
        setDistrict(j.district);
        setJobType(j.jobType);
        setWorkMode(j.workMode);
        setQualification(j.qualification);
        setExperienceMin(j.experienceMin ?? 0);
        setExperienceMax(j.experienceMax ?? 3);
        setVacancies(j.vacancies ?? 1);
        setSalaryMin(j.salaryMin ?? 15000);
        setSalaryMax(j.salaryMax ?? 30000);
        setDescription(j.description || '');
        setDescriptionTe(j.descriptionTe || '');
        setSkillsText((j.skills || []).join(', '));
        setFresherFriendly(Boolean(j.fresherFriendly));
        setWomenFriendly(Boolean(j.womenFriendly));
        setIsWalkIn(Boolean(j.isWalkIn));
        setIsOverseas(Boolean(j.isOverseas));
        setTier(j.tier || 'free');
        if (j.screeningQuestions?.length) setScreeningQuestions(j.screeningQuestions);
        if (editId) setSafetyOk(true);
      }).catch(() => {});
    }
  }, [user?.companyId, editId, cloneId]);

  const resetForm = () => {
    setStep(1);
    setTitle('');
    setTitleTe('');
    setDescription('');
    setIsWalkIn(false);
    setIsOverseas(false);
    setSafetyOk(false);
    setWorkLat('');
    setWorkLng('');
    setSubmissionKey(`job-sub-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
  };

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
    if (!user?.companyId || submitting) return;
    if (!asDraft && !safetyOk) {
      showToast('Confirm the Zero-Fee Employer Safety Checklist first.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      const distObj = ALL_DISTRICTS.find((d) => d.nameEn === district);
      const payload = {
        companyId: user.companyId,
        companyName: company?.name || 'Employer',
        companyVerified: Boolean(company?.verified),
        title: title || 'Associate Executive',
        titleTe: titleTe || title || 'అసోసియేట్ ఎగ్జిక్యూటివ్',
        sector,
        roleCategory: title,
        district,
        state: distObj?.state || 'TS',
        workMode,
        jobType,
        qualification,
        experienceMin: Number(experienceMin),
        experienceMax: Number(experienceMax),
        salaryMin: Number(salaryMin),
        salaryMax: Number(salaryMax),
        salaryPeriod: jobType === 'daily-wage' ? 'daily' : 'monthly',
        vacancies: Math.max(1, Number(vacancies)),
        skills: skillsText.split(',').map((s) => s.trim()).filter(Boolean),
        description: description || 'Regional role across AP/TS.',
        descriptionTe: descriptionTe || description || 'ఏపీ & తెలంగాణలో ఉద్యోగ అవకాశం.',
        fresherFriendly,
        womenFriendly,
        isWalkIn,
        isOverseas,
        isGovernment: sector === 'government',
        tier,
        status: asDraft ? 'draft' : 'active',
        screeningQuestions,
        expiresAt: new Date(Date.now() + 30 * 86400000).toISOString(),
        idempotencyKey: submissionKey,
        ...(workLat && workLng ? { lat: Number(workLat), lng: Number(workLng) } : {}),
      } as Parameters<typeof jobsService.createJob>[0];

      if (editId) {
        await jobsService.updateJob(editId, payload);
        showToast('Job updated successfully!', 'success');
      } else {
        const created = await jobsService.createJob(payload);
        showToast(
          created.status === 'pending_review'
            ? 'Job flagged for moderation review due to risk keywords.'
            : asDraft
              ? 'Saved to Drafts'
              : 'Job published live!',
          'success'
        );
      }
      resetForm();
      navigate('/employer/jobs');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save job', 'danger');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">{editId ? 'Edit Job' : 'Post a Job'} (Step {step} of 3)</h1>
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
            <div className="grid grid-cols-3 gap-2 sm:col-span-2">
              <Input label="Min Exp (Yrs)" type="number" min={0} value={experienceMin} onChange={(e) => setExperienceMin(Number(e.target.value))} />
              <Input label="Max Exp (Yrs)" type="number" min={0} value={experienceMax} onChange={(e) => setExperienceMax(Number(e.target.value))} />
              <Input label="Vacancies" type="number" min={1} value={vacancies} onChange={(e) => setVacancies(Number(e.target.value))} />
            </div>
            <div className="sm:col-span-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/50 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[var(--primary)]" />
                  Exact Worksite Coordinates (Optional — inherits Company Office or District center if blank)
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={workGeoStatus === 'requesting'}
                  onClick={async () => {
                    const loc = await detectWorkGps();
                    if (loc) {
                      setWorkLat(String(loc.lat.toFixed(5)));
                      setWorkLng(String(loc.lng.toFixed(5)));
                      showToast('Worksite GPS coordinates captured!', 'success');
                    } else {
                      showToast('Could not detect GPS. You can paste lat/lng or leave blank.', 'info');
                    }
                  }}
                >
                  {workGeoStatus === 'requesting' ? 'Detecting...' : 'Detect Worksite GPS'}
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Input label="Latitude (optional)" value={workLat} onChange={(e) => setWorkLat(e.target.value)} placeholder="e.g. 17.4435" />
                <Input label="Longitude (optional)" value={workLng} onChange={(e) => setWorkLng(e.target.value)} placeholder="e.g. 78.3772" />
              </div>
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
            <Input
              label="Job Description (Telugu — optional)"
              value={descriptionTe}
              onChange={(e) => setDescriptionTe(e.target.value)}
              placeholder="తెలుగులో ఉద్యోగ వివరాలు (ఐచ్ఛికం)"
            />
            <Input label="Key Skills (comma separated)" value={skillsText} onChange={(e) => setSkillsText(e.target.value)} />
            <div className="flex flex-wrap gap-4 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={fresherFriendly} onChange={(e) => setFresherFriendly(e.target.checked)} />
                <span>Fresher Friendly</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={womenFriendly} onChange={(e) => setWomenFriendly(e.target.checked)} />
                <span>Women Friendly</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={isWalkIn} onChange={(e) => setIsWalkIn(e.target.checked)} />
                <span>Include Walk-in Interview Details</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={isOverseas} onChange={(e) => setIsOverseas(e.target.checked)} />
                <span>Overseas Job (Requires MEA Licence check)</span>
              </label>
            </div>
            <div className="space-y-2 rounded-xl border border-[var(--border)] p-3">
              <p className="text-xs font-bold">Screening Questions ({screeningQuestions.length})</p>
              {screeningQuestions.map((sq) => (
                <div key={sq.id} className="flex items-center justify-between gap-2 text-xs rounded-lg bg-[var(--surface-muted)] px-3 py-1.5">
                  <span>{sq.question}</span>
                  <button
                    type="button"
                    onClick={() => setScreeningQuestions((prev) => prev.filter((q) => q.id !== sq.id))}
                    className="text-[var(--danger)] hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              ))}
              <div className="flex gap-2">
                <Input
                  value={newQuestion}
                  onChange={(e) => setNewQuestion(e.target.value)}
                  placeholder="Add screening question (e.g. Do you have a valid driving licence?)"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (!newQuestion.trim()) return;
                    setScreeningQuestions((prev) => [
                      ...prev,
                      { id: `sq-${Date.now()}`, question: newQuestion.trim(), type: 'yes_no', mustHaveAnswer: 'Yes' },
                    ]);
                    setNewQuestion('');
                  }}
                >
                  Add
                </Button>
              </div>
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
            {step > 1 && <Button variant="outline" size="sm" disabled={submitting} onClick={() => setStep((s) => s - 1)}>Back</Button>}
            <Button variant="ghost" size="sm" disabled={submitting} onClick={() => handlePublish(true)}>
              {submitting ? 'Saving...' : 'Save Draft'}
            </Button>
          </div>
          {step < 3 ? (
            <Button size="sm" onClick={() => setStep((s) => s + 1)}>Continue</Button>
          ) : (
            <Button size="sm" disabled={submitting} onClick={() => handlePublish(false)}>
              {submitting ? 'Publishing...' : 'Publish Job'}
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}

export function EmployerJobsPage() {
  const { user, showToast } = useApp();
  const navigate = useNavigate();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [tab, setTab] = useState<JobStatus | 'all'>('all');
  const [importing, setImporting] = useState(false);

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

  const handleBulkCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user?.companyId) return;
    setImporting(true);
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (lines.length < 2) {
        showToast('CSV must have a header row and at least one job row.', 'warning');
        return;
      }
      const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
      let createdCount = 0;
      for (const line of lines.slice(1)) {
        const cols = line.split(',').map((c) => c.trim());
        const row: Record<string, string> = {};
        headers.forEach((h, idx) => {
          row[h] = cols[idx] || '';
        });
        if (!row.title) continue;
        const districtName = row.district || 'Hyderabad';
        const distObj = ALL_DISTRICTS.find((d) => d.nameEn.toLowerCase() === districtName.toLowerCase());
        await jobsService.createJob({
          companyId: user.companyId,
          companyName: 'Employer',
          companyVerified: true,
          title: row.title,
          titleTe: row.titlete || row.title,
          sector: (row.sector as SectorId) || 'it-software',
          roleCategory: row.title,
          district: distObj?.nameEn || districtName,
          state: distObj?.state || 'TS',
          workMode: (row.workmode as WorkMode) || 'onsite',
          jobType: (row.jobtype as JobType) || 'full-time',
          qualification: (row.qualification as QualificationLevel) || 'Degree',
          experienceMin: Number(row.experiencemin || 0),
          experienceMax: Number(row.experiencemax || 3),
          salaryMin: Number(row.salarymin || 18000),
          salaryMax: Number(row.salarymax || 35000),
          salaryPeriod: 'monthly',
          vacancies: Number(row.vacancies || 1),
          skills: (row.skills || 'Communication').split(';').map((s) => s.trim()).filter(Boolean),
          description: row.description || `${row.title} opening in ${districtName}.`,
          descriptionTe: row.description || `${row.title} ఉద్యోగ అవకాశం.`,
          fresherFriendly: true,
          womenFriendly: true,
          isWalkIn: false,
          isOverseas: false,
          isGovernment: false,
          tier: 'free',
          status: 'active',
          screeningQuestions: [],
          expiresAt: new Date(Date.now() + 30 * 86400000).toISOString(),
        } as Parameters<typeof jobsService.createJob>[0]);
        createdCount++;
      }
      showToast(`Imported ${createdCount} job(s) from CSV!`, 'success');
      void load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'CSV import failed', 'danger');
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold">My Jobs ({jobs.length})</h1>
        <div className="flex gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] px-3.5 py-1.5 text-xs font-semibold">
            <FileSpreadsheet className="h-3.5 w-3.5" /> {importing ? 'Importing...' : 'Bulk CSV Upload'}
            <input type="file" accept=".csv" onChange={handleBulkCsv} disabled={importing} className="hidden" />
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
                  {j.district} · {j.views ?? 0} views · {j.appliesCount ?? 0} applies
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to={`/employer/candidates?jobId=${j.id}`}>
                  <Button variant="soft" size="sm">Applicants</Button>
                </Link>
                <Button variant="outline" size="sm" onClick={() => navigate(`/employer/post-job?edit=${j.id}`)}>
                  <Edit2 className="h-3.5 w-3.5" /> Edit
                </Button>
                <Button variant="outline" size="sm" onClick={() => navigate(`/employer/post-job?clone=${j.id}`)}>
                  <Copy className="h-3.5 w-3.5" /> Clone
                </Button>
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
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    await jobsService.deleteJob(j.id);
                    showToast('Job deleted', 'info');
                    load();
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5 text-[var(--danger)]" />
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
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [apps, setApps] = useState<Application[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobFilter, setJobFilter] = useState(searchParams.get('jobId') || '');
  const [query, setQuery] = useState('');
  const [minMatch, setMinMatch] = useState(0);
  const [sortBy, setSortBy] = useState<'newest' | 'match'>('newest');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedApp, setSelectedApp] = useState<Application | null>(null);
  const [noteInput, setNoteInput] = useState('');

  const load = async () => {
    if (!user?.companyId) return;
    const [appList, jobList] = await Promise.all([
      applicationsService.getCompanyApplications(user.companyId),
      jobsService.getEmployerJobs(user.companyId),
    ]);
    setApps(appList);
    setJobs(jobList);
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

  const bulkMove = async (status: ApplicationStatus) => {
    for (const id of selectedIds) {
      await applicationsService.updateApplicationStatus(id, status);
    }
    showToast(`Moved ${selectedIds.length} candidate(s) to ${status}`, 'success');
    setSelectedIds([]);
    load();
  };

  const filteredApps = apps
    .filter((a) => {
      if (jobFilter && a.jobId !== jobFilter) return false;
      if (minMatch > 0 && (a.matchScore || 0) < minMatch) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        const hay = `${a.seekerName} ${a.jobTitle} ${a.seekerDistrict} ${(a.seekerSkills || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) =>
      sortBy === 'match'
        ? (b.matchScore || 0) - (a.matchScore || 0)
        : new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime()
    );

  const exportCsv = () => {
    const rows = ['Name,Job,District,Match,Status', ...filteredApps.map((a) => `"${a.seekerName}","${a.jobTitle}","${a.seekerDistrict}",${a.matchScore}%,${a.status}`)];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'candidates-pipeline.csv';
    a.click();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold">Candidate Pipeline ({filteredApps.length})</h1>
        <Button variant="outline" size="sm" onClick={exportCsv}>
          <Download className="h-3.5 w-3.5" /> Export CSV
        </Button>
      </div>

      <Card className="p-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
        <Select label="Filter by Job" value={jobFilter} onChange={(e) => setJobFilter(e.target.value)}>
          <option value="">All Jobs</option>
          {jobs.map((j) => (
            <option key={j.id} value={j.id}>{j.title}</option>
          ))}
        </Select>
        <Input label="Search Candidate / Skills" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, skill, district..." />
        <Select label="Min Match Score" value={String(minMatch)} onChange={(e) => setMinMatch(Number(e.target.value))}>
          <option value="0">Any Match</option>
          <option value="50">50%+</option>
          <option value="70">70%+</option>
          <option value="85">85%+</option>
        </Select>
        <Select label="Sort By" value={sortBy} onChange={(e) => setSortBy(e.target.value as 'newest' | 'match')}>
          <option value="newest">Newest First</option>
          <option value="match">Highest Match Score</option>
        </Select>
      </Card>

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--primary)] bg-[var(--primary-soft)] px-4 py-2.5 text-xs">
          <span className="font-bold">{selectedIds.length} candidate(s) selected</span>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => bulkMove('shortlisted')}>Shortlist Selected</Button>
            <Button size="sm" variant="outline" onClick={() => bulkMove('rejected')}>Reject Selected</Button>
            <Button size="sm" variant="ghost" onClick={() => setSelectedIds([])}>Clear</Button>
          </div>
        </div>
      )}

      {/* Kanban Board */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
        {KANBAN_COLS.map((col) => {
          const colApps = filteredApps.filter((a) => a.status === col.status || (col.status === 'applied' && a.status === 'viewed'));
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
                    <div className="flex items-start justify-between gap-1.5">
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
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(a.id)}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked ? [...prev, a.id] : prev.filter((id) => id !== a.id)
                          )
                        }
                        aria-label={`Select ${a.seekerName}`}
                      />
                    </div>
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
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] p-2">
                <span className="truncate">Resume: <strong>{selectedApp.resumeName}</strong></span>
                {selectedApp.resumeId && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      try {
                        await resumesService.downloadResume(selectedApp.resumeId!, selectedApp.resumeName || 'resume.pdf');
                      } catch (err) {
                        showToast(err instanceof Error ? err.message : 'Resume download failed', 'danger');
                      }
                    }}
                  >
                    <Download className="h-3.5 w-3.5" /> Download
                  </Button>
                )}
              </div>
              <p className="mt-2">Skills: {(selectedApp.seekerSkills || []).join(', ') || 'Not listed'}</p>
            </div>
            <div>
              <p className="font-bold mb-1">Screening Answers</p>
              {Object.entries(selectedApp.screeningAnswers || {}).map(([k, v]) => (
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
              <Button
                size="sm"
                variant="soft"
                onClick={async () => {
                  try {
                    const thr = await notificationsService.createOrGetThread({
                      seekerId: selectedApp.seekerId,
                      jobId: selectedApp.jobId,
                      jobTitle: selectedApp.jobTitle,
                    });
                    navigate(`/employer/messages?threadId=${thr.id}`);
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Could not open chat', 'danger');
                  }
                }}
              >
                <MessageSquare className="h-3.5 w-3.5" /> Message
              </Button>
              <Button size="sm" onClick={() => navigate(`/employer/interviews?appId=${selectedApp.id}`)}>
                <Calendar className="h-3.5 w-3.5" /> Schedule Interview
              </Button>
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
  const { user, showToast } = useApp();
  const navigate = useNavigate();
  const [subTab, setSubTab] = useState<'search' | 'recommendations' | 'recent' | 'folders'>('search');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [keywords, setKeywords] = useState('');
  const [districtFilter, setDistrictFilter] = useState('');
  const [expMin, setExpMin] = useState('');
  const [expMax, setExpMax] = useState('');
  const [noticePeriod, setNoticePeriod] = useState('');
  const [qualification, setQualification] = useState('');
  const [workMode, setWorkMode] = useState('');
  const [expectedSalaryMax, setExpectedSalaryMax] = useState('');
  const [updatedWithinDays, setUpdatedWithinDays] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [loading, setLoading] = useState(true);
  const [companyVerified, setCompanyVerified] = useState(false);
  const [candidates, setCandidates] = useState<(ResdexCandidateSummary & { matchScore?: number; matchReasons?: string[] })[]>([]);
  const [total, setTotal] = useState(0);
  const [folders, setFolders] = useState<RecruiterFolder[]>([]);
  const [savedSearches, setSavedSearches] = useState<SavedSearchItem[]>([]);
  const [employerJobs, setEmployerJobs] = useState<Job[]>([]);
  const [recJobId, setRecJobId] = useState('');
  const [selectedCandidateIds, setSelectedCandidateIds] = useState<string[]>([]);
  const [bulkJobId, setBulkJobId] = useState('');
  const [newFolderName, setNewFolderName] = useState('');
  const [activeCandidate, setActiveCandidate] = useState<ResdexCandidateFull | null>(null);
  const [activeNote, setActiveNote] = useState('');
  const [activeFolderIds, setActiveFolderIds] = useState<string[]>([]);

  const runSearch = async (overrideFilters?: Record<string, unknown>, targetPage = 1) => {
    setLoading(true);
    try {
      const filters = overrideFilters || {
        keywords: keywords.trim() || undefined,
        currentLocation: districtFilter || undefined,
        expMin: expMin !== '' ? Number(expMin) : undefined,
        expMax: expMax !== '' ? Number(expMax) : undefined,
        noticePeriod: noticePeriod || undefined,
        qualification: qualification || undefined,
        workMode: workMode || undefined,
        expectedSalaryMax: expectedSalaryMax !== '' ? Number(expectedSalaryMax) : undefined,
        updatedWithinDays: updatedWithinDays !== '' ? Number(updatedWithinDays) : undefined,
        page: targetPage,
        limit: 12,
      };
      const res = await recruiterService.searchCandidates(filters);
      setCandidates(res.items);
      setTotal(res.total);
      setPage(res.page);
      setTotalPages(res.totalPages);
      setCompanyVerified(res.companyVerified);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Candidate search failed', 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    document.title = 'Find Candidates (Resdex) — JobzNext Employer';
    void runSearch();
    recruiterService.listFolders().then(setFolders).catch(() => {});
    recruiterService.listSavedSearches().then(setSavedSearches).catch(() => {});
    if (user?.companyId) {
      jobsService.getEmployerJobs(user.companyId).then((j) => {
        setEmployerJobs(j);
        if (j[0]) {
          setRecJobId(j[0].id);
          setBulkJobId(j[0].id);
        }
      }).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.companyId]);

  const loadRecommendations = async (jobId: string) => {
    if (!jobId) return;
    setLoading(true);
    try {
      const res = await recruiterService.getJobRecommendations(jobId);
      setCandidates(res.items);
      setTotal(res.items.length);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load recommendations', 'danger');
    } finally {
      setLoading(false);
    }
  };

  const loadRecentViews = async () => {
    setLoading(true);
    try {
      const items = await recruiterService.listRecentViews();
      setCandidates(items);
      setTotal(items.length);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load recent views', 'danger');
    } finally {
      setLoading(false);
    }
  };

  const openCandidateProfile = async (id: string) => {
    try {
      const res = await recruiterService.getCandidateProfile(id);
      setActiveCandidate(res.candidate);
      setActiveNote(res.note || '');
      setActiveFolderIds(res.folderIds || []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not load candidate profile', 'danger');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold">Find Candidates (Resdex Search · {total})</h1>
          <p className="text-xs text-[var(--muted)]">
            Supports Boolean queries (e.g. <code>React AND TypeScript NOT PHP</code>), AI job matching & shortlist folders.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={companyVerified ? 'success' : 'warning'}>
            {companyVerified ? 'Verified Employer Access' : 'Pending Verification (Contacts Masked)'}
          </Badge>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={subTab === 'search' ? 'primary' : 'outline'}
          onClick={() => {
            setSubTab('search');
            void runSearch(undefined, 1);
          }}
        >
          Search Database
        </Button>
        <Button
          size="sm"
          variant={subTab === 'recommendations' ? 'primary' : 'outline'}
          onClick={() => {
            setSubTab('recommendations');
            if (recJobId) void loadRecommendations(recJobId);
          }}
        >
          AI Job Recommendations
        </Button>
        <Button
          size="sm"
          variant={subTab === 'recent' ? 'primary' : 'outline'}
          onClick={() => {
            setSubTab('recent');
            void loadRecentViews();
          }}
        >
          Recently Viewed
        </Button>
        <Button
          size="sm"
          variant={subTab === 'folders' ? 'primary' : 'outline'}
          onClick={() => setSubTab('folders')}
        >
          Shortlist Folders ({folders.length})
        </Button>
      </div>

      {subTab === 'search' && (
        <Card className="p-4 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
            <div className="sm:col-span-2">
              <Input
                label="Boolean Keywords / Skills"
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
                placeholder='e.g. "React" AND (Node OR Java)'
              />
            </div>
            <Select label="District" value={districtFilter} onChange={(e) => setDistrictFilter(e.target.value)}>
              <option value="">All Districts</option>
              {ALL_DISTRICTS.map((d) => (
                <option key={d.id} value={d.nameEn}>{d.nameEn}</option>
              ))}
            </Select>
            <Input
              label="Min Exp (Yrs)"
              type="number"
              min={0}
              value={expMin}
              onChange={(e) => setExpMin(e.target.value)}
              placeholder="0"
            />
            <Select label="Notice Period" value={noticePeriod} onChange={(e) => setNoticePeriod(e.target.value)}>
              <option value="">Any</option>
              <option value="Immediate">Immediate</option>
              <option value="15 Days">15 Days</option>
              <option value="30 Days">30 Days</option>
              <option value="60 Days">60 Days</option>
            </Select>
          </div>

          {showAdvanced && (
            <div className="grid grid-cols-1 gap-3 border-t border-[var(--border)] pt-3 sm:grid-cols-5">
              <Input label="Max Exp (Yrs)" type="number" min={0} value={expMax} onChange={(e) => setExpMax(e.target.value)} placeholder="10" />
              <Input label="Qualification" value={qualification} onChange={(e) => setQualification(e.target.value)} placeholder="e.g. Degree, ITI" />
              <Select label="Work Mode" value={workMode} onChange={(e) => setWorkMode(e.target.value)}>
                <option value="">Any</option>
                <option value="onsite">On-site</option>
                <option value="hybrid">Hybrid</option>
                <option value="remote">Remote</option>
              </Select>
              <Input label="Max Expected Salary (₹)" type="number" value={expectedSalaryMax} onChange={(e) => setExpectedSalaryMax(e.target.value)} placeholder="50000" />
              <Select label="Profile Updated" value={updatedWithinDays} onChange={(e) => setUpdatedWithinDays(e.target.value)}>
                <option value="">Any time</option>
                <option value="7">Last 7 days</option>
                <option value="30">Last 30 days</option>
                <option value="90">Last 90 days</option>
              </Select>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => runSearch(undefined, 1)}>Search Candidates</Button>
              <Button size="sm" variant="ghost" onClick={() => setShowAdvanced((v) => !v)}>
                {showAdvanced ? 'Hide Advanced' : 'Advanced Filters'}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  const name = keywords.trim() || districtFilter || 'Candidate Search';
                  const saved = await recruiterService.createSavedSearch(name, {
                    keywords,
                    currentLocation: districtFilter,
                    expMin: expMin !== '' ? Number(expMin) : undefined,
                    expMax: expMax !== '' ? Number(expMax) : undefined,
                    noticePeriod,
                    qualification,
                  });
                  setSavedSearches((prev) => [saved, ...prev]);
                  showToast('Search saved!', 'success');
                }}
              >
                Save Search
              </Button>
            </div>
            {savedSearches.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[var(--muted)]">Saved:</span>
                {savedSearches.slice(0, 5).map((ss) => (
                  <span key={ss.id} className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-2.5 py-0.5 font-semibold">
                    <button type="button" onClick={() => runSearch(ss.filters, 1)} className="hover:text-[var(--primary)] cursor-pointer">
                      {ss.name}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${ss.name}`}
                      onClick={async () => {
                        await recruiterService.deleteSavedSearch(ss.id);
                        setSavedSearches((prev) => prev.filter((x) => x.id !== ss.id));
                      }}
                      className="text-[var(--muted)] hover:text-[var(--danger)] cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </Card>
      )}

      {subTab === 'recommendations' && (
        <Card className="p-4 flex flex-wrap items-center gap-3">
          <Select
            label="Select Job for AI Candidate Matching"
            value={recJobId}
            onChange={(e) => {
              setRecJobId(e.target.value);
              void loadRecommendations(e.target.value);
            }}
            className="!w-80"
          >
            {employerJobs.length === 0 && <option value="">No jobs posted yet</option>}
            {employerJobs.map((j) => (
              <option key={j.id} value={j.id}>{j.title} ({j.district})</option>
            ))}
          </Select>
        </Card>
      )}

      {subTab === 'folders' && (
        <div className="space-y-4">
          <Card className="p-4 flex flex-wrap items-center gap-2">
            <Input
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Create new shortlist folder..."
              className="!w-72"
            />
            <Button
              size="sm"
              onClick={async () => {
                if (!newFolderName.trim()) return;
                const created = await recruiterService.createFolder(newFolderName.trim());
                setFolders((prev) => [created, ...prev]);
                setNewFolderName('');
              }}
            >
              Create Folder
            </Button>
          </Card>
          {folders.length === 0 ? (
            <EmptyState title="No shortlist folders yet" description="Create a folder above or add candidates from their profile drawer." />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {folders.map((f) => (
                <Card key={f.id} className="p-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-bold">{f.name}</p>
                    <Badge tone="primary">{f.candidateIds.length} candidates</Badge>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {f.candidateIds.slice(0, 5).map((cid) => (
                      <Button key={cid} size="sm" variant="outline" onClick={() => openCandidateProfile(cid)}>
                        {cid}
                      </Button>
                    ))}
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      await recruiterService.deleteFolder(f.id);
                      setFolders((prev) => prev.filter((x) => x.id !== f.id));
                      showToast('Folder deleted', 'info');
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-[var(--danger)]" /> Delete Folder
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {selectedCandidateIds.length > 0 && subTab !== 'folders' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--primary)] bg-[var(--primary-soft)] px-4 py-2.5 text-xs">
          <span className="font-bold">{selectedCandidateIds.length} candidate(s) selected</span>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={bulkJobId} onChange={(e) => setBulkJobId(e.target.value)} className="!w-56">
              {employerJobs.map((j) => (
                <option key={j.id} value={j.id}>{j.title}</option>
              ))}
            </Select>
            <Button
              size="sm"
              disabled={!bulkJobId}
              onClick={async () => {
                const res = await recruiterService.bulkShortlist(bulkJobId, selectedCandidateIds);
                showToast(`Shortlisted ${res.shortlisted} candidate(s) to job!`, 'success');
                setSelectedCandidateIds([]);
              }}
            >
              Bulk Shortlist to Job
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelectedCandidateIds([])}>Clear</Button>
          </div>
        </div>
      )}

      {subTab !== 'folders' && (
        loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
          </div>
        ) : candidates.length === 0 ? (
          <Card className="p-8 text-center text-xs text-[var(--muted)]">
            No discoverable candidates match your current filters. Try clearing filters or searching broader keywords.
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {candidates.map((c) => {
                const isShortlisted = folders.some((f) => f.candidateIds.includes(c.id));
                const skills = Array.isArray(c.skills) ? c.skills.filter(Boolean) : [];
                const visibleSkills = skills.slice(0, 5);
                const extraSkills = Math.max(0, skills.length - visibleSkills.length);
                const statusLabel =
                  c.jobSearchStatus === 'open_to_offers'
                    ? 'Open to Offers'
                    : c.jobSearchStatus === 'not_looking'
                      ? 'Not Looking'
                      : 'Actively Looking';
                return (
                <Card
                  key={c.id}
                  onClick={() => openCandidateProfile(c.id)}
                  className="p-5 flex flex-col justify-between gap-3.5 cursor-pointer transition-all hover:border-[var(--primary)]/50 hover:shadow-md"
                >
                  <div className="space-y-3">
                    {/* Header: Checkbox + Avatar + Name + Match */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          className="mt-1 shrink-0"
                          checked={selectedCandidateIds.includes(c.id)}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            setSelectedCandidateIds((prev) =>
                              e.target.checked ? [...prev, c.id] : prev.filter((id) => id !== c.id)
                            )
                          }
                          aria-label={`Select ${c.name}`}
                        />
                        <Avatar
                          initials={c.avatarInitials || c.name.slice(0, 2).toUpperCase()}
                          color={c.avatarColor || '#275DF5'}
                          size="md"
                          src={c.photoUrl}
                          alt={c.name}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[var(--text)] truncate">{c.name}</p>
                          <p className="text-xs font-semibold text-[var(--primary)] line-clamp-1">
                            {c.currentDesignation || c.headline || 'Job Seeker'}
                          </p>
                          {c.currentCompany && (
                            <p className="text-[11px] text-[var(--muted)] truncate">at {c.currentCompany}</p>
                          )}
                        </div>
                      </div>
                      <Badge tone={c.matchScore ? 'primary' : 'info'}>
                        {c.matchScore ? `${c.matchScore}% match` : `${c.completenessPercent}%`}
                      </Badge>
                    </div>

                    {/* Status & Resume Badges */}
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
                          c.jobSearchStatus === 'not_looking'
                            ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                            : c.jobSearchStatus === 'open_to_offers'
                              ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            c.jobSearchStatus === 'not_looking'
                              ? 'bg-slate-500'
                              : c.jobSearchStatus === 'open_to_offers'
                                ? 'bg-blue-600'
                                : 'bg-emerald-600'
                          }`}
                        />
                        {statusLabel}
                      </span>
                      {c.hasResume && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 font-medium text-[var(--text)]">
                          <FileText className="h-3 w-3 text-[var(--primary)]" /> Resume Ready
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-[var(--muted)]">
                        <Clock className="h-3 w-3" /> {formatRelativePosted(c.updatedAt).replace('Posted ', '')}
                      </span>
                    </div>

                    {/* Structured Specs */}
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--muted)] tabular-nums">
                      <span className="inline-flex items-center gap-1 text-[var(--text)] font-medium">
                        <MapPin className="h-3.5 w-3.5 text-[var(--muted)]" />
                        {c.currentDistrict}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <Briefcase className="h-3 w-3" />
                        {c.experienceYears === 0 ? 'Fresher' : `${c.experienceYears} yrs`}
                      </span>
                      <span>·</span>
                      <span>Notice: {c.noticePeriod}</span>
                      {c.highestQualification && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <GraduationCap className="h-3.5 w-3.5" />
                            {c.highestQualification}
                          </span>
                        </>
                      )}
                      {c.expectedSalary > 0 && (
                        <>
                          <span>·</span>
                          <span className="font-semibold text-[var(--text)]">
                            Exp: ₹{c.expectedSalary.toLocaleString('en-IN')}/mo
                          </span>
                        </>
                      )}
                      {c.workMode && (
                        <>
                          <span>·</span>
                          <span className="capitalize">{c.workMode}</span>
                        </>
                      )}
                    </div>

                    {/* Skill Chips */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {visibleSkills.length > 0 ? (
                        <>
                          {visibleSkills.map((sk) => (
                            <span
                              key={sk}
                              className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--text)]"
                            >
                              {sk}
                            </span>
                          ))}
                          {extraSkills > 0 && (
                            <span className="text-[11px] font-semibold text-[var(--muted)]">+{extraSkills} more</span>
                          )}
                        </>
                      ) : (
                        <span className="text-[11px] text-[var(--muted)]">No skills listed</span>
                      )}
                    </div>

                    {c.matchReasons && c.matchReasons.length > 0 && (
                      <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                        {c.matchReasons.join(' · ')}
                      </p>
                    )}
                  </div>

                  {/* Interactive Footer Actions */}
                  <div
                    className="flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button
                      size="sm"
                      variant={isShortlisted ? 'soft' : 'ghost'}
                      onClick={async () => {
                        try {
                          let targetFolder = folders[0];
                          if (!targetFolder) {
                            targetFolder = await recruiterService.createFolder('Shortlisted');
                            setFolders((prev) => [targetFolder!, ...prev]);
                          }
                          const updated = await recruiterService.toggleCandidateInFolder(targetFolder.id, c.id);
                          setFolders((prev) => prev.map((x) => (x.id === targetFolder!.id ? updated : x)));
                          showToast(
                            isShortlisted ? `Removed from ${targetFolder.name}` : `Saved to ${targetFolder.name}`,
                            'success'
                          );
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : 'Shortlist action failed', 'danger');
                        }
                      }}
                    >
                      <Bookmark className={`h-3.5 w-3.5 ${isShortlisted ? 'fill-current' : ''}`} />
                      {isShortlisted ? 'Shortlisted' : 'Shortlist'}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => openCandidateProfile(c.id)}>
                      View Profile & Resume
                    </Button>
                  </div>
                </Card>
                );
              })}
            </div>
            {subTab === 'search' && totalPages > 1 && (
              <div className="flex items-center justify-center gap-3 text-xs">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => runSearch(undefined, page - 1)}>
                  Previous
                </Button>
                <span className="font-semibold">Page {page} of {totalPages}</span>
                <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => runSearch(undefined, page + 1)}>
                  Next
                </Button>
              </div>
            )}
          </>
        )
      )}

      <Drawer
        open={Boolean(activeCandidate)}
        onClose={() => setActiveCandidate(null)}
        title={activeCandidate?.name || 'Candidate Profile'}
      >
        {activeCandidate && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center gap-3 border-b border-[var(--border)] pb-3">
              <Avatar
                initials={activeCandidate.avatarInitials || activeCandidate.name.slice(0, 2).toUpperCase()}
                color={activeCandidate.avatarColor || '#275DF5'}
                size="lg"
                src={activeCandidate.photoUrl}
                alt={activeCandidate.name}
              />
              <div>
                <p className="text-sm font-bold">{activeCandidate.headline || activeCandidate.currentDesignation || 'Job Seeker'}</p>
                <p className="text-[var(--muted)]">
                  {activeCandidate.currentDistrict} · {activeCandidate.experienceYears} yrs · {activeCandidate.highestQualification}
                </p>
                <p className="text-[11px] text-[var(--muted)] capitalize">
                  {activeCandidate.workMode} · Notice: {activeCandidate.noticePeriod}
                  {activeCandidate.expectedSalary > 0 ? ` · Exp: ₹${activeCandidate.expectedSalary.toLocaleString('en-IN')}/mo` : ''}
                </p>
              </div>
            </div>
            <div className="rounded-xl bg-[var(--surface-muted)] p-3 space-y-1">
              <p><strong>Phone:</strong> {activeCandidate.phone || 'Hidden'}</p>
              <p><strong>Email:</strong> {activeCandidate.email || 'Hidden'}</p>
              {!activeCandidate.contactUnlocked && (
                <p className="text-[11px] text-[var(--muted)]">
                  Contact details are masked until your company is Admin-verified and candidate privacy allows sharing.
                </p>
              )}
            </div>
            {activeCandidate.summary && (
              <div>
                <p className="font-bold mb-1">Summary</p>
                <p className="text-[var(--muted)]">{activeCandidate.summary}</p>
              </div>
            )}
            <div>
              <p className="font-bold mb-1">Skills</p>
              <p>{(activeCandidate.skills || []).join(', ') || 'None'}</p>
            </div>
            <Button
              size="sm"
              className="w-full"
              onClick={async () => {
                try {
                  const thr = await notificationsService.createOrGetThread({
                    seekerId: activeCandidate.id,
                    jobId: recJobId || undefined,
                    jobTitle: 'Direct Recruiter Outreach',
                  });
                  navigate(`/employer/messages?threadId=${thr.id}`);
                } catch (err) {
                  showToast(err instanceof Error ? err.message : 'Could not start chat', 'danger');
                }
              }}
            >
              <MessageSquare className="h-3.5 w-3.5" /> Message Candidate
            </Button>
            {activeCandidate.resumes?.length > 0 && (
              <div className="space-y-1.5">
                <p className="font-bold">Resumes</p>
                {activeCandidate.resumes.map((r) => (
                  <div key={r.id} className="flex items-center justify-between rounded-lg border border-[var(--border)] p-2">
                    <span className="truncate">{r.name}</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        try {
                          await resumesService.downloadResume(r.id, r.name || 'resume.pdf');
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : 'Resume download failed', 'danger');
                        }
                      }}
                    >
                      Download
                    </Button>
                  </div>
                ))}
              </div>
            )}
            <div className="space-y-2 border-t border-[var(--border)] pt-3">
              <p className="font-bold">Shortlist Folders</p>
              <div className="flex flex-wrap gap-1.5">
                {folders.map((f) => {
                  const inFolder = activeFolderIds.includes(f.id);
                  return (
                    <Button
                      key={f.id}
                      size="sm"
                      variant={inFolder ? 'primary' : 'outline'}
                      onClick={async () => {
                        const updated = await recruiterService.toggleCandidateInFolder(f.id, activeCandidate.id);
                        setFolders((prev) => prev.map((x) => (x.id === f.id ? updated : x)));
                        setActiveFolderIds((prev) =>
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
            <div className="space-y-2 border-t border-[var(--border)] pt-3">
              <label className="font-bold block">Recruiter Note</label>
              <textarea
                rows={3}
                value={activeNote}
                onChange={(e) => setActiveNote(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] p-2.5"
              />
              <Button
                size="sm"
                onClick={async () => {
                  await recruiterService.saveNote(activeCandidate.id, activeNote);
                  showToast('Recruiter note saved!', 'success');
                }}
              >
                Save Note
              </Button>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}

export function EmployerInterviewsPage() {
  const { user, showToast } = useApp();
  const [searchParams] = useSearchParams();
  const preselectedAppId = searchParams.get('appId') || '';

  const [tab, setTab] = useState<'interviews' | 'walkins'>('interviews');
  const [statusFilter, setStatusFilter] = useState<'all' | 'scheduled' | 'confirmed' | 'completed' | 'cancelled'>('all');
  const [interviews, setInterviews] = useState<InterviewRecord[]>([]);
  const [apps, setApps] = useState<Application[]>([]);
  const [selectedAppId, setSelectedAppId] = useState(preselectedAppId);
  const [scheduledAt, setScheduledAt] = useState('2026-12-28T11:30');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [mode, setMode] = useState<'video' | 'phone' | 'in_person'>('video');
  const [locationOrLink, setLocationOrLink] = useState('');
  const [notes, setNotes] = useState('');
  const [rescheduleTarget, setRescheduleTarget] = useState<InterviewRecord | null>(null);
  const [rescheduleAt, setRescheduleAt] = useState('');
  const [rescheduleLink, setRescheduleLink] = useState('');

  const [title, setTitle] = useState('');
  const [district, setDistrict] = useState('Hyderabad');
  const [date, setDate] = useState('2026-12-28');
  const [venue, setVenue] = useState('');

  const loadInterviews = async () => {
    try {
      const [list, companyApps] = await Promise.all([
        interviewsService.list(),
        user?.companyId ? applicationsService.getCompanyApplications(user.companyId) : Promise.resolve([]),
      ]);
      setInterviews(list);
      setApps(companyApps);
      if (preselectedAppId && companyApps.some((a) => a.id === preselectedAppId)) {
        setSelectedAppId(preselectedAppId);
      } else if (companyApps[0] && !selectedAppId) {
        setSelectedAppId(companyApps[0].id);
      }
    } catch {
      // ignore initial error
    }
  };

  useEffect(() => {
    document.title = 'Interviews & Walk-In Drives — JobzNext Employer';
    void loadInterviews();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.companyId]);

  const handleScheduleInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = apps.find((a) => a.id === selectedAppId);
    if (!chosen) {
      showToast('Select an applicant first', 'warning');
      return;
    }
    try {
      await interviewsService.create({
        applicationId: chosen.id,
        jobId: chosen.jobId,
        seekerId: chosen.seekerId,
        scheduledAt,
        durationMinutes,
        mode,
        locationOrLink: locationOrLink.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      setLocationOrLink('');
      setNotes('');
      showToast('1-on-1 Interview scheduled & candidate notified!', 'success');
      void loadInterviews();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to schedule interview', 'danger');
    }
  };

  const handleCreateWalkIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.companyId) return;
    try {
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
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to publish walk-in drive', 'danger');
    }
  };

  const downloadIcs = (iv: InterviewRecord) => {
    const start = iv.scheduledAt.replace(/[-:]/g, '').slice(0, 15) + '00';
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'BEGIN:VEVENT',
      `SUMMARY:Interview: ${iv.seekerName} — ${iv.jobTitle}`,
      `DTSTART:${start}`,
      `DESCRIPTION:${iv.mode.toUpperCase()} | ${iv.locationOrLink}`,
      `LOCATION:${iv.locationOrLink}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');
    const blob = new Blob([ics], { type: 'text/calendar' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `interview-${iv.id}.ics`;
    a.click();
  };

  const visibleInterviews =
    statusFilter === 'all' ? interviews : interviews.filter((iv) => iv.status === statusFilter);

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold">Interviews & Walk-In Drives</h1>
        <div className="flex gap-2">
          <Button size="sm" variant={tab === 'interviews' ? 'primary' : 'outline'} onClick={() => setTab('interviews')}>
            1-on-1 Candidate Interviews ({interviews.length})
          </Button>
          <Button size="sm" variant={tab === 'walkins' ? 'primary' : 'outline'} onClick={() => setTab('walkins')}>
            Walk-In Drives
          </Button>
        </div>
      </div>

      {tab === 'interviews' ? (
        <div className="space-y-5">
          <Card className="p-6 space-y-4">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[var(--primary)]" /> Schedule 1-on-1 Interview
            </h2>
            <form onSubmit={handleScheduleInterview} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Select label="Applicant" value={selectedAppId} onChange={(e) => setSelectedAppId(e.target.value)}>
                {apps.length === 0 && <option value="">No applicants yet</option>}
                {apps.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.seekerName} — {a.jobTitle} ({a.status})
                  </option>
                ))}
              </Select>
              <Input
                label="Date & Time"
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                required
              />
              <Select label="Mode" value={mode} onChange={(e) => setMode(e.target.value as 'video' | 'phone' | 'in_person')}>
                <option value="video">Video Call</option>
                <option value="phone">Phone Screening</option>
                <option value="in_person">In-Person Office</option>
              </Select>
              <Select label="Duration" value={String(durationMinutes)} onChange={(e) => setDurationMinutes(Number(e.target.value))}>
                <option value="15">15 minutes</option>
                <option value="30">30 minutes</option>
                <option value="45">45 minutes</option>
                <option value="60">60 minutes</option>
              </Select>
              <Input
                label="Meeting Link or Venue (optional)"
                value={locationOrLink}
                onChange={(e) => setLocationOrLink(e.target.value)}
                placeholder="Auto-generates Jitsi link if blank"
              />
              <Input
                label="Instructions / Notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Carry updated resume / join 5 mins early"
              />
              <div className="sm:col-span-2">
                <Button type="submit" disabled={apps.length === 0}>Send Interview Invite</Button>
              </div>
            </form>
          </Card>

          <div className="flex flex-wrap gap-1.5">
            {(['all', 'scheduled', 'confirmed', 'completed', 'cancelled'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize cursor-pointer ${
                  statusFilter === st ? 'bg-[var(--primary)] border-[var(--primary)] text-white' : 'border-[var(--border)]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {visibleInterviews.map((iv) => (
              <Card key={iv.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <p className="text-sm font-bold">{iv.seekerName} · {iv.jobTitle}</p>
                  <p className="text-[var(--muted)]">
                    {iv.scheduledAt.replace('T', ' ').slice(0, 16)} ({iv.durationMinutes || 30}m) · {iv.mode.toUpperCase()} · {iv.locationOrLink}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={iv.status === 'confirmed' ? 'success' : iv.status === 'cancelled' ? 'danger' : 'info'}>
                    {iv.status}
                  </Badge>
                  <Button size="sm" variant="outline" onClick={() => downloadIcs(iv)}>
                    .ICS
                  </Button>
                  {iv.status !== 'cancelled' && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setRescheduleTarget(iv);
                          setRescheduleAt(iv.scheduledAt.slice(0, 16));
                          setRescheduleLink(iv.locationOrLink || '');
                        }}
                      >
                        Reschedule
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          await interviewsService.update(iv.id, { status: 'cancelled' });
                          showToast('Interview cancelled', 'info');
                          void loadInterviews();
                        }}
                      >
                        Cancel
                      </Button>
                    </>
                  )}
                  <Select
                    value={iv.outcome}
                    onChange={async (e) => {
                      await interviewsService.update(iv.id, {
                        outcome: e.target.value as InterviewRecord['outcome'],
                        status: 'completed',
                      });
                      showToast('Interview outcome saved', 'success');
                      void loadInterviews();
                    }}
                    className="!w-36"
                  >
                    <option value="pending">Outcome: Pending</option>
                    <option value="next_round">Next Round</option>
                    <option value="selected">Selected</option>
                    <option value="rejected">Rejected</option>
                  </Select>
                </div>
              </Card>
            ))}
          </div>

          <Modal open={Boolean(rescheduleTarget)} onClose={() => setRescheduleTarget(null)} title="Reschedule Interview">
            {rescheduleTarget && (
              <div className="space-y-3 text-xs">
                <p className="font-bold">{rescheduleTarget.seekerName} — {rescheduleTarget.jobTitle}</p>
                <Input label="New Date & Time" type="datetime-local" value={rescheduleAt} onChange={(e) => setRescheduleAt(e.target.value)} />
                <Input label="Meeting Link / Venue" value={rescheduleLink} onChange={(e) => setRescheduleLink(e.target.value)} />
                <Button
                  className="w-full"
                  onClick={async () => {
                    await interviewsService.update(rescheduleTarget.id, {
                      scheduledAt: rescheduleAt,
                      locationOrLink: rescheduleLink,
                      status: 'scheduled',
                    });
                    setRescheduleTarget(null);
                    showToast('Interview rescheduled!', 'success');
                    void loadInterviews();
                  }}
                >
                  Save New Time
                </Button>
              </div>
            )}
          </Modal>
        </div>
      ) : (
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
      )}
    </div>
  );
}

export function EmployerBillingPage() {
  const { user, showToast } = useApp();
  const [plans, setPlans] = useState<SubscriptionPlanItem[]>([]);
  const [activeSub, setActiveSub] = useState<EmployerSubscriptionItem | null>(null);
  const [txns, setTxns] = useState<TransactionRecord[]>([]);
  const [unlocks, setUnlocks] = useState<{ id: string; candidateId: string; viewedAt: string }[]>([]);
  const [gstin, setGstin] = useState('36AABCU1000R1Z5');
  const [coupon, setCoupon] = useState('TELUGU20');
  const [checkoutPlan, setCheckoutPlan] = useState<SubscriptionPlanItem | null>(null);
  const [invoiceTxn, setInvoiceTxn] = useState<TransactionRecord | null>(null);

  const load = async () => {
    const [planList, sub] = await Promise.all([
      subscriptionsService.listPlans(),
      user?.companyId ? subscriptionsService.getMySubscription(user.companyId) : Promise.resolve(null),
    ]);
    setPlans(planList);
    setActiveSub(sub);
    if (user?.companyId) {
      const [txnList, ledger] = await Promise.all([
        paymentsService.getCompanyTransactions(user.companyId),
        paymentsService.getCreditLedger(user.companyId).catch(() => ({ unlocks: [], purchases: [] })),
      ]);
      setTxns(txnList);
      setUnlocks(ledger.unlocks || []);
    }
  };

  useEffect(() => {
    document.title = 'Plans & Billing — JobzNext Employer';
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.companyId]);

  const confirmRazorpayOrMock = async () => {
    if (!user?.companyId || !checkoutPlan) return;
    const order = await paymentsService.createOrder({
      companyId: user.companyId,
      planId: checkoutPlan.id,
      planName: checkoutPlan.name,
      basePriceInr: checkoutPlan.priceInr,
      gstin,
      couponCode: coupon,
      isIntraState: gstin.startsWith('36') || gstin.startsWith('37'),
    });

    if (order.mode === 'mock') {
      await paymentsService.verifyPayment({
        orderId: order.orderId,
        planId: checkoutPlan.id,
      });
      setCheckoutPlan(null);
      showToast('Plan activated (Test Mode)! GST Invoice generated.', 'success');
      void load();
      return;
    }

    // Live Razorpay modal if checkout.js is loaded, else verify flow
    const rzWin = window as unknown as {
      Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
    };
    if (rzWin.Razorpay) {
      const rzp = new rzWin.Razorpay({
        key: order.keyId,
        amount: order.amountPaise,
        currency: order.currency,
        name: 'JobzNext',
        description: checkoutPlan.name,
        order_id: order.orderId,
        handler: async (resp: { razorpay_payment_id: string; razorpay_signature: string }) => {
          await paymentsService.verifyPayment({
            orderId: order.orderId,
            paymentId: resp.razorpay_payment_id,
            signature: resp.razorpay_signature,
            planId: checkoutPlan.id,
          });
          setCheckoutPlan(null);
          showToast('Razorpay payment verified! Plan activated.', 'success');
          void load();
        },
      });
      rzp.open();
    } else {
      await paymentsService.verifyPayment({
        orderId: order.orderId,
        planId: checkoutPlan.id,
      });
      setCheckoutPlan(null);
      showToast('Order verified! Plan activated.', 'success');
      void load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold">Plans, Credits & GST Billing</h1>
        {activeSub && (
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="success">
              Active: {activeSub.planName} · {activeSub.creditsRemaining} credits · Valid till {activeSub.endsAt.slice(0, 10)}
            </Badge>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await subscriptionsService.cancelSubscription(user?.companyId);
                showToast('Subscription cancelled', 'info');
                void load();
              }}
            >
              Cancel Plan
            </Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        {plans.map((p) => (
          <Card key={p.id} className="p-5 flex flex-col justify-between">
            <div>
              <h2 className="text-base font-bold">{p.name}</h2>
              <p className="mt-1 text-2xl font-extrabold tabular-nums">₹{p.priceInr.toLocaleString('en-IN')}</p>
              <p className="mt-1 text-[11px] text-[var(--muted)]">{p.validityDays} days · {p.jobLimit} jobs · {p.resumeUnlockCredits} unlocks</p>
              <p className="mt-2 text-xs text-[var(--muted)]">{p.description}</p>
            </div>
            <Button size="sm" className="mt-4" onClick={() => setCheckoutPlan(p)}>
              <CreditCard className="h-3.5 w-3.5" /> {p.priceInr === 0 ? 'Activate Free' : 'Buy Now'}
            </Button>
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

      <Modal open={Boolean(checkoutPlan)} onClose={() => setCheckoutPlan(null)} title="Plan Checkout (Razorpay / Test Mode)">
        {checkoutPlan && (() => {
          const hasPromo = coupon.trim().toUpperCase() === 'TELUGU20';
          const discounted = hasPromo ? Math.round(checkoutPlan.priceInr * 0.8) : checkoutPlan.priceInr;
          const gst = Math.round(discounted * 0.18);
          return (
            <div className="space-y-4 text-xs">
              <p className="text-sm font-bold">{checkoutPlan.name}</p>
              <div className="rounded-xl border border-[var(--border)] p-3 space-y-1">
                <p>Base Price: ₹{checkoutPlan.priceInr.toLocaleString('en-IN')}</p>
                {hasPromo && <p className="text-emerald-600 font-semibold">Promo ({coupon.toUpperCase()}): -20% → ₹{discounted.toLocaleString('en-IN')}</p>}
                <p>GST (18%): ₹{gst.toLocaleString('en-IN')} · GSTIN: {gstin || 'N/A'}</p>
                <p className="text-sm font-bold pt-1 border-t border-[var(--border)]">Total Payable: ₹{(discounted + gst).toLocaleString('en-IN')}</p>
              </div>
              <AlertBox tone="info">Uses Razorpay when live keys are configured; falls back to safe Test Mode otherwise.</AlertBox>
              <Button className="w-full" onClick={confirmRazorpayOrMock}>Complete Checkout</Button>
            </div>
          );
        })()}
      </Modal>

      {unlocks.length > 0 && (
        <Card className="p-5 space-y-2">
          <h2 className="text-sm font-bold">Recent Resume Unlock Ledger ({unlocks.length})</h2>
          <div className="space-y-1.5 text-xs">
            {unlocks.slice(0, 10).map((u) => (
              <div key={u.id} className="flex items-center justify-between rounded-lg border border-[var(--border)] px-3 py-2">
                <span>Candidate: <strong>{u.candidateId}</strong></span>
                <span className="text-[var(--muted)]">{u.viewedAt.slice(0, 16).replace('T', ' ')}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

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
  const { requestLocation: detectOfficeGps, status: officeGeoStatus } = useGeolocation();
  const [company, setCompany] = useState<Company | null>(null);
  const [compName, setCompName] = useState('');
  const [compSector, setCompSector] = useState<SectorId>('it-software');
  const [compSize, setCompSize] = useState('11-50');
  const [compState, setCompState] = useState<'AP' | 'TS'>('TS');
  const [compDistrict, setCompDistrict] = useState('Hyderabad');
  const [compWebsite, setCompWebsite] = useState('');
  const [compDescription, setCompDescription] = useState('');
  const [compPerks, setCompPerks] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [logoInitials, setLogoInitials] = useState('CO');
  const [logoColor, setLogoColor] = useState('#275DF5');
  const [gst, setGst] = useState('');
  const [cin, setCin] = useState('');
  const [pan, setPan] = useState('');
  const [officeAddress, setOfficeAddress] = useState('');
  const [officeLat, setOfficeLat] = useState('');
  const [officeLng, setOfficeLng] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'recruiter' | 'viewer'>('recruiter');
  const [team, setTeam] = useState<RecruiterTeamMember[]>([]);
  const [editingMember, setEditingMember] = useState<RecruiterTeamMember | null>(null);

  const loadTeam = async () => {
    try {
      const res = await recruitersTeamService.list();
      setTeam(res.members);
    } catch {
      // ignore if company has no team yet
    }
  };

  useEffect(() => {
    if (!user?.companyId) return;
    companiesService.getCompanyById(user.companyId).then((res) => {
      setCompany(res.company);
      if (res.company) {
        const raw = res.company as unknown as Record<string, unknown>;
        setCompName(res.company.name || '');
        setCompSector((res.company.sector as SectorId) || 'it-software');
        setCompSize(res.company.size || '11-50');
        setCompState((res.company.state as 'AP' | 'TS') || 'TS');
        setCompDistrict(res.company.district || 'Hyderabad');
        setCompWebsite(res.company.website || '');
        setCompDescription(res.company.description || '');
        setCompPerks((res.company.perks || []).join(', '));
        setLogoUrl(res.company.logoUrl || '');
        setLogoInitials(res.company.logoInitials || res.company.name.slice(0, 2).toUpperCase());
        setLogoColor(res.company.logoColor || '#275DF5');
        setGst(res.company.gstNumber || String(raw.gstin || ''));
        setCin(String(raw.cin || ''));
        setPan(String(raw.pan || ''));
        setOfficeAddress(res.company.address || '');
        if (raw.officeLat !== undefined) setOfficeLat(String(raw.officeLat));
        if (raw.officeLng !== undefined) setOfficeLng(String(raw.officeLng));
      }
    });
    void loadTeam();
  }, [user?.companyId]);

  const handleVerificationFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await candidateService.uploadDocument({
          name: `Company_${file.name}`,
          category: 'identity',
          mimeType: file.type || 'application/pdf',
          dataBase64: String(reader.result || ''),
        });
        showToast('Verification document uploaded & queued for Admin review!', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Upload failed', 'danger');
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-xl font-extrabold">Company Profile, Verification & Team</h1>
      {company && (
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Avatar initials={logoInitials} color={logoColor} size="lg" src={logoUrl} alt={compName || company.name} />
              <div>
                <h2 className="text-base font-bold">{compName || company.name}</h2>
                <p className="text-xs text-[var(--muted)]">{officeAddress || company.address}</p>
              </div>
            </div>
            <Badge tone={company.verified ? 'success' : company.verificationStatus === 'rejected' ? 'danger' : 'warning'}>
              {company.verificationStatus}
            </Badge>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/40 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-[var(--primary)]" /> Company Logo & Brand Badge
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-semibold hover:border-[var(--primary)]">
                  <Upload className="h-3.5 w-3.5" /> Upload Logo
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const dataUrl = await resizeImageFileToDataUrl(file, 256);
                        setLogoUrl(dataUrl);
                        const updated = await companiesService.updateCompany(company.id, {
                          logoUrl: dataUrl,
                          logoInitials: logoInitials.trim() || compName.slice(0, 2).toUpperCase(),
                          logoColor,
                        } as Partial<Company>);
                        setCompany(updated);
                        showToast('Company logo uploaded and saved!', 'success');
                      } catch (err) {
                        showToast(err instanceof Error ? err.message : 'Logo upload failed', 'danger');
                      } finally {
                        e.target.value = '';
                      }
                    }}
                  />
                </label>
                {logoUrl && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      try {
                        setLogoUrl('');
                        const updated = await companiesService.updateCompany(company.id, {
                          logoUrl: '',
                        } as Partial<Company>);
                        setCompany(updated);
                        showToast('Company logo removed', 'info');
                      } catch (err) {
                        showToast(err instanceof Error ? err.message : 'Failed to remove logo', 'danger');
                      }
                    }}
                  >
                    Remove Logo
                  </Button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <Input
                  label="Or Logo Image URL"
                  value={logoUrl.startsWith('data:') ? '' : logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="https://yourcompany.com/logo.png"
                />
              </div>
              <Input
                label="Fallback Initials"
                maxLength={2}
                value={logoInitials}
                onChange={(e) => setLogoInitials(e.target.value.toUpperCase())}
              />
              <div>
                <label className="mb-1 block text-xs font-semibold">Badge Color</label>
                <input
                  type="color"
                  value={logoColor}
                  onChange={(e) => setLogoColor(e.target.value)}
                  className="h-9 w-full cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1"
                />
              </div>
            </div>
          </div>
          {company.verificationNotes && (
            <AlertBox tone={company.verificationStatus === 'rejected' ? 'danger' : 'warning'} title="Admin Verification Note">
              {company.verificationNotes}
            </AlertBox>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="Company Name" value={compName} onChange={(e) => setCompName(e.target.value)} />
            <Select label="Sector" value={compSector} onChange={(e) => setCompSector(e.target.value as SectorId)}>
              {SECTORS.map((s) => (
                <option key={s.id} value={s.id}>{s.nameEn}</option>
              ))}
            </Select>
            <Select label="Company Size" value={compSize} onChange={(e) => setCompSize(e.target.value)}>
              <option value="1-10">1-10 employees</option>
              <option value="11-50">11-50 employees</option>
              <option value="51-200">51-200 employees</option>
              <option value="201-500">201-500 employees</option>
              <option value="500+">500+ employees</option>
            </Select>
            <Select label="District" value={compDistrict} onChange={(e) => {
              const d = ALL_DISTRICTS.find((x) => x.nameEn === e.target.value);
              setCompDistrict(e.target.value);
              if (d) setCompState(d.state);
            }}>
              {ALL_DISTRICTS.map((d) => (
                <option key={d.id} value={d.nameEn}>{d.nameEn} ({d.state})</option>
              ))}
            </Select>
            <Input label="Website" value={compWebsite} onChange={(e) => setCompWebsite(e.target.value)} placeholder="https://yourcompany.com" />
            <Input label="Perks (comma separated)" value={compPerks} onChange={(e) => setCompPerks(e.target.value)} placeholder="PF, ESI, Health Insurance, Transport" />
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">About Company</label>
              <textarea
                rows={3}
                value={compDescription}
                onChange={(e) => setCompDescription(e.target.value)}
                placeholder="Describe your company culture, products, and hiring focus..."
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs"
              />
            </div>
            <Input label="GSTIN" value={gst} onChange={(e) => setGst(e.target.value)} />
            <Input label="CIN / Registration No." value={cin} onChange={(e) => setCin(e.target.value)} />
            <Input label="Company PAN" value={pan} onChange={(e) => setPan(e.target.value)} />
            <div>
              <label className="mb-1.5 block text-xs font-semibold">Upload Verification Document (PDF/JPG/PNG)</label>
              <label className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border)] py-2.5 text-xs font-semibold">
                <Upload className="h-3.5 w-3.5" /> Choose GST/PAN Document
                <input type="file" accept=".pdf,.png,.jpg,.jpeg" className="hidden" onChange={handleVerificationFile} />
              </label>
            </div>
            <div className="sm:col-span-2">
              <Input label="Office Street Address" value={officeAddress} onChange={(e) => setOfficeAddress(e.target.value)} placeholder="Plot 42, HITEC City, Madhapur, Hyderabad" />
            </div>
            <Input label="Office Latitude" value={officeLat} onChange={(e) => setOfficeLat(e.target.value)} placeholder="e.g. 17.4435" />
            <Input label="Office Longitude" value={officeLng} onChange={(e) => setOfficeLng(e.target.value)} placeholder="e.g. 78.3772" />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={async () => {
                try {
                  const updated = await companiesService.updateCompany(company.id, {
                    name: compName,
                    sector: compSector,
                    size: compSize,
                    state: compState,
                    district: compDistrict,
                    website: compWebsite,
                    description: compDescription,
                    perks: compPerks.split(',').map((p) => p.trim()).filter(Boolean),
                    logoUrl,
                    logoInitials: logoInitials.trim() || compName.slice(0, 2).toUpperCase(),
                    logoColor,
                    gstNumber: gst,
                    gstin: gst,
                    cin,
                    pan,
                    address: officeAddress,
                    ...(officeLat && officeLng ? { officeLat: Number(officeLat), officeLng: Number(officeLng) } : {}),
                  } as Partial<Company>);
                  setCompany(updated);
                  showToast('Company profile & office location saved!', 'success');
                } catch (err) {
                  showToast(err instanceof Error ? err.message : 'Failed to save company info', 'danger');
                }
              }}
            >
              Save Company Info
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={officeGeoStatus === 'requesting'}
              onClick={async () => {
                const loc = await detectOfficeGps();
                if (loc) {
                  setOfficeLat(String(loc.lat.toFixed(5)));
                  setOfficeLng(String(loc.lng.toFixed(5)));
                  showToast('Office GPS detected! Click Save Company Info to store it.', 'success');
                } else {
                  showToast('Location permission denied. Enter lat/lng manually.', 'info');
                }
              }}
            >
              <MapPin className="h-3.5 w-3.5" />
              {officeGeoStatus === 'requesting' ? 'Detecting...' : 'Detect Office Location (GPS)'}
            </Button>
          </div>
        </Card>
      )}

      <Card className="p-6 space-y-4">
        <h2 className="text-sm font-bold flex items-center gap-2">
          <Users className="h-4 w-4 text-[var(--primary)]" /> Recruiter Team & Permissions ({team.length})
        </h2>
        <div className="space-y-2">
          {team.map((m) => (
            <div key={m.email} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] p-3 text-xs">
              <div>
                <span className="font-bold">{m.name || m.email}</span>
                <span className="ml-2 text-[var(--muted)]">{m.email}</span>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone="primary" className="capitalize">{m.role}</Badge>
                {m.role !== 'owner' && (m.id || m.userId || m.email) && (
                  <>
                    <Button size="sm" variant="outline" onClick={() => setEditingMember({ ...m })}>
                      Permissions
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        const res = await recruitersTeamService.remove(String(m.id || m.userId || m.email));
                        setTeam(res.members);
                        showToast('Recruiter removed from team', 'info');
                      }}
                    >
                      Remove
                    </Button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Input value={inviteName} onChange={(e) => setInviteName(e.target.value)} placeholder="Recruiter Name" className="!w-44" />
          <Input value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="colleague@company.com" className="!w-56" />
          <Select value={inviteRole} onChange={(e) => setInviteRole(e.target.value as 'recruiter' | 'viewer')} className="!w-36">
            <option value="recruiter">Recruiter</option>
            <option value="viewer">Viewer</option>
          </Select>
          <Button
            size="sm"
            onClick={async () => {
              if (!inviteEmail.includes('@')) return;
              try {
                const res = await recruitersTeamService.invite({
                  name: inviteName.trim() || undefined,
                  email: inviteEmail.trim(),
                  teamRole: inviteRole,
                });
                setTeam(res.members);
                setInviteName('');
                setInviteEmail('');
                showToast('Recruiter account linked & invited!', 'success');
              } catch (err) {
                showToast(err instanceof Error ? err.message : 'Invite failed', 'danger');
              }
            }}
          >
            Invite Recruiter
          </Button>
        </div>
      </Card>

      <Modal open={Boolean(editingMember)} onClose={() => setEditingMember(null)} title="Edit Recruiter Permissions">
        {editingMember && (
          <div className="space-y-3 text-xs">
            <p className="font-bold">{editingMember.name || editingMember.email} ({editingMember.email})</p>
            <Select
              label="Role"
              value={editingMember.role}
              onChange={(e) => setEditingMember({ ...editingMember, role: e.target.value as 'recruiter' | 'viewer' })}
            >
              <option value="recruiter">Recruiter</option>
              <option value="viewer">Viewer</option>
            </Select>
            <div className="space-y-2 rounded-xl border border-[var(--border)] p-3">
              {(
                [
                  ['canPostJobs', 'Can Post & Edit Jobs'],
                  ['canSearchCandidates', 'Can Search Resdex Candidates'],
                  ['canDownloadResumes', 'Can Download Resumes'],
                  ['canScheduleInterviews', 'Can Schedule & Manage Interviews'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editingMember.permissions?.[key])}
                    onChange={(e) =>
                      setEditingMember({
                        ...editingMember,
                        permissions: {
                          canPostJobs: Boolean(editingMember.permissions?.canPostJobs),
                          canSearchCandidates: Boolean(editingMember.permissions?.canSearchCandidates),
                          canDownloadResumes: Boolean(editingMember.permissions?.canDownloadResumes),
                          canScheduleInterviews: Boolean(editingMember.permissions?.canScheduleInterviews),
                          [key]: e.target.checked,
                        },
                      })
                    }
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
            <Button
              className="w-full"
              onClick={async () => {
                const memberId = String(editingMember.id || editingMember.userId || editingMember.email);
                const res = await recruitersTeamService.update(memberId, {
                  role: editingMember.role,
                  permissions: editingMember.permissions,
                });
                setTeam(res.members);
                setEditingMember(null);
                showToast('Recruiter permissions updated!', 'success');
              }}
            >
              Save Permissions
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}
