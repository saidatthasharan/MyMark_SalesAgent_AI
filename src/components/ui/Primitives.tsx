import React, { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2, X } from 'lucide-react';
import { EvidenceBasis, HealthCategory, SentimentLabel, UrgencyLevel } from '../../types/mci';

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

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent';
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
    md: 'text-sm px-4 py-2 min-h-[38px]',
  };

  const variants: Record<ButtonVariant, string> = {
    primary: 'bg-slate-900 text-white hover:bg-slate-800 border border-slate-900',
    accent: 'bg-blue-700 text-white hover:bg-blue-800 border border-blue-700',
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
  tone = 'neutral',
  onClick,
}: {
  label: string;
  value: string | number;
  subtext: string;
  tone?: 'neutral' | 'ok' | 'warn' | 'error' | 'accent';
  onClick?: () => void;
}) {
  const valueTone: Record<typeof tone, string> = {
    neutral: 'text-slate-900',
    ok: 'text-emerald-700',
    warn: 'text-amber-700',
    error: 'text-red-700',
    accent: 'text-blue-700',
  };
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`bg-white border border-slate-200/90 rounded-lg p-5 text-left w-full ${
        onClick ? 'hover:border-slate-300 transition-colors cursor-pointer' : ''
      }`}
    >
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p
        className={`mt-2 text-2xl font-semibold font-mono tabular-nums tracking-tight ${valueTone[tone]}`}
      >
        {value}
      </p>
      <p className="mt-1.5 text-xs text-slate-500 leading-snug">{subtext}</p>
    </Tag>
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

export function HealthScoreInline({
  score,
  category,
}: {
  score: number;
  category: HealthCategory;
}) {
  const barColor =
    category === 'Healthy'
      ? 'bg-emerald-600'
      : category === 'Watchlist'
        ? 'bg-amber-500'
        : 'bg-red-600';
  const textColor =
    category === 'Healthy'
      ? 'text-emerald-700'
      : category === 'Watchlist'
        ? 'text-amber-700'
        : 'text-red-700';

  return (
    <div className="flex items-center gap-2.5 min-w-[130px]">
      <span className={`text-sm font-semibold font-mono tabular-nums w-8 ${textColor}`}>
        {score}
      </span>
      <div className="flex-1 h-1.5 bg-slate-100 rounded-sm overflow-hidden max-w-[76px]">
        <div className={`h-full ${barColor}`} style={{ width: `${Math.max(4, Math.min(100, score))}%` }} />
      </div>
      <span className={`text-xs font-medium whitespace-nowrap ${textColor}`}>{category}</span>
    </div>
  );
}

export function SentimentText({
  sentiment,
  score,
}: {
  sentiment: SentimentLabel;
  score?: number;
}) {
  const tone: Record<SentimentLabel, string> = {
    Positive: 'text-emerald-700',
    Neutral: 'text-slate-600',
    Mixed: 'text-amber-700',
    Negative: 'text-red-700',
  };
  return (
    <span className={`text-xs font-medium whitespace-nowrap tabular-nums ${tone[sentiment]}`}>
      {sentiment}
      {typeof score === 'number' ? ` (${score >= 0 ? '+' : ''}${score})` : ''}
    </span>
  );
}

export function UrgencyText({ level }: { level: UrgencyLevel }) {
  const tone: Record<UrgencyLevel, string> = {
    Critical: 'text-red-700 font-semibold',
    High: 'text-amber-700 font-medium',
    Medium: 'text-blue-700 font-medium',
    Low: 'text-slate-600 font-medium',
  };
  return <span className={`text-xs whitespace-nowrap ${tone[level]}`}>{level}</span>;
}

