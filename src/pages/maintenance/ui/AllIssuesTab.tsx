import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Project } from '@/entities/project'
import { boardState, filterIssues, issueOwners, type BoardState, type IssueFilter, type IssueReport } from '@/entities/project'
import { STATUS_LABEL } from '@/entities/project'
import { IssueChip } from '@/entities/project'
import { fileHref } from '@/shared/lib/router'
import { ticketHref } from '@/entities/project'

const STATES: BoardState[] = ['backlog', 'in-progress', 'review', 'done', 'dropped']

/** Scheda Tutte le issue: tabella filtrabile con il ticket o l'epic abbinato. */
export function AllIssuesTab({ project, report, repo, base }: { project: Project; report: IssueReport; repo: string; base: string }) {
  const [f, setF] = useState<IssueFilter>({ q: '', state: '', matched: 'all' })
  const labels = project.tracker.labels
  const list = useMemo(() => filterIssues(report, labels, f), [report, labels, f])
  const owners = useMemo(() => issueOwners(report), [report])
  const epics = project.initiatives.flatMap((i) => i.epics)

  return (
    <>
      <div className="row wrap filters">
        <input className="small-input" type="search" placeholder="Titolo o numero…" aria-label="Cerca nelle issue" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        <select aria-label="Stato su GitHub" value={f.state} onChange={(e) => setF({ ...f, state: e.target.value as BoardState | '' })}>
          <option value="">Tutti gli stati</option>
          {STATES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
        <select aria-label="Abbinamento" value={f.matched} onChange={(e) => setF({ ...f, matched: e.target.value as IssueFilter['matched'] })}>
          <option value="all">Abbinate e non</option>
          <option value="matched">Con un file</option>
          <option value="unmatched">Senza file</option>
        </select>
        <span className="muted small">{list.length} issue</span>
      </div>
      <div className="table-wrap card">
        <table className="issues-table">
          <thead>
            <tr><th>Issue</th><th className="left">Titolo</th><th>Stato GitHub</th><th className="left">Label</th><th className="left">Ticket nei file</th><th>Padre</th><th>Bloccata da</th></tr>
          </thead>
          <tbody>
            {list.map((i) => {
              const s = boardState(i, labels)
              const o = owners.get(i.number)
              const t = o?.kind === 'ticket' ? project.tickets.get(o.key) : undefined
              const e = o?.kind === 'epic' ? epics.find((x) => x.slug === o.slug) : undefined
              return (
                <tr key={i.number}>
                  <td><IssueChip number={i.number} repo={repo} issue={i} /></td>
                  <td className="left">{i.title}</td>
                  <td><span className={`badge st-${s}`}>{STATUS_LABEL[s]}</span></td>
                  <td className="left">{i.labels.map((l) => <span key={l} className="chip">{l}</span>)}</td>
                  <td className="left">
                    {t ? (
                      <><Link to={ticketHref(base, t)} title={t.title}>#{t.id}</Link> <span className="muted small">{epics.find((x) => x.slug === t.epicSlug)?.title}</span></>
                    ) : e ? (e.doc ? <Link to={fileHref(base, e.doc.path)}>Epic</Link> : 'Epic') : <span className="muted">—</span>}
                  </td>
                  <td>{i.parent ? <IssueChip number={i.parent} repo={repo} issue={report.byNumber.get(i.parent)} /> : <span className="muted">—</span>}</td>
                  <td>{i.blockedBy.length ? i.blockedBy.map((n) => <IssueChip key={n} number={n} repo={repo} issue={report.byNumber.get(n)} />) : <span className="muted">—</span>}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!list.length && <p className="muted small">Nessuna issue con questi filtri.</p>}
      </div>
    </>
  )
}
