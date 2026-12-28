import React from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Code2,
  Compass,
  ExternalLink,
  Factory,
  GraduationCap,
  Headphones,
  HeartPulse,
  Landmark,
  MapPin,
  Plane,
  ShieldCheck,
  ShoppingBag,
  Star,
  TrendingUp,
  Truck,
  Users,
  Utensils,
  Wrench,
} from 'lucide-react';
import type { Company, Job, Sector } from '../../types';
import {
  formatDeadlineBadge,
  formatRelativePosted,
  formatSalaryInr,
  getCompanyAvatarMeta,
} from '../../utils/domainLogic';
import { useI18n } from '../../i18n';
import { Avatar, Button } from '../ui';

const SECTOR_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Code2,
  Landmark,
  HeartPulse,
  GraduationCap,
  Compass,
  ExternalLink,
  Factory,
  TrendingUp,
  Headphones,
  ShieldCheck,
  Building2,
  Truck,
  Utensils,
  ShoppingBag,
  Users,
  Plane,
  Wrench,
};

export function SectorTile({
  sector,
  count,
}: {
  sector: Sector;
  count: number;
}) {
  const { lang } = useI18n();
  const Icon = SECTOR_ICON_MAP[sector.iconName] || Briefcase;
  return (
    <Link
      to={`/jobs?sector=${sector.id}`}
      className="group flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)]/85 bg-[var(--surface)] p-3.5 shadow-[var(--shadow-card)] ring-1 ring-inset ring-white/60 dark:ring-white/[0.04] transition-all duration-250 ease-out hover:-translate-y-0.5 hover:border-[var(--primary)]/45 hover:shadow-[var(--shadow-card-hover)]"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-xs transition-transform duration-300 ease-out group-hover:scale-105 ${sector.colorClass}`}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-[var(--text)] transition-colors group-hover:text-[var(--primary)]">
            {lang === 'te' ? sector.nameTe : sector.nameEn}
          </p>
          <p className="text-xs text-[var(--muted)] tabular-nums">
            {count} {lang === 'te' ? 'ఖాళీలు' : 'jobs'}
          </p>
        </div>
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--muted)] transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-[var(--primary)]" />
    </Link>
  );
}

export function StatCard({
  label,
  value,
  subtext,
  icon,
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-3xl border border-[var(--border)]/85 bg-[var(--surface)] p-4 shadow-[var(--shadow-card)] ring-1 ring-inset ring-white/60 dark:ring-white/[0.04] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-card-hover)]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[var(--muted)]">{label}</span>
        {icon && (
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
            {icon}
          </span>
        )}
      </div>
      <p className="mt-2 text-2xl font-bold text-[var(--text)] tabular-nums">{value}</p>
      {subtext && <p className="mt-1 text-xs text-[var(--muted)]">{subtext}</p>}
    </div>
  );
}

export function CompanyCard({ company }: { company: Company }) {
  const { t } = useI18n();
  const hasWebsite = Boolean(company.website && /^https?:\/\//i.test(company.website));
  const websiteHost = hasWebsite
    ? company.website!.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/.*$/, '')
    : '';
  const brandColor = company.logoColor || '#0052CC';

  const cardInner = (
    <div className="group relative flex h-full w-full flex-col justify-between overflow-hidden rounded-3xl border border-[var(--border)]/85 bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] ring-1 ring-inset ring-white/65 dark:ring-white/[0.04] transition-all duration-300 ease-out hover:-translate-y-1.5 hover:border-[var(--primary)]/35 hover:shadow-[var(--shadow-card-hover)]">
      {/* Subtle Brand Ambient Glow */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-28 opacity-75 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background: `radial-gradient(ellipse 85% 90% at 50% 0%, ${brandColor}22, transparent 72%)`,
        }}
      />
      <div
        className="pointer-events-none absolute inset-x-6 top-0 h-[2.5px] rounded-b-full opacity-80"
        style={{ backgroundColor: brandColor }}
      />

      {/* Top Status Pill */}
      <div className="relative z-10 flex items-center justify-end min-h-[20px]">
        {company.isFeatured ? (
          <span
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-xs"
            style={{ backgroundColor: brandColor }}
          >
            Partner
          </span>
        ) : company.verified ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
            <ShieldCheck className="h-3 w-3" /> Verified
          </span>
        ) : null}
      </div>

      <div className="relative z-10 mt-1">
        <div className="flex flex-col items-center text-center">
          {/* Floating Logo Pedestal */}
          <div className="rounded-2xl bg-white p-1 shadow-[0_8px_22px_rgba(15,23,42,0.09)] ring-1 ring-black/5 transition-transform duration-300 ease-out group-hover:scale-105 group-hover:-translate-y-0.5">
            <Avatar
              initials={company.logoInitials}
              color={brandColor}
              size="lg"
              src={company.logoUrl}
              alt={company.name}
              shape="logo"
            />
          </div>
          <div className="mt-3.5 w-full rounded-2xl border border-[var(--border)]/65 bg-[var(--surface-muted)]/75 px-3.5 py-2.5 backdrop-blur-xs">
            <p className="truncate text-sm font-bold text-[var(--text)] transition-colors group-hover:text-[var(--primary)]">
              {company.name}
            </p>
            <p className="mt-1 flex items-center justify-center gap-1.5 text-xs text-[var(--muted)] tabular-nums">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              <span className="font-semibold text-[var(--text)]">{company.rating}</span>
              <span aria-hidden="true">|</span>
              <span>{company.reviewCount} reviews</span>
            </p>
          </div>
        </div>
        <p className="mt-3 line-clamp-2 text-center text-xs leading-relaxed text-[var(--muted)]">
          {company.tagline || `${company.district}, ${company.state} · ${company.verified ? 'Verified Employer' : 'Verification pending'}`}
        </p>
        {websiteHost && (
          <p className="mt-1.5 truncate text-center text-[11px] font-semibold text-[var(--primary)]">
            {websiteHost}
          </p>
        )}
      </div>

      <div className="relative z-10 mt-4 flex justify-center">
        <Button
          variant="soft"
          size="sm"
          className="w-full justify-center gap-1.5 group-hover:bg-[var(--primary)] group-hover:text-white group-hover:border-transparent group-hover:shadow-[0_8px_18px_-4px_rgba(0,82,204,0.34)]"
        >
          <span>{hasWebsite ? 'Visit Website' : t('sections.viewJobs')}</span>
          {hasWebsite ? (
            <ExternalLink className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          )}
        </Button>
      </div>
    </div>
  );

  if (hasWebsite) {
    return (
      <a
        href={company.website}
        target="_blank"
        rel="noopener noreferrer"
        className="block w-[82vw] max-w-[268px] shrink-0"
        aria-label={`Visit ${company.name} website`}
      >
        {cardInner}
      </a>
    );
  }

  return (
    <Link
      to={`/companies/${company.id}`}
      className="block w-[82vw] max-w-[268px] shrink-0"
      aria-label={`View ${company.name} profile and jobs`}
    >
      {cardInner}
    </Link>
  );
}

export function JobCard({
  job,
  saved = false,
  applied = false,
  onToggleSave,
  onApplyNow,
  matchScore,
  distanceKm,
  matchReasons,
  compact = false,
}: {
  job: Job;
  saved?: boolean;
  applied?: boolean;
  onToggleSave?: (jobId: string) => void;
  onApplyNow?: (job: Job) => void;
  matchScore?: number;
  distanceKm?: number;
  matchReasons?: string[];
  compact?: boolean;
}) {
  const { lang } = useI18n();
  const salaryText = formatSalaryInr(job.salaryMin, job.salaryMax, job.salaryPeriod, lang);
  const avatarMeta = getCompanyAvatarMeta(job.companyName);
  const postedLabel = formatRelativePosted(job.postedAt);
  const deadline = formatDeadlineBadge(job.expiresAt);
  const expLabel =
    job.experienceMin === 0 && job.experienceMax > 0
      ? `0-${job.experienceMax} yrs (Fresher)`
      : job.experienceMin === 0
        ? 'Fresher'
        : `${job.experienceMin}-${job.experienceMax} yrs`;
  const skills = Array.isArray(job.skills) ? job.skills.filter(Boolean) : [];
  const visibleSkills = skills.slice(0, 4);
  const extraSkillsCount = Math.max(0, skills.length - visibleSkills.length);

  return (
    <article
      className={`group flex flex-col justify-between rounded-3xl border border-[var(--border)]/85 bg-[var(--surface)] p-4.5 shadow-[var(--shadow-card)] ring-1 ring-inset ring-white/60 dark:ring-white/[0.04] transition-all duration-300 ease-out hover:-translate-y-1 hover:border-[var(--primary)]/45 hover:shadow-[var(--shadow-card-hover)] ${
        compact ? 'w-[82vw] max-w-[300px] shrink-0' : 'w-full'
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-3 min-w-0">
            <Avatar
              initials={job.companyLogoInitials || avatarMeta.initials}
              color={job.companyLogoColor || avatarMeta.color}
              size="md"
              src={job.companyLogoUrl}
              alt={job.companyName}
              shape="logo"
            />
            <div className="min-w-0">
              <Link
                to={`/jobs/${job.id}`}
                className="block truncate text-base font-bold text-[var(--text)] hover:text-[var(--primary)]"
              >
                {lang === 'te' ? job.titleTe : job.title}
              </Link>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--muted)]">
                <span className="font-semibold text-[var(--text)]">{job.companyName}</span>
                {job.companyVerified && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[var(--success)]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Verified
                    </span>
                  </>
                )}
                {matchScore !== undefined && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[var(--primary)] tabular-nums">{matchScore}% match</span>
                  </>
                )}
              </div>
            </div>
          </div>
          {onToggleSave && (
            <button
              type="button"
              onClick={() => onToggleSave(job.id)}
              aria-label={saved ? `Unsave ${job.title}` : `Save ${job.title}`}
              title={saved ? 'Saved' : 'Save Job'}
              className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                saved
                  ? 'border-[var(--primary)]/30 bg-[var(--primary-soft)] text-[var(--primary)]'
                  : 'border-[var(--border)] text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]'
              }`}
            >
              <Bookmark className={`h-3.5 w-3.5 ${saved ? 'fill-current' : ''}`} />
              <span className="hidden sm:inline">{saved ? 'Saved' : 'Save'}</span>
            </button>
          )}
        </div>

        {/* Location, salary, experience & work mode */}
        <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--muted)] tabular-nums">
          <span className="inline-flex items-center gap-1 text-[var(--text)] font-medium">
            <MapPin className="h-3.5 w-3.5 text-[var(--muted)]" />
            {job.district}{job.mandal ? `, ${job.mandal}` : ''}
            {distanceKm !== undefined ? ` (${distanceKm} km)` : ''}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-semibold text-[var(--text)]">{salaryText}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <Briefcase className="h-3 w-3 text-[var(--muted)]" />
            {expLabel}
          </span>
          <span aria-hidden="true">·</span>
          <span className="capitalize">{job.workMode}</span>
          <span aria-hidden="true">·</span>
          <span>{job.qualification}</span>
        </div>

        {/* Concise description */}
        <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-[var(--muted)]">
          {lang === 'te' ? job.descriptionTe : job.description}
        </p>

        {/* Required skills */}
        {visibleSkills.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {visibleSkills.map((sk) => (
              <span
                key={sk}
                className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--text)]"
              >
                {sk}
              </span>
            ))}
            {extraSkillsCount > 0 && (
              <span className="text-[11px] font-semibold text-[var(--muted)]">
                +{extraSkillsCount} more
              </span>
            )}
          </div>
        )}

        {matchReasons && matchReasons.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {matchReasons.map((r) => (
              <span
                key={r}
                className="rounded-full bg-[var(--primary-soft)]/70 px-2 py-0.5 text-[10px] font-semibold text-[var(--primary)]"
              >
                {r}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-[var(--muted)]">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {postedLabel}
          </span>
          {deadline && (
            <>
              <span aria-hidden="true">·</span>
              <span
                className={`inline-flex items-center gap-1 font-medium ${
                  deadline.urgent ? 'text-amber-700 dark:text-amber-400' : ''
                }`}
              >
                <Calendar className="h-3 w-3" />
                {deadline.text}
              </span>
            </>
          )}
          {job.isWalkIn && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[var(--primary)]">Walk-in Drive</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          {applied ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" /> Applied
            </span>
          ) : onApplyNow ? (
            <Button variant="primary" size="sm" onClick={() => onApplyNow(job)}>
              {lang === 'te' ? 'దరఖాస్తు చేయండి' : 'Apply Now'}
            </Button>
          ) : (
            <Link to={`/jobs/${job.id}`}>
              <Button variant="soft" size="sm">
                {lang === 'te' ? 'దరఖాస్తు చేయండి' : 'Apply Now'}
              </Button>
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
