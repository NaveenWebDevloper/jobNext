import React from 'react';
import { Link } from 'react-router-dom';

export function BrandLogo({ size = 'md', onClick }: { size?: 'sm' | 'md' | 'lg'; onClick?: () => void }) {
  const height = size === 'sm' ? 24 : size === 'lg' ? 34 : 28;
  return (
    <Link
      to="/"
      onClick={onClick}
      className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] rounded-lg"
      aria-label="JobzNext Home"
    >
      <svg
        width={height}
        height={height}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="36" height="36" rx="10" fill="var(--primary)" />
        <path
          d="M11 18H23M23 18L17.5 12.5M23 18L17.5 23.5"
          stroke="white"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="26.5" cy="11.5" r="2.2" fill="#F59E0B" />
      </svg>
      <span className={`font-bold tracking-tight text-[var(--text)] ${size === 'lg' ? 'text-2xl' : 'text-xl'}`}>
        <span>Jobz</span>
        <span className="text-[var(--primary)]">Next</span>
      </span>
    </Link>
  );
}
