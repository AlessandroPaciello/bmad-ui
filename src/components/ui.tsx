import { Link, useParams } from 'react-router-dom'
import type { ReactNode } from 'react'
import { STATUS_LABEL, type StatusGroup } from '../lib/status'
import type { Doc, DocKind, Epic, Ticket } from '../lib/model'

export function useBase() {
  const { owner = '', repo = '', ref = '' } = useParams()
  return `/${owner}/${repo}/${encodeURIComponent(ref)}`
}

export function fileHref(base: string, path: string) {
  return `${base}/files/${path.split('/').map(encodeURIComponent).join('/')}`
}

export function ticketHref(base: string, t: Ticket) {
  return `${base}/ticket/${encodeURIComponent(t.epicSlug)}/${t.id}`
}

export function StatusBadge({ status, raw }: { status: StatusGroup; raw?: string }) {
  return (
    <span className={`badge st-${status}`} title={raw ? `status: ${raw}` : 'nessuno status'}>
      {STATUS_LABEL[status]}
    </span>
  )
}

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

const KIND_LABEL: Record<DocKind, string> = {
  initiative: 'Initiative', epic: 'Epic', ticket: 'Ticket', plan: 'Plan', spec: 'Spec', architecture: 'Architettura',
  ux: 'UX', memlog: 'Memlog', retrospective: 'Retrospettiva', review: 'Review', forge: 'Forge', brainstorming: 'Brainstorming',
  spike: 'Spike', report: 'Report', toml: 'TOML', data: 'Dati', other: 'Documento',
}
export function KindBadge({ kind }: { kind: DocKind }) {
  return <span className={`badge kind kind-${kind}`}>{KIND_LABEL[kind]}</span>
}

export const TYPE_ICON: Record<string, string> = { story: '◆', bug: '✖', spike: '⚡', chore: '⚙', feature: '◆' }

export function TicketLine({ t, base, showEpic, epics }: { t: Ticket; base: string; showEpic?: boolean; epics?: Epic[] }) {
  return (
    <Link to={ticketHref(base, t)} className="ticket-line">
      <span className={`ticket-type type-${t.type}`} title={t.type}>{TYPE_ICON[t.type] ?? '•'}</span>
      <span className="muted num">#{t.id}</span>
      <span className="grow">{t.title}</span>
      {showEpic && epics && <span className="muted small ellipsis">{epics.find((e) => e.slug === t.epicSlug)?.title}</span>}
      {t.hitl && <Badge tone="warning" title="Human in the loop">HITL</Badge>}
      {t.covers.map((c) => <span key={c} className="chip">{c}</span>)}
      <StatusBadge status={t.status} raw={t.rawStatus} />
    </Link>
  )
}

export function DocLink({ doc, base }: { doc: Doc; base: string }) {
  return (
    <Link to={fileHref(base, doc.path)} className="doc-link">
      <KindBadge kind={doc.kind} /> <span>{doc.title}</span>
    </Link>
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
