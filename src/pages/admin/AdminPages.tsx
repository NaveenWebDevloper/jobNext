import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowDown, ArrowUp, Check, ShieldAlert, UserCheck, X } from 'lucide-react';
import type {
  AuditLogEntry,
  BlacklistEntry,
  CmsSectionConfig,
  Company,
  CrmLead,
  FeatureFlags,
  Job,
  PromoBannerConfig,
  SupportTicket,
  TransactionRecord,
  User,
} from '../../types';
import { ALL_DISTRICTS, POPULAR_SKILLS, SECTORS } from '../../data/masters';
import { adminService, authService, contentService } from '../../services/api';
import { useApp } from '../../store/AppContext';
import { Badge, Button, Card, Input, Select, Skeleton } from '../../components/ui';
import { DataTable } from '../../components/ui/DataTable';
import { StatCard } from '../../components/cards/DomainCards';

const GROWTH_DATA = [
  { month: 'Jul', signups: 4200, jobs: 180 },
  { month: 'Aug', signups: 6100, jobs: 230 },
  { month: 'Sep', signups: 8400, jobs: 290 },
  { month: 'Oct', signups: 11200, jobs: 340 },
  { month: 'Nov', signups: 14800, jobs: 380 },
  { month: 'Dec', signups: 18900, jobs: 412 },
];

export function AdminDashboardPage() {
  const [snap, setSnap] = useState<Awaited<ReturnType<typeof adminService.getDashboardSnapshot>> | null>(null);

  useEffect(() => {
    document.title = 'Admin Dashboard — JobzNext';
    adminService.getDashboardSnapshot().then(setSnap);
  }, []);

  if (!snap) return <Skeleton className="h-64" />;

  const pendingCompanies = snap.companies.filter((c) => c.verificationStatus !== 'approved');
  const pendingJobs = snap.jobs.filter((j) => j.status === 'pending_review');
  const revenue = snap.transactions.reduce((acc, t) => acc + t.totalInr, 0);

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-extrabold">Platform Overview</h1>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Total Users" value={snap.users.length} subtext="Seeded + demo accounts" />
        <StatCard label="Active Jobs" value={snap.jobs.filter((j) => j.status === 'active').length} subtext={`${pendingJobs.length} pending review`} />
        <StatCard label="Applications" value={snap.applications.length} subtext="Across AP & TS" />
        <StatCard label="Pending Verifications" value={pendingCompanies.length} subtext="GST/CIN queue" />
        <StatCard label="Revenue (MTD)" value={`₹${revenue.toLocaleString('en-IN')}`} subtext="Incl. 18% GST" />
      </div>

      <Card className="p-5">
        <h2 className="mb-3 text-sm font-bold">Regional Growth (Signups & Active Jobs)</h2>
        <div className="h-64 w-full">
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
    </div>
  );
}

export function AdminVerificationPage() {
  const { user, showToast } = useApp();
  const [companies, setCompanies] = useState<Company[]>([]);

  const load = async () => {
    const s = await adminService.getDashboardSnapshot();
    setCompanies(s.companies);
  };

  useEffect(() => {
    document.title = 'Verification Queue — JobzNext Admin';
    load();
  }, []);

  const act = async (id: string, status: Company['verificationStatus']) => {
    await adminService.verifyCompany(id, status, `Reviewed by ${user?.email}`, user?.email || 'admin');
    showToast(`Company marked ${status}`, 'success');
    load();
  };

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">Employer Verification Queue</h1>
      <DataTable
        data={companies}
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
              <div className="flex gap-1.5">
                <Button size="sm" variant="soft" onClick={() => act(c.id, 'approved')}>
                  <Check className="h-3 w-3" /> Approve
                </Button>
                <Button size="sm" variant="outline" onClick={() => act(c.id, 'needs_info')}>
                  Ask Info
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
  const [jobs, setJobs] = useState<Job[]>([]);
  const [queueFilter, setQueueFilter] = useState<'all' | 'pending_review' | 'overseas'>('all');

  const load = async () => {
    const s = await adminService.getDashboardSnapshot();
    setJobs(s.jobs);
  };

  useEffect(() => {
    document.title = 'Job Moderation — JobzNext Admin';
    load();
  }, []);

  const filtered =
    queueFilter === 'pending_review'
      ? jobs.filter((j) => j.status === 'pending_review')
      : queueFilter === 'overseas'
        ? jobs.filter((j) => j.isOverseas)
        : jobs;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold">Job Moderation & Spam Signals</h1>
        <div className="flex gap-2">
          {(['all', 'pending_review', 'overseas'] as const).map((q) => (
            <Button key={q} size="sm" variant={queueFilter === q ? 'primary' : 'outline'} onClick={() => setQueueFilter(q)}>
              {q.replace('_', ' ')}
            </Button>
          ))}
        </div>
      </div>

      <DataTable
        data={filtered}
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
              j.spamRiskSignals.length > 0 ? (
                <Badge tone="danger">
                  <ShieldAlert className="h-3 w-3" /> {j.spamRiskSignals.join(', ')}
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
              <div className="flex gap-1.5">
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
    </div>
  );
}

