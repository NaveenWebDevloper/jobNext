import React from 'react';
import { useNavigate } from 'react-router-dom';
import { X, AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react';
import { useApp } from '../../store/AppContext';

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'soft';
  size?: 'sm' | 'md' | 'lg';
}) {
  const base =
    'inline-flex items-center justify-center gap-2 font-semibold rounded-full transition-all duration-200 ease-out hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:opacity-50 disabled:pointer-events-none disabled:cursor-not-allowed cursor-pointer';
  const sizes = {
    sm: 'px-3.5 py-1.5 text-xs min-h-[34px]',
    md: 'px-5 py-2.5 text-sm min-h-[40px]',
    lg: 'px-6 py-3 text-base min-h-[46px]',
  }[size];
  const variants = {
    primary:
      'bg-gradient-to-b from-[#0A66EE] to-[#0048BA] text-white shadow-[var(--shadow-btn-primary)] hover:brightness-105 hover:shadow-[var(--shadow-btn-primary-hover)]',
    secondary:
      'bg-gradient-to-r from-[#FF7A00] via-[#FF5500] to-[#E03500] text-white shadow-[var(--shadow-btn-secondary)] hover:brightness-105 hover:shadow-[var(--shadow-btn-secondary-hover)]',
    outline:
      'border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-[0_1px_2px_rgba(15,23,42,0.04),inset_0_1px_0_rgba(255,255,255,0.75)] dark:shadow-[0_1px_2px_rgba(0,0,0,0.2)] hover:border-[var(--primary)]/50 hover:bg-[var(--primary-soft)]/35 hover:text-[var(--primary)] hover:shadow-[0_6px_16px_-6px_rgba(0,82,204,0.22)]',
    ghost: 'text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-muted)]/90',
    danger:
      'bg-gradient-to-b from-[#EF4444] to-[#DC2626] text-white shadow-[0_2px_8px_rgba(220,38,38,0.24),inset_0_1px_0_rgba(255,255,255,0.2)] hover:brightness-105 hover:shadow-[0_8px_18px_-4px_rgba(220,38,38,0.38)]',
    soft:
      'border border-[var(--primary)]/12 bg-[var(--primary-soft)] text-[var(--primary)] shadow-[0_1px_2px_rgba(0,82,204,0.08),inset_0_1px_0_rgba(255,255,255,0.6)] dark:shadow-none hover:bg-[var(--primary)] hover:text-white hover:border-transparent hover:shadow-[0_6px_16px_-4px_rgba(0,82,204,0.32)]',
  }[variant];

  return (
    <button type={type} className={`${base} ${sizes} ${variants} ${className}`} {...props}>
      {children}
    </button>
  );
}

export function Input({
  label,
  error,
  className = '',
  id,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string }) {
  const inputId = id || (label ? `inp-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={inputId} className="mb-1.5 block text-xs font-semibold text-[var(--text)]">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`w-full rounded-xl border bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary-soft)] ${
          error ? 'border-[var(--danger)]' : 'border-[var(--border)]'
        } ${className}`}
        {...props}
      />
      {error && <p className="mt-1 text-xs text-[var(--danger)]">{error}</p>}
    </div>
  );
}

export function Select({
  label,
  error,
  children,
  className = '',
  id,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { label?: string; error?: string }) {
  const selectId = id || (label ? `sel-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={selectId} className="mb-1.5 block text-xs font-semibold text-[var(--text)]">
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={`w-full rounded-xl border bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary-soft)] ${
          error ? 'border-[var(--danger)]' : 'border-[var(--border)]'
        } ${className}`}
        {...props}
      >
        {children}
      </select>
      {error && <p className="mt-1 text-xs text-[var(--danger)]">{error}</p>}
    </div>
  );
}

