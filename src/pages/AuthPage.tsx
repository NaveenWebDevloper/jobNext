import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Building2, KeyRound, Lock, Mail, Phone, ShieldCheck, UserCheck } from 'lucide-react';
import { authService } from '../services/api';
import { DEFAULT_LOGIN_ACCOUNTS } from '../data/seedData';
import { useApp } from '../store/AppContext';
import { AlertBox, Button, Card, Input } from '../components/ui';
import { BrandLogo } from '../components/BrandLogo';

export function AuthPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { demoLogin, refreshSession, showToast } = useApp();

  const [mode, setMode] = useState<'login' | 'register'>(
    searchParams.get('mode') === 'register' ? 'register' : 'login'
  );
  const [authMethod, setAuthMethod] = useState<'otp' | 'email' | 'forgot'>('otp');
  const [roleChoice, setRoleChoice] = useState<'jobseeker' | 'employer'>('jobseeker');
  const [phone, setPhone] = useState('+91 90000 11223');
  const [fullName, setFullName] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpDigits, setOtpDigits] = useState(['1', '2', '3', '4', '5', '6']);
  const [resendSec, setResendSec] = useState(0);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  const [email, setEmail] = useState('karthik.seeker@jobznext.com');
  const [password, setPassword] = useState('demo1234');
  const [captchaChecked, setCaptchaChecked] = useState(true);
  const [termsConsent, setTermsConsent] = useState(true);
  const [marketingConsent, setMarketingConsent] = useState(true);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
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

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (phone.replace(/\D/g, '').length < 10) {
      setErrorMsg('Please enter a valid 10-digit mobile number.');
      return;
    }
    setErrorMsg(null);
    setOtpSent(true);
    setResendSec(30);
    showToast('Demo OTP 123456 sent to your mobile.', 'info');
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
      showToast(`Welcome, ${user.name}!`, 'success');
      navigate(user.role === 'employer' ? '/employer' : '/dashboard');
    } catch (err) {
      setFailedAttempts((f) => f + 1);
      setErrorMsg(err instanceof Error ? err.message : 'OTP verification failed');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked) return;
    if (!captchaChecked) {
      setErrorMsg('Please complete the human verification check.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const user = await authService.loginWithEmail(email, password);
      await refreshSession();
      showToast(`Signed in as ${user.name}`, 'success');
      navigate(
        user.role === 'admin' ? '/admin' : user.role === 'employer' || user.role === 'agency' ? '/employer' : '/dashboard'
      );
    } catch (err) {
      setFailedAttempts((f) => f + 1);
      setErrorMsg(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRoleChoiceChange = (choice: 'jobseeker' | 'employer') => {
    setRoleChoice(choice);
    if (choice === 'employer') {
      setPhone('+91 90000 22334');
      setEmail('hr@deccantechlabs.jobznext.com');
    } else {
      setPhone('+91 90000 11223');
      setEmail('karthik.seeker@jobznext.com');
    }
  };

  const handleOneClickDemo = async (role: 'jobseeker' | 'employer' | 'agency' | 'admin') => {
    setLoading(true);
    try {
      const u = await demoLogin(role);
      navigate(u.role === 'admin' ? '/admin' : u.role === 'employer' || u.role === 'agency' ? '/employer' : '/dashboard');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-[980px] px-4 py-10">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left: Instant Demo Panel + Benefits */}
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
              <KeyRound className="h-4 w-4 text-[var(--primary)]" />
              Instant 1-Click Demo Access
            </p>
            <p className="text-xs text-[var(--muted)]">Explore every panel immediately with pre-seeded default users:</p>
            <div className="space-y-2">
              <Button className="w-full justify-start" size="sm" onClick={() => handleOneClickDemo('jobseeker')} disabled={loading}>
                <UserCheck className="h-4 w-4" />
                Login as Job Seeker (Karthikeya)
              </Button>
              <Button variant="outline" className="w-full justify-start" size="sm" onClick={() => handleOneClickDemo('employer')} disabled={loading}>
                <Building2 className="h-4 w-4" />
                Login as Employer / Job Poster (Deccan TechLabs)
              </Button>
              <Button variant="outline" className="w-full justify-start" size="sm" onClick={() => handleOneClickDemo('agency')} disabled={loading}>
                <Building2 className="h-4 w-4" />
                Login as Staffing Job Poster (Godavari Capital)
              </Button>
              <Button variant="soft" className="w-full justify-start" size="sm" onClick={() => handleOneClickDemo('admin')} disabled={loading}>
                <ShieldCheck className="h-4 w-4" />
                Login as Super Admin
              </Button>
              <Link to="/admin/login" className="block text-center text-xs font-semibold text-[var(--primary)] hover:underline pt-1">
                Explore all 6 Admin sub-roles →
              </Link>
            </div>

            <div className="border-t border-[var(--border)] pt-3 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
                Default Credentials (Email / Password / OTP)
              </p>
              <div className="space-y-1.5 text-[11px]">
                {DEFAULT_LOGIN_ACCOUNTS.map((acc) => (
                  <div
                    key={acc.email}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)]/80 px-2.5 py-2 flex flex-col gap-0.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[var(--text)]">{acc.roleLabel}</span>
                      <span className="font-mono text-[10px] text-[var(--primary)]">{acc.otpOr2Fa}</span>
                    </div>
                    <p className="font-mono text-[10px] text-[var(--text)] break-all">
                      {acc.email} (or {acc.aliasEmail})
                    </p>
                    <p className="text-[10px] text-[var(--muted)]">
                      Phone: {acc.phone} · Pass: <span className="font-mono">{acc.password}</span>
                    </p>
                  </div>
                ))}
              </div>
            </div>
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

          {/* Google Sign-In */}
          <Button
            variant="outline"
            className="w-full"
            onClick={() => handleOneClickDemo(roleChoice)}
            disabled={loading}
          >
            <span className="font-bold text-blue-600">G</span>
            Continue with Google ({roleChoice === 'employer' ? 'Employer' : 'Job Seeker'})
          </Button>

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
                    <label className="font-semibold text-[var(--text)]">Enter 6-digit OTP (Demo: 123456)</label>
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
            <form onSubmit={handleEmailLogin} className="space-y-4">
              <Input
                label="Email Address"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <Input
                label="Password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={captchaChecked} onChange={(e) => setCaptchaChecked(e.target.checked)} />
                  <span>CAPTCHA verified</span>
                </label>
                <button type="button" onClick={() => setAuthMethod('forgot')} className="text-[var(--primary)] hover:underline cursor-pointer">
                  Forgot password?
                </button>
              </div>
              <Button type="submit" className="w-full" disabled={loading || isLocked}>
                <Mail className="h-4 w-4" />
                Sign in with Email
              </Button>
            </form>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                showToast('Password reset link sent to your email (demo mode).', 'success');
                setAuthMethod('email');
              }}
              className="space-y-4"
            >
              <Input label="Registered Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setAuthMethod('email')}>Back</Button>
                <Button type="submit" className="flex-1">
                  <Lock className="h-4 w-4" />
                  Send Reset Link
                </Button>
              </div>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
