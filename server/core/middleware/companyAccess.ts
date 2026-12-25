import type { NextFunction, Request, Response } from 'express';
import { CompanyModel } from '../../modules/companies/company.model';
import { UserModel } from '../../modules/users/user.model';
import { AppError } from '../errors';

export type RecruiterPermissionKey =
  | 'canPostJobs'
  | 'canSearchCandidates'
  | 'canDownloadResumes'
  | 'canScheduleInterviews';

export interface AuthorizedCompanyContext {
  user: Record<string, unknown>;
  company: Record<string, unknown>;
  companyId: string;
}

/**
 * Resolves the authorized companyId for the current user and prevents cross-tenant access.
 */
export async function getAuthorizedCompanyContext(
  req: Request,
  requestedCompanyId?: string
): Promise<AuthorizedCompanyContext> {
  if (!req.auth) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }
  const userDoc = await UserModel.findOne({ id: req.auth.userId }).lean();
  if (!userDoc) {
    throw new AppError('User account not found', 401, 'UNAUTHORIZED');
  }
  const user = userDoc as Record<string, unknown>;
  const userCompanyId = user.companyId ? String(user.companyId) : undefined;

  if (req.auth.role === 'admin') {
    const targetId = requestedCompanyId || userCompanyId;
    if (!targetId) {
      throw new AppError('Company ID is required', 400, 'NO_COMPANY');
    }
    const comp = await CompanyModel.findOne({ id: targetId }).lean();
    if (!comp) throw new AppError('Company not found', 404, 'COMPANY_NOT_FOUND');
    return { user, company: comp as Record<string, unknown>, companyId: targetId };
  }

  if (!userCompanyId) {
    throw new AppError('No company linked to this account', 400, 'NO_COMPANY');
  }
  if (requestedCompanyId && requestedCompanyId !== userCompanyId) {
    throw new AppError('Not authorized to access another company', 403, 'FORBIDDEN');
  }

  const comp = await CompanyModel.findOne({ id: userCompanyId }).lean();
  if (!comp) throw new AppError('Company not found', 404, 'COMPANY_NOT_FOUND');
  return { user, company: comp as Record<string, unknown>, companyId: userCompanyId };
}

/**
 * Checks whether the authenticated user has the given recruiter permission on their company.
 */
export async function assertRecruiterPermission(
  req: Request,
  perm: RecruiterPermissionKey,
  requestedCompanyId?: string
): Promise<AuthorizedCompanyContext> {
  const ctx = await getAuthorizedCompanyContext(req, requestedCompanyId);
  if (req.auth?.role === 'admin') return ctx;

  const { user, company } = ctx;
  if (user.employerTeamRole === 'owner') return ctx;

  const members = Array.isArray(company.teamMembers)
    ? (company.teamMembers as Record<string, unknown>[])
    : [];
  const emailLower = String(user.email || '').toLowerCase();
  const member = members.find(
    (m) =>
      String(m.userId || '') === String(user.id || '') ||
      String(m.email || '').toLowerCase() === emailLower
  );

  if (member) {
    if (member.status && member.status !== 'active') {
      throw new AppError('Your recruiter team access is currently inactive.', 403, 'ACCOUNT_INACTIVE');
    }
    if (member.role === 'owner') return ctx;
    const perms = (member.permissions as Record<string, unknown> | undefined) || {};
    if (perms[perm] === false) {
      throw new AppError(`Missing recruiter permission: ${perm}`, 403, 'PERMISSION_DENIED');
    }
    return ctx;
  }

  if (user.employerTeamRole === 'viewer') {
    throw new AppError(`Missing recruiter permission: ${perm}`, 403, 'PERMISSION_DENIED');
  }

  return ctx;
}

export function requireRecruiterPermission(perm: RecruiterPermissionKey) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (req.auth?.role === 'admin') {
        next();
        return;
      }
      await assertRecruiterPermission(req, perm);
      next();
    } catch (err) {
      next(err);
    }
  };
}

export async function assertVerifiedCompany(req: Request, requestedCompanyId?: string) {
  if (req.auth?.role === 'admin') return;
  const { company } = await getAuthorizedCompanyContext(req, requestedCompanyId);
  if (String(company.verificationStatus || 'pending') !== 'approved') {
    throw new AppError(
      'Your company must complete onboarding and be approved by Admin before performing this action.',
      403,
      'COMPANY_NOT_VERIFIED'
    );
  }
}

export function requireVerifiedCompany() {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      await assertVerifiedCompany(req);
      next();
    } catch (err) {
      next(err);
    }
  };
}

