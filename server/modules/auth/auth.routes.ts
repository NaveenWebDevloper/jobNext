import { Router, type Response } from 'express';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../../core/env';
import { optionalAuth, requireAuth } from '../../core/middleware/auth';
import { requireAdminSubRole } from '../../core/middleware/rbac';
import { asyncHandler, validateBody } from '../../core/middleware/validate';
import { authService } from './auth.service';

export const authRouter = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  validate: false,
  keyGenerator: (req) => {
    const rawIp =
      req.ip ||
      (Array.isArray(req.headers['x-forwarded-for'])
        ? req.headers['x-forwarded-for'][0]
        : req.headers['x-forwarded-for']) ||
      req.socket?.remoteAddress;
    return rawIp ? ipKeyGenerator(rawIp) : 'unknown';
  },
  message: { error: 'Too many authentication attempts. Please try again later.', code: 'RATE_LIMITED' },
});

function setAuthCookie(res: Response, token: string) {
  res.cookie('jobznext_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
    maxAge: 24 * 60 * 60 * 1000,
  });
}

authRouter.get(
  '/session',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const session = await authService.getSession(req.auth);
    res.json(session);
  })
);

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Valid email is required'),
  phone: z.string().optional(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['jobseeker', 'employer', 'agency']).default('jobseeker'),
  marketingOptIn: z.boolean().optional(),
});

authRouter.post(
  '/register',
  authLimiter,
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    const { user, token } = await authService.register(req.body);
    setAuthCookie(res, token);
    res.status(201).json({ user, token });
  })
);

const loginSchema = z.object({
  identifier: z.string().min(3, 'Email or phone is required'),
  password: z.string().min(1, 'Password is required'),
});

authRouter.post(
  '/login',
  authLimiter,
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const { user, token } = await authService.loginWithPassword(
      req.body.identifier,
      req.body.password
    );
    setAuthCookie(res, token);
    res.json({ user, token });
  })
);

const googleLoginSchema = z.object({
  idToken: z.string().min(10, 'Google ID token is required'),
  roleChoice: z.enum(['jobseeker', 'employer']).optional(),
  portal: z.enum(['public', 'admin']).optional(),
});

authRouter.post(
  '/google',
  authLimiter,
  validateBody(googleLoginSchema),
  asyncHandler(async (req, res) => {
    const { user, token } = await authService.loginWithGoogle(
      req.body.idToken,
      req.body.roleChoice || 'jobseeker',
      req.body.portal || 'public'
    );
    setAuthCookie(res, token);
    res.json({ user, token });
  })
);

const forgotPasswordSchema = z.object({
  email: z.string().email('Valid email is required'),
});

authRouter.post(
  '/forgot-password',
  authLimiter,
  validateBody(forgotPasswordSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.forgotPassword(req.body.email);
    res.json(result);
  })
);

const resetPasswordSchema = z.object({
  token: z.string().min(16, 'Invalid reset token'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
});

authRouter.post(
  '/reset-password',
  authLimiter,
  validateBody(resetPasswordSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.resetPassword(req.body.token, req.body.newPassword);
    res.json(result);
  })
);

const demoLoginSchema = z.object({
  role: z.enum(['jobseeker', 'employer', 'agency', 'admin']),
  adminSubRole: z
    .enum(['super_admin', 'moderator', 'content_editor', 'support_agent', 'finance', 'sales_manager'])
    .optional(),
});

authRouter.post(
  '/demo-login',
  validateBody(demoLoginSchema),
  asyncHandler(async (req, res) => {
    if (env.NODE_ENV === 'production') {
      res.status(403).json({ error: 'Demo login is disabled in production', code: 'FORBIDDEN' });
      return;
    }
    const { user, token } = await authService.demoLogin(req.body.role, req.body.adminSubRole);
    setAuthCookie(res, token);
    res.json({ user, token });
  })
);

const otpLoginSchema = z.object({
  phone: z.string().min(6),
  otp: z.string().min(4),
  roleChoice: z.enum(['jobseeker', 'employer']),
  name: z.string().optional(),
});

authRouter.post(
  '/otp-login',
  authLimiter,
  validateBody(otpLoginSchema),
  asyncHandler(async (req, res) => {
    const { user, token } = await authService.loginWithOtp(
      req.body.phone,
      req.body.otp,
      req.body.roleChoice,
      req.body.name
    );
    setAuthCookie(res, token);
    res.json({ user, token });
  })
);

const adminLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

authRouter.post(
  '/admin-login',
  authLimiter,
  validateBody(adminLoginSchema),
  asyncHandler(async (req, res) => {
    const { user, token } = await authService.adminLogin(req.body.email, req.body.password);
    setAuthCookie(res, token);
    res.json({ user, token });
  })
);

authRouter.post(
  '/impersonate/:userId',
  requireAuth,
  requireAdminSubRole('super_admin'),
  asyncHandler(async (req, res) => {
    const { user, token } = await authService.impersonate(req.auth!, String(req.params.userId));
    setAuthCookie(res, token);
    res.json({ user, token });
  })
);

authRouter.post(
  '/exit-impersonation',
  requireAuth,
  asyncHandler(async (req, res) => {
    const adminId = req.auth?.impersonatedBy;
    if (!adminId) {
      res.status(400).json({ error: 'Not currently impersonating' });
      return;
    }
    const { user, token } = await authService.exitImpersonation(adminId);
    setAuthCookie(res, token);
    res.json({ user, token });
  })
);

authRouter.post('/logout', (_req, res) => {
  res.clearCookie('jobznext_token', {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
  });
  res.json({ ok: true });
});
