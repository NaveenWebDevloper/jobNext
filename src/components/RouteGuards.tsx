import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import type { User, UserRole } from '../types';
import { useApp } from '../store/AppContext';
import { AlertBox, Skeleton } from './ui';

export function getPostLoginRoute(user: User): string {
  if (user.role === 'admin') return '/admin';
  if (user.role === 'employer' || user.role === 'agency' || user.role === 'recruiter') {
    const cs = user.companyStatus;
    if (!cs) return '/employer/onboarding';
    if (cs.verificationStatus === 'approved') return '/employer';
    if (!cs.onboardingSubmitted || cs.verificationStatus === 'needs_info') {
      return '/employer/onboarding';
    }
    return '/employer/pending-approval';
  }
  return '/dashboard';
}

export function RoleGuard({
  allowedRoles,
  redirectTo = '/login',
  requireVerifiedCompany = false,
  children,
}: {
  allowedRoles: UserRole[];
  redirectTo?: string;
  requireVerifiedCompany?: boolean;
  children: React.ReactNode;
}) {
  const { user, authLoading } = useApp();
  const location = useLocation();

  if (authLoading) {
    return (
      <div className="mx-auto max-w-5xl p-8 space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to={redirectTo} state={{ from: location.pathname }} replace />;
  }

  if (user.blocked) {
    return (
      <div className="mx-auto max-w-xl p-8">
        <AlertBox tone="danger" title="Account Blocked">
          Your account has been suspended ({user.blockedReason || 'Policy violation'}). Contact support@jobznext.com or file a grievance.
        </AlertBox>
      </div>
    );
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={getPostLoginRoute(user)} replace />;
  }

  if (
    requireVerifiedCompany &&
    ['employer', 'agency', 'recruiter'].includes(user.role) &&
    user.companyStatus?.verificationStatus !== 'approved'
  ) {
    const target = getPostLoginRoute(user);
    if (location.pathname !== target) {
      return <Navigate to={target} replace />;
    }
  }

  return <>{children}</>;
}
