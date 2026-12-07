import { strList } from '@/shared/lib/frontmatter'
import { resolveDocRef } from '@/shared/lib/refs'
import type { Epic, Initiative, Project, Requirement } from './project'
import type { Ticket } from './tickets'

/** Capability `CAP-n` della SPEC-kernel: `## Capabilities`, poi bullet con intent e success. */
export interface Capability {
  id: string
  title: string
  intent: string
  success: string
  path: string
  order: number
}

export interface CapabilitySet {
  capabilities: Capability[]
  /** Percorsi risolti delle fonti lette */
  sources: string[]
  /** Fonti dichiarate ma non presenti tra i documenti indicizzati */
  missing: string[]
}

export interface ChainEpicReq {
  epic: Epic
  req: Requirement
}

export type ChainProgress = 'none' | 'planned' | 'active' | 'done'

export interface ChainRow {
  req: Requirement
  capability?: Capability
  epicReqs: ChainEpicReq[]
  /** Epic il cui `covers` elenca il requisito, anche senza un requisito dell'epic che lo cita. */
  coveringEpics: Epic[]
  tickets: Ticket[]
  done: number
  total: number
  progress: ChainProgress
}

const CAP_RE = /^\s*[-*]\s+\*\*(CAP-\d+)\s*(?:—|–|-|:)\s*(.+?)\*\*\s*$/
const FIELD_RE = /^\s*[-*]\s+\*\*(intent|success):\*\*\s*(.*)$/i

function capNumber(id: string): number {
  return Number(/(\d+)/.exec(id)?.[1] ?? 0)
}

function baseId(ref: string): string {
  return ref.trim().split('.')[0]
}

/**
 * Legge le capability dalla sezione `## Capabilities`. Le righe successivamente
 * indentate sotto `**intent:**` / `**success:**` sono continuazioni; un CAP nuovo,
 * un titolo o una riga vuota chiudono il campo. Non lancia mai.
 */
