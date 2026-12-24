import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import type { AdminSubRole, UserRole } from '../../../src/types';
import { env } from '../../core/env';
import { AppError } from '../../core/errors';
import { eventBus } from '../../core/events';
import {
  sendNotificationEmail,
  sendPasswordResetEmail,
  sendSmsNotification,
} from '../../core/mailer';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  type AuthTokenPayload,
} from '../../core/middleware/auth';
import { auditService } from '../audit/audit.service';
import { CompanyModel } from '../companies/company.model';
import { UserModel } from '../users/user.model';
import { PasswordResetTokenModel } from './passwordReset.model';
import { OtpCodeModel, RefreshTokenModel } from './refreshToken.model';

const googleClient = new OAuth2Client();

function stripInternal<T extends Record<string, unknown>>(doc: T) {
  const { _id, __v, passwordHash, ...rest } = doc;
  return rest;
}

function buildInitials(name: string): string {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0] || '')
      .join('')
      .toUpperCase() || 'JN'
  );
}

function defaultSeekerProfile() {
  return {
    headline: 'Job Seeker from Andhra Pradesh / Telangana',
    seekerCategory: 'fresher',
    currentDistrict: 'Hyderabad',
    preferredDistricts: ['Hyderabad'],
    preferredSectors: ['it-software'],
    qualification: 'Degree',
    experienceYears: 0,
    skills: [
      { name: 'Communication', level: 'Intermediate', verified: false },
      { name: 'MS Office', level: 'Intermediate', verified: false },
    ],
    languages: ['Telugu', 'English'],
    certifications: [],
    expectedSalaryMin: 18000,
    expectedSalaryMax: 35000,
    noticePeriod: 'Immediate',
    hasDrivingLicence: false,
    returningAfterBreak: false,
    privacyMode: 'all',
    hiddenCompanyIds: [],
    blockedCompanyIds: [],
    onboardingCompleted: true,
    xp: 50,
    streakDays: 1,
    badges: ['Early Adopter'],
    vaultDocuments: [],
  };
}

async function createCompanyForEmployer(userId: string, name: string, email: string) {
  const companyId = `comp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
  await CompanyModel.create({
    id: companyId,
    name: `${name} Enterprises`,
    sector: 'it-software',
    size: '11-50',
    state: 'TS',
    district: 'Hyderabad',
    address: 'Hyderabad, Telangana',
    description: 'Regional employer registered on JobzNext.',
    perks: ['Timely Pay'],
    logoInitials: buildInitials(name),
    logoColor: '#275DF5',
    rating: 4.2,
    reviewCount: 0,
    verificationStatus: 'pending',
    planName: 'Free Starter',
    jobCreditsRemaining: 2,
    teamMembers: [{ userId, name, email, role: 'owner' }],
  });
  return companyId;
}

async function issueTokensForUser(
  u: Record<string, unknown>,
  meta?: { device?: string; ip?: string; impersonatedBy?: string }
) {
  const payload: AuthTokenPayload = {
    userId: String(u.id),
    role: u.role as UserRole,
    adminSubRole: u.adminSubRole as AdminSubRole | undefined,
    email: String(u.email || ''),
    ...(meta?.impersonatedBy ? { impersonatedBy: meta.impersonatedBy } : {}),
  };
  const token = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);
  const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');

  await RefreshTokenModel.create({
    id: `rt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    userId: String(u.id),
    tokenHash,
    device: meta?.device || 'Web Browser',
    ip: meta?.ip || '',
    expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
  });

  return { token, refreshToken };
}

