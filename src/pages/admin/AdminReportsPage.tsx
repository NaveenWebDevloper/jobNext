import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Download } from 'lucide-react';
import { adminService } from '../../services/api';
import { useApp } from '../../store/AppContext';
import { Button, Card, Select, Skeleton } from '../../components/ui';
import { StatCard } from '../../components/cards/DomainCards';

export function AdminReportsPage() {
  const { showToast, featureFlags } = useApp();
  const [days, setDays] = useState(30);
  const [report, setReport] = useState<Awaited<ReturnType<typeof adminService.getReports>> | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = 'Platform Reports — JobzNext Admin';
    setLoading(true);
    adminService
      .getReports(days)
      .then(setReport)
      .catch((err) => showToast(err instanceof Error ? err.message : 'Failed to load reports', 'danger'))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days]);

  const exportCsv = () => {
    if (!report) return;
    const rows = [
      'District,Jobs,Job Seekers',
      ...report.districtBreakdown.map((d) => `"${d.district}",${d.jobs},${d.seekers}`),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `jobznext-platform-report-${days}d.csv`;
    a.click();
  };

  if (loading && !report) return <Skeleton className="h-72" />;
  if (!report) return null;

  const funnelData = [
    { stage: 'Applied', count: report.applicationFunnel.applied },
    { stage: 'Shortlisted', count: report.applicationFunnel.shortlisted },
    { stage: 'Interview', count: report.applicationFunnel.interview },
    { stage: 'Selected', count: report.applicationFunnel.selected },
    { stage: 'Rejected', count: report.applicationFunnel.rejected },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-[#0052CC]" /> Platform Reports & Analytics
          </h1>
          <p className="text-xs text-[var(--muted)]">Revenue, GST, District Hiring Density, Funnel & Support SLAs</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={String(days)} onChange={(e) => setDays(Number(e.target.value))} className="!w-36">
            <option value="7">Last 7 Days</option>
            <option value="30">Last 30 Days</option>
            <option value="90">Last 90 Days</option>
            <option value="365">Last 1 Year</option>
          </Select>
          <Button size="sm" variant="outline" onClick={exportCsv}>
            <Download className="h-3.5 w-3.5" /> Export CSV
          </Button>
        </div>
      </div>

      <div className={`grid grid-cols-2 gap-4 ${featureFlags.paidPlans ? 'sm:grid-cols-4' : 'sm:grid-cols-1'}`}>
        {featureFlags.paidPlans && (
          <>
            <StatCard label="Paid Revenue" value={`₹${report.revenueSummary.paidTotalInr.toLocaleString('en-IN')}`} subtext={`${report.revenueSummary.paidCount} transactions`} />
            <StatCard label="GST Collected" value={`₹${report.revenueSummary.gstCollectedInr.toLocaleString('en-IN')}`} subtext="CGST + SGST + IGST" />
            <StatCard label="Refunds / Credit Notes" value={`₹${report.revenueSummary.refundedTotalInr.toLocaleString('en-IN')}`} subtext={`${report.revenueSummary.refundedCount} cases`} />
          </>
        )}
        <StatCard label="Support & Fraud" value={report.supportSummary.total} subtext={`${report.supportSummary.open} open · ${report.supportSummary.fraudReports} fraud`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-bold">Top Districts (Jobs vs Seekers)</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.districtBreakdown.slice(0, 10)}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="district" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="jobs" fill="#0052CC" name="Jobs" radius={[4, 4, 0, 0]} />
                <Bar dataKey="seekers" fill="#10b981" name="Seekers" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 text-sm font-bold">Application Funnel ({days}d)</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnelData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="stage" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#0052CC" name="Applications" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  );
}

