import React, { useState } from 'react';
import { HelpCircle, PlayCircle, RotateCcw } from 'lucide-react';
import { useI18n } from '../../i18n';
import { useApp } from '../../store/AppContext';
import { useTour } from './TourProvider';
import type { ProductTourDef } from './tourDefinitions';

export function TourLauncherButton({ tourId }: { tourId: ProductTourDef['id'] }) {
  const { lang } = useI18n();
  const { showToast } = useApp();
  const { startTour, resetAllTours } = useTour();
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Open guided tour menu"
        title={lang === 'te' ? 'గైడ్ & టూర్' : 'Walkthrough & Guide'}
        className="inline-flex h-8 items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--muted)] hover:border-[var(--primary)] hover:text-[var(--primary)] cursor-pointer"
      >
        <HelpCircle className="h-3.5 w-3.5" />
        <span className="hidden 2xl:inline">{lang === 'te' ? 'గైడ్' : 'Guide'}</span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} aria-hidden="true" />
          <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-xl z-40 text-xs">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                startTour(tourId);
              }}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-semibold text-[var(--text)] hover:bg-[var(--primary-soft)] hover:text-[var(--primary)] cursor-pointer"
            >
              <PlayCircle className="h-3.5 w-3.5 text-[var(--primary)]" />
              <span>{lang === 'te' ? 'ఈ పేజీ టూర్ ప్రారంభించండి' : 'Start Interactive Tour'}</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                setOpen(false);
                await resetAllTours();
                showToast(
                  lang === 'te'
                    ? 'అన్ని గైడ్ చిట్కాలు రీసెట్ చేయబడ్డాయి'
                    : 'All walkthrough hints reset',
                  'success'
                );
              }}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{lang === 'te' ? 'చిట్కాలు మళ్ళీ చూపించు' : 'Reset Dismissed Hints'}</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}

