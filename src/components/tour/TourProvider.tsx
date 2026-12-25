import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Compass, X } from 'lucide-react';
import type { TourProgress } from '../../types';
import { useI18n } from '../../i18n';
import { authService } from '../../services/api';
import { useApp } from '../../store/AppContext';
import { Button } from '../ui';
import { CoachMarkOverlay } from './CoachMark';
import { COACH_MARKS, PRODUCT_TOURS, type CoachMarkDef, type ProductTourDef } from './tourDefinitions';

const TOUR_STORAGE_KEY = 'jobznext_tour_state_v1';

function readLocalTourState(): TourProgress {
  try {
    const raw = localStorage.getItem(TOUR_STORAGE_KEY);
    if (!raw) return { completedTours: [], dismissedCoachMarks: [], skippedAll: false };
    const p = JSON.parse(raw) as Partial<TourProgress>;
    return {
      completedTours: Array.isArray(p.completedTours) ? p.completedTours : [],
      dismissedCoachMarks: Array.isArray(p.dismissedCoachMarks) ? p.dismissedCoachMarks : [],
      skippedAll: Boolean(p.skippedAll),
      checklistDismissed: Boolean(p.checklistDismissed),
    };
  } catch {
    return { completedTours: [], dismissedCoachMarks: [], skippedAll: false };
  }
}

