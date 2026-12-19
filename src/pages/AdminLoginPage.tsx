import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';
import type { AdminSubRole } from '../types';
import { useApp } from '../store/AppContext';
import { AlertBox, Button, Card, Input } from '../components/ui';
import { BrandLogo } from '../components/BrandLogo';

const ADMIN_ROLES: { role: AdminSubRole; label: string; scope: string }[] = [
  { role: 'super_admin', label: 'Super Admin', scope: 'Full platform, flags, audit logs, staff' },
  { role: 'moderator', label: 'Moderator', scope: 'Verification queue, job moderation, abuse' },
  { role: 'content_editor', label: 'Content Editor', scope: 'Homepage CMS, blogs, govt jobs, masters' },
  { role: 'support_agent', label: 'Support Agent', scope: 'Tickets, user assistance, block/unblock' },
  { role: 'finance', label: 'Finance', scope: 'Plans, GST invoices, refunds, revenue' },
  { role: 'sales_manager', label: 'Sales Manager', scope: 'Employer verification, CRM leads, billing' },
];

export function AdminLoginPage() {
  const { demoLogin, showToast } = useApp();
  const navigate = useNavigate();

  const [email, setEmail] = useState('super_admin@jobznext.com');
  const [password, setPassword] = useState('admin1234');
  const [twoFaCode, setTwoFaCode] = useState('654321');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Admin Console Login — JobzNext';
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (twoFaCode.trim() !== '654321') {
      setError('Invalid 2FA verification code. Enter demo code 654321.');
      return;
    }
    const found = ADMIN_ROLES.find((r) => `${r.role}@jobznext.com` === email.trim().toLowerCase());
    if (!found || password.length < 4) {
      setError('Invalid staff credentials.');
      return;
    }
    await demoLogin('admin', found.role);
    navigate('/admin');
  };

  const handleSubRoleDemo = async (subRole: AdminSubRole) => {
    await demoLogin('admin', subRole);
    showToast(`Signed into Admin Console as ${subRole.replace('_', ' ')}`, 'success');
    navigate('/admin');
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] px-4 py-12">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex items-center justify-between">
          <BrandLogo />
          <Link to="/" className="text-xs font-semibold text-[var(--primary)] hover:underline">
            ← Back to public site
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="p-6 lg:col-span-5">
            <h1 className="text-xl font-extrabold text-[var(--text)]">Staff & Super Admin Login</h1>
            <p className="mt-1 text-xs text-[var(--muted)]">Mandatory 2FA enabled for all JobzNext staff roles.</p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {error && <AlertBox tone="danger">{error}</AlertBox>}
              <Input label="Staff Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              <Input label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              <Input
                label="Mandatory 2FA Code (Demo: 654321)"
                value={twoFaCode}
                onChange={(e) => setTwoFaCode(e.target.value)}
                required
              />
              <Button type="submit" className="w-full">
                <Lock className="h-4 w-4" />
                Verify 2FA & Enter Admin
              </Button>
            </form>
          </Card>

          <Card className="p-6 lg:col-span-7">
            <div className="flex items-center gap-2 mb-3">
              <ShieldCheck className="h-5 w-5 text-[var(--primary)]" />
              <h2 className="text-base font-bold text-[var(--text)]">1-Click Demo Login: All 6 Admin Sub-Roles</h2>
            </div>
            <p className="mb-4 text-xs text-[var(--muted)]">
              Each sub-role unlocks only its permitted sidebar modules and actions.
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {ADMIN_ROLES.map((item) => (
                <button
                  key={item.role}
                  type="button"
                  onClick={() => handleSubRoleDemo(item.role)}
                  className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-left transition-all hover:border-[var(--primary)] hover:bg-[var(--primary-soft)]/50 cursor-pointer"
                >
                  <p className="text-xs font-bold text-[var(--text)]">{item.label}</p>
                  <p className="mt-0.5 text-[11px] text-[var(--muted)]">{item.scope}</p>
                </button>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
