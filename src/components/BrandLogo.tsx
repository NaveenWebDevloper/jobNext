import React, { useId } from 'react';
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
  const uid = useId().replace(/:/g, '');
  const blueGradId = `jn-blue-${uid}`;
  const blueDeepGradId = `jn-blue-deep-${uid}`;
  const flameGradId = `jn-flame-${uid}`;
  const swooshGradId = `jn-swoosh-${uid}`;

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

  const viewBox = includeTagline ? '0 0 320 96' : '0 0 320 72';
  const taglineColor = variant === 'dark' ? '#CBD5E1' : 'var(--brand-tagline, #212B3B)';

  return (
    <Link
      to="/"
      onClick={onClick}
      className="inline-flex items-center whitespace-nowrap shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
      aria-label="JobzNext — Right Career"
    >
      <svg
        width={width}
        height={height}
        viewBox={viewBox}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="JobzNext Right Career"
      >
        <defs>
          <linearGradient id={blueGradId} x1="16" y1="68" x2="155" y2="10" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0088FF" />
            <stop offset="48%" stopColor="#0052CC" />
            <stop offset="100%" stopColor="#003399" />
          </linearGradient>
          <linearGradient id={blueDeepGradId} x1="12" y1="62" x2="48" y2="10" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0095FF" />
            <stop offset="55%" stopColor="#0044AD" />
            <stop offset="100%" stopColor="#002B7A" />
          </linearGradient>
          <linearGradient id={flameGradId} x1="162" y1="64" x2="305" y2="12" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#DC1E00" />
            <stop offset="52%" stopColor="#FF5500" />
            <stop offset="100%" stopColor="#FFA800" />
          </linearGradient>
          <linearGradient id={swooshGradId} x1="218" y1="60" x2="296" y2="4" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#DC1E00" />
            <stop offset="45%" stopColor="#FF6B00" />
            <stop offset="100%" stopColor="#FFB800" />
          </linearGradient>
        </defs>

        {/* "Jobz" in Cobalt-to-Azure Blue */}
        <text
          x="10"
          y="58"
          fontFamily="'Plus Jakarta Sans', 'Poppins', 'Inter', system-ui, sans-serif"
          fontSize="54"
          fontWeight="800"
          letterSpacing="-2"
          fill={`url(#${blueGradId})`}
        >
          Jobz
        </text>
        {/* Subtle curved highlight on J matching official logo */}
        <path
          d="M11 56C17 61 25 60 29 51C32 45 32 34 32 18H40V44C40 58 31 66 19 65C14 64.5 10 62 7 59L11 56Z"
          fill={`url(#${blueDeepGradId})`}
          opacity="0.35"
        />

        {/* "Ne" in Gold-to-Flame-Orange-Red */}
        <text
          x="152"
          y="58"
          fontFamily="'Plus Jakarta Sans', 'Poppins', 'Inter', system-ui, sans-serif"
          fontSize="54"
          fontWeight="800"
          letterSpacing="-2"
          fill={`url(#${flameGradId})`}
        >
          Ne
        </text>

        {/* Signature rising "X" swoosh + "t" */}
        <path
          d="M227 24H238L247 39L236 58H225L240 37L227 24Z"
          fill={`url(#${flameGradId})`}
        />
        <path
          d="M248 41L258 58H269L254 35L248 41Z"
          fill={`url(#${flameGradId})`}
        />
        {/* Rising arrow swoosh cutting across X */}
        <path
          d="M221 59C238 49 258 29 294 6C274 28 256 46 232 59H221Z"
          fill={`url(#${swooshGradId})`}
        />
        <text
          x="269"
          y="58"
          fontFamily="'Plus Jakarta Sans', 'Poppins', 'Inter', system-ui, sans-serif"
          fontSize="54"
          fontWeight="800"
          letterSpacing="-1.5"
          fill={`url(#${flameGradId})`}
        >
          t
        </text>

        {includeTagline && (
          <text
            x="160"
            y="84"
            textAnchor="middle"
            fontFamily="'Plus Jakarta Sans', 'Inter', system-ui, sans-serif"
            fontSize="16"
            fontWeight="600"
            letterSpacing="4.6"
            fill={taglineColor}
          >
            Right Career
          </text>
        )}
      </svg>
    </Link>
  );
}
