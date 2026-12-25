import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, Circle, Compass, X } from 'lucide-react';
import { useI18n } from '../../i18n';
import { Button, Card, ProgressBar } from '../ui';
import { useTour } from './TourProvider';
import type { CoachMarkDef, ProductTourDef } from './tourDefinitions';

export interface ChecklistStepItem {
  id: string;
  label: string;
  completed: boolean;
  to: string;
  ctaLabel: string;
  coachMarkId?: CoachMarkDef['id'];
}

export function GettingStartedChecklist({
  title,
  subtitle,
  steps,
  tourId,
}: {
  title: string;
  subtitle: string;
  steps: ChecklistStepItem[];
  tourId: ProductTourDef['id'];
}) {
  const { lang } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const { progress, startTour, showCoachMark, dismissChecklist } = useTour();

  const doneCount = steps.filter((s) => s.completed).length;
  const pct = steps.length > 0 ? Math.round((doneCount / steps.length) * 100) : 0;

  if (progress.checklistDismissed && pct === 100) return null;
  if (progress.checklistDismissed) return null;

  return (
    <Card className="p-5 border-[var(--primary)]/30 bg-gradient-to-br from-[var(--surface)] to-[var(--primary-soft)]/25 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-[var(--primary)]" />
            <h2 className="text-sm font-extrabold text-[var(--text)]">{title}</h2>
            <span className="rounded-full bg-[var(--primary-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--primary)] tabular-nums">
              {doneCount}/{steps.length}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[var(--muted)]">{subtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          <Button size="sm" variant="soft" onClick={() => startTour(tourId)}>
            {lang === 'te' ? 'గైడ్ టూర్' : 'Take Guided Tour'}
          </Button>
          <button
            type="button"
            onClick={dismissChecklist}
            aria-label="Hide checklist"
            className="rounded-lg p-1 text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <ProgressBar value={pct} />

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((step) => (
          <div
            key={step.id}
            className={`flex flex-col justify-between gap-2 rounded-xl border p-3 text-xs ${
              step.completed
                ? 'border-emerald-200 bg-[var(--success-soft)]/40 dark:border-emerald-900/40'
                : 'border-[var(--border)] bg-[var(--surface)]'
            }`}
          >
            <div className="flex items-start gap-2">
              {step.completed ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success)]" />
              ) : (
                <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--muted)]" />
              )}
              <span className={`font-semibold ${step.completed ? 'line-through text-[var(--muted)]' : 'text-[var(--text)]'}`}>
                {step.label}
              </span>
            </div>

            {!step.completed && (
              <div className="flex items-center justify-between gap-2 pt-1">
                <Link
                  to={step.to}
                  className="text-[11px] font-bold text-[var(--primary)] hover:underline"
                >
                  {step.ctaLabel} →
                </Link>
                {step.coachMarkId && (
                  <button
                    type="button"
                    onClick={() => {
                      const targetPath = step.to.split('?')[0];
                      if (location.pathname !== targetPath) {
                        navigate(step.to);
                        setTimeout(() => showCoachMark(step.coachMarkId!), 350);
                      } else {
                        showCoachMark(step.coachMarkId!);
                      }
                    }}
                    className="text-[11px] font-semibold text-[var(--muted)] hover:text-[var(--primary)] cursor-pointer"
                  >
                    Show me
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}
