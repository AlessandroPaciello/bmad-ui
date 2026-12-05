import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useReady } from '../state'
import { epicProgress, type Dep, type Epic, type Ticket } from '../lib/model'
import { Empty, PageHeader, Progress, StatusBadge, TicketLine, ticketHref, useBase } from '../components/ui'

const W = 230
const H = 68
const GX = 70
const GY = 14

interface Layout {
  nodes: { t: Ticket; x: number; y: number }[]
  edges: { from: Ticket; to: Ticket; missing?: boolean }[]
  isolated: Ticket[]
  width: number
  height: number
  unresolved: { t: Ticket; ref: number | string }[]
  /** Dipendenze verso ticket o epic fuori da questo epic */
  external: { t: Ticket; dep: Dep }[]
}

/** Layout a livelli: colonna = cammino più lungo dalle radici (con guardia sui cicli). */
export function layoutEpic(epic: Epic): Layout {
  const edges: Layout['edges'] = []
  const unresolved: Layout['unresolved'] = []
  const external: Layout['external'] = []
  const byKey = new Map(epic.tickets.map((t) => [t.key, t]))
  for (const t of epic.tickets) {
    for (const dep of t.deps) {
      if (dep.kind === 'unresolved') unresolved.push({ t, ref: dep.ref })
      else if (dep.kind === 'ticket' && byKey.has(dep.key)) {
        const from = byKey.get(dep.key)!
        if (from !== t) edges.push({ from, to: t })
      } else external.push({ t, dep })
    }
  }
  const linked = new Set(edges.flatMap((e) => [e.from.key, e.to.key]))
  const depth = new Map<string, number>()
  const visiting = new Set<string>()
  const d = (t: Ticket): number => {
    if (depth.has(t.key)) return depth.get(t.key)!
    if (visiting.has(t.key)) return 0
    visiting.add(t.key)
    const parents = edges.filter((e) => e.to === t).map((e) => d(e.from) + 1)
    visiting.delete(t.key)
    const v = Math.max(0, ...parents)
    depth.set(t.key, v)
    return v
  }
  const inGraph = epic.tickets.filter((t) => linked.has(t.key))
  inGraph.forEach(d)
  const cols = new Map<number, Ticket[]>()
  for (const t of inGraph) {
    const c = depth.get(t.key) ?? 0
    cols.set(c, [...(cols.get(c) ?? []), t])
  }
  // Ordine nelle colonne: la prima per ordine di build, le altre per baricentro dei genitori (meno incroci).
  const row = new Map<string, number>()
  const nodes: Layout['nodes'] = []
  let maxRows = 0
  for (const c of [...cols.keys()].sort((a, b) => a - b)) {
    const ts = cols.get(c)!
    const bary = (t: Ticket) => {
      const ps = edges.filter((e) => e.to === t && row.has(e.from.key)).map((e) => row.get(e.from.key)!)
      return ps.length ? ps.reduce((a, b) => a + b, 0) / ps.length : t.order
    }
    ts.sort((a, b) => (c === 0 ? a.order - b.order : bary(a) - bary(b) || a.order - b.order))
    maxRows = Math.max(maxRows, ts.length)
    ts.forEach((t, r) => {
      row.set(t.key, r)
      nodes.push({ t, x: c * (W + GX), y: r * (H + GY) })
    })
  }
  return {
    nodes,
    edges,
    isolated: epic.tickets.filter((t) => !linked.has(t.key)),
    width: cols.size * (W + GX) - GX,
    height: maxRows * (H + GY) - GY,
    unresolved,
    external,
  }
}

export function Graph() {
  const { project } = useReady()
  const base = useBase()
  const epics = project.initiatives.flatMap((i) => i.epics)
  const firstWithEdges = epics.find((e) => e.tickets.some((t) => t.after.length)) ?? epics[0]
  const [slug, setSlug] = useState(firstWithEdges?.slug)
  const epic = epics.find((e) => e.slug === slug)
  const layout = useMemo(() => (epic ? layoutEpic(epic) : undefined), [epic])
  const [hover, setHover] = useState<string>()

  if (!epic || !layout) return <Empty>Nessun epic trovato.</Empty>
  const pos = new Map(layout.nodes.map((n) => [n.t.key, n]))
  const related = (k: string) => !hover || k === hover || layout.edges.some((e) => (e.from.key === hover && e.to.key === k) || (e.to.key === hover && e.from.key === k))

  return (
    <>
      <PageHeader title="Dipendenze" subtitle="Ordine di build degli epic e grafo `after` delle story">
        <select value={slug} onChange={(e) => setSlug(e.target.value)} aria-label="Epic">
          {epics.map((e) => (
            <option key={e.slug} value={e.slug}>
              {e.title} {e.tickets.some((t) => t.after.length) ? '' : '(senza dipendenze)'}
            </option>
          ))}
        </select>
      </PageHeader>

      <div className="epic-strip">
        {epics.map((e, i) => {
          const p = epicProgress(e)
          return (
            <div key={e.slug} className="row nowrap">
              {i > 0 && <span className="arrow">→</span>}
              <button className={`epic-chip st-border-${e.status} ${e.slug === slug ? 'sel' : ''}`} onClick={() => setSlug(e.slug)} title={e.title}>
                <span className="ellipsis">E{e.id ?? i + 1} · {e.title}</span>
                <Progress value={p.done} total={p.total} label={false} />
              </button>
            </div>
          )
        })}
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
                const x1 = a.x + W, y1 = a.y + H / 2, x2 = b.x, y2 = b.y + H / 2
                const on = !hover || e.from.key === hover || e.to.key === hover
                return (
                  <path key={i} d={`M${x1},${y1} C${x1 + GX / 2},${y1} ${x2 - GX / 2},${y2} ${x2 - 1},${y2}`} className={`edge ${on ? 'on' : 'off'}`} markerEnd="url(#arr)" />
                )
              })}
            </svg>
            {layout.nodes.map(({ t, x, y }) => (
              <Link
                key={t.key}
                to={ticketHref(base, t)}
                className={`gnode st-border-${t.status} ${related(t.key) ? '' : 'dim'}`}
                style={{ left: x, top: y, width: W, height: H }}
                onMouseEnter={() => setHover(t.key)}
                onMouseLeave={() => setHover(undefined)}
                onFocus={() => setHover(t.key)}
                onBlur={() => setHover(undefined)}
              >
                <div className="row small"><span className="muted">#{t.id}</span><span className="grow" /><StatusBadge status={t.status} raw={t.rawStatus} /></div>
                <div className="gnode-title">{t.title}</div>
              </Link>
            ))}
          </div>
        </section>
      ) : (
        <p className="muted">Nessuna dipendenza <code>after</code> dichiarata in questo epic.</p>
      )}

      {layout.unresolved.length > 0 && (
        <div className="callout warning small">
          Riferimenti <code>after</code> non risolti: {layout.unresolved.map((u) => `#${u.t.id} → ${u.ref}`).join(', ')}
        </div>
      )}

      {layout.external.length > 0 && (
        <div className="callout small">
          Dipendenze da altri epic:{' '}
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

      {layout.isolated.length > 0 && (
        <section className="card">
          <h3>Senza dipendenze ({layout.isolated.length})</h3>
          {layout.isolated.map((t) => <TicketLine key={t.key} t={t} base={base} />)}
        </section>
      )}
    </>
  )
}
