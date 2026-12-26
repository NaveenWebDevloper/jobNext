import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  Ban,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  Eye,
  Mail,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  AdminSubRole,
  BlogPost,
  CmsSectionConfig,
  FeatureFlags,
  PromoBannerConfig,
  User,
  UserRole,
} from '../../types';
import { adminService, authService, contentService } from '../../services/api';
import { useApp } from '../../store/AppContext';
import { Avatar, Badge, Button, Card, Drawer, Input, Modal, Select, Skeleton } from '../../components/ui';

const ROLE_BADGE_STYLES: Record<string, string> = {
  admin: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
  employer: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800',
  recruiter: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800',
  agency: 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-300 dark:border-cyan-800',
  jobseeker: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
};

export function AdminUsersPage() {
  const { user, refreshSession, showToast } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [users, setUsers] = useState<User[]>([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'blocked'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'name'>('newest');
  const [searchQ, setSearchQ] = useState(searchParams.get('q') || '');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [inspecting, setInspecting] = useState<User | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'jobseeker' as UserRole,
    adminSubRole: 'moderator' as AdminSubRole,
    password: '',
  });

  const load = async (
    targetPage = page,
    qVal = searchQ,
    rVal = roleFilter,
    sVal: 'all' | 'active' | 'blocked' = statusFilter
  ) => {
    setLoading(true);
    try {
      const res = await adminService.listUsers({
        q: qVal.trim() || undefined,
        role: rVal !== 'all' ? rVal : undefined,
        blocked: sVal === 'blocked' ? 'true' : sVal === 'active' ? 'false' : undefined,
        page: targetPage,
        limit: 15,
      });
      setUsers(res.items);
      setTotalUsers(res.total);
      setPage(res.page);
      setTotalPages(res.totalPages);
      setSelectedIds([]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load users', 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    document.title = 'Users & Staff — JobzNext Admin';
    const urlQ = searchParams.get('q') || '';
    setSearchQ(urlQ);
    void load(1, urlQ, roleFilter, statusFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const sortedUsers = useMemo(() => {
    const list = [...users];
    if (sortBy === 'name') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [users, sortBy]);

  const allSelected = sortedUsers.length > 0 && sortedUsers.every((u) => selectedIds.includes(u.id));

  const handleExportCsv = () => {
    const headers = '"ID","Name","Role","Sub-Role","Email","Phone","Status","Joined"';
    const lines = sortedUsers.map((u) =>
      [
        u.id,
        u.name,
        u.role,
        u.adminSubRole || '',
        u.email,
        u.phone || '',
        u.blocked ? 'Blocked' : 'Active',
        u.createdAt ? u.createdAt.slice(0, 10) : '',
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    );
    const blob = new Blob([[headers, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'jobznext-users-staff.csv';
    a.click();
  };

  const copyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text);
    showToast(`${label} copied`, 'info');
  };

  const handleBulkBlock = async (blocked: boolean) => {
    const targets = selectedIds.filter((id) => id !== user?.id);
    if (targets.length === 0) return;
    try {
      for (const id of targets) {
        await adminService.toggleBlockUser(id, blocked, 'Bulk admin action', user?.email || 'admin');
      }
      showToast(`${blocked ? 'Blocked' : 'Unblocked'} ${targets.length} user(s)`, 'info');
      void load(page);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Bulk action failed', 'danger');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight">Users & Staff Directory</h1>
          <p className="text-xs text-[var(--muted)]">
            {totalUsers} matching account{totalUsers === 1 ? '' : 's'} · Click any row to inspect details or manage access
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="h-3.5 w-3.5" /> Export CSV
          </Button>
          <Button size="sm" onClick={() => setShowCreate(true)}>
            <Plus className="h-3.5 w-3.5" /> Create User / Sub-Admin
          </Button>
        </div>
      </div>

      {/* Unified Filter & Search Toolbar */}
      <Card className="p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void load(1, searchQ, roleFilter, statusFilter);
              }}
              placeholder="Search by name, email, phone, or ID (press Enter)..."
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] py-2 pl-9 pr-8 text-xs text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
            />
            {searchQ && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearchQ('');
                  void load(1, '', roleFilter, statusFilter);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={statusFilter}
              onChange={(e) => {
                const next = e.target.value as 'all' | 'active' | 'blocked';
                setStatusFilter(next);
                void load(1, searchQ, roleFilter, next);
              }}
              className="!w-36"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="blocked">Blocked Only</option>
            </Select>
            <Select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'newest' | 'name')}
              className="!w-36"
            >
              <option value="newest">Sort: Newest</option>
              <option value="name">Sort: Name A–Z</option>
            </Select>
            <Button size="sm" variant="outline" onClick={() => void load(1, searchQ, roleFilter, statusFilter)}>
              Apply
            </Button>
          </div>
        </div>

        {/* Role Segmented Pills */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border)] pt-2.5">
          {(
            [
              ['all', 'All Users'],
              ['jobseeker', 'Jobseekers'],
              ['employer', 'Employers'],
              ['recruiter', 'Recruiters'],
              ['agency', 'Agencies'],
              ['admin', 'Admin Staff'],
            ] as const
          ).map(([r, label]) => (
            <button
              key={r}
              type="button"
              onClick={() => {
                setRoleFilter(r);
                void load(1, searchQ, r, statusFilter);
              }}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                roleFilter === r
                  ? 'bg-[var(--primary)] text-white shadow-xs'
                  : 'bg-[var(--surface-muted)] text-[var(--muted)] hover:text-[var(--text)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </Card>

      {/* Bulk Selection Bar */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--primary)] bg-[var(--primary-soft)] px-4 py-2.5 text-xs">
          <span className="font-bold text-[var(--primary)]">{selectedIds.length} user(s) selected</span>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => void handleBulkBlock(false)}>
              <CheckCircle2 className="h-3.5 w-3.5" /> Unblock Selected
            </Button>
            <Button size="sm" variant="danger" onClick={() => void handleBulkBlock(true)}>
              <Ban className="h-3.5 w-3.5" /> Block Selected
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setSelectedIds([])}>
              Clear
            </Button>
          </div>
        </div>
      )}

      {/* Interactive Table */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-5 space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : sortedUsers.length === 0 ? (
          <div className="p-10 text-center text-xs text-[var(--muted)]">
            No users match your current search or filter criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-[11px] uppercase tracking-wider text-[var(--muted)]">
                <tr>
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      aria-label="Select all users on page"
                      checked={allSelected}
                      onChange={() =>
                        setSelectedIds(allSelected ? [] : sortedUsers.map((u) => u.id))
                      }
                    />
                  </th>
                  <th className="px-3 py-3 font-semibold">User</th>
                  <th className="px-3 py-3 font-semibold">Role</th>
                  <th className="px-3 py-3 font-semibold">Contact</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {sortedUsers.map((u) => {
                  const isSelf = u.id === user?.id;
                  const roleStyle = ROLE_BADGE_STYLES[u.role] || ROLE_BADGE_STYLES.jobseeker;
                  const ext = u as User & {
                    companyName?: string;
                    companyLogoUrl?: string;
                    companyLogoInitials?: string;
                    companyLogoColor?: string;
                  };
                  const avatarSrc = u.profile?.photoUrl || u.avatarUrl || ext.companyLogoUrl;
                  const avatarInitials = ext.companyLogoInitials || u.avatarInitials || u.name.slice(0, 2).toUpperCase();
                  const avatarColor = ext.companyLogoColor || u.avatarColor || '#0052CC';
                  return (
                    <tr
                      key={u.id}
                      onClick={() => setInspecting(u)}
                      className={`group cursor-pointer transition-colors hover:bg-[var(--surface-muted)]/60 ${
                        selectedIds.includes(u.id) ? 'bg-[var(--primary-soft)]/40' : ''
                      }`}
                    >
                      <td
                        className="px-4 py-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          aria-label={`Select ${u.name}`}
                          checked={selectedIds.includes(u.id)}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked ? [...prev, u.id] : prev.filter((id) => id !== u.id)
                            )
                          }
                        />
                      </td>

                      {/* User cell: Avatar + Name + Verified + Joined */}
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar
                            initials={avatarInitials}
                            color={avatarColor}
                            size="sm"
                            src={avatarSrc}
                            alt={ext.companyName || u.name}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-[var(--text)] truncate group-hover:text-[var(--primary)]">
                                {u.name}
                              </span>
                              {Boolean((u as unknown as { verified?: boolean }).verified) && (
                                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-label="Verified" />
                              )}
                              {isSelf && (
                                <span className="rounded bg-[var(--primary-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--primary)]">
                                  You
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[var(--muted)] truncate">
                              {ext.companyName ? (
                                <>
                                  <span className="font-semibold text-[var(--primary)]">{ext.companyName}</span>
                                  {u.createdAt ? ` · Joined ${new Date(u.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}` : ''}
                                </>
                              ) : u.createdAt ? (
                                `Joined ${new Date(u.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`
                              ) : (
                                u.id
                              )}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Role cell */}
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${roleStyle}`}>
                            {u.role}
                          </span>
                          {u.adminSubRole && (
                            <span className="rounded-md bg-[var(--surface-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--muted)]">
                              {u.adminSubRole.replace('_', ' ')}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Contact cell: Stacked email + phone */}
                      <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <Mail className="h-3 w-3 shrink-0 text-[var(--muted)]" />
                            <span className="truncate max-w-[220px] font-medium text-[var(--text)]">{u.email}</span>
                            <button
                              type="button"
                              title="Copy email"
                              onClick={() => copyText(u.email, 'Email')}
                              className="opacity-0 group-hover:opacity-100 text-[var(--muted)] hover:text-[var(--primary)] transition-opacity cursor-pointer"
                            >
                              <Copy className="h-3 w-3" />
                            </button>
                          </div>
                          {u.phone ? (
                            <div className="flex items-center gap-1.5 text-[11px] text-[var(--muted)]">
                              <Phone className="h-3 w-3 shrink-0" />
                              <span className="tabular-nums">{u.phone}</span>
                            </div>
                          ) : (
                            <span className="text-[11px] text-[var(--muted)]/70">No phone</span>
                          )}
                        </div>
                      </td>

                      {/* Status cell */}
                      <td className="px-3 py-3">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            u.blocked
                              ? 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300'
                              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                          }`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${u.blocked ? 'bg-red-600' : 'bg-emerald-600'}`} />
                          {u.blocked ? 'Blocked' : 'Active'}
                        </span>
                      </td>

                      {/* Compact Actions cell */}
                      <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center justify-end gap-1">
                          <Button size="sm" variant="ghost" title="Inspect user" onClick={() => setInspecting(u)}>
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" variant="ghost" title="Edit user" onClick={() => setEditing({ ...u })}>
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>
                          {u.role !== 'admin' && (
                            <Button
                              size="sm"
                              variant="outline"
                              title={`Impersonate ${u.name}`}
                              onClick={async () => {
                                await authService.impersonateUser(user?.id || '', u.id);
                                await refreshSession();
                                showToast(`Impersonating ${u.name}`, 'warning');
                                navigate(u.role === 'employer' || u.role === 'agency' || u.role === 'recruiter' ? '/employer' : '/dashboard');
                              }}
                            >
                              <UserCheck className="h-3.5 w-3.5" />
                              <span className="hidden xl:inline">Impersonate</span>
                            </Button>
                          )}
                          {!isSelf && (
                            <>
                              <Button
                                size="sm"
                                variant="ghost"
                                title={u.blocked ? 'Unblock user' : 'Block user'}
                                onClick={async () => {
                                  await adminService.toggleBlockUser(u.id, !u.blocked, 'Admin action', user?.email || 'admin');
                                  showToast(u.blocked ? 'User unblocked' : 'User blocked', 'info');
                                  void load(page);
                                }}
                              >
                                {u.blocked ? (
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                ) : (
                                  <Ban className="h-3.5 w-3.5 text-amber-600" />
                                )}
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                title="Delete user"
                                onClick={async () => {
                                  await adminService.deleteUser(u.id);
                                  showToast('User deleted', 'info');
                                  void load(page);
                                }}
                              >
                                <Trash2 className="h-3.5 w-3.5 text-[var(--danger)]" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] px-4 py-3 text-xs text-[var(--muted)]">
          <span>
            Showing {sortedUsers.length} of {totalUsers} users
          </span>
          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => void load(page - 1)}>
                Previous
              </Button>
              <span className="font-semibold text-[var(--text)]">
                Page {page} of {totalPages}
              </span>
              <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => void load(page + 1)}>
                Next
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Quick-Inspect User Drawer */}
      <Drawer open={Boolean(inspecting)} onClose={() => setInspecting(null)} title={inspecting?.name || 'User Details'}>
        {inspecting && (() => {
          const extInsp = inspecting as User & {
            companyName?: string;
            companyLogoUrl?: string;
            companyLogoInitials?: string;
            companyLogoColor?: string;
          };
          return (
          <div className="space-y-4 text-xs">
            <div className="flex items-center gap-3 border-b border-[var(--border)] pb-3">
              <Avatar
                initials={extInsp.companyLogoInitials || inspecting.avatarInitials || inspecting.name.slice(0, 2).toUpperCase()}
                color={extInsp.companyLogoColor || inspecting.avatarColor || '#0052CC'}
                size="lg"
                src={inspecting.profile?.photoUrl || inspecting.avatarUrl || extInsp.companyLogoUrl}
                alt={extInsp.companyName || inspecting.name}
              />
              <div>
                <p className="text-sm font-bold">{inspecting.name}</p>
                {extInsp.companyName && (
                  <p className="font-semibold text-[var(--primary)]">{extInsp.companyName}</p>
                )}
                <p className="text-[var(--muted)] capitalize">
                  {inspecting.role}{inspecting.adminSubRole ? ` · ${inspecting.adminSubRole.replace('_', ' ')}` : ''}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-[var(--surface-muted)] p-3 space-y-1.5">
              <p><strong>User ID:</strong> <span className="font-mono">{inspecting.id}</span></p>
              <p><strong>Email:</strong> {inspecting.email}</p>
              <p><strong>Phone:</strong> {inspecting.phone || 'Not provided'}</p>
              {extInsp.companyName && <p><strong>Company:</strong> {extInsp.companyName}</p>}
              {inspecting.companyId && <p><strong>Company ID:</strong> <span className="font-mono">{inspecting.companyId}</span></p>}
              <p><strong>Status:</strong> {inspecting.blocked ? 'Blocked' : 'Active'}</p>
              <p><strong>Verified:</strong> {Boolean((inspecting as unknown as { verified?: boolean }).verified) ? 'Yes' : 'No'}</p>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <Button
                size="sm"
                onClick={() => {
                  setEditing({ ...inspecting });
                  setInspecting(null);
                }}
              >
                <Edit3 className="h-3.5 w-3.5" /> Edit User
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  await authService.logoutAllSessions(inspecting.id);
                  showToast('All sessions revoked', 'info');
                }}
              >
                Revoke Sessions
              </Button>
              {inspecting.role !== 'admin' && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await authService.impersonateUser(user?.id || '', inspecting.id);
                    await refreshSession();
                    showToast(`Impersonating ${inspecting.name}`, 'warning');
                    navigate(inspecting.role === 'employer' || inspecting.role === 'agency' || inspecting.role === 'recruiter' ? '/employer' : '/dashboard');
                  }}
                >
                  <UserCheck className="h-3.5 w-3.5" /> Impersonate
                </Button>
              )}
            </div>
          </div>
          );
        })()}
      </Drawer>

      {/* Create User Modal */}
      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Create New User or Admin Sub-Role">
        <div className="space-y-3 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Full Name"
              value={newUser.name}
              onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
            />
            <Input
              label="Email"
              type="email"
              value={newUser.email}
              onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
            />
            <Input
              label="Phone"
              value={newUser.phone}
              onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
            />
            <Select
              label="Role"
              value={newUser.role}
              onChange={(e) => setNewUser({ ...newUser, role: e.target.value as UserRole })}
            >
              <option value="jobseeker">jobseeker</option>
              <option value="employer">employer</option>
              <option value="recruiter">recruiter</option>
              <option value="agency">agency</option>
              <option value="admin">admin</option>
            </Select>
            {newUser.role === 'admin' && (
              <Select
                label="Admin Sub-Role"
                value={newUser.adminSubRole}
                onChange={(e) =>
                  setNewUser({ ...newUser, adminSubRole: e.target.value as AdminSubRole })
                }
              >
                <option value="super_admin">super_admin</option>
                <option value="moderator">moderator</option>
                <option value="content_editor">content_editor</option>
                <option value="support_agent">support_agent</option>
                <option value="finance">finance</option>
                <option value="sales_manager">sales_manager</option>
              </Select>
            )}
            <Input
              label="Password (min 6 chars, optional)"
              type="password"
              value={newUser.password}
              onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
            />
          </div>
          <Button
            className="w-full"
            onClick={async () => {
              await adminService.createUser({
                ...newUser,
                password: newUser.password || undefined,
                verified: true,
              });
              showToast('User created in MongoDB', 'success');
              setShowCreate(false);
              setNewUser({ name: '', email: '', phone: '', role: 'jobseeker', adminSubRole: 'moderator', password: '' });
              void load(1);
            }}
          >
            Create User
          </Button>
        </div>
      </Modal>

      {/* Edit User Modal */}
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={`Edit User: ${editing?.name || ''}`}>
        {editing && (
          <div className="space-y-3 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Name"
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              />
              <Input
                label="Email"
                value={editing.email}
                onChange={(e) => setEditing({ ...editing, email: e.target.value })}
              />
              <Select
                label="Role"
                value={editing.role}
                onChange={(e) => setEditing({ ...editing, role: e.target.value as UserRole })}
              >
                <option value="jobseeker">jobseeker</option>
                <option value="employer">employer</option>
                <option value="recruiter">recruiter</option>
                <option value="agency">agency</option>
                <option value="admin">admin</option>
              </Select>
              {editing.role === 'admin' && (
                <Select
                  label="Admin Sub-Role"
                  value={editing.adminSubRole || 'moderator'}
                  onChange={(e) =>
                    setEditing({ ...editing, adminSubRole: e.target.value as AdminSubRole })
                  }
                >
                  <option value="super_admin">super_admin</option>
                  <option value="moderator">moderator</option>
                  <option value="content_editor">content_editor</option>
                  <option value="support_agent">support_agent</option>
                  <option value="finance">finance</option>
                  <option value="sales_manager">sales_manager</option>
                </Select>
              )}
            </div>
            <div className="flex gap-2 pt-1">
              <Button
                className="flex-1"
                onClick={async () => {
                  await adminService.updateUserAdmin(editing.id, {
                    name: editing.name,
                    email: editing.email,
                    role: editing.role,
                    adminSubRole: editing.adminSubRole,
                  });
                  showToast('User updated', 'success');
                  setEditing(null);
                  void load(page);
                }}
              >
                Save Changes
              </Button>
              <Button
                variant="outline"
                onClick={async () => {
                  await authService.logoutAllSessions(editing.id);
                  showToast('Sessions revoked', 'info');
                }}
              >
                Revoke Sessions
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export function AdminContentCmsPage() {
  const { user, refreshSession, showToast } = useApp();
  const [tab, setTab] = useState<'sections' | 'banners' | 'blogs' | 'flags'>('sections');
  const [sections, setSections] = useState<CmsSectionConfig[]>([]);
  const [banners, setBanners] = useState<PromoBannerConfig[]>([]);
  const [blogs, setBlogs] = useState<(BlogPost & { published?: boolean })[]>([]);
  const [flags, setFlags] = useState<FeatureFlags | null>(null);

  const [newBanner, setNewBanner] = useState({
    titleEn: '',
    titleTe: '',
    ctaLabel: 'Explore',
    ctaLink: '/jobs',
    bgColor: '#0052CC',
    placement: 'top_strip' as PromoBannerConfig['placement'],
    imageUrl: '',
    startsAt: '',
    endsAt: '',
    isAdvertisement: false,
    advertiserName: '',
  });
  const [editingBanner, setEditingBanner] = useState<(PromoBannerConfig & Record<string, unknown>) | null>(null);
  const [newBlog, setNewBlog] = useState({
    title: '',
    category: 'Career Advice' as BlogPost['category'],
    excerpt: '',
    content: '',
    coverImageUrl: '',
  });
  const [editingBlog, setEditingBlog] = useState<(BlogPost & { published?: boolean }) | null>(null);

  const load = async () => {
    const s = await adminService.getCmsWorkspace();
    setSections(s.cmsSections);
    setBanners(s.banners);
    setBlogs(s.blogs);
    setFlags(s.featureFlags);
  };

  useEffect(() => {
    document.title = 'CMS & Banners — JobzNext Admin';
    load();
  }, []);

  const move = (idx: number, dir: -1 | 1) => {
    const next = [...sections];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setSections(next.map((s, i) => ({ ...s, order: i + 1 })));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold">CMS, Banners, Blogs & Feature Flags</h1>
        <div className="flex flex-wrap gap-2">
          {(['sections', 'banners', 'blogs', 'flags'] as const).map((t) => (
            <Button key={t} size="sm" variant={tab === t ? 'primary' : 'outline'} onClick={() => setTab(t)}>
              {t.toUpperCase()}
            </Button>
          ))}
        </div>
      </div>

      {tab === 'sections' && (
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Homepage Sections (Order, Titles & Visibility)</h2>
            <Button
              size="sm"
              onClick={async () => {
                await adminService.updateCms(sections, banners, user?.email || 'admin');
                showToast('CMS Sections saved to MongoDB', 'success');
                load();
              }}
            >
              Save Sections
            </Button>
          </div>
          {sections.map((sec, idx) => (
            <div key={sec.id} className="grid gap-2 rounded-lg border border-[var(--border)] p-3 sm:grid-cols-12 items-center">
              <div className="sm:col-span-8">
                <Input
                  label="Section Label"
                  value={sec.label}
                  onChange={(e) =>
                    setSections((prev) => prev.map((s) => (s.id === sec.id ? { ...s, label: e.target.value } : s)))
                  }
                />
              </div>
              <div className="sm:col-span-4 flex items-center justify-end gap-2">
                <label className="flex items-center gap-1.5 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={sec.visible}
                    onChange={(e) =>
                      setSections((prev) => prev.map((s) => (s.id === sec.id ? { ...s, visible: e.target.checked } : s)))
                    }
                  />
                  Visible
                </label>
                <Button size="sm" variant="outline" onClick={() => move(idx, -1)}>
                  <ArrowUp className="h-3 w-3" />
                </Button>
                <Button size="sm" variant="outline" onClick={() => move(idx, 1)}>
                  <ArrowDown className="h-3 w-3" />
                </Button>
              </div>
            </div>
          ))}
        </Card>
      )}

      {tab === 'banners' && (
        <div className="space-y-4">
          <Card className="p-4 space-y-3">
            <h2 className="text-sm font-bold">Add Promotional Banner / Sponsored Advertisement</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <Input
                label="Title (EN)"
                value={newBanner.titleEn}
                onChange={(e) => setNewBanner({ ...newBanner, titleEn: e.target.value })}
              />
              <Input
                label="Title (TE)"
                value={newBanner.titleTe}
                onChange={(e) => setNewBanner({ ...newBanner, titleTe: e.target.value })}
              />
              <Input
                label="CTA Link"
                value={newBanner.ctaLink}
                onChange={(e) => setNewBanner({ ...newBanner, ctaLink: e.target.value })}
              />
              <Input
                label="Advertiser Name (if Ad)"
                value={newBanner.advertiserName}
                onChange={(e) => setNewBanner({ ...newBanner, advertiserName: e.target.value })}
                placeholder="e.g. Tech Mahindra"
              />
              <Select
                label="Placement"
                value={newBanner.placement}
                onChange={(e) => setNewBanner({ ...newBanner, placement: e.target.value as PromoBannerConfig['placement'] })}
              >
                <option value="partner_spotlight">Partner Spotlight (Home &amp; Public Showcase)</option>
                <option value="public_inline">Public Pages Inline Ad</option>
                <option value="top_strip">Top Strip</option>
                <option value="hero_sponsored">Hero Sponsored</option>
              </Select>
              <Input
                label="Ad Creative Image URL (optional)"
                value={newBanner.imageUrl}
                onChange={(e) => setNewBanner({ ...newBanner, imageUrl: e.target.value })}
                placeholder="https://..."
              />
              <Input
                label="Start Date"
                type="date"
                value={newBanner.startsAt}
                onChange={(e) => setNewBanner({ ...newBanner, startsAt: e.target.value })}
              />
              <Input
                label="End Date"
                type="date"
                value={newBanner.endsAt}
                onChange={(e) => setNewBanner({ ...newBanner, endsAt: e.target.value })}
              />
              <label className="flex items-center gap-2 text-xs font-semibold pt-5">
                <input
                  type="checkbox"
                  checked={newBanner.isAdvertisement}
                  onChange={(e) => setNewBanner({ ...newBanner, isAdvertisement: e.target.checked })}
                />
                Label as Sponsored Advertisement
              </label>
              <div className="flex items-end">
                <Button
                  size="sm"
                  onClick={async () => {
                    if (!newBanner.titleEn.trim()) return;
                    await adminService.upsertBanner({ ...newBanner, active: true });
                    setNewBanner({
                      titleEn: '',
                      titleTe: '',
                      ctaLabel: 'Explore',
                      ctaLink: '/jobs',
                      bgColor: '#0052CC',
                      placement: 'top_strip',
                      imageUrl: '',
                      startsAt: '',
                      endsAt: '',
                      isAdvertisement: false,
                      advertiserName: '',
                    });
                    showToast('Banner / Advertisement created', 'success');
                    load();
                  }}
                >
                  <Plus className="h-3.5 w-3.5" /> Add Banner / Ad
                </Button>
              </div>
            </div>
          </Card>

          <div className="space-y-2">
            {banners.map((b) => {
              const ad = b as PromoBannerConfig & {
                isAdvertisement?: boolean;
                advertiserName?: string;
                placement?: string;
                impressions?: number;
                clicks?: number;
              };
              const ctr = ad.impressions ? ((Number(ad.clicks || 0) / Number(ad.impressions)) * 100).toFixed(1) : '0.0';
              return (
              <Card key={b.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold">{b.titleEn}</p>
                    {ad.isAdvertisement && <Badge tone="warning">Sponsored Ad · {ad.advertiserName || 'Partner'}</Badge>}
                    {ad.placement && <Badge tone="info">{ad.placement}</Badge>}
                  </div>
                  <p className="text-xs text-[var(--muted)]">
                    {b.titleTe} · {b.ctaLink} · Impressions: {ad.impressions || 0} · Clicks: {ad.clicks || 0} · CTR: {ctr}%
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEditingBanner({ ...(b as unknown as Record<string, unknown>) } as PromoBannerConfig & Record<string, unknown>)}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant={b.active ? 'soft' : 'outline'}
                    onClick={async () => {
                      await adminService.upsertBanner({ ...b, active: !b.active });
                      load();
                    }}
                  >
                    {b.active ? 'Active' : 'Inactive'}
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={async () => {
                      await adminService.deleteBanner(b.id);
                      showToast('Banner deleted', 'info');
                      load();
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </Card>
              );
            })}
          </div>

          <Modal open={Boolean(editingBanner)} onClose={() => setEditingBanner(null)} title="Edit Banner / Advertisement">
            {editingBanner && (
              <div className="space-y-3 text-xs">
                <Input
                  label="Title (EN)"
                  value={String(editingBanner.titleEn || '')}
                  onChange={(e) => setEditingBanner({ ...editingBanner, titleEn: e.target.value })}
                />
                <Input
                  label="CTA Link"
                  value={String(editingBanner.ctaLink || '')}
                  onChange={(e) => setEditingBanner({ ...editingBanner, ctaLink: e.target.value })}
                />
                <Input
                  label="Advertiser Name"
                  value={String(editingBanner.advertiserName || '')}
                  onChange={(e) => setEditingBanner({ ...editingBanner, advertiserName: e.target.value })}
                />
                <Button
                  className="w-full"
                  onClick={async () => {
                    await adminService.upsertBanner(editingBanner);
                    setEditingBanner(null);
                    showToast('Banner / Ad updated', 'success');
                    load();
                  }}
                >
                  Save Changes
                </Button>
              </div>
            )}
          </Modal>
        </div>
      )}

      {tab === 'blogs' && (
        <div className="space-y-4">
          <Card className="p-4 space-y-3">
            <h2 className="text-sm font-bold">Publish New Blog Article</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <Input
                label="Article Title"
                value={newBlog.title}
                onChange={(e) => setNewBlog({ ...newBlog, title: e.target.value })}
              />
              <Select
                label="Category"
                value={newBlog.category}
                onChange={(e) => setNewBlog({ ...newBlog, category: e.target.value as BlogPost['category'] })}
              >
                <option value="Career Advice">Career Advice</option>
                <option value="Interview Tips">Interview Tips</option>
                <option value="Telugu States Hiring">Telugu States Hiring</option>
                <option value="Blue-Collar & ITI">Blue-Collar & ITI</option>
                <option value="Women Returners">Women Returners</option>
              </Select>
              <Input
                label="Cover Image URL (optional)"
                value={newBlog.coverImageUrl}
                onChange={(e) => setNewBlog({ ...newBlog, coverImageUrl: e.target.value })}
                placeholder="https://..."
              />
            </div>
            <Input
              label="Short Excerpt"
              value={newBlog.excerpt}
              onChange={(e) => setNewBlog({ ...newBlog, excerpt: e.target.value })}
            />
            <div>
              <label className="mb-1 block text-xs font-semibold">Article Content</label>
              <textarea
                rows={5}
                value={newBlog.content}
                onChange={(e) => setNewBlog({ ...newBlog, content: e.target.value })}
                placeholder="Write full article body..."
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-xs"
              />
            </div>
            <Button
              size="sm"
              onClick={async () => {
                if (!newBlog.title.trim()) return;
                await adminService.upsertBlog({
                  ...newBlog,
                  published: true,
                  readTimeMin: Math.max(2, Math.ceil(newBlog.content.split(/\s+/).length / 180)),
                  category: newBlog.category || 'Career Advice',
                });
                setNewBlog({ title: '', category: 'Career Advice', excerpt: '', content: '', coverImageUrl: '' });
                showToast('Blog published', 'success');
                load();
              }}
            >
              <Plus className="h-3.5 w-3.5" /> Publish Article
            </Button>
          </Card>

          <div className="space-y-2">
            {blogs.map((bl) => (
              <Card key={bl.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <p className="text-sm font-bold">{bl.title}</p>
                  <p className="text-xs text-[var(--muted)]">{bl.category} · {bl.readTimeMin} min read</p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setEditingBlog({ ...bl })}>
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </Button>
                  <Button
                    size="sm"
                    variant={bl.published !== false ? 'soft' : 'outline'}
                    onClick={async () => {
                      await adminService.upsertBlog({ ...bl, published: bl.published === false });
                      load();
                    }}
                  >
                    {bl.published !== false ? 'Published' : 'Draft'}
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={async () => {
                      await adminService.deleteBlog(bl.id);
                      load();
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>

          <Modal open={Boolean(editingBlog)} onClose={() => setEditingBlog(null)} title="Edit Blog Article">
            {editingBlog && (
              <div className="space-y-3 text-xs">
                <Input
                  label="Title"
                  value={editingBlog.title}
                  onChange={(e) => setEditingBlog({ ...editingBlog, title: e.target.value })}
                />
                <Select
                  label="Category"
                  value={editingBlog.category}
                  onChange={(e) => setEditingBlog({ ...editingBlog, category: e.target.value as BlogPost['category'] })}
                >
                  <option value="Career Advice">Career Advice</option>
                  <option value="Interview Tips">Interview Tips</option>
                  <option value="Telugu States Hiring">Telugu States Hiring</option>
                  <option value="Blue-Collar & ITI">Blue-Collar & ITI</option>
                  <option value="Women Returners">Women Returners</option>
                </Select>
                <Input
                  label="Excerpt"
                  value={editingBlog.excerpt}
                  onChange={(e) => setEditingBlog({ ...editingBlog, excerpt: e.target.value })}
                />
                <textarea
                  rows={5}
                  value={editingBlog.content}
                  onChange={(e) => setEditingBlog({ ...editingBlog, content: e.target.value })}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5"
                />
                <Button
                  className="w-full"
                  onClick={async () => {
                    await adminService.upsertBlog(editingBlog);
                    setEditingBlog(null);
                    showToast('Blog updated', 'success');
                    load();
                  }}
                >
                  Save Article
                </Button>
              </div>
            )}
          </Modal>
        </div>
      )}

      {tab === 'flags' && flags && (
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Global Feature Flags</h2>
            <Button
              size="sm"
              onClick={async () => {
                await adminService.updateFeatureFlags(flags, user?.email || 'admin');
                await refreshSession();
                showToast('Feature flags updated', 'success');
              }}
            >
              Save Flags
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {Object.entries(flags).map(([k, v]) => (
              <label key={k} className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] p-3 text-xs font-semibold cursor-pointer">
                <span>{k === 'paidPlans' ? 'Paid Plans & Monetization (disable for Free-for-All)' : k}</span>
                <input
                  type="checkbox"
                  checked={Boolean(v)}
                  onChange={(e) => setFlags({ ...flags, [k]: e.target.checked })}
                />
              </label>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
