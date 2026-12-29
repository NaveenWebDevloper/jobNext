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

function setAuthCookies(res: Response, token: string, refreshToken?: string) {
  res.cookie('jobznext_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
    maxAge: 24 * 60 * 60 * 1000,
  });
  if (refreshToken) {
    res.cookie('jobznext_refresh', refreshToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.NODE_ENV === 'production',
      path: '/',
      maxAge: 14 * 24 * 60 * 60 * 1000,
    });
  }
}

authRouter.get(
  '/session',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const lite = req.query.lite === '1' || req.query.lite === 'true';
    const session = await authService.getSession(req.auth, { lite });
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
    const { user, token, refreshToken } = await authService.register(req.body);
    setAuthCookies(res, token, refreshToken);
    res.status(201).json({ user, token, refreshToken });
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
    const { user, token, refreshToken } = await authService.loginWithPassword(
      req.body.identifier,
      req.body.password
    );
    setAuthCookies(res, token, refreshToken);
    res.json({ user, token, refreshToken });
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
    const { user, token, refreshToken } = await authService.loginWithGoogle(
      req.body.idToken,
      req.body.roleChoice || 'jobseeker',
      req.body.portal || 'public'
    );
    setAuthCookies(res, token, refreshToken);
    res.json({ user, token, refreshToken });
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
  authLimiter,
  validateBody(demoLoginSchema),
  asyncHandler(async (req, res) => {
    if (env.NODE_ENV === 'production' || (env.IS_VERCEL && process.env.ALLOW_DEMO_LOGIN !== 'true')) {
      res.status(403).json({ error: 'Demo login is disabled in production', code: 'FORBIDDEN' });
      return;
    }
    const { user, token, refreshToken } = await authService.demoLogin(req.body.role, req.body.adminSubRole);
    setAuthCookies(res, token, refreshToken);
    res.json({ user, token, refreshToken });
  })
);

const otpSendSchema = z.object({
  phone: z.string().min(6),
  purpose: z.enum(['login', 'phone_verify']).optional(),
});

authRouter.post(
  '/otp-send',
  authLimiter,
  validateBody(otpSendSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.sendOtp(req.body.phone, req.body.purpose || 'login');
    res.json(result);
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
    const { user, token, refreshToken } = await authService.loginWithOtp(
      req.body.phone,
      req.body.otp,
      req.body.roleChoice,
      req.body.name
    );
    setAuthCookies(res, token, refreshToken);
    res.json({ user, token, refreshToken });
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
    const { user, token, refreshToken } = await authService.adminLogin(req.body.email, req.body.password);
    setAuthCookies(res, token, refreshToken);
    res.json({ user, token, refreshToken });
  })
);

authRouter.post(
  '/refresh',
  authLimiter,
  asyncHandler(async (req, res) => {
    const rawRefreshToken =
      (req.cookies?.jobznext_refresh as string | undefined) ||
      (req.body?.refreshToken as string | undefined);
    if (!rawRefreshToken) {
      res.status(401).json({ error: 'Refresh token missing', code: 'REFRESH_TOKEN_MISSING' });
      return;
    }
    const { user, token, refreshToken } = await authService.refreshAccessToken(rawRefreshToken, {
      device: req.headers['user-agent']?.slice(0, 80),
      ip: req.ip,
    });
    setAuthCookies(res, token, refreshToken);
    res.json({ user, token, refreshToken });
  })
);

authRouter.post(
  '/mfa/toggle',
  requireAuth,
  authLimiter,
  asyncHandler(async (req, res) => {
    const updated = await authService.toggleMfa(req.auth!.userId, Boolean(req.body?.enabled));
    res.json({ user: updated });
  })
);

authRouter.post(
  '/email-verification/send',
  requireAuth,
  authLimiter,
  asyncHandler(async (req, res) => {
    res.json(await authService.sendOtp(req.auth!.email, 'email_verify'));
  })
);

authRouter.post(
  '/email-verification/verify',
  requireAuth,
  authLimiter,
  asyncHandler(async (req, res) => {
    const updated = await authService.verifyEmailWithOtp(
      req.auth!.userId,
      req.auth!.email,
      String(req.body?.code || '')
    );
    res.json({ user: updated });
  })
);

authRouter.post(
  '/impersonate/:userId',
  requireAuth,
  requireAdminSubRole('super_admin'),
  asyncHandler(async (req, res) => {
    const { user, token, refreshToken } = await authService.impersonate(req.auth!, String(req.params.userId));
    setAuthCookies(res, token, refreshToken);
    res.json({ user, token, refreshToken });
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
    const { user, token, refreshToken } = await authService.exitImpersonation(adminId);
    setAuthCookies(res, token, refreshToken);
    res.json({ user, token, refreshToken });
  })
);

authRouter.post(
  '/logout-all',
  requireAuth,
  asyncHandler(async (req, res) => {
    await authService.logoutAllSessions(req.auth!.userId);
    res.clearCookie('jobznext_token', {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.NODE_ENV === 'production',
      path: '/',
    });
    res.clearCookie('jobznext_refresh', {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.NODE_ENV === 'production',
      path: '/',
    });
    res.json({ ok: true });
  })
);

authRouter.post('/logout', asyncHandler(async (req, res) => {
  const rawRefreshToken =
    (req.cookies?.jobznext_refresh as string | undefined) ||
    (req.body?.refreshToken as string | undefined);
  await authService.revokeRefreshToken(rawRefreshToken);
  res.clearCookie('jobznext_token', {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
  });
  res.clearCookie('jobznext_refresh', {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
  });
  res.json({ ok: true });
}));
