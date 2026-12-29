import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useGSAP } from '@gsap/react';
import { gsap } from 'gsap';
import { m, useReducedMotion } from 'framer-motion';
import {
  Award,
  BookOpen,
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Compass,
  FileText,
  Landmark,
  MapPin,
  Mic,
  Plane,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  X,
} from 'lucide-react';
import type {
  Application,
  BlogPost,
  CmsSectionConfig,
  Company,
  ContestOrSession,
  GovtNotification,
  Job,
  PromoBannerConfig,
  QuizTopic,
  WalkInEvent,
} from '../types';
import { ALL_DISTRICTS, AP_DISTRICTS, ROLE_EXPLORER_ITEMS, SECTORS, TS_DISTRICTS } from '../data/masters';
import {
  applicationsService,
  authService,
  companiesService,
  contentService,
  jobsService,
} from '../services/api';
import { computeJobMatch, computeProfileCompleteness, findNearestDistrict } from '../utils/domainLogic';
import { useI18n } from '../i18n';
import { useApp } from '../store/AppContext';
import { Avatar, Badge, Button, Card, Chip, ProgressBar, Skeleton } from '../components/ui';
import { Carousel } from '../components/ui/Carousel';
import { CompanyCard, JobCard, SectorTile } from '../components/cards/DomainCards';
import { PartnerAdShowcase } from '../components/PartnerAdShowcase';
import { PublicMotionItem } from '../components/PublicMotionItem';
import { Tooltip } from '../components/tour/Tooltip';
import { useTour } from '../components/tour/TourProvider';
import {
  AbstractResumeIllustration,
  AbstractRoleIllustration,
  HeroFloatingCardsIllustration,
} from '../components/Illustrations';

gsap.registerPlugin(useGSAP);

function splitGraphemes(text: string, locale: string) {
  if (typeof Intl.Segmenter === 'undefined') return Array.from(text);
  return Array.from(new Intl.Segmenter(locale, { granularity: 'grapheme' }).segment(text), ({ segment }) => segment);
}

function TypewriterSubheadline({
  text,
  locale,
  reduceMotion,
}: {
  text: string;
  locale: string;
  reduceMotion: boolean;
}) {
  const graphemes = useMemo(() => splitGraphemes(text, locale), [text, locale]);
  const [typedText, setTypedText] = useState('');

  useEffect(() => {
    if (reduceMotion) {
      setTypedText(text);
      return;
    }

    setTypedText('');
    let characterIndex = 0;
    let timeout = 0;

    const typeNextGrapheme = () => {
      characterIndex += 1;
      setTypedText(graphemes.slice(0, characterIndex).join(''));
      if (characterIndex < graphemes.length) {
        timeout = window.setTimeout(typeNextGrapheme, 24);
      }
    };

    timeout = window.setTimeout(typeNextGrapheme, 180);
    return () => window.clearTimeout(timeout);
  }, [graphemes, reduceMotion, text]);

  return (
    <p data-hero-subheadline className="mx-auto mt-3 max-w-2xl text-sm text-[var(--muted)] sm:text-base">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{typedText}</span>
      {!reduceMotion && typedText !== text && (
        <span
          aria-hidden="true"
          className="ml-0.5 inline-block h-4 translate-y-0.5 border-r-2 border-current align-middle animate-pulse"
        />
      )}
    </p>
  );
}

function AnimatedCounter({ target }: { target: number }) {
  const [val, setVal] = useState(() => Math.round(target * 0.92));
  useEffect(() => {
    let frame = 0;
    const steps = 8;
    const startVal = Math.round(target * 0.92);
    const timer = setInterval(() => {
      frame += 1;
      setVal(Math.round(startVal + ((target - startVal) * frame) / steps));
      if (frame >= steps) clearInterval(timer);
    }, 22);
    return () => clearInterval(timer);
  }, [target]);
  return <span className="tabular-nums">{val.toLocaleString('en-IN')}</span>;
}

