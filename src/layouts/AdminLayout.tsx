import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Database,
  ExternalLink,
  FileEdit,
  FileText,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Moon,
  Search,
  Settings,
  ShieldAlert,
  Sun,
  Users,
} from 'lucide-react';
import type { AdminSubRole } from '../types';
import { useApp } from '../store/AppContext';
import { BrandLogo } from '../components/BrandLogo';
import { NotificationBell } from '../components/NotificationBell';
import { Avatar, Button } from '../components/ui';

const ADMIN_PERMISSIONS: Record<AdminSubRole, string[]> = {
  super_admin: ['dashboard', 'verification', 'moderation', 'users', 'candidates', 'content', 'masters', 'payments', 'reports', 'support', 'settings'],
  moderator: ['dashboard', 'verification', 'moderation', 'users', 'candidates', 'support'],
  content_editor: ['dashboard', 'content', 'masters'],
  support_agent: ['dashboard', 'users', 'candidates', 'support'],
  finance: ['dashboard', 'payments', 'reports'],
  sales_manager: ['dashboard', 'verification', 'payments', 'reports', 'settings'],
};

export function AdminLayout() {
  const { user, logout, darkMode, toggleDarkMode, unreadCount, featureFlags } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [globalSearch, setGlobalSearch] = useState('');
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('jobznext_admin_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleSidebar = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem('jobznext_admin_sidebar_collapsed', String(next));
    } catch {
      // ignore
    }
  };

  const subRole: AdminSubRole = user?.adminSubRole || 'super_admin';
  const allowed = ADMIN_PERMISSIONS[subRole] || ADMIN_PERMISSIONS.super_admin;

  const menu = [
    { key: 'dashboard', to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { key: 'verification', to: '/admin/verification', label: 'Verification Queue', icon: CheckSquare },
    { key: 'moderation', to: '/admin/moderation', label: 'Job Moderation', icon: ShieldAlert },
    { key: 'users', to: '/admin/users', label: 'Users & Staff', icon: Users },
    { key: 'candidates', to: '/admin/candidates', label: 'Candidates & Resumes', icon: FileText },
    { key: 'content', to: '/admin/content', label: 'Content & CMS', icon: FileEdit },
    { key: 'masters', to: '/admin/masters', label: 'Masters', icon: Database },
    { key: 'payments', to: '/admin/payments', label: 'Payments & CRM', icon: CreditCard },
    { key: 'reports', to: '/admin/reports', label: 'Reports', icon: BarChart3 },
    { key: 'support', to: '/admin/support', label: 'Support & Fraud', icon: LifeBuoy },
    { key: 'notifications', to: '/admin/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    { key: 'settings', to: '/admin/settings', label: 'Settings & Audit', icon: Settings },
  ].filter((m) => (m.key === 'notifications' || allowed.includes(m.key)) && (featureFlags.paidPlans || m.key !== 'payments'));

  const activeItem = menu.find((m) =>
    m.end ? location.pathname === m.to : location.pathname.startsWith(m.to)
  );

  return (
    <div className="min-h-screen w-full bg-[var(--bg)] text-[var(--text)] flex flex-col">
      {/* Full-width top bar */}
      <header className="no-print sticky top-0 z-30 w-full border-b border-slate-800 bg-slate-900 text-white px-4 lg:px-6">
        <div className="flex h-14 w-full items-center justify-between gap-2 sm:gap-4">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Toggle sidebar"
              className="hidden lg:inline-flex items-center justify-center rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 cursor-pointer shrink-0"
            >
              {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
            <Link to="/admin" className="truncate font-bold text-sm tracking-tight text-white whitespace-nowrap">
              JobzNext <span className="text-[#FF8A00]">Admin Console</span>
            </Link>
            <span className="hidden lg:inline-block rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-mono text-slate-300 border border-slate-700 shrink-0">
              {subRole.replace('_', ' ')}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && globalSearch.trim()) {
                    navigate(`/admin/users?q=${encodeURIComponent(globalSearch.trim())}`);
                  }
                }}
                placeholder="Search users, jobs, IDs..."
                className="w-44 lg:w-64 xl:w-72 rounded-lg border border-slate-700 bg-slate-800 py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-400 focus:border-[#0088FF] focus:outline-none"
              />
            </div>
            <Link
              to="/"
              className="hidden lg:inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-800 whitespace-nowrap"
            >
              Public Site <ExternalLink className="h-3 w-3" />
            </Link>
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label="Toggle theme"
              className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <NotificationBell darkHeader />
            {user && <Avatar initials={user.avatarInitials} color={user.avatarColor} size="sm" src={user.profile?.photoUrl || user.avatarUrl} alt={user.name} />}
            <Button
              variant="ghost"
              size="sm"
              className="!text-slate-200 hover:!bg-slate-800"
              onClick={async () => {
                await logout();
                navigate('/admin/login');
              }}
            >
              <LogOut className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </header>

      {/* Full-width body wrapper */}
      <div className="flex w-full flex-1 flex-col lg:flex-row">
        <aside
          className={`no-print w-full shrink-0 border-b border-[var(--border)] bg-[var(--surface)] p-3 transition-all duration-200 lg:border-b-0 lg:border-r ${
            collapsed ? 'lg:w-16' : 'lg:w-64'
          }`}
        >
          {!collapsed && (
            <div className="mb-4 hidden lg:block px-2 pt-1">
              <BrandLogo size="sm" />
            </div>
          )}
          <nav className="flex flex-row gap-1 overflow-x-auto lg:flex-col">
            {menu.map((m) => {
              const Icon = m.icon;
              return (
                <NavLink
                  key={m.to}
                  to={m.to}
                  end={m.end}
                  title={collapsed ? m.label : undefined}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      collapsed ? 'lg:justify-center lg:px-2' : ''
                    } ${
                      isActive
                        ? 'bg-[var(--primary)] text-white shadow-sm'
                        : 'text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className={collapsed ? 'lg:hidden' : ''}>{m.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </aside>

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
            <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
              <span className="font-semibold text-[var(--text)]">Admin</span>
              <span>/</span>
              <span>{activeItem?.label || 'Overview'}</span>
            </div>
            {user && (
              <span className="text-xs text-[var(--muted)]">
                Signed in as <strong className="text-[var(--text)]">{user.email}</strong>
              </span>
            )}
          </div>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
