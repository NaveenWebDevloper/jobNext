import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { AuditLogEntry, CrmLead, SupportTicket, TransactionRecord } from '../../types';
import { adminService } from '../../services/api';
import { useApp } from '../../store/AppContext';
import { Badge, Button, Card, Input, Select } from '../../components/ui';
import { DataTable } from '../../components/ui/DataTable';

type MasterTab = 'districts' | 'sectors' | 'skills' | 'qualifications' | 'plans';

interface MasterRecord {
  id: string;
  type: string;
  key: string;
  nameEn: string;
  nameTe?: string;
  state?: 'AP' | 'TS';
  mandals?: string[];
  active?: boolean;
  metadata?: { priceInr?: number; credits?: number; validityDays?: number };
}

export function AdminMastersPage() {
  const { showToast } = useApp();
  const [tab, setTab] = useState<MasterTab>('districts');
  const [masters, setMasters] = useState<Record<MasterTab, MasterRecord[]>>({
    districts: [],
    sectors: [],
    skills: [],
    qualifications: [],
    plans: [],
  });
  const [form, setForm] = useState({
    nameEn: '',
    nameTe: '',
    state: 'TS' as 'AP' | 'TS',
    priceInr: '2999',
    credits: '10',
  });

  const load = async () => {
    const s = await adminService.getDashboardSnapshot();
    setMasters(s.masters as unknown as Record<MasterTab, MasterRecord[]>);
  };

  useEffect(() => {
    document.title = 'Master Data — JobzNext Admin';
    load();
  }, []);

  const singularType =
    tab === 'districts'
      ? 'district'
      : tab === 'sectors'
        ? 'sector'
        : tab === 'skills'
          ? 'skill'
          : tab === 'qualifications'
            ? 'qualification'
            : 'plan';

  const items = masters[tab] || [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold">Master Data Management (MongoDB)</h1>
        <div className="flex flex-wrap gap-2">
          {(['districts', 'sectors', 'skills', 'qualifications', 'plans'] as const).map((t) => (
            <Button key={t} size="sm" variant={tab === t ? 'primary' : 'outline'} onClick={() => setTab(t)}>
              {t.toUpperCase()} ({(masters[t] || []).length})
            </Button>
          ))}
        </div>
      </div>

      <Card className="p-4 space-y-3">
        <h2 className="text-sm font-bold">Add New {singularType}</h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <Input
            label="Name (English)"
            value={form.nameEn}
            onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
          />
          <Input
            label="Name (Telugu)"
            value={form.nameTe}
            onChange={(e) => setForm({ ...form, nameTe: e.target.value })}
          />
          {tab === 'districts' && (
            <Select
              label="State"
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value as 'AP' | 'TS' })}
            >
              <option value="TS">Telangana (TS)</option>
              <option value="AP">Andhra Pradesh (AP)</option>
            </Select>
          )}
          {tab === 'plans' && (
            <>
              <Input
                label="Price (INR)"
                type="number"
                value={form.priceInr}
                onChange={(e) => setForm({ ...form, priceInr: e.target.value })}
              />
              <Input
                label="Job Credits"
                type="number"
                value={form.credits}
                onChange={(e) => setForm({ ...form, credits: e.target.value })}
              />
            </>
          )}
          <div className="flex items-end">
            <Button
              size="sm"
              onClick={async () => {
                if (!form.nameEn.trim()) return;
                await adminService.upsertMasterItem({
                  type: singularType,
                  key: form.nameEn.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
                  nameEn: form.nameEn,
                  nameTe: form.nameTe || form.nameEn,
                  ...(tab === 'districts' ? { state: form.state, mandals: [] } : {}),
                  ...(tab === 'plans'
                    ? { metadata: { priceInr: Number(form.priceInr), credits: Number(form.credits), validityDays: 30 } }
                    : {}),
                  active: true,
                });
                setForm({ nameEn: '', nameTe: '', state: 'TS', priceInr: '2999', credits: '10' });
                showToast('Master item saved', 'success');
                load();
              }}
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </Button>
          </div>
        </div>
      </Card>

      <DataTable
        data={items}
        getSearchText={(m) => `${m.nameEn} ${m.nameTe || ''} ${m.state || ''}`}
        columns={[
          { key: 'nameEn', header: 'Name (EN)', render: (m) => <span className="font-bold">{m.nameEn}</span> },
          { key: 'nameTe', header: 'Name (TE)', render: (m) => m.nameTe || '-' },
          {
            key: 'meta',
            header: 'Details',
            render: (m) =>
              m.state ? (
                <Badge tone="info">{m.state}</Badge>
              ) : m.metadata ? (
                <span className="text-xs">₹{m.metadata.priceInr} · {m.metadata.credits} credits</span>
              ) : (
                <span className="font-mono text-xs">{m.key}</span>
              ),
          },
          {
            key: 'active',
            header: 'Status',
            render: (m) => (
              <Button
                size="sm"
                variant={m.active !== false ? 'soft' : 'outline'}
                onClick={async () => {
                  await adminService.upsertMasterItem({ id: m.id, active: m.active === false });
                  load();
                }}
              >
                {m.active !== false ? 'Active' : 'Inactive'}
              </Button>
            ),
          },
          {
            key: 'delete',
            header: 'Delete',
            render: (m) => (
              <Button
                size="sm"
                variant="danger"
                onClick={async () => {
                  await adminService.deleteMasterItem(m.id);
                  showToast('Deleted', 'info');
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
  );
}

export function AdminPaymentsPage() {
  const { user, showToast } = useApp();
  const [txns, setTxns] = useState<TransactionRecord[]>([]);
  const [leads, setLeads] = useState<CrmLead[]>([]);
  const [newLead, setNewLead] = useState({ companyName: '', contactPerson: '', phone: '', district: 'Hyderabad', estimatedValueInr: '4999' });

  const load = async () => {
    const s = await adminService.getDashboardSnapshot();
    setTxns(s.transactions);
    setLeads(s.leads);
  };

  useEffect(() => {
    document.title = 'Payments & CRM — JobzNext Admin';
    load();
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-extrabold">Payments, GST Invoices, Refunds & CRM Leads</h1>

      <DataTable
        data={txns}
        getSearchText={(t) => `${t.companyName} ${t.id} ${t.planName}`}
        exportFilename="jobznext-gst-transactions.csv"
        columns={[
          { key: 'inv', header: 'Invoice #', render: (t) => <span className="font-mono text-xs">{t.id}</span>, exportValue: (t) => t.id },
          { key: 'comp', header: 'Company', render: (t) => <span className="font-bold">{t.companyName}</span> },
          { key: 'plan', header: 'Plan', render: (t) => t.planName },
          { key: 'gst', header: 'GST (18%)', render: (t) => `₹${((t.cgst || 0) + (t.sgst || 0) + (t.igst || 0)).toLocaleString('en-IN')}` },
          { key: 'total', header: 'Total', render: (t) => <span className="font-bold">₹{t.totalInr.toLocaleString('en-IN')}</span> },
          { key: 'status', header: 'Status', render: (t) => <Badge tone={t.status === 'paid' ? 'success' : 'warning'}>{t.status}</Badge> },
          {
            key: 'actions',
            header: 'Refund / Credit Note',
            render: (t) => (
              <div className="flex gap-1.5">
                {t.status === 'paid' && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        await adminService.updateTransactionRefund(t.id, 'issue_credit_note', 'Admin issued credit note');
                        showToast('Credit note issued', 'success');
                        load();
                      }}
                    >
                      Credit Note
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={async () => {
                        await adminService.updateTransactionRefund(t.id, 'approve_refund', 'Refund approved by finance');
                        showToast('Refunded', 'info');
                        load();
                      }}
                    >
                      Refund
                    </Button>
                  </>
                )}
              </div>
            ),
          },
        ]}
      />

      <Card className="p-4 space-y-3">
        <h2 className="text-sm font-bold">Add CRM Sales Lead</h2>
        <div className="grid gap-3 sm:grid-cols-5">
          <Input label="Company" value={newLead.companyName} onChange={(e) => setNewLead({ ...newLead, companyName: e.target.value })} />
          <Input label="Contact" value={newLead.contactPerson} onChange={(e) => setNewLead({ ...newLead, contactPerson: e.target.value })} />
          <Input label="Phone" value={newLead.phone} onChange={(e) => setNewLead({ ...newLead, phone: e.target.value })} />
          <Input label="Est. Value (INR)" type="number" value={newLead.estimatedValueInr} onChange={(e) => setNewLead({ ...newLead, estimatedValueInr: e.target.value })} />
          <div className="flex items-end">
            <Button
              size="sm"
              onClick={async () => {
                if (!newLead.companyName.trim()) return;
                await adminService.upsertCrmLead({
                  ...newLead,
                  estimatedValueInr: Number(newLead.estimatedValueInr),
                  stage: 'new',
                });
                setNewLead({ companyName: '', contactPerson: '', phone: '', district: 'Hyderabad', estimatedValueInr: '4999' });
                showToast('Lead added', 'success');
                load();
              }}
            >
              <Plus className="h-3.5 w-3.5" /> Add Lead
            </Button>
          </div>
        </div>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {leads.map((l) => (
          <Card key={l.id} className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold">{l.companyName}</p>
              <Badge tone="info">₹{l.estimatedValueInr.toLocaleString('en-IN')}</Badge>
            </div>
            <p className="text-xs text-[var(--muted)]">{l.contactName} · {l.phone} · {l.city}</p>
            <Select
              label="Stage"
              value={l.stage}
              onChange={async (e) => {
                await adminService.updateCrmStage(l.id, e.target.value as CrmLead['stage'], user?.email || 'admin');
                showToast('Lead stage updated', 'success');
                load();
              }}
            >
              <option value="new">New</option>
              <option value="contacted">Contacted</option>
              <option value="demo_scheduled">Demo Scheduled</option>
              <option value="proposal_sent">Proposal Sent</option>
              <option value="won">Won</option>
              <option value="lost">Lost</option>
            </Select>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function AdminSupportPage() {
  const { user, showToast } = useApp();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [catFilter, setCatFilter] = useState<string>('all');
  const [activeTicket, setActiveTicket] = useState<SupportTicket | null>(null);
  const [replyText, setReplyText] = useState('');

  const load = async () => {
    const s = await adminService.getDashboardSnapshot();
    setTickets(s.tickets);
  };

  useEffect(() => {
    document.title = 'Support & Fraud — JobzNext Admin';
    load();
  }, []);

  const filtered = catFilter === 'all' ? tickets : tickets.filter((t) => t.category === catFilter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold">Support, Fraud Reports & DPDP Grievances</h1>
        <div className="flex gap-1.5">
          {(['all', 'support', 'fraud_report', 'grievance', 'billing'] as const).map((c) => (
            <Button key={c} size="sm" variant={catFilter === c ? 'primary' : 'outline'} onClick={() => setCatFilter(c)}>
              {c.replace('_', ' ')}
            </Button>
          ))}
        </div>
      </div>

      {activeTicket && (
        <Card className="border-2 border-[#275df5] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Ticket: {activeTicket.subject}</h2>
            <Button size="sm" variant="ghost" onClick={() => setActiveTicket(null)}>Close</Button>
          </div>
          <p className="text-xs text-[var(--muted)]">{activeTicket.description}</p>
          <div className="flex gap-2">
            <Input
              label="Reply to User"
              placeholder="Write official response..."
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
            />
            <div className="flex items-end">
              <Button
                size="sm"
                onClick={async () => {
                  if (!replyText.trim()) return;
                  await adminService.replyTicket(activeTicket.id, replyText, false);
                  setReplyText('');
                  showToast('Reply sent', 'success');
                  load();
                }}
              >
                Send Reply
              </Button>
            </div>
          </div>
        </Card>
      )}

      <DataTable
        data={filtered}
        getSearchText={(t) => `${t.subject} ${t.email} ${t.category}`}
        columns={[
          { key: 'cat', header: 'Category', render: (t) => <Badge tone={t.category === 'fraud_report' ? 'danger' : 'info'}>{t.category}</Badge> },
          { key: 'subj', header: 'Subject', render: (t) => <span className="font-bold">{t.subject}</span> },
          { key: 'rep', header: 'Reporter', render: (t) => t.email },
          { key: 'status', header: 'Status', render: (t) => <Badge tone={t.status === 'resolved' ? 'success' : 'warning'}>{t.status}</Badge> },
          {
            key: 'act',
            header: 'Actions',
            render: (t) => (
              <div className="flex gap-1.5">
                <Button size="sm" variant="outline" onClick={() => setActiveTicket(t)}>
                  Reply
                </Button>
                <Button
                  size="sm"
                  variant="soft"
                  onClick={async () => {
                    await adminService.resolveTicket(t.id, 'resolved', user?.email || 'admin');
                    showToast('Ticket resolved', 'success');
                    load();
                  }}
                >
                  Resolve
                </Button>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}

export function AdminSettingsPage() {
  const { showToast } = useApp();
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [settings, setSettings] = useState<Record<string, unknown> | null>(null);

  const load = async () => {
    const s = await adminService.getDashboardSnapshot();
    setLogs(s.auditLogs);
    setSettings(s.settings);
  };

  useEffect(() => {
    document.title = 'Settings & Audit Logs — JobzNext Admin';
    load();
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-extrabold">Platform Settings & Immutable Audit Logs</h1>

      {settings && (
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Global Platform Configuration</h2>
            <Button
              size="sm"
              onClick={async () => {
                await adminService.updatePlatformSettings({
                  siteName: settings.siteName,
                  supportEmail: settings.supportEmail,
                  grievanceEmail: settings.grievanceEmail,
                  maintenanceMode: settings.maintenanceMode,
                  otpMode: settings.otpMode,
                  aiEnabled: settings.aiEnabled,
                  dpdpConsentText: settings.dpdpConsentText,
                });
                showToast('Platform settings saved to MongoDB', 'success');
                load();
              }}
            >
              Save Settings
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              label="Site Name"
              value={String(settings.siteName || 'JobzNext')}
              onChange={(e) => setSettings({ ...settings, siteName: e.target.value })}
            />
            <Input
              label="Support Email"
              value={String(settings.supportEmail || '')}
              onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
            />
            <Input
              label="Grievance Email"
              value={String(settings.grievanceEmail || '')}
              onChange={(e) => setSettings({ ...settings, grievanceEmail: e.target.value })}
            />
            <Select
              label="OTP Mode"
              value={String(settings.otpMode || 'mock')}
              onChange={(e) => setSettings({ ...settings, otpMode: e.target.value })}
            >
              <option value="mock">Mock / Dev (123456)</option>
              <option value="sms">Live SMS Gateway</option>
            </Select>
            <label className="flex items-center gap-2 rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={Boolean(settings.aiEnabled)}
                onChange={(e) => setSettings({ ...settings, aiEnabled: e.target.checked })}
              />
              Enable Gemini AI Features
            </label>
            <label className="flex items-center gap-2 rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={Boolean(settings.maintenanceMode)}
                onChange={(e) => setSettings({ ...settings, maintenanceMode: e.target.checked })}
              />
              Maintenance Mode
            </label>
          </div>
          <Input
            label="DPDP Act Consent Text"
            value={String(settings.dpdpConsentText || '')}
            onChange={(e) => setSettings({ ...settings, dpdpConsentText: e.target.value })}
          />
        </Card>
      )}

      <DataTable
        data={logs}
        getSearchText={(l) => `${l.actorEmail} ${l.action} ${l.target}`}
        exportFilename="jobznext-audit-logs.csv"
        columns={[
          { key: 'at', header: 'Timestamp', render: (l) => <span className="font-mono text-[11px]">{new Date(l.at).toLocaleString()}</span> },
          { key: 'actor', header: 'Actor', render: (l) => `${l.actorEmail} (${l.actorRole})` },
          { key: 'action', header: 'Action', render: (l) => <Badge tone="info">{l.action}</Badge> },
          { key: 'target', header: 'Target', render: (l) => <span className="font-semibold">{l.target}</span> },
          { key: 'diff', header: 'Details', render: (l) => <span className="text-xs text-[var(--muted)]">{l.afterSummary || l.beforeSummary || '-'}</span> },
        ]}
      />
    </div>
  );
}
