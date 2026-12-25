import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Lock, Mail, Phone, ShieldCheck } from 'lucide-react';
import { authService } from '../services/api';
import { useApp } from '../store/AppContext';
import { showBrowserNotification } from '../utils/browserNotifications';
import { AlertBox, Button, Card, Input } from '../components/ui';
import { BrandLogo } from '../components/BrandLogo';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { getPostLoginRoute } from '../components/RouteGuards';

export function AuthPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { refreshSession, showToast } = useApp();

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
  const [captchaChecked, setCaptchaChecked] = useState(true);
  const [termsConsent, setTermsConsent] = useState(true);
  const [marketingConsent, setMarketingConsent] = useState(true);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [forgotNotice, setForgotNotice] = useState<{ message: string; devResetUrl?: string } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = 'Login or Register — JobzNext';
  }, []);

  useEffect(() => {
    if (resendSec <= 0) return;
    const t = setTimeout(() => setResendSec((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendSec]);

  const isLocked = failedAttempts >= 5;

  const handleOtpDigitChange = (idx: number, val: string) => {
    const clean = val.replace(/\D/g, '').slice(-1);
    const next = [...otpDigits];
    next[idx] = clean;
    setOtpDigits(next);
    if (clean && idx < 5) {
      otpRefs.current[idx + 1]?.focus();
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (phone.replace(/\D/g, '').length < 10) {
      setErrorMsg('Please enter a valid 10-digit mobile number.');
      return;
    }
    setErrorMsg(null);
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
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send OTP');
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked) return;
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

  const handleRoleChoiceChange = (choice: 'jobseeker' | 'employer') => {
    setRoleChoice(choice);
  };

  return (
    <div className="mx-auto max-w-[980px] px-4 py-10">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left: Platform Benefits & Trust */}
        <div className="lg:col-span-5 space-y-5">
          <BrandLogo size="lg" />
          <h1 className="text-2xl font-extrabold text-[var(--text)]">
            {mode === 'register' ? 'Create your free JobzNext account' : 'Login or Register on JobzNext'}
          </h1>
          <p className="text-sm text-[var(--muted)]">
            Access verified jobs across 26 AP & 33 Telangana districts, walk-in passes, and free resume tools.
          </p>

          <Card className="p-5 space-y-3 bg-gradient-to-br from-[var(--lavender-from)] to-[var(--lavender-to)]">
            <p className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[var(--primary)]" />
              Why JobzNext?
            </p>
            <ul className="space-y-2.5 text-xs text-[var(--text)]">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                <span>Verified employers with GSTIN/CIN checks across Andhra Pradesh & Telangana.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                <span>Free bilingual (English & Telugu) resume builder, AI cover notes, and interview prep.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                <span>Direct recruiter messaging, daily walk-in alerts, and Govt job notifications.</span>
              </li>
            </ul>
          </Card>

          <AlertBox tone="info" title="Zero Candidate Fee">
            Never share OTPs with unknown callers or pay money for interviews.
          </AlertBox>
        </div>

        {/* Right: Single Login/Register Card */}
        <Card className="lg:col-span-7 p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-4">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`rounded-full px-4 py-1.5 text-xs font-bold cursor-pointer ${
                  mode === 'login' ? 'bg-[var(--primary)] text-white' : 'text-[var(--muted)]'
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`rounded-full px-4 py-1.5 text-xs font-bold cursor-pointer ${
                  mode === 'register' ? 'bg-[var(--primary)] text-white' : 'text-[var(--muted)]'
                }`}
              >
                Register (2 steps)
              </button>
            </div>
            <button
              type="button"
              onClick={() => setAuthMethod(authMethod === 'otp' ? 'email' : 'otp')}
              className="text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
            >
              {authMethod === 'otp' ? 'Use email and password' : 'Use mobile + OTP'}
            </button>
          </div>

          {/* Step 1: Role Choice */}
          <div>
            <p className="mb-2 text-xs font-semibold text-[var(--text)]">I am:</p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleRoleChoiceChange('jobseeker')}
                className={`rounded-xl border p-3 text-left text-xs transition-all cursor-pointer ${
                  roleChoice === 'jobseeker'
                    ? 'border-[var(--primary)] bg-[var(--primary-soft)] font-bold text-[var(--primary)]'
                    : 'border-[var(--border)] text-[var(--text)]'
                }`}
              >
                Looking for a job
              </button>
              <button
                type="button"
                onClick={() => handleRoleChoiceChange('employer')}
                className={`rounded-xl border p-3 text-left text-xs transition-all cursor-pointer ${
                  roleChoice === 'employer'
                    ? 'border-[var(--primary)] bg-[var(--primary-soft)] font-bold text-[var(--primary)]'
                    : 'border-[var(--border)] text-[var(--text)]'
                }`}
              >
                Hiring talent (Employer / Job Poster)
              </button>
            </div>
          </div>

          {/* Google Identity Services (GIS) Sign-In */}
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

          <div className="flex items-center gap-3 text-xs text-[var(--muted)]">
            <div className="h-px flex-1 bg-[var(--border)]" />
            <span>OR</span>
            <div className="h-px flex-1 bg-[var(--border)]" />
          </div>

          {isLocked && (
            <AlertBox tone="danger" title="Too many failed attempts">
              Account temporarily locked for security. Wait 15 minutes or use Demo Login.
            </AlertBox>
          )}

          {errorMsg && <AlertBox tone="danger">{errorMsg}</AlertBox>}

          {authMethod === 'otp' ? (
            <form onSubmit={otpSent ? handleVerifyOtp : handleSendOtp} className="space-y-4">
              {mode === 'register' && (
                <Input
                  label="Full Name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  required
                />
              )}
              <Input
                label="Mobile Number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                required
              />

              {otpSent && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <label className="font-semibold text-[var(--text)]">Enter 6-digit OTP</label>
                    <button
                      type="button"
                      disabled={resendSec > 0}
                      onClick={() => setResendSec(30)}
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
                        className="h-11 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-center text-base font-bold text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* CAPTCHA Placeholder & Consent */}
              <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-xs">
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
                  <span>Send me job alerts & walk-in reminders (optional)</span>
                </label>
              </div>

              <Button type="submit" className="w-full" disabled={loading || isLocked}>
                <Phone className="h-4 w-4" />
                {otpSent ? 'Verify & Continue' : 'Send OTP'}
              </Button>
            </form>
          ) : authMethod === 'email' ? (
            <form onSubmit={handleEmailAuth} className="space-y-4">
              {mode === 'register' && (
                <>
                  <Input
                    label="Full Name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your full name"
                    required
                  />
                  <Input
                    label="Mobile Number (optional)"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                  />
                </>
              )}
              <Input
                label="Email Address"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <Input
                label={mode === 'register' ? 'Password (min 8 chars)' : 'Password'}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              {mode === 'register' && (
                <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-xs">
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input type="checkbox" checked={termsConsent} onChange={(e) => setTermsConsent(e.target.checked)} />
                    <span>
                      I accept JobzNext{' '}
                      <Link to="/terms" className="text-[var(--primary)] underline">Terms</Link> &{' '}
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
                  onClick={() => {
                    setForgotNotice(null);
                    setErrorMsg(null);
                    setAuthMethod('forgot');
                  }}
                  className="text-[var(--primary)] hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
              <Button type="submit" className="w-full" disabled={loading || isLocked}>
                <Mail className="h-4 w-4" />
                {mode === 'register' ? 'Create Account' : 'Sign in with Email'}
              </Button>
            </form>
          ) : (
            <form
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
              <Input label="Registered Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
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
                <Button type="button" variant="outline" onClick={() => setAuthMethod('email')}>Back</Button>
                <Button type="submit" className="flex-1" disabled={loading}>
                  <Lock className="h-4 w-4" />
                  {loading ? 'Sending...' : 'Send Reset Link'}
                </Button>
              </div>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
