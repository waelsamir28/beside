import React from 'react';
import { formatByExt, FAMILY_MAP } from '../data/formats';
import type { JobStatus } from '../types';

export const ExtBadge: React.FC<{ ext: string; size?: 'sm' | 'md' | 'lg'; dim?: boolean }> = ({ ext, size = 'md', dim = false }) => {
  const def = formatByExt(ext);
  const fam = def ? FAMILY_MAP[def.family] : undefined;
  const label = def?.label || ext.toUpperCase();
  const dims =
    size === 'sm'
      ? 'h-6 px-1.5 text-[10px] min-w-[34px]'
      : size === 'lg'
        ? 'h-11 px-3 text-[15px] min-w-[62px]'
        : 'h-8 px-2 text-[11px] min-w-[44px]';
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center rounded-[4px] border font-mono font-semibold tracking-tight ${dims} ${
        dim ? 'border-line bg-sand/60 text-muted' : 'border-line-strong bg-card text-ink'
      }`}
      style={{
        borderTopWidth: '3px',
        borderTopColor: dim ? 'var(--line-strong)' : fam?.accent || 'var(--accent)',
      }}
      title={def?.name || ext}
    >
      {label}
    </span>
  );
};

export const StatusPill: React.FC<{ status: JobStatus; progress?: number }> = ({ status, progress = 0 }) => {
  if (status === 'done') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-moss-soft px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-moss">
        <span className="h-1.5 w-1.5 rounded-full bg-moss" />
        Done
      </span>
    );
  }
  if (status === 'working') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-accent-deep">
        <span className="h-1.5 w-1.5 animate-ping rounded-full bg-accent" />
        Working {Math.max(0, Math.round(progress))}%
      </span>
    );
  }
  if (status === 'error') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/50 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-accent-deep">
        Needs a look
      </span>
    );
  }
  if (status === 'held') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-sand px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink">
        Ready
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted">
      Queued
    </span>
  );
};

export const PaperButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'outline' | 'moss' | 'ghost'; size?: 'sm' | 'md' | 'lg' }
> = ({ children, variant = 'outline', size = 'md', className = '', ...rest }) => {
  const v = {
    primary: 'bg-accent text-[#fff8ee] border-accent hover:bg-accent-deep',
    outline: 'bg-card text-ink border-line-strong hover:border-ink hover:bg-sand/60',
    moss: 'bg-[#466e3f] text-[#fff8ee] border-[#466e3f] hover:bg-[#3a5c34]',
    ghost: 'bg-transparent text-ink border-transparent hover:bg-sand/70',
  }[variant];
  const s = {
    sm: 'px-2.5 py-1.5 text-xs',
    md: 'px-3.5 py-2 text-[13px]',
    lg: 'px-5 py-2.5 text-sm',
  }[size];
  return (
    <button
      type="button"
      className={`btn-tactile inline-flex items-center justify-center gap-2 rounded-md border font-medium disabled:cursor-not-allowed disabled:opacity-45 ${v} ${s} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};