export function AdminUsersPage() {
  const { user, refreshSession, showToast } = useApp();
  const navigate = useNavigate();
  const [users, setUsers] = useState<User[]>([]);

  const load = async () => {
    const s = await adminService.getDashboardSnapshot();
    setUsers(s.users);
  };

  useEffect(() => {
    document.title = 'Users & Staff — JobzNext Admin';
    load();
  }, []);

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-extrabold">Users, Staff & Impersonation</h1>
      <DataTable
        data={users}
        getSearchText={(u) => `${u.name} ${u.email} ${u.role} ${u.adminSubRole || ''}`}
        exportFilename="users-staff.csv"
        columns={[
          { key: 'name', header: 'Name', render: (u) => <span className="font-bold">{u.name}</span>, exportValue: (u) => u.name },
          { key: 'email', header: 'Email', render: (u) => u.email },
          { key: 'role', header: 'Role', render: (u) => <Badge tone="primary">{u.adminSubRole || u.role}</Badge> },
          { key: 'status', header: 'Status', render: (u) => <Badge tone={u.blocked ? 'danger' : 'success'}>{u.blocked ? 'Blocked' : 'Active'}</Badge> },
          {
            key: 'actions',
            header: 'Actions',
            render: (u) => (
              <div className="flex gap-1.5">
                {u.role !== 'admin' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      if (!user) return;
                      await authService.impersonateUser(user.id, u.id);
                      await refreshSession();
                      navigate(u.role === 'employer' ? '/employer' : '/dashboard');
                    }}
                  >
                    <UserCheck className="h-3 w-3" /> Login-as
                  </Button>
                )}
                <Button
                  size="sm"
                  variant={u.blocked ? 'soft' : 'danger'}
                  onClick={async () => {
                    await adminService.toggleBlockUser(u.id, !u.blocked, 'Admin moderation action', user?.email || 'admin');
                    showToast(u.blocked ? 'User unblocked' : 'User blocked', 'info');
                    load();
                  }}
                >
                  {u.blocked ? 'Unblock' : 'Block'}
                </Button>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}

export function AdminContentCmsPage() {
  const { user, showToast } = useApp();
  const [sections, setSections] = useState<CmsSectionConfig[]>([]);
  const [banners, setBanners] = useState<PromoBannerConfig[]>([]);
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastBody, setBroadcastBody] = useState('');
  const [govtTitle, setGovtTitle] = useState('');
  const [govtDept, setGovtDept] = useState('APPSC');

  useEffect(() => {
    document.title = 'Content & Homepage CMS — JobzNext Admin';
    adminService.getDashboardSnapshot().then((s) => {
      setSections([...s.cmsSections].sort((a, b) => a.order - b.order));
      setBanners(s.banners);
    });
  }, []);

  const move = (idx: number, dir: -1 | 1) => {
    const next = [...sections];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setSections(next.map((s, i) => ({ ...s, order: i + 1 })));
  };

  const saveCms = async () => {
    await adminService.updateCms(sections, banners, user?.email || 'admin');
    showToast('Homepage CMS layout & banners saved!', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-extrabold">Homepage CMS, Banners, Govt Jobs & Broadcasts</h1>
        <Button size="sm" onClick={saveCms}>Save CMS Changes</Button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-bold">Reorder / Show / Hide Homepage Sections</h2>
          {sections.map((sec, idx) => (
            <div key={sec.id} className="flex items-center justify-between rounded-xl border border-[var(--border)] px-3 py-2 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sec.visible}
                  onChange={() =>
                    setSections(sections.map((s) => (s.id === sec.id ? { ...s, visible: !s.visible } : s)))
                  }
                />
                <span className="font-semibold">{sec.label}</span>
              </label>
              <div className="flex gap-1">
                <button type="button" onClick={() => move(idx, -1)} className="p-1 cursor-pointer"><ArrowUp className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => move(idx, 1)} className="p-1 cursor-pointer"><ArrowDown className="h-3.5 w-3.5" /></button>
              </div>
            </div>
          ))}
        </Card>

        <div className="space-y-5">
          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-bold">Quick-Add Government Job Notification</h2>
            <Input label="Notification Title" value={govtTitle} onChange={(e) => setGovtTitle(e.target.value)} placeholder="e.g. TSPSC Assistant Engineer 2027" />
            <Input label="Department" value={govtDept} onChange={(e) => setGovtDept(e.target.value)} />
            <Button
              size="sm"
              onClick={async () => {
                if (!govtTitle.trim()) return;
                await contentService.createGovtNotification({
                  title: govtTitle,
                  titleTe: govtTitle,
                  department: govtDept,
                  category: 'State',
                  stateScope: 'TS',
                  vacancies: 120,
                  qualification: 'Degree / Diploma',
                  lastDate: '2027-01-30',
                  updateType: 'Notification',
                  officialUrl: 'https://www.ncs.gov.in',
                  summary: 'Published via Admin CMS.',
                });
                setGovtTitle('');
                showToast('Government notification published!', 'success');
              }}
            >
              Publish Govt Notification
            </Button>
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="text-sm font-bold">Broadcast Notification to All Users</h2>
            <Input label="Title" value={broadcastTitle} onChange={(e) => setBroadcastTitle(e.target.value)} placeholder="Mega Job Mela Update" />
            <Input label="Message" value={broadcastBody} onChange={(e) => setBroadcastBody(e.target.value)} placeholder="Walk-ins open this Saturday..." />
            <Button
              size="sm"
              onClick={async () => {
                if (!broadcastTitle.trim()) return;
                await adminService.broadcastNotification(broadcastTitle, broadcastBody, user?.email || 'admin');
                setBroadcastTitle('');
                setBroadcastBody('');
                showToast('Broadcast notification sent!', 'success');
              }}
            >
              Send Broadcast
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}

export function AdminMastersPage() {
  return (
    <div className="space-y-5">
      <h1 className="text-xl font-extrabold">Platform Masters (Bilingual EN / తెలుగు)</h1>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-bold">16 Sectors</h2>
          <div className="space-y-1.5 text-xs">
            {SECTORS.map((s) => (
              <div key={s.id} className="flex justify-between border-b border-[var(--border)] py-1.5">
                <span className="font-semibold">{s.nameEn}</span>
                <span className="text-[var(--muted)]">{s.nameTe}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-bold">59 Districts (26 AP + 33 TS) & Core Skills</h2>
          <div className="max-h-72 overflow-y-auto space-y-1.5 text-xs">
            {ALL_DISTRICTS.map((d) => (
              <div key={d.id} className="flex justify-between border-b border-[var(--border)] py-1">
                <span>{d.nameEn} ({d.state})</span>
                <span className="text-[var(--muted)]">{d.nameTe}</span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-[var(--muted)]">Standardized Skills: {POPULAR_SKILLS.join(' · ')}</p>
        </Card>
      </div>
    </div>
  );
}

export function AdminPaymentsPage() {
  const [txns, setTxns] = useState<TransactionRecord[]>([]);
  useEffect(() => {
    document.title = 'Payments & GST — JobzNext Admin';
    adminService.getDashboardSnapshot().then((s) => setTxns(s.transactions));
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">Payments, Plans & GST Revenue Reports</h1>
      <DataTable
        data={txns}
        getSearchText={(t) => `${t.companyName} ${t.planName} ${t.gstin || ''}`}
        exportFilename="gst-revenue-report.csv"
        columns={[
          { key: 'id', header: 'Txn ID', render: (t) => <span className="font-mono">{t.id}</span> },
          { key: 'company', header: 'Company', render: (t) => <span className="font-bold">{t.companyName}</span> },
          { key: 'plan', header: 'Plan', render: (t) => t.planName },
          { key: 'gst', header: 'GST (CGST/SGST/IGST)', align: 'right', render: (t) => `₹${t.cgst + t.sgst + t.igst}` },
          { key: 'total', header: 'Total', align: 'right', render: (t) => <strong>₹{t.totalInr}</strong> },
          { key: 'status', header: 'Status', render: (t) => <Badge tone="success">{t.status}</Badge> },
        ]}
      />
    </div>
  );
}

export function AdminSupportPage() {
  const { user, showToast } = useApp();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [blacklist, setBlacklist] = useState<BlacklistEntry[]>([]);
  const [blVal, setBlVal] = useState('');
  const [blType, setBlType] = useState<BlacklistEntry['type']>('keyword');

  const load = async () => {
    const s = await adminService.getDashboardSnapshot();
    setTickets(s.tickets);
    setBlacklist(s.blacklist);
  };

  useEffect(() => {
    document.title = 'Support & Blacklist — JobzNext Admin';
    load();
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-extrabold">Support Tickets, Abuse Reports & Blacklist</h1>
      <DataTable
        data={tickets}
        getSearchText={(t) => `${t.subject} ${t.email} ${t.category}`}
        columns={[
          { key: 'cat', header: 'Category', render: (t) => <Badge tone="warning">{t.category}</Badge> },
          { key: 'subject', header: 'Subject', render: (t) => <span className="font-semibold">{t.subject}</span> },
          { key: 'email', header: 'Reporter', render: (t) => t.email },
          { key: 'status', header: 'Status', render: (t) => <Badge tone={t.status === 'resolved' ? 'success' : 'neutral'}>{t.status}</Badge> },
          {
            key: 'act',
            header: 'Resolve',
            render: (t) => (
              <Button
                size="sm"
                variant="soft"
                onClick={async () => {
                  await adminService.resolveTicket(t.id, 'resolved', user?.email || 'admin');
                  showToast('Ticket resolved', 'success');
                  load();
                }}
              >
                Mark Resolved
              </Button>
            ),
          },
        ]}
      />

      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-bold">Fraud & Spam Blacklist</h2>
        <div className="flex flex-wrap gap-2">
          <Select value={blType} onChange={(e) => setBlType(e.target.value as BlacklistEntry['type'])} className="!w-36">
            <option value="keyword">Keyword</option>
            <option value="phone">Phone</option>
            <option value="email">Email</option>
            <option value="company">Company</option>
          </Select>
          <Input value={blVal} onChange={(e) => setBlVal(e.target.value)} placeholder="Value to block..." className="!w-64" />
          <Button
            size="sm"
            onClick={async () => {
              if (!blVal.trim()) return;
              await adminService.addBlacklist({ type: blType, value: blVal.trim(), reason: 'Admin added' }, user?.email || 'admin');
              setBlVal('');
              showToast('Added to blacklist', 'success');
              load();
            }}
          >
            Add to Blacklist
          </Button>
        </div>
        <div className="space-y-1.5 text-xs">
          {blacklist.map((b) => (
            <div key={b.id} className="flex justify-between rounded-lg border border-[var(--border)] px-3 py-2">
              <span><strong>[{b.type}]</strong> {b.value}</span>
              <span className="text-[var(--muted)]">{b.reason}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export function AdminSettingsPage() {
  const { user, refreshSession, showToast } = useApp();
  const [flags, setFlags] = useState<FeatureFlags | null>(null);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [leads, setLeads] = useState<CrmLead[]>([]);

  const load = async () => {
    const s = await adminService.getDashboardSnapshot();
    setFlags(s.featureFlags);
    setLogs(s.auditLogs);
    setLeads(s.crmLeads);
  };

  useEffect(() => {
    document.title = 'Settings, Flags, Audit & CRM — JobzNext Admin';
    load();
  }, []);

  if (!flags) return <Skeleton className="h-64" />;

  const toggleFlag = async (key: keyof FeatureFlags) => {
    const next = { ...flags, [key]: !flags[key] };
    setFlags(next);
    await adminService.updateFeatureFlags(next, user?.email || 'admin');
    await refreshSession();
    showToast(`Updated feature flag: ${key}`, 'success');
  };

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-extrabold">Feature Flags, Recruitment CRM & Audit Logs</h1>

      <Card className="p-5">
        <h2 className="mb-3 text-sm font-bold">Feature Flags (Live Platform Controls)</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          {(Object.keys(flags) as (keyof FeatureFlags)[]).map((k) => (
            <label key={k} className="flex items-center justify-between rounded-xl border border-[var(--border)] p-3 cursor-pointer">
              <span className="font-semibold capitalize">{k.replace(/([A-Z])/g, ' $1')}</span>
              <input type="checkbox" checked={flags[k]} onChange={() => toggleFlag(k)} />
            </label>
          ))}
        </div>
      </Card>

      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-bold">Recruitment Service & College Partnerships CRM</h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {leads.map((l) => (
            <div key={l.id} className="rounded-xl border border-[var(--border)] p-3 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold">{l.companyName}</span>
                <Badge tone="primary">{l.stage}</Badge>
              </div>
              <p className="text-[var(--muted)]">{l.contactName} · {l.city} · ₹{l.estimatedValueInr.toLocaleString('en-IN')}</p>
              <Select
                value={l.stage}
                onChange={async (e) => {
                  await adminService.updateCrmStage(l.id, e.target.value as CrmLead['stage'], user?.email || 'admin');
                  load();
                }}
              >
                {(['New', 'Contacted', 'Proposal', 'Won', 'Lost'] as const).map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </Select>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="mb-3 text-sm font-bold">Audit Log Viewer</h2>
        <div className="space-y-2 max-h-60 overflow-y-auto text-xs">
          {logs.map((a) => (
            <div key={a.id} className="flex flex-wrap justify-between gap-2 rounded-lg border border-[var(--border)] px-3 py-2">
              <span>
                <strong>{a.actorEmail}</strong> ({a.actorRole}) → <span className="font-mono text-[var(--primary)]">{a.action}</span> on {a.target}
              </span>
              <span className="text-[var(--muted)]">{a.at.slice(0, 16).replace('T', ' ')}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
