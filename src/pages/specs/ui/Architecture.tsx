import { Link } from 'react-router-dom'
import type { ArchitectureEntry } from '@/entities/project'
import { Markdown } from '@/entities/project'
import { Badge } from '@/shared/ui'
import { fileHref } from '@/shared/lib/router'

/** Stato di una decisione: la prima parte (`ADOPTED`, `rivisto 2026-09-12`), il testo intero nel tooltip. */
function StatusTag({ status }: { status: string }) {
  const short = status.split(/[,;—–]/)[0].trim()
  return <Badge tone={/^adopted$/i.test(short) ? 'success' : undefined} title={status}>{short}</Badge>
}

/** Una card per spine: sintesi, stato di superamento, decisioni AD in un elenco chiuso. */
export function Architecture({ entries, base }: { entries: ArchitectureEntry[]; base: string }) {
  if (!entries.length) return <p className="muted small">Nessun documento di architettura sotto questa initiative.</p>
  return (
    <div className="specs-grid">
      {entries.map((a) => (
        <article key={a.doc.path} className={`card spine-card ${a.superseded ? 'is-superseded' : ''}`}>
          <div className="card-head">
            <h3 className="spine-title"><Link to={fileHref(base, a.doc.path)} title={a.doc.path}>{a.doc.title}</Link></h3>
            {a.superseded && <Badge tone="warning" title={a.superseded}>superata</Badge>}
            <span className="grow" />
            {a.doc.date && <span className="muted small num">{a.doc.date.slice(0, 10)}</span>}
          </div>
          {a.superseded && <p className="small muted spine-note">{a.superseded}</p>}
          {a.summary && <div className="small"><Markdown text={a.summary} path={a.doc.path} /></div>}
          {a.decisions.length ? (
            <details className="small">
              <summary>{a.decisions.length} decisioni AD</summary>
              <ul className="plain-list decision-list">
                {a.decisions.map((d) => (
                  <li key={d.id} className="row wrap">
                    <span className="chip">{d.id}</span>
                    <Link to={fileHref(base, a.doc.path)} className="grow">{d.title}</Link>
                    {d.status && <StatusTag status={d.status} />}
                  </li>
                ))}
              </ul>
            </details>
          ) : (
            <p className="muted small">Nessuna decisione AD.</p>
          )}
        </article>
      ))}
    </div>
  )
}