export function parseCapabilities(md: string, path: string): Capability[] {
  const out: Capability[] = []
  let inside = false
  let cur: Capability | undefined
  let field: 'intent' | 'success' | undefined

  const push = () => {
    if (!cur) return
    cur.title = cur.title.trim()
    cur.intent = cur.intent.trim()
    cur.success = cur.success.trim()
    out.push(cur)
    cur = undefined
  }

  for (const line of md.split(/\r?\n/)) {
    const heading = /^(#{1,6})\s+/.exec(line)
    if (heading && heading[1].length === 2) {
      if (inside) break
      inside = /^##\s+Capabilities\s*$/i.test(line)
      field = undefined
      continue
    }
    if (!inside) continue
    const cap = CAP_RE.exec(line)
    if (cap) {
      push()
      cur = { id: cap[1], title: cap[2], intent: '', success: '', path, order: out.length }
      field = undefined
      continue
    }
    if (!cur) continue
    if (!line.trim() || heading) {
      field = undefined
      continue
    }
    const f = FIELD_RE.exec(line)
    if (f) {
      field = f[1].toLowerCase() as 'intent' | 'success'
      cur[field] = f[2]
      continue
    }
    if (field && /^\s+/.test(line)) {
      cur[field] = `${cur[field]} ${line.trim()}`.trim()
    }
  }
  push()
  return out.sort((a, b) => capNumber(a.id) - capNumber(b.id) || a.order - b.order)
}

/** Solo le SPEC in `sources` dell'initiative: i companion non si leggono. */
export function initiativeCapabilities(init: Initiative, project: Project): CapabilitySet {
  const capabilities: Capability[] = []
  const sources: string[] = []
  const missing: string[] = []
  for (const source of strList(init.doc.frontmatter.sources)) {
    const path = resolveDocRef(init.doc.path, source, project.docs)
    if (!path) {
      missing.push(source)
      continue
    }
    sources.push(path)
    capabilities.push(...parseCapabilities(project.docs.get(path)!.body, path))
  }
  const seen = new Set<string>()
  const unique: Capability[] = []
  for (const c of capabilities.sort((a, b) => capNumber(a.id) - capNumber(b.id) || a.order - b.order)) {
    if (seen.has(c.id)) continue
    seen.add(c.id)
    unique.push(c)
  }
  return { capabilities: unique, sources, missing }
}

/** Il numero del requisito: `FRn` nei refs, altrimenti `Rn`. */
export function requirementNumber(req: Requirement): number | undefined {
  for (const ref of req.refs) {
    const m = /^FR(\d+)$/i.exec(ref.trim())
    if (m) return Number(m[1])
  }
  const m = /(\d+)/.exec(req.id)
  return m ? Number(m[1]) : undefined
}

/** Corrispondenza per numero: `FR1` / `R1` → `CAP-1`. */
export function capabilityFor(req: Requirement, capabilities: Capability[]): Capability | undefined {
  const n = requirementNumber(req)
  return n === undefined ? undefined : capabilities.find((c) => capNumber(c.id) === n)
}

function references(refs: string[], parent: Requirement): boolean {
  return refs.some((ref) => {
    const id = baseId(ref)
    return id === parent.id || parent.refs.includes(id)
  })
}

function coversRequirement(t: Ticket, req: Requirement): boolean {
  return t.coversParent.some((c) => {
    const id = baseId(c)
    return id === req.id || req.refs.includes(id)
  })
}

function progressOf(done: number, total: number): ChainProgress {
  if (!total) return 'none'
  if (done === total) return 'done'
  return done > 0 ? 'active' : 'planned'
}

/**
 * Catena per ogni requisito dell'initiative: capability corrispondente, requisiti
 * degli epic che lo ereditano, story che lo coprono (anche via l'epic) e avanzamento.
 */
export function buildChain(init: Initiative, capabilities: Capability[]): ChainRow[] {
  const epicIndex = new Map(init.epics.map((e, i) => [e.slug, i]))
  return init.requirements.map((req) => {
    const epicReqs: ChainEpicReq[] = init.epics.flatMap((epic) =>
      epic.requirements.filter((r) => references(r.refs, req)).map((r) => ({ epic, req: r })),
    )
    const coveringEpics = init.epics.filter((e) =>
      e.covers.some((c) => {
        const id = baseId(c)
        return id === req.id || req.refs.includes(id)
      }),
    )
    const linked = new Set(epicReqs.map((x) => `${x.epic.slug}\u0000${baseId(x.req.id)}`))
    // Solo le story dell'initiative: un'altra initiative può usare gli stessi id (R1, R2…).
    const tickets = init.epics.flatMap((e) => e.tickets).filter(
      (t) => coversRequirement(t, req) || t.covers.some((c) => linked.has(`${t.epicSlug}\u0000${baseId(c)}`)),
    )
    tickets.sort(
      (a, b) =>
        (epicIndex.get(a.epicSlug) ?? 0) - (epicIndex.get(b.epicSlug) ?? 0) ||
        a.order - b.order ||
        a.id - b.id,
    )
    const total = tickets.length
    const done = tickets.filter((t) => t.status === 'done').length
    return {
      req,
      capability: capabilityFor(req, capabilities),
      epicReqs,
      coveringEpics,
      tickets,
      done,
      total,
      progress: progressOf(done, total),
    }
  })
}

/** Prima riga del requisito, senza markdown e accorciata: un titolo per le righe chiuse e gli elenchi. */
export function requirementTitle(text: string, max = 90): string {
  const line = (text.split(/\r?\n/).find((l) => l.trim()) ?? '').replace(/[*_`#>]/g, '').trim()
  return line.length > max ? line.slice(0, max - 1).trimEnd() + '…' : line
}

/** Un requisito è coperto se almeno un epic lo elenca in `covers` o ha un requisito che lo eredita. */
export function isCovered(row: ChainRow): boolean {
  return row.coveringEpics.length > 0 || row.epicReqs.length > 0
}

/** Filtri della catena: dove si trova ogni requisito. */
export type RowFilter = 'all' | 'uncovered' | 'notStarted' | 'active' | 'done'

export const ROW_FILTERS: RowFilter[] = ['all', 'uncovered', 'notStarted', 'active', 'done']

/** Il lavoro è partito: almeno una story fatta, oppure una in lavorazione o in review. */
export function isStarted(row: ChainRow): boolean {
  return row.done > 0 || row.tickets.some((t) => t.status === 'in-progress' || t.status === 'review')
}

/** In quale gruppo cade il requisito: non coperto; coperto ma non partito; in corso; fatto. */
export function rowGroup(row: ChainRow): Exclude<RowFilter, 'all'> {
  if (!isCovered(row)) return 'uncovered'
  if (row.progress === 'done') return 'done'
  return isStarted(row) ? 'active' : 'notStarted'
}

export function filterRows(rows: ChainRow[], f: RowFilter): ChainRow[] {
  return f === 'all' ? rows : rows.filter((r) => rowGroup(r) === f)
}

export function chainCounts(rows: ChainRow[]): Record<RowFilter, number> {
  const counts: Record<RowFilter, number> = { all: rows.length, uncovered: 0, notStarted: 0, active: 0, done: 0 }
  for (const r of rows) counts[rowGroup(r)]++
  return counts
}

/** Capability senza un requisito corrispondente: scostamento SPEC ↔ requisiti. */
export function unmatchedCapabilities(rows: ChainRow[], capabilities: Capability[]): Capability[] {
  const used = new Set(rows.map((r) => r.capability?.id).filter(Boolean))
  return capabilities.filter((c) => !used.has(c.id))
}

/** Ordina gli id `R1`, `R2`, `R10` per numero. */
export function byRequirementNumber(a: string, b: string): number {
  return (Number(a.replace(/\D/g, '')) || 0) - (Number(b.replace(/\D/g, '')) || 0)
}