function writeLocalTourState(state: TourProgress) {
  try {
    localStorage.setItem(TOUR_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

interface TourContextValue {
  progress: TourProgress;
  activeTourId: ProductTourDef['id'] | null;
  activeCoachMarkId: CoachMarkDef['id'] | null;
  startTour: (tourId: ProductTourDef['id']) => void;
  showCoachMark: (cmId: CoachMarkDef['id']) => void;
  triggerCoachMarkOnce: (cmId: CoachMarkDef['id']) => void;
  offerTourOnce: (tourId: ProductTourDef['id']) => void;
  dismissChecklist: () => void;
  resetAllTours: () => Promise<void>;
}

const TourContext = createContext<TourContextValue | null>(null);

export function TourProvider({ children }: { children: React.ReactNode }) {
  const { user } = useApp();
  const { lang } = useI18n();
  const [progress, setProgress] = useState<TourProgress>(readLocalTourState);
  const [activeTourId, setActiveTourId] = useState<ProductTourDef['id'] | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [activeCoachMarkId, setActiveCoachMarkId] = useState<CoachMarkDef['id'] | null>(null);
  const [offeredTourId, setOfferedTourId] = useState<ProductTourDef['id'] | null>(null);

  // Merge remote user.tourProgress on login
  useEffect(() => {
    if (!user?.tourProgress) return;
    setProgress((prev) => {
      const merged: TourProgress = {
        completedTours: Array.from(
          new Set([...prev.completedTours, ...(user.tourProgress?.completedTours || [])])
        ),
        dismissedCoachMarks: Array.from(
          new Set([...prev.dismissedCoachMarks, ...(user.tourProgress?.dismissedCoachMarks || [])])
        ),
        skippedAll: prev.skippedAll || Boolean(user.tourProgress?.skippedAll),
        checklistDismissed:
          prev.checklistDismissed || Boolean(user.tourProgress?.checklistDismissed),
      };
      writeLocalTourState(merged);
      return merged;
    });
  }, [user?.id, user?.tourProgress]);

  const persistProgress = useCallback(
    (next: TourProgress) => {
      setProgress(next);
      writeLocalTourState(next);
      if (user) {
        authService.updateTourProgress(next).catch(() => {});
      }
    },
    [user]
  );

  const findVisibleStepIndex = (tour: ProductTourDef, startFrom: number, dir: 1 | -1): number => {
    let idx = startFrom;
    while (idx >= 0 && idx < tour.steps.length) {
      const target = tour.steps[idx].target;
      const el = document.querySelector(`[data-tour="${target}"]`) as HTMLElement | null;
      if (el && (el.offsetWidth > 0 || el.offsetHeight > 0)) {
        return idx;
      }
      idx += dir;
    }
    return -1;
  };

  const startTour = useCallback((tourId: ProductTourDef['id']) => {
    setOfferedTourId(null);
    setActiveCoachMarkId(null);
    const tour = PRODUCT_TOURS[tourId];
    const firstIdx = findVisibleStepIndex(tour, 0, 1);
    setActiveTourId(tourId);
    setStepIndex(firstIdx >= 0 ? firstIdx : 0);
  }, []);

  const showCoachMark = useCallback((cmId: CoachMarkDef['id']) => {
    setOfferedTourId(null);
    setActiveTourId(null);
    setActiveCoachMarkId(cmId);
  }, []);

  const triggerCoachMarkOnce = useCallback(
    (cmId: CoachMarkDef['id']) => {
      if (
        progress.skippedAll ||
        progress.dismissedCoachMarks.includes(cmId) ||
        activeTourId ||
        activeCoachMarkId
      ) {
        return;
      }
      const el = document.querySelector(`[data-tour="${COACH_MARKS[cmId].target}"]`);
      if (el) {
        setActiveCoachMarkId(cmId);
      }
    },
    [progress.skippedAll, progress.dismissedCoachMarks, activeTourId, activeCoachMarkId]
  );

  const offerTourOnce = useCallback(
    (tourId: ProductTourDef['id']) => {
      if (
        progress.skippedAll ||
        progress.completedTours.includes(tourId) ||
        activeTourId ||
        activeCoachMarkId
      ) {
        return;
      }
      setOfferedTourId(tourId);
    },
    [progress.skippedAll, progress.completedTours, activeTourId, activeCoachMarkId]
  );

  const closeActiveTour = () => {
    if (!activeTourId) return;
    const next: TourProgress = {
      ...progress,
      completedTours: Array.from(new Set([...progress.completedTours, activeTourId])),
    };
    persistProgress(next);
    setActiveTourId(null);
  };

  const nextStep = () => {
    if (!activeTourId) return;
    const tour = PRODUCT_TOURS[activeTourId];
    const nextIdx = findVisibleStepIndex(tour, stepIndex + 1, 1);
    if (nextIdx === -1) {
      closeActiveTour();
    } else {
      setStepIndex(nextIdx);
    }
  };

  const prevStep = () => {
    if (!activeTourId) return;
    const tour = PRODUCT_TOURS[activeTourId];
    const prevIdx = findVisibleStepIndex(tour, stepIndex - 1, -1);
    if (prevIdx >= 0) {
      setStepIndex(prevIdx);
    }
  };

  const closeCoachMark = () => {
    if (!activeCoachMarkId) return;
    const next: TourProgress = {
      ...progress,
      dismissedCoachMarks: Array.from(new Set([...progress.dismissedCoachMarks, activeCoachMarkId])),
    };
    persistProgress(next);
    setActiveCoachMarkId(null);
  };

  const dismissOffer = () => {
    if (!offeredTourId) return;
    const next: TourProgress = {
      ...progress,
      completedTours: Array.from(new Set([...progress.completedTours, offeredTourId])),
    };
    persistProgress(next);
    setOfferedTourId(null);
  };

  const dismissChecklist = () => {
    persistProgress({ ...progress, checklistDismissed: true });
  };

  const resetAllTours = async () => {
    const empty: TourProgress = {
      completedTours: [],
      dismissedCoachMarks: [],
      skippedAll: false,
      checklistDismissed: false,
    };
    persistProgress(empty);
  };

  const activeTour = activeTourId ? PRODUCT_TOURS[activeTourId] : null;
  const activeStep = activeTour ? activeTour.steps[stepIndex] : null;
  const activeCoachMark = activeCoachMarkId ? COACH_MARKS[activeCoachMarkId] : null;
  const offeredTour = offeredTourId ? PRODUCT_TOURS[offeredTourId] : null;

  return (
    <TourContext.Provider
      value={{
        progress,
        activeTourId,
        activeCoachMarkId,
        startTour,
        showCoachMark,
        triggerCoachMarkOnce,
        offerTourOnce,
        dismissChecklist,
        resetAllTours,
      }}
    >
      {children}

      {/* Non-blocking Welcome Tour Offer Pill */}
      {offeredTour && !activeTour && !activeCoachMark && (
        <div className="no-print fixed bottom-20 left-4 z-40 max-w-xs rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-xl md:bottom-5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
                <Compass className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-extrabold text-[var(--text)]">
                  {lang === 'te' ? 'కొత్తగా వచ్చారా?' : 'New to JobzNext?'}
                </p>
                <p className="text-[11px] text-[var(--muted)]">
                  {lang === 'te' ? offeredTour.titleTe : 'Take a quick 45-sec walkthrough'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissOffer}
              aria-label="Dismiss tour prompt"
              className="rounded-lg p-1 text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <Button size="sm" onClick={() => startTour(offeredTour.id)}>
              {lang === 'te' ? 'టూర్ ప్రారంభించండి' : 'Start Tour'}
            </Button>
            <Button size="sm" variant="ghost" onClick={dismissOffer}>
              {lang === 'te' ? 'తరువాత' : 'Maybe later'}
            </Button>
          </div>
        </div>
      )}

      {/* Multi-step Tour Spotlight */}
      {activeTour && activeStep && (
        <CoachMarkOverlay
          targetSelector={activeStep.target}
          title={lang === 'te' ? activeStep.te.title : activeStep.en.title}
          body={lang === 'te' ? activeStep.te.body : activeStep.en.body}
          placement={activeStep.placement}
          stepNumber={stepIndex + 1}
          totalSteps={activeTour.steps.length}
          onNext={nextStep}
          onPrev={prevStep}
          onClose={closeActiveTour}
        />
      )}

      {/* Contextual Single Coach Mark */}
      {!activeTour && activeCoachMark && (
        <CoachMarkOverlay
          targetSelector={activeCoachMark.target}
          title={lang === 'te' ? activeCoachMark.te.title : activeCoachMark.en.title}
          body={lang === 'te' ? activeCoachMark.te.body : activeCoachMark.en.body}
          placement={activeCoachMark.placement}
          onClose={closeCoachMark}
        />
      )}
    </TourContext.Provider>
  );
}

export function useTour() {
  const ctx = useContext(TourContext);
  if (!ctx) {
    throw new Error('useTour must be used inside TourProvider');
  }
  return ctx;
}

