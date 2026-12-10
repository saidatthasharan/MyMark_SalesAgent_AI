import React from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2 } from 'lucide-react';

export function Panel({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`bg-white border border-slate-200/90 rounded-lg ${className}`}>
      {children}
    </section>
  );
}

export function SectionHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-5 py-4 border-b border-slate-200/80">
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold text-slate-900 leading-snug">{title}</h2>
        {description && <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{description}</p>}
      </div>
      {action && <div className="shrink-0 flex items-center gap-2">{action}</div>}
    </div>
  );
}

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md';

export function Button({
  children,
  variant = 'secondary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

  const sizes: Record<ButtonSize, string> = {
    sm: 'text-xs px-3 py-1.5 min-h-[34px]',
    md: 'text-sm px-4 py-2 min-h-[40px]',
  };

  const variants: Record<ButtonVariant, string> = {
    primary: 'bg-slate-900 text-white hover:bg-slate-800 border border-slate-900',
    secondary: 'bg-white text-slate-800 hover:bg-slate-50 border border-slate-300',
    ghost: 'bg-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-transparent',
    danger: 'bg-white text-red-700 hover:bg-red-50 border border-red-300',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function MetricTile({
  label,
  value,
  subtext,
}: {
  label: string;
  value: string | number;
  subtext: string;
}) {
  return (
    <div className="bg-white border border-slate-200/90 rounded-lg p-5">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-slate-900 font-mono tabular-nums tracking-tight">
        {value}
      </p>
      <p className="mt-1.5 text-xs text-slate-500">{subtext}</p>
    </div>
  );
}

export function StatusText({
  tone,
  label,
}: {
  tone: 'ok' | 'warn' | 'error' | 'neutral' | 'accent';
  label: string;
}) {
  const styles: Record<typeof tone, string> = {
    ok: 'text-emerald-700 font-medium',
    warn: 'text-amber-700 font-medium',
    error: 'text-red-700 font-medium',
    accent: 'text-blue-700 font-medium',
    neutral: 'text-slate-600 font-medium',
  };
  return <span className={`text-xs whitespace-nowrap ${styles[tone]}`}>{label}</span>;
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="px-6 py-12 text-center">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1.5 text-xs text-slate-500 max-w-md mx-auto leading-relaxed">{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function Banner({
  tone,
  title,
  message,
  action,
}: {
  tone: 'info' | 'warn' | 'error' | 'success';
  title?: string;
  message: string;
  action?: React.ReactNode;
}) {
  const styles = {
    info: 'bg-slate-50 border-slate-200 text-slate-800',
    warn: 'bg-amber-50/70 border-amber-200 text-amber-950',
    error: 'bg-red-50/80 border-red-200 text-red-900',
    success: 'bg-emerald-50/80 border-emerald-200 text-emerald-900',
  };
  const Icon =
    tone === 'error' || tone === 'warn'
      ? AlertTriangle
      : tone === 'success'
        ? CheckCircle2
        : Info;

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`border rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${styles[tone]}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <Icon className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-xs leading-relaxed min-w-0">
          {title && <span className="font-semibold mr-1.5">{title}:</span>}
          <span>{message}</span>
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function InputLabel({
  htmlFor,
  children,
  hint,
}: {
  htmlFor?: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-2 mb-1.5">
      <label htmlFor={htmlFor} className="block text-xs font-medium text-slate-700">
        {children}
      </label>
      {hint && <span className="text-[11px] text-slate-400">{hint}</span>}
    </div>
  );
}

export const INPUT_CLASS =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 transition-colors';

export function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return iso;
  }
}

export function statusToneForQualification(
  status: string
): 'ok' | 'warn' | 'error' | 'neutral' | 'accent' {
  switch (status) {
    case 'qualified':
      return 'ok';
    case 'handed_off':
    case 'qualifying':
      return 'warn';
    case 'opted_out':
    case 'disqualified':
      return 'error';
    default:
      return 'neutral';
  }
}

export function formatLabel(slug: string): string {
  return slug
    .split('_')
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ''))
    .join(' ');
}
