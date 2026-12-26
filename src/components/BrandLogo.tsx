import React from 'react';
import { Link } from 'react-router-dom';

export function BrandLogo({
  size = 'md',
  showTagline,
  variant = 'auto',
  onClick,
}: {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  variant?: 'auto' | 'dark';
  onClick?: () => void;
}) {
  const includeTagline = showTagline ?? size !== 'sm';
  const width = size === 'sm' ? 114 : size === 'lg' ? 186 : 142;
  const height = includeTagline
    ? size === 'sm'
      ? 34
      : size === 'lg'
        ? 56
        : 42
    : size === 'sm'
      ? 26
      : size === 'lg'
        ? 44
        : 32;

  return (
    <Link
      to="/"
      onClick={onClick}
      className="inline-flex items-center whitespace-nowrap shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
      aria-label="JobzNext — Right Career"
    >
      <img
        src="/assets/brand/jobznext-logo.png"
        alt="JobzNext — Right Career"
        width={width}
        height={height}
        style={{ width, height }}
        className="object-contain shrink-0"
      />
    </Link>
  );
}