export function HomePage() {
  const { t, lang } = useI18n();
  const { user, featureFlags, liteMode, showToast, refreshSession } = useApp();
  const { offerTourOnce } = useTour();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion() ?? false;
  const heroRef = useRef<HTMLElement>(null);
  const heroSubheadline = t('hero.subheadline');

  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState('');
  const [districtInput, setDistrictInput] = useState('');
  const [stripDismissed, setStripDismissed] = useState(false);

  const [jobs, setJobs] = useState<Job[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [sectorCounts, setSectorCounts] = useState<Record<string, number>>({});
  const [districtCounts, setDistrictCounts] = useState<Record<string, number>>({});
  const [walkIns, setWalkIns] = useState<WalkInEvent[]>([]);
  const [govtList, setGovtList] = useState<GovtNotification[]>([]);
  const [quizzes, setQuizzes] = useState<QuizTopic[]>([]);
  const [contestsSessions, setContestsSessions] = useState<ContestOrSession[]>([]);
  const [blogs, setBlogs] = useState<BlogPost[]>([]);
  const [cmsSections, setCmsSections] = useState<CmsSectionConfig[]>([]);
  const [banners, setBanners] = useState<PromoBannerConfig[]>([]);
  const [seekerApps, setSeekerApps] = useState<Application[]>([]);

  const [districtStateTab, setDistrictStateTab] = useState<'TS' | 'AP'>('TS');
  const [companyFilter, setCompanyFilter] = useState<'all' | 'it-software' | 'banking-finance' | 'manufacturing'>('all');
  const [roleTrackFilter, setRoleTrackFilter] = useState<string>('All');
  const [blogTab, setBlogTab] = useState<string>('All');
  const [listening, setListening] = useState(false);

  useEffect(() => {
    document.title = 'JobzNext — Jobs in Andhra Pradesh & Telangana | తెలుగు ఉద్యోగాలు';
    const tourTimer = setTimeout(() => {
      offerTourOnce('tour_public_welcome');
    }, 1200);
    let mounted = true;
    async function load() {
      setLoading(true);
      try {
        const [jobRes, compRes, sCounts, dCounts, walkRes, govtRes, prepRes, cmsRes] = await Promise.all([
          jobsService.searchJobs({ limit: 16 }),
          companiesService.listCompanies(),
          jobsService.getSectorCounts(),
          jobsService.getDistrictCounts(),
          contentService.getWalkIns(),
          contentService.getGovtNotifications(),
          contentService.getPrepareData(),
          contentService.getPublicConfig(),
        ]);
        if (!mounted) return;
        setJobs(jobRes.items);
        setCompanies(compRes);
        setSectorCounts(sCounts);
        setDistrictCounts(dCounts);
        setWalkIns(walkRes);
        setGovtList(govtRes);
        setQuizzes(prepRes.quizzes);
        setContestsSessions(prepRes.contestsSessions);
        setBlogs(prepRes.blogs);
        setCmsSections(cmsRes.cmsSections);
        setBanners(cmsRes.banners);
        if (user?.role === 'jobseeker') {
          const apps = await applicationsService.getSeekerApplications(user.id);
          if (mounted) setSeekerApps(apps);
        }
      } catch (err) {
        console.error('[HomePage] Failed to load data:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
      clearTimeout(tourTimer);
    };
  }, [user?.id, user?.role]);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const qs = new URLSearchParams();
    if (keyword.trim()) qs.set('q', keyword.trim());
    if (districtInput.trim()) qs.set('district', districtInput.trim());
    navigate(`/jobs${qs.toString() ? `?${qs.toString()}` : ''}`);
  };

  const startVoiceSearch = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast('Voice search is not supported in this browser. Type your keyword instead.', 'info');
      return;
    }
    try {
      const rec = new SpeechRec() as {
        lang: string;
        onresult: (e: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      rec.lang = lang === 'te' ? 'te-IN' : 'en-IN';
      setListening(true);
      rec.onresult = (event) => {
        const text = event.results?.[0]?.[0]?.transcript || '';
        setKeyword(text);
        setListening(false);
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const handleNearMe = () => {
    if (!navigator.geolocation) {
      navigate('/jobs?district=Hyderabad');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const nearest = findNearestDistrict(latitude, longitude);
        showToast(`Showing jobs near ${nearest.district}`, 'success');
        navigate(`/jobs?district=${encodeURIComponent(nearest.district)}`);
      },
      () => {
        showToast('Location permission unavailable — showing Hyderabad jobs.', 'info');
        navigate('/jobs?district=Hyderabad');
      },
      { timeout: 3500 }
    );
  };

  const handleToggleSave = async (jobId: string) => {
    if (!user) {
      showToast('Sign in to save jobs', 'info');
      navigate('/login');
      return;
    }
    const current = user.savedJobIds || [];
    const next = current.includes(jobId) ? current.filter((id) => id !== jobId) : [...current, jobId];
    await authService.updateUser(user.id, { savedJobIds: next });
    await refreshSession();
    showToast(current.includes(jobId) ? 'Removed from saved jobs' : 'Job saved', 'success');
  };

  const isSectionVisible = (id: string) => {
    const found = cmsSections.find((s) => s.id === id);
    return found ? found.visible : true;
  };
  const heroVisible = isSectionVisible('hero');

  const topStrip = banners.find((b) => b.placement === 'top_strip' && b.active);
  const heroSponsored = banners.find((b) => b.placement === 'hero_sponsored' && b.active);

  const filteredCompanies = useMemo(() => {
    if (companyFilter === 'all') return companies.slice(0, 12);
    return companies.filter((c) => c.sector === companyFilter).slice(0, 12);
  }, [companies, companyFilter]);

  const displayedDistricts = districtStateTab === 'TS' ? TS_DISTRICTS : AP_DISTRICTS;

  const filteredRoles = useMemo(() => {
    if (roleTrackFilter === 'All') return ROLE_EXPLORER_ITEMS;
    return ROLE_EXPLORER_ITEMS.filter((r) => r.track === roleTrackFilter);
  }, [roleTrackFilter]);

  const filteredBlogs = useMemo(() => {
    if (blogTab === 'All') return blogs.slice(0, 6);
    return blogs.filter((b) => b.category === blogTab).slice(0, 6);
  }, [blogs, blogTab]);

  const completeness = computeProfileCompleteness(user);

  const quickActions = [
    { label: t('quickActions.findJobs'), to: '/jobs', icon: Briefcase, bg: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400' },
    { label: t('quickActions.walkInsToday'), to: '/walk-ins', icon: CalendarClock, bg: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400' },
    { label: t('quickActions.govtJobs'), to: '/govt-jobs', icon: Landmark, bg: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400' },
    { label: t('quickActions.buildResume'), to: '/dashboard/profile?tab=resume', icon: FileText, bg: 'bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400' },
    { label: t('quickActions.testSkills'), to: '/prepare', icon: Award, bg: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400' },
    { label: t('quickActions.overseasJobs'), to: '/overseas', icon: Plane, bg: 'bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400' },
  ];

  useGSAP(
    () => {
      if (!heroVisible || prefersReducedMotion) return;

      const intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
      intro
        .fromTo(
          '[data-hero-heading]',
          { autoAlpha: 0, y: 20, filter: 'blur(8px)' },
          { autoAlpha: 1, y: 0, filter: 'blur(0px)', clearProps: 'filter', duration: 0.62 }
        )
        .fromTo(
          '[data-hero-subheadline]',
          { autoAlpha: 0, y: 14, filter: 'blur(8px)' },
          { autoAlpha: 1, y: 0, filter: 'blur(0px)', clearProps: 'filter', duration: 0.68 },
          '-=0.28'
        )
        .fromTo(
          '[data-hero-search]',
          { autoAlpha: 0, y: 18, filter: 'blur(6px)' },
          { autoAlpha: 1, y: 0, filter: 'blur(0px)', clearProps: 'filter', duration: 0.58 },
          '-=0.24'
        )
        .fromTo(
          '[data-hero-search-part]',
          { autoAlpha: 0, y: 9 },
          { autoAlpha: 1, y: 0, duration: 0.34, stagger: 0.07 },
          '-=0.2'
        )
        .fromTo(
          '[data-hero-chip]',
          { autoAlpha: 0, y: 10, filter: 'blur(3px)' },
          { autoAlpha: 1, y: 0, filter: 'blur(0px)', clearProps: 'filter', duration: 0.32, stagger: 0.05 },
          '-=0.12'
        )
        .fromTo(
          '[data-hero-floating]',
          { autoAlpha: 0, y: 18, scale: 0.98, filter: 'blur(5px)' },
          { autoAlpha: 1, y: 0, scale: 1, filter: 'blur(0px)', clearProps: 'filter', duration: 0.5 },
          '-=0.16'
        );
    },
    { scope: heroRef, dependencies: [heroVisible, lang, prefersReducedMotion], revertOnUpdate: true }
  );

  return (
    <div>
      {/* 1. Dismissible Promo Strip */}
      {topStrip && !stripDismissed && (
        <div
          className="border-b border-orange-200/70 px-4 py-2 dark:border-orange-900/40"
          style={{ background: 'linear-gradient(90deg, var(--peach-from) 0%, var(--peach-to) 100%)' }}
        >
          <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3">
            <div className="flex flex-1 flex-wrap items-center justify-center gap-3 text-center">
              <span className="inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-[#FF7A00] to-[#DC1E00] px-2 py-0.5 text-[10px] font-bold text-white">
                DRIVE’26
              </span>
              <p className="text-xs font-semibold text-[var(--text)]">
                {lang === 'te' ? topStrip.titleTe || topStrip.titleEn : topStrip.titleEn}
              </p>
              {/^https?:\/\//i.test(topStrip.ctaLink) ? (
                <a href={topStrip.ctaLink} target="_blank" rel="noopener noreferrer">
                  <Button size="sm" className="!py-1 !px-3 !min-h-[28px] !text-[11px]">
                    {lang === 'te'
                      ? topStrip.ctaTextTe || topStrip.ctaLabel || 'Explore'
                      : topStrip.ctaTextEn || topStrip.ctaLabel || 'Explore'}
                  </Button>
                </a>
              ) : (
                <Link to={topStrip.ctaLink}>
                  <Button size="sm" className="!py-1 !px-3 !min-h-[28px] !text-[11px]">
                    {lang === 'te'
                      ? topStrip.ctaTextTe || topStrip.ctaLabel || 'Explore'
                      : topStrip.ctaTextEn || topStrip.ctaLabel || 'Explore'}
                  </Button>
                </Link>
              )}
            </div>
            <button
              type="button"
              onClick={() => setStripDismissed(true)}
              aria-label="Dismiss announcement"
              className="rounded-full p-1 text-[var(--muted)] hover:bg-black/5 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Logged-In Seeker Personalized Snapshot */}
      {user?.role === 'jobseeker' && (
        <section className="border-b border-[var(--border)] bg-[var(--surface)] py-8">
          <div className="mx-auto max-w-[1200px] px-4">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <Card className="p-5 lg:col-span-4">
                <div className="flex items-center gap-3.5">
                  <Avatar initials={user.avatarInitials} color={user.avatarColor} size="lg" src={user.profile?.photoUrl || user.avatarUrl} alt={user.name} />
                  <div className="min-w-0">
                    <p className="text-xs text-[var(--muted)]">Welcome back</p>
                    <h2 className="truncate text-lg font-bold text-[var(--text)]">{user.name}</h2>
                    <p className="truncate text-xs text-[var(--muted)]">{user.profile?.headline}</p>
                  </div>
                </div>
                <div className="mt-4">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--text)]">Profile completeness</span>
                    <span className="font-bold text-[var(--primary)] tabular-nums">{completeness.percent}%</span>
                  </div>
                  <ProgressBar value={completeness.percent} />
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link to="/dashboard/profile">
                    <Button size="sm">Complete profile</Button>
                  </Link>
                  <Link to="/dashboard/applications">
                    <Button variant="outline" size="sm">
                      Applications ({seekerApps.length})
                    </Button>
                  </Link>
                </div>
              </Card>

              <Card className="p-5 lg:col-span-8">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div>
                    <h2 className="text-base font-bold text-[var(--text)]">Recommended for your districts & skills</h2>
                    <p className="text-xs text-[var(--muted)]">
                      Preferred: {(user.profile?.preferredDistricts || ['Hyderabad']).join(', ')}
                    </p>
                  </div>
                  <Link to="/dashboard" className="text-xs font-semibold text-[var(--primary)] hover:underline">
                    Open full dashboard →
                  </Link>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {jobs.slice(0, 2).map((job) => {
                    const m = computeJobMatch(job, user.profile);
                    return (
                      <div key={job.id} className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <Link to={`/jobs/${job.id}`} className="text-sm font-bold text-[var(--text)] hover:text-[var(--primary)] line-clamp-1">
                            {lang === 'te' ? job.titleTe : job.title}
                          </Link>
                          <Badge tone="primary">{m.score}% match</Badge>
                        </div>
                        <p className="mt-1 text-xs text-[var(--muted)]">
                          {job.companyName} · {job.district}
                        </p>
                        <p className="mt-2 text-[11px] text-[var(--muted)]">
                          You match {m.matchedSkills} of {m.totalSkills} key skills
                        </p>
                      </div>
                    );
                  })}
                </div>
                {seekerApps.some((a) => a.interviewSlot) && (
                  <div className="mt-3 rounded-xl bg-[var(--primary-soft)] px-3.5 py-2.5 text-xs text-[var(--text)] flex items-center justify-between gap-2">
                    <span>
                      Upcoming Interview:{' '}
                      <strong>{seekerApps.find((a) => a.interviewSlot)?.jobTitle}</strong> on{' '}
                      {seekerApps.find((a) => a.interviewSlot)?.interviewSlot?.date}
                    </span>
                    <Link to="/dashboard/applications" className="font-semibold text-[var(--primary)] hover:underline">
                      Details
                    </Link>
                  </div>
                )}
              </Card>
            </div>
          </div>
        </section>
      )}

      {/* 2. Hero Section */}
      {heroVisible && (
        <section
          ref={heroRef}
          className="relative overflow-hidden border-b border-[var(--border)] py-12 md:py-16"
          style={{
            background:
              'radial-gradient(600px circle at 15% 10%, rgba(0, 82, 204, 0.08), transparent 60%), radial-gradient(560px circle at 85% 20%, rgba(255, 107, 0, 0.07), transparent 60%), linear-gradient(180deg, var(--surface) 0%, var(--bg) 100%)',
          }}
        >
          <div className="mx-auto max-w-[1160px] px-4 text-center">
            <h1
              data-hero-heading
              className="mx-auto max-w-3xl text-3xl font-extrabold tracking-tight text-[var(--text)] text-balance sm:text-4xl lg:text-[48px] lg:leading-[1.15]"
            >
              {t('hero.headline')}
            </h1>
            <TypewriterSubheadline text={heroSubheadline} locale={lang} reduceMotion={prefersReducedMotion} />

            {/* 3-Field Rounded Pill Search Bar */}
            <form
              data-hero-search
              data-tour="hero-search"
              onSubmit={handleHeroSearch}
              className="mx-auto mt-7 flex max-w-3xl flex-col gap-2 rounded-3xl border border-[var(--border)]/90 bg-[var(--surface)]/95 p-2 shadow-[0_14px_40px_-10px_rgba(15,23,42,0.12)] ring-1 ring-inset ring-white/70 dark:ring-white/5 backdrop-blur-sm transition-shadow duration-300 focus-within:border-[var(--primary)]/50 focus-within:shadow-[0_18px_44px_-10px_rgba(0,82,204,0.2)] sm:flex-row sm:items-center sm:rounded-full"
            >
              <div data-hero-search-part className="flex flex-1 items-center gap-2 px-3 py-1.5">
                <Search className="h-4 w-4 shrink-0 text-[var(--muted)]" />
                <m.input
                  type="text"
                  list="jobznext-skills-list"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder={t('hero.keywordPlaceholder')}
                  aria-label="Job title, skill, or trade"
                  className="w-full bg-transparent text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:outline-none"
                  whileFocus={prefersReducedMotion ? undefined : { scale: 1.01 }}
                  transition={{ duration: 0.18 }}
                />
                <Tooltip content="Speak in Telugu or English to fill job search" placement="bottom">
                  <button
                    type="button"
                    onClick={startVoiceSearch}
                    aria-label="Voice search in Telugu or English"
                    className={`rounded-full p-1.5 transition-colors cursor-pointer ${
                      listening ? 'bg-red-100 text-red-600' : 'text-[var(--muted)] hover:bg-[var(--surface-muted)]'
                    }`}
                  >
                    <Mic className="h-4 w-4" />
                  </button>
                </Tooltip>
              </div>

              <div className="hidden h-6 w-px bg-[var(--border)] sm:block" />

              <div data-hero-search-part className="flex flex-1 items-center gap-2 px-3 py-1.5">
                <MapPin className="h-4 w-4 shrink-0 text-[var(--muted)]" />
                <m.input
                  type="text"
                  list="jobznext-districts-list"
                  value={districtInput}
                  onChange={(e) => setDistrictInput(e.target.value)}
                  placeholder={t('hero.locationPlaceholder')}
                  aria-label="District or mandal"
                  className="w-full bg-transparent text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:outline-none"
                  whileFocus={prefersReducedMotion ? undefined : { scale: 1.01 }}
                  transition={{ duration: 0.18 }}
                />
              </div>

              <div data-hero-search-part className="w-full sm:w-auto">
                <m.div
                  whileHover={prefersReducedMotion ? undefined : { scale: 1.03 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                  transition={{ duration: 0.18 }}
                >
                  <Button type="submit" size="lg" className="w-full sm:w-auto sm:px-7">
                    {t('hero.searchCta')}
                  </Button>
                </m.div>
              </div>
            </form>

            <datalist id="jobznext-skills-list">
              <option value="React Developer" />
              <option value="Electrician" />
              <option value="ఎలక్ట్రీషియన్" />
              <option value="Staff Nurse" />
              <option value="ITI Fitter" />
              <option value="Telugu Voice Support" />
              <option value="Pharma QA" />
              <option value="Driver" />
              <option value="Tally Accounts" />
            </datalist>
            <datalist id="jobznext-districts-list">
              {ALL_DISTRICTS.map((d) => (
                <option key={d.id} value={lang === 'te' ? d.nameTe : d.nameEn} />
              ))}
            </datalist>

            {/* Quick Filter Chips */}
            <div data-tour="hero-chips" className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <span data-hero-chip className="inline-flex"><Chip label={t('hero.chips.fresher')} onClick={() => navigate('/jobs?fresher=1')} /></span>
              <span data-hero-chip className="inline-flex"><Chip label={t('hero.chips.experienced')} onClick={() => navigate('/jobs?exp=1-3')} /></span>
              <span data-hero-chip className="inline-flex"><Chip label={t('hero.chips.tenthIti')} onClick={() => navigate('/jobs?sector=it-software')} /></span>
              <span data-hero-chip className="inline-flex"><Chip label={t('hero.chips.womenReturning')} onClick={() => navigate('/jobs?women=1')} /></span>
              <span data-hero-chip className="inline-flex"><Chip label={t('hero.chips.wfh')} onClick={() => navigate('/jobs?wfh=1')} /></span>
              <span data-hero-chip className="inline-flex">
                <Chip label={t('hero.chips.nearMe')} onClick={handleNearMe} icon={<Compass className="h-3.5 w-3.5 text-[var(--primary)]" />} />
              </span>
            </div>

            {!liteMode && <div data-hero-floating><HeroFloatingCardsIllustration /></div>}
          </div>
        </section>
      )}

      {/* 3. "I want to..." Quick Action Cards + Trust Line */}
      {isSectionVisible('quick_actions') && (
        <section className="py-10">
          <div className="mx-auto max-w-[1160px] px-4">
            <h2 className="mb-5 text-center text-sm font-bold text-[var(--muted)]">{t('quickActions.heading')}</h2>
            <div data-tour="quick-actions" className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-3">
              {quickActions.map((qa, index) => {
                const Icon = qa.icon;
                return (
                  <PublicMotionItem key={qa.to} index={index}>
                    <Link
                      to={qa.to}
                      className="group flex max-w-full items-center justify-between gap-3 rounded-2xl border border-[var(--border)]/85 bg-[var(--surface)] px-4 py-3 shadow-[var(--shadow-card)] ring-1 ring-inset ring-white/60 dark:ring-white/[0.04] transition-all duration-250 ease-out hover:-translate-y-0.5 hover:border-[var(--primary)]/45 hover:shadow-[var(--shadow-card-hover)]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full shadow-xs transition-transform duration-300 group-hover:scale-110 ${qa.bg}`}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <span className="text-xs font-bold text-[var(--text)] transition-colors group-hover:text-[var(--primary)] sm:whitespace-nowrap sm:text-[13px]">
                          {qa.label}
                        </span>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--muted)] transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-[var(--primary)]" />
                    </Link>
                  </PublicMotionItem>
                );
              })}
            </div>

            {/* Trust Line with 3 Overlapping Avatars & Animated Counters */}
            <div className="mt-7 flex flex-wrap items-center justify-center gap-4 text-xs text-[var(--muted)]">
              <div className="flex items-center -space-x-2">
                <Avatar initials="SR" color="#0052CC" size="sm" />
                <Avatar initials="KV" color="#0088FF" size="sm" />
                <Avatar initials="PL" color="#FF6B00" size="sm" />
              </div>
              <p>
                {t('hero.trustedBy')}{' '}
                <strong className="text-[var(--text)]">
                  <AnimatedCounter target={148500} />+
                </strong>{' '}
                {t('hero.jobSeekersSuffix')} ·{' '}
                <strong className="text-[var(--text)]">
                  <AnimatedCounter target={420} />+
                </strong>{' '}
                active openings ·{' '}
                <strong className="text-[var(--text)]">
                  <AnimatedCounter target={60} />+
                </strong>{' '}
                verified employers
              </p>
            </div>
          </div>
        </section>
      )}

      {/* 4. Sponsored Banner & Featured Partner Ads */}
      {isSectionVisible('sponsored_banner') && heroSponsored && (
        <section className="py-4">
          <div className="mx-auto max-w-[1160px] px-4">
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-slate-800 to-blue-950 px-6 py-7 text-white shadow-lg sm:px-10">
              <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
                <div className="max-w-2xl">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                    <Sparkles className="h-4 w-4" />
                    <span>Featured Hiring Event · {heroSponsored.deadlineText || 'Limited slots'}</span>
                  </div>
                  <h2 className="mt-2 text-xl font-bold sm:text-2xl">
                    {lang === 'te' ? heroSponsored.titleTe || heroSponsored.titleEn : heroSponsored.titleEn}
                  </h2>
                </div>
                {/^https?:\/\//i.test(heroSponsored.ctaLink) ? (
                  <a href={heroSponsored.ctaLink} target="_blank" rel="noopener noreferrer" className="shrink-0">
                    <Button variant="primary" size="lg" className="!bg-white !text-slate-950 hover:!bg-slate-100">
                      {lang === 'te'
                        ? heroSponsored.ctaTextTe || heroSponsored.ctaLabel || 'Explore'
                        : heroSponsored.ctaTextEn || heroSponsored.ctaLabel || 'Explore'}
                    </Button>
                  </a>
                ) : (
                  <Link to={heroSponsored.ctaLink} className="shrink-0">
                    <Button variant="primary" size="lg" className="!bg-white !text-slate-950 hover:!bg-slate-100">
                      {lang === 'te'
                        ? heroSponsored.ctaTextTe || heroSponsored.ctaLabel || 'Explore'
                        : heroSponsored.ctaTextEn || heroSponsored.ctaLabel || 'Explore'}
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          </div>
        </section>
      )}
      {isSectionVisible('sponsored_banner') && (
        <PartnerAdShowcase
          banners={banners}
          variant="spotlight"
          placements={['partner_spotlight', 'public_inline']}
        />
      )}

      {/* 5. Featured & Latest Jobs Carousel */}
      {isSectionVisible('featured_jobs') && (
        <section className="py-10">
          <div className="mx-auto max-w-[1160px] px-4">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold text-[var(--text)] sm:text-3xl">{t('sections.featuredJobs')}</h2>
                <p className="mt-1 text-sm text-[var(--muted)]">{t('sections.featuredJobsSub')}</p>
              </div>
              <Link to="/jobs">
                <Button variant="outline" size="sm">
                  {t('sections.viewAll')} →
                </Button>
              </Link>
            </div>
            {loading ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Skeleton className="h-48" />
                <Skeleton className="h-48" />
                <Skeleton className="h-48" />
              </div>
            ) : (
              <Carousel ariaLabel="Featured jobs">
                {jobs.slice(0, 10).map((job) => (
                  <JobCard
                    key={job.id}
                    job={job}
                    compact
                    saved={user?.savedJobIds?.includes(job.id)}
                    onToggleSave={handleToggleSave}
                    matchScore={user?.role === 'jobseeker' ? computeJobMatch(job, user.profile).score : undefined}
                  />
                ))}
              </Carousel>
            )}
          </div>
        </section>
      )}

      {/* 6. Browse by 16 Sectors */}
      {isSectionVisible('sectors') && (
        <section className="border-t border-[var(--border)] bg-[var(--surface)] py-12">
          <div className="mx-auto max-w-[1160px] px-4">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-[var(--text)] sm:text-3xl">{t('sections.browseSector')}</h2>
              <p className="mt-1 text-sm text-[var(--muted)]">{t('sections.browseSectorSub')}</p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {SECTORS.map((sec) => (
                <SectorTile key={sec.id} sector={sec} count={sectorCounts[sec.id] ?? 0} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 7. Browse by District (AP 26 + TS 33) */}
      {isSectionVisible('districts') && (
        <section className="py-12">
          <div className="mx-auto max-w-[1160px] px-4">
            <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="text-2xl font-bold text-[var(--text)] sm:text-3xl">{t('sections.browseDistrict')}</h2>
                <p className="mt-1 text-sm text-[var(--muted)]">{t('sections.browseDistrictSub')}</p>
              </div>
              <div className="inline-flex rounded-full border border-[var(--border)] bg-[var(--surface)] p-1 self-start">
                <button
                  type="button"
                  onClick={() => setDistrictStateTab('TS')}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    districtStateTab === 'TS' ? 'bg-[var(--primary)] text-white' : 'text-[var(--muted)]'
                  }`}
                >
                  Telangana ({TS_DISTRICTS.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDistrictStateTab('AP')}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    districtStateTab === 'AP' ? 'bg-[var(--primary)] text-white' : 'text-[var(--muted)]'
                  }`}
                >
                  Andhra Pradesh ({AP_DISTRICTS.length})
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {displayedDistricts.map((dist) => (
                <Link
                  key={dist.id}
                  to={`/jobs?district=${encodeURIComponent(dist.nameEn)}`}
                  className="group inline-flex items-center gap-2 rounded-full border border-[var(--border)]/85 bg-[var(--surface)] px-3.5 py-2 text-xs font-medium text-[var(--text)] shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-[var(--primary)]/50 hover:text-[var(--primary)] hover:shadow-md"
                >
                  <span>{lang === 'te' ? dist.nameTe : dist.nameEn}</span>
                  <span className="rounded-full bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--muted)] tabular-nums transition-colors group-hover:bg-[var(--primary-soft)] group-hover:text-[var(--primary)]">
                    {districtCounts[dist.nameEn] ?? 0}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 8. Walk-ins & Campus Drives + 9. Government Jobs */}
      <section className="border-t border-[var(--border)] bg-[var(--surface)] py-12">
        <div className="mx-auto max-w-[1160px] px-4 space-y-12">
          {isSectionVisible('walkins') && (
            <div>
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-bold text-[var(--text)]">{t('sections.walkInsTitle')}</h2>
                  <p className="mt-1 text-sm text-[var(--muted)]">{t('sections.walkInsSub')}</p>
                </div>
                <Link to="/walk-ins">
                  <Button variant="outline" size="sm">{t('sections.viewAll')}</Button>
                </Link>
              </div>
              <Carousel ariaLabel="Walk-ins and campus drives">
                {walkIns.slice(0, 8).map((w) => (
                  <Card key={w.id} className="w-[82vw] max-w-[290px] shrink-0 p-5 flex flex-col justify-between hover:-translate-y-1 hover:shadow-[var(--shadow-card-hover)] hover:border-[var(--primary)]/35">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <Badge tone={w.type === 'campus-drive' ? 'info' : 'warning'}>
                          {w.type === 'campus-drive' ? 'Campus Drive' : w.type === 'job-fair' ? 'Job Fair' : 'Walk-in'}
                        </Badge>
                        <span className="font-semibold text-[var(--text)] tabular-nums">{w.date}</span>
                      </div>
                      <h3 className="mt-2.5 text-sm font-bold text-[var(--text)] line-clamp-2">
                        {lang === 'te' ? w.titleTe : w.title}
                      </h3>
                      <p className="mt-1 text-xs text-[var(--muted)]">{w.companyName}</p>
                      <p className="mt-2 text-xs text-[var(--muted)]">
                        {w.district} · {w.time}
                      </p>
                      <p className="mt-1 text-xs font-semibold text-[var(--text)]">{w.salaryRange}</p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-[var(--border)] flex justify-between items-center">
                      <span className="text-[11px] text-[var(--muted)]">{w.qualification}</span>
                      <Link to="/walk-ins" className="text-xs font-semibold text-[var(--primary)] hover:underline">
                        Venue & Pass →
                      </Link>
                    </div>
                  </Card>
                ))}
              </Carousel>
            </div>
          )}

          {isSectionVisible('govt_jobs') && (
            <div>
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-bold text-[var(--text)]">{t('sections.govtTitle')}</h2>
                  <p className="mt-1 text-sm text-[var(--muted)]">{t('sections.govtSub')}</p>
                </div>
                <Link to="/govt-jobs">
                  <Button variant="outline" size="sm">{t('sections.viewAll')}</Button>
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {govtList.slice(0, 6).map((g) => (
                  <Card key={g.id} className="p-4 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <Badge tone="success">{g.category}</Badge>
                        <Badge tone="danger">Last date: {g.lastDate}</Badge>
                      </div>
                      <h3 className="mt-2.5 text-sm font-bold text-[var(--text)]">
                        {lang === 'te' ? g.titleTe : g.title}
                      </h3>
                      <p className="mt-1 text-xs text-[var(--muted)]">
                        {g.department} · {g.vacancies} vacancies · {g.qualification}
                      </p>
                    </div>
                    <div className="mt-3 flex items-center justify-between text-xs pt-2 border-t border-[var(--border)]">
                      <span className="font-medium text-[var(--text)]">{g.updateType}</span>
                      <Link to="/govt-jobs" className="font-semibold text-[var(--primary)] hover:underline">
                        Check details →
                      </Link>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 10. Top Hiring Companies */}
      {isSectionVisible('top_companies') && (
        <section className="py-12">
          <div className="mx-auto max-w-[1160px] px-4 text-center">
            <h2 className="text-2xl font-bold text-[var(--text)] sm:text-3xl">{t('sections.topCompanies')}</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">{t('sections.topCompaniesSub')}</p>

            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Chip label="All" active={companyFilter === 'all'} onClick={() => setCompanyFilter('all')} />
              <Chip label="IT Services" active={companyFilter === 'it-software'} onClick={() => setCompanyFilter('it-software')} />
              <Chip label="BFSI" active={companyFilter === 'banking-finance'} onClick={() => setCompanyFilter('banking-finance')} />
              <Chip label="Manufacturing" active={companyFilter === 'manufacturing'} onClick={() => setCompanyFilter('manufacturing')} />
            </div>

            <div className="mt-6 text-left">
              <Carousel ariaLabel="Top hiring companies">
                {filteredCompanies.map((c) => (
                  <CompanyCard key={c.id} company={c} />
                ))}
              </Carousel>
            </div>

            <div className="mt-6">
              <Link to="/companies">
                <Button variant="outline">{t('sections.viewAll')} companies</Button>
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* 11. Prepare Section (matching reference screenshots: Quizzes, Role Explorer, Spoken English, Contests, Resume Builder, Interview Q&A) */}
      {featureFlags.prepareSection && isSectionVisible('prepare') && (
        <section className="border-t border-[var(--border)] bg-[var(--surface)] py-12">
          <div className="mx-auto max-w-[1160px] px-4 space-y-12">
            {/* Daily Quiz Carousel */}
            <div>
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-bold text-[var(--text)] sm:text-3xl">{t('sections.prepareTitle')}</h2>
                  <p className="mt-1 text-sm text-[var(--muted)]">{t('sections.prepareSub')}</p>
                </div>
                <Link to="/prepare">
                  <Button variant="outline" size="sm">Explore Prepare Hub →</Button>
                </Link>
              </div>
              <Carousel ariaLabel="Daily quizzes">
                {quizzes.map((q) => (
                  <Card key={q.id} className="w-[290px] shrink-0 p-5 flex flex-col justify-between hover:-translate-y-1 hover:shadow-[var(--shadow-card-hover)] hover:border-[var(--primary)]/35">
                    <div>
                      <h3 className="text-base font-bold text-[var(--text)]">
                        {lang === 'te' ? q.titleTe : q.title}
                      </h3>
                      <p className="mt-1.5 text-xs text-[var(--muted)]">
                        {(q.tags || []).join(' · ')}
                      </p>
                      <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-[var(--muted)]">
                        <Users className="h-3.5 w-3.5" />
                        <span>{q.startedCount}</span>
                      </p>
                    </div>
                    <div className="mt-4 flex items-center gap-2">
                      <Link to={`/prepare?quiz=${q.id}`}>
                        <Button size="sm">Start now</Button>
                      </Link>
                      <Link to={`/prepare?quiz=${q.id}`}>
                        <Button variant="outline" size="sm">View details</Button>
                      </Link>
                    </div>
                  </Card>
                ))}
              </Carousel>
            </div>

            {/* Role Explorer Panel (Soft Peach Gradient matching Screenshot 3) */}
            <div
              className="rounded-3xl border border-orange-200/60 p-6 sm:p-8 dark:border-orange-900/30"
              style={{ background: 'linear-gradient(135deg, var(--peach-from) 0%, var(--peach-to) 100%)' }}
            >
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-4 space-y-4">
                  <AbstractRoleIllustration />
                  <h3 className="text-2xl font-bold text-[var(--text)]">
                    {lang === 'te' ? 'ప్రముఖ ఉద్యోగ రంగాలను అన్వేషించండి' : 'Discover jobs across popular roles'}
                  </h3>
                  <p className="text-sm text-[var(--muted)]">
                    {lang === 'te'
                      ? 'సగటు వేతనం, ముఖ్య నైపుణ్యాలు మరియు నియామకాలు చేస్తున్న ధృవీకరించబడిన సంస్థలను సరిపోల్చండి.'
                      : 'Compare average regional salary, key skills, and verified companies hiring now.'}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {['All', 'Degree / IT', 'ITI / Diploma', '10th / Inter', 'Banking & Commerce'].map((trk) => (
                      <Chip
                        key={trk}
                        label={trk}
                        active={roleTrackFilter === trk}
                        onClick={() => setRoleTrackFilter(trk)}
                      />
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {filteredRoles.slice(0, 4).map((role) => (
                    <Card key={role.id} className="p-5 flex flex-col justify-between hover:-translate-y-1 hover:shadow-[var(--shadow-card-hover)] hover:border-[var(--primary)]/35">
                      <div>
                        <p className="text-base font-bold text-[var(--text)]">
                          {lang === 'te' ? role.titleTe : role.title}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--muted)]">{role.track} · {role.openJobsCount}+ jobs</p>
                        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                          <div>
                            <p className="text-[11px] text-[var(--muted)]">Avg. Salary</p>
                            <p className="font-bold text-[var(--text)]">{role.avgSalary}</p>
                          </div>
                          <div>
                            <p className="text-[11px] text-[var(--muted)]">Key Skills</p>
                            <p className="truncate font-medium text-[var(--text)]">{(role.keySkills || []).slice(0, 2).join(', ')}</p>
                          </div>
                        </div>
                        <div
                          className="mt-3 rounded-xl p-2.5"
                          style={{ background: 'linear-gradient(90deg, var(--lavender-from), var(--lavender-to))' }}
                        >
                          <p className="text-[11px] font-semibold text-[var(--muted)]">Hiring companies</p>
                          <div className="mt-1.5 flex items-center gap-2">
                            {role.hiringCompanyIds.map((cid) => {
                              const comp = companies.find((c) => c.id === cid);
                              return comp ? (
                                <Avatar key={cid} initials={comp.logoInitials} color={comp.logoColor} size="sm" src={comp.logoUrl} alt={comp.name} />
                              ) : null;
                            })}
                          </div>
                        </div>
                      </div>
                      <div className="mt-3 flex items-center gap-2">
                        <Link to={`/jobs?q=${encodeURIComponent(role.title.split(' ')[0])}`}>
                          <Button size="sm">View jobs</Button>
                        </Link>
                        <Link to="/prepare?tab=role-test">
                          <Button variant="outline" size="sm">Readiness test</Button>
                        </Link>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            </div>

            {/* Aptitude + Spoken English + Interview Experiences Banners */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Card className="p-6 flex flex-col justify-between bg-gradient-to-br from-[var(--lavender-from)] to-[var(--lavender-to)]">
                <div>
                  <Badge tone="primary">AI Spoken-English & Aptitude</Badge>
                  <h3 className="mt-2 text-xl font-bold text-[var(--text)]">
                    {lang === 'te' ? 'మీ స్పోకెన్ ఇంగ్లీష్ & ఇంటర్వ్యూ నైపుణ్యాన్ని పరీక్షించండి' : 'Test your spoken English & interview fluency'}
                  </h3>
                  <p className="mt-1 text-sm text-[var(--muted)]">
                    {lang === 'te'
                      ? '30 సెకన్ల పరిచయాన్ని రికార్డ్ చేసి AI ఫ్లూయెన్సీ స్కోర్ మరియు మెరుగుదల చిట్కాలు పొందండి.'
                      : 'Record a 30-second self-introduction and receive an AI fluency score, percentile, and improvement tips.'}
                  </p>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link to="/prepare?tab=spoken-english">
                    <Button size="sm">{lang === 'te' ? 'స్పోకెన్ టెస్ట్ ప్రారంభించండి' : 'Start Spoken Test'}</Button>
                  </Link>
                  <Link to="/prepare?tab=aptitude">
                    <Button variant="outline" size="sm">{lang === 'te' ? 'ఆప్టిట్యూడ్ ప్రాక్టీస్' : 'Aptitude Practice'}</Button>
                  </Link>
                </div>
              </Card>

              <Card className="p-6 flex flex-col justify-between bg-gradient-to-br from-[var(--peach-from)] to-[var(--peach-to)]">
                <div>
                  <Badge tone="warning">Interview Experiences & Q&A</Badge>
                  <h3 className="mt-2 text-xl font-bold text-[var(--text)]">
                    {lang === 'te' ? 'సాధారణ ఇంటర్వ్యూ ప్రశ్నలకు సిద్ధంకండి' : 'Decode common interview questions'}
                  </h3>
                  <p className="mt-1 text-sm text-[var(--muted)]">
                    {lang === 'te'
                      ? 'ఏపీ/తెలంగాణ అభ్యర్థుల ఇంటర్వ్యూ అనుభవాలు చూడండి మరియు మీ పరిచయ స్క్రిప్ట్ పొందండి.'
                      : 'Browse real AP/TS candidate interview rounds and generate a tailored "Tell me about yourself" script.'}
                  </p>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link to="/prepare?tab=interviews">
                    <Button size="sm">{lang === 'te' ? 'ప్రశ్నలు చూడండి' : 'Browse Q&A'}</Button>
                  </Link>
                  <Link to="/prepare?tab=scam-checker">
                    <Button variant="outline" size="sm">{lang === 'te' ? 'ఉద్యోగ మోసాల తనిఖీ' : 'Job Scam Checker'}</Button>
                  </Link>
                </div>
              </Card>
            </div>

            {/* Upcoming Contests & Expert Sessions */}
            <div>
              <h3 className="mb-4 text-xl font-bold text-[var(--text)]">
                {lang === 'te' ? 'రాబోయే పోటీలు & నిపుణుల సెషన్లు' : 'Upcoming contests & expert sessions'}
              </h3>
              <Carousel ariaLabel="Contests and sessions">
                {contestsSessions.map((cs) => (
                  <Card key={cs.id} className="w-[82vw] max-w-[300px] shrink-0 p-5 flex flex-col justify-between hover:-translate-y-1 hover:shadow-[var(--shadow-card-hover)] hover:border-[var(--primary)]/35">
                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <Badge tone={cs.kind === 'contest' ? 'primary' : 'info'}>
                          {cs.kind === 'contest' ? 'Contest' : 'Expert Session'}
                        </Badge>
                        <span className="font-semibold text-[var(--danger)]">{cs.closesIn}</span>
                      </div>
                      <h4 className="mt-2.5 text-sm font-bold text-[var(--text)] line-clamp-2">
                        {lang === 'te' ? cs.titleTe : cs.title}
                      </h4>
                      <p className="mt-1 text-xs text-[var(--muted)]">
                        {cs.organizer} · {cs.dateLabel}
                      </p>
                      <p className="mt-2 text-xs text-[var(--muted)]">{(cs.tags || []).join(' · ')}</p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-3">
                      <span className="text-xs text-[var(--muted)] tabular-nums">
                        {cs.participantsCount.toLocaleString('en-IN')} joined
                      </span>
                      <Link to="/prepare?tab=contests">
                        <Button variant="soft" size="sm">Register</Button>
                      </Link>
                    </div>
                  </Card>
                ))}
              </Carousel>
            </div>

            {/* Resume Builder Promo Card (matching Screenshot 5) */}
            <Card className="group relative overflow-hidden rounded-3xl border border-gray-200/40 bg-gradient-to-br from-[#FF7A00] via-[#FF5500] to-[#E03500] p-6 sm:p-8 text-white italic shadow-lg shadow-[#FF5500]/15 transition-all duration-500 ease-out hover:-translate-y-1 hover:border-gray-100/70 hover:shadow-2xl hover:shadow-[#FF5500]/30 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
              <div className="pointer-events-none absolute -top-16 -right-16 h-56 w-56 rounded-full bg-white/10 blur-2xl transition-transform duration-700 ease-out group-hover:scale-125 group-hover:bg-white/15" />
              <div className="pointer-events-none absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-[#FFB347]/20 blur-2xl transition-transform duration-700 ease-out group-hover:translate-x-6 group-hover:scale-125" />
              <div className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/15 to-transparent transition-transform duration-1000 ease-out group-hover:translate-x-full" />
              <div className="relative z-10 flex flex-col sm:flex-row sm:items-center gap-6">
                <div className="transition-transform duration-500 ease-out group-hover:scale-105 group-hover:-rotate-2">
                  <AbstractResumeIllustration variant="warm" />
                </div>
                <div className="max-w-lg">
                  <h3 className="text-xl font-bold text-white transition-transform duration-300 ease-out group-hover:translate-x-0.5">
                    {lang === 'te'
                      ? 'తెలుగు లేదా ఇంగ్లీష్‌లో ATS & టెక్నికల్ రెజ్యూమ్ తయారు చేయండి'
                      : 'Build an ATS & Blue-Collar Ready Resume in Telugu or English'}
                  </h3>
                  <ul className="mt-2.5 space-y-1.5 text-xs text-white/90">
                    <li className="flex items-center gap-2 transition-transform duration-300 ease-out group-hover:translate-x-1">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-white" />
                      {lang === 'te'
                        ? 'సింపుల్ 1-పేజీ ITI / ట్రేడ్ టెంప్లేట్‌తో సహా 8 క్లీన్ టెంప్లేట్లు'
                        : '8 clean templates including a simple 1-page ITI / Trade template'}
                    </li>
                    <li className="flex items-center gap-2 transition-transform duration-300 delay-75 ease-out group-hover:translate-x-1">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-white" />
                      {lang === 'te'
                        ? 'AI రెజ్యూమ్ పార్సర్ ద్వారా మీ ప్రొఫైల్‌ను ఆటో-ఫిల్ చేయండి'
                        : 'AI resume parser auto-fills your profile from pasted text'}
                    </li>
                  </ul>
                </div>
              </div>
              <Link to="/dashboard/profile?tab=resume" className="relative z-10 shrink-0">
                <Button
                  size="lg"
                  variant="ghost"
                  className="group/btn inline-flex items-center gap-2 rounded-full border border-gray-200/80 bg-white/10 px-6 text-white italic backdrop-blur-sm transition-all duration-300 ease-out hover:scale-[1.03] hover:bg-white/25 hover:border-white active:scale-[0.98]"
                >
                  <span>{lang === 'te' ? 'ఉచితంగా రెజ్యూమ్ తయారు చేయండి' : 'Build Resume Free'}</span>
                  <ChevronRight className="h-4 w-4 transition-transform duration-300 ease-out group-hover/btn:translate-x-1" />
                </Button>
              </Link>
            </Card>
          </div>
        </section>
      )}

      {/* 12. Career Guidance Blog with Tabs */}
      {isSectionVisible('blogs') && (
        <section className="py-12">
          <div className="mx-auto max-w-[1160px] px-4">
            <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="text-2xl font-bold text-[var(--text)]">{t('sections.blogTitle')}</h2>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['All', 'Career Advice', 'Blue-Collar & ITI', 'Women Returners', 'Interview Tips'].map((tab) => (
                  <Chip key={tab} label={tab} active={blogTab === tab} onClick={() => setBlogTab(tab)} />
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {filteredBlogs.map((b) => (
                <Card key={b.id} className="p-5 flex flex-col justify-between hover:-translate-y-1 hover:shadow-[var(--shadow-card-hover)] hover:border-[var(--primary)]/35">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                      <BookOpen className="h-3.5 w-3.5 text-[var(--primary)]" />
                      <span>{b.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{b.readTimeMin} min read</span>
                    </div>
                    <h3 className="mt-2.5 text-base font-bold text-[var(--text)] line-clamp-2">
                      {lang === 'te' ? b.titleTe : b.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-[var(--muted)] line-clamp-3">{b.excerpt}</p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-[var(--border)] flex items-center justify-between text-xs">
                    <span className="text-[var(--muted)]">{b.publishedAt}</span>
                    <Link to={`/blog?post=${b.id}`} className="font-semibold text-[var(--primary)] hover:underline">
                      Read article →
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 13. Employer Strip + Fraud Safety Banner */}
      {isSectionVisible('employer_strip') && (
        <section className="border-t border-[var(--border)] bg-[var(--surface)] py-10">
          <div className="mx-auto max-w-[1160px] px-4 space-y-5">
            <div className="flex flex-col justify-between gap-4 rounded-3xl border border-[var(--border)] bg-[var(--bg)] p-6 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]">
                  <Building2 className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[var(--text)]">{t('sections.employerStripTitle')}</h2>
                  <p className="text-xs text-[var(--muted)]">{t('sections.employerStripSub')}</p>
                </div>
              </div>
              <Link to="/for-employers" className="shrink-0">
                <Button size="lg">{t('sections.postJobCta')}</Button>
              </Link>
            </div>

            <div className="flex flex-col justify-between gap-4 rounded-3xl border border-red-200 bg-[var(--danger-soft)] p-6 sm:flex-row sm:items-center dark:border-red-900/40">
              <div className="flex items-start gap-3">
                <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-[var(--danger)]" />
                <div>
                  <h3 className="text-base font-bold text-[var(--danger)]">{t('sections.fraudTitle')}</h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-[var(--text)]">{t('sections.fraudDesc')}</p>
                </div>
              </div>
              <Link to="/prepare?tab=scam-checker" className="shrink-0">
                <Button variant="danger" size="sm">
                  {t('sections.reportFraud')}
                </Button>
              </Link>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
