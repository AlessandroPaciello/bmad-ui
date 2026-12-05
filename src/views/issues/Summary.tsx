import type { Project } from '../../lib/model'
import { issueOwners, type IssueReport } from '../../lib/issues'
import { Progress, Stat } from '../../components/ui'

/** Numeri principali e avanzamento delle milestone delle initiative. */
export function Summary({ project, report }: { project: Project; report: IssueReport }) {
  const open = report.issues.filter((i) => i.state === 'OPEN').length
  const withDrifts = [...report.tickets.values(), ...report.epics.values()].filter((m) => m.drifts.length).length
  return (
    <>
      <div className="stats">
        <Stat label="Issue" value={report.issues.length} sub={`${open} aperte · ${report.issues.length - open} chiuse`} />
        <Stat label="Abbinate a un file" value={issueOwners(report).size} />
        <Stat label="Differenze" value={report.driftCount} tone={report.driftCount ? 'warning' : undefined} sub={withDrifts ? `su ${withDrifts} ticket o epic` : undefined} />
        <Stat label="Non adottate" value={report.unadopted.length} tone={report.unadopted.length ? 'warning' : undefined} />
        <Stat label="Ticket non pubblicati" value={report.unpublished} />
      </div>
      {project.initiatives.map((i) => {
        const ms = report.milestones.get(i.slug)
        if (!ms) return null
        const inMs = report.issues.filter((x) => x.milestone?.number === ms.number)
        const closed = inMs.filter((x) => x.state === 'CLOSED').length
        return (
          <section key={i.slug} className="card milestone">
            <div className="row">
              <strong>Milestone «{ms.title}»</strong>
              <span className="muted small">initiative {i.title}</span>
              <span className="grow" />
              <span className="muted small num">{closed}/{inMs.length} chiuse</span>
            </div>
            <Progress value={closed} total={inMs.length} label={false} />
          </section>
        )
      })}
    </>
  )
}
