import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Megaphone, Sparkles } from 'lucide-react';
import type { PromoBannerConfig } from '../types';
import { useI18n } from '../i18n';
import { contentService } from '../services/api';
import { Badge, Button } from './ui';

const trackedImpressions = new Set<string>();

function resolveCtaText(banner: PromoBannerConfig, lang: 'en' | 'te'): string {
  if (lang === 'te' && banner.ctaTextTe) return banner.ctaTextTe;
  if (banner.ctaTextEn) return banner.ctaTextEn;
  if (banner.ctaLabel) return banner.ctaLabel;
  return 'Explore';
}

function isExternalUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

export function PartnerAdShowcase({
  banners: propBanners,
  variant = 'spotlight',
  placements = ['partner_spotlight', 'hero_sponsored', 'public_inline'],
  className = '',
}: {
  banners?: PromoBannerConfig[];
  variant?: 'spotlight' | 'inline';
  placements?: string[];
  className?: string;
}) {
  const { lang } = useI18n();
  const [fetchedBanners, setFetchedBanners] = useState<PromoBannerConfig[]>([]);

  useEffect(() => {
    if (propBanners) return;
    contentService
      .getBanners()
      .then(setFetchedBanners)
      .catch(() => {});
  }, [propBanners]);

  const activeAds = useMemo(() => {
    const source = propBanners || fetchedBanners;
    const now = Date.now();
    return source.filter((b) => {
      if (!b.active) return false;
      if (!placements.includes(b.placement)) return false;
      const start = b.startsAt || b.startAt;
      const end = b.endsAt || b.endAt;
      if (start && new Date(start).getTime() > now) return false;
      if (end && new Date(end).getTime() + 86400000 < now) return false;
      return true;
    });
  }, [propBanners, fetchedBanners, placements]);

  useEffect(() => {
    activeAds.forEach((b) => {
      if (!trackedImpressions.has(b.id)) {
        trackedImpressions.add(b.id);
        void contentService.trackBanner(b.id, 'impression');
      }
    });
  }, [activeAds]);

  if (activeAds.length === 0) return null;

  const handleClick = (id: string) => {
    void contentService.trackBanner(id, 'click');
  };

  if (variant === 'inline') {
    return (
      <section aria-label="Featured Hiring Partners" className={`space-y-2.5 ${className}`}>
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--muted)]">
            <Megaphone className="h-3.5 w-3.5 text-[var(--primary)]" />
            Featured Hiring Partners · Sponsored
          </span>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {activeAds.slice(0, 3).map((ad) => {
            const ctaText = resolveCtaText(ad, lang);
            const title = lang === 'te' && ad.titleTe ? ad.titleTe : ad.titleEn;
            const subtitle = lang === 'te' && ad.subtitleTe ? ad.subtitleTe : ad.subtitleEn;
            const accent = ad.bgColor || '#0052CC';
            const content = (
              <div
                className="group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-xs transition-all hover:-translate-y-0.5 hover:border-[var(--primary)]/60 hover:shadow-md"
                style={{ borderTop: `3px solid ${accent}` }}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {ad.logoUrl && (
                        <img
                          src={ad.logoUrl}
                          alt={ad.advertiserName || 'Partner logo'}
                          className="h-7 w-7 rounded-lg border border-[var(--border)] bg-white object-contain p-0.5 shrink-0"
                        />
                      )}
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold text-white truncate"
                        style={{ backgroundColor: accent }}
                      >
                        {ad.advertiserName || 'Partner'}
                      </span>
                    </div>
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--muted)] shrink-0">
                      Sponsored
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[var(--text)] line-clamp-2 group-hover:text-[var(--primary)]">
                    {title}
                  </p>
                  {subtitle && (
                    <p className="text-xs leading-relaxed text-[var(--muted)] line-clamp-2">{subtitle}</p>
                  )}
                </div>
                <div className="mt-3 flex items-center justify-between pt-2 border-t border-[var(--border)]/70">
                  <span className="text-[11px] font-semibold text-[var(--primary)] inline-flex items-center gap-1">
                    {ctaText}
                    {isExternalUrl(ad.ctaLink) && <ExternalLink className="h-3 w-3" />}
                  </span>
                </div>
              </div>
            );

            return isExternalUrl(ad.ctaLink) ? (
              <a
                key={ad.id}
                href={ad.ctaLink}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleClick(ad.id)}
                className="block h-full"
              >
                {content}
              </a>
            ) : (
              <Link
                key={ad.id}
                to={ad.ctaLink}
                onClick={() => handleClick(ad.id)}
                className="block h-full"
              >
                {content}
              </Link>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <section className={`py-6 ${className}`} aria-label="Featured Hiring Partner Spotlight">
      <div className="mx-auto max-w-[1160px] px-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--primary)]">
              <Sparkles className="h-3.5 w-3.5" />
              Featured Hiring Partners · Brand Spotlight
            </div>
            <p className="text-xs text-[var(--muted)] mt-0.5">
              Official technology &amp; staffing partners hiring across Hyderabad, AP &amp; Telangana
            </p>
          </div>
          <Link to="/companies" className="text-xs font-semibold text-[var(--primary)] hover:underline">
            Explore all partners →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {activeAds.map((ad) => {
            const ctaText = resolveCtaText(ad, lang);
            const title = lang === 'te' && ad.titleTe ? ad.titleTe : ad.titleEn;
            const subtitle = lang === 'te' && ad.subtitleTe ? ad.subtitleTe : ad.subtitleEn;
            const accent = ad.bgColor || '#0052CC';
            const external = isExternalUrl(ad.ctaLink);

            const cardBody = (
              <div
                className="group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl p-5 text-white shadow-md transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
                style={{
                  background: `linear-gradient(135deg, ${accent} 0%, #0f172a 125%)`,
                }}
              >
                <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/10 blur-xl transition-transform duration-500 group-hover:scale-125" />
                <div className="relative z-10 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {ad.logoUrl && (
                        <img
                          src={ad.logoUrl}
                          alt={ad.advertiserName || 'Partner logo'}
                          className="h-9 w-9 rounded-xl bg-white object-contain p-1 shadow-xs shrink-0"
                        />
                      )}
                      <Badge tone="neutral" className="!bg-white/20 !text-white !border-white/25 backdrop-blur-xs">
                        {ad.advertiserName || 'Partner Brand'}
                      </Badge>
                    </div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-white/80 shrink-0">
                      {ad.deadlineText || 'Sponsored'}
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold leading-snug text-white">{title}</h3>
                  {subtitle && <p className="text-xs leading-relaxed text-white/85">{subtitle}</p>}
                </div>
                <div className="relative z-10 mt-5 flex items-center justify-between pt-3 border-t border-white/15">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="!rounded-full !border !border-white/40 !bg-white/15 !text-white hover:!bg-white/25"
                  >
                    <span>{ctaText}</span>
                    {external && <ExternalLink className="h-3.5 w-3.5" />}
                  </Button>
                </div>
              </div>
            );

            return external ? (
              <a
                key={ad.id}
                href={ad.ctaLink}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleClick(ad.id)}
                className="block h-full"
              >
                {cardBody}
              </a>
            ) : (
              <Link
                key={ad.id}
                to={ad.ctaLink}
                onClick={() => handleClick(ad.id)}
                className="block h-full"
              >
                {cardBody}
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

