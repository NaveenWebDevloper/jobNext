import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle } from 'lucide-react';

type Placement = 'top' | 'bottom' | 'left' | 'right';

export function Tooltip({
  content,
  children,
  placement = 'top',
  className = '',
}: {
  content: React.ReactNode;
  children: React.ReactElement<React.HTMLAttributes<HTMLElement>>;
  placement?: Placement;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; actualPlacement: Placement } | null>(null);
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const tipId = useId();

  useEffect(() => {
    if (!open) return;

    const updatePosition = () => {
      const el = triggerRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      let actual = placement;

      if (placement === 'top' && r.top < 72) actual = 'bottom';
      if (placement === 'bottom' && vh - r.bottom < 72) actual = 'top';
      if (placement === 'left' && r.left < 220) actual = 'right';
      if (placement === 'right' && vw - r.right < 220) actual = 'left';

      let top = r.top - 8;
      let left = r.left + r.width / 2;
      if (actual === 'bottom') top = r.bottom + 8;
      else if (actual === 'left') {
        top = r.top + r.height / 2;
        left = r.left - 8;
      } else if (actual === 'right') {
        top = r.top + r.height / 2;
        left = r.right + 8;
      }

      left = Math.max(120, Math.min(vw - 120, left));
      setCoords({ top, left, actualPlacement: actual });
    };

    updatePosition();
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('keydown', onEsc);
    };
  }, [open, placement]);

  const transformClass =
    coords?.actualPlacement === 'bottom'
      ? '-translate-x-1/2'
      : coords?.actualPlacement === 'left'
        ? '-translate-x-full -translate-y-1/2'
        : coords?.actualPlacement === 'right'
          ? '-translate-y-1/2'
          : '-translate-x-1/2 -translate-y-full';

  return (
    <span
      ref={triggerRef}
      className={`inline-flex items-center ${className}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      aria-describedby={open ? tipId : undefined}
    >
      {children}
      {open &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            id={tipId}
            role="tooltip"
            style={{ top: coords.top, left: coords.left }}
            className={`pointer-events-none fixed z-[70] max-w-[260px] rounded-xl bg-slate-900 px-3 py-2 text-[11px] font-medium leading-snug text-white shadow-xl border border-slate-700/70 dark:bg-slate-800 ${transformClass}`}
          >
            {content}
          </div>,
          document.body
        )}
    </span>
  );
}

export function InfoTooltip({
  text,
  label = 'More info',
  placement = 'top',
}: {
  text: string;
  label?: string;
  placement?: Placement;
}) {
  const [clickedOpen, setClickedOpen] = useState(false);

  return (
    <Tooltip content={text} placement={placement}>
      <button
        type="button"
        aria-label={label}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setClickedOpen((v) => !v);
        }}
        data-open={clickedOpen ? 'true' : 'false'}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[var(--muted)] hover:text-[var(--primary)] focus-visible:outline-2 focus-visible:outline-[var(--primary)] cursor-pointer"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>
    </Tooltip>
  );
}

