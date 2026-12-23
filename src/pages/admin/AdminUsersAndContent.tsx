import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, Edit3, Plus, Trash2, UserCheck, X } from 'lucide-react';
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
import { Badge, Button, Card, Input, Select } from '../../components/ui';
import { DataTable } from '../../components/ui/DataTable';

export function AdminUsersPage() {
  const { user, refreshSession, showToast } = useApp();
  const navigate = useNavigate();
  const [users, setUsers] = useState<User[]>([]);
  const [roleFilter, setRoleFilter] = useState<string>('all');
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

  const load = async () => {
    const s = await adminService.getDashboardSnapshot();
    setUsers(s.users);
  };

  useEffect(() => {
    document.title = 'User Management — JobzNext Admin';
    load();
  }, []);

  const filtered = roleFilter === 'all' ? users : users.filter((u) => u.role === roleFilter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold">User Management & Impersonation</h1>
        <div className="flex flex-wrap gap-2">
          {(['all', 'jobseeker', 'employer', 'agency', 'admin'] as const).map((r) => (
            <Button
              key={r}
              size="sm"
              variant={roleFilter === r ? 'primary' : 'outline'}
              onClick={() => setRoleFilter(r)}
            >
              {r}
            </Button>
          ))}
          <Button size="sm" onClick={() => setShowCreate(!showCreate)}>
            <Plus className="h-3.5 w-3.5" /> Create User / Sub-Admin
          </Button>
        </div>
      </div>

      {showCreate && (
        <Card className="border-2 border-[#275df5] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Create New User or Admin Sub-Role</h2>
            <Button size="sm" variant="ghost" onClick={() => setShowCreate(false)}>
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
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
            size="sm"
            onClick={async () => {
              await adminService.createUser({
                ...newUser,
                password: newUser.password || undefined,
                verified: true,
              });
              showToast('User created in MongoDB', 'success');
              setShowCreate(false);
              setNewUser({ name: '', email: '', phone: '', role: 'jobseeker', adminSubRole: 'moderator', password: '' });
              load();
            }}
          >
            Save User
          </Button>
        </Card>
      )}

      {editing && (
        <Card className="border-2 border-[#275df5] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Edit User: {editing.name}</h2>
            <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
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
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={async () => {
                await adminService.updateUserAdmin(editing.id, {
                  name: editing.name,
                  email: editing.email,
                  role: editing.role,
                  adminSubRole: editing.adminSubRole,
                });
                showToast('User updated', 'success');
                setEditing(null);
                load();
              }}
            >
              Save Changes
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await authService.logoutAllSessions(editing.id);
                showToast('Sessions revoked', 'info');
              }}
            >
              Revoke Sessions
            </Button>
          </div>
        </Card>
      )}

      <DataTable
        data={filtered}
        getSearchText={(u) => `${u.name} ${u.email} ${u.phone} ${u.role}`}
        exportFilename="users.csv"
        columns={[
          { key: 'name', header: 'Name', render: (u) => <span className="font-bold">{u.name}</span>, exportValue: (u) => u.name },
          { key: 'role', header: 'Role', render: (u) => <Badge tone="info">{u.role}{u.adminSubRole ? ` (${u.adminSubRole})` : ''}</Badge> },
          { key: 'contact', header: 'Contact', render: (u) => <span className="text-xs">{u.email} · {u.phone}</span> },
          {
            key: 'status',
            header: 'Status',
            render: (u) => <Badge tone={u.blocked ? 'danger' : 'success'}>{u.blocked ? 'Blocked' : 'Active'}</Badge>,
          },
          {
            key: 'actions',
            header: 'Actions',
            render: (u) => (
              <div className="flex flex-wrap gap-1.5">
                <Button size="sm" variant="outline" onClick={() => setEditing(u)}>
                  <Edit3 className="h-3 w-3" /> Edit
                </Button>
                {u.role !== 'admin' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      await authService.impersonateUser(user?.id || '', u.id);
                      await refreshSession();
                      showToast(`Impersonating ${u.name}`, 'warning');
                      navigate(u.role === 'employer' || u.role === 'agency' ? '/employer' : '/dashboard');
                    }}
                  >
                    <UserCheck className="h-3 w-3" /> Impersonate
                  </Button>
                )}
                {u.id !== user?.id && (
                  <Button
                    size="sm"
                    variant={u.blocked ? 'soft' : 'danger'}
                    onClick={async () => {
                      await adminService.toggleBlockUser(u.id, !u.blocked, 'Admin action', user?.email || 'admin');
                      showToast(u.blocked ? 'User unblocked' : 'User blocked', 'info');
                      load();
                    }}
                  >
                    {u.blocked ? 'Unblock' : 'Block'}
                  </Button>
                )}
              </div>
            ),
          },
        ]}
      />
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

  const [newBanner, setNewBanner] = useState({ titleEn: '', titleTe: '', ctaLabel: 'Explore', ctaLink: '/jobs', bgColor: '#275DF5' });
  const [newBlog, setNewBlog] = useState({ title: '', category: 'Career Guide', excerpt: '', content: '' });

  const load = async () => {
    const s = await adminService.getDashboardSnapshot();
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
            <h2 className="text-sm font-bold">Add Promotional Banner</h2>
            <div className="grid gap-3 sm:grid-cols-4">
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
              <div className="flex items-end">
                <Button
                  size="sm"
                  onClick={async () => {
                    if (!newBanner.titleEn.trim()) return;
                    await adminService.upsertBanner({ ...newBanner, active: true, placement: 'top_strip' });
                    setNewBanner({ titleEn: '', titleTe: '', ctaLabel: 'Explore', ctaLink: '/jobs', bgColor: '#275DF5' });
                    showToast('Banner created', 'success');
                    load();
                  }}
                >
                  <Plus className="h-3.5 w-3.5" /> Add Banner
                </Button>
              </div>
            </div>
          </Card>

          <div className="space-y-2">
            {banners.map((b) => (
              <Card key={b.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <p className="text-sm font-bold">{b.titleEn}</p>
                  <p className="text-xs text-[var(--muted)]">{b.titleTe} · {b.ctaLink}</p>
                </div>
                <div className="flex items-center gap-2">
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
            ))}
          </div>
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
              <Input
                label="Category"
                value={newBlog.category}
                onChange={(e) => setNewBlog({ ...newBlog, category: e.target.value })}
              />
              <Input
                label="Short Excerpt"
                value={newBlog.excerpt}
                onChange={(e) => setNewBlog({ ...newBlog, excerpt: e.target.value })}
              />
            </div>
            <Input
              label="Article Content"
              value={newBlog.content}
              onChange={(e) => setNewBlog({ ...newBlog, content: e.target.value })}
            />
            <Button
              size="sm"
              onClick={async () => {
                if (!newBlog.title.trim()) return;
                await adminService.upsertBlog({ ...newBlog, published: true, readTimeMin: 4, category: 'Career Advice' });
                setNewBlog({ title: '', category: 'Career Guide', excerpt: '', content: '' });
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
              <label key={k} className="flex items-center justify-between rounded-lg border border-[var(--border)] p-3 text-xs font-semibold">
                <span>{k}</span>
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
