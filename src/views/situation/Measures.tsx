import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { IssuesState } from '../../state'
import type { Project } from '../../lib/model'
import { epicMeasure, milestoneMeasure, requirementsMeasure } from '../../lib/situation'
import { Progress } from '../../components/ui'

/** Le tre misure allo stesso livello: epic, milestone, requisiti. Ognuna apre il suo dettaglio. */
export function Measures({ project, issues, base }: { project: Project; issues: IssuesState; base: string }) {
  return (
    <div className="measures">
      <EpicMeasureCard project={project} base={base} />
      <MilestoneMeasureCard issues={issues} />
      <RequirementsMeasureCard project={project} base={base} />
    </div>
  )
}

function Measure({ id, title, aside, children, to, base }: { id: string; title: string; aside?: ReactNode; children: ReactNode; to?: string; base: string }) {
  return (
    <section className="card measure" aria-labelledby={id}>
      <div className="measure-head">
        <h2 id={id} className="card-title">{title}</h2>
        {aside && <span className="muted small">{aside}</span>}
      </div>
      <div className="measure-body">{children}</div>
      {to && <Link className="measure-link" to={`${base}/${to}`}>Dettaglio →</Link>}
    </section>
  )
}

function EpicMeasureCard({ project, base }: { project: Project; base: string }) {
  const m = epicMeasure(project)
  return (
    <Measure id="m-epic" title="Epic" aside={m.total ? `${m.closed} / ${m.total} chiusi` : undefined} to="tree" base={base}>
      {m.open.map(({ epic, done, total }) => (
        <div key={epic.slug} className="measure-row">
          <span className="ellipsis" title={epic.title}>{epic.title}</span>
          <Progress value={done} total={total} />
        </div>
      ))}
      {m.total === 0 && <p className="muted small">Nessun epic: non c'è ancora niente da avanzare.</p>}
      {m.total > 0 && m.open.length === 0 && <p className="muted small">Tutti gli epic sono chiusi.</p>}
    </Measure>
  )
}

function MilestoneMeasureCard({ issues }: { issues: IssuesState }) {
  const base = '' // il dettaglio della milestone arriva con la sua pagina
  if (issues.kind !== 'ready') {
    return (
      <Measure id="m-milestone" title="Milestone" base={base}>
        <p className="muted small" role="status">{whyNoMilestones(issues)}</p>
        {issues.kind === 'no-token' && <Link className="small" to="/">Collega un token GitHub →</Link>}
      </Measure>
    )
  }
  const rows = milestoneMeasure(issues.report)
  return (
    <Measure id="m-milestone" title="Milestone" aside={rows.length ? `${rows.length}` : undefined} base={base}>
      {rows.slice(0, 3).map((r) => (
        <div key={r.number} className="measure-row">
          <span className="ellipsis" title={r.title}>{r.title}</span>
          <Progress value={r.closed} total={r.total} />
        </div>
      ))}
      {rows.length === 0 && <p className="muted small">Nessuna issue ha una milestone.</p>}
    </Measure>
  )
}

/** Perché le milestone non si vedono. I dati letti dai file restano visibili nel resto della pagina. */
function whyNoMilestones(issues: Exclude<IssuesState, { kind: 'ready' }>): string {
  switch (issues.kind) {
    case 'off': return `Le milestone vengono da GitHub, ma lo store dei ticket è «${issues.store}».`
    case 'no-token': return 'Le milestone vengono dalle issue GitHub: senza token non si vedono.'
    case 'error': return `Le issue non si leggono: ${issues.message}`
    default: return 'Lettura delle milestone…'
  }
}

function RequirementsMeasureCard({ project, base }: { project: Project; base: string }) {
  const m = requirementsMeasure(project)
  return (
    <Measure id="m-req" title="Requisiti" aside={m.total ? `${m.total} totali` : undefined} to="trace" base={base}>
      {m.total === 0 ? (
        <p className="muted small">Nessun requisito dichiarato nelle initiative.</p>
      ) : (
        <>
          {m.done !== undefined && (
            <div className="measure-row"><span>Completati</span><Progress value={m.done} total={m.total} /></div>
          )}
          <div className="measure-row"><span>Coperti da un epic</span><Progress value={m.covered} total={m.total} /></div>
          <div className="measure-row">
            <span>Non coperti</span>
            <span className={m.uncovered.length ? 'tone-warning num' : 'muted num'}>{m.uncovered.length}{m.uncovered.length > 0 && <> <span aria-hidden="true">⚠</span><span className="sr-only"> attenzione</span></>}</span>
          </div>
        </>
      )}
    </Measure>
  )
}
