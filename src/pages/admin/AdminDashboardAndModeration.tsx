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
import { Check, Edit3, Plus, RefreshCw, ShieldAlert, Trash2, X } from 'lucide-react';
import type { BlacklistEntry, Company, CompanyReview, Job } from '../../types';
import { adminService } from '../../services/api';
import { useApp } from '../../store/AppContext';
import { AlertBox, Badge, Button, Card, Input, Select, Skeleton } from '../../components/ui';
import { DataTable } from '../../components/ui/DataTable';
import { StatCard } from '../../components/cards/DomainCards';

const GROWTH_DATA = [
  { month: 'Jul', signups: 4200 },
  { month: 'Aug', signups: 6100 },
  { month: 'Sep', signups: 8400 },
  { month: 'Oct', signups: 11200 },
  { month: 'Nov', signups: 14800 },
  { month: 'Dec', signups: 18900 },
];

export function AdminDashboardPage() {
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
        <Link to="/admin/payments" className="block transition-transform hover:-translate-y-0.5">
          <StatCard label="Revenue (Paid)" value={`₹${snap.kpis.revenueInr.toLocaleString('en-IN')}`} subtext="Incl. 18% GST" />
        </Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-bold">Regional Growth (Signups)</h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={GROWTH_DATA}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Area type="monotone" dataKey="signups" stroke="#275df5" fill="#275df5" fillOpacity={0.15} />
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
                <Bar dataKey="count" fill="#275df5" radius={[4, 4, 0, 0]} />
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
                <span className="font-mono font-bold text-[#275df5]">{a.action}</span>{' '}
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
  const { user, showToast } = useApp();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [editing, setEditing] = useState<Company | null>(null);
  const [notes, setNotes] = useState('');

  const load = async () => {
    const s = await adminService.getDashboardSnapshot();
    setCompanies(s.companies);
  };

  useEffect(() => {
    document.title = 'Verification Queue — JobzNext Admin';
    load();
  }, []);

  const act = async (id: string, status: Company['verificationStatus'], customNotes?: string) => {
    await adminService.verifyCompany(
      id,
      status,
      customNotes || `Reviewed by ${user?.email}`,
      user?.email || 'admin'
    );
    showToast(`Company marked ${status}`, 'success');
    setEditing(null);
    load();
  };

  const filtered =
    statusFilter === 'all' ? companies : companies.filter((c) => c.verificationStatus === statusFilter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold">Employer Verification Queue</h1>
        <div className="flex gap-1.5">
          {(['all', 'pending', 'needs_info', 'approved', 'rejected'] as const).map((st) => (
            <Button
              key={st}
              size="sm"
              variant={statusFilter === st ? 'primary' : 'outline'}
              onClick={() => setStatusFilter(st)}
            >
              {st.replace('_', ' ')}
            </Button>
          ))}
        </div>
      </div>

      {editing && (
        <Card className="border-2 border-[#275df5] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Edit & Verify: {editing.name}</h2>
            <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              label="Company Name"
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
            />
            <Input
              label="GSTIN"
              value={editing.gstNumber || (editing as unknown as { gstin?: string }).gstin || ''}
              onChange={(e) => setEditing({ ...editing, gstNumber: e.target.value })}
            />
            <Input
              label="Job Credits"
              type="number"
              value={String(editing.credits || 0)}
              onChange={(e) =>
                setEditing({ ...editing, credits: Number(e.target.value) })
              }
            />
          </div>
          <Input
            label="Verification Remarks"
            placeholder="e.g., GSTIN verified against MCA portal"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={async () => {
                await adminService.updateCompanyAdmin(editing.id, {
                  name: editing.name,
                  gstNumber: editing.gstNumber,
                  credits: editing.credits,
                });
                showToast('Company details saved', 'success');
                setEditing(null);
                load();
              }}
            >
              Save Details
            </Button>
            <Button size="sm" variant="soft" onClick={() => act(editing.id, 'approved', notes)}>
              Approve
            </Button>
            <Button size="sm" variant="outline" onClick={() => act(editing.id, 'needs_info', notes)}>
              Request Info
            </Button>
            <Button size="sm" variant="danger" onClick={() => act(editing.id, 'rejected', notes)}>
              Reject
            </Button>
          </div>
        </Card>
      )}

      <DataTable
        data={filtered}
        getSearchText={(c) => `${c.name} ${c.district} ${c.gstNumber || ''}`}
        exportFilename="companies-verification.csv"
        columns={[
          { key: 'name', header: 'Company', render: (c) => <span className="font-bold">{c.name}</span>, exportValue: (c) => c.name },
          { key: 'district', header: 'District', render: (c) => `${c.district}, ${c.state}` },
          { key: 'gst', header: 'GSTIN / CIN', render: (c) => <span className="font-mono text-[11px]">{c.gstNumber || 'Not uploaded'}</span> },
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
                <Button size="sm" variant="outline" onClick={() => { setEditing(c); setNotes(''); }}>
                  <Edit3 className="h-3 w-3" /> Edit
                </Button>
                <Button size="sm" variant="soft" onClick={() => act(c.id, 'approved')}>
                  <Check className="h-3 w-3" /> Approve
                </Button>
                <Button size="sm" variant="danger" onClick={() => act(c.id, 'rejected')}>
                  <X className="h-3 w-3" />
                </Button>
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
  const [reviews, setReviews] = useState<CompanyReview[]>([]);
  const [blacklist, setBlacklist] = useState<BlacklistEntry[]>([]);
  const [queueFilter, setQueueFilter] = useState<'all' | 'pending_review' | 'overseas'>('all');
  const [editingJob, setEditingJob] = useState<Job | null>(null);
  const [newBlk, setNewBlk] = useState({ type: 'keyword' as BlacklistEntry['type'], value: '', reason: '' });

  const load = async () => {
    const s = await adminService.getDashboardSnapshot();
    setJobs(s.jobs);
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
            <Card className="border-2 border-[#275df5] p-4 space-y-3">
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

          <DataTable
            data={filteredJobs}
            getSearchText={(j) => `${j.title} ${j.companyName} ${j.district}`}
            exportFilename="jobs-moderation.csv"
            columns={[
              { key: 'title', header: 'Job Title', render: (j) => <span className="font-bold">{j.title}</span>, exportValue: (j) => j.title },
              { key: 'company', header: 'Company', render: (j) => j.companyName },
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
                    <Button size="sm" variant="outline" onClick={() => setEditingJob(j)}>
                      <Edit3 className="h-3 w-3" />
                    </Button>
                    <Button
                      size="sm"
                      variant="soft"
                      onClick={async () => {
                        await adminService.moderateJob(j.id, 'active', user?.email || 'admin');
                        showToast('Job approved', 'success');
                        load();
                      }}
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={async () => {
                        await adminService.moderateJob(j.id, 'rejected', user?.email || 'admin');
                        showToast('Job rejected', 'info');
                        load();
                      }}
                    >
                      Reject
                    </Button>
                  </div>
                ),
              },
            ]}
          />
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
