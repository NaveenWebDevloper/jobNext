import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  FileText,
  LogOut,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { authService } from '../../services/api';
import { useApp } from '../../store/AppContext';
import { BrandLogo } from '../../components/BrandLogo';
import { NotificationBell } from '../../components/NotificationBell';
import { AlertBox, Badge, Button, Card } from '../../components/ui';

export function EmployerPendingPage() {
  const { user, logout, refreshSession, showToast } = useApp();
  const navigate = useNavigate();
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    document.title = 'Verification Status — JobzNext Employer';
  }, []);

  // Lightweight session status check every 30s while visible; refresh full session only when status changes
  useEffect(() => {
    if (!user?.id) return;
    const currentStatus = user.companyStatus?.verificationStatus;
    const currentSubmitted = user.companyStatus?.onboardingSubmitted;
    const interval = setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const res = await authService.getCurrentSession(true);
        const nextStatus = res.user?.companyStatus?.verificationStatus;
        const nextSubmitted = res.user?.companyStatus?.onboardingSubmitted;
        if (nextStatus !== currentStatus || nextSubmitted !== currentSubmitted) {
          await refreshSession();
        }
      } catch {
        // ignore transient poll errors
      }
    }, 30000);
    return () => clearInterval(interval);
  }, [user?.id, user?.companyStatus?.verificationStatus, user?.companyStatus?.onboardingSubmitted, refreshSession]);

  if (!user) return <Navigate to="/login" replace />;

  const cs = user.companyStatus;
  const status = cs?.verificationStatus || 'pending';

  if (status === 'approved') {
    return <Navigate to="/employer" replace />;
  }
  if (!cs?.onboardingSubmitted || status === 'needs_info') {
    return <Navigate to="/employer/onboarding" replace />;
  }

  const isRejected = status === 'rejected';

  const handleManualCheck = async () => {
    setChecking(true);
    try {
      await refreshSession();
      showToast('Status refreshed', 'info');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)] px-4 lg:px-6">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-2 sm:gap-4">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <BrandLogo size="sm" />
            <Badge tone={isRejected ? 'danger' : 'warning'} className="hidden sm:inline-flex">
              {isRejected ? 'Verification Rejected' : 'Pending Admin Review'}
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                await logout();
                navigate('/login');
              }}
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-12 space-y-6">
        <Card className="p-6 sm:p-8 space-y-5 text-center">
          <div
            className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${
              isRejected
                ? 'bg-[var(--danger-soft)] text-[var(--danger)]'
                : 'bg-[var(--accent-soft)] text-[var(--accent)]'
            }`}
          >
            {isRejected ? <ShieldAlert className="h-8 w-8" /> : <Clock className="h-8 w-8" />}
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-extrabold text-[var(--text)]">
              {isRejected
                ? 'Company Verification Not Approved'
                : 'Your Company Is Under Admin Review'}
            </h1>
            <p className="text-sm text-[var(--muted)] leading-relaxed">
              {isRejected
                ? 'Your employer verification application was rejected by our trust & safety team.'
                : `Thank you for submitting ${cs?.name || 'your company'} for verification. Once our Super Admin team reviews and approves your GSTIN & documents, you can log in directly to the Employer Dashboard.`}
            </p>
          </div>

          {cs?.verificationNotes && (
            <AlertBox tone={isRejected ? 'danger' : 'info'} title="Reviewer Remarks">
              {cs.verificationNotes}
            </AlertBox>
          )}

          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 text-left text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[var(--text)]">Submitted Verification Details</span>
              <Badge tone={isRejected ? 'danger' : 'warning'}>{status}</Badge>
            </div>
            <p><strong>Company:</strong> {cs?.name}</p>
            <p>
              <strong>Registration IDs:</strong>{' '}
              {[cs?.gstin && `GSTIN: ${cs.gstin}`, cs?.cin && `CIN: ${cs.cin}`, cs?.pan && `PAN: ${cs.pan}`]
                .filter(Boolean)
                .join(' · ') || 'Submitted'}
            </p>
            {cs?.onboardingSubmittedAt && (
              <p>
                <strong>Submitted At:</strong>{' '}
                {new Date(cs.onboardingSubmittedAt).toLocaleString('en-IN')}
              </p>
            )}
            {Array.isArray(cs?.verificationDocs) && cs.verificationDocs.length > 0 && (
              <div className="pt-1">
                <p className="font-semibold mb-1">Uploaded Documents ({cs.verificationDocs.length}):</p>
                <div className="space-y-1">
                  {cs.verificationDocs.map((d) => (
                    <p key={d.id} className="flex items-center gap-1.5 text-[var(--muted)]">
                      <FileText className="h-3.5 w-3.5 text-[var(--primary)]" />
                      <span>{d.name}</span>
                    </p>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {!isRejected ? (
              <Button onClick={() => void handleManualCheck()} disabled={checking}>
                <RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} />
                {checking ? 'Checking...' : 'Check Approval Status'}
              </Button>
            ) : (
              <Link to="/contact">
                <Button variant="primary">Contact Trust & Support</Button>
              </Link>
            )}
            <Button
              variant="outline"
              onClick={async () => {
                await logout();
                navigate('/login');
              }}
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </Button>
          </div>

          {!isRejected && (
            <p className="flex items-center justify-center gap-1.5 text-xs text-[var(--muted)]">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              We will also send an email to <strong>{user.email}</strong> as soon as your company is approved.
            </p>
          )}
        </Card>
      </main>
    </div>
  );
}

