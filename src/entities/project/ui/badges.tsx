import { Link } from 'react-router-dom'
import { fileHref } from '@/shared/lib/router'
import { Badge } from '@/shared/ui'
import { STATUS_LABEL, type StatusGroup } from '../model/status'
import type { Doc, DocKind, Epic, Ticket } from '../model/project'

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
