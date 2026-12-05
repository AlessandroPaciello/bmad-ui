import { Link } from 'react-router-dom'
import { useReady, type IssuesState } from '../state'
import { epicProgress } from '../lib/model'
import { DocLink, Empty, PageHeader, Progress, StatusBadge, TicketLine, useBase } from '../components/ui'

export function Overview() {
  const { project, issues } = useReady()
  const base = useBase()
  const epics = project.initiatives.flatMap((i) => i.epics)
  const tickets = epics.flatMap((e) => e.tickets)
  const done = tickets.filter((t) => t.status === 'done').length
  const active = tickets.filter((t) => t.status === 'in-progress' || t.status === 'review')
  // prossimi nell'ordine di build: epic in ordine, ticket non chiusi
  const next = tickets.filter((t) => t.status === 'ready' || t.status === 'backlog').slice(0, 6)
  const decisions = project.memlog.filter((m) => m.tag === 'decision').length
  const recent = [...project.docs.values()]
    .filter((d) => d.date && d.kind !== 'plan' && d.kind !== 'ticket')
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
    .slice(0, 8)

  return (
    <>
      <PageHeader title={project.projectName ?? 'Progetto'} subtitle={`Cartella di output: ${project.outputFolder}`} />
      <IssuesLine issues={issues} />

      {project.warnings.length > 0 && (
        <details className="callout warning">
          <summary>{project.warnings.length} avvisi durante la lettura</summary>
          <ul>{project.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
        </details>
      )}

      <div className="stats">
        <Stat label="Initiative" value={project.initiatives.length} />
        <Stat label="Epic" value={epics.length} sub={`${epics.filter((e) => e.status === 'done').length} chiusi`} />
        <Stat label="Ticket completati" value={`${done}/${tickets.length}`} sub={tickets.length ? `${Math.round((done / tickets.length) * 100)}%` : undefined} />
        <Stat label="Decisioni registrate" value={decisions} sub={`${project.memlog.length} voci memlog`} />
        <Stat label="Documenti" value={project.docs.size} />
      </div>

      {project.initiatives.length === 0 && (
        <Empty>
          Nessuna initiative trovata in <code>{project.outputFolder}</code>. Il viewer cerca file markdown con <code>type: initiative</code> nel frontmatter;
          intanto puoi navigare i <Link to={`${base}/files`}>documenti</Link>.
        </Empty>
      )}

      {project.initiatives.map((i) => (
        <section key={i.slug} className="card">
          <div className="card-head">
            <h2><Link to={`${base}/tree`}>{i.title}</Link></h2>
            <StatusBadge status={i.status} raw={i.rawStatus} />
            {i.remote && <a className="muted small" href={i.remote} target="_blank" rel="noreferrer">tracker ↗</a>}
          </div>
          <div className="epic-progress-list">
            {i.epics.map((e) => {
              const p = epicProgress(e)
              return (
                <div key={e.slug} className="epic-progress">
                  <span className="muted num">{e.id ?? e.order + 1}</span>
                  <span className="grow ellipsis">{e.title}</span>
                  <StatusBadge status={e.status} raw={e.rawStatus} />
                  <Progress value={p.done} total={p.total} />
                </div>
              )
            })}
          </div>
        </section>
      ))}

      <div className="grid-2">
        <section className="card">
          <h3>In lavorazione</h3>
          {active.length ? active.map((t) => <TicketLine key={t.key} t={t} base={base} showEpic epics={epics} />) : <p className="muted small">Nessun ticket in corso.</p>}
          <h3>Prossimi nell'ordine di build</h3>
          {next.length ? next.map((t) => <TicketLine key={t.key} t={t} base={base} showEpic epics={epics} />) : <p className="muted small">Niente in coda.</p>}
        </section>
        <section className="card">
          <h3>Documenti recenti</h3>
          {recent.map((d) => (
            <div key={d.path} className="recent-row">
              <DocLink doc={d} base={base} />
              <span className="muted small num">{d.date?.slice(0, 10)}</span>
            </div>
          ))}
        </section>
      </div>
    </>
  )
}

function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="stat">
      <div className="muted small">{label}</div>
      <div className="stat-value">{value}</div>
      {sub && <div className="muted small">{sub}</div>}
    </div>
  )
}

/** Riga di stato delle issue GitHub: conteggi, oppure perché non sono state lette. */
function IssuesLine({ issues }: { issues: IssuesState }) {
  switch (issues.kind) {
    case 'idle':
      return null
    case 'off':
      return <p className="muted small issues-line">Issue GitHub non lette: lo store dei ticket è «{issues.store}».</p>
    case 'no-token':
      return (
        <p className="muted small issues-line">
          Lo store dei ticket è GitHub: per confrontare le issue con i file serve un <Link to="/">token</Link> con permesso Issues: read-only.
        </p>
      )
    case 'loading':
      return <p className="muted small issues-line">Lettura delle issue GitHub…</p>
    case 'error':
      return <div className="callout warning small issues-line">{issues.message}</div>
    case 'ready': {
      const r = issues.report
      return (
        <p className="small issues-line">
          <a href={`https://github.com/${issues.repo}/issues`} target="_blank" rel="noreferrer">{r.issues.length} issue</a>
          {' · '}<span className={r.driftCount ? 'tone-warning' : 'muted'}>{r.driftCount} differenze con i file</span>
          {r.unadopted.length > 0 && <> · <span className="tone-warning">{r.unadopted.length} non adottate</span></>}
          {r.missing.length > 0 && <> · <span className="tone-error">{r.missing.length} tracker_id senza issue</span></>}
          {' · '}<span className="muted">{r.unpublished} ticket non pubblicati · letto alle {issues.fetchedAt.toLocaleTimeString()}</span>
          {issues.truncated && <> · <span className="tone-warning">elenco troncato</span></>}
        </p>
      )
    }
  }
}
