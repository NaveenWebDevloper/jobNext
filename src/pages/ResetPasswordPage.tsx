import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Lock } from 'lucide-react';
import { authService } from '../services/api';
import { useApp } from '../store/AppContext';
import { AlertBox, Button, Card, Input } from '../components/ui';
import { BrandLogo } from '../components/BrandLogo';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useApp();

  const token = searchParams.get('token') || '';
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!token) {
      setError('Missing or invalid reset token.');
      return;
    }
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await authService.resetPassword(token, newPassword);
      setDone(true);
      showToast('Password reset successful! Please log in.', 'success');
      setTimeout(() => navigate('/login'), 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="mb-6 flex justify-center">
        <BrandLogo />
      </div>
      <Card className="p-6 space-y-4">
        <h1 className="text-xl font-extrabold">Reset Your Password</h1>
        {!token && (
          <AlertBox tone="danger" title="Invalid Reset Link">
            No reset token was found in the URL. Please request a new password reset link.
          </AlertBox>
        )}
        {error && <AlertBox tone="danger">{error}</AlertBox>}
        {done ? (
          <AlertBox tone="success" title="Password Updated">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" /> Redirecting you to login...
            </span>
          </AlertBox>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <Input
              label="New Password (min 8 chars)"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
            <Input
              label="Confirm New Password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
            <Button type="submit" className="w-full" disabled={loading || !token}>
              <Lock className="h-4 w-4" /> {loading ? 'Updating...' : 'Reset Password'}
            </Button>
          </form>
        )}
        <div className="text-center text-xs">
          <Link to="/login" className="font-semibold text-[var(--primary)] hover:underline">
            ← Back to Login
          </Link>
        </div>
      </Card>
    </div>
  );
}

