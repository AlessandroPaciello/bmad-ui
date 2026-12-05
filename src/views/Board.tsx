import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useReady } from '../state'
import { STATUS_GROUPS, STATUS_LABEL } from '../lib/status'
import { Badge, PageHeader, TYPE_ICON, ticketHref, useBase } from '../components/ui'
import { IssueChip } from '../components/IssueChip'
import { DRIFT_INFO, type IssueReport } from '../lib/issues'

export function Board() {
  const { project, issues } = useReady()
  const report = issues.kind === 'ready' ? issues.report : undefined
  const base = useBase()
  const epics = project.initiatives.flatMap((i) => i.epics)
  const [epic, setEpic] = useState('')
  const [type, setType] = useState('')
  const [q, setQ] = useState('')

  const tickets = useMemo(
    () =>
      epics
        .flatMap((e) => e.tickets)
        .filter((t) => (!epic || t.epicSlug === epic) && (!type || t.type === type) && (!q || t.title.toLowerCase().includes(q.toLowerCase()))),
    [epics, epic, type, q],
  )
  const types = [...new Set(epics.flatMap((e) => e.tickets.map((t) => t.type)))]
  const cols = STATUS_GROUPS.filter((s) => (s !== 'blocked' && s !== 'dropped') || tickets.some((t) => t.status === s))

  return (
    <>
      <PageHeader title="Kanban" subtitle={`${tickets.length} ticket`}>
        <input className="small-input" placeholder="Filtra…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={epic} onChange={(e) => setEpic(e.target.value)} aria-label="Epic">
          <option value="">Tutti gli epic</option>
          {epics.map((e) => <option key={e.slug} value={e.slug}>{e.title}</option>)}
        </select>
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Tipo">
          <option value="">Tutti i tipi</option>
          {types.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </PageHeader>
      <div className="board">
        {cols.map((s) => {
          const items = tickets.filter((t) => t.status === s)
          return (
            <section key={s} className={`column col-${s} ${items.length ? '' : 'is-empty'}`}>
              <h3>{STATUS_LABEL[s]} <span className="muted">{items.length}</span></h3>
              {items.map((t) => (
                // Card con "stretched link": il titolo porta al ticket e copre la card; chip e segnale sono link a sé.
                <article key={t.key} className="kcard">
                  <div className="row small muted">
                    <span className={`ticket-type type-${t.type}`}>{TYPE_ICON[t.type] ?? '•'}</span>#{t.id}
                    <span className="grow" />
                    {t.hitl && <Badge tone="warning">HITL</Badge>}
                    {t.risk && t.risk !== 'low' && <Badge tone="error">{t.risk}</Badge>}
                  </div>
                  <Link to={ticketHref(base, t)} className="kcard-title kcard-link">{t.title}</Link>
                  <div className="row wrap small">
                    {!epic && <span className="muted ellipsis">{epics.find((e) => e.slug === t.epicSlug)?.title}</span>}
                    {t.covers.map((c) => <span key={c} className="chip">{c}</span>)}
                  </div>
                  {report && issues.kind === 'ready' && <IssueLine ticketKey={t.key} report={report} repo={issues.repo} base={base} />}
                </article>
              ))}
            </section>
          )
        })}
      </div>
    </>
  )
}

/** Issue abbinata al ticket e, se file e GitHub non coincidono, il segnale `≠ n` verso la vista Issue. */
function IssueLine({ ticketKey, report, repo, base }: { ticketKey: string; report: IssueReport; repo: string; base: string }) {
  const m = report.tickets.get(ticketKey)
  if (!m) return null
  const kinds = m.drifts.map((d) => DRIFT_INFO[d.kind].label).join(', ')
  return (
    <div className="row wrap small kcard-issue">
      <IssueChip number={m.issue.number} repo={repo} issue={m.issue} />
      {m.drifts.length > 0 && (
        <Link
          to={`${base}/issues?ticket=${encodeURIComponent(ticketKey)}`}
          className="drift-flag"
          title={`File e GitHub non coincidono: ${kinds}`}
          aria-label={`${m.drifts.length} differenze con GitHub: ${kinds}`}
        >
          ≠ {m.drifts.length}
        </Link>
      )}
    </div>
  )
}
