import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, m, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import { authService } from '../services/api';
import { useApp } from '../store/AppContext';
import { showBrowserNotification } from '../utils/browserNotifications';
import { AlertBox, Badge, Button, Input } from '../components/ui';
import { BrandLogo } from '../components/BrandLogo';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { getPostLoginRoute } from '../components/RouteGuards';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function evaluatePasswordStrength(pw: string) {
  const hasLen = pw.length >= 8;
  const hasNum = /\d/.test(pw);
  const hasUpperOrSym = /[A-Z]/.test(pw) || /[^A-Za-z0-9]/.test(pw);
  const hasLower = /[a-z]/.test(pw);
  const score = [hasLen, hasNum, hasUpperOrSym, hasLower && pw.length >= 10].filter(Boolean).length;
  const meta =
    score <= 1
      ? { label: 'Weak', barClass: 'bg-red-500', textClass: 'text-red-600 dark:text-red-400' }
      : score === 2
        ? { label: 'Fair', barClass: 'bg-amber-500', textClass: 'text-amber-600 dark:text-amber-400' }
        : score === 3
          ? { label: 'Good', barClass: 'bg-blue-500', textClass: 'text-blue-600 dark:text-blue-400' }
          : { label: 'Strong', barClass: 'bg-emerald-500', textClass: 'text-emerald-600 dark:text-emerald-400' };
  return { score, hasLen, hasNum, hasUpperOrSym, ...meta };
}

