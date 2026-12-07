import { Link, useSearchParams } from 'react-router-dom'
import { useReady } from '@/entities/project'
import { clientEpics, clientNews, type ClientEpic, REQUEST_LABEL, requests, searchRequests, updatedLabel, type Request, type RequestState } from '../model/client-status'
import { dueInfo, dueParts, milestoneChoices } from '@/entities/project'
import { relativeDay, type Change } from '@/entities/project'
import { PageHeader, Progress } from '@/shared/ui'
import { useBase } from '@/shared/lib/router'
import { whyNoMilestones } from '@/entities/project'

const STATE_MARK: Record<RequestState, string> = { done: '●', active: '◑', planned: '◔', unplanned: '○' }
const STATE_CLASS: Record<RequestState, string> = { done: 'st-done', active: 'st-in-progress', planned: 'st-ready', unplanned: 'st-backlog' }
const MAX_MILESTONES = 4
const VISIBLE_EPICS = 8

/**
 * "A che punto siamo", per chi non apre il repository (Vista cliente): avanzamento per epic, milestone e scadenze,
 * novità e le richieste con il loro stato. Il gergo BMAD resta quello di BMAD. Nessun collegamento a viste che il
 * cliente non ha (ticket, epic): le uniche uscite sono il Percorso di lettura e la ricerca.
 */
