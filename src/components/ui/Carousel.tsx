import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export function Carousel({
  children,
  ariaLabel = 'Carousel',
}: {
  children: React.ReactNode;
  ariaLabel?: string;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollBy = (offset: number) => {
    scrollRef.current?.scrollBy({ left: offset, behavior: 'smooth' });
  };

  return (
    <div className="relative">
      <div
        ref={scrollRef}
        aria-label={ariaLabel}
        className="no-scrollbar flex gap-4 overflow-x-auto scroll-smooth py-2 pr-10"
      >
        {children}
      </div>
      <button
        type="button"
        onClick={() => scrollBy(-340)}
        aria-label={`Scroll ${ariaLabel} left`}
        className="hidden md:flex absolute -left-3.5 top-1/2 -translate-y-1/2 h-10 w-10 items-center justify-center rounded-full border border-[var(--border)]/80 bg-[var(--surface)]/90 backdrop-blur-md text-[var(--text)] shadow-[0_8px_22px_rgba(15,23,42,0.12)] ring-1 ring-inset ring-white/70 dark:ring-white/10 transition-all duration-200 hover:scale-110 hover:border-[var(--primary)]/50 hover:text-[var(--primary)] hover:shadow-[0_10px_24px_rgba(0,82,204,0.2)] active:scale-95 cursor-pointer z-10"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => scrollBy(340)}
        aria-label={`Scroll ${ariaLabel} right`}
        className="hidden md:flex absolute -right-3.5 top-1/2 -translate-y-1/2 h-10 w-10 items-center justify-center rounded-full border border-[var(--border)]/80 bg-[var(--surface)]/90 backdrop-blur-md text-[var(--text)] shadow-[0_8px_22px_rgba(15,23,42,0.12)] ring-1 ring-inset ring-white/70 dark:ring-white/10 transition-all duration-200 hover:scale-110 hover:border-[var(--primary)]/50 hover:text-[var(--primary)] hover:shadow-[0_10px_24px_rgba(0,82,204,0.2)] active:scale-95 cursor-pointer z-10"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