export function Card({
  children,
  className = '',
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-3xl border border-[var(--border)]/85 bg-[var(--surface)] shadow-[var(--shadow-card)] ring-1 ring-inset ring-white/60 dark:ring-white/[0.04] transition-all duration-300 ease-out ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function Badge({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: React.ReactNode;
  tone?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info';
  className?: string;
}) {
  const tones = {
    neutral: 'bg-[var(--surface-muted)] text-[var(--muted)] border border-[var(--border)]',
    primary: 'bg-[var(--primary-soft)] text-[var(--primary)]',
    success: 'bg-[var(--success-soft)] text-[var(--success)]',
    warning: 'bg-[var(--accent-soft)] text-orange-700 dark:text-orange-300',
    danger: 'bg-[var(--danger-soft)] text-[var(--danger)]',
    info: 'bg-[var(--info-soft)] text-[var(--info)]',
  }[tone];

  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${tones} ${className}`}>
      {children}
    </span>
  );
}

export function Chip({
  label,
  active = false,
  onClick,
  icon,
}: {
  label: string;
  active?: boolean;
  onClick?: () => void;
  icon?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all duration-200 ease-out hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--primary)] ${
        active
          ? 'border-[var(--text)] bg-[var(--text)] text-[var(--surface)] shadow-[0_4px_12px_-2px_rgba(15,23,42,0.22)]'
          : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-[var(--primary)]/50 hover:text-[var(--primary)] hover:shadow-sm'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

export function Avatar({
  initials,
  color = '#0052CC',
  size = 'md',
  src,
  alt,
  shape = 'circle',
}: {
  initials: string;
  color?: string;
  size?: 'sm' | 'md' | 'lg';
  src?: string;
  alt?: string;
  shape?: 'circle' | 'logo';
}) {
  const [imgError, setImgError] = React.useState(false);

  React.useEffect(() => {
    setImgError(false);
  }, [src]);

  const dims = {
    sm: 'h-7 w-7 text-[11px]',
    md: 'h-9 w-9 text-xs',
    lg: 'h-14 w-14 text-base',
  }[size];

  if (src && !imgError) {
    return (
      <img
        src={src}
        alt={alt || initials}
        onError={() => setImgError(true)}
        className={`border border-[var(--border)] shrink-0 ${dims} ${
          shape === 'logo'
            ? 'rounded-xl bg-white object-contain p-1'
            : 'rounded-full object-cover'
        }`}
      />
    );
  }

  return (
    <div
      className={`inline-flex items-center justify-center rounded-full font-bold text-white shrink-0 ${dims}`}
      style={{ backgroundColor: color }}
      aria-hidden="true"
    >
      {initials.slice(0, 2).toUpperCase()}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = 'max-w-xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xl`}>
        <div className="mb-4 flex items-center justify-between gap-4 border-b border-[var(--border)] pb-3">
          <h3 className="text-lg font-bold text-[var(--text)]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-full p-1.5 text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Drawer({
  open,
  onClose,
  title,
  size = 'md',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  size?: 'md' | 'lg' | 'xl';
  children: React.ReactNode;
}) {
  if (!open) return null;
  const maxWidth = {
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-3xl',
  }[size];
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[1px]" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`flex h-full w-full ${maxWidth} flex-col border-l border-[var(--border)] bg-[var(--surface)] shadow-2xl`}>
        <div className="flex items-center justify-between border-b border-[var(--border)] px-6 py-4">
          <h3 className="text-lg font-bold text-[var(--text)]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-full p-1.5 text-[var(--muted)] hover:bg-[var(--surface-muted)] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800 ${className}`} />;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center">
      {icon && <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]">{icon}</div>}
      <h3 className="text-base font-bold text-[var(--text)]">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-[var(--muted)]">{description}</p>
      {actionLabel && onAction && (
        <Button onClick={onAction} className="mt-4" size="sm">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function AlertBox({
  tone = 'info',
  title,
  children,
  className = '',
}: {
  tone?: 'info' | 'warning' | 'danger' | 'success';
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const styles = {
    info: 'border-blue-200 bg-[var(--info-soft)] text-blue-900 dark:border-blue-900 dark:text-blue-200',
    warning: 'border-amber-200 bg-[var(--accent-soft)] text-amber-900 dark:border-amber-900 dark:text-amber-200',
    danger: 'border-red-200 bg-[var(--danger-soft)] text-red-900 dark:border-red-900 dark:text-red-200',
    success: 'border-emerald-200 bg-[var(--success-soft)] text-emerald-900 dark:border-emerald-900 dark:text-emerald-200',
  }[tone];

  const Icon = {
    info: Info,
    warning: AlertTriangle,
    danger: AlertCircle,
    success: CheckCircle2,
  }[tone];

  return (
    <div className={`flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm ${styles} ${className}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div>
        {title && <p className="font-semibold">{title}</p>}
        <div className="text-xs leading-relaxed opacity-90">{children}</div>
      </div>
    </div>
  );
}

export function ProgressBar({ value, max = 100 }: { value: number; max?: number }) {
  const pct = Math.min(100, Math.max(0, Math.round((value / max) * 100)));
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
      <div
        className="h-full rounded-full bg-[var(--primary)] transition-all duration-300"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function ToastContainer() {
  const { toasts, dismissToast } = useApp();
  const navigate = useNavigate();
  if (toasts.length === 0) return null;

  const toneConfig = {
    success: {
      border: 'border-l-4 border-l-emerald-500',
      icon: <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />,
    },
    info: {
      border: 'border-l-4 border-l-[var(--primary)]',
      icon: <Info className="h-4 w-4 text-[var(--primary)] shrink-0 mt-0.5" />,
    },
    warning: {
      border: 'border-l-4 border-l-amber-500',
      icon: <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />,
    },
    danger: {
      border: 'border-l-4 border-l-red-500',
      icon: <AlertCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />,
    },
  };

  return (
    <div className="fixed bottom-20 right-4 z-[60] flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0 md:bottom-5">
      {toasts.map((t) => {
        const cfg = toneConfig[t.tone] || toneConfig.info;
        return (
          <div
            key={t.id}
            role="status"
            className={`flex items-start justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--text)] shadow-xl transition-all ${cfg.border}`}
          >
            <div
              className={`flex items-start gap-2.5 min-w-0 flex-1 ${t.link ? 'cursor-pointer' : ''}`}
              onClick={() => {
                if (t.link) {
                  navigate(t.link);
                  dismissToast(t.id);
                }
              }}
            >
              {cfg.icon}
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-xs leading-snug">{t.title}</p>
                {t.body && (
                  <p className="mt-0.5 text-[11px] text-[var(--muted)] line-clamp-2 leading-relaxed">
                    {t.body}
                  </p>
                )}
                {t.link && (
                  <span className="mt-1 inline-block text-[11px] font-semibold text-[var(--primary)] hover:underline">
                    View details →
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="text-[var(--muted)] hover:text-[var(--text)] cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
