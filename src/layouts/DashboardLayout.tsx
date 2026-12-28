import React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Bookmark,
  Briefcase,
  Building2,
  Calendar,
  CreditCard,
  FileText,
  Globe,
  Home,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Moon,
  PlusCircle,
  Search,
  Settings,
  Sun,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { useI18n } from '../i18n';
import { BrandLogo } from '../components/BrandLogo';
import { NotificationBell } from '../components/NotificationBell';
import { TourLauncherButton } from '../components/tour/TourLauncherButton';
import { Avatar, Button } from '../components/ui';

export function SeekerDashboardLayout() {
  const { user, impersonatingFrom, exitImpersonation, logout, darkMode, toggleDarkMode, unreadCount } = useApp();
  const { lang, toggleLang } = useI18n();
  const navigate = useNavigate();

  const links = [
    { to: '/dashboard', label: 'Home', icon: Home, end: true },
    { to: '/dashboard/performance', label: 'Profile Performance', icon: TrendingUp, tourId: 'nav-performance' },
    { to: '/dashboard/applications', label: 'My Applications', icon: Briefcase },
    { to: '/dashboard/interviews', label: 'Interviews', icon: Calendar },
    { to: '/dashboard/saved', label: 'Saved Jobs', icon: Bookmark },
    { to: '/dashboard/alerts', label: 'Job Alerts', icon: Bell },
    { to: '/dashboard/profile', label: 'Profile & Resume', icon: FileText, tourId: 'nav-profile' },
    { to: '/dashboard/messages', label: 'Messages', icon: MessageSquare },
    { to: '/dashboard/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    { to: '/dashboard/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      {impersonatingFrom && (
        <div className="bg-[var(--danger)] px-4 py-2 text-center text-xs font-semibold text-white flex items-center justify-center gap-3">
          <span>Admin Impersonation Active: {user?.email}</span>
          <button type="button" onClick={exitImpersonation} className="rounded-full bg-white px-3 py-0.5 text-red-700 font-bold cursor-pointer">
            Exit
          </button>
        </div>
      )}
      <header className="no-print sticky top-0 z-30 w-full border-b border-[var(--border)] bg-[var(--surface)] px-3 sm:px-4 lg:px-6">
        <div className="flex h-16 w-full items-center justify-between gap-2 sm:gap-4">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <BrandLogo />
            <Link to="/jobs" className="hidden md:inline-block text-xs font-semibold text-[var(--primary)] hover:underline whitespace-nowrap">
              Browse Jobs →
            </Link>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button type="button" onClick={toggleLang} className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-2 py-1 text-[11px] font-semibold cursor-pointer sm:px-3 sm:text-xs">
              <Globe className="h-3.5 w-3.5 text-[var(--primary)]" />
              {lang === 'en' ? 'తెలుగు' : 'EN'}
            </button>
            <div className="hidden sm:block">
              <TourLauncherButton tourId="tour_seeker_start" />
            </div>
            <button type="button" onClick={toggleDarkMode} aria-label="Toggle theme" className="hidden sm:inline-flex rounded-full border border-[var(--border)] p-1.5 cursor-pointer">
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <div data-tour="notif-bell">
              <NotificationBell />
            </div>
            {user && (
              <div className="hidden sm:block">
                <Avatar initials={user.avatarInitials} color={user.avatarColor} size="sm" src={user.profile?.photoUrl || user.avatarUrl} alt={user.name} />
              </div>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="!px-2 sm:!px-3"
              onClick={async () => {
                await logout();
                navigate('/');
              }}
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </div>
      </header>

      <div className="flex w-full flex-col gap-6 px-4 py-6 lg:flex-row lg:px-6">
        <aside className="no-print w-full shrink-0 lg:w-64">
          <div className="sticky top-20 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
            {user && (
              <div className="mb-3 flex items-center gap-3 border-b border-[var(--border)] pb-3 px-2">
                <Avatar initials={user.avatarInitials} color={user.avatarColor} size="md" src={user.profile?.photoUrl || user.avatarUrl} alt={user.name} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[var(--text)]">{user.name}</p>
                  <p className="truncate text-xs text-[var(--muted)]">{user.profile?.currentDistrict || 'AP / TS'}</p>
                </div>
              </div>
            )}
            <nav className="flex flex-row gap-1 overflow-x-auto lg:flex-col">
              {links.map((l) => {
                const Icon = l.icon;
                return (
                  <NavLink
                    key={l.to}
                    to={l.to}
                    end={l.end}
                    data-tour={'tourId' in l ? l.tourId : undefined}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        isActive
                          ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
                          : 'text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="flex-1">{l.label}</span>
                    {'badge' in l && l.badge ? (
                      <span className="rounded-full bg-[var(--danger)] px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {l.badge}
                      </span>
                    ) : null}
                  </NavLink>
                );
              })}
            </nav>
          </div>
        </aside>

        <main className="flex-1 min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export function EmployerLayout() {
  const { user, impersonatingFrom, exitImpersonation, logout, darkMode, toggleDarkMode, unreadCount, featureFlags } = useApp();
  const navigate = useNavigate();

  const links = [
    { to: '/employer', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/employer/post-job', label: 'Post a Job', icon: PlusCircle },
    { to: '/employer/jobs', label: 'My Jobs', icon: Briefcase },
    { to: '/employer/candidates', label: 'Candidate Pipeline', icon: UserCheck, tourId: 'nav-pipeline' },
    { to: '/employer/find-candidates', label: 'Find Candidates', icon: Search, tourId: 'nav-resdex' },
    { to: '/employer/interviews', label: 'Interviews & Drives', icon: Calendar, tourId: 'nav-interviews' },
    { to: '/employer/messages', label: 'Messages', icon: MessageSquare },
    { to: '/employer/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    ...(featureFlags.paidPlans ? [{ to: '/employer/billing', label: 'Plans & Billing', icon: CreditCard }] : []),
    { to: '/employer/reports', label: 'Reports & Analytics', icon: BarChart3 },
    { to: '/employer/company', label: 'Company & Team', icon: Building2, tourId: 'nav-company' },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      {impersonatingFrom && (
        <div className="bg-[var(--danger)] px-4 py-2 text-center text-xs font-semibold text-white flex items-center justify-center gap-3">
          <span>Admin Impersonation Active: {user?.email}</span>
          <button type="button" onClick={exitImpersonation} className="rounded-full bg-white px-3 py-0.5 text-red-700 font-bold cursor-pointer">
            Exit
          </button>
        </div>
      )}
      <header className="no-print sticky top-0 z-30 w-full border-b border-[var(--border)] bg-[var(--surface)] px-3 sm:px-4 lg:px-6">
        <div className="flex h-16 w-full items-center justify-between gap-2 sm:gap-4">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <BrandLogo />
            <span className="hidden md:inline-block text-xs font-semibold text-[var(--muted)] whitespace-nowrap">Employer Portal</span>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <Link to="/employer/post-job" data-tour="emp-post-job">
              <Button size="sm" className="!px-2.5 sm:!px-3.5 text-xs">
                <PlusCircle className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Post a Job</span>
                <span className="sm:hidden">Post</span>
              </Button>
            </Link>
            <div className="hidden sm:block">
              <TourLauncherButton tourId="tour_employer_start" />
            </div>
            <button type="button" onClick={toggleDarkMode} aria-label="Toggle theme" className="hidden sm:inline-flex rounded-full border border-[var(--border)] p-1.5 cursor-pointer">
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <NotificationBell />
            <Button
              variant="ghost"
              size="sm"
              className="!px-2 sm:!px-3"
              onClick={async () => {
                await logout();
                navigate('/');
              }}
            >
              <LogOut className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </header>

      <div className="flex w-full flex-col gap-6 px-4 py-6 lg:flex-row lg:px-6">
        <aside className="no-print w-full shrink-0 lg:w-64">
          <div className="sticky top-20 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2.5">
            <nav className="flex flex-row gap-1 overflow-x-auto lg:flex-col">
              {links.map((l) => {
                const Icon = l.icon;
                return (
                  <NavLink
                    key={l.to}
                    to={l.to}
                    end={l.end}
                    data-tour={'tourId' in l ? l.tourId : undefined}
                    className={({ isActive }) =>
                      `flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        isActive
                          ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
                          : 'text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="flex-1">{l.label}</span>
                    {'badge' in l && l.badge ? (
                      <span className="rounded-full bg-[var(--danger)] px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {l.badge}
                      </span>
                    ) : null}
                  </NavLink>
                );
              })}
            </nav>
            <div className="mt-4 hidden lg:block border-t border-[var(--border)] pt-3 px-2">
              <Link to="/" className="flex items-center gap-2 text-xs text-[var(--muted)] hover:text-[var(--primary)]">
                <Users className="h-3.5 w-3.5" />
                View Public Job Site
              </Link>
            </div>
          </div>
        </aside>
        <main className="flex-1 min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
