import { Link } from 'react-router-dom'
import type { BlockInfo, WaitingDep } from '../../lib/blocking'
import type { Epic, Project, Ticket } from '../../lib/model'
import { StatusBadge, ticketHref } from '../../components/ui'
import { WaitingList } from '../../components/WaitingList'

/** Relazioni del ticket: da cosa aspetta, cosa sblocca, con i link al grafo dell'epic. */
export function Relations({ t, epic, epics, project, base, block, deps, dependents }: {
  t: Ticket
  epic: Epic
  epics: Epic[]
  project: Project
  base: string
  block: BlockInfo
  deps: WaitingDep[]
  dependents: Ticket[]
}) {
  return (
    <section className="card" aria-labelledby="rel-h">
      <h2 id="rel-h" className="card-title">Relazioni</h2>
      {block.blocked && (
        <div className={`callout small ${block.derived ? 'warning' : ''}`} role="note">
          <strong>{block.derived ? 'In attesa di dipendenze aperte' : 'Bloccato'}</strong>
          {block.waiting.length > 0
            ? <> — il ticket non può partire finché non sono soddisfatte.</>
            : <> — blocco manuale, nessuna dipendenza aperta.</>}
        </div>
      )}
      <h3>Aspetta</h3>
      {deps.length ? <WaitingList waiting={deps} project={project} base={base} /> : <p className="muted small">Nessuna dipendenza.</p>}
      <div className="row wrap relations-head">
        <h3>Sblocca</h3>
        <Link className="small" to={`${base}/impact?ticket=${encodeURIComponent(t.key)}`}>Impatto a valle →</Link>
      </div>
      {dependents.length ? dependents.map((d) => (
        <div key={d.key}><Link to={ticketHref(base, d)}>{d.epicSlug !== t.epicSlug ? `${epics.find((e) => e.slug === d.epicSlug)?.title ?? d.epicSlug} · ` : ''}#{d.id} {d.title}</Link> <StatusBadge status={d.status} /></div>
      )) : <p className="muted small">Nessun ticket dipende da questo.</p>}
      <p className="relations-links">
        <Link to={`${base}/graph?epic=${encodeURIComponent(epic.slug)}&ticket=${encodeURIComponent(t.key)}`}>Grafo dell'epic →</Link>
      </p>
    </section>
  )
}
