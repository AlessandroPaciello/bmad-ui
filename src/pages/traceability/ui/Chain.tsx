import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Epic, Initiative, Ticket } from '@/entities/project'
import {
  ROW_FILTERS,
  chainCounts,
  filterRows,
  isCovered,
  requirementNumber,
  requirementTitle,
  unmatchedCapabilities,
  type CapabilitySet,
  type ChainProgress,
  type ChainRow,
  type RowFilter,
} from '@/entities/project'
import { Markdown } from '@/entities/project'
import { Badge, Progress } from '@/shared/ui'
import { StatusBadge, TicketLine } from '@/entities/project'
import { fileHref } from '@/shared/lib/router'

const PROGRESS_LABEL: Record<ChainProgress, string> = {
  none: 'non pianificato',
  planned: 'pianificato',
  active: 'in corso',
  done: 'fatto',
}

export const FILTER_LABEL: Record<RowFilter, string> = {
  all: 'Tutti',
  uncovered: 'Non coperti',
  notStarted: 'Non iniziati',
  active: 'In corso',
  done: 'Fatti',
}

/** Valore del filtro nell'indirizzo (`?filtro=`); "tutti" è l'assenza del parametro. */
export const FILTER_PARAM: Record<RowFilter, string | undefined> = {
  all: undefined,
  uncovered: 'non-coperti',
  notStarted: 'non-iniziati',
  active: 'in-corso',
  done: 'fatti',
}

const PROGRESS_TONE: Record<ChainProgress, string | undefined> = {
  none: 'warning',
  planned: undefined,
  active: 'info',
  done: 'success',
}

/** Catena requisito → capability della SPEC → requisiti degli epic → story. Ogni requisito parte chiuso. */
export function Chain({ init, base, set, rows, filter, onFilter }: {
  init: Initiative
  base: string
  set: CapabilitySet
  rows: ChainRow[]
  filter: RowFilter
  onFilter: (f: RowFilter) => void
}) {
  const [open, setOpen] = useState<Set<string>>(new Set())
  const unmatched = unmatchedCapabilities(rows, set.capabilities)
  const counts = chainCounts(rows)
  const shown = filterRows(rows, filter)
  const toggle = (id: string, isOpen: boolean) =>
    setOpen((o) => {
      const n = new Set(o)
      if (isOpen) n.add(id)
      else n.delete(id)
      return n
    })

  return (
    <>
      {set.sources.length === 0 && (
        <div className="callout warning small">
          Nessuna fonte SPEC leggibile in <code>sources</code> dell'initiative: la catena mostra i requisiti senza capability.
        </div>
      )}
      {set.sources.length > 0 && set.capabilities.length === 0 && (
        <div className="callout small">
          Le fonti dell'initiative non hanno capability <code>CAP-n</code> (sezione <code>## Capabilities</code>): la catena va dal requisito agli epic e alle story.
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

      {rows.length > 0 && (
        <div className="row wrap filters" role="group" aria-label="Filtro dei requisiti">
          {ROW_FILTERS.map((f) => (
            <button key={f} className="tag-filter" aria-pressed={filter === f} onClick={() => onFilter(f)}>
              {FILTER_LABEL[f]} <span className="muted num">{counts[f]}</span>
            </button>
          ))}
          <span className="grow" />
          <button className="ghost small" onClick={() => setOpen(new Set(shown.map((r) => r.req.id)))} disabled={!shown.length}>Apri tutti</button>
          <button className="ghost small" onClick={() => setOpen(new Set())} disabled={!open.size}>Chiudi tutti</button>
        </div>
      )}

      {rows.length > 0 && shown.length === 0 && (
        <div className="empty" role="status">
          <p>Nessun requisito in «{FILTER_LABEL[filter]}».</p>
          <button className="primary" onClick={() => onFilter('all')}>Mostra tutti i requisiti</button>
        </div>
      )}

      {shown.map((row) => (
        <ChainCard key={row.req.id} row={row} init={init} base={base} hasCaps={set.capabilities.length > 0} open={open.has(row.req.id)} onToggle={(o) => toggle(row.req.id, o)} />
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

/** `hasCaps` falso: le fonti non hanno capability, quindi nessuna riga le cerca né segnala che mancano. */
function ChainCard({ row, init, base, hasCaps, open, onToggle }: { row: ChainRow; init: Initiative; base: string; hasCaps: boolean; open: boolean; onToggle: (open: boolean) => void }) {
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
  const covered = isCovered(row)

  return (
    <details className="card chain-card" open={open} onToggle={(e) => onToggle(e.currentTarget.open)}>
      <summary className="card-head chain-head">
        <h2>
          {req.id}
          {refs.length > 0 && <span className="muted small"> ({refs.join(', ')})</span>}
        </h2>
        {capability ? (
          <Link className="chip chip-bmad" to={fileHref(base, capability.path)} title="Apri la SPEC">
            {capability.id}
          </Link>
        ) : hasCaps ? (
          <Badge tone="warning" title={`Nessuna ${missingCap} nella SPEC`}>capability non trovata</Badge>
        ) : null}
        <span className="chain-title muted small">{requirementTitle(req.text)}</span>
        <span className="grow" />
        {covered ? <Badge tone={PROGRESS_TONE[row.progress]}>{PROGRESS_LABEL[row.progress]}</Badge> : <Badge tone="warning"><span aria-hidden="true">! </span>non coperto</Badge>}
        <span className="muted small">{storyText}</span>
      </summary>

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
          ) : hasCaps ? (
            <p className="muted small">Nessuna {missingCap} nella SPEC dell'initiative: la corrispondenza è per numero.</p>
          ) : null}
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
    </details>
  )
}
