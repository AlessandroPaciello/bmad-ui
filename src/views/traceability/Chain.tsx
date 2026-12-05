import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import type { Epic, Initiative, Project, Ticket } from '../../lib/model'
import {
  buildChain,
  initiativeCapabilities,
  requirementNumber,
  unmatchedCapabilities,
  type ChainProgress,
  type ChainRow,
} from '../../lib/traceability'
import { Markdown } from '../../components/Markdown'
import { Badge, Progress, StatusBadge, TicketLine, fileHref } from '../../components/ui'

const PROGRESS_LABEL: Record<ChainProgress, string> = {
  none: 'non pianificato',
  planned: 'pianificato',
  active: 'in corso',
  done: 'fatto',
}

const PROGRESS_TONE: Record<ChainProgress, string | undefined> = {
  none: 'warning',
  planned: undefined,
  active: 'info',
  done: 'success',
}

/** Catena requisito → capability della SPEC → requisiti degli epic → story. */
export function Chain({ init, project, base }: { init: Initiative; project: Project; base: string }) {
  const set = useMemo(() => initiativeCapabilities(init, project), [init, project])
  const rows = useMemo(() => buildChain(init, project, set.capabilities), [init, project, set.capabilities])
  const unmatched = unmatchedCapabilities(rows, set.capabilities)

  return (
    <>
      {set.sources.length === 0 && (
        <div className="callout warning small">
          Nessuna fonte SPEC leggibile in <code>sources</code> dell'initiative: la catena mostra i requisiti senza capability.
        </div>
      )}
      {set.missing.length > 0 && (
        <div className="callout warning small">
          Fonti dichiarate ma non trovate: <code>{set.missing.join(', ')}</code>
        </div>
      )}

      {!init.requirements.length && (
        <div className="callout small">
          L'initiative non ha requisiti numerati: la catena si popola dalla sezione <code>## Requirements</code> dell'initiative. Le matrici restano disponibili nell'altra scheda.
        </div>
      )}

      {rows.map((row) => (
        <ChainCard key={row.req.id} row={row} init={init} base={base} />
      ))}

      {unmatched.length > 0 && (
        <div className="callout small">
          <strong>Capability senza requisito:</strong>{' '}
          {unmatched.map((c, i) => (
            <span key={c.id}>
              {i > 0 && ', '}
              <Link to={fileHref(base, c.path)}>{c.id} · {c.title}</Link>
            </span>
          ))}
        </div>
      )}
    </>
  )
}

function ChainCard({ row, init, base }: { row: ChainRow; init: Initiative; base: string }) {
  const { req, capability } = row
  const refs = req.refs.filter((r) => r !== req.id)
  const storyText = row.total
    ? `${row.total} ${row.total === 1 ? 'storia' : 'storie'} · ${row.done} ${row.done === 1 ? 'fatta' : 'fatte'}`
    : 'nessuna storia'
  const extraEpics = row.coveringEpics.filter((e) => !row.epicReqs.some((x) => x.epic.slug === e.slug))
  const showEpic = new Set(row.tickets.map((t) => t.epicSlug)).size > 1
  const groups: { epic?: Epic; tickets: Ticket[] }[] = []
  if (showEpic) {
    for (const t of row.tickets) {
      const g = groups.find((x) => x.epic?.slug === t.epicSlug)
      if (g) g.tickets.push(t)
      else groups.push({ epic: init.epics.find((e) => e.slug === t.epicSlug), tickets: [t] })
    }
  } else if (row.tickets.length) {
    groups.push({ tickets: row.tickets })
  }
  const missingCap = `CAP-${requirementNumber(req) ?? '?'}`

  return (
    <section className="card chain-card">
      <div className="card-head chain-head">
        <h2>
          {req.id}
          {refs.length > 0 && <span className="muted small"> ({refs.join(', ')})</span>}
        </h2>
        {capability ? (
          <Link className="chip chip-bmad" to={fileHref(base, capability.path)} title="Apri la SPEC">
            {capability.id}
          </Link>
        ) : (
          <Badge tone="warning" title={`Nessuna ${missingCap} nella SPEC`}>capability non trovata</Badge>
        )}
        <span className="grow" />
        <Badge tone={PROGRESS_TONE[row.progress]}>{PROGRESS_LABEL[row.progress]}</Badge>
        <span className="muted small">{storyText}</span>
      </div>

      <div className="chain-progress" role="img" aria-label={`${row.done} di ${row.total} storie fatte`}>
        <Progress value={row.done} total={row.total} />
      </div>

      <div className="chain-grid">
        <div className="chain-main">
          <Markdown text={req.text} path={init.doc.path} />
          {capability ? (
            <div className="chain-cap">
              <h3>{capability.title}</h3>
              <Markdown text={capability.intent} path={capability.path} />
              <details className="small">
                <summary>success — come si verifica</summary>
                <Markdown text={capability.success} path={capability.path} />
              </details>
            </div>
          ) : (
            <p className="muted small">Nessuna {missingCap} nella SPEC dell'initiative: la corrispondenza è per numero.</p>
          )}
        </div>

        <div className="chain-side">
          <h3>Requisiti degli epic</h3>
          {row.epicReqs.length > 0 && (
            <ul className="plain-list chain-epic-reqs">
              {row.epicReqs.map((x) => (
                <li key={`${x.epic.slug}-${x.req.id}`}>
                  <div className="row wrap">
                    <span className="chip">{x.req.id}</span>
                    {x.epic.doc ? <Link to={fileHref(base, x.epic.doc.path)}>{x.epic.title}</Link> : <span>{x.epic.title}</span>}
                    <StatusBadge status={x.epic.status} raw={x.epic.rawStatus} />
                  </div>
                  <details className="small">
                    <summary>testo del requisito</summary>
                    <Markdown text={x.req.text} path={x.epic.doc?.path ?? init.doc.path} />
                  </details>
                </li>
              ))}
            </ul>
          )}
          {extraEpics.length > 0 && (
            <p className="small chain-covers">
              <span className="muted">Coperto dagli epic: </span>
              {extraEpics.map((e, i) => (
                <span key={e.slug}>
                  {i > 0 && ', '}
                  {e.doc ? <Link to={fileHref(base, e.doc.path)}>{e.title}</Link> : e.title}{' '}
                  <StatusBadge status={e.status} raw={e.rawStatus} />
                </span>
              ))}
            </p>
          )}
          {row.epicReqs.length === 0 && extraEpics.length === 0 && (
            <p className="muted small">Nessun epic copre questo requisito.</p>
          )}

          <h3>Story</h3>
          {row.tickets.length > 0 ? (
            <div className="chain-stories">
              {groups.map((g, i) => (
                <div key={g.epic?.slug ?? i} className="chain-story-group">
                  {g.epic && (
                    g.epic.doc
                      ? <Link className="muted small chain-story-epic" to={fileHref(base, g.epic.doc.path)}>{g.epic.title}</Link>
                      : <span className="muted small chain-story-epic">{g.epic.title}</span>
                  )}
                  {g.tickets.map((t) => <TicketLine key={t.key} t={t} base={base} />)}
                </div>
              ))}
            </div>
          ) : (
            <p className="muted small">Non pianificato: nessuna story copre il requisito.</p>
          )}
        </div>
      </div>
    </section>
  )
}