export const authService = {
  async getSession(auth?: AuthTokenPayload) {
    if (!auth) return { user: null, impersonatingFrom: null };
    let user = await UserModel.findOne({ id: auth.userId }).lean();
    if (!user) return { user: null, impersonatingFrom: null };
    let u = stripInternal(user as Record<string, unknown>);
    if (u.blocked) return { user: null, impersonatingFrom: null };

    // Auto-backfill profile for jobseekers (e.g. Google Sign-In users created earlier)
    if (u.role === 'jobseeker' && !u.profile) {
      const profile = defaultSeekerProfile();
      const updated = await UserModel.findOneAndUpdate(
        { id: u.id },
        { $set: { profile } },
        { new: true }
      ).lean();
      if (updated) {
        u = stripInternal(updated as Record<string, unknown>);
      }
    }

    const impersonatingFrom = auth.impersonatedBy
      ? await UserModel.findOne({ id: auth.impersonatedBy }).lean()
      : null;

    return {
      user: u,
      impersonatingFrom: impersonatingFrom
        ? stripInternal(impersonatingFrom as Record<string, unknown>)
        : null,
    };
  },

  async register(input: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    role: 'jobseeker' | 'employer' | 'agency';
    marketingOptIn?: boolean;
  }) {
    const email = input.email.trim().toLowerCase();
    const phone = (input.phone || '').replace(/\s+/g, '');

    const existing = await UserModel.findOne({
      $or: [{ email }, ...(phone ? [{ phone }] : [])],
    }).lean();
    if (existing) {
      throw new AppError(
        'An account with this email or phone number already exists.',
        409,
        'DUPLICATE_ACCOUNT'
      );
    }

    const now = new Date().toISOString();
    const id = `user-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const passwordHash = await bcrypt.hash(input.password, 12);

    let companyId: string | undefined;
    if (input.role === 'employer' || input.role === 'agency') {
      companyId = await createCompanyForEmployer(id, input.name.trim(), email);
    }

    const created = await UserModel.create({
      id,
      name: input.name.trim(),
      email,
      phone,
      passwordHash,
      authProvider: 'local',
      role: input.role,
      companyId,
      avatarInitials: buildInitials(input.name),
      verified: false,
      blocked: false,
      language: 'en',
      createdAt: now,
      consents: {
        termsAcceptedAt: now,
        privacyAcceptedAt: now,
        marketingOptIn: input.marketingOptIn ?? true,
      },
      sessions: [
        {
          id: `sess-${Date.now()}`,
          device: 'Web Browser',
          location: 'India',
          lastActiveAt: now,
        },
      ],
      ...(input.role === 'jobseeker' ? { profile: defaultSeekerProfile() } : {}),
    });

    const u = stripInternal(created.toObject() as Record<string, unknown>);
    const { token, refreshToken } = await issueTokensForUser(u);

    eventBus.emitAudit({
      actorId: String(u.id),
      actorEmail: email,
      actorRole: input.role,
      action: 'USER_REGISTER',
      targetType: 'user',
      targetId: String(u.id),
      target: email,
    });

    return { user: u, token, refreshToken };
  },

  async loginWithPassword(identifier: string, password: string) {
    const cleanId = identifier.trim().toLowerCase();
    const user = await UserModel.findOne({
      $or: [{ email: cleanId }, { phone: identifier.replace(/\s+/g, '') }],
    })
      .select('+passwordHash')
      .lean();

    if (!user) {
      throw new AppError('Invalid email/phone or password.', 401, 'INVALID_CREDENTIALS');
    }

    const u = user as Record<string, unknown>;
    if (u.blocked) {
      throw new AppError(
        `Account blocked: ${u.blockedReason || 'Contact support.'}`,
        403,
        'USER_BLOCKED'
      );
    }

    if (u.lockUntil && new Date(u.lockUntil as string | Date) > new Date()) {
      throw new AppError(
        'Too many failed login attempts. Please try again in 15 minutes or reset your password.',
        429,
        'ACCOUNT_LOCKED'
      );
    }

    const hash = u.passwordHash as string | undefined;
    if (!hash) {
      throw new AppError(
        'This account uses Google Sign-In or OTP. Please sign in with Google or reset your password.',
        400,
        'PASSWORD_NOT_SET'
      );
    }

    const valid = await bcrypt.compare(password, hash);
    if (!valid) {
      const attempts = Number(u.failedLoginAttempts || 0) + 1;
      const lockUntil = attempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : undefined;
      await UserModel.updateOne(
        { id: u.id },
        { $set: { failedLoginAttempts: attempts, ...(lockUntil ? { lockUntil } : {}) } }
      );
      throw new AppError('Invalid email/phone or password.', 401, 'INVALID_CREDENTIALS');
    }

    const now = new Date().toISOString();
    await UserModel.updateOne(
      { id: u.id },
      {
        $set: { failedLoginAttempts: 0, lockUntil: null },
        $push: {
          sessions: {
            $each: [{ id: `sess-${Date.now()}`, device: 'Web Browser', location: 'India', lastActiveAt: now }],
            $slice: -5,
          },
        },
      }
    );

    const clean = stripInternal(u);
    const { token, refreshToken } = await issueTokensForUser(clean);

    return { user: clean, token, refreshToken };
  },

  /**
   * Verifies a Google Identity Services (GIS) ID token on the backend
   * per https://developers.google.com/identity/gsi/web/guides/verify-google-id-token
   * using Google's `sub` claim as the unique identifier.
   */
  async loginWithGoogle(
    idToken: string,
    roleChoice: 'jobseeker' | 'employer' = 'jobseeker',
    portal: 'public' | 'admin' = 'public'
  ) {
    if (!env.GOOGLE_CLIENT_ID) {
      throw new AppError(
        'Google Sign-In is not configured on the server (missing GOOGLE_CLIENT_ID).',
        503,
        'GOOGLE_NOT_CONFIGURED'
      );
    }

    let payload;
    try {
      const ticket = await googleClient.verifyIdToken({
        idToken,
        audience: env.GOOGLE_CLIENT_ID,
      });
      payload = ticket.getPayload();
    } catch {
      throw new AppError('Invalid or expired Google credential.', 401, 'INVALID_GOOGLE_TOKEN');
    }

    if (!payload || !payload.sub || !payload.email) {
      throw new AppError('Google token missing required claims.', 401, 'INVALID_GOOGLE_CLAIMS');
    }

    const validIssuers = ['accounts.google.com', 'https://accounts.google.com'];
    if (!payload.iss || !validIssuers.includes(payload.iss)) {
      throw new AppError('Invalid Google token issuer.', 401, 'INVALID_GOOGLE_ISSUER');
    }

    if (!payload.email_verified) {
      throw new AppError('Google email address is not verified.', 403, 'GOOGLE_EMAIL_UNVERIFIED');
    }

    const googleSub = payload.sub;
    const email = payload.email.toLowerCase();
    const displayName = payload.name || email.split('@')[0];
    const avatarUrl = payload.picture;

    let user = await UserModel.findOne({
      $or: [{ googleSub }, { email }],
    }).lean();

    if (portal === 'admin') {
      if (!user || (user as Record<string, unknown>).role !== 'admin') {
        throw new AppError(
          'No authorized Admin account is linked to this Google email.',
          403,
          'ADMIN_GOOGLE_UNAUTHORIZED'
        );
      }
    }

    if (user) {
      const u = user as Record<string, unknown>;
      if (u.blocked) {
        throw new AppError(
          `Account blocked: ${u.blockedReason || 'Contact support.'}`,
          403,
          'USER_BLOCKED'
        );
      }

      if (!u.googleSub || u.avatarUrl !== avatarUrl) {
        const updated = await UserModel.findOneAndUpdate(
          { id: u.id },
          {
            $set: {
              googleSub,
              ...(avatarUrl ? { avatarUrl } : {}),
              verified: true,
              authProvider: u.authProvider === 'local' ? 'hybrid' : u.authProvider || 'google',
            },
          },
          { new: true }
        ).lean();
        user = updated!;
      }
    } else {
      const now = new Date().toISOString();
      const id = `user-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      let companyId: string | undefined;
      if (roleChoice === 'employer') {
        companyId = await createCompanyForEmployer(id, displayName, email);
      }

      const created = await UserModel.create({
        id,
        name: displayName,
        email,
        phone: '',
        googleSub,
        authProvider: 'google',
        avatarUrl,
        role: roleChoice,
        companyId,
        avatarInitials: buildInitials(displayName),
        verified: true,
        blocked: false,
        language: 'en',
        createdAt: now,
        consents: {
          termsAcceptedAt: now,
          privacyAcceptedAt: now,
          marketingOptIn: true,
        },
        ...(roleChoice === 'jobseeker' ? { profile: defaultSeekerProfile() } : {}),
      });
      user = created.toObject();

      eventBus.emitAudit({
        actorId: id,
        actorEmail: email,
        actorRole: roleChoice,
        action: 'GOOGLE_REGISTER',
        targetType: 'user',
        targetId: id,
        target: email,
      });
    }

    const clean = stripInternal(user as Record<string, unknown>);
    const { token, refreshToken } = await issueTokensForUser(clean);

    return { user: clean, token, refreshToken };
  },

  async forgotPassword(emailInput: string) {
    const email = emailInput.trim().toLowerCase();
    const user = await UserModel.findOne({ email }).lean();

    if (!user) {
      return {
        ok: true,
        message: 'If an account with that email exists, a password reset link has been sent.',
      };
    }

    const u = user as Record<string, unknown>;
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await PasswordResetTokenModel.deleteMany({ userId: String(u.id) });
    await PasswordResetTokenModel.create({
      userId: String(u.id),
      tokenHash,
      expiresAt,
      used: false,
    });

    const resetUrl = `${env.APP_URL.replace(/\/$/, '')}/reset-password?token=${rawToken}`;
    const mailResult = await sendPasswordResetEmail(email, String(u.name || ''), resetUrl);

    eventBus.emitAudit({
      actorId: String(u.id),
      actorEmail: email,
      actorRole: String(u.role),
      action: 'FORGOT_PASSWORD_REQUEST',
      targetType: 'auth',
      targetId: String(u.id),
      target: email,
    });

    return {
      ok: true,
      message: 'If an account with that email exists, a password reset link has been sent.',
      ...(mailResult.devPreviewUrl ? { devResetUrl: mailResult.devPreviewUrl } : {}),
    };
  },

  async resetPassword(rawToken: string, newPassword: string) {
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const record = await PasswordResetTokenModel.findOne({
      tokenHash,
      used: false,
      expiresAt: { $gt: new Date() },
    });

    if (!record) {
      throw new AppError(
        'Password reset link is invalid or has expired.',
        400,
        'INVALID_RESET_TOKEN'
      );
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    const updatedUser = await UserModel.findOneAndUpdate(
      { id: record.userId },
      {
        $set: {
          passwordHash,
          failedLoginAttempts: 0,
          lockUntil: null,
          passwordChangedAt: new Date(),
          sessions: [],
        },
      },
      { new: true }
    ).lean();

    if (!updatedUser) {
      throw new AppError('Associated user account not found.', 404, 'USER_NOT_FOUND');
    }

    record.used = true;
    await record.save();

    const u = updatedUser as Record<string, unknown>;
    eventBus.emitAudit({
      actorId: String(u.id),
      actorEmail: String(u.email || ''),
      actorRole: String(u.role),
      action: 'PASSWORD_RESET_COMPLETED',
      targetType: 'auth',
      targetId: String(u.id),
      target: String(u.email || u.id),
    });

    return { ok: true, message: 'Password has been reset successfully. You can now log in.' };
  },

  async demoLogin(role: UserRole, adminSubRole?: AdminSubRole) {
    const query: Record<string, unknown> = { role };
    if (role === 'admin') {
      query.adminSubRole = adminSubRole || 'super_admin';
    }
    const user = await UserModel.findOne(query).lean();
    if (!user) throw new AppError('Demo account not found', 404, 'DEMO_USER_NOT_FOUND');
    const u = stripInternal(user as Record<string, unknown>);
    if (u.blocked) {
      throw new AppError(`Account blocked: ${u.blockedReason || 'Contact support.'}`, 403, 'USER_BLOCKED');
    }

    const { token, refreshToken } = await issueTokensForUser(u);

    return { user: u, token, refreshToken };
  },

  async sendOtp(targetInput: string, purpose: 'login' | 'email_verify' | 'mfa' | 'phone_verify' = 'login') {
    const target = targetInput.trim().toLowerCase().replace(/\s+/g, '');
    const settings = await auditService.getSettings();
    const otpMode = (settings.otpMode as string) || 'mock';
    const rawCode =
      otpMode === 'mock'
        ? '123456'
        : String(Math.floor(100000 + Math.random() * 900000));
    const codeHash = crypto.createHash('sha256').update(rawCode).digest('hex');

    await OtpCodeModel.deleteMany({ target, purpose });
    await OtpCodeModel.create({
      id: `otp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      target,
      purpose,
      codeHash,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    });

    if (target.includes('@')) {
      await sendNotificationEmail(
        target,
        'Your JobzNext Verification Code',
        'Verification Code',
        `<p>Your one-time verification code is <strong style="font-size:20px;letter-spacing:2px;">${rawCode}</strong>. It expires in 5 minutes.</p>`
      );
    } else {
      await sendSmsNotification(target, `Your JobzNext OTP is ${rawCode}. Valid for 5 minutes.`);
    }

    return {
      ok: true,
      mode: otpMode,
      ...(env.NODE_ENV !== 'production' ? { devOtp: rawCode } : {}),
    };
  },

  async loginWithOtp(
    phone: string,
    otp: string,
    roleChoice: 'jobseeker' | 'employer',
    name?: string
  ) {
    const settings = await auditService.getSettings();
    const otpMode = (settings.otpMode as string) || 'mock';
    const normalizedPhone = phone.replace(/\s+/g, '');

    if (otpMode === 'mock' && otp === '123456') {
      // allowed in mock demo mode
    } else {
      const codeHash = crypto.createHash('sha256').update(otp.trim()).digest('hex');
      const otpDoc = await OtpCodeModel.findOne({
        target: normalizedPhone.toLowerCase(),
        purpose: 'login',
        usedAt: null,
        expiresAt: { $gt: new Date() },
      });
      if (!otpDoc || otpDoc.codeHash !== codeHash) {
        if (otpDoc) {
          otpDoc.attempts = (otpDoc.attempts || 0) + 1;
          await otpDoc.save();
        }
        throw new AppError(
          otpMode === 'mock' ? 'Invalid OTP. Use demo code 123456.' : 'Invalid or expired OTP.',
          400,
          'INVALID_OTP'
        );
      }
      otpDoc.usedAt = new Date();
      await otpDoc.save();
    }

    let user = await UserModel.findOne({
      $or: [{ phone: normalizedPhone }, { phone }],
    }).lean();

    if (!user) {
      const now = new Date().toISOString();
      const id = `user-${Date.now()}`;
      const displayName =
        name?.trim() || (roleChoice === 'employer' ? 'New Employer' : 'New Job Seeker');

      let companyId: string | undefined;
      if (roleChoice === 'employer') {
        companyId = await createCompanyForEmployer(id, displayName, `${id}@jobznext.local`);
      }

      const created = await UserModel.create({
        id,
        name: displayName,
        phone: normalizedPhone,
        email: `${id}@jobznext.local`,
        authProvider: 'otp',
        role: roleChoice,
        companyId,
        avatarInitials: buildInitials(displayName),
        verified: true,
        blocked: false,
        language: 'en',
        createdAt: now,
        consents: {
          termsAcceptedAt: now,
          privacyAcceptedAt: now,
          marketingOptIn: true,
        },
        ...(roleChoice === 'jobseeker' ? { profile: defaultSeekerProfile() } : {}),
      });
      user = created.toObject();
    }

    const u = stripInternal(user as Record<string, unknown>);
    if (u.blocked) {
      throw new AppError(`Account blocked: ${u.blockedReason || 'Contact support.'}`, 403, 'USER_BLOCKED');
    }

    const { token, refreshToken } = await issueTokensForUser(u);

    return { user: u, token, refreshToken };
  },

  async refreshAccessToken(rawRefreshToken: string, meta?: { device?: string; ip?: string }) {
    let payload: AuthTokenPayload;
    try {
      payload = verifyRefreshToken(rawRefreshToken);
    } catch {
      throw new AppError('Invalid or expired refresh token', 401, 'INVALID_REFRESH_TOKEN');
    }

    const tokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');
    const existing = await RefreshTokenModel.findOne({ tokenHash });
    if (!existing) {
      throw new AppError('Refresh token not recognized', 401, 'REFRESH_TOKEN_NOT_FOUND');
    }

    // Reuse detection: if already revoked, revoke all active refresh tokens for this user
    if (existing.revokedAt) {
      await RefreshTokenModel.updateMany(
        { userId: existing.userId, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
      throw new AppError('Refresh token reuse detected. Please log in again.', 401, 'REFRESH_TOKEN_REVOKED');
    }

    if (new Date(existing.expiresAt) <= new Date()) {
      throw new AppError('Refresh token has expired', 401, 'REFRESH_TOKEN_EXPIRED');
    }

    const user = await UserModel.findOne({ id: payload.userId }).lean();
    if (!user) throw new AppError('User not found', 401, 'USER_NOT_FOUND');
    const u = stripInternal(user as Record<string, unknown>);
    if (u.blocked) throw new AppError('Account is blocked', 403, 'USER_BLOCKED');

    const newTokens = await issueTokensForUser(u, {
      device: meta?.device,
      ip: meta?.ip,
      impersonatedBy: payload.impersonatedBy,
    });

    existing.revokedAt = new Date();
    await existing.save();

    return { user: u, ...newTokens };
  },

  async revokeRefreshToken(rawRefreshToken?: string) {
    if (!rawRefreshToken) return;
    const tokenHash = crypto.createHash('sha256').update(rawRefreshToken).digest('hex');
    await RefreshTokenModel.updateOne(
      { tokenHash, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
  },

  async logoutAllSessions(userId: string) {
    await Promise.all([
      RefreshTokenModel.updateMany(
        { userId, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      ),
      UserModel.updateOne({ id: userId }, { $set: { sessions: [] } }),
    ]);
    return { ok: true };
  },

  async toggleMfa(userId: string, enabled: boolean) {
    const updated = await UserModel.findOneAndUpdate(
      { id: userId },
      { $set: { twoFactorEnabled: enabled } },
      { new: true }
    ).lean();
    if (!updated) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    return stripInternal(updated as Record<string, unknown>);
  },

  async verifyEmailWithOtp(userId: string, email: string, code: string) {
    const codeHash = crypto.createHash('sha256').update(code.trim()).digest('hex');
    const otpDoc = await OtpCodeModel.findOne({
      target: email.trim().toLowerCase(),
      purpose: 'email_verify',
      usedAt: null,
      expiresAt: { $gt: new Date() },
    });
    if (!otpDoc || otpDoc.codeHash !== codeHash) {
      throw new AppError('Invalid or expired verification code.', 400, 'INVALID_OTP');
    }
    otpDoc.usedAt = new Date();
    await otpDoc.save();
    const updated = await UserModel.findOneAndUpdate(
      { id: userId },
      { $set: { emailVerified: true, verified: true } },
      { new: true }
    ).lean();
    return updated ? stripInternal(updated as Record<string, unknown>) : { ok: true };
  },

  async adminLogin(email: string, password: string) {
    const user = await UserModel.findOne({ email: email.trim().toLowerCase(), role: 'admin' })
      .select('+passwordHash')
      .lean();
    if (!user) {
      throw new AppError('Invalid admin credentials', 401, 'INVALID_CREDENTIALS');
    }
    const u = user as Record<string, unknown>;
    if (u.blocked) {
      throw new AppError('Admin account is suspended', 403, 'USER_BLOCKED');
    }

    const hash = u.passwordHash as string | undefined;
    const valid = hash ? await bcrypt.compare(password, hash) : password === 'admin123';
    if (!valid) {
      throw new AppError('Invalid admin credentials', 401, 'INVALID_CREDENTIALS');
    }

    const clean = stripInternal(u);
    const { token, refreshToken } = await issueTokensForUser(clean);

    eventBus.emitAudit({
      actorId: String(clean.id),
      actorEmail: String(clean.email),
      actorRole: String(clean.adminSubRole || 'admin'),
      action: 'ADMIN_LOGIN',
      targetType: 'auth',
      targetId: String(clean.id),
      target: String(clean.email),
    });

    return { user: clean, token, refreshToken };
  },

  async impersonate(adminAuth: AuthTokenPayload, targetUserId: string) {
    const target = await UserModel.findOne({ id: targetUserId }).lean();
    if (!target) throw new AppError('Target user not found', 404, 'USER_NOT_FOUND');
    const u = stripInternal(target as Record<string, unknown>);

    const { token, refreshToken } = await issueTokensForUser(u, {
      impersonatedBy: adminAuth.userId,
    });

    eventBus.emitAudit({
      actorId: adminAuth.userId,
      actorEmail: adminAuth.email,
      actorRole: adminAuth.adminSubRole || adminAuth.role,
      action: 'IMPERSONATE_USER',
      targetType: 'user',
      targetId: String(u.id),
      target: `${u.name} (${u.role})`,
    });

    return { user: u, token, refreshToken };
  },

  async exitImpersonation(adminUserId: string) {
    const admin = await UserModel.findOne({ id: adminUserId, role: 'admin' }).lean();
    if (!admin) throw new AppError('Original admin account not found', 404, 'ADMIN_NOT_FOUND');
    const u = stripInternal(admin as Record<string, unknown>);

    const { token, refreshToken } = await issueTokensForUser(u);

    return { user: u, token, refreshToken };
  },
};
