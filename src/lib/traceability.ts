import { strList } from './frontmatter'
import { dirname } from './paths'
import type { Epic, Initiative, Project, Requirement } from './model'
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

function joinPath(dir: string, rel: string): string {
  const parts = `${dir}/${rel}`.split('/')
  const out: string[] = []
  for (const part of parts) {
    if (!part || part === '.') continue
    if (part === '..') out.pop()
    else out.push(part)
  }
  return out.join('/')
}

function resolveSource(init: Initiative, source: string, project: Project): string | undefined {
  const s = source.trim()
  if (!s) return undefined
  const candidates = [s, s.replace(/^\.\//, ''), joinPath(dirname(init.doc.path), s)]
  return candidates.find((p) => project.docs.has(p))
}

/** Solo le SPEC in `sources` dell'initiative: i companion non si leggono. */
export function initiativeCapabilities(init: Initiative, project: Project): CapabilitySet {
  const capabilities: Capability[] = []
  const sources: string[] = []
  const missing: string[] = []
  for (const source of strList(init.doc.frontmatter.sources)) {
    const path = resolveSource(init, source, project)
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
export function buildChain(init: Initiative, project: Project, capabilities: Capability[]): ChainRow[] {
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
    const tickets = [...project.tickets.values()].filter(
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

/** Capability senza un requisito corrispondente: scostamento SPEC ↔ requisiti. */
export function unmatchedCapabilities(rows: ChainRow[], capabilities: Capability[]): Capability[] {
  const used = new Set(rows.map((r) => r.capability?.id).filter(Boolean))
  return capabilities.filter((c) => !used.has(c.id))
}

/** Ordina gli id `R1`, `R2`, `R10` per numero. */
export function byRequirementNumber(a: string, b: string): number {
  return (Number(a.replace(/\D/g, '')) || 0) - (Number(b.replace(/\D/g, '')) || 0)
}
