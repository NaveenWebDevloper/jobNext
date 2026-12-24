import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { LazyMotion, domAnimation } from 'framer-motion';
import {
  Bell,
  Briefcase,
  CalendarClock,
  Globe,
  Home,
  LogOut,
  Menu,
  Moon,
  Search,
  Sun,
  User as UserIcon,
  Wifi,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { useApp } from '../store/AppContext';
import { notificationsService } from '../services/api';
import { BrandLogo } from '../components/BrandLogo';
import { Avatar, Button } from '../components/ui';
import { CookieBanner, JobzNextGuideWidget } from '../components/CookieAndGuide';

export function PublicLayout() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const lenis = new Lenis({ autoRaf: true });
    return () => lenis.destroy();
  }, []);

  const { t, lang, toggleLang } = useI18n();
  const {
    user,
    impersonatingFrom,
    exitImpersonation,
    darkMode,
    toggleDarkMode,
    liteMode,
    toggleLiteMode,
    notifications,
    unreadCount,
    refreshNotifications,
    logout,
    featureFlags,
  } = useApp();
  const navigate = useNavigate();

  const [headerQuery, setHeaderQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const handleHeaderSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(`/jobs${headerQuery.trim() ? `?q=${encodeURIComponent(headerQuery.trim())}` : ''}`);
  };

  const handleMarkAllRead = async () => {
    if (!user) return;
    await notificationsService.markAllRead(user.id);
    await refreshNotifications();
  };

  const dashboardHref =
    user?.role === 'admin' ? '/admin' : user?.role === 'employer' || user?.role === 'agency' ? '/employer' : '/dashboard';

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip bg-[var(--bg)] text-[var(--text)]">
      {impersonatingFrom && (
        <div className="bg-[var(--danger)] px-4 py-2 text-center text-xs font-semibold text-white flex items-center justify-center gap-3">
          <span>
            Admin Impersonation Active ({impersonatingFrom.email} viewing as {user?.email})
          </span>
          <button
            type="button"
            onClick={exitImpersonation}
            className="rounded-full bg-white px-3 py-0.5 text-[11px] font-bold text-red-700 cursor-pointer"
          >
            Exit to Admin
          </button>
        </div>
      )}

      {featureFlags.maintenanceMode && user?.role !== 'admin' && (
        <div className="bg-amber-500 px-4 py-2 text-center text-xs font-semibold text-slate-950">
          Scheduled maintenance notice: Some background features are running in read-only mode.
        </div>
      )}

      {/* Sticky White Header matching reference screenshots */}
      <header className="no-print sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-sm shadow-[0_1px_4px_rgba(15,23,42,0.05)]">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-4">
          <div className="flex min-w-0 items-center gap-2 sm:gap-6">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-1.5 text-[var(--text)] hover:bg-[var(--surface-muted)] lg:hidden cursor-pointer shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <BrandLogo />
            <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-[var(--text)]">
              <NavLink
                to="/jobs"
                className={({ isActive }) =>
                  `whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    isActive ? 'border-[var(--primary)] text-[var(--primary)] font-semibold' : 'border-transparent hover:text-[var(--primary)]'
                  }`
                }
              >
                {t('nav.jobs')}
              </NavLink>
              <NavLink
                to="/walk-ins"
                className={({ isActive }) =>
                  `whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    isActive ? 'border-[var(--primary)] text-[var(--primary)] font-semibold' : 'border-transparent hover:text-[var(--primary)]'
                  }`
                }
              >
                {t('nav.walkIns')}
              </NavLink>
              <NavLink
                to="/govt-jobs"
                className={({ isActive }) =>
                  `whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    isActive ? 'border-[var(--primary)] text-[var(--primary)] font-semibold' : 'border-transparent hover:text-[var(--primary)]'
                  }`
                }
              >
                {t('nav.govtJobs')}
              </NavLink>
              {featureFlags.prepareSection && (
                <NavLink
                  to="/prepare"
                  className={({ isActive }) =>
                    `whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                      isActive ? 'border-[var(--primary)] text-[var(--primary)] font-semibold' : 'border-transparent hover:text-[var(--primary)]'
                    }`
                  }
                >
                  {t('nav.prepare')}
                </NavLink>
              )}
              <NavLink
                to="/companies"
                className={({ isActive }) =>
                  `whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    isActive ? 'border-[var(--primary)] text-[var(--primary)] font-semibold' : 'border-transparent hover:text-[var(--primary)]'
                  }`
                }
              >
                {t('nav.companies')}
              </NavLink>
            </nav>
          </div>

          {/* Compact Pill Search Bar + Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <form
              onSubmit={handleHeaderSearch}
              className="hidden xl:flex items-center rounded-full border border-[var(--border)] bg-[var(--surface)] pl-4 pr-1 py-1 focus-within:border-[var(--primary)]"
            >
              <input
                type="text"
                value={headerQuery}
                onChange={(e) => setHeaderQuery(e.target.value)}
                placeholder={t('nav.searchPlaceholder')}
                aria-label="Quick search jobs"
                className="w-44 bg-transparent text-xs text-[var(--text)] placeholder:text-[var(--muted)] focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Submit quick job search"
                className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] cursor-pointer"
              >
                <Search className="h-3.5 w-3.5" />
              </button>
            </form>

            {/* Language Switch */}
            <button
              type="button"
              onClick={toggleLang}
              aria-label="Switch language between English and Telugu"
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)] whitespace-nowrap shrink-0 cursor-pointer sm:gap-1.5 sm:px-3 sm:py-1.5"
            >
              <Globe className="h-3.5 w-3.5 text-[var(--primary)]" />
              <span>{lang === 'en' ? 'తెలుగు' : 'EN'}</span>
            </button>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setBellOpen((b) => !b);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                className="relative flex h-8 w-8 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)] cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[var(--danger)]" />
                )}
              </button>
              {bellOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-xl z-40">
                  <div className="mb-2 flex items-center justify-between border-b border-[var(--border)] pb-2">
                    <span className="text-xs font-bold text-[var(--text)]">Notifications ({unreadCount})</span>
                    {user && unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-[11px] font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-[var(--muted)]">
                      {user ? 'You are all caught up.' : 'Sign in to view job alerts & interview updates.'}
                    </p>
                  ) : (
                    <div className="max-h-64 space-y-2 overflow-y-auto">
                      {notifications.slice(0, 5).map((n) => (
                        <Link
                          key={n.id}
                          to={n.link || '/dashboard/notifications'}
                          onClick={() => setBellOpen(false)}
                          className={`block rounded-xl p-2.5 text-xs transition-colors hover:bg-[var(--surface-muted)] ${
                            n.read ? 'opacity-75' : 'bg-[var(--primary-soft)]/50'
                          }`}
                        >
                          <p className="font-semibold text-[var(--text)]">{n.title}</p>
                          <p className="mt-0.5 text-[var(--muted)] line-clamp-2">{n.body}</p>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {!user ? (
              <div className="hidden sm:flex items-center gap-2 shrink-0">
                <Link to="/login">
                  <Button variant="outline" size="sm">
                    {t('nav.login')}
                  </Button>
                </Link>
                <Link to="/login?mode=register">
                  <Button variant="secondary" size="sm" className="!bg-[#EA580C] !text-white hover:!bg-[#C2410C]">
                    {t('nav.register')}
                  </Button>
                </Link>
                <Link
                  to="/for-employers"
                  className="hidden md:inline-block pl-1 text-xs font-semibold text-[var(--text)] hover:text-[var(--primary)] whitespace-nowrap"
                >
                  {t('nav.forEmployers')}
                </Link>
              </div>
            ) : (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((p) => !p);
                    setBellOpen(false);
                  }}
                  aria-label="Open account menu"
                  className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] py-1 pl-2.5 pr-1 hover:border-[var(--primary)] cursor-pointer"
                >
                  <Menu className="h-4 w-4 text-[var(--muted)]" />
                  <Avatar initials={user.avatarInitials} color={user.avatarColor} size="sm" src={user.profile?.photoUrl || user.avatarUrl} alt={user.name} />
                </button>
                {profileOpen && (
                  <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2 shadow-xl z-40">
                    <div className="border-b border-[var(--border)] px-3 py-2">
                      <p className="truncate text-xs font-bold text-[var(--text)]">{user.name}</p>
                      <p className="truncate text-[11px] text-[var(--muted)]">{user.email}</p>
                    </div>
                    <div className="py-1 space-y-0.5 text-xs">
                      <Link
                        to={dashboardHref}
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 font-medium text-[var(--text)] hover:bg-[var(--surface-muted)]"
                      >
                        <UserIcon className="h-3.5 w-3.5" />
                        <span>Dashboard ({user.role})</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          toggleLiteMode();
                          setProfileOpen(false);
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 font-medium text-[var(--text)] hover:bg-[var(--surface-muted)] cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <Wifi className="h-3.5 w-3.5" />
                          {t('common.liteMode')}
                        </span>
                        <span className="text-[11px] font-bold text-[var(--primary)]">{liteMode ? 'ON' : 'OFF'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          setProfileOpen(false);
                          await logout();
                          navigate('/');
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)] cursor-pointer"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>Sign out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex bg-slate-950/50 lg:hidden">
          <div className="flex h-full w-72 flex-col bg-[var(--surface)] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <BrandLogo onClick={() => setMobileMenuOpen(false)} />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close mobile menu"
                className="rounded-lg p-1 text-[var(--muted)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="mt-4 flex flex-col gap-1 text-sm font-medium">
              <Link to="/jobs" onClick={() => setMobileMenuOpen(false)} className="rounded-xl px-3 py-2.5 hover:bg-[var(--surface-muted)]">{t('nav.jobs')}</Link>
              <Link to="/walk-ins" onClick={() => setMobileMenuOpen(false)} className="rounded-xl px-3 py-2.5 hover:bg-[var(--surface-muted)]">{t('nav.walkIns')}</Link>
              <Link to="/govt-jobs" onClick={() => setMobileMenuOpen(false)} className="rounded-xl px-3 py-2.5 hover:bg-[var(--surface-muted)]">{t('nav.govtJobs')}</Link>
              <Link to="/prepare" onClick={() => setMobileMenuOpen(false)} className="rounded-xl px-3 py-2.5 hover:bg-[var(--surface-muted)]">{t('nav.prepare')}</Link>
              <Link to="/companies" onClick={() => setMobileMenuOpen(false)} className="rounded-xl px-3 py-2.5 hover:bg-[var(--surface-muted)]">{t('nav.companies')}</Link>
              <Link to="/for-employers" onClick={() => setMobileMenuOpen(false)} className="rounded-xl px-3 py-2.5 hover:bg-[var(--surface-muted)]">{t('nav.forEmployers')}</Link>
              <Link to="/overseas" onClick={() => setMobileMenuOpen(false)} className="rounded-xl px-3 py-2.5 hover:bg-[var(--surface-muted)]">{t('quickActions.overseasJobs')}</Link>
            </nav>
            <div className="mt-auto space-y-2 border-t border-[var(--border)] pt-4">
              <button
                type="button"
                onClick={toggleDarkMode}
                className="flex w-full items-center justify-between rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-semibold"
              >
                <span>{darkMode ? t('common.lightMode') : t('common.darkMode')}</span>
                {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              {!user ? (
                <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="block">
                  <Button className="w-full">{t('nav.login')} / {t('nav.register')}</Button>
                </Link>
              ) : (
                <Link to={dashboardHref} onClick={() => setMobileMenuOpen(false)} className="block">
                  <Button className="w-full">Open Dashboard</Button>
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 pb-16 md:pb-0">
        <LazyMotion features={domAnimation}>
          <Outlet />
        </LazyMotion>
      </main>

      {/* Footer matching reference screenshots */}
      <footer className="no-print border-t border-[var(--border)] bg-[var(--surface)] pt-12 pb-20 md:pb-10">
        <div className="mx-auto max-w-[1200px] px-4">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
            <div className="md:col-span-3 space-y-4">
              <BrandLogo />
              <p className="text-xs leading-relaxed text-[var(--muted)]">
                {t('brand.tagline')}
              </p>
              <div>
                <p className="text-xs font-bold text-[var(--text)]">{t('footer.officialEmails')}</p>
                <div className="mt-1.5 space-y-1 text-xs text-[var(--muted)]">
                  <p>jobs@jobznext.com · careers@jobznext.com</p>
                  <p>recruiters@jobznext.com · support@jobznext.com</p>
                  <p>contact@jobznext.com</p>
                </div>
              </div>
            </div>

            <div className="md:col-span-2 space-y-2 text-xs text-[var(--text)]">
              <Link to="/about" className="block hover:text-[var(--primary)]">{t('footer.about')}</Link>
              <Link to="/pricing" className="block hover:text-[var(--primary)]">Pricing & Plans</Link>
              <Link to="/for-employers" className="block hover:text-[var(--primary)]">{t('footer.employerHome')}</Link>
              <Link to="/blog" className="block hover:text-[var(--primary)]">Career Blog</Link>
              <Link to="/contact" className="block hover:text-[var(--primary)]">Contact & {t('footer.credits')}</Link>
            </div>

            <div className="md:col-span-2 space-y-2 text-xs text-[var(--text)]">
              <Link to="/help" className="block hover:text-[var(--primary)]">{t('footer.helpCentre')}</Link>
              <Link to="/summons" className="block hover:text-[var(--primary)]">{t('footer.summons')}</Link>
              <Link to="/grievance" className="block hover:text-[var(--primary)]">{t('footer.grievances')}</Link>
              <Link to="/report" className="block hover:text-[var(--primary)]">{t('footer.reportIssue')}</Link>
              <Link to="/overseas" className="block hover:text-[var(--primary)]">MEA Overseas Safety</Link>
            </div>

            <div className="md:col-span-2 space-y-2 text-xs text-[var(--text)]">
              <Link to="/privacy" className="block hover:text-[var(--primary)]">{t('footer.privacy')}</Link>
              <Link to="/terms" className="block hover:text-[var(--primary)]">{t('footer.terms')}</Link>
              <Link to="/refund-policy" className="block hover:text-[var(--primary)]">{t('footer.refundPolicy')}</Link>
              <Link to="/fraud-alert" className="block hover:text-[var(--primary)]">{t('footer.fraudAlert')}</Link>
              <Link to="/trust-safety" className="block hover:text-[var(--primary)]">{t('footer.trustSafety')}</Link>
            </div>

            <div className="md:col-span-3">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4">
                <p className="text-sm font-bold text-[var(--text)]">{t('footer.applyOnGo')}</p>
                <p className="mt-1 text-xs text-[var(--muted)]">{t('footer.applyOnGoSub')}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <span className="inline-flex items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[11px] font-semibold text-[var(--text)]">
                    Google Play · {t('footer.comingSoon')}
                  </span>
                  <span className="inline-flex items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[11px] font-semibold text-[var(--text)]">
                    App Store · {t('footer.comingSoon')}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-col gap-3 border-t border-[var(--border)] pt-6 text-xs text-[var(--muted)] sm:flex-row sm:items-center sm:justify-between">
            <p>© 2026 JobzNext (jobznext.com). {t('footer.rights')}</p>
            <div className="flex flex-wrap items-center gap-4">
              <Link to="/jobs-in-hyderabad" className="hover:text-[var(--primary)]">Jobs in Hyderabad</Link>
              <Link to="/software-jobs-in-vijayawada" className="hover:text-[var(--primary)]">Software in Vijayawada</Link>
              <Link to="/government-jobs-telangana" className="hover:text-[var(--primary)]">TS Govt Jobs</Link>
              <Link to="/electrician-jobs-in-guntur" className="hover:text-[var(--primary)]">Electrician Guntur</Link>
              <Link to="/10th-pass-jobs-in-andhra-pradesh" className="hover:text-[var(--primary)]">10th Pass AP</Link>
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="no-print fixed bottom-0 left-0 right-0 z-30 flex h-14 items-center justify-around border-t border-[var(--border)] bg-[var(--surface)] md:hidden"
      >
        <NavLink to="/" className={({ isActive }) => `flex flex-col items-center text-[11px] ${isActive ? 'text-[var(--primary)] font-semibold' : 'text-[var(--muted)]'}`}>
          <Home className="h-4 w-4" />
          <span>{t('nav.home')}</span>
        </NavLink>
        <NavLink to="/jobs" className={({ isActive }) => `flex flex-col items-center text-[11px] ${isActive ? 'text-[var(--primary)] font-semibold' : 'text-[var(--muted)]'}`}>
          <Briefcase className="h-4 w-4" />
          <span>{t('nav.jobs')}</span>
        </NavLink>
        <NavLink to="/walk-ins" className={({ isActive }) => `flex flex-col items-center text-[11px] ${isActive ? 'text-[var(--primary)] font-semibold' : 'text-[var(--muted)]'}`}>
          <CalendarClock className="h-4 w-4" />
          <span>{t('nav.walkIns')}</span>
        </NavLink>
        <NavLink to="/dashboard/alerts" className={({ isActive }) => `flex flex-col items-center text-[11px] ${isActive ? 'text-[var(--primary)] font-semibold' : 'text-[var(--muted)]'}`}>
          <Bell className="h-4 w-4" />
          <span>{t('nav.alerts')}</span>
        </NavLink>
        <NavLink to={user ? dashboardHref : '/login'} className={({ isActive }) => `flex flex-col items-center text-[11px] ${isActive ? 'text-[var(--primary)] font-semibold' : 'text-[var(--muted)]'}`}>
          <UserIcon className="h-4 w-4" />
          <span>{t('nav.profile')}</span>
        </NavLink>
      </nav>

      <CookieBanner />
      <JobzNextGuideWidget />
    </div>
  );
}
