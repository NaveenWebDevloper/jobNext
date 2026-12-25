import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, HelpCircle, Mail, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { Job } from '../types';
import { contentService, jobsService } from '../services/api';
import { useApp } from '../store/AppContext';
import { AlertBox, Button, Card, Input } from '../components/ui';
import { JobCard } from '../components/cards/DomainCards';

export function ForEmployersLandingPage() {
  const { featureFlags } = useApp();
  useEffect(() => {
    document.title = 'For Employers — Hire Across AP & Telangana | JobzNext';
  }, []);

  return (
    <div className="mx-auto max-w-[1120px] px-4 py-12 space-y-12">
      <div className="rounded-3xl border border-[var(--border)] bg-gradient-to-br from-[var(--lavender-from)] to-[var(--lavender-to)] p-8 sm:p-12 text-center">
        <h1 className="text-3xl font-extrabold sm:text-4xl">Hire Verified Talent Across 59 AP & Telangana Districts</h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm text-[var(--muted)] sm:text-base">
          From HITEC City software engineers to Sri City ITI fitters, nurses, drivers, and retail associates — post jobs 100% free.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/login?mode=register">
            <Button size="lg">Post Your First Job Free</Button>
          </Link>
          {featureFlags.paidPlans && (
            <Link to="/pricing">
              <Button variant="outline" size="lg">View Hiring Plans</Button>
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {[
          { title: 'Blue-Collar & White-Collar Reach', desc: 'Bilingual Telugu & English job posts reach urban, semi-urban, and rural mandals.' },
          { title: 'GST/CIN Verified Trust Badge', desc: 'Boost applicant confidence by 3x with verified employer status and transparent pay.' },
          { title: 'Built-in ATS Kanban & Walk-ins', desc: 'Screen candidates, schedule interviews, and host walk-in drives from one dashboard.' },
        ].map((f) => (
          <Card key={f.title} className="p-6">
            <CheckCircle2 className="h-5 w-5 text-[var(--primary)]" />
            <h2 className="mt-3 text-base font-bold">{f.title}</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--muted)]">{f.desc}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function PricingPage() {
  const { featureFlags } = useApp();
  useEffect(() => {
    document.title = 'Pricing & Employer Plans — JobzNext';
  }, []);

  if (!featureFlags.paidPlans) {
    return (
      <div className="mx-auto max-w-[820px] px-4 py-14">
        <Card className="p-8 sm:p-10 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--success-soft)] text-[var(--success)]">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text)]">
            JobzNext is 100% Free for Everyone
          </h1>
          <p className="mx-auto max-w-xl text-sm text-[var(--muted)]">
            Job seekers and verified employers can currently post unlimited jobs, search Resdex candidates, download resumes, and schedule interviews at zero cost.
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <Link to="/login?mode=register">
              <Button size="lg">Create Free Account</Button>
            </Link>
            <Link to="/jobs">
              <Button variant="outline" size="lg">Explore Jobs</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1120px] px-4 py-12 space-y-8">
      <div className="text-center">
        <h1 className="text-3xl font-extrabold">Simple, Transparent Employer Pricing</h1>
        <p className="mt-2 text-sm text-[var(--muted)]">Job seekers always use JobzNext 100% free. Employers pay only for promoted reach & resume unlocks.</p>
      </div>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {[
          { name: 'Free Starter', price: '₹0', points: ['Up to 3 active jobs', 'Basic screening questions', 'Email & in-app alerts'] },
          { name: 'Growth Regional', price: '₹4,999 / mo', points: ['15 active jobs', '100 Resume Database unlocks', 'Featured district boost & Walk-in listing'] },
          { name: 'Enterprise & Agency', price: '₹14,999 / mo', points: ['Unlimited jobs', '500 Resume unlocks', 'Multi-client agency switcher & GST invoicing'] },
        ].map((p) => (
          <Card key={p.name} className="p-6 flex flex-col justify-between">
            <div>
              <h2 className="text-lg font-bold">{p.name}</h2>
              <p className="mt-2 text-3xl font-extrabold text-[var(--primary)] tabular-nums">{p.price}</p>
              <ul className="mt-4 space-y-2 text-xs text-[var(--text)]">
                {p.points.map((pt) => (
                  <li key={pt} className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[var(--success)] shrink-0" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
            <Link to="/employer/billing" className="mt-6">
              <Button className="w-full" variant={p.name.includes('Growth') ? 'primary' : 'outline'}>
                Select {p.name}
              </Button>
            </Link>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function SeoLandingPage({
  title,
  description,
  district,
  sector,
  fresher,
}: {
  title: string;
  description: string;
  district?: string;
  sector?: string;
  fresher?: boolean;
}) {
  const [jobs, setJobs] = useState<Job[]>([]);
  useEffect(() => {
    document.title = `${title} — JobzNext`;
    jobsService
      .searchJobs({
        district,
        sector: sector as Job['sector'] | undefined,
        fresherFriendly: fresher,
        limit: 8,
      })
      .then((r) => setJobs(r.items));
  }, [title, district, sector, fresher]);

  return (
    <div className="mx-auto max-w-[1120px] px-4 py-8 space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>
        <p className="mt-2 text-sm text-[var(--muted)]">{description}</p>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {jobs.map((j) => (
          <JobCard key={j.id} job={j} />
        ))}
      </div>
      <Card className="p-6 space-y-3">
        <h2 className="text-base font-bold">Frequently Asked Questions</h2>
        <div className="space-y-2 text-xs text-[var(--muted)]">
          <p><strong className="text-[var(--text)]">Are there any registration fees?</strong> No. JobzNext is 100% free for job seekers.</p>
          <p><strong className="text-[var(--text)]">Can I apply in Telugu?</strong> Yes, switch to తెలుగు in the top header anytime and build a bilingual resume.</p>
        </div>
        <div className="flex flex-wrap gap-3 pt-2 text-xs font-semibold text-[var(--primary)]">
          <Link to="/jobs-in-hyderabad">Jobs in Hyderabad</Link>
          <Link to="/software-jobs-in-vijayawada">Software Jobs in Vijayawada</Link>
          <Link to="/government-jobs-telangana">Government Jobs Telangana</Link>
          <Link to="/electrician-jobs-in-guntur">Electrician Jobs in Guntur</Link>
          <Link to="/10th-pass-jobs-in-andhra-pradesh">10th Pass Jobs in AP</Link>
        </div>
      </Card>
    </div>
  );
}

export function HelpCentrePage() {
  const [query, setQuery] = useState('');
  const faqs = [
    { q: 'How do I apply to a job in 2 taps?', a: 'Complete your Quick Profile or upload a resume once, then click Apply Now on any job page.' },
    { q: 'An employer asked me for a ₹500 registration or uniform fee. What should I do?', a: 'Never pay money! Click Report Job or use our AI Job Scam Checker immediately.' },
    { q: 'How do employers get the Verified Badge?', a: 'Upload GSTIN, CIN, or PAN in Employer → Company & Team. Our team verifies within 24 hours.' },
    { q: 'How do I switch the interface to Telugu?', a: 'Click the తెలుగు button in the top navigation bar at any time.' },
  ].filter((f) => f.q.toLowerCase().includes(query.toLowerCase()) || f.a.toLowerCase().includes(query.toLowerCase()));

  useEffect(() => {
    document.title = 'Help Centre — JobzNext';
  }, []);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 space-y-6">
      <div className="flex items-center gap-2">
        <HelpCircle className="h-6 w-6 text-[var(--primary)]" />
        <h1 className="text-2xl font-extrabold">Help Centre</h1>
      </div>
      <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search help topics (fees, verification, Telugu, OTP)..." />
      <div className="space-y-3">
        {faqs.map((f) => (
          <Card key={f.q} className="p-4">
            <h2 className="text-sm font-bold">{f.q}</h2>
            <p className="mt-1 text-xs text-[var(--muted)]">{f.a}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function ContactAndReportPage({ defaultCategory = 'support' }: { defaultCategory?: 'support' | 'grievance' | 'fraud_report' }) {
  const { showToast } = useApp();
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [desc, setDesc] = useState('');

  useEffect(() => {
    document.title = 'Contact, Grievance & Support — JobzNext';
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    await contentService.submitSupportTicket({
      email,
      category: defaultCategory,
      subject,
      description: desc,
    });
    setSubject('');
    setDesc('');
    showToast('Ticket submitted! Our team will respond within 24 hours.', 'success');
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 grid grid-cols-1 gap-6 md:grid-cols-12">
      <div className="md:col-span-5 space-y-4">
        <h1 className="text-2xl font-extrabold">Contact & Grievance Desk</h1>
        <p className="text-xs text-[var(--muted)]">
          Dedicated official desks for job seekers, recruiters, and DPDP compliance:
        </p>
        <Card className="p-4 space-y-2 text-xs">
          <p className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 text-[var(--primary)]" /> <strong>jobs@jobznext.com</strong> (Job seekers)</p>
          <p className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 text-[var(--primary)]" /> <strong>careers@jobznext.com</strong> (Career help)</p>
          <p className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 text-[var(--primary)]" /> <strong>recruiters@jobznext.com</strong> (Employers & HR)</p>
          <p className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 text-[var(--primary)]" /> <strong>support@jobznext.com</strong> (Support)</p>
          <p className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 text-[var(--primary)]" /> <strong>contact@jobznext.com</strong> (Corporate & Grievance Officer)</p>
        </Card>
      </div>
      <Card className="p-6 md:col-span-7">
        <form onSubmit={submit} className="space-y-4">
          <h2 className="text-base font-bold">Submit a Request or Report</h2>
          <Input label="Your Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <Input label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} required />
          <div>
            <label className="mb-1.5 block text-xs font-semibold">Details</label>
            <textarea rows={4} value={desc} onChange={(e) => setDesc(e.target.value)} className="w-full rounded-xl border border-[var(--border)] p-3 text-xs" required />
          </div>
          <Button type="submit">Submit</Button>
        </form>
      </Card>
    </div>
  );
}

export function TrustLegalPage({
  title,
  isLegal = true,
  summary,
}: {
  title: string;
  isLegal?: boolean;
  summary: string;
}) {
  useEffect(() => {
    document.title = `${title} — JobzNext`;
  }, [title]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 space-y-5">
      <div className="flex items-center gap-2">
        {title.toLowerCase().includes('fraud') ? (
          <ShieldAlert className="h-6 w-6 text-[var(--danger)]" />
        ) : (
          <ShieldCheck className="h-6 w-6 text-[var(--primary)]" />
        )}
        <h1 className="text-2xl font-extrabold">{title}</h1>
      </div>
      {isLegal && (
        <AlertBox tone="warning" title="Draft: Needs Legal Review">
          This policy template is provided as a working draft for JobzNext (jobznext.com) and requires formal legal sign-off before production launch.
        </AlertBox>
      )}
      <Card className="p-6 space-y-4 text-sm leading-relaxed text-[var(--text)]">
        <p>{summary}</p>
        <p className="text-xs text-[var(--muted)]">
          For DPDP data access, correction, erasure, or summons/law-enforcement notices, write to our Grievance Officer at contact@jobznext.com or support@jobznext.com. Employers on JobzNext are strictly prohibited from charging candidates any registration, interview, training, or security fee.
        </p>
      </Card>
    </div>
  );
}
