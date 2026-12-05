import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Project } from '../../lib/model'
import { DRIFT_INFO, driftCounts, driftRows, type Drift, type DriftKind, type DriftRow, type IssueReport } from '../../lib/issues'
import { normalizeStatus, STATUS_LABEL } from '../../lib/status'
import { DriftValue, IssueChip } from '../../components/IssueChip'
import { fileHref, ticketHref } from '../../components/ui'

/** Scheda Differenze: ticket ed epic in cui file e GitHub non coincidono, filtrabili per tipo ed epic. */
export function DriftsTab({ project, report, repo, base, ticket, onClearTicket }: {
  project: Project
  report: IssueReport
  repo: string
  base: string
  ticket?: string
  onClearTicket: () => void
}) {
  const [kinds, setKinds] = useState<Set<DriftKind>>(new Set())
  const [epic, setEpic] = useState('')
  const counts = driftCounts(report)
  const rows = useMemo(
    () => driftRows(project, report, { kinds: kinds.size ? kinds : undefined, epic: epic || undefined, ticket }),
    [project, report, kinds, epic, ticket],
  )
  const epics = project.initiatives.flatMap((i) => i.epics).filter((e) => driftRows(project, report, { epic: e.slug }).length)
  const toggle = (k: DriftKind) => setKinds((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n })

  if (!report.driftCount) return <p className="empty" role="status">File e GitHub sono allineati: nessuna differenza.</p>

  return (
    <>
      <div className="row wrap filters" role="group" aria-label="Filtra le differenze">
        {(Object.keys(DRIFT_INFO) as DriftKind[]).filter((k) => counts[k]).map((k) => (
          <button key={k} className="tag-filter" aria-pressed={kinds.has(k)} onClick={() => toggle(k)} title={DRIFT_INFO[k].explain}>
            {DRIFT_INFO[k].label} <span className="muted">{counts[k]}</span>
          </button>
        ))}
        {kinds.size > 0 && <button className="ghost small" onClick={() => setKinds(new Set())}>Tutti i tipi</button>}
        <span className="grow" />
        {epics.length > 1 && (
          <select value={epic} onChange={(e) => setEpic(e.target.value)} aria-label="Epic">
            <option value="">Tutti gli epic</option>
            {epics.map((e) => <option key={e.slug} value={e.slug}>{e.title}</option>)}
          </select>
        )}
      </div>
      {ticket && (
        <div className="callout small row">
          Solo il ticket <strong>{project.tickets.get(ticket)?.title ?? ticket}</strong>
          <span className="grow" />
          <button className="ghost small" onClick={onClearTicket}>Mostra tutte</button>
        </div>
      )}
      <section className="card drift-card" aria-label="Differenze">
        {rows.map((r) => <Row key={r.key} r={r} repo={repo} base={base} />)}
        {!rows.length && <p className="muted small">Nessuna differenza con questi filtri.</p>}
      </section>
    </>
  )
}

function Row({ r, repo, base }: { r: DriftRow; repo: string; base: string }) {
  const { issue, state } = r.match
  return (
    <article className="drift-row">
      <div className="row wrap">
        {r.ticket ? (
          <Link to={ticketHref(base, r.ticket)}><span className="muted num">#{r.ticket.id}</span> {r.title}</Link>
        ) : (
          <span><span className="badge">Epic</span> {r.epic.doc ? <Link to={fileHref(base, r.epic.doc.path)}>{r.title}</Link> : r.title}</span>
        )}
        <IssueChip number={issue.number} repo={repo} issue={issue} />
        <span className={`badge st-${state}`}>GitHub: {STATUS_LABEL[state]}</span>
      </div>
      {r.ticket && <div className="muted small">{r.epic.title}</div>}
      <dl className="drift-list">
        {r.drifts.map((d) => (
          <div key={d.kind} className="drift-item">
            <dt>{DRIFT_INFO[d.kind].label}</dt>
            <dd>
              <span className="drift-values">
                <span className="muted small">file</span> <Value kind={d.kind} value={d.local} repo={repo} />
                <span aria-hidden="true"> → </span>
                <span className="muted small">GitHub</span> <Value kind={d.kind} value={d.github} repo={repo} />
              </span>
              <span className="muted small drift-explain">{DRIFT_INFO[d.kind].explain}</span>
            </dd>
          </div>
        ))}
      </dl>
    </article>
  )
}

/** Valore leggibile: stati con le etichette dell'app (il valore grezzo nel title), hitl come sì/no, issue come chip. */
function Value({ kind, value, repo }: { kind: Drift['kind']; value: string; repo: string }) {
  if ((kind === 'status' || kind === 'mirror') && value !== '—') return <span title={value}>{STATUS_LABEL[normalizeStatus(value)]}</span>
  if (kind === 'hitl') return <span>{value === 'true' ? 'sì' : 'no'}</span>
  return <DriftValue value={value} repo={repo} />
}
