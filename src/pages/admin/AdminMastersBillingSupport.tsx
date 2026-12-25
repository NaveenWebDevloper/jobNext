import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, Eye, Plus, Printer, Trash2 } from 'lucide-react';
import type { AuditLogEntry, Company, CrmLead, SupportTicket, TransactionRecord } from '../../types';
import { adminService, subscriptionsService, type EmployerSubscriptionItem, type SubscriptionPlanItem } from '../../services/api';
import { useApp } from '../../store/AppContext';
import { NotificationPreferencesCard } from '../../components/NotificationPreferencesCard';
import { Badge, Button, Card, Input, Modal, Select } from '../../components/ui';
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
  const [txnStatusFilter, setTxnStatusFilter] = useState('all');
  const [leads, setLeads] = useState<CrmLead[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlanItem[]>([]);
  const [activeSubs, setActiveSubs] = useState<(EmployerSubscriptionItem & { companyName: string })[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [grantCompanyId, setGrantCompanyId] = useState('');
  const [grantPlanId, setGrantPlanId] = useState('');
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlanItem | null>(null);
  const [refundTarget, setRefundTarget] = useState<{ txn: TransactionRecord; action: 'approve_refund' | 'reject_refund' | 'issue_credit_note' } | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [invoiceTxn, setInvoiceTxn] = useState<TransactionRecord | null>(null);
  const [newPlan, setNewPlan] = useState({
    name: '',
    priceInr: '2999',
    validityDays: '30',
    jobLimit: '10',
    resumeUnlockCredits: '60',
    featuredJobsLimit: '2',
    recruiterSeats: '3',
  });
  const [newLead, setNewLead] = useState({ companyName: '', contactPerson: '', phone: '', district: 'Hyderabad', estimatedValueInr: '4999' });

  const load = async () => {
    const [s, planList, subs] = await Promise.all([
      adminService.getDashboardSnapshot(),
      subscriptionsService.listPlans(true),
      adminService.listSubscriptions('all').catch(() => []),
    ]);
    setTxns(s.transactions);
    setLeads(s.leads);
    setCompanies(s.companies);
    setPlans(planList);
    setActiveSubs(subs);
    if (s.companies[0] && !grantCompanyId) setGrantCompanyId(s.companies[0].id);
    if (planList[0] && !grantPlanId) setGrantPlanId(planList[0].id);
  };

  useEffect(() => {
    document.title = 'Payments & CRM — JobzNext Admin';
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredTxns = txnStatusFilter === 'all' ? txns : txns.filter((t) => t.status === txnStatusFilter);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-extrabold">Subscriptions, Payments, GST Invoices, Refunds & CRM</h1>

      <Card className="p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold">Configurable Subscription Plans</h2>
          <Badge tone="info">{plans.length} Plans</Badge>
        </div>
        <div className="grid gap-3 sm:grid-cols-4 lg:grid-cols-8">
          <div className="sm:col-span-2">
            <Input label="Plan Name" value={newPlan.name} onChange={(e) => setNewPlan({ ...newPlan, name: e.target.value })} placeholder="Regional Pro" />
          </div>
          <Input label="Price (INR)" type="number" value={newPlan.priceInr} onChange={(e) => setNewPlan({ ...newPlan, priceInr: e.target.value })} />
          <Input label="Days" type="number" value={newPlan.validityDays} onChange={(e) => setNewPlan({ ...newPlan, validityDays: e.target.value })} />
          <Input label="Jobs" type="number" value={newPlan.jobLimit} onChange={(e) => setNewPlan({ ...newPlan, jobLimit: e.target.value })} />
          <Input label="Credits" type="number" value={newPlan.resumeUnlockCredits} onChange={(e) => setNewPlan({ ...newPlan, resumeUnlockCredits: e.target.value })} />
          <Input label="Featured" type="number" value={newPlan.featuredJobsLimit} onChange={(e) => setNewPlan({ ...newPlan, featuredJobsLimit: e.target.value })} />
          <div className="flex items-end">
            <Button
              size="sm"
              onClick={async () => {
                if (!newPlan.name.trim()) return;
                await subscriptionsService.upsertPlan({
                  name: newPlan.name.trim(),
                  priceInr: Number(newPlan.priceInr),
                  validityDays: Number(newPlan.validityDays),
                  jobLimit: Number(newPlan.jobLimit),
                  resumeUnlockCredits: Number(newPlan.resumeUnlockCredits),
                  featuredJobsLimit: Number(newPlan.featuredJobsLimit),
                  recruiterSeats: Number(newPlan.recruiterSeats),
                  description: `${newPlan.jobLimit} jobs · ${newPlan.resumeUnlockCredits} credits · ${newPlan.validityDays} days`,
                  active: true,
                });
                setNewPlan({ name: '', priceInr: '2999', validityDays: '30', jobLimit: '10', resumeUnlockCredits: '60', featuredJobsLimit: '2', recruiterSeats: '3' });
                showToast('Subscription plan saved!', 'success');
                void load();
              }}
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </Button>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-4">
          {plans.map((p) => (
            <div key={p.id} className="rounded-xl border border-[var(--border)] p-3 text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold">{p.name}</span>
                <Badge tone={p.active ? 'success' : 'neutral'}>{p.active ? 'Active' : 'Inactive'}</Badge>
              </div>
              <p className="font-bold">₹{p.priceInr.toLocaleString('en-IN')} / {p.validityDays}d</p>
              <p className="text-[var(--muted)]">{p.jobLimit} jobs · {p.resumeUnlockCredits} credits · {p.recruiterSeats || 1} seats</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <Button size="sm" variant="outline" onClick={() => setEditingPlan({ ...p })}>
                  <Edit3 className="h-3 w-3" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await subscriptionsService.upsertPlan({ ...p, active: !p.active });
                    void load();
                  }}
                >
                  {p.active ? 'Disable' : 'Enable'}
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={async () => {
                    await subscriptionsService.deletePlan(p.id);
                    showToast('Plan deleted', 'info');
                    void load();
                  }}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold">Active Company Subscriptions ({activeSubs.length})</h2>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={grantCompanyId} onChange={(e) => setGrantCompanyId(e.target.value)} className="!w-52">
              {companies.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
            <Select value={grantPlanId} onChange={(e) => setGrantPlanId(e.target.value)} className="!w-44">
              {plans.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </Select>
            <Button
              size="sm"
              disabled={!grantCompanyId || !grantPlanId}
              onClick={async () => {
                await adminService.grantSubscription(grantCompanyId, grantPlanId);
                showToast('Subscription granted to company!', 'success');
                void load();
              }}
            >
              Grant Plan
            </Button>
          </div>
        </div>
        <div className="space-y-2 text-xs">
          {activeSubs.slice(0, 12).map((sub) => (
            <div key={sub.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] p-3">
              <div>
                <span className="font-bold">{sub.companyName}</span> · <span className="text-[var(--primary)] font-semibold">{sub.planName}</span>
                <p className="text-[var(--muted)]">
                  Credits: {sub.creditsRemaining} · Jobs: {sub.jobsUsed}/{sub.jobLimit} · Ends: {sub.endsAt.slice(0, 10)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={sub.status === 'active' ? 'success' : 'neutral'}>{sub.status}</Badge>
                {sub.status === 'active' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      await adminService.cancelSubscriptionAdmin(sub.id);
                      showToast('Subscription cancelled', 'info');
                      void load();
                    }}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <div className="flex flex-wrap gap-1.5">
        {(['all', 'paid', 'refunded', 'credit_note', 'pending'] as const).map((st) => (
          <Button key={st} size="sm" variant={txnStatusFilter === st ? 'primary' : 'outline'} onClick={() => setTxnStatusFilter(st)}>
            {st.replace('_', ' ')}
          </Button>
        ))}
      </div>

      <DataTable
        data={filteredTxns}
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
            header: 'Invoice / Refund',
            render: (t) => (
              <div className="flex flex-wrap gap-1.5">
                <Button size="sm" variant="outline" onClick={() => setInvoiceTxn(t)}>
                  <Printer className="h-3 w-3" />
                </Button>
                {t.status === 'paid' && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setRefundTarget({ txn: t, action: 'issue_credit_note' });
                        setRefundReason('');
                      }}
                    >
                      Credit Note
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        setRefundTarget({ txn: t, action: 'approve_refund' });
                        setRefundReason('');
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

      <Modal open={Boolean(editingPlan)} onClose={() => setEditingPlan(null)} title="Edit Subscription Plan">
        {editingPlan && (
          <div className="space-y-3 text-xs">
            <Input label="Name" value={editingPlan.name} onChange={(e) => setEditingPlan({ ...editingPlan, name: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <Input label="Price (INR)" type="number" value={editingPlan.priceInr} onChange={(e) => setEditingPlan({ ...editingPlan, priceInr: Number(e.target.value) })} />
              <Input label="Validity (Days)" type="number" value={editingPlan.validityDays} onChange={(e) => setEditingPlan({ ...editingPlan, validityDays: Number(e.target.value) })} />
              <Input label="Job Limit" type="number" value={editingPlan.jobLimit} onChange={(e) => setEditingPlan({ ...editingPlan, jobLimit: Number(e.target.value) })} />
              <Input label="Resume Credits" type="number" value={editingPlan.resumeUnlockCredits} onChange={(e) => setEditingPlan({ ...editingPlan, resumeUnlockCredits: Number(e.target.value) })} />
            </div>
            <Button
              className="w-full"
              onClick={async () => {
                await subscriptionsService.upsertPlan(editingPlan);
                setEditingPlan(null);
                showToast('Plan updated', 'success');
                void load();
              }}
            >
              Save Plan
            </Button>
          </div>
        )}
      </Modal>

      <Modal open={Boolean(refundTarget)} onClose={() => setRefundTarget(null)} title="Transaction Refund / Credit Note">
        {refundTarget && (
          <div className="space-y-3 text-xs">
            <p className="font-bold">{refundTarget.txn.companyName} — ₹{refundTarget.txn.totalInr}</p>
            <Input label="Reason" value={refundReason} onChange={(e) => setRefundReason(e.target.value)} placeholder="Enter finance reason..." />
            <div className="flex gap-2">
              <Button
                className="flex-1"
                variant={refundTarget.action === 'approve_refund' ? 'danger' : 'primary'}
                onClick={async () => {
                  await adminService.updateTransactionRefund(
                    refundTarget.txn.id,
                    refundTarget.action,
                    refundReason.trim() || 'Finance admin action'
                  );
                  setRefundTarget(null);
                  showToast('Transaction updated', 'success');
                  void load();
                }}
              >
                Confirm {refundTarget.action.replace('_', ' ')}
              </Button>
              <Button
                variant="outline"
                onClick={async () => {
                  await adminService.updateTransactionRefund(
                    refundTarget.txn.id,
                    'reject_refund',
                    refundReason.trim() || 'Refund rejected by finance'
                  );
                  setRefundTarget(null);
                  showToast('Refund rejected', 'info');
                  void load();
                }}
              >
                Reject Refund
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={Boolean(invoiceTxn)} onClose={() => setInvoiceTxn(null)} title="Admin GST Tax Invoice">
        {invoiceTxn && (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-[var(--border)] bg-white p-4 text-slate-900 space-y-1.5">
              <p className="text-sm font-extrabold">Invoice #{invoiceTxn.id}</p>
              <p>Company: {invoiceTxn.companyName} (GSTIN: {invoiceTxn.gstin || 'N/A'})</p>
              <p>Plan: {invoiceTxn.planName}</p>
              <p>Base: ₹{invoiceTxn.amountInr} · CGST: ₹{invoiceTxn.cgst} · SGST: ₹{invoiceTxn.sgst} · IGST: ₹{invoiceTxn.igst}</p>
              <p className="font-bold pt-1 border-t">Total: ₹{invoiceTxn.totalInr}</p>
            </div>
            <Button onClick={() => window.print()} className="w-full">
              <Printer className="h-4 w-4" /> Print Invoice
            </Button>
          </div>
        )}
      </Modal>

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
  const [isInternal, setIsInternal] = useState(false);

  const load = async () => {
    const s = await adminService.getDashboardSnapshot();
    setTickets(s.tickets);
    if (activeTicket) {
      const updated = s.tickets.find((t) => t.id === activeTicket.id);
      if (updated) setActiveTicket(updated);
    }
  };

  useEffect(() => {
    document.title = 'Support & Fraud — JobzNext Admin';
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

      {activeTicket && (() => {
        const replies = (activeTicket as unknown as { replies?: { id?: string; authorEmail?: string; body?: string; isInternal?: boolean; at?: string }[] }).replies || [];
        return (
          <Card className="border-2 border-[#0052CC] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold">Ticket: {activeTicket.subject}</h2>
                <p className="text-[11px] text-[var(--muted)]">{activeTicket.email} · Category: {activeTicket.category}</p>
              </div>
              <div className="flex items-center gap-2">
                {activeTicket.category === 'fraud_report' && (
                  <Link to="/admin/moderation">
                    <Button size="sm" variant="danger">Open Moderation Queue →</Button>
                  </Link>
                )}
                <Select
                  value={activeTicket.status}
                  onChange={async (e) => {
                    await adminService.updateTicketAdmin(activeTicket.id, { status: e.target.value });
                    showToast('Ticket status updated', 'success');
                    void load();
                  }}
                  className="!w-36"
                >
                  <option value="open">open</option>
                  <option value="in_progress">in_progress</option>
                  <option value="resolved">resolved</option>
                  <option value="closed">closed</option>
                </Select>
                <Button size="sm" variant="ghost" onClick={() => setActiveTicket(null)}>Close</Button>
              </div>
            </div>
            <p className="text-xs rounded-lg bg-[var(--surface-muted)] p-3">{activeTicket.description}</p>
            {replies.length > 0 && (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {replies.map((r, idx) => (
                  <div
                    key={r.id || idx}
                    className={`rounded-lg border p-2.5 text-xs ${
                      r.isInternal ? 'border-amber-300 bg-amber-50/60 dark:bg-amber-950/20' : 'border-[var(--border)]'
                    }`}
                  >
                    <div className="flex justify-between text-[11px] text-[var(--muted)]">
                      <span><strong>{r.authorEmail || 'Admin'}</strong> {r.isInternal ? '(Internal Note)' : ''}</span>
                      <span>{r.at ? new Date(r.at).toLocaleString() : ''}</span>
                    </div>
                    <p className="mt-1">{r.body}</p>
                  </div>
                ))}
              </div>
            )}
            <div className="flex flex-wrap items-end gap-2">
              <div className="flex-1 min-w-[240px]">
                <Input
                  label="Reply / Internal Note"
                  placeholder="Write official response or internal note..."
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                />
              </div>
              <label className="flex items-center gap-1.5 text-xs font-semibold pb-2">
                <input type="checkbox" checked={isInternal} onChange={(e) => setIsInternal(e.target.checked)} />
                Internal Note
              </label>
              <Button
                size="sm"
                onClick={async () => {
                  if (!replyText.trim()) return;
                  await adminService.replyTicket(activeTicket.id, replyText, isInternal);
                  setReplyText('');
                  showToast(isInternal ? 'Internal note added' : 'Reply sent', 'success');
                  void load();
                }}
              >
                Send
              </Button>
            </div>
          </Card>
        );
      })()}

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
  const [logPage, setLogPage] = useState(1);
  const [logTotalPages, setLogTotalPages] = useState(1);
  const [actorFilter, setActorFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [targetTypeFilter, setTargetTypeFilter] = useState('');
  const [selectedLog, setSelectedLog] = useState<AuditLogEntry | null>(null);
  const [settings, setSettings] = useState<Record<string, unknown> | null>(null);

  const loadLogs = async (targetPage = 1) => {
    const res = await adminService.listAuditLogs({
      actorEmail: actorFilter.trim() || undefined,
      action: actionFilter.trim() || undefined,
      targetType: targetTypeFilter || undefined,
      page: targetPage,
      limit: 25,
    });
    setLogs(res.items);
    setLogPage(res.page);
    setLogTotalPages(res.totalPages);
  };

  const load = async () => {
    const [s] = await Promise.all([adminService.getDashboardSnapshot(), loadLogs(1)]);
    setSettings(s.settings);
  };

  useEffect(() => {
    document.title = 'Settings & Audit Logs — JobzNext Admin';
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

      <Card className="p-4 flex flex-wrap items-end gap-3">
        <Input label="Actor Email" value={actorFilter} onChange={(e) => setActorFilter(e.target.value)} placeholder="admin@jobznext.com" className="!w-52" />
        <Input label="Action" value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} placeholder="VERIFY_COMPANY..." className="!w-44" />
        <Select label="Target Type" value={targetTypeFilter} onChange={(e) => setTargetTypeFilter(e.target.value)} className="!w-40">
          <option value="">All Types</option>
          <option value="user">user</option>
          <option value="company">company</option>
          <option value="job">job</option>
          <option value="resume">resume</option>
          <option value="billing">billing</option>
          <option value="cms">cms</option>
        </Select>
        <Button size="sm" onClick={() => void loadLogs(1)}>Filter Logs</Button>
      </Card>

      <DataTable
        data={logs}
        getSearchText={(l) => `${l.actorEmail} ${l.action} ${l.target}`}
        exportFilename="jobznext-audit-logs.csv"
        columns={[
          { key: 'at', header: 'Timestamp', render: (l) => <span className="font-mono text-[11px]">{new Date(l.at).toLocaleString()}</span> },
          { key: 'actor', header: 'Actor', render: (l) => `${l.actorEmail} (${l.actorRole})` },
          { key: 'action', header: 'Action', render: (l) => <Badge tone="info">{l.action}</Badge> },
          { key: 'target', header: 'Target', render: (l) => <span className="font-semibold">{l.target}</span> },
          {
            key: 'diff',
            header: 'Details',
            render: (l) => (
              <Button size="sm" variant="outline" onClick={() => setSelectedLog(l)}>
                <Eye className="h-3 w-3" /> Inspect
              </Button>
            ),
          },
        ]}
      />

      {logTotalPages > 1 && (
        <div className="flex items-center justify-center gap-3 text-xs">
          <Button size="sm" variant="outline" disabled={logPage <= 1} onClick={() => void loadLogs(logPage - 1)}>
            Previous
          </Button>
          <span className="font-semibold">Page {logPage} of {logTotalPages}</span>
          <Button size="sm" variant="outline" disabled={logPage >= logTotalPages} onClick={() => void loadLogs(logPage + 1)}>
            Next
          </Button>
        </div>
      )}

      <Modal open={Boolean(selectedLog)} onClose={() => setSelectedLog(null)} title="Audit Log Details">
        {selectedLog && (
          <div className="space-y-2 text-xs">
            <p><strong>Timestamp:</strong> {new Date(selectedLog.at).toLocaleString()}</p>
            <p><strong>Actor:</strong> {selectedLog.actorEmail} ({selectedLog.actorRole})</p>
            <p><strong>Action:</strong> {selectedLog.action}</p>
            <p><strong>Target:</strong> {selectedLog.target}</p>
            <div className="rounded-lg border border-[var(--border)] p-2.5">
              <p className="font-bold">Before:</p>
              <p className="font-mono text-[11px]">{selectedLog.beforeSummary || 'N/A'}</p>
            </div>
            <div className="rounded-lg border border-[var(--border)] p-2.5">
              <p className="font-bold">After:</p>
              <p className="font-mono text-[11px]">{selectedLog.afterSummary || 'N/A'}</p>
            </div>
          </div>
        )}
      </Modal>

      <NotificationPreferencesCard />
    </div>
  );
}
