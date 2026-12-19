import React from 'react';
import { Briefcase, MapPin, ShieldCheck, Wrench } from 'lucide-react';

export function HeroFloatingCardsIllustration() {
  return (
    <div className="relative mx-auto mt-6 hidden max-w-3xl items-center justify-center gap-4 lg:flex pointer-events-none select-none" aria-hidden="true">
      <div className="animate-float-slow flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 shadow-sm">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-[var(--primary)] dark:bg-blue-950/60">
          <Briefcase className="h-4 w-4" />
        </div>
        <div className="text-left">
          <p className="text-xs font-semibold text-[var(--text)]">React Developer · ₹8.5L</p>
          <p className="text-[11px] text-[var(--muted)]">HITEC City, Hyderabad</p>
        </div>
      </div>

      <div
        className="animate-float-slow flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 shadow-sm"
        style={{ animationDelay: '0.9s' }}
      >
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60">
          <Wrench className="h-4 w-4" />
        </div>
        <div className="text-left">
          <p className="text-xs font-semibold text-[var(--text)]">ITI Electrician · ₹24,000/mo</p>
          <p className="text-[11px] text-[var(--muted)]">Sri City, Tirupati</p>
        </div>
      </div>

      <div
        className="animate-float-slow flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 shadow-sm"
        style={{ animationDelay: '1.7s' }}
      >
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60">
          <ShieldCheck className="h-4 w-4" />
        </div>
        <div className="text-left">
          <p className="text-xs font-semibold text-[var(--text)]">Zero-Fee Verified</p>
          <p className="text-[11px] text-[var(--muted)] flex items-center gap-1">
            <MapPin className="h-3 w-3" /> 59 Districts · AP & TS
          </p>
        </div>
      </div>
    </div>
  );
}

export function AbstractRoleIllustration() {
  return (
    <svg viewBox="0 0 240 160" className="w-44 h-32 shrink-0" fill="none" aria-hidden="true">
      <circle cx="95" cy="80" r="60" fill="var(--primary)" fillOpacity="0.08" />
      <circle cx="155" cy="55" r="38" fill="#F59E0B" fillOpacity="0.14" />
      <rect x="42" y="42" width="116" height="76" rx="14" fill="var(--surface)" stroke="var(--border)" strokeWidth="2" />
      <rect x="58" y="60" width="52" height="8" rx="4" fill="var(--primary)" fillOpacity="0.7" />
      <rect x="58" y="76" width="84" height="6" rx="3" fill="var(--border)" />
      <rect x="58" y="90" width="64" height="6" rx="3" fill="var(--border)" />
      <circle cx="168" cy="108" r="24" fill="var(--surface)" stroke="var(--primary)" strokeWidth="2.5" />
      <path d="M161 108L166 113L176 103" stroke="var(--success)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function AbstractResumeIllustration() {
  return (
    <svg viewBox="0 0 260 170" className="w-52 h-36 shrink-0" fill="none" aria-hidden="true">
      <rect x="30" y="20" width="120" height="135" rx="14" fill="var(--surface)" stroke="var(--border)" strokeWidth="2" />
      <circle cx="62" cy="52" r="14" fill="var(--primary-soft)" />
      <rect x="86" y="44" width="48" height="7" rx="3.5" fill="var(--primary)" />
      <rect x="86" y="57" width="34" height="5" rx="2.5" fill="var(--border)" />
      <rect x="48" y="82" width="84" height="6" rx="3" fill="var(--border)" />
      <rect x="48" y="96" width="70" height="6" rx="3" fill="var(--border)" />
      <rect x="48" y="114" width="54" height="18" rx="9" fill="var(--primary)" />
      <rect x="130" y="58" width="102" height="78" rx="14" fill="var(--surface)" stroke="var(--border)" strokeWidth="2" />
      <path d="M148 86H214M148 102H196" stroke="var(--muted)" strokeWidth="3" strokeLinecap="round" strokeOpacity="0.45" />
      <circle cx="206" cy="116" r="11" fill="#16A34A" fillOpacity="0.16" />
      <path d="M201 116L205 120L212 112" stroke="#16A34A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
