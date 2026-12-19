import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  CheckSquare,
  CreditCard,
  Database,
  FileEdit,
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
import { Avatar, Button } from '../components/ui';

const ADMIN_PERMISSIONS: Record<AdminSubRole, string[]> = {
  super_admin: ['dashboard', 'verification', 'moderation', 'users', 'content', 'masters', 'payments', 'support', 'settings'],
  moderator: ['dashboard', 'verification', 'moderation', 'users', 'support'],
  content_editor: ['dashboard', 'content', 'masters'],
  support_agent: ['dashboard', 'users', 'support'],
  finance: ['dashboard', 'payments'],
  sales_manager: ['dashboard', 'verification', 'payments', 'settings'],
};

export function AdminLayout() {
  const { user, logout, darkMode, toggleDarkMode } = useApp();
  const navigate = useNavigate();
  const [globalSearch, setGlobalSearch] = useState('');

  const subRole: AdminSubRole = user?.adminSubRole || 'super_admin';
  const allowed = ADMIN_PERMISSIONS[subRole] || ADMIN_PERMISSIONS.super_admin;

  const menu = [
    { key: 'dashboard', to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { key: 'verification', to: '/admin/verification', label: 'Verification Queue', icon: CheckSquare },
    { key: 'moderation', to: '/admin/moderation', label: 'Job Moderation', icon: ShieldAlert },
    { key: 'users', to: '/admin/users', label: 'Users & Staff', icon: Users },
    { key: 'content', to: '/admin/content', label: 'Content & CMS', icon: FileEdit },
    { key: 'masters', to: '/admin/masters', label: 'Masters', icon: Database },
    { key: 'payments', to: '/admin/payments', label: 'Payments & Plans', icon: CreditCard },
    { key: 'support', to: '/admin/support', label: 'Support & Reports', icon: LifeBuoy },
    { key: 'settings', to: '/admin/settings', label: 'Settings & CRM', icon: Settings },
  ].filter((m) => allowed.includes(m.key));

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col">
      <header className="no-print sticky top-0 z-30 border-b border-[var(--border)] bg-slate-900 text-white px-4">
        <div className="mx-auto flex h-13 max-w-[1440px] items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link to="/admin" className="font-bold text-sm tracking-tight text-white whitespace-nowrap">
              JobzNext <span className="text-amber-400">Admin</span>
            </Link>
            <span className="hidden sm:inline-block rounded bg-slate-800 px-2 py-0.5 text-[11px] font-mono text-slate-300">
              {subRole.replace('_', ' ')}
            </span>
          </div>
          <div className="flex items-center gap-3">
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
                className="w-60 rounded-lg border border-slate-700 bg-slate-800 py-1 pl-8 pr-3 text-xs text-white placeholder:text-slate-400 focus:border-blue-400 focus:outline-none"
              />
            </div>
            <button type="button" onClick={toggleDarkMode} aria-label="Toggle theme" className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 cursor-pointer">
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {user && <Avatar initials={user.avatarInitials} color={user.avatarColor} size="sm" />}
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

      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col lg:flex-row">
        <aside className="no-print w-full shrink-0 border-b border-[var(--border)] bg-[var(--surface)] p-3 lg:w-60 lg:border-b-0 lg:border-r">
          <div className="mb-3 hidden lg:block px-2">
            <BrandLogo size="sm" />
          </div>
          <nav className="flex flex-row gap-1 overflow-x-auto lg:flex-col">
            {menu.map((m) => {
              const Icon = m.icon;
              return (
                <NavLink
                  key={m.to}
                  to={m.to}
                  end={m.end}
                  className={({ isActive }) =>
                    `flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      isActive
                        ? 'bg-[var(--primary)] text-white'
                        : 'text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{m.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </aside>

        <main className="flex-1 p-4 lg:p-6 min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
