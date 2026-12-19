import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import type { UserRole } from '../types';
import { useApp } from '../store/AppContext';
import { AlertBox, Skeleton } from './ui';

export function RoleGuard({
  allowedRoles,
  redirectTo = '/login',
  children,
}: {
  allowedRoles: UserRole[];
  redirectTo?: string;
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
    const fallback =
      user.role === 'admin' ? '/admin' : user.role === 'employer' || user.role === 'agency' ? '/employer' : '/dashboard';
    return <Navigate to={fallback} replace />;
  }

  return <>{children}</>;
}
