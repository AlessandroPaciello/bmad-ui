import { Link } from 'react-router-dom'
import type { IssuesState } from '@/entities/project'
import type { Project } from '@/entities/project'
import { blockedTickets, githubSignal, requirementsMeasure } from '@/entities/project'
import { ticketHref } from '@/entities/project'

const MAX_BLOCKED = 5
const MAX_WAITING = 3

/** "aspetta #2, #3 e altre 4", oppure il blocco scritto a mano. */
function whyBlocked(waiting: string[]): string {
  if (!waiting.length) return 'blocco scritto a mano, nessuna dipendenza aperta'
  const shown = waiting.slice(0, MAX_WAITING).join(', ')
  return waiting.length > MAX_WAITING ? `aspetta ${shown} e altre ${waiting.length - MAX_WAITING}` : `aspetta ${shown}`
}

/**
 * Cosa richiede attenzione: lavoro bloccato e requisiti scoperti. Il segnale GitHub è discreto e non ha priorità:
 * dice solo che qualcosa non torna e porta alla manutenzione.
 */
export function Attention({ project, issues, base }: { project: Project; issues: IssuesState; base: string }) {
  const blocked = blockedTickets(project)
  const { uncovered } = requirementsMeasure(project)
  const signal = issues.kind === 'ready' ? githubSignal(issues.report) : 0
  const nothing = blocked.length === 0 && uncovered.length === 0

  return (
    <section className="card" aria-labelledby="attention-h">
      <h2 id="attention-h" className="card-title">Richiede attenzione</h2>

      {blocked.length > 0 && (
        <>
          <h3>Bloccate <span className="muted num">{blocked.length}</span></h3>
          <ul className="plain-list blocked-list">
            {blocked.slice(0, MAX_BLOCKED).map(({ ticket, waiting }) => (
              <li key={ticket.key}>
                <Link to={ticketHref(base, ticket)}><span className="muted num">#{ticket.id}</span> {ticket.title}</Link>
                <div className="row wrap blocked-why">
                  <span className="badge st-blocked">■ bloccata</span>
                  <span className="muted small">{whyBlocked(waiting)}</span>
                </div>
              </li>
            ))}
          </ul>
          {blocked.length > MAX_BLOCKED && (
            <p className="small">e altre {blocked.length - MAX_BLOCKED}: <Link to={`${base}/board`}>le trovi in testa al Kanban →</Link></p>
          )}
        </>
      )}

      {uncovered.length > 0 && (
        <div className="callout warning small" role="note">
          <span aria-hidden="true">⚠ </span><strong>Requisiti non coperti:</strong> {uncovered.join(', ')} non {uncovered.length === 1 ? 'è coperto' : 'sono coperti'} da nessun epic. <Link to={`${base}/trace`}>Vedi Requisiti →</Link>
        </div>
      )}

      {nothing && <p className="muted small">Niente richiede attenzione: nessuna story bloccata e nessun requisito scoperto.</p>}

      {signal > 0 && (
        <p className="muted small github-signal">
          GitHub: <Link to={`${base}/maintenance`}>{signal} {signal === 1 ? 'disallineamento' : 'disallineamenti'} →</Link>
        </p>
      )}
    </section>
  )
}