export function BasisText({ basis }: { basis: EvidenceBasis }) {
  const map: Record<EvidenceBasis, { label: string; cls: string }> = {
    explicitly_stated: { label: 'Explicitly stated', cls: 'text-emerald-700' },
    ai_inferred: { label: 'AI-inferred', cls: 'text-blue-700' },
    needs_human_verification: { label: 'Needs verification', cls: 'text-amber-700' },
  };
  const item = map[basis];
  return <span className={`text-[11px] font-medium uppercase tracking-wider ${item.cls}`}>{item.label}</span>;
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

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidth} bg-white border border-slate-200 rounded-lg shadow-xl my-8 overflow-hidden`}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{title}</h2>
            {description && <p className="text-xs text-slate-500 mt-0.5">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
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
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function formatDateOnly(iso: string): string {
  try {
    const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function statusToneForQualification(
  status: string
): 'ok' | 'warn' | 'error' | 'neutral' | 'accent' {
  switch (status) {
    case 'qualified':
    case 'Resolved':
    case 'Closed':
    case 'Completed':
    case 'Healthy':
    case 'Active':
    case 'Expansion':
      return 'ok';
    case 'handed_off':
    case 'qualifying':
    case 'In Progress':
    case 'Pending Customer':
    case 'Watchlist':
    case 'Executive Review':
    case 'Renewal':
    case 'Acknowledged':
      return 'warn';
    case 'opted_out':
    case 'disqualified':
    case 'Escalated':
    case 'Overdue':
    case 'At Risk':
      return 'error';
    case 'New':
    case 'Open':
    case 'Onboarding':
      return 'accent';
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

export function HelpTooltip({
  label,
  explanation,
}: {
  label: string;
  explanation: string;
}) {
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setTimeout(() => setOpen(false), 160)}
        aria-label={`About ${label}`}
        aria-expanded={open}
        className="inline-flex items-center justify-center w-4 h-4 rounded-full text-slate-400 hover:text-blue-700 hover:bg-slate-100 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
      >
        <Info className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute z-40 left-1/2 -translate-x-1/2 bottom-full mb-2 w-64 rounded-md border border-slate-200 bg-slate-900 text-slate-100 px-3 py-2 text-[11px] font-normal leading-relaxed shadow-lg pointer-events-none text-left"
        >
          <span className="block font-semibold text-white mb-0.5">{label}</span>
          {explanation}
        </span>
      )}
    </span>
  );
}

export function CollapsibleSection({
  title,
  summary,
  defaultOpen = false,
  children,
}: {
  title: string;
  summary?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(defaultOpen);

  return (
    <div className="border-t border-slate-200/80 first:border-t-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full px-5 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
      >
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-900">{title}</p>
          {summary && <p className="text-[11px] text-slate-500 mt-0.5 truncate">{summary}</p>}
        </div>
        <span className="text-xs font-medium text-blue-700 shrink-0 whitespace-nowrap">
          {open ? 'Hide' : 'Show'}
        </span>
      </button>
      {open && <div className="px-5 pb-5 pt-1">{children}</div>}
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  confirmVariant = 'primary',
  loading = false,
  requireReason = false,
  reasonLabel = 'Reason (optional)',
  reasonPlaceholder = 'Add a short note for the activity record...',
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: (reason?: string) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  confirmVariant?: ButtonVariant;
  loading?: boolean;
  requireReason?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
}) {
  const [reason, setReason] = React.useState('');

  React.useEffect(() => {
    if (!open) setReason('');
  }, [open]);

  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <div className="space-y-4">
        <p className="text-xs text-slate-600 leading-relaxed">{description}</p>
        {requireReason && (
          <div>
            <InputLabel htmlFor="confirm-reason-input">{reasonLabel}</InputLabel>
            <textarea
              id="confirm-reason-input"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={reasonPlaceholder}
              className={INPUT_CLASS}
            />
          </div>
        )}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
          <Button variant="secondary" size="sm" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant={confirmVariant}
            size="sm"
            loading={loading}
            onClick={() => onConfirm(reason.trim() || undefined)}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-5 animate-pulse" aria-busy="true" aria-label="Loading view">
      <div className="h-24 bg-white border border-slate-200/80 rounded-lg p-5 space-y-2.5">
        <div className="h-4 w-56 bg-slate-200 rounded" />
        <div className="h-3 w-96 max-w-full bg-slate-100 rounded" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-28 bg-white border border-slate-200/80 rounded-lg p-5 space-y-3"
          >
            <div className="h-3 w-28 bg-slate-100 rounded" />
            <div className="h-7 w-16 bg-slate-200 rounded" />
            <div className="h-3 w-36 bg-slate-100 rounded" />
          </div>
        ))}
      </div>
      <div className="h-64 bg-white border border-slate-200/80 rounded-lg p-5 space-y-3">
        <div className="h-4 w-44 bg-slate-200 rounded" />
        <div className="h-10 w-full bg-slate-100 rounded" />
        <div className="h-10 w-full bg-slate-100 rounded" />
        <div className="h-10 w-full bg-slate-100 rounded" />
      </div>
    </div>
  );
}

export function PaginationBar({
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
}) {
  if (totalItems <= pageSize) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(totalItems, page * pageSize);

  return (
    <div className="px-5 py-3 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
      <p className="tabular-nums">
        Showing <span className="font-medium text-slate-900">{start}</span>–
        <span className="font-medium text-slate-900">{end}</span> of{' '}
        <span className="font-medium text-slate-900">{totalItems}</span>
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </Button>
        <span className="font-mono text-[11px] tabular-nums px-1">
          Page {page} / {totalPages}
        </span>
        <Button
          variant="secondary"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
