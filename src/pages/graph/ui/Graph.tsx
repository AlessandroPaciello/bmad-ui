import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useReady } from '@/entities/project'
import { epicProgress, type Dep, type Epic, type Ticket } from '@/entities/project'
import { allTickets, layoutGraph, NODE_H, NODE_W } from '../model/graph'
import { EmptyState, PageHeader, Progress } from '@/shared/ui'
import { StatusBadge, TicketLine, ticketHref } from '@/entities/project'
import { useBase } from '@/shared/lib/router'

const ALL = '__all'

/** Numero dell'epic dentro la sua initiative: l'id del toml, altrimenti la posizione. */
function numberOf(e: Epic, siblings: Epic[]): number {
  return e.id ?? siblings.indexOf(e) + 1
}

/** Come si chiama un gate dell'epic: `E1` per un epic, `E1.3` per un ticket, il riferimento grezzo se irrisolto. */
function gateLabel(d: Dep, siblings: Epic[]): string {
  if (d.kind === 'epic') {
    const e = siblings.find((x) => x.slug === d.slug)
    return e ? `E${numberOf(e, siblings)}` : d.slug
  }
  if (d.kind === 'ticket') {
    const e = siblings.find((x) => x.tickets.some((t) => t.key === d.key))
    const t = e?.tickets.find((x) => x.key === d.key)
    return e && t ? `E${numberOf(e, siblings)}.${t.id}` : d.key
  }
  return String(d.ref)
}

