import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  Calendar,
  ExternalLink,
  MapPin,
  Plane,
  ShieldAlert,
  ShieldCheck,
  Star,
} from 'lucide-react';
import type { BlogPost, Company, CompanyReview, GovtNotification, Job, WalkInEvent } from '../types';
import { companiesService, contentService, jobsService } from '../services/api';
import { useI18n } from '../i18n';
import { useApp } from '../store/AppContext';
import { AlertBox, Avatar, Badge, Button, Card, Chip, EmptyState, Input, Skeleton } from '../components/ui';
import { CompanyCard, JobCard } from '../components/cards/DomainCards';
import { PartnerAdShowcase } from '../components/PartnerAdShowcase';
import { PublicMotionItem } from '../components/PublicMotionItem';

export function WalkInsPage() {
  const { lang } = useI18n();
  const { showToast } = useApp();
  const [events, setEvents] = useState<WalkInEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterKind, setFilterKind] = useState<'all' | 'walk-in' | 'campus-drive' | 'job-fair'>('all');
  const [dayChip, setDayChip] = useState<'all' | 'today' | 'tomorrow' | 'weekend'>('all');

  useEffect(() => {
    document.title = 'Walk-ins & Campus Drives in AP & Telangana — JobzNext';
    contentService.getWalkIns().then((res) => {
      setEvents(res);
      setLoading(false);
    });
  }, []);

  const filtered = useMemo(() => {
    let list = events;
    if (filterKind !== 'all') list = list.filter((e) => e.type === filterKind);
    const istNow = new Date(Date.now() + 330 * 60 * 1000);
    const toYmd = (d: Date) => d.toISOString().slice(0, 10);
    const todayStr = toYmd(istNow);
    const tomorrowStr = toYmd(new Date(istNow.getTime() + 86400000));

    if (dayChip === 'today') {
      list = list.filter((e) => e.date === todayStr);
    } else if (dayChip === 'tomorrow') {
      list = list.filter((e) => e.date === tomorrowStr);
    } else if (dayChip === 'weekend') {
      list = list.filter((e) => {
        if (!e.date) return false;
        const day = new Date(e.date).getDay();
        return day === 0 || day === 6;
      });
    }
    return list;
  }, [events, filterKind, dayChip]);

  return (
    <div className="mx-auto max-w-[1160px] px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold sm:text-3xl">Walk-ins, Campus Drives & Job Fairs</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Direct interviews across Hyderabad, Vijayawada, Visakhapatnam, Warangal, Tirupati, Guntur & Sri City.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all', label: 'All Dates' },
          { id: 'today', label: 'Today' },
          { id: 'tomorrow', label: 'Tomorrow' },
          { id: 'weekend', label: 'This Weekend' },
        ].map((d) => (
          <Chip key={d.id} label={d.label} active={dayChip === d.id} onClick={() => setDayChip(d.id as typeof dayChip)} />
        ))}
        <span className="mx-1 text-[var(--border)]">|</span>
        {[
          { id: 'all', label: 'All Types' },
          { id: 'walk-in', label: 'Walk-ins' },
          { id: 'campus-drive', label: 'Campus Drives' },
          { id: 'job-fair', label: 'Virtual & District Job Fairs' },
        ].map((k) => (
          <Chip key={k.id} label={k.label} active={filterKind === k.id} onClick={() => setFilterKind(k.id as typeof filterKind)} />
        ))}
      </div>

      <PartnerAdShowcase variant="inline" />

      {loading ? (
        <Skeleton className="h-64" />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {filtered.map((w, index) => (
            <PublicMotionItem key={w.id} index={index} className="h-full">
              <Card className="h-full p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <Badge tone={w.type === 'campus-drive' ? 'info' : 'warning'}>{w.type}</Badge>
                    <span className="font-bold tabular-nums">{w.date}</span>
                  </div>
                  <h2 className="mt-2.5 text-base font-bold">{lang === 'te' ? w.titleTe : w.title}</h2>
                  <p className="mt-1 text-xs font-semibold text-[var(--primary)]">{w.companyName}</p>
                  <p className="mt-2 text-xs text-[var(--muted)] flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> {w.venue}
                  </p>
                  <p className="mt-1 text-xs text-[var(--muted)] flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" /> {w.time} · {w.salaryRange}
                  </p>
                  <p className="mt-2 text-xs">Roles: {(w.roles || []).join(' · ')}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-[var(--border)] flex justify-between items-center">
                  <span className="text-[11px] text-[var(--success)] font-semibold">Free Entry</span>
                  <Button size="sm" variant="soft" onClick={() => showToast(`Walk-in pass saved for ${w.title}`, 'success')}>
                    Get Free Pass
                  </Button>
                </div>
              </Card>
            </PublicMotionItem>
          ))}
        </div>
      )}
    </div>
  );
}