export function AuthPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { refreshSession, showToast } = useApp();
  const prefersReducedMotion = useReducedMotion();

  const [mode, setMode] = useState<'login' | 'register'>(
    searchParams.get('mode') === 'register' ? 'register' : 'login'
  );
  const [authMethod, setAuthMethod] = useState<'otp' | 'email' | 'forgot'>('email');
  const [roleChoice, setRoleChoice] = useState<'jobseeker' | 'employer'>('jobseeker');
  const [phone, setPhone] = useState('');
  const [fullName, setFullName] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [resendSec, setResendSec] = useState(0);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [captchaChecked, setCaptchaChecked] = useState(true);
  const [termsConsent, setTermsConsent] = useState(true);
  const [marketingConsent, setMarketingConsent] = useState(true);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [forgotNotice, setForgotNotice] = useState<{ message: string; devResetUrl?: string } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = mode === 'register' ? 'Create Account — JobzNext' : 'Login — JobzNext';
  }, [mode]);

  useEffect(() => {
    const paramMode = searchParams.get('mode') === 'register' ? 'register' : 'login';
    setMode(paramMode);
    setErrorMsg(null);
  }, [searchParams]);

  useEffect(() => {
    if (resendSec <= 0) return;
    const t = setTimeout(() => setResendSec((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendSec]);

  const isLocked = failedAttempts >= 5;
  const emailValid = EMAIL_REGEX.test(email.trim());
  const showEmailHints =
    mode === 'register' && email.trim().length >= 2 && !email.includes('@') && !/\s/.test(email);
  const pwStrength = useMemo(() => evaluatePasswordStrength(password), [password]);

  const handleOtpDigitChange = (idx: number, val: string) => {
    const clean = val.replace(/\D/g, '').slice(-1);
    const next = [...otpDigits];
    next[idx] = clean;
    setOtpDigits(next);
    if (clean && idx < 5) {
      otpRefs.current[idx + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[idx] && idx > 0) {
      otpRefs.current[idx - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i];
    }
    setOtpDigits(next);
    const focusIdx = Math.min(pasted.length, 5);
    otpRefs.current[focusIdx]?.focus();
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (phone.replace(/\D/g, '').length < 10) {
      setErrorMsg('Please enter a valid 10-digit mobile number.');
      return;
    }
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await authService.sendOtp(phone);
      setOtpSent(true);
      setResendSec(30);
      showToast(
        res.devOtp
          ? `OTP sent to your mobile number (Demo/Dev OTP: ${res.devOtp}).`
          : 'OTP sent to your mobile number.',
        'info'
      );
      setTimeout(() => otpRefs.current[0]?.focus(), 80);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked) return;
    if (otpDigits.join('').length < 6) {
      setErrorMsg('Please enter the complete 6-digit OTP.');
      return;
    }
    if (!termsConsent || !captchaChecked) {
      setErrorMsg('Please verify CAPTCHA and accept Terms & Privacy Policy.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const user = await authService.loginWithOtp(phone, otpDigits.join(''), roleChoice, fullName);
      await refreshSession();
      showToast(`Welcome, ${user.name}!`, 'success', {
        body:
          user.role === 'employer'
            ? 'Employer workspace ready. Complete company verification to unlock Resdex.'
            : 'Complete your profile & resume to get matched with verified employers.',
        soundCue: 'success',
      });
      if (user.notificationPreferences?.browserPush !== false) {
        showBrowserNotification({
          title: `Welcome to JobzNext, ${user.name}!`,
          body: 'Your account is active.',
        });
      }
      navigate(getPostLoginRoute(user));
    } catch (err) {
      setFailedAttempts((f) => f + 1);
      setErrorMsg(err instanceof Error ? err.message : 'OTP verification failed');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked) return;
    if (!captchaChecked || (mode === 'register' && !termsConsent)) {
      setErrorMsg('Please complete verification and accept Terms & Privacy Policy.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const user =
        mode === 'register'
          ? await authService.register({
              name: fullName.trim() || email.split('@')[0],
              email,
              phone,
              password,
              role: roleChoice,
              marketingOptIn: marketingConsent,
            })
          : await authService.loginWithPassword(email, password);
      await refreshSession();
      const isRegister = mode === 'register';
      const nextRoute = getPostLoginRoute(user);
      showToast(
        isRegister ? `Welcome to JobzNext, ${user.name}!` : `Signed in as ${user.name}`,
        'success',
        isRegister
          ? {
              body:
                user.role === 'employer' || user.role === 'agency'
                  ? 'Welcome email sent! Complete your company details, GSTIN & documents for Admin approval.'
                  : 'Welcome email sent! Complete your profile and start applying.',
              soundCue: 'success',
            }
          : nextRoute === '/employer/onboarding'
            ? { body: 'Complete your company profile & verification documents to continue.', soundCue: 'default' }
            : nextRoute === '/employer/pending-approval'
              ? { body: 'Your company verification is currently awaiting Admin approval.', soundCue: 'default' }
              : { soundCue: 'default' }
      );
      if (isRegister && user.notificationPreferences?.browserPush !== false) {
        showBrowserNotification({
          title: `Welcome to JobzNext, ${user.name}!`,
          body: 'A welcome email has been dispatched to your inbox.',
        });
      }
      navigate(nextRoute);
    } catch (err) {
      setFailedAttempts((f) => f + 1);
      setErrorMsg(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setErrorMsg(null);
    if (authMethod === 'forgot') setAuthMethod('email');
  };

  const switchMethod = (nextMethod: 'email' | 'otp' | 'forgot') => {
    setAuthMethod(nextMethod);
    setErrorMsg(null);
    setForgotNotice(null);
  };

  return (
    <div className="relative overflow-hidden py-8 sm:py-12">
      {/* Ambient Atmospheric Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            'radial-gradient(640px circle at 12% 18%, rgba(0, 82, 204, 0.09), transparent 60%), radial-gradient(560px circle at 88% 22%, rgba(255, 107, 0, 0.08), transparent 60%)',
        }}
      />
      {!prefersReducedMotion && (
        <>
          <m.div
            aria-hidden="true"
            animate={{ y: [0, -14, 0], x: [0, 10, 0] }}
            transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute -left-24 top-10 -z-10 h-72 w-72 rounded-full bg-[#0088FF]/10 blur-3xl"
          />
          <m.div
            aria-hidden="true"
            animate={{ y: [0, 16, 0], x: [0, -12, 0] }}
            transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute -right-24 bottom-8 -z-10 h-80 w-80 rounded-full bg-[#FF6B00]/10 blur-3xl"
          />
        </>
      )}

      <div className="mx-auto max-w-[1100px] px-4">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left Showcase Column (below card on mobile, left on desktop) */}
          <m.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            className="order-2 lg:order-1 lg:col-span-5 space-y-5"
          >
            <div className="hidden lg:block">
              <BrandLogo size="lg" />
            </div>

            <div className="space-y-2.5">
              <Badge tone="primary" className="shadow-xs">
                <Sparkles className="h-3.5 w-3.5" />
                {roleChoice === 'employer'
                  ? 'Employer & Recruiter Portal'
                  : 'AP & Telangana Career Network'}
              </Badge>
              <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text)] sm:text-3xl">
                {mode === 'register'
                  ? roleChoice === 'employer'
                    ? 'Hire verified local talent faster'
                    : 'Launch your next career move'
                  : roleChoice === 'employer'
                    ? 'Welcome back to Hiring Studio'
                    : 'Welcome back to JobzNext'}
              </h1>
              <p className="text-sm leading-relaxed text-[var(--muted)]">
                {roleChoice === 'employer'
                  ? 'Post verified jobs, manage candidate pipelines, and search Resdex across 59 districts.'
                  : 'Access verified openings across 26 AP & 33 Telangana districts, walk-in passes, and free AI resume tools.'}
              </p>
            </div>

            {/* Role-Reactive Animated Preview Card */}
            <AnimatePresence mode="wait">
              <m.div
                key={roleChoice}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8, scale: 0.98 }}
                transition={{ duration: 0.25, ease: 'easeOut' }}
                className="relative overflow-hidden rounded-3xl border border-[var(--border)]/85 bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] ring-1 ring-inset ring-white/60 dark:ring-white/[0.04]"
              >
                <div
                  className="pointer-events-none absolute inset-x-0 top-0 h-20 opacity-80"
                  style={{
                    background:
                      roleChoice === 'employer'
                        ? 'radial-gradient(ellipse 80% 90% at 50% 0%, rgba(255, 85, 0, 0.14), transparent 72%)'
                        : 'radial-gradient(ellipse 80% 90% at 50% 0%, rgba(0, 82, 204, 0.14), transparent 72%)',
                  }}
                />
                <div className="relative z-10 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4 text-[var(--primary)]" />
                      {roleChoice === 'employer' ? 'Smart Recruiter Insights' : 'Live Job Match Preview'}
                    </span>
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                      {roleChoice === 'employer' ? 'GSTIN Verified' : '94% Match'}
                    </span>
                  </div>

                  <div className="rounded-2xl border border-[var(--border)]/70 bg-[var(--surface-muted)]/75 p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[var(--text)]">
                        {roleChoice === 'employer'
                          ? 'Full-Stack & ITI Talent Pool'
                          : 'Verified Openings Near You'}
                      </span>
                      <span className="font-semibold text-[var(--primary)] tabular-nums">
                        {roleChoice === 'employer' ? '59 Districts' : '420+ Jobs'}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border)]">
                      <m.div
                        initial={{ width: 0 }}
                        animate={{ width: roleChoice === 'employer' ? '88%' : '94%' }}
                        transition={{ duration: 0.65, ease: 'easeOut' }}
                        className="h-full rounded-full bg-gradient-to-r from-[#0052CC] to-[#FF6B00]"
                      />
                    </div>
                    <p className="text-[11px] text-[var(--muted)]">
                      {roleChoice === 'employer'
                        ? 'Boolean Resdex search, 7-factor scoring & direct interview scheduling.'
                        : 'Bilingual Telugu/English ATS resumes, walk-in passes & instant alerts.'}
                    </p>
                  </div>

                  <ul className="space-y-2 text-xs text-[var(--text)] pt-1">
                    {(roleChoice === 'employer'
                      ? [
                          'GSTIN / CIN verified company badge boosts applicant trust.',
                          '7-factor AI candidate match scoring & shortlist folders.',
                          'Direct candidate messaging & scheduled walk-in management.',
                        ]
                      : [
                          'Verified employers with GSTIN/CIN checks across AP & TS.',
                          'Free bilingual (English & Telugu) resume builder & AI parser.',
                          'Direct recruiter chat, walk-in alerts & Govt job updates.',
                        ]
                    ).map((point) => (
                      <li key={point} className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </m.div>
            </AnimatePresence>

            <AlertBox tone="info" title="Zero Candidate Fee Guarantee">
              JobzNext never charges candidates. Never share OTPs with unknown callers or pay money for interviews.
            </AlertBox>
          </m.div>

          {/* Right Auth Studio Card */}
          <m.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.06, ease: 'easeOut' }}
            className="order-1 lg:order-2 lg:col-span-7 relative overflow-hidden rounded-3xl border border-[var(--border)]/90 bg-[var(--surface)] p-5 sm:p-8 shadow-[var(--shadow-card-hover)] ring-1 ring-inset ring-white/70 dark:ring-white/[0.04]"
          >
            {/* Brand Specular Top Accent */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#0052CC] via-[#0088FF] to-[#FF5500]" />

            <div className="space-y-5">
              {/* Mobile Logo + Mode Switcher Row */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
                <div className="relative inline-flex rounded-full border border-[var(--border)] bg-[var(--surface-muted)] p-1">
                  {(['login', 'register'] as const).map((tab) => {
                    const active = mode === tab;
                    return (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => switchMode(tab)}
                        className={`relative z-10 rounded-full px-4 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                          active ? 'text-white' : 'text-[var(--muted)] hover:text-[var(--text)]'
                        }`}
                      >
                        {active && (
                          <m.span
                            layoutId="authModePill"
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                            className="absolute inset-0 -z-10 rounded-full bg-gradient-to-r from-[#0A66EE] to-[#0048BA] shadow-sm"
                          />
                        )}
                        {tab === 'login' ? 'Login' : 'Register (2 steps)'}
                      </button>
                    );
                  })}
                </div>

                {/* Method Switcher */}
                {authMethod !== 'forgot' && (
                  <div className="relative inline-flex rounded-full border border-[var(--border)] bg-[var(--bg)] p-1">
                    {([
                      { id: 'email' as const, label: 'Email', icon: Mail },
                      { id: 'otp' as const, label: 'Mobile + OTP', icon: Phone },
                    ]).map((mItem) => {
                      const Icon = mItem.icon;
                      const active = authMethod === mItem.id;
                      return (
                        <button
                          key={mItem.id}
                          type="button"
                          onClick={() => switchMethod(mItem.id)}
                          className={`relative z-10 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                            active ? 'text-[var(--primary)]' : 'text-[var(--muted)] hover:text-[var(--text)]'
                          }`}
                        >
                          {active && (
                            <m.span
                              layoutId="authMethodPill"
                              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                              className="absolute inset-0 -z-10 rounded-full bg-[var(--surface)] shadow-xs border border-[var(--border)]/70"
                            />
                          )}
                          <Icon className="h-3 w-3" />
                          <span>{mItem.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Step 1: Tactile Role Choice Cards */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-bold text-[var(--text)]">
                    {mode === 'register' ? 'Step 1 · Choose your account type' : 'I am signing in as:'}
                  </p>
                  {mode === 'register' && (
                    <span className="text-[11px] font-semibold text-[var(--primary)]">
                      {roleChoice === 'jobseeker' ? 'Free forever for seekers' : 'Quick GSTIN verification next'}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {[
                    {
                      id: 'jobseeker' as const,
                      title: 'Looking for a job',
                      sub: 'Apply, track & build ATS resume',
                      icon: Briefcase,
                    },
                    {
                      id: 'employer' as const,
                      title: 'Hiring talent (Employer)',
                      sub: 'Post jobs & search Resdex',
                      icon: Building2,
                    },
                  ].map((rc) => {
                    const Icon = rc.icon;
                    const active = roleChoice === rc.id;
                    return (
                      <button
                        key={rc.id}
                        type="button"
                        onClick={() => setRoleChoice(rc.id)}
                        className={`group relative flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${
                          active
                            ? 'border-[var(--primary)] bg-[var(--primary-soft)]/70 shadow-[0_6px_18px_-6px_rgba(0,82,204,0.28)]'
                            : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--primary)]/40 hover:shadow-sm'
                        }`}
                      >
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${
                            active
                              ? 'bg-[var(--primary)] text-white shadow-xs'
                              : 'bg-[var(--surface-muted)] text-[var(--muted)]'
                          }`}
                        >
                          <Icon className="h-4.5 w-4.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-xs font-bold truncate ${
                              active ? 'text-[var(--primary)]' : 'text-[var(--text)]'
                            }`}
                          >
                            {rc.title}
                          </p>
                          <p className="text-[11px] text-[var(--muted)] truncate">{rc.sub}</p>
                        </div>
                        {active && (
                          <m.span
                            initial={prefersReducedMotion ? false : { scale: 0.5, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--primary)] text-white"
                          >
                            <Check className="h-3 w-3" />
                          </m.span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Google Identity Services (GIS) Sign-In */}
              <div className="rounded-2xl border border-[var(--border)]/70 bg-[var(--bg)]/70 p-2.5">
                <GoogleSignInButton
                  roleChoice={roleChoice}
                  portal="public"
                  text={mode === 'register' ? 'signup_with' : 'continue_with'}
                  onSuccess={async (u) => {
                    await refreshSession();
                    const nextRoute = getPostLoginRoute(u);
                    showToast(`Signed in with Google as ${u.name}`, 'success', {
                      body:
                        nextRoute === '/employer/onboarding'
                          ? 'Please complete your company profile, GSTIN & verification documents.'
                          : nextRoute === '/employer/pending-approval'
                            ? 'Your company verification is pending Admin approval.'
                            : undefined,
                      soundCue: 'success',
                    });
                    navigate(nextRoute);
                  }}
                  onError={(msg) => setErrorMsg(msg)}
                />
              </div>

              <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                <div className="h-px flex-1 bg-[var(--border)]" />
                <span>or continue with {authMethod === 'otp' ? 'mobile otp' : 'email'}</span>
                <div className="h-px flex-1 bg-[var(--border)]" />
              </div>

              {isLocked && (
                <AlertBox tone="danger" title="Too many failed attempts">
                  Account temporarily locked for security. Wait 15 minutes before retrying.
                </AlertBox>
              )}

              <AnimatePresence>
                {errorMsg && (
                  <m.div
                    initial={prefersReducedMotion ? false : { opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: [0, -5, 5, -3, 3, 0] }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
                    transition={{ duration: 0.32 }}
                  >
                    <AlertBox tone="danger">
                      <span>{errorMsg}</span>
                      {failedAttempts > 0 && failedAttempts < 5 && (
                        <span className="ml-2 text-[11px] opacity-80">
                          ({5 - failedAttempts} attempt{5 - failedAttempts === 1 ? '' : 's'} remaining)
                        </span>
                      )}
                    </AlertBox>
                  </m.div>
                )}
              </AnimatePresence>

              {/* Animated Method Panels */}
              <AnimatePresence mode="wait">
                {authMethod === 'otp' ? (
                  <m.form
                    key="otp-form"
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    onSubmit={otpSent ? handleVerifyOtp : handleSendOtp}
                    className="space-y-4"
                  >
                    {mode === 'register' && (
                      <div className="relative">
                        <Input
                          label="Full Name"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Enter your full name"
                          className="pl-9"
                          required
                        />
                        <UserIcon className="pointer-events-none absolute left-3 top-[34px] h-4 w-4 text-[var(--muted)]" />
                      </div>
                    )}
                    <div className="relative">
                      <Input
                        label="Mobile Number"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="pl-9"
                        required
                      />
                      <Phone className="pointer-events-none absolute left-3 top-[34px] h-4 w-4 text-[var(--muted)]" />
                    </div>

                    {otpSent && (
                      <m.div
                        initial={prefersReducedMotion ? false : { opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        className="space-y-2 rounded-2xl border border-[var(--primary)]/25 bg-[var(--primary-soft)]/35 p-3.5"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <label className="font-bold text-[var(--text)] flex items-center gap-1.5">
                            <KeyRound className="h-3.5 w-3.5 text-[var(--primary)]" />
                            Enter 6-digit OTP
                          </label>
                          <button
                            type="button"
                            disabled={resendSec > 0 || loading}
                            onClick={() => void handleSendOtp()}
                            className="font-semibold text-[var(--primary)] disabled:text-[var(--muted)] cursor-pointer"
                          >
                            {resendSec > 0 ? `Resend in ${resendSec}s` : 'Resend OTP'}
                          </button>
                        </div>
                        <div className="grid grid-cols-6 gap-2">
                          {otpDigits.map((d, i) => (
                            <input
                              key={i}
                              ref={(el) => {
                                otpRefs.current[i] = el;
                              }}
                              type="text"
                              inputMode="numeric"
                              maxLength={1}
                              aria-label={`OTP digit ${i + 1}`}
                              value={d}
                              onChange={(e) => handleOtpDigitChange(i, e.target.value)}
                              onKeyDown={(e) => handleOtpKeyDown(i, e)}
                              onPaste={handleOtpPaste}
                              className="h-11 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-center text-base font-bold text-[var(--text)] shadow-xs transition-all focus:scale-105 focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary-soft)]"
                            />
                          ))}
                        </div>
                        <p className="text-[11px] text-[var(--muted)]">Tip: You can paste all 6 digits at once.</p>
                      </m.div>
                    )}

                    {/* Verification & Consent */}
                    <div className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--bg)]/80 p-3.5 text-xs">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" checked={captchaChecked} onChange={(e) => setCaptchaChecked(e.target.checked)} />
                        <span>I am human (CAPTCHA verification)</span>
                      </label>
                      <label className="flex items-start gap-2 cursor-pointer">
                        <input type="checkbox" checked={termsConsent} onChange={(e) => setTermsConsent(e.target.checked)} />
                        <span>
                          I accept JobzNext{' '}
                          <Link to="/terms" className="text-[var(--primary)] underline">Terms</Link> &{' '}
                          <Link to="/privacy" className="text-[var(--primary)] underline">Privacy Policy</Link> (timestamped).
                        </span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" checked={marketingConsent} onChange={(e) => setMarketingConsent(e.target.checked)} />
                        <span>Send me job alerts &amp; walk-in reminders (optional)</span>
                      </label>
                    </div>

                    <Button type="submit" size="lg" className="group w-full" disabled={loading || isLocked}>
                      <Phone className="h-4 w-4" />
                      <span>{loading ? 'Processing...' : otpSent ? 'Verify & Continue' : 'Send OTP'}</span>
                      <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </Button>
                  </m.form>
                ) : authMethod === 'email' ? (
                  <m.form
                    key="email-form"
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    onSubmit={handleEmailAuth}
                    className="space-y-4"
                  >
                    {mode === 'register' && (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="relative">
                          <Input
                            label="Full Name"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Enter your full name"
                            className="pl-9"
                            required
                          />
                          <UserIcon className="pointer-events-none absolute left-3 top-[34px] h-4 w-4 text-[var(--muted)]" />
                        </div>
                        <div className="relative">
                          <Input
                            label="Mobile Number (optional)"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="+91 98765 43210"
                            className="pl-9"
                          />
                          <Phone className="pointer-events-none absolute left-3 top-[34px] h-4 w-4 text-[var(--muted)]" />
                        </div>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <div className="relative">
                        <Input
                          label="Email Address"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="pl-9 pr-9"
                          required
                        />
                        <Mail className="pointer-events-none absolute left-3 top-[34px] h-4 w-4 text-[var(--muted)]" />
                        {emailValid && (
                          <CheckCircle2
                            aria-label="Valid email format"
                            className="pointer-events-none absolute right-3 top-[34px] h-4 w-4 text-emerald-500"
                          />
                        )}
                      </div>
                      {showEmailHints && (
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--muted)]">
                          <span>Quick fill:</span>
                          {['@gmail.com', '@outlook.com'].map((dom) => (
                            <button
                              key={dom}
                              type="button"
                              onClick={() => setEmail(`${email.trim()}${dom}`)}
                              className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 font-medium text-[var(--text)] hover:border-[var(--primary)] hover:text-[var(--primary)] cursor-pointer"
                            >
                              {email.trim()}{dom}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <div className="relative">
                        <Input
                          label={mode === 'register' ? 'Password (min 8 chars)' : 'Password'}
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={mode === 'register' ? 'Create a strong password' : 'Enter your password'}
                          className="pl-9 pr-10"
                          required
                        />
                        <Lock className="pointer-events-none absolute left-3 top-[34px] h-4 w-4 text-[var(--muted)]" />
                        <button
                          type="button"
                          onClick={() => setShowPassword((s) => !s)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-[31px] rounded-lg p-1 text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)] cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>

                      {/* Intelligent Password Strength Meter in Register Mode */}
                      {mode === 'register' && password.length > 0 && (
                        <div className="rounded-xl border border-[var(--border)]/70 bg-[var(--bg)]/70 p-2.5 space-y-2">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-[var(--muted)] font-medium">Password strength</span>
                            <span className={`font-bold ${pwStrength.textClass}`}>{pwStrength.label}</span>
                          </div>
                          <div className="grid grid-cols-4 gap-1.5">
                            {[1, 2, 3, 4].map((idx) => (
                              <div
                                key={idx}
                                className={`h-1.5 rounded-full transition-colors duration-300 ${
                                  pwStrength.score >= idx ? pwStrength.barClass : 'bg-[var(--border)]'
                                }`}
                              />
                            ))}
                          </div>
                          <div className="flex flex-wrap gap-2 text-[10px]">
                            {[
                              { ok: pwStrength.hasLen, label: '8+ characters' },
                              { ok: pwStrength.hasNum, label: 'Contains number' },
                              { ok: pwStrength.hasUpperOrSym, label: 'Uppercase or symbol' },
                            ].map((rule) => (
                              <span
                                key={rule.label}
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${
                                  rule.ok
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                    : 'bg-[var(--surface-muted)] text-[var(--muted)]'
                                }`}
                              >
                                <Check className="h-2.5 w-2.5" />
                                {rule.label}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {mode === 'register' && (
                      <div className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--bg)]/80 p-3 text-xs">
                        <label className="flex items-start gap-2 cursor-pointer">
                          <input type="checkbox" checked={termsConsent} onChange={(e) => setTermsConsent(e.target.checked)} />
                          <span>
                            I accept JobzNext{' '}
                            <Link to="/terms" className="text-[var(--primary)] underline">Terms</Link> &amp;{' '}
                            <Link to="/privacy" className="text-[var(--primary)] underline">Privacy Policy</Link>.
                          </span>
                        </label>
                      </div>
                    )}

                    <div className="flex items-center justify-between text-xs">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" checked={captchaChecked} onChange={(e) => setCaptchaChecked(e.target.checked)} />
                        <span>CAPTCHA verified</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => switchMethod('forgot')}
                        className="font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>

                    <Button
                      type="submit"
                      size="lg"
                      variant={mode === 'register' ? 'secondary' : 'primary'}
                      className="group w-full"
                      disabled={loading || isLocked}
                    >
                      <Mail className="h-4 w-4" />
                      <span>
                        {loading
                          ? mode === 'register'
                            ? 'Creating Account...'
                            : 'Signing in...'
                          : mode === 'register'
                            ? 'Create Free Account'
                            : 'Sign in with Email'}
                      </span>
                      <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </Button>
                  </m.form>
                ) : (
                  <m.form
                    key="forgot-form"
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setLoading(true);
                      setErrorMsg(null);
                      try {
                        const res = await authService.forgotPassword(email);
                        setForgotNotice({ message: res.message, devResetUrl: res.devResetUrl });
                        showToast('Password reset requested.', 'success');
                      } catch (err) {
                        setErrorMsg(err instanceof Error ? err.message : 'Failed to send reset link.');
                      } finally {
                        setLoading(false);
                      }
                    }}
                    className="space-y-4"
                  >
                    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3 text-xs text-[var(--muted)]">
                      Enter your registered email address and we&apos;ll send a secure link to reset your password.
                    </div>
                    <div className="relative">
                      <Input
                        label="Registered Email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="pl-9"
                        required
                      />
                      <Mail className="pointer-events-none absolute left-3 top-[34px] h-4 w-4 text-[var(--muted)]" />
                    </div>
                    {forgotNotice && (
                      <AlertBox tone="success" title="Check your email">
                        <p>{forgotNotice.message}</p>
                        {forgotNotice.devResetUrl && (
                          <p className="mt-2">
                            Dev preview:{' '}
                            <a href={forgotNotice.devResetUrl} className="font-mono underline break-all">
                              {forgotNotice.devResetUrl}
                            </a>
                          </p>
                        )}
                      </AlertBox>
                    )}
                    <div className="flex gap-2">
                      <Button type="button" variant="outline" onClick={() => switchMethod('email')}>
                        Back to Login
                      </Button>
                      <Button type="submit" className="flex-1" disabled={loading}>
                        <Lock className="h-4 w-4" />
                        {loading ? 'Sending...' : 'Send Reset Link'}
                      </Button>
                    </div>
                  </m.form>
                )}
              </AnimatePresence>
            </div>
          </m.div>
        </div>
      </div>
    </div>
  );
}
