import type { ReactNode } from 'react'

export function Badge({ children, tone, title }: { children: ReactNode; tone?: string; title?: string }) {
  return <span className={`badge ${tone ? `tone-${tone}` : ''}`} title={title}>{children}</span>
}

export function Progress({ value, total, label }: { value: number; total: number; label?: boolean }) {
  const pct = total ? Math.round((value / total) * 100) : 0
  return (
    <div className="progress-wrap" title={`${value}/${total} completati`}>
      <div className="progress"><div style={{ width: `${pct}%` }} /></div>
      {label !== false && <span className="muted small num">{value}/{total}</span>}
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>
}

export function PageHeader({ title, subtitle, children }: { title: ReactNode; subtitle?: ReactNode; children?: ReactNode }) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {children && <div className="page-actions">{children}</div>}
    </header>
  )
}

export function Stat({ label, value, sub, tone }: { label: string; value: string | number; sub?: string; tone?: string }) {
  return (
    <div className="stat">
      <div className="muted small">{label}</div>
      <div className={`stat-value ${tone ? `tone-${tone}` : ''}`}>{value}</div>
      {sub && <div className="muted small">{sub}</div>}
    </div>
  )
}
