const VARIANT_STYLES = {
  success: 'bg-nexus-accent/15 border-nexus-accent/35 text-nexus-accent',
  warning: 'bg-nexus-amber/15 border-nexus-amber/35 text-nexus-amber',
  danger: 'bg-nexus-danger/15 border-nexus-danger/35 text-nexus-danger',
  info: 'bg-nexus-blue/15 border-nexus-blue/35 text-nexus-blue',
  purple: 'bg-nexus-purple/15 border-nexus-purple/35 text-nexus-purple',
  neutral: 'bg-nexus-raised border-nexus-border text-nexus-muted',
};

const AUTO_MAP = {
  Healthy: 'success',
  Operational: 'success',
  Active: 'success',
  Available: 'success',
  Success: 'success',
  Resolved: 'success',
  Connected: 'success',
  Owner: 'success',

  Degraded: 'warning',
  Limited: 'warning',
  Pending: 'warning',
  Investigating: 'warning',
  Warning: 'warning',
  High: 'warning',
  Medium: 'info',
  Identified: 'info',
  Admin: 'info',
  Manager: 'purple',

  Down: 'danger',
  Outage: 'danger',
  Unavailable: 'danger',
  Failed: 'danger',
  Critical: 'danger',
  Open: 'danger',
  Revoked: 'danger',
  Suspended: 'danger',
};

export default function Badge({ children, variant, dot = false, className = '' }) {
  const resolved = variant || AUTO_MAP[String(children)] || 'neutral';
  const dotColor =
    resolved === 'success'
      ? 'bg-nexus-accent'
      : resolved === 'warning'
      ? 'bg-nexus-amber'
      : resolved === 'danger'
      ? 'bg-nexus-danger'
      : resolved === 'info'
      ? 'bg-nexus-blue'
      : 'bg-slate-400';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${
        VARIANT_STYLES[resolved] || VARIANT_STYLES.neutral
      } ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />}
      {children}
    </span>
  );
}
