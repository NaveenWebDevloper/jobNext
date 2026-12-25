import React from 'react';

export function ActivityGauge({
  level,
  score,
}: {
  level: 'LOW' | 'MEDIUM' | 'HIGH';
  score: number;
}) {
  const clamped = Math.min(100, Math.max(0, score));
  // Semicircle arc radius=68, center=(90, 82), circumference = pi * 68 ≈ 213.6
  const radius = 68;
  const circumference = Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const color =
    level === 'HIGH'
      ? '#0052CC'
      : level === 'MEDIUM'
        ? '#FFA800'
        : '#FF5500';

  const labelColor =
    level === 'HIGH'
      ? 'text-[#0052CC] dark:text-[#3b82f6]'
      : level === 'MEDIUM'
        ? 'text-[#E68A00] dark:text-[#FFA800]'
        : 'text-[#DC1E00] dark:text-[#FF6B00]';

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-[180px] h-[102px]">
        <svg viewBox="0 0 180 100" className="w-full h-full overflow-visible" aria-hidden="true">
          <path
            d="M 22 82 A 68 68 0 0 1 158 82"
            fill="none"
            stroke="var(--border)"
            strokeWidth="11"
            strokeLinecap="round"
          />
          <path
            d="M 22 82 A 68 68 0 0 1 158 82"
            fill="none"
            stroke={color}
            strokeWidth="11"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 600ms ease-out, stroke 300ms ease' }}
          />
        </svg>
        <div className="absolute inset-x-0 bottom-1 flex flex-col items-center text-center">
          <span className={`text-lg font-extrabold tracking-wide ${labelColor}`}>
            {level}
          </span>
          <span className="text-[11px] font-semibold text-[var(--muted)] tabular-nums">
            {score}/100 score
          </span>
        </div>
      </div>
    </div>
  );
}