export function GovtJobsPage() {
  const { lang } = useI18n();
  const { showToast } = useApp();
  const [list, setList] = useState<GovtNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<string>('Latest');

  useEffect(() => {
    document.title = 'Government Jobs & APPSC / TSPSC Notifications — JobzNext';
    contentService.getGovtNotifications().then((res) => {
      setList(res);
      setLoading(false);
    });
  }, []);

  const cats = ['Latest', 'State', 'Central', 'Banking', 'Railway', 'Police', 'Teaching', 'PSU'];
  const filtered = tab === 'Latest' ? list : list.filter((g) => g.category === tab);

  return (
    <div className="mx-auto max-w-[1160px] px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold sm:text-3xl">Government Jobs, Results & Admit Cards</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          APPSC, TSPSC, South Central Railway, IBPS Banking, State Police, DSC Teaching, and PSU notifications.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {cats.map((c) => (
          <Chip key={c} label={c} active={tab === c} onClick={() => setTab(c)} />
        ))}
      </div>

      <PartnerAdShowcase variant="inline" />

      {loading ? (
        <Skeleton className="h-64" />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((g, index) => (
            <PublicMotionItem key={g.id} index={index} className="h-full">
              <Card className="h-full p-5 flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge tone="success">{g.category}</Badge>
                      <Badge tone="info">{g.updateType}</Badge>
                    </div>
                    <Badge tone="danger">Last Date: {g.lastDate}</Badge>
                  </div>
                  <h2 className="mt-2.5 text-base font-bold">{lang === 'te' ? g.titleTe : g.title}</h2>
                  <p className="mt-1 text-xs font-semibold text-[var(--primary)]">
                    {g.department} · {g.stateScope} · {g.vacancies} vacancies
                  </p>
                  <p className="mt-1 text-xs text-[var(--muted)]">Qualification: {g.qualification}</p>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">{g.summary}</p>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                  <Button variant="soft" size="sm" onClick={() => showToast(`Alert set for ${g.department} updates`, 'success')}>
                    Notify me
                  </Button>
                  <a href={g.officialUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)] hover:underline">
                    Official Portal <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </Card>
            </PublicMotionItem>
          ))}
        </div>
      )}
    </div>
  );
}

export function OverseasJobsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  useEffect(() => {
    document.title = 'Overseas Jobs & MEA Safety Guide — JobzNext';
    jobsService.searchJobs({ overseasOnly: true, limit: 24 }).then((r) => setJobs(r.items));
  }, []);

  return (
    <div className="mx-auto max-w-[1160px] px-4 py-8 space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]">
          <Plane className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold">MEA-Verified Overseas Jobs</h1>
          <p className="text-sm text-[var(--muted)]">Gulf, Singapore & European openings with mandatory MEA Licence verification.</p>
        </div>
      </div>

      <AlertBox tone="danger" title="Important Overseas Safety Checklist">
        <ul className="list-disc pl-4 space-y-1 mt-1">
          <li>Only apply through Recruiting Agents carrying a valid MEA Licence Number (verify at emigrate.gov.in).</li>
          <li>Never hand over your original passport or pay cash without an official government-capped receipt.</li>
          <li>Never travel on a Tourist/Visit visa for employment. Always insist on a proper Employment Visa.</li>
        </ul>
      </AlertBox>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {jobs.map((j, index) => (
          <PublicMotionItem key={j.id} index={index}>
            <JobCard job={j} />
          </PublicMotionItem>
        ))}
      </div>
    </div>
  );
}

