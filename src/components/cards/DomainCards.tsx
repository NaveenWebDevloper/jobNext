import React from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  Briefcase,
  Building2,
  ChevronRight,
  Code2,
  Compass,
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
import { formatSalaryInr } from '../../utils/domainLogic';
import { useI18n } from '../../i18n';
import { Avatar, Button } from '../ui';

const SECTOR_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Code2,
  Landmark,
  HeartPulse,
  GraduationCap,
  Compass,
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
      className="group flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 transition-all hover:border-[var(--primary)] hover:shadow-sm"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${sector.colorClass}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-[var(--text)] group-hover:text-[var(--primary)]">
            {lang === 'te' ? sector.nameTe : sector.nameEn}
          </p>
          <p className="text-xs text-[var(--muted)] tabular-nums">
            {count} {lang === 'te' ? 'ఖాళీలు' : 'jobs'}
          </p>
        </div>
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--muted)] group-hover:text-[var(--primary)]" />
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
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[var(--muted)]">{label}</span>
        {icon && <span className="text-[var(--primary)]">{icon}</span>}
      </div>
      <p className="mt-2 text-2xl font-bold text-[var(--text)] tabular-nums">{value}</p>
      {subtext && <p className="mt-1 text-xs text-[var(--muted)]">{subtext}</p>}
    </div>
  );
}

export function CompanyCard({ company }: { company: Company }) {
  const { t } = useI18n();
  return (
    <div className="flex w-[250px] shrink-0 flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-shadow hover:shadow-md">
      <div>
        <div className="flex flex-col items-center text-center">
          <Avatar initials={company.logoInitials} color={company.logoColor} size="lg" />
          <div className="mt-3 w-full rounded-xl bg-[var(--surface-muted)] px-3 py-2.5">
            <p className="truncate text-sm font-bold text-[var(--text)]">{company.name}</p>
            <p className="mt-1 flex items-center justify-center gap-1.5 text-xs text-[var(--muted)] tabular-nums">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              <span className="font-semibold text-[var(--text)]">{company.rating}</span>
              <span aria-hidden="true">|</span>
              <span>{company.reviewCount} reviews</span>
            </p>
          </div>
        </div>
        <p className="mt-3 line-clamp-2 text-center text-xs leading-relaxed text-[var(--muted)]">
          {company.district}, {company.state} · {company.verified ? 'Verified Employer' : 'Verification pending'}
        </p>
      </div>
      <div className="mt-4 flex justify-center">
        <Link to={`/companies/${company.id}`}>
          <Button variant="soft" size="sm">
            {t('sections.viewJobs')}
          </Button>
        </Link>
      </div>
    </div>
  );
}

export function JobCard({
  job,
  saved = false,
  onToggleSave,
  matchScore,
  compact = false,
}: {
  job: Job;
  saved?: boolean;
  onToggleSave?: (jobId: string) => void;
  matchScore?: number;
  compact?: boolean;
}) {
  const { lang } = useI18n();
  const salaryText = formatSalaryInr(job.salaryMin, job.salaryMax, job.salaryPeriod, lang);
  return (
    <article
      className={`flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-all hover:border-[var(--primary)]/50 hover:shadow-md ${
        compact ? 'w-[300px] shrink-0' : 'w-full'
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link
              to={`/jobs/${job.id}`}
              className="block truncate text-base font-bold text-[var(--text)] hover:text-[var(--primary)]"
            >
              {lang === 'te' ? job.titleTe : job.title}
            </Link>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--muted)]">
              <span className="font-medium text-[var(--text)]">{job.companyName}</span>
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
          {onToggleSave && (
            <button
              type="button"
              onClick={() => onToggleSave(job.id)}
              aria-label={saved ? `Unsave ${job.title}` : `Save ${job.title}`}
              className={`rounded-full p-2 transition-colors cursor-pointer ${
                saved ? 'bg-[var(--primary-soft)] text-[var(--primary)]' : 'text-[var(--muted)] hover:bg-[var(--surface-muted)]'
              }`}
            >
              <Bookmark className={`h-4 w-4 ${saved ? 'fill-current' : ''}`} />
            </button>
          )}
        </div>

        {/* Clean unboxed metadata row */}
        <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--muted)] tabular-nums">
          <span className="inline-flex items-center gap-1 text-[var(--text)] font-medium">
            <MapPin className="h-3.5 w-3.5 text-[var(--muted)]" />
            {job.district}{job.mandal ? `, ${job.mandal}` : ''}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-semibold text-[var(--text)]">{salaryText}</span>
          <span aria-hidden="true">·</span>
          <span>
            {job.experienceMin === 0 ? 'Fresher' : `${job.experienceMin}-${job.experienceMax} yrs`}
          </span>
          <span aria-hidden="true">·</span>
          <span>{job.qualification}</span>
        </div>

        <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-[var(--muted)]">
          {lang === 'te' ? job.descriptionTe : job.description}
        </p>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
        <span className="text-xs text-[var(--muted)] truncate">
          {job.isWalkIn
            ? 'Walk-in Drive'
            : job.isOverseas
              ? 'MEA Verified Overseas'
              : job.womenFriendly
                ? 'Women-Friendly · Zero Fee'
                : 'Zero Candidate Fee'}
        </span>
        <Link to={`/jobs/${job.id}`}>
          <Button variant="soft" size="sm">
            {lang === 'te' ? 'వివరాలు' : 'View & Apply'}
          </Button>
        </Link>
      </div>
    </article>
  );
}
