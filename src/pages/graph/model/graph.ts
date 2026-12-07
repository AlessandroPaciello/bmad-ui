import type { Dep, Project, Ticket } from '@/entities/project'

export const NODE_W = 230
export const NODE_H = 68
const GAP_X = 70
const GAP_Y = 14

export interface GraphLayout {
  nodes: { t: Ticket; x: number; y: number }[]
  edges: { from: Ticket; to: Ticket }[]
  isolated: Ticket[]
  width: number
  height: number
  unresolved: { t: Ticket; ref: number | string }[]
  /** Dipendenze verso ticket fuori dall'insieme o verso un epic */
  external: { t: Ticket; dep: Dep }[]
}

/**
 * Layout a livelli: colonna = cammino più lungo dalle radici (con guardia sui cicli).
 * Con tutti i ticket dell'initiative disegna anche le frecce tra epic; con un solo epic
 * le dipendenze esterne finiscono in `external`.
 */
export function layoutGraph(tickets: Ticket[]): GraphLayout {
  const edges: GraphLayout['edges'] = []
  const unresolved: GraphLayout['unresolved'] = []
  const external: GraphLayout['external'] = []
  const byKey = new Map(tickets.map((t) => [t.key, t]))
  const seen = new Set<string>()
  for (const t of tickets) {
    for (const dep of t.deps) {
      if (dep.kind === 'unresolved') unresolved.push({ t, ref: dep.ref })
      else if (dep.kind === 'ticket' && byKey.has(dep.key)) {
        const from = byKey.get(dep.key)!
        const id = `${from.key}>${t.key}`
        if (from !== t && !seen.has(id)) {
          seen.add(id)
          edges.push({ from, to: t })
        }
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
  const inGraph = tickets.filter((t) => linked.has(t.key))
  inGraph.forEach(d)
  const cols = new Map<number, Ticket[]>()
  for (const t of inGraph) {
    const c = depth.get(t.key) ?? 0
    cols.set(c, [...(cols.get(c) ?? []), t])
  }
  // Ordine nelle colonne: la prima per ordine di build, le altre per baricentro dei genitori (meno incroci).
  const row = new Map<string, number>()
  const nodes: GraphLayout['nodes'] = []
  let maxRows = 0
  for (const c of [...cols.keys()].sort((a, b) => a - b)) {
    const ts = cols.get(c)!
    const bary = (t: Ticket) => {
      const ps = edges.filter((e) => e.to === t && row.has(e.from.key)).map((e) => row.get(e.from.key)!)
      return ps.length ? ps.reduce((a, b) => a + b, 0) / ps.length : t.order
    }
    ts.sort((a, b) => {
      if (c !== 0) {
        const x = bary(a) - bary(b)
        if (x) return x
      }
      return a.order - b.order || a.epicSlug.localeCompare(b.epicSlug)
    })
    maxRows = Math.max(maxRows, ts.length)
    ts.forEach((t, r) => {
      row.set(t.key, r)
      nodes.push({ t, x: c * (NODE_W + GAP_X), y: r * (NODE_H + GAP_Y) })
    })
  }
  return {
    nodes,
    edges,
    isolated: tickets.filter((t) => !linked.has(t.key)),
    width: Math.max(0, cols.size * (NODE_W + GAP_X) - GAP_X),
    height: Math.max(0, maxRows * (NODE_H + GAP_Y) - GAP_Y),
    unresolved,
    external,
  }
}

/** Tutti i ticket dell'initiative, in ordine di epic e di build. */
export function allTickets(project: Project): Ticket[] {
  return project.initiatives.flatMap((i) => i.epics).flatMap((e) => e.tickets)
}