export function Graph() {
  const { project } = useReady()
  const base = useBase()
  const epics = project.initiatives.flatMap((i) => i.epics)
  const firstWithEdges = epics.find((e) => e.tickets.some((t) => t.after.length)) ?? epics[0]
  // `?epic=<slug>` apre il grafo di quell'epic; `?ticket=<chiave>` evidenzia la story da cui si arriva (link dalla scheda ticket)
  const [params] = useSearchParams()
  const current = project.tickets.get(params.get('ticket') ?? '')?.key
  const requested = epics.find((e) => e.slug === params.get('epic')) ?? epics.find((e) => e.slug === project.tickets.get(params.get('ticket') ?? '')?.epicSlug)
  const [slug, setSlug] = useState(requested?.slug ?? firstWithEdges?.slug ?? ALL)
  const allMode = slug === ALL
  const tickets = useMemo(() => (allMode ? allTickets(project) : epics.find((e) => e.slug === slug)?.tickets ?? []), [allMode, slug, project])
  const layout = useMemo(() => layoutGraph(tickets), [tickets])
  const [hover, setHover] = useState<string>()
  // Il grafo può essere più largo dello schermo: porta in vista la story da cui si arriva
  useEffect(() => {
    document.querySelector('.gnode-current')?.scrollIntoView({ block: 'center', inline: 'center' })
  }, [current, slug])
  const groups = project.initiatives.filter((i) => i.epics.length)
  const multi = groups.length > 1
  const epicNo = (t: Ticket) => {
    const g = groups.find((i) => i.epics.some((e) => e.slug === t.epicSlug))
    const e = g?.epics.find((x) => x.slug === t.epicSlug)
    return e && g ? numberOf(e, g.epics) : '?'
  }

  if (!epics.length) {
    return (
      <EmptyState title="Nessun epic trovato" exits={[{ label: 'Apri il percorso di lettura', to: `${base}/reading`, primary: true }, { label: 'Sfoglia i file', to: `${base}/files` }]}>
        Il grafo mostra le dipendenze tra le story di un epic: senza epic non c'è niente da disegnare.
      </EmptyState>
    )
  }
  const pos = new Map(layout.nodes.map((n) => [n.t.key, n]))
  // Senza mouse sopra, le dipendenze evidenziate sono quelle della story da cui si arriva
  const focus = hover ?? current
  const related = (k: string) => !focus || k === focus || layout.edges.some((e) => (e.from.key === focus && e.to.key === k) || (e.to.key === focus && e.from.key === k))
  const closed = layout.nodes.some((n) => n.t.status === 'done' || n.t.status === 'dropped')

  return (
    <>
      <PageHeader title="Dipendenze" subtitle={allMode ? `Grafo unico · ${tickets.length} ticket` : 'Ordine di build degli epic e grafo `after` delle story'}>
        <select value={slug} onChange={(e) => setSlug(e.target.value)} aria-label="Epic">
          <option value={ALL}>Tutti gli epic (grafo unico)</option>
          {groups.map((g) => {
            const options = g.epics.map((e) => (
              <option key={e.slug} value={e.slug}>
                {e.title} {e.tickets.some((t) => t.after.length) ? '' : '(senza dipendenze)'}
              </option>
            ))
            return multi ? <optgroup key={g.slug} label={g.title}>{options}</optgroup> : options
          })}
        </select>
      </PageHeader>

      {/* Una riga per initiative, nell'ordine di build; le dipendenze vere sono i gate `after` dell'epic, non l'ordine. */}
      <div className="epic-strip">
        {groups.map((g) => (
          <section key={g.slug} className="epic-group" aria-label={g.title}>
            {multi && <h2 className="epic-group-title">{g.title}</h2>}
            <div className="epic-row">
              {g.epics.map((e) => {
                const p = epicProgress(e)
                const gates = e.gatedBy.map((d) => gateLabel(d, g.epics))
                const tip = [e.title, ...e.gatedBy.map((d, i) => `aspetta ${gates[i]}${d.kind === 'epic' && d.needs ? `: ${d.needs}` : ''}`)].join('\n')
                return (
                  <button key={e.slug} className={`epic-chip st-border-${e.status} ${e.slug === slug ? 'sel' : ''}`} onClick={() => setSlug(e.slug)} title={tip}>
                    <span className="ellipsis">E{numberOf(e, g.epics)} · {e.title}</span>
                    <Progress value={p.done} total={p.total} label={false} />
                    {gates.length > 0
                      ? <span className="epic-gates">aspetta {gates.join(', ')}</span>
                      : <span className="sr-only">non aspetta altri epic</span>}
                  </button>
                )
              })}
            </div>
          </section>
        ))}
      </div>

      {layout.nodes.length > 0 ? (
        <section className="card graph-card">
          <div className="graph" style={{ width: layout.width + 2, height: layout.height + 2 }}>
            <svg width={layout.width + 2} height={layout.height + 2} className="edges">
              <defs>
                <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M0,0 L10,5 L0,10 z" className="arrowhead" />
                </marker>
              </defs>
              {layout.edges.map((e, i) => {
                const a = pos.get(e.from.key)!
                const b = pos.get(e.to.key)!
                const x1 = a.x + NODE_W, y1 = a.y + NODE_H / 2, x2 = b.x, y2 = b.y + NODE_H / 2
                const on = !focus || e.from.key === focus || e.to.key === focus
                return (
                  <path key={i} d={`M${x1},${y1} C${x1 + 35},${y1} ${x2 - 35},${y2} ${x2 - 1},${y2}`} className={`edge ${on ? 'on' : 'off'}`} markerEnd="url(#arr)" />
                )
              })}
            </svg>
            {layout.nodes.map(({ t, x, y }) => {
              const isClosed = t.status === 'done' || t.status === 'dropped'
              return (
                <Link
                  key={t.key}
                  to={ticketHref(base, t)}
                  className={`gnode st-border-${t.status} ${isClosed ? 'gnode-closed' : ''} ${related(t.key) ? '' : 'dim'} ${t.key === current ? 'gnode-current' : ''}`}
                  aria-current={t.key === current ? 'true' : undefined}
                  style={{ left: x, top: y, width: NODE_W, height: NODE_H }}
                  onMouseEnter={() => setHover(t.key)}
                  onMouseLeave={() => setHover(undefined)}
                  onFocus={() => setHover(t.key)}
                  onBlur={() => setHover(undefined)}
                >
                  <div className="row small">
                    <span className="muted">{allMode && `E${epicNo(t)} · `}#{t.id}{t.key === current && <><span aria-hidden="true"> ▣</span><span className="sr-only"> story corrente</span></>}</span>
                    <span className="grow" />
                    <StatusBadge status={t.status} raw={t.rawStatus} />
                  </div>
                  <div className="gnode-title">{t.title}</div>
                </Link>
              )
            })}
          </div>
          {closed && <p className="muted small legend">Attenuati: ticket chiusi (fatto o abbandonato); passaci sopra per leggerli.</p>}
          {current && <p className="muted small legend">▣ Bordo spesso: la story da cui sei arrivato; sono evidenziate le sue dipendenze. <Link to={`${base}/impact?ticket=${encodeURIComponent(current)}`}>Impatto a valle →</Link></p>}
        </section>
      ) : (
        <p className="muted">Nessuna dipendenza <code>after</code> dichiarata {allMode ? 'nell\'initiative' : 'in questo epic'}.</p>
      )}

      {layout.unresolved.length > 0 && (
        <div className="callout warning small">
          Riferimenti <code>after</code> non risolti: {layout.unresolved.map((u) => `#${u.t.id} → ${u.ref}`).join(', ')}
        </div>
      )}

      {layout.external.length > 0 && (
        <div className="callout small">
          Dipendenze fuori dal grafo:{' '}
          {layout.external.map(({ t, dep }, i) => {
            const target = dep.kind === 'ticket' ? project.tickets.get(dep.key) : undefined
            const label = dep.kind === 'epic' ? (epics.find((e) => e.slug === dep.slug)?.title ?? dep.slug) : target ? `${target.epicSlug} #${target.id}` : String(dep.ref)
            return (
              <span key={i}>
                {i > 0 && ', '}#{t.id} → {target ? <Link to={ticketHref(base, target)}>{label}</Link> : label}
              </span>
            )
          })}
        </div>
      )}

      {layout.isolated.length > 0 && (allMode ? (
        <details className="card small">
          <summary>Senza dipendenze ({layout.isolated.length})</summary>
          {layout.isolated.map((t) => <TicketLine key={t.key} t={t} base={base} />)}
        </details>
      ) : (
        <section className="card">
          <h3>Senza dipendenze ({layout.isolated.length})</h3>
          {layout.isolated.map((t) => <TicketLine key={t.key} t={t} base={base} />)}
        </section>
      ))}
    </>
  )
}