export function ClientStatus() {
  const { project, issues, repo } = useReady()
  const base = useBase()
  const [params, setParams] = useSearchParams()
  const q = params.get('cerca') ?? ''
  const now = Date.now()

  const updated = updatedLabel(repo.commitDate, now)
  const epics = clientEpics(project)
  const all = requests(project)
  const shown = searchRequests(all, q)
  const done = all.filter((r) => r.state === 'done').length
  const report = issues.kind === 'ready' ? issues.report : undefined
  const news = clientNews(project, report, now)
  const milestones = report ? milestoneChoices(report).slice(0, MAX_MILESTONES) : []

  const search = (value: string) =>
    setParams((p) => {
      const n = new URLSearchParams(p)
      if (value) n.set('cerca', value)
      else n.delete('cerca')
      return n
    }, { replace: true })

  return (
    <>
      <PageHeader title="A che punto siamo" subtitle={[project.projectName, updated].filter(Boolean).join(' · ')} />

      <div className="grid-2">
        <section className="card" aria-labelledby="c-progress-h">
          <h2 id="c-progress-h" className="card-title">Avanzamento</h2>
          {epics.length ? (
            <div className="measure-body">
              {epics.slice(0, VISIBLE_EPICS).map((e) => <EpicRow key={e.epic.slug} e={e} />)}
              {epics.length > VISIBLE_EPICS && (
                <details className="more">
                  <summary>Altri {epics.length - VISIBLE_EPICS} epic</summary>
                  <div className="measure-body">{epics.slice(VISIBLE_EPICS).map((e) => <EpicRow key={e.epic.slug} e={e} />)}</div>
                </details>
              )}
            </div>
          ) : (
            <p className="muted small">Ancora nessun epic: non c'è niente da avanzare. Per capire cosa si costruisce, apri il <Link to={`${base}/reading`}>Percorso di lettura</Link>.</p>
          )}
        </section>

        <section className="card" aria-labelledby="c-milestone-h">
          <h2 id="c-milestone-h" className="card-title">Milestone e scadenze</h2>
          {issues.kind !== 'ready' ? (
            <>
              <p className="muted small" role="status">{whyNoMilestones(issues)}</p>
              {issues.kind === 'no-token' && <Link className="small" to="/">Collega un token GitHub →</Link>}
            </>
          ) : milestones.length ? (
            <div className="measure-body">
              {milestones.map((m) => {
                const due = dueInfo(m.dueOn, now)
                const parts = due && dueParts(due)
                return (
                  <div key={m.number} className="client-milestone">
                    <div className="row wrap"><strong>{m.title}</strong><span className="grow" /><span className="muted small">{parts ? `${parts.date} · ${parts.relative}` : 'senza scadenza'}</span></div>
                    <Progress value={m.closed} total={m.total} />
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="muted small">Nessuna milestone: non ci sono scadenze fissate.</p>
          )}
        </section>
      </div>

      <section className="card" aria-labelledby="c-news-h">
        <h2 id="c-news-h" className="card-title">Ultime novità</h2>
        {news.length ? (
          <ul className="plain-list changes">
            {news.map((c, i) => (
              <li key={i} className="change">
                <NewsLine c={c} />
                <span className="muted small num change-when">{relativeDay(c.at, now)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted small">Niente di nuovo nelle ultime due settimane.</p>
        )}
        {issues.kind !== 'ready' && <p className="muted small">Le story completate non compaiono: si datano solo con le issue GitHub.</p>}
      </section>

      <section className="card" aria-labelledby="c-req-h">
        <div className="measure-head">
          <h2 id="c-req-h" className="card-title">Le richieste</h2>
          {all.length > 0 && <span className="muted small" role="status">{done} di {all.length} completate</span>}
        </div>

        {all.length === 0 ? (
          <p className="muted small">Nessuna richiesta dichiarata per ora. Per capire cosa si costruisce, apri il <Link to={`${base}/reading`}>Percorso di lettura</Link>.</p>
        ) : (
          <>
            <label className="request-search">
              <span className="sr-only">Cerca la tua richiesta</span>
              <input type="search" value={q} placeholder="Cerca la tua richiesta…" onChange={(e) => search(e.target.value)} />
            </label>

            {shown.length > 0 ? (
              <ul className="plain-list requests">
                {shown.map((r) => <RequestRow key={`${r.id}-${r.title}`} r={r} />)}
              </ul>
            ) : (
              <div className="empty" role="status">
                <p><strong>Nessuna richiesta corrisponde</strong></p>
                <p className="muted">Tra le richieste non c'è nulla con «{q}». Leggi il percorso per vedere cosa si costruisce, oppure cerca con altre parole.</p>
                <div className="row wrap">
                  <Link className="button" to={`${base}/reading`}>Vai al Percorso di lettura</Link>
                  <button className="ghost" onClick={() => search('')}>Cancella ricerca</button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      <p className="small"><Link to={`${base}/reading`}>Per capire cosa si costruisce, apri il Percorso di lettura →</Link></p>
    </>
  )
}

function EpicRow({ e: { epic, done, total, pct } }: { e: ClientEpic }) {
  return (
    <div className="measure-row">
      <span className="ellipsis" title={epic.title}>{epic.title}</span>
      <span className="row nowrap" title={`${done} di ${total} story fatte`}><Progress value={done} total={total} label={false} /><span className="muted small num">{pct}%</span></span>
    </div>
  )
}

function NewsLine({ c }: { c: Change }) {
  if (c.kind === 'closed') return <span><span aria-hidden="true">● </span>Completata: {c.ticket.title}</span>
  if (c.kind === 'decision') return <span><span aria-hidden="true">◆ </span>Deciso: {c.text.length > 140 ? c.text.slice(0, 139).trimEnd() + '…' : c.text}</span>
  return null
}

/** Una richiesta: id, cosa chiede, chi la realizza e dove si trova, a parole e con un simbolo. */
function RequestRow({ r }: { r: Request }) {
  return (
    <li className="request">
      <span className="request-id">
        <strong>{r.refs[0] ?? r.id}</strong>
      </span>
      <span className="grow">
        {r.title}
        {r.epics.length > 0 && <span className="muted small"> · {r.epics.join(', ')}</span>}
      </span>
      <span className={`badge ${STATE_CLASS[r.state]}`}><span aria-hidden="true">{STATE_MARK[r.state]} </span>{REQUEST_LABEL[r.state]}</span>
    </li>
  )
}
