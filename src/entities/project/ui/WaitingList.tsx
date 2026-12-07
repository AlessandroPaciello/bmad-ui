import { Link } from 'react-router-dom'
import type { Project } from '../model/project'
import type { WaitingDep } from '../model/blocking'
import { StatusBadge, ticketHref } from './badges'
import { fileHref } from '@/shared/lib/router'

/** Dipendenze aperte di un ticket, con link e stato attuale. */
export function WaitingList({ waiting, project, base }: { waiting: WaitingDep[]; project: Project; base: string }) {
  const epics = project.initiatives.flatMap((i) => i.epics)
  return (
    <ul className="plain-list waiting-list">
      {waiting.map((w, i) => {
        const dep = w.dep
        if (dep.kind === 'ticket') {
          const t = project.tickets.get(dep.key)
          return (
            <li key={i} className="row wrap">
              {!w.met && <span className="wait-open" title="Dipendenza aperta" aria-label="dipendenza aperta">⚠</span>}
              {w.gate && <span className="muted small">gate dell'epic</span>}
              {t ? <Link to={ticketHref(base, t)}><span className="muted num">#{t.id}</span> {t.title}</Link> : <span>{dep.key}</span>}
              {w.status && <StatusBadge status={w.status} />}
            </li>
          )
        }
        if (dep.kind === 'epic') {
          const epic = epics.find((x) => x.slug === dep.slug)
          return (
            <li key={i} className="row wrap">
              {!w.met && <span className="wait-open" title="Dipendenza aperta" aria-label="dipendenza aperta">⚠</span>}
              <span className="muted small">gate dell'epic</span>
              {epic?.doc ? <Link to={fileHref(base, epic.doc.path)}>{epic.title}</Link> : <span>{epic?.title ?? dep.slug}</span>}
              {w.status && <StatusBadge status={w.status} />}
            </li>
          )
        }
        return (
          <li key={i} className="row wrap">
            <span className="wait-open" title="Dipendenza aperta" aria-label="dipendenza aperta">⚠</span>
            <span className="muted">riferimento non risolto: {String(dep.ref)}</span>
          </li>
        )
      })}
    </ul>
  )
}