export function CompaniesDirectoryPage() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [q, setQ] = useState('');
  useEffect(() => {
    document.title = 'Verified Companies Directory — JobzNext';
    companiesService.listCompanies().then(setCompanies);
  }, []);

  const filtered = companies.filter((c) => c.name.toLowerCase().includes(q.toLowerCase()) || c.district.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="mx-auto max-w-[1160px] px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">Employers & Companies ({filtered.length})</h1>
          <p className="text-sm text-[var(--muted)]">Explore verified companies, reviews, salary insights, and active openings.</p>
        </div>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search company or district..." className="!w-72" />
      </div>
      <PartnerAdShowcase variant="inline" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {filtered.map((c, index) => (
          <PublicMotionItem key={c.id} index={index} className="flex justify-center">
            <CompanyCard company={c} />
          </PublicMotionItem>
        ))}
      </div>
    </div>
  );
}

export function CompanyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { showToast } = useApp();
  const [company, setCompany] = useState<Company | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [reviews, setReviews] = useState<CompanyReview[]>([]);
  const [authorName, setAuthorName] = useState('');
  const [pros, setPros] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);

  const load = async () => {
    if (!id) return;
    try {
      const res = await companiesService.getCompanyById(id);
      setCompany(res.company);
      setJobs(res.jobs);
      setReviews(res.reviews);
      setLoadFailed(!res.company);
      if (res.company) document.title = `${res.company.name} Reviews & Jobs — JobzNext`;
    } catch {
      setLoadFailed(true);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (loadFailed) {
    return (
      <div className="mx-auto max-w-4xl p-8">
        <EmptyState title="Company not found" description="This company profile may have been removed." />
      </div>
    );
  }
  if (!company) return <div className="mx-auto max-w-4xl p-8"><Skeleton className="h-48" /></div>;

  return (
    <div className="mx-auto max-w-[1120px] px-4 py-8 space-y-6">
      <Card className="p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar initials={company.logoInitials} color={company.logoColor} size="lg" src={company.logoUrl} alt={company.name} shape="logo" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold">{company.name}</h1>
              {company.verified && <Badge tone="success"><ShieldCheck className="h-3.5 w-3.5" /> Verified</Badge>}
              {company.womenSafeWorkplace && <Badge tone="primary">Women-Safe Workplace</Badge>}
            </div>
            <p className="mt-1 text-xs text-[var(--muted)]">
              {company.address} · Size: {company.size} · Trust Score {company.trustScore}/100 · ★ {company.rating}
            </p>
            {company.description && (
              <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[var(--muted)]">{company.description}</p>
            )}
          </div>
        </div>
        {company.website && (
          <a
            href={company.website}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0"
          >
            <Button variant="primary" size="sm">
              Visit Official Website <ExternalLink className="h-3.5 w-3.5" />
            </Button>
          </a>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-lg font-bold">Open Positions ({jobs.length})</h2>
          {jobs.map((j, index) => (
            <PublicMotionItem key={j.id} index={index}>
              <JobCard job={j} />
            </PublicMotionItem>
          ))}
        </div>
        <div className="lg:col-span-5 space-y-4">
          <h2 className="text-lg font-bold">Employee Reviews & Insights</h2>
          {reviews.map((r, index) => (
            <PublicMotionItem key={r.id} index={index}>
              <Card className="p-4 text-xs space-y-1">
                <div className="flex items-center justify-between font-bold">
                  <span>{r.authorName} · {r.role}</span>
                  <span className="inline-flex items-center gap-1 text-amber-500"><Star className="h-3.5 w-3.5 fill-current" /> {r.rating}</span>
                </div>
                <p className="text-[var(--text)]"><strong>Pros:</strong> {r.pros}</p>
                <p className="text-[var(--muted)]"><strong>Cons:</strong> {r.cons}</p>
              </Card>
            </PublicMotionItem>
          ))}
          <Card className="p-4 space-y-3">
            <h3 className="text-sm font-bold">Write a Review</h3>
            <Input label="Your Name" value={authorName} onChange={(e) => setAuthorName(e.target.value)} placeholder="e.g. Suresh P." />
            <Input label="Pros / Experience" value={pros} onChange={(e) => setPros(e.target.value)} placeholder="Timely salary, supportive team..." />
            <Button
              size="sm"
              onClick={async () => {
                if (!pros.trim()) return;
                await companiesService.submitReview({
                  companyId: company.id,
                  authorName: authorName || 'Anonymous Employee',
                  role: 'Team Member',
                  rating: 4.5,
                  pros,
                  cons: 'None shared',
                });
                setPros('');
                showToast('Review submitted!', 'success');
                load();
              }}
            >
              Submit Review
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}

export function BlogPage() {
  const [searchParams] = useSearchParams();
  const [blogs, setBlogs] = useState<BlogPost[]>([]);
  const [email, setEmail] = useState('');
  const { showToast } = useApp();

  useEffect(() => {
    document.title = 'Career Blog & AP/TS Hiring Insights — JobzNext';
    contentService.getPrepareData().then((r) => setBlogs(r.blogs));
  }, []);

  const selectedId = searchParams.get('post');
  const activePost = blogs.find((b) => b.id === selectedId);

  return (
    <div className="mx-auto max-w-[1120px] px-4 py-8 space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold sm:text-3xl">JobzNext Career Blog</h1>
        <p className="text-sm text-[var(--muted)]">Hiring trends, ITI & fresher guides, and safety advisories in English & Telugu.</p>
      </div>

      {activePost && (
        <Card className="p-6 space-y-3 border-[var(--primary)]">
          <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
            <BookOpen className="h-4 w-4 text-[var(--primary)]" />
            <span>{activePost.category}</span>
            <span>·</span>
            <span>{activePost.author}</span>
            <span>·</span>
            <span>{activePost.publishedAt}</span>
          </div>
          <h2 className="text-xl font-extrabold">{activePost.title}</h2>
          <p className="text-sm font-semibold text-[var(--muted)]">{activePost.titleTe}</p>
          <p className="text-sm leading-relaxed">{activePost.content}</p>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {blogs.map((b, index) => (
          <PublicMotionItem key={b.id} index={index} className="h-full">
            <Card className="h-full p-5 flex flex-col justify-between">
              <div>
                <p className="text-xs text-[var(--muted)]">{b.category} · {b.readTimeMin} min read</p>
                <h3 className="mt-2 text-base font-bold">{b.title}</h3>
                <p className="mt-1 text-xs text-[var(--muted)]">{b.excerpt}</p>
              </div>
              <Link to={`/blog?post=${b.id}`} className="mt-4 text-xs font-semibold text-[var(--primary)] hover:underline">
                Read article →
              </Link>
            </Card>
          </PublicMotionItem>
        ))}
      </div>

      <Card className="p-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center bg-[var(--primary-soft)]">
        <div>
          <h2 className="text-base font-bold">Weekly AP & Telangana Jobs Newsletter</h2>
          <p className="text-xs text-[var(--muted)]">Get curated walk-ins and government job alerts in your inbox.</p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setEmail('');
            showToast('Subscribed to JobzNext weekly digest!', 'success');
          }}
          className="flex gap-2"
        >
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required className="!w-56" />
          <Button type="submit" size="sm">Subscribe</Button>
        </form>
      </Card>
    </div>
  );
}
