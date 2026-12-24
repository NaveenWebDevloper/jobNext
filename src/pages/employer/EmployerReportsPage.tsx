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
import { recruiterService, type RecruiterAnalytics } from '../../services/api';
import { useApp } from '../../store/AppContext';
import { Badge, Button, Card, Select, Skeleton } from '../../components/ui';
import { StatCard } from '../../components/cards/DomainCards';

export function EmployerReportsPage() {
  const { showToast } = useApp();
  const [days, setDays] = useState(30);
  const [analytics, setAnalytics] = useState<RecruiterAnalytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = 'Reports & Analytics — JobzNext Employer';
    setLoading(true);
    recruiterService
      .getAnalytics(days)
      .then(setAnalytics)
      .catch((err) => {
        showToast(err instanceof Error ? err.message : 'Failed to load analytics', 'danger');
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days]);

  const exportCsv = () => {
    if (!analytics) return;
    const rows = [
      'Job Title,District,Status,Views,Applications,Shortlisted,Interviews,Hired,Conversion %',
      ...analytics.jobPerformance.map(
        (j) =>
          `"${j.title.replace(/"/g, '""')}","${j.district}",${j.status},${j.views},${j.appliesCount},${j.shortlistedCount},${j.interviewCount},${j.hiredCount},${j.conversionRate}%`
      ),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `jobznext-hiring-report-${days}d.csv`;
    a.click();
  };

  if (loading) return <Skeleton className="h-72" />;

  const funnel = analytics?.funnel || {
    applied: 0,
    viewed: 0,
    shortlisted: 0,
    interview: 0,
    selected: 0,
    rejected: 0,
  };

  const funnelChartData = [
    { stage: 'Applied', count: funnel.applied },
    { stage: 'Viewed', count: funnel.viewed },
    { stage: 'Shortlisted', count: funnel.shortlisted },
    { stage: 'Interview', count: funnel.interview },
    { stage: 'Hired', count: funnel.selected },
    { stage: 'Rejected', count: funnel.rejected },
  ];

  const hireRate = funnel.applied > 0 ? Math.round((funnel.selected / funnel.applied) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-[var(--primary)]" /> Reports & Hiring Analytics
          </h1>
          <p className="text-xs text-[var(--muted)]">
            Live hiring funnel, per-job conversion metrics, and recruiter team activity.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={String(days)} onChange={(e) => setDays(Number(e.target.value))} className="!w-36">
            <option value="7">Last 7 Days</option>
            <option value="30">Last 30 Days</option>
            <option value="90">Last 90 Days</option>
          </Select>
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <Download className="h-3.5 w-3.5" /> Export Report CSV
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label="Total Applications" value={funnel.applied} subtext={`${funnel.shortlisted} shortlisted`} />
        <StatCard label="Interviews Scheduled" value={analytics?.totalInterviews || 0} subtext={`${funnel.selected} hired`} />
        <StatCard label="Avg Time to Shortlist" value={`${analytics?.avgTimeToShortlistDays ?? 0}d`} subtext="From application" />
        <StatCard label="Hire Conversion" value={`${hireRate}%`} subtext="Applied → Selected" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-7">
          <h2 className="mb-4 text-sm font-bold">Candidate Activity & Applications ({days}d)</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.dailySeries || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="views" fill="#94a3b8" radius={[4, 4, 0, 0]} name="Profile Views & Downloads" />
                <Bar dataKey="applies" fill="#275df5" radius={[4, 4, 0, 0]} name="Applications" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-5">
          <h2 className="mb-4 text-sm font-bold">Hiring Funnel Breakdown</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnelChartData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
                <YAxis dataKey="stage" type="category" tick={{ fontSize: 11 }} width={75} />
                <Tooltip />
                <Bar dataKey="count" fill="#275df5" radius={[0, 4, 4, 0]} name="Candidates" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card className="p-5 space-y-3">
        <h2 className="text-sm font-bold">Per-Job Performance</h2>
        {!analytics?.jobPerformance.length ? (
          <p className="text-xs text-[var(--muted)]">No jobs posted yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                  <th className="py-2 pr-3">Job Title</th>
                  <th className="py-2 pr-3">District</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Views</th>
                  <th className="py-2 pr-3">Applies</th>
                  <th className="py-2 pr-3">Shortlisted</th>
                  <th className="py-2 pr-3">Interviews</th>
                  <th className="py-2 pr-3">Hired</th>
                  <th className="py-2">Conv. %</th>
                </tr>
              </thead>
              <tbody>
                {analytics.jobPerformance.map((j) => (
                  <tr key={j.jobId} className="border-b border-[var(--border)]/60">
                    <td className="py-2.5 pr-3 font-semibold">{j.title}</td>
                    <td className="py-2.5 pr-3 text-[var(--muted)]">{j.district}</td>
                    <td className="py-2.5 pr-3">
                      <Badge tone={j.status === 'active' ? 'success' : 'neutral'}>{j.status}</Badge>
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums">{j.views}</td>
                    <td className="py-2.5 pr-3 tabular-nums font-semibold">{j.appliesCount}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{j.shortlistedCount}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{j.interviewCount}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{j.hiredCount}</td>
                    <td className="py-2.5 tabular-nums">{j.conversionRate}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {analytics && analytics.teamActivity.length > 0 && (
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-bold">Recruiter Team Activity</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {analytics.teamActivity.map((m) => (
              <div key={m.recruiterId} className="rounded-xl border border-[var(--border)] p-3 text-xs space-y-1">
                <p className="font-bold truncate">{m.recruiterId}</p>
                <p className="text-[var(--muted)]">
                  Views: {m.profileViews} · Resumes: {m.resumeDownloads} · Shortlists: {m.shortlists} · Interviews: {m.interviewsScheduled}
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

