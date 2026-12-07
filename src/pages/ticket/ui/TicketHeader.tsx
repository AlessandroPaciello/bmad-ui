import { Link } from 'react-router-dom'
import type { Epic, Ticket } from '@/entities/project'
import { DRIFT_INFO, type IssueMatch } from '@/entities/project'
import { STATUS_LABEL } from '@/entities/project'
import { IssueChip } from '@/entities/project'
import { Badge } from '@/shared/ui'
import { StatusBadge, TYPE_ICON } from '@/entities/project'

/** Titolo, stato, tipo, rischio, requisiti e issue GitHub del ticket. */
export function TicketHeader({ t, epic, match, repo, base, derivedBlocked, waitingTitle }: { t: Ticket; epic: Epic; match?: IssueMatch; repo?: string; base: string; derivedBlocked?: boolean; waitingTitle?: string }) {
  const riskConflict = t.conflicts.find((c) => c.field === 'risk')
  const issueNo = match?.issue.number ?? (t.trackerId && /^\d+$/.test(t.trackerId) ? Number(t.trackerId) : undefined)
  const kinds = match?.drifts.map((d) => DRIFT_INFO[d.kind].label).join(', ')
  return (
    <header className="ticket-head">
      <h1><span className={`ticket-type type-${t.type}`} aria-hidden="true">{TYPE_ICON[t.type] ?? '•'}</span> {t.title}</h1>
      <div className="row wrap">
        <StatusBadge status={t.status} raw={t.rawStatus} />
        <Badge>{t.type}</Badge>
        {t.risk && (
          <Badge tone={t.risk === 'low' && !riskConflict ? undefined : 'error'} title={riskConflict ? `tickets.toml: ${riskConflict.toml} · story: ${riskConflict.file}` : undefined}>
            {riskConflict && <span aria-label="valori in conflitto">⚠ </span>}rischio {t.risk}
          </Badge>
        )}
        {t.hitl && <Badge tone="warning" title="Human in the loop">HITL</Badge>}
        {derivedBlocked && <Badge tone="warning" title={waitingTitle ? `In attesa di ${waitingTitle}` : 'Dipendenze aperte'}>in attesa</Badge>}
        {t.covers.map((c) => {
          const req = epic.requirements.find((r) => r.id === c)
          return <span key={c} className="chip" title={req?.text}>{c}{req?.refs.length ? ` → ${req.refs.join(',')}` : ''}</span>
        })}
        {issueNo !== undefined && repo ? (
          <>
            <IssueChip number={issueNo} repo={repo} issue={match?.issue} />
            {match && <span className={`badge st-${match.state}`}>GitHub: {STATUS_LABEL[match.state]}</span>}
            {match && match.drifts.length > 0 && (
              <Link to={`${base}/maintenance?ticket=${encodeURIComponent(t.key)}`} className="drift-flag" title={`File e GitHub non coincidono: ${kinds}`} aria-label={`${match.drifts.length} differenze con GitHub: ${kinds}`}>
                ≠ {match.drifts.length}
              </Link>
            )}
          </>
        ) : t.remote ? (
          <a href={t.remote} target="_blank" rel="noreferrer" className="small">issue {t.trackerId} ↗</a>
        ) : null}
      </div>
    </header>
  )
}
