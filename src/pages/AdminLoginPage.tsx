import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';
import { authService } from '../services/api';
import { useApp } from '../store/AppContext';
import { AlertBox, Button, Card, Input } from '../components/ui';
import { BrandLogo } from '../components/BrandLogo';
import { GoogleSignInButton } from '../components/GoogleSignInButton';

export function AdminLoginPage() {
  const { refreshSession, showToast } = useApp();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [twoFaCode, setTwoFaCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = 'Admin Console Login — JobzNext';
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (twoFaCode.trim().length < 6) {
      setError('Please enter your 6-digit 2FA verification code.');
      return;
    }
    setLoading(true);
    try {
      await authService.loginWithEmail(email, password);
      await refreshSession();
      showToast('Signed into Admin Console', 'success');
      navigate('/admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid staff credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] px-4 py-12">
      <div className="mx-auto max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <BrandLogo />
          <Link to="/" className="text-xs font-semibold text-[var(--primary)] hover:underline">
            ← Back to public site
          </Link>
        </div>

        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[var(--primary)]" />
            <h1 className="text-xl font-extrabold text-[var(--text)]">Staff & Super Admin Login</h1>
          </div>
          <p className="text-xs text-[var(--muted)]">
            Restricted to authorized JobzNext staff. All sign-ins and actions are recorded in the immutable audit log.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <AlertBox tone="danger">{error}</AlertBox>}
            <Input
              label="Staff Email"
              type="email"
              placeholder="name@jobznext.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Input
              label="Password"
              type="password"
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <Input
              label="2FA Verification Code"
              placeholder="6-digit authenticator code"
              value={twoFaCode}
              onChange={(e) => setTwoFaCode(e.target.value)}
              required
            />
            <Button type="submit" className="w-full" disabled={loading}>
              <Lock className="h-4 w-4" />
              {loading ? 'Verifying...' : 'Verify & Enter Admin'}
            </Button>
          </form>

          <div className="my-4 flex items-center gap-3 text-xs text-[var(--muted)]">
            <div className="h-px flex-1 bg-[var(--border)]" />
            <span>OR STAFF GOOGLE SIGN-IN</span>
            <div className="h-px flex-1 bg-[var(--border)]" />
          </div>

          <GoogleSignInButton
            portal="admin"
            text="signin_with"
            onSuccess={async (u) => {
              await refreshSession();
              showToast(`Admin signed in as ${u.name}`, 'success');
              navigate('/admin');
            }}
            onError={(msg) => setError(msg)}
          />
        </Card>
      </div>
    </div>
  );
}
