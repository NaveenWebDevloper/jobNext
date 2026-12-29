import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BellPlus, Compass, Filter, GitCompare, Search, ShieldCheck, X } from 'lucide-react';
import type { Job, JobType, QualificationLevel, SectorId, WorkMode } from '../types';
import { ALL_DISTRICTS, SECTORS } from '../data/masters';
import { useGeolocation } from '../hooks/useGeolocation';
import { alertsService, applicationsService, authService, jobsService } from '../services/api';
import { computeJobMatch, formatSalaryInr, normalizeSearchTerm } from '../utils/domainLogic';
import { useI18n } from '../i18n';
import { useApp } from '../store/AppContext';
import { AlertBox, Button, Card, Chip, EmptyState, Modal, Select, Skeleton } from '../components/ui';
import { JobCard } from '../components/cards/DomainCards';
import { PartnerAdShowcase } from '../components/PartnerAdShowcase';
import { PublicMotionItem } from '../components/PublicMotionItem';

export function JobsPage() {
  const { lang } = useI18n();
  const { user, showToast, refreshSession } = useApp();
  const { coords, nearestDistrict, status: geoStatus, requestLocation, clearLocation } = useGeolocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [district, setDistrict] = useState(searchParams.get('district') || '');
  const [sector, setSector] = useState<SectorId | ''>((searchParams.get('sector') as SectorId) || '');
  const [experience, setExperience] = useState<'fresher' | '1-3' | '3+' | ''>(
    (searchParams.get('exp') as 'fresher' | '1-3' | '3+') || ''
  );
  const [jobType, setJobType] = useState<JobType | ''>((searchParams.get('type') as JobType) || '');
  const [workMode, setWorkMode] = useState<WorkMode | ''>((searchParams.get('mode') as WorkMode) || '');
  const [qualification, setQualification] = useState<QualificationLevel | ''>('');
  const [salaryMin, setSalaryMin] = useState<number>(0);
  const [postedDays, setPostedDays] = useState<number>(0);
  const [walkInOnly, setWalkInOnly] = useState(searchParams.get('walkin') === '1');
  const [womenFriendly, setWomenFriendly] = useState(searchParams.get('women') === '1');
  const [wfhOnly, setWfhOnly] = useState(searchParams.get('wfh') === '1');
  const [fresherFriendly, setFresherFriendly] = useState(searchParams.get('fresher') === '1');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [govtOnly, setGovtOnly] = useState(false);
  const [nearMeActive, setNearMeActive] = useState(false);
  const [radiusKm, setRadiusKm] = useState<number>(50);
  const [sort, setSort] = useState<'newest' | 'salary_desc' | 'nearest'>('newest');

  const [jobs, setJobs] = useState<(Job & { distanceKm?: number })[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [appliedJobIds, setAppliedJobIds] = useState<Set<string>>(new Set());
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('jobznext_recent_searches') || '[]');
    } catch {
      return [];
    }
  });
  const fetchSeqRef = useRef(0);

  useEffect(() => {
    document.title = 'Search Jobs in AP & Telangana — JobzNext';
  }, []);

  useEffect(() => {
    if (!user?.id || user.role !== 'jobseeker') {
      setAppliedJobIds(new Set());
      return;
    }
    let active = true;
    applicationsService
      .getSeekerApplications(user.id)
      .then((apps) => {
        if (active) setAppliedJobIds(new Set(apps.map((a) => a.jobId)));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.id, user?.role]);

  useEffect(() => {
    const next = new URLSearchParams();
    if (q) next.set('q', q);
    if (district) next.set('district', district);
    if (sector) next.set('sector', sector);
    if (fresherFriendly) next.set('fresher', '1');
    if (womenFriendly) next.set('women', '1');
    if (wfhOnly) next.set('wfh', '1');
    if (walkInOnly) next.set('walkin', '1');
    setSearchParams(next, { replace: true });
  }, [q, district, sector, fresherFriendly, womenFriendly, wfhOnly, walkInOnly, setSearchParams]);

  const fetchJobs = async (targetPage = page, append = false) => {
    const seq = ++fetchSeqRef.current;
    setLoading(true);
    setError(null);
    const normalizedQ = normalizeSearchTerm(q);
    try {
      const res = await jobsService.searchJobs({
        q: normalizedQ,
        district,
        sector,
        experience,
        salaryMin,
        jobType,
        workMode,
        qualification,
        postedWithinDays: postedDays || undefined,
        walkInOnly,
        womenFriendly,
        wfhOnly,
        fresherFriendly,
        verifiedOnly,
        govtOnly,
        lat: nearMeActive && coords ? coords.lat : undefined,
        lng: nearMeActive && coords ? coords.lng : undefined,
        radiusKm: nearMeActive && coords ? radiusKm : undefined,
        sort,
        page: targetPage,
        limit: 12,
      });
      if (seq !== fetchSeqRef.current) return;
      setJobs((prev) => (append ? [...prev, ...res.items] : res.items));
      setTotal(res.total);
      setTotalPages(res.totalPages);
      if (q.trim()) {
        try {
          setRecentSearches((prev) => {
            const updated = Array.from(new Set([q.trim(), ...prev])).slice(0, 5);
            localStorage.setItem('jobznext_recent_searches', JSON.stringify(updated));
            return updated;
          });
        } catch {
          // ignore
        }
      }
    } catch (e) {
      if (seq !== fetchSeqRef.current) return;
      setError(e instanceof Error ? e.message : 'Could not load jobs');
    } finally {
      if (seq === fetchSeqRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      void fetchJobs(1, false);
    }, q ? 220 : 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, district, sector, experience, salaryMin, jobType, workMode, qualification, postedDays, walkInOnly, womenFriendly, wfhOnly, fresherFriendly, verifiedOnly, govtOnly, nearMeActive, radiusKm, coords?.lat, coords?.lng, sort]);

  const clearAllFilters = () => {
    setQ('');
    setDistrict('');
    setSector('');
    setExperience('');
    setJobType('');
    setWorkMode('');
    setQualification('');
    setSalaryMin(0);
    setPostedDays(0);
    setWalkInOnly(false);
    setWomenFriendly(false);
    setWfhOnly(false);
    setFresherFriendly(false);
    setVerifiedOnly(false);
    setGovtOnly(false);
  };

  const handleSaveSearchAlert = async () => {
    if (!user) {
      showToast('Please sign in to create a job alert', 'info');
      navigate('/login');
      return;
    }
    try {
      await alertsService.createAlert({
        userId: user.id,
        title: `${q || 'All Jobs'} in ${district || 'AP & TS'}`,
        keywords: q || 'Any',
        district: district || undefined,
        sector: sector || undefined,
        frequency: 'daily',
        channels: { email: true, inApp: true, sms: false, whatsapp: true },
        active: true,
      });
      showToast('Job alert created! Manage it in Dashboard → Job Alerts.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not create alert', 'danger');
    }
  };

  const handleToggleSave = async (jobId: string) => {
    if (!user) {
      showToast('Sign in to save jobs', 'info');
      navigate('/login');
      return;
    }
    const cur = user.savedJobIds || [];
    const next = cur.includes(jobId) ? cur.filter((id) => id !== jobId) : [...cur, jobId];
    await authService.updateUser(user.id, { savedJobIds: next });
    await refreshSession();
    showToast(cur.includes(jobId) ? 'Removed from saved' : 'Saved job', 'success');
  };

  const handleApplyNow = async (job: Job) => {
    if (!user) {
      showToast('Please sign in to apply', 'info');
      navigate('/login');
      return;
    }
    if (user.role !== 'jobseeker' || (job.screeningQuestions && job.screeningQuestions.length > 0)) {
      navigate(`/jobs/${job.id}`);
      return;
    }
    try {
      await applicationsService.applyToJob({ jobId: job.id });
      await refreshSession();
      showToast(`Applied to ${job.title}!`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not submit application', 'danger');
    }
  };

  const toggleCompare = (jobId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(jobId)) return prev.filter((id) => id !== jobId);
      if (prev.length >= 3) {
        showToast('You can compare up to 3 jobs at once.', 'info');
        return prev;
      }
      return [...prev, jobId];
    });
  };

  const compareJobs = jobs.filter((j) => compareIds.includes(j.id));

  const filterForm = (
    <div className="space-y-4 text-xs">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-[var(--text)]">Filters</h2>
        <button type="button" onClick={clearAllFilters} className="font-semibold text-[var(--primary)] hover:underline cursor-pointer">
          Reset all
        </button>
      </div>

      <Select label="District (AP & TS)" value={district} onChange={(e) => setDistrict(e.target.value)}>
        <option value="">All 59 Districts</option>
        {ALL_DISTRICTS.map((d) => (
          <option key={d.id} value={d.nameEn}>
            {lang === 'te' ? d.nameTe : d.nameEn} ({d.state})
          </option>
        ))}
      </Select>

      <Select label="Sector" value={sector} onChange={(e) => setSector(e.target.value as SectorId | '')}>
        <option value="">All 16 Sectors</option>
        {SECTORS.map((s) => (
          <option key={s.id} value={s.id}>
            {lang === 'te' ? s.nameTe : s.nameEn}
          </option>
        ))}
      </Select>

      <Select label="Experience" value={experience} onChange={(e) => setExperience(e.target.value as 'fresher' | '1-3' | '3+' | '')}>
        <option value="">Any experience</option>
        <option value="fresher">Fresher (0 yrs)</option>
        <option value="1-3">1 – 3 years</option>
        <option value="3+">3+ years</option>
      </Select>

      <Select label="Minimum Monthly Salary" value={salaryMin} onChange={(e) => setSalaryMin(Number(e.target.value))}>
        <option value={0}>Any salary</option>
        <option value={15000}>₹15,000+</option>
        <option value={25000}>₹25,000+</option>
        <option value={40000}>₹40,000+</option>
        <option value={60000}>₹60,000+</option>
      </Select>

      <Select label="Job Type" value={jobType} onChange={(e) => setJobType(e.target.value as JobType | '')}>
        <option value="">All job types</option>
        <option value="full-time">Full-time</option>
        <option value="part-time">Part-time</option>
        <option value="contract">Contract</option>
        <option value="internship">Internship</option>
        <option value="daily-wage">Daily-wage / Gig</option>
        <option value="apprenticeship">Apprenticeship</option>
      </Select>

      <Select label="Work Mode" value={workMode} onChange={(e) => setWorkMode(e.target.value as WorkMode | '')}>
        <option value="">All modes</option>
        <option value="onsite">On-site</option>
        <option value="hybrid">Hybrid</option>
        <option value="remote">Work from Home</option>
      </Select>

      <Select label="Qualification" value={qualification} onChange={(e) => setQualification(e.target.value as QualificationLevel | '')}>
        <option value="">Any qualification</option>
        <option value="10th">10th Pass</option>
        <option value="Intermediate">Intermediate</option>
        <option value="ITI">ITI</option>
        <option value="Diploma">Diploma</option>
        <option value="Degree">Degree</option>
        <option value="PG">Post Graduate</option>
      </Select>

      <Select label="Posted Date" value={postedDays} onChange={(e) => setPostedDays(Number(e.target.value))}>
        <option value={0}>Anytime</option>
        <option value={1}>Last 24 hours</option>
        <option value={7}>Last 7 days</option>
        <option value={15}>Last 15 days</option>
      </Select>

      <div className="space-y-2 pt-2 border-t border-[var(--border)]">
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={walkInOnly} onChange={(e) => setWalkInOnly(e.target.checked)} />
          <span>Walk-in drives only</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={womenFriendly} onChange={(e) => setWomenFriendly(e.target.checked)} />
          <span>Women-friendly workplaces</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={wfhOnly} onChange={(e) => setWfhOnly(e.target.checked)} />
          <span>Work from home</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={fresherFriendly} onChange={(e) => setFresherFriendly(e.target.checked)} />
          <span>Fresher-friendly</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={verifiedOnly} onChange={(e) => setVerifiedOnly(e.target.checked)} />
          <span>Verified employers only</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={govtOnly} onChange={(e) => setGovtOnly(e.target.checked)} />
          <span>Government jobs only</span>
        </label>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-8">
      {/* Top Search & Action Bar */}
      <div className="mb-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search skills, titles, companies, or Telugu terms (e.g. హైదరాబాద్, ఎలక్ట్రీషియన్)..."
              aria-label="Search jobs keyword"
              className="w-full rounded-full border border-[var(--border)] bg-[var(--bg)] py-2.5 pl-10 pr-4 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={nearMeActive ? 'primary' : 'outline'}
              size="sm"
              disabled={geoStatus === 'requesting'}
              onClick={async () => {
                if (nearMeActive) {
                  setNearMeActive(false);
                  if (sort === 'nearest') setSort('newest');
                  clearLocation();
                  return;
                }
                const loc = coords || (await requestLocation());
                if (loc) {
                  setNearMeActive(true);
                  setSort('nearest');
                  showToast('Showing jobs nearest to your GPS location', 'success');
                } else {
                  setDistrict('Hyderabad');
                  showToast('GPS unavailable — filtered to Hyderabad', 'info');
                }
              }}
            >
              <Compass className="h-3.5 w-3.5" />
              {geoStatus === 'requesting'
                ? 'Detecting...'
                : nearMeActive
                  ? `Near Me (${nearestDistrict || 'GPS'})`
                  : 'Near me'}
            </Button>
            {nearMeActive && coords && (
              <select
                value={radiusKm}
                onChange={(e) => setRadiusKm(Number(e.target.value))}
                aria-label="Search radius"
                className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold"
              >
                <option value={25}>Within 25 km</option>
                <option value={50}>Within 50 km</option>
                <option value={100}>Within 100 km</option>
              </select>
            )}
            <Button variant="soft" size="sm" onClick={handleSaveSearchAlert}>
              <BellPlus className="h-3.5 w-3.5" />
              Create Alert
            </Button>
            <Button variant="outline" size="sm" className="lg:hidden" onClick={() => setMobileFilterOpen(true)}>
              <Filter className="h-3.5 w-3.5" />
              Filters
            </Button>
          </div>
        </div>

        {recentSearches.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
            <span>Recent:</span>
            {recentSearches.map((rs) => (
              <button
                key={rs}
                type="button"
                onClick={() => setQ(rs)}
                className="rounded-full bg-[var(--surface-muted)] px-2.5 py-0.5 text-[var(--text)] hover:text-[var(--primary)] cursor-pointer"
              >
                {rs}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Safety reminder */}
      <AlertBox tone="info" className="mb-6">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-[var(--success)]" />
          <strong>Zero Candidate Fee Promise:</strong> Never pay money for interviews, uniforms, or offer letters.
        </span>
      </AlertBox>

      <PartnerAdShowcase variant="inline" className="mb-6" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Desktop Side Filter Panel */}
        <aside className="hidden lg:block lg:col-span-3">
          <Card className="sticky top-20 p-5">{filterForm}</Card>
        </aside>

        {/* Results Column */}
        <div className="lg:col-span-9">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-[var(--muted)] tabular-nums">
              Showing <strong className="text-[var(--text)]">{total}</strong> verified jobs
              {district ? ` in ${district}` : ''}
            </p>
            <div className="flex items-center gap-2">
              {compareIds.length > 0 && (
                <Button variant="soft" size="sm" onClick={() => setCompareOpen(true)}>
                  <GitCompare className="h-3.5 w-3.5" />
                  Compare ({compareIds.length})
                </Button>
              )}
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as 'newest' | 'salary_desc' | 'nearest')}
                aria-label="Sort jobs"
                className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text)]"
              >
                <option value="newest">Newest first</option>
                <option value="salary_desc">Highest salary</option>
                {nearMeActive && coords && <option value="nearest">Nearest to me</option>}
              </select>
            </div>
          </div>

          {/* Active filter chips */}
          {(q || district || sector || walkInOnly || womenFriendly || wfhOnly || fresherFriendly || verifiedOnly || govtOnly) && (
            <div className="mb-4 flex flex-wrap gap-2">
              {q && <Chip label={`"${q}"`} active onClick={() => setQ('')} />}
              {district && <Chip label={district} active onClick={() => setDistrict('')} />}
              {sector && <Chip label={sector} active onClick={() => setSector('')} />}
              {walkInOnly && <Chip label="Walk-in" active onClick={() => setWalkInOnly(false)} />}
              {womenFriendly && <Chip label="Women-friendly" active onClick={() => setWomenFriendly(false)} />}
              {wfhOnly && <Chip label="WFH" active onClick={() => setWfhOnly(false)} />}
              {fresherFriendly && <Chip label="Fresher" active onClick={() => setFresherFriendly(false)} />}
            </div>
          )}

          {error ? (
            <EmptyState title="Could not load jobs" description={error} actionLabel="Retry" onAction={() => fetchJobs(1, false)} />
          ) : loading && jobs.length === 0 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {Array.from({ length: 6 }).map((_, idx) => (
                <Skeleton key={idx} className="h-44" />
              ))}
            </div>
          ) : jobs.length === 0 ? (
            <EmptyState
              title="No matching jobs found"
              description="Try clearing a filter, searching a nearby district like Hyderabad or Vijayawada, or creating a job alert."
              actionLabel="Clear all filters"
              onAction={clearAllFilters}
            />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {jobs.map((job, index) => (
                  <PublicMotionItem key={job.id} index={index} className="space-y-1.5">
                    <JobCard
                      job={job}
                      saved={user?.savedJobIds?.includes(job.id)}
                      applied={appliedJobIds.has(job.id)}
                      onToggleSave={handleToggleSave}
                      onApplyNow={handleApplyNow}
                      matchScore={user?.role === 'jobseeker' ? computeJobMatch(job, user.profile).score : undefined}
                      distanceKm={job.distanceKm}
                    />
                    <div className="flex justify-end px-1">
                      <button
                        type="button"
                        onClick={() => toggleCompare(job.id)}
                        className="text-[11px] font-medium text-[var(--muted)] hover:text-[var(--primary)] cursor-pointer"
                      >
                        {compareIds.includes(job.id) ? '✓ Added to compare' : '+ Compare'}
                      </button>
                    </div>
                  </PublicMotionItem>
                ))}
              </div>

              {page < totalPages && (
                <div className="mt-8 flex justify-center">
                  <Button
                    variant="outline"
                    onClick={() => {
                      const nextP = page + 1;
                      setPage(nextP);
                      fetchJobs(nextP, true);
                    }}
                  >
                    Load more jobs ({total - jobs.length} remaining)
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Bottom-Sheet Filters */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-slate-950/50 lg:hidden">
          <div className="max-h-[85vh] w-full overflow-y-auto rounded-t-3xl bg-[var(--surface)] p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between border-b border-[var(--border)] pb-3">
              <span className="text-base font-bold">Filter Jobs</span>
              <button type="button" onClick={() => setMobileFilterOpen(false)} aria-label="Close filters">
                <X className="h-5 w-5" />
              </button>
            </div>
            {filterForm}
            <div className="mt-5">
              <Button className="w-full" onClick={() => setMobileFilterOpen(false)}>
                Show {total} Jobs
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Compare Modal (up to 3 jobs) */}
      <Modal open={compareOpen} onClose={() => setCompareOpen(false)} title="Compare Jobs" maxWidth="max-w-3xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border)]">
                <th className="py-2 pr-3 text-[var(--muted)]">Attribute</th>
                {compareJobs.map((j) => (
                  <th key={j.id} className="py-2 px-3 font-bold text-[var(--text)]">
                    {j.title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-[var(--muted)]">Company</td>
                {compareJobs.map((j) => (
                  <td key={j.id} className="py-2.5 px-3">{j.companyName}</td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-[var(--muted)]">District</td>
                {compareJobs.map((j) => (
                  <td key={j.id} className="py-2.5 px-3">{j.district}</td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-[var(--muted)]">Salary</td>
                {compareJobs.map((j) => (
                  <td key={j.id} className="py-2.5 px-3 font-semibold">
                    {formatSalaryInr(j.salaryMin, j.salaryMax, j.salaryPeriod, lang)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-[var(--muted)]">Qualification</td>
                {compareJobs.map((j) => (
                  <td key={j.id} className="py-2.5 px-3">{j.qualification}</td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-[var(--muted)]">Work Mode</td>
                {compareJobs.map((j) => (
                  <td key={j.id} className="py-2.5 px-3 capitalize">{j.workMode}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </Modal>
    </div>
  );
}
