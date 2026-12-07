import { Link } from 'react-router-dom'
import type { Project } from '@/entities/project'
import type { IssueReport } from '@/entities/project'
import { IssueChip } from '@/entities/project'
import { fileHref } from '@/shared/lib/router'
import { ticketHref } from '@/entities/project'

/** Scheda Da sistemare: issue BMAD senza file e tracker_id che non esistono su GitHub. */
export function FixTab({ project, report, repo, base }: { project: Project; report: IssueReport; repo: string; base: string }) {
  return (
    <>
      <section className="card" aria-labelledby="unadopted-h">
        <h3 id="unadopted-h">Issue non adottate <span className="muted">{report.unadopted.length}</span></h3>
        <p className="muted small">Issue con una label di tipo BMAD o nella milestone di un'initiative, ma senza un file nel repository.</p>
        {report.unadopted.length ? (
          <ul className="plain-list">
            {report.unadopted.map((i) => (
              <li key={i.number} className="row wrap">
                <IssueChip number={i.number} repo={repo} issue={i} />
                <span>{i.title}</span>
                {i.labels.map((l) => <span key={l} className="chip">{l}</span>)}
                {i.milestone && <span className="muted small">milestone «{i.milestone.title}»</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="small" role="status">Nessuna: ogni issue BMAD ha il suo file.</p>
        )}
      </section>
      <section className="card" aria-labelledby="missing-h">
        <h3 id="missing-h">tracker_id senza issue <span className="muted">{report.missing.length}</span></h3>
        <p className="muted small">File con un tracker_id che non corrisponde a nessuna issue del repository.</p>
        {report.missing.length ? (
          <ul className="plain-list">
            {report.missing.map((m) => {
              const t = m.kind === 'ticket' ? project.tickets.get(m.key) : undefined
              const e = m.kind === 'epic' ? project.initiatives.flatMap((x) => x.epics).find((x) => x.slug === m.key) : undefined
              return (
                <li key={m.key} className="row wrap">
                  {t ? <Link to={ticketHref(base, t)}><span className="muted num">#{t.id}</span> {t.title}</Link>
                    : e?.doc ? <Link to={fileHref(base, e.doc.path)}>Epic {e.title}</Link> : <span>{m.key}</span>}
                  <span className="muted small">tracker_id</span> <code>{m.trackerId}</code>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="small" role="status">Nessuno: ogni tracker_id ha la sua issue.</p>
        )}
      </section>
    </>
  )
}
