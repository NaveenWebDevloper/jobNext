import type { NextFunction, Request, Response } from 'express';
import type { AdminSubRole, UserRole } from '../../../src/types';
import { AppError } from '../errors';

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
      return;
    }
    if (!allowedRoles.includes(req.auth.role)) {
      next(new AppError('Insufficient role permissions', 403, 'FORBIDDEN'));
      return;
    }
    next();
  };
}

export function requireAdminSubRole(...allowedSubRoles: AdminSubRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth || req.auth.role !== 'admin') {
      next(new AppError('Admin access required', 403, 'FORBIDDEN'));
      return;
    }
    if (req.auth.adminSubRole === 'super_admin') {
      next();
      return;
    }
    if (!req.auth.adminSubRole || !allowedSubRoles.includes(req.auth.adminSubRole)) {
      next(new AppError('Insufficient admin sub-role permissions', 403, 'FORBIDDEN'));
      return;
    }
    next();
  };
}

