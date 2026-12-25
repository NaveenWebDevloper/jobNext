import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Check, Download, Edit3, Eye, Plus, RefreshCw, ShieldAlert, Trash2, Upload, X } from 'lucide-react';
import type { BlacklistEntry, CandidateDocumentItem, Company, CompanyReview, Job } from '../../types';
import { adminService, companiesService, jobsService, resumesService } from '../../services/api';
import { resizeImageFileToDataUrl } from '../../utils/imageResize';
import { useApp } from '../../store/AppContext';
import { AlertBox, Avatar, Badge, Button, Card, Input, Modal, Select, Skeleton } from '../../components/ui';
import { DataTable } from '../../components/ui/DataTable';
import { StatCard } from '../../components/cards/DomainCards';

export function AdminDashboardPage() {
  const { featureFlags } = useApp();
  const [snap, setSnap] = useState<Awaited<ReturnType<typeof adminService.getDashboardOverview>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminService.getDashboardOverview();
      setSnap(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    document.title = 'Admin Dashboard — JobzNext';
    void load();
  }, []);

  if (loading && !snap) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      </div>
    );
  }

  if (error && !snap) {
    return (
      <AlertBox tone="danger" title="Could not load Admin Dashboard">
        <p className="mb-3">{error}</p>
        <Button size="sm" onClick={() => void load()}>
          <RefreshCw className="h-3.5 w-3.5" /> Retry
        </Button>
      </AlertBox>
    );
  }

  if (!snap) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Platform Overview</h1>
          <p className="text-xs text-[var(--muted)]">Live metrics and queues across Andhra Pradesh & Telangana</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="info">
            AP: {snap.jobsByState.find((s) => s.state === 'AP')?.count || 0} jobs · TS:{' '}
            {snap.jobsByState.find((s) => s.state === 'TS')?.count || 0} jobs
          </Badge>
          <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <Link to="/admin/users" className="block transition-transform hover:-translate-y-0.5">
          <StatCard label="Total Users" value={snap.kpis.totalUsers} subtext={`${snap.kpis.blockedUsers} blocked`} />
        </Link>
        <Link to="/admin/moderation" className="block transition-transform hover:-translate-y-0.5">
          <StatCard label="Active Jobs" value={snap.kpis.activeJobs} subtext={`${snap.kpis.pendingJobs} pending review`} />
        </Link>
        <Link to="/admin/moderation" className="block transition-transform hover:-translate-y-0.5">
          <StatCard label="Applications" value={snap.kpis.totalApplications} subtext="Across AP & TS" />
        </Link>
        <Link to="/admin/verification" className="block transition-transform hover:-translate-y-0.5">
          <StatCard label="Pending Verifications" value={snap.kpis.pendingCompanies} subtext="GST/CIN queue" />
        </Link>
        <Link to="/admin/support" className="block transition-transform hover:-translate-y-0.5">
          <StatCard label="Open Tickets" value={snap.kpis.openTickets} subtext="Support & Fraud" />
        </Link>
        {featureFlags.paidPlans && (
          <Link to="/admin/payments" className="block transition-transform hover:-translate-y-0.5">
            <StatCard label="Revenue (Paid)" value={`₹${snap.kpis.revenueInr.toLocaleString('en-IN')}`} subtext="Incl. 18% GST" />
          </Link>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold">Platform Growth (Last 6 Months Signups)</h2>
            <Link to="/admin/reports" className="text-xs font-semibold text-[#0052CC] hover:underline">
              Full Reports →
            </Link>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={snap.signupSeries || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
                <Tooltip />
                <Area type="monotone" dataKey="signups" stroke="#0052CC" fill="#0052CC" fillOpacity={0.15} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 text-sm font-bold">Jobs by Top Sectors</h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={snap.jobsBySector}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="sector" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#0052CC" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <h2 className="mb-3 text-sm font-bold">Recent Audit Activity</h2>
        <div className="space-y-2 text-xs">
          {snap.recentAudits.slice(0, 8).map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2">
              <div>
                <span className="font-mono font-bold text-[#0052CC]">{a.action}</span>{' '}
                <span className="text-[var(--muted)]">on</span>{' '}
                <span className="font-semibold">{a.target}</span>{' '}
                {a.afterSummary && <span className="text-[var(--muted)]">({a.afterSummary})</span>}
              </div>
              <span className="text-[var(--muted)]">
                {a.actorEmail} · {new Date(a.at).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export function AdminVerificationPage() {
  const { user, showToast, featureFlags } = useApp();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companyDocs, setCompanyDocs] = useState<(CandidateDocumentItem & { docType?: string })[]>([]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<
    'ready' | 'needs_info' | 'approved' | 'rejected' | 'unsubmitted' | 'all'
  >('ready');
  const [editing, setEditing] = useState<Company | null>(null);
  const [notes, setNotes] = useState('');

  const load = async () => {
    const s = await adminService.getDashboardSnapshot();
    setCompanies(s.companies);
  };

  useEffect(() => {
    document.title = 'Verification Queue — JobzNext Admin';
    void load();
  }, []);

  const openReview = async (c: Company) => {
    setEditing(c);
    setNotes(c.verificationNotes || '');
    setCompanyDocs([]);
    setDocsLoading(true);
    try {
      const docs = await companiesService.listDocuments(c.id);
      setCompanyDocs(docs);
    } catch {
      setCompanyDocs([]);
    } finally {
      setDocsLoading(false);
    }
  };

  const act = async (id: string, status: Company['verificationStatus'], customNotes?: string) => {
    if ((status === 'needs_info' || status === 'rejected') && !customNotes?.trim()) {
      showToast('Please enter Verification Remarks explaining what needs to be updated or why it was rejected.', 'warning');
      return;
    }
    await adminService.verifyCompany(
      id,
      status,
      customNotes?.trim() || `Approved by ${user?.email || 'Admin'}`,
      user?.email || 'admin'
    );
    showToast(`Company marked ${status}`, 'success');
    setEditing(null);
    await load();
  };

  const isSubmitted = (c: Company) =>
    Boolean(c.onboardingSubmitted || c.verificationStatus === 'approved' || (c.verificationDocs && c.verificationDocs.length > 0));

  const readyCount = companies.filter((c) => c.verificationStatus === 'pending' && isSubmitted(c)).length;
  const unsubmittedCount = companies.filter((c) => c.verificationStatus === 'pending' && !isSubmitted(c)).length;

  const filtered = companies.filter((c) => {
    if (statusFilter === 'all') return true;
    if (statusFilter === 'ready') return c.verificationStatus === 'pending' && isSubmitted(c);
    if (statusFilter === 'unsubmitted') return c.verificationStatus === 'pending' && !isSubmitted(c);
    return c.verificationStatus === statusFilter;
  });

  const tabs: { key: typeof statusFilter; label: string }[] = [
    { key: 'ready', label: `Ready for Review (${readyCount})` },
    { key: 'needs_info', label: `Needs Info (${companies.filter((c) => c.verificationStatus === 'needs_info').length})` },
    { key: 'approved', label: `Approved (${companies.filter((c) => c.verificationStatus === 'approved').length})` },
    { key: 'rejected', label: `Rejected (${companies.filter((c) => c.verificationStatus === 'rejected').length})` },
    { key: 'unsubmitted', label: `Unsubmitted (${unsubmittedCount})` },
    { key: 'all', label: `All (${companies.length})` },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold">Employer Verification Queue</h1>
          <p className="text-xs text-[var(--muted)]">
            Review company profile, GSTIN/CIN/PAN, and KYC documents before unlocking Employer Portal access.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {tabs.map((t) => (
            <Button
              key={t.key}
              size="sm"
              variant={statusFilter === t.key ? 'primary' : 'outline'}
              onClick={() => setStatusFilter(t.key)}
            >
              {t.label}
            </Button>
          ))}
        </div>
      </div>

      {editing && (
        <Card className="border-2 border-[#0052CC] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold">Review & Verify: {editing.name}</h2>
              <Badge tone={isSubmitted(editing) ? 'info' : 'warning'}>
                {isSubmitted(editing) ? 'Onboarding Submitted' : 'Unsubmitted Draft'}
              </Badge>
            </div>
            <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
              <X className="h-4 w-4" />
            </Button>
          </div>

          {!isSubmitted(editing) && (
            <AlertBox tone="warning" title="Onboarding Not Submitted Yet">
              This employer has not completed the 3-step onboarding & document upload yet. Wait for submission or request info.
            </AlertBox>
          )}

          <div className={`grid gap-3 ${featureFlags.paidPlans ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
            <Input
              label="Company Name"
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
            />
            <Input
              label="GSTIN"
              value={editing.gstNumber || editing.gstin || ''}
              onChange={(e) => setEditing({ ...editing, gstNumber: e.target.value, gstin: e.target.value })}
            />
            {featureFlags.paidPlans && (
              <Input
                label="Job Credits"
                type="number"
                value={String(editing.credits ?? (editing as unknown as { jobCreditsRemaining?: number }).jobCreditsRemaining ?? 0)}
                onChange={(e) =>
                  setEditing({ ...editing, credits: Number(e.target.value) })
                }
              />
            )}
          </div>

          <div className="grid gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-xs sm:grid-cols-3">
            <p><strong>CIN:</strong> {editing.cin || editing.cinNumber || '—'}</p>
            <p><strong>PAN:</strong> {editing.pan || editing.panNumber || '—'}</p>
            <p><strong>Sector / Size:</strong> {editing.sector} · {editing.size}</p>
            <p className="sm:col-span-2"><strong>Office Address:</strong> {editing.address || '—'} ({editing.district}, {editing.state})</p>
            <p><strong>Website:</strong> {editing.website || '—'}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/40 p-3">
            <Avatar
              initials={editing.logoInitials || editing.name.slice(0, 2).toUpperCase()}
              color={editing.logoColor || '#0052CC'}
              size="md"
              src={editing.logoUrl}
              alt={editing.name}
            />
            <div className="flex-1 min-w-[200px]">
              <Input
                label="Company Logo URL (or upload)"
                value={editing.logoUrl?.startsWith('data:') ? '' : editing.logoUrl || ''}
                onChange={(e) => setEditing({ ...editing, logoUrl: e.target.value })}
                placeholder="https://..."
              />
            </div>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold hover:border-[#0052CC]">
              <Upload className="h-3.5 w-3.5" /> Upload Logo
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const dataUrl = await resizeImageFileToDataUrl(file, 256);
                    setEditing({ ...editing, logoUrl: dataUrl });
                    showToast('Logo ready! Click Save Details.', 'success');
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Logo upload failed', 'danger');
                  } finally {
                    e.target.value = '';
                  }
                }}
              />
            </label>
            {editing.logoUrl && (
              <Button size="sm" variant="ghost" onClick={() => setEditing({ ...editing, logoUrl: '' })}>
                Remove
              </Button>
            )}
          </div>

          <div className="space-y-2 rounded-xl border border-[var(--border)] p-3.5 text-xs">
            <p className="font-bold">Company Verification Documents ({companyDocs.length})</p>
            {docsLoading ? (
              <p className="text-[var(--muted)]">Loading uploaded documents…</p>
            ) : companyDocs.length === 0 ? (
              <p className="text-[var(--muted)]">No verification documents uploaded for this company yet.</p>
            ) : (
              companyDocs.map((d) => (
                <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)]/50 pb-2 last:border-b-0 last:pb-0">
                  <div>
                    <p className="font-semibold">{d.name}</p>
                    <p className="text-[11px] text-[var(--muted)]">
                      {d.docType || 'Business KYC'} · {d.sizeKb} KB ·{' '}
                      <Badge tone={d.verificationStatus === 'verified' ? 'success' : 'warning'}>
                        {d.verificationStatus}
                      </Badge>
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <a
                      href={resumesService.getDownloadPath(d.id)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-3 py-1 font-semibold text-[var(--primary)] hover:bg-[var(--primary-soft)]"
                    >
                      <Download className="h-3 w-3" /> View
                    </a>
                    {d.verificationStatus !== 'verified' && (
                      <Button
                        size="sm"
                        variant="soft"
                        onClick={async () => {
                          await adminService.verifyResume(d.id, 'verified');
                          showToast('Document marked verified', 'success');
                          void openReview(editing);
                        }}
                      >
                        Verify Doc
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <Input
            label="Verification Remarks (shown to Employer if Request Info / Rejected)"
            placeholder="e.g., GSTIN verified against MCA portal / Please upload clearer GST certificate"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await adminService.updateCompanyAdmin(editing.id, {
                  name: editing.name,
                  gstNumber: editing.gstNumber,
                  gstin: editing.gstNumber,
                  logoUrl: editing.logoUrl || '',
                  logoInitials: editing.logoInitials,
                  logoColor: editing.logoColor,
                  jobCreditsRemaining: editing.credits,
                } as Partial<Company>);
                showToast('Company details saved', 'success');
                setEditing(null);
                await load();
              }}
            >
              Save Details
            </Button>
            <Button size="sm" onClick={() => void act(editing.id, 'approved', notes)}>
              <Check className="h-3.5 w-3.5" /> Approve & Unlock Employer
            </Button>
            <Button size="sm" variant="outline" onClick={() => void act(editing.id, 'needs_info', notes)}>
              Request Info
            </Button>
            <Button size="sm" variant="danger" onClick={() => void act(editing.id, 'rejected', notes)}>
              Reject
            </Button>
          </div>
        </Card>
      )}

      <DataTable
        data={filtered}
        getSearchText={(c) => `${c.name} ${c.district} ${c.gstNumber || c.gstin || ''} ${c.cin || ''} ${c.pan || ''}`}
        exportFilename="companies-verification.csv"
        columns={[
          {
            key: 'name',
            header: 'Company',
            render: (c) => (
              <div className="flex items-center gap-2.5">
                <Avatar
                  initials={c.logoInitials || c.name.slice(0, 2).toUpperCase()}
                  color={c.logoColor || '#0052CC'}
                  size="sm"
                  src={c.logoUrl}
                  alt={c.name}
                />
                <div>
                  <span className="font-bold block">{c.name}</span>
                  <span className="text-[11px] text-[var(--muted)]">{c.sector}</span>
                </div>
              </div>
            ),
            exportValue: (c) => c.name,
          },
          { key: 'district', header: 'District', render: (c) => `${c.district}, ${c.state}` },
          {
            key: 'gst',
            header: 'GSTIN / CIN / PAN',
            render: (c) => (
              <span className="font-mono text-[11px]">
                {c.gstNumber || c.gstin || c.cin || c.pan || 'Not provided'}
              </span>
            ),
          },
          {
            key: 'onboarding',
            header: 'Submission',
            render: (c) => (
              <div className="text-[11px]">
                <Badge tone={isSubmitted(c) ? 'info' : 'neutral'}>
                  {isSubmitted(c) ? `Submitted (${c.verificationDocs?.length || 0} docs)` : 'Not submitted'}
                </Badge>
              </div>
            ),
          },
          {
            key: 'status',
            header: 'Status',
            render: (c) => (
              <Badge tone={c.verificationStatus === 'approved' ? 'success' : c.verificationStatus === 'rejected' ? 'danger' : 'warning'}>
                {c.verificationStatus}
              </Badge>
            ),
          },
          {
            key: 'actions',
            header: 'Actions',
            render: (c) => (
              <div className="flex flex-wrap gap-1.5">
                <Button size="sm" variant="outline" onClick={() => void openReview(c)}>
                  <Edit3 className="h-3 w-3" /> Review
                </Button>
                {c.verificationStatus !== 'approved' && (
                  <Button size="sm" variant="soft" onClick={() => void act(c.id, 'approved')}>
                    <Check className="h-3 w-3" /> Approve
                  </Button>
                )}
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}

export function AdminModerationPage() {
  const { user, showToast } = useApp();
  const [tab, setTab] = useState<'jobs' | 'reviews' | 'blacklist'>('jobs');
  const [jobs, setJobs] = useState<Job[]>([]);
  const [companyMap, setCompanyMap] = useState<Record<string, Company>>({});
  const [reviews, setReviews] = useState<CompanyReview[]>([]);
  const [blacklist, setBlacklist] = useState<BlacklistEntry[]>([]);
  const [queueFilter, setQueueFilter] = useState<'all' | 'pending_review' | 'overseas'>('all');
  const [editingJob, setEditingJob] = useState<Job | null>(null);
  const [previewJob, setPreviewJob] = useState<Job | null>(null);
  const [rejectJobTarget, setRejectJobTarget] = useState<Job | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [selectedJobIds, setSelectedJobIds] = useState<string[]>([]);
  const [newBlk, setNewBlk] = useState({ type: 'keyword' as BlacklistEntry['type'], value: '', reason: '' });

  const load = async () => {
    const s = await adminService.getDashboardSnapshot();
    setJobs(s.jobs);
    const map: Record<string, Company> = {};
    for (const c of s.companies) map[c.id] = c;
    setCompanyMap(map);
    setReviews(s.reviews);
    setBlacklist(s.blacklist);
  };

  useEffect(() => {
    document.title = 'Moderation & Blacklist — JobzNext Admin';
    load();
  }, []);

  const filteredJobs =
    queueFilter === 'pending_review'
      ? jobs.filter((j) => j.status === 'pending_review')
      : queueFilter === 'overseas'
        ? jobs.filter((j) => j.isOverseas)
        : jobs;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold">Content & Job Moderation</h1>
        <div className="flex gap-2">
          {(['jobs', 'reviews', 'blacklist'] as const).map((t) => (
            <Button key={t} size="sm" variant={tab === t ? 'primary' : 'outline'} onClick={() => setTab(t)}>
              {t === 'jobs' ? `Jobs (${jobs.length})` : t === 'reviews' ? `Reviews (${reviews.length})` : `Blacklist (${blacklist.length})`}
            </Button>
          ))}
        </div>
      </div>

      {tab === 'jobs' && (
        <>
          <div className="flex gap-2">
            {(['all', 'pending_review', 'overseas'] as const).map((q) => (
              <Button key={q} size="sm" variant={queueFilter === q ? 'soft' : 'outline'} onClick={() => setQueueFilter(q)}>
                {q.replace('_', ' ')}
              </Button>
            ))}
          </div>

          {editingJob && (
            <Card className="border-2 border-[#0052CC] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">Edit Job: {editingJob.title}</h2>
                <Button size="sm" variant="ghost" onClick={() => setEditingJob(null)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <Input
                  label="Job Title"
                  value={editingJob.title}
                  onChange={(e) => setEditingJob({ ...editingJob, title: e.target.value })}
                />
                <Input
                  label="District"
                  value={editingJob.district}
                  onChange={(e) => setEditingJob({ ...editingJob, district: e.target.value })}
                />
                <Select
                  label="Status"
                  value={editingJob.status}
                  onChange={(e) => setEditingJob({ ...editingJob, status: e.target.value as Job['status'] })}
                >
                  <option value="active">active</option>
                  <option value="pending_review">pending_review</option>
                  <option value="paused">paused</option>
                  <option value="rejected">rejected</option>
                  <option value="closed">closed</option>
                </Select>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={async () => {
                    await adminService.updateJobAdmin(editingJob.id, {
                      title: editingJob.title,
                      district: editingJob.district,
                      status: editingJob.status,
                    });
                    showToast('Job updated', 'success');
                    setEditingJob(null);
                    load();
                  }}
                >
                  Save Job Changes
                </Button>
              </div>
            </Card>
          )}

          {selectedJobIds.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#0052CC] bg-blue-50/60 dark:bg-blue-950/30 px-4 py-2 text-xs">
              <span className="font-bold">{selectedJobIds.length} job(s) selected</span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  onClick={async () => {
                    for (const id of selectedJobIds) {
                      await adminService.moderateJob(id, 'active', user?.email || 'admin');
                    }
                    showToast(`Approved ${selectedJobIds.length} job(s)`, 'success');
                    setSelectedJobIds([]);
                    void load();
                  }}
                >
                  Bulk Approve
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={async () => {
                    for (const id of selectedJobIds) {
                      await adminService.moderateJob(id, 'rejected', user?.email || 'admin');
                    }
                    showToast(`Rejected ${selectedJobIds.length} job(s)`, 'info');
                    setSelectedJobIds([]);
                    void load();
                  }}
                >
                  Bulk Reject
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setSelectedJobIds([])}>Clear</Button>
              </div>
            </div>
          )}

          <DataTable
            data={filteredJobs}
            getSearchText={(j) => `${j.title} ${j.companyName} ${j.district}`}
            exportFilename="jobs-moderation.csv"
            columns={[
              {
                key: 'sel',
                header: '',
                render: (j) => (
                  <input
                    type="checkbox"
                    checked={selectedJobIds.includes(j.id)}
                    onChange={(e) =>
                      setSelectedJobIds((prev) =>
                        e.target.checked ? [...prev, j.id] : prev.filter((id) => id !== j.id)
                      )
                    }
                  />
                ),
              },
              { key: 'title', header: 'Job Title', render: (j) => <span className="font-bold">{j.title}</span>, exportValue: (j) => j.title },
              {
                key: 'company',
                header: 'Company',
                render: (j) => {
                  const comp = companyMap[j.companyId];
                  const logoUrl = j.companyLogoUrl || comp?.logoUrl;
                  const initials = j.companyLogoInitials || comp?.logoInitials || (j.companyName || 'CO').slice(0, 2).toUpperCase();
                  const color = j.companyLogoColor || comp?.logoColor || '#0052CC';
                  return (
                    <div className="flex items-center gap-2">
                      <Avatar initials={initials} color={color} size="sm" src={logoUrl} alt={j.companyName} />
                      <span>{j.companyName}</span>
                    </div>
                  );
                },
              },
              { key: 'district', header: 'District', render: (j) => j.district },
              {
                key: 'signals',
                header: 'Risk Signals',
                render: (j) =>
                  (j.spamRiskSignals || []).length > 0 ? (
                    <Badge tone="danger">
                      <ShieldAlert className="h-3 w-3" /> {(j.spamRiskSignals || []).join(', ')}
                    </Badge>
                  ) : (
                    <span className="text-[var(--muted)]">Clean</span>
                  ),
              },
              { key: 'status', header: 'Status', render: (j) => <Badge tone={j.status === 'active' ? 'success' : 'warning'}>{j.status}</Badge> },
              {
                key: 'actions',
                header: 'Moderate',
                render: (j) => (
                  <div className="flex flex-wrap gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => setPreviewJob(j)}>
                      <Eye className="h-3 w-3" />
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setEditingJob(j)}>
                      <Edit3 className="h-3 w-3" />
                    </Button>
                    <Button
                      size="sm"
                      variant="soft"
                      onClick={async () => {
                        try {
                          await adminService.moderateJob(j.id, 'active', user?.email || 'admin');
                          showToast('Job approved', 'success');
                          load();
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : 'Failed to approve job', 'danger');
                        }
                      }}
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        setRejectJobTarget(j);
                        setRejectReason('');
                      }}
                    >
                      Reject
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        try {
                          await jobsService.deleteJob(j.id);
                          showToast('Job deleted', 'info');
                          load();
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : 'Failed to delete job', 'danger');
                        }
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-[var(--danger)]" />
                    </Button>
                  </div>
                ),
              },
            ]}
          />

          <Modal open={Boolean(previewJob)} onClose={() => setPreviewJob(null)} title={previewJob?.title || 'Job Preview'}>
            {previewJob && (
              <div className="space-y-3 text-xs">
                <p className="font-bold text-sm">{previewJob.companyName} · {previewJob.district}</p>
                <p className="text-[var(--muted)]">
                  Salary: ₹{previewJob.salaryMin?.toLocaleString('en-IN')} – ₹{previewJob.salaryMax?.toLocaleString('en-IN')} · {previewJob.qualification} · {previewJob.jobType}
                </p>
                <div className="rounded-xl border border-[var(--border)] p-3 whitespace-pre-wrap">
                  {previewJob.description}
                </div>
                <p><strong>Skills:</strong> {(previewJob.skills || []).join(', ')}</p>
              </div>
            )}
          </Modal>

          <Modal open={Boolean(rejectJobTarget)} onClose={() => setRejectJobTarget(null)} title="Reject Job Listing">
            {rejectJobTarget && (
              <div className="space-y-3 text-xs">
                <p className="font-bold">{rejectJobTarget.title} ({rejectJobTarget.companyName})</p>
                <Input
                  label="Rejection Reason (sent to employer)"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="e.g. Suspicious fee demand or incomplete job details"
                />
                <Button
                  variant="danger"
                  className="w-full"
                  onClick={async () => {
                    await adminService.updateJobAdmin(rejectJobTarget.id, {
                      status: 'rejected',
                      ...(rejectReason.trim() ? { rejectionReason: rejectReason.trim() } : {}),
                    } as Partial<Job>);
                    setRejectJobTarget(null);
                    showToast('Job rejected & employer notified', 'info');
                    load();
                  }}
                >
                  Confirm Rejection
                </Button>
              </div>
            )}
          </Modal>
        </>
      )}

      {tab === 'reviews' && (
        <DataTable
          data={reviews}
          getSearchText={(r) => `${r.authorName} ${r.role} ${r.pros}`}
          columns={[
            { key: 'author', header: 'Author', render: (r) => <span className="font-bold">{r.authorName}</span> },
            { key: 'role', header: 'Role', render: (r) => r.role },
            { key: 'rating', header: 'Rating', render: (r) => `${r.rating} ★` },
            { key: 'pros', header: 'Pros', render: (r) => <span className="line-clamp-2 max-w-xs">{r.pros}</span> },
            {
              key: 'actions',
              header: 'Moderation',
              render: (r) => (
                <div className="flex gap-1.5">
                  <Button
                    size="sm"
                    variant="soft"
                    onClick={async () => {
                      await adminService.moderateReview(r.id, 'approved');
                      showToast('Review approved', 'success');
                      load();
                    }}
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={async () => {
                      await adminService.moderateReview(r.id, 'hidden');
                      showToast('Review hidden', 'info');
                      load();
                    }}
                  >
                    Hide
                  </Button>
                </div>
              ),
            },
          ]}
        />
      )}

      {tab === 'blacklist' && (
        <div className="space-y-4">
          <Card className="p-4">
            <h2 className="mb-3 text-sm font-bold">Add Blacklist Rule</h2>
            <div className="grid gap-3 sm:grid-cols-4">
              <Select
                label="Type"
                value={newBlk.type}
                onChange={(e) => setNewBlk({ ...newBlk, type: e.target.value as BlacklistEntry['type'] })}
              >
                <option value="keyword">Keyword</option>
                <option value="domain">Domain</option>
                <option value="phone">Phone</option>
                <option value="gstin">GSTIN</option>
              </Select>
              <Input
                label="Value"
                placeholder="e.g., registration fee"
                value={newBlk.value}
                onChange={(e) => setNewBlk({ ...newBlk, value: e.target.value })}
              />
              <Input
                label="Reason"
                placeholder="Scam indicator"
                value={newBlk.reason}
                onChange={(e) => setNewBlk({ ...newBlk, reason: e.target.value })}
              />
              <div className="flex items-end">
                <Button
                  size="sm"
                  onClick={async () => {
                    if (!newBlk.value.trim()) return;
                    await adminService.addBlacklist(newBlk, user?.email || 'admin');
                    setNewBlk({ type: 'keyword', value: '', reason: '' });
                    showToast('Blacklist rule added', 'success');
                    load();
                  }}
                >
                  <Plus className="h-3.5 w-3.5" /> Add Rule
                </Button>
              </div>
            </div>
          </Card>

          <DataTable
            data={blacklist}
            getSearchText={(b) => `${b.type} ${b.value} ${b.reason}`}
            columns={[
              { key: 'type', header: 'Type', render: (b) => <Badge tone="warning">{b.type}</Badge> },
              { key: 'value', header: 'Value', render: (b) => <span className="font-mono font-bold">{b.value}</span> },
              { key: 'reason', header: 'Reason', render: (b) => b.reason },
              {
                key: 'actions',
                header: 'Remove',
                render: (b) => (
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={async () => {
                      await adminService.removeBlacklist(b.id);
                      showToast('Rule removed', 'info');
                      load();
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                ),
              },
            ]}
          />
        </div>
      )}
    </div>
  );
}
