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
        className="hidden md:flex absolute -left-3 top-1/2 -translate-y-1/2 h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-md hover:border-[var(--primary)] hover:text-[var(--primary)] cursor-pointer"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => scrollBy(340)}
        aria-label={`Scroll ${ariaLabel} right`}
        className="hidden md:flex absolute -right-3 top-1/2 -translate-y-1/2 h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-md hover:border-[var(--primary)] hover:text-[var(--primary)] cursor-pointer"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
