import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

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

/** Un'uscita da uno stato vuoto o di errore: un link, oppure un pulsante che fa qualcosa. */
export type Exit = { label: string; primary?: boolean } & ({ to: string; onClick?: never } | { onClick: () => void; to?: never })

/**
 * Stato vuoto o "non trovato" di una pagina intera. Dice cosa è successo e **offre sempre almeno un'uscita**:
 * il tipo obbliga a darne una, così una pagina non finisce mai in un vicolo cieco.
 */
export function EmptyState({ title, children, exits }: { title: string; children?: ReactNode; exits: [Exit, ...Exit[]] }) {
  return (
    <div className="empty" role="status">
      <p><strong>{title}</strong></p>
      {children && <p className="muted">{children}</p>}
      <div className="row wrap">
        {exits.map((e) => {
          const cls = e.primary ? 'button' : 'button ghost'
          return e.to !== undefined
            ? <Link key={e.label} className={cls} to={e.to}>{e.label}</Link>
            : <button key={e.label} className={e.primary ? 'primary' : 'ghost'} onClick={e.onClick}>{e.label}</button>
        })}
      </div>
    </div>
  )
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
