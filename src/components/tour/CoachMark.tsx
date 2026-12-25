import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Sparkles, X } from 'lucide-react';
import { useI18n } from '../../i18n';
import { Button } from '../ui';

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function CoachMarkOverlay({
  targetSelector,
  title,
  body,
  stepNumber,
  totalSteps,
  placement = 'bottom',
  onNext,
  onPrev,
  onClose,
}: {
  targetSelector: string;
  title: string;
  body: string;
  stepNumber?: number;
  totalSteps?: number;
  placement?: 'top' | 'bottom' | 'left' | 'right';
  onNext?: () => void;
  onPrev?: () => void;
  onClose: () => void;
}) {
  const { lang } = useI18n();
  const [rect, setRect] = useState<RectBox | null>(null);

  useEffect(() => {
    const el = document.querySelector(`[data-tour="${targetSelector}"]`) as HTMLElement | null;
    if (!el) {
      setRect(null);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({
      behavior: prefersReduced ? 'auto' : 'smooth',
      block: 'center',
      inline: 'nearest',
    });

    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) {
        setRect(null);
        return;
      }
      setRect({
        top: Math.max(4, r.top - 4),
        left: Math.max(4, r.left - 4),
        width: r.width + 8,
        height: r.height + 8,
      });
    };

    const rafId = requestAnimationFrame(measure);
    const delayed = setTimeout(measure, 280);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);

    window.addEventListener('scroll', measure, true);
    window.addEventListener('resize', measure);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(delayed);
      ro?.disconnect();
      window.removeEventListener('scroll', measure, true);
      window.removeEventListener('resize', measure);
    };
  }, [targetSelector]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' && onNext) onNext();
      else if (e.key === 'ArrowLeft' && onPrev && stepNumber && stepNumber > 1) onPrev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, onNext, onPrev, stepNumber]);

  if (typeof document === 'undefined') return null;

  const isMulti = Boolean(totalSteps && totalSteps > 1);
  const isLast = isMulti && stepNumber === totalSteps;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const isMobile = vw < 640;

  // Calculate floating card coordinates cleanly within viewport
  let cardStyle: React.CSSProperties = {};
  if (rect && !isMobile) {
    const cardW = 340;
    const estH = 190;
    let actualPlacement = placement;
    if (placement === 'bottom' && vh - (rect.top + rect.height) < estH + 24) actualPlacement = 'top';
    if (placement === 'top' && rect.top < estH + 24) actualPlacement = 'bottom';
    if (placement === 'right' && vw - (rect.left + rect.width) < cardW + 24) actualPlacement = 'bottom';
    if (placement === 'left' && rect.left < cardW + 24) actualPlacement = 'bottom';

    let top = rect.top + rect.height + 14;
    let left = rect.left + rect.width / 2 - cardW / 2;

    if (actualPlacement === 'top') {
      top = Math.max(12, rect.top - estH - 14);
    } else if (actualPlacement === 'right') {
      top = rect.top;
      left = rect.left + rect.width + 14;
    } else if (actualPlacement === 'left') {
      top = rect.top;
      left = rect.left - cardW - 14;
    }

    left = Math.max(12, Math.min(vw - cardW - 12, left));
    top = Math.max(12, Math.min(vh - estH - 12, top));
    cardStyle = { top, left, width: cardW };
  }

  return createPortal(
    <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label={title}>
      {/* Clickable dimmer when target not measured yet, or spotlight ring mask */}
      {rect ? (
        <>
          <div
            onClick={onClose}
            className="fixed inset-0"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none fixed rounded-2xl border-2 border-[var(--primary)] transition-all duration-200"
            style={{
              top: rect.top,
              left: rect.left,
              width: rect.width,
              height: rect.height,
              boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.58), 0 0 0 4px rgba(0, 82, 204, 0.25)',
            }}
          />
        </>
      ) : (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-[1px]"
          aria-hidden="true"
        />
      )}

      {/* Explanation Card */}
      <div
        style={isMobile || !rect ? undefined : cardStyle}
        className={`${
          isMobile || !rect
            ? 'fixed bottom-4 left-4 right-4 mx-auto max-w-md'
            : 'fixed'
        } z-[81] rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-2xl space-y-3`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            {isMulti ? (
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--primary)]">
                {lang === 'te'
                  ? `దశ ${stepNumber} / ${totalSteps}`
                  : `Step ${stepNumber} of ${totalSteps}`}
              </span>
            ) : (
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                {lang === 'te' ? 'సహాయ చిట్కా' : 'Feature Spotlight'}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="rounded-lg p-1 text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div>
          <h3 className="text-sm font-extrabold text-[var(--text)]">{title}</h3>
          <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">{body}</p>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
          {isMulti ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="text-xs font-semibold text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
              >
                {lang === 'te' ? 'దాటవేయండి' : 'Skip tour'}
              </button>
              <div className="flex items-center gap-2">
                {stepNumber && stepNumber > 1 && onPrev && (
                  <Button size="sm" variant="outline" onClick={onPrev}>
                    <ArrowLeft className="h-3.5 w-3.5" />
                    {lang === 'te' ? 'వెనుకకు' : 'Back'}
                  </Button>
                )}
                {onNext && (
                  <Button size="sm" onClick={onNext}>
                    {isLast ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {lang === 'te' ? 'పూర్తయింది' : 'Finish'}
                      </>
                    ) : (
                      <>
                        {lang === 'te' ? 'తరువాత' : 'Next'}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </>
                    )}
                  </Button>
                )}
              </div>
            </>
          ) : (
            <div className="flex w-full justify-end">
              <Button size="sm" onClick={onClose}>
                <CheckCircle2 className="h-3.5 w-3.5" />
                {lang === 'te' ? 'అర్థమైంది' : 'Got it'}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

