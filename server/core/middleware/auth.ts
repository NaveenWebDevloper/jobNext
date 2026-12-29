import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { AdminSubRole, UserRole } from '../../../src/types';
import { UserModel } from '../../modules/users/user.model';
import { isDbConnected } from '../db';
import { env } from '../env';
import { AppError } from '../errors';

export interface AuthTokenPayload {
  userId: string;
  role: UserRole;
  adminSubRole?: AdminSubRole;
  email: string;
  impersonatedBy?: string;
  issuedAtMs?: number;
  iat?: number;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthTokenPayload;
      rawBody?: string;
    }
  }
}

export function signAccessToken(payload: AuthTokenPayload): string {
  const tokenPayload: AuthTokenPayload = {
    ...payload,
    issuedAtMs: payload.issuedAtMs ?? Date.now(),
  };
  return jwt.sign(tokenPayload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

export function signRefreshToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    jwtid: crypto.randomUUID(),
  });
}

export function verifyAccessToken(token: string): AuthTokenPayload {
  return jwt.verify(token, env.JWT_SECRET) as AuthTokenPayload;
}

export function verifyRefreshToken(token: string): AuthTokenPayload & { jti?: string } {
  return jwt.verify(token, env.JWT_REFRESH_SECRET) as AuthTokenPayload & { jti?: string };
}

export function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookieToken = req.cookies?.jobznext_token;
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return cookieToken;
  }
  return null;
}

function isTokenRevokedForUser(
  payload: AuthTokenPayload,
  user: { passwordChangedAt?: Date | string | null; tokensRevokedAt?: Date | string | null }
): boolean {
  const tokenIssuedMs =
    typeof payload.issuedAtMs === 'number'
      ? payload.issuedAtMs
      : typeof payload.iat === 'number'
        ? payload.iat * 1000
        : 0;
  if (!tokenIssuedMs) return false;
  const checkDates = [user.passwordChangedAt, user.tokensRevokedAt].filter(Boolean);
  for (const dt of checkDates) {
    const revokedMs = new Date(dt as Date | string).getTime();
    if (Number.isFinite(revokedMs) && tokenIssuedMs < revokedMs) {
      return true;
    }
  }
  return false;
}

/**
 * Attaches req.auth if a valid token is present, without failing if absent.
 */
export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (token) {
    try {
      const payload = verifyAccessToken(token);
      if (isDbConnected()) {
        const user = (await UserModel.findOne({ id: payload.userId })
          .select('blocked passwordChangedAt tokensRevokedAt')
          .lean()) as Record<string, unknown> | null;
        if (!user || user.blocked || isTokenRevokedForUser(payload, user)) {
          next();
          return;
        }
      }
      req.auth = payload;
    } catch {
      // ignore invalid/expired optional token
    }
  }
  next();
}

/**
 * Requires a valid authenticated JWT (and verifies the user is not blocked or session-revoked).
 */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (!token) {
    next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    return;
  }
  let payload: AuthTokenPayload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    next(new AppError('Invalid or expired session token', 401, 'TOKEN_INVALID'));
    return;
  }

  try {
    if (isDbConnected()) {
      const user = (await UserModel.findOne({ id: payload.userId })
        .select('blocked blockedReason passwordChangedAt tokensRevokedAt')
        .lean()) as Record<string, unknown> | null;
      if (!user) {
        next(new AppError('Account no longer exists', 401, 'UNAUTHORIZED'));
        return;
      }
      if (user.blocked) {
        next(
          new AppError(
            `Account blocked: ${String(user.blockedReason || 'Contact support.')}`,
            403,
            'USER_BLOCKED'
          )
        );
        return;
      }
      if (isTokenRevokedForUser(payload, user)) {
        next(new AppError('Session has been revoked. Please log in again.', 401, 'TOKEN_REVOKED'));
        return;
      }
    }
    req.auth = payload;
    next();
  } catch (err) {
    next(err);
  }
}

