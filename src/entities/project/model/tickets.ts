// Ticket di un epic: costruzione da tickets.toml + story + plan, contenuto, conflitti e dipendenze (BMAD 7).
import { num, section, str, strList } from '@/shared/lib/frontmatter'
import { normalizeStatus, type StatusGroup } from './status'
import { dirname } from '@/shared/lib/paths'
import { asTables, readToml } from '@/shared/lib/toml'
import type { Doc, Epic, Requirement } from './project'

/** Dipendenza risolta da un riferimento `after`. */
export type Dep =
  | { ref: number | string; kind: 'ticket'; key: string }
  | { ref: number | string; kind: 'epic'; slug: string; needs?: string }
  | { ref: number | string; kind: 'unresolved' }

/** Riferimento `after` grezzo: numero, stringa, o tabella `{ epic = N, needs = "…" }` (BMAD 7, gate tra epic). */
export type AfterRef = number | string | { epic: number | string; needs?: string }

export interface Ticket {
  key: string
  id: number
  epicSlug: string
  type: string
  title: string
  description?: string
  verify?: string
  covers: string[]
  /** `covers` risolti sul requisito dell'epic e poi sui suoi riferimenti padre (es. R1 dell'epic → R12 dell'initiative) */
  coversParent: string[]
  /** Riferimenti grezzi: numero = id locale, stringa = id, nome file, `epic.entry`, `epic-<slug>` o tracker id */
  after: AfterRef[]
  /** `after` risolti a livello di initiative */
  deps: Dep[]
  hitl: boolean
  risk?: string
  rawStatus?: string
  status: StatusGroup
  /** `status` del plan (stato di build) */
  planStatus?: string
  /** `status` della story */
  fileStatus?: string
  /** `tracker_status` scritto da `tickets.py mirror` */
  trackerStatus?: string
  order: number
  doc?: Doc
  plan?: Doc
  trackerId?: string
  remote?: string
  assignee?: string
  /** Criteri di accettazione: `**Acceptance Criteria:**` del plan, altrimenti `## Acceptance Criteria` della story */
  acceptance: string[]
  /** Documento da cui vengono i criteri */
  acceptanceFrom?: 'plan' | 'story'
  /** Checkbox di `## Tasks & Acceptance` del plan */
  tasks: { done: number; total: number }
  /** I passi del plan (primo livello), nell'ordine del file: sono le attività da svolgere */
  steps: PlanStep[]
  /** Sezione `## Verification` del plan */
  verification?: string
  /** Campi in cui l'entry di tickets.toml e il frontmatter della story dicono cose diverse (vale il toml) */
  conflicts: Conflict[]
}

export interface PlanStep {
  text: string
  done: boolean
}

export interface Conflict {
  field: 'title' | 'risk' | 'hitl' | 'covers' | 'after'
  toml: string
  file: string
}

/** `after` grezzi di toml e story, quando ci sono entrambi: si confrontano dopo la risoluzione. */
const afterPairs = new WeakMap<Ticket, { toml: AfterRef[]; file: AfterRef[] }>()

/** Voci di una lista markdown (`- ` o `1. `), con le righe di continuazione indentate unite alla voce. */
export function listItems(text: string): string[] {
  const out: string[] = []
  for (const line of text.split(/\r?\n/)) {
    const m = /^(?:[-*]|\d+\.)\s+(.*)$/.exec(line)
    if (m) out.push(m[1].trim())
    else if (out.length && /^\s{2,}\S/.test(line)) out[out.length - 1] += ' ' + line.trim()
    else if (out.length && line.trim()) break
  }
  return out
}

/** Testo che segue un'etichetta in grassetto (`**Acceptance Criteria:**`) fino alla prossima etichetta. */
function afterLabel(text: string, label: string): string | undefined {
  const lines = text.split(/\r?\n/)
  const i = lines.findIndex((l) => l.trim().toLowerCase() === `**${label.toLowerCase()}:**`)
  if (i < 0) return undefined
  const out: string[] = []
  for (const l of lines.slice(i + 1)) {
    if (/^\*\*[^*]+:\*\*\s*$/.test(l.trim())) break
    out.push(l)
  }
  return out.join('\n').trim()
}

/** Passi di primo livello (`- [ ] testo`); le righe di continuazione indentate si uniscono al passo, i sotto-passi si ignorano. */
export function planSteps(text: string | undefined): PlanStep[] {
  const out: PlanStep[] = []
  let open = false
  for (const line of (text ?? '').split(/\r?\n/)) {
    const m = /^[-*]\s+\[([ xX])\]\s*(.*)$/.exec(line)
    if (m) {
      out.push({ done: m[1] !== ' ', text: m[2].trim() })
      open = true
    } else if (open && /^\s{2,}[-*]\s/.test(line)) {
      continue // sotto-passo
    } else if (open && /^\s{2,}\S/.test(line)) {
      out[out.length - 1].text += ' ' + line.trim()
    } else if (line.trim()) {
      open = false
    }
  }
  return out
}

/**
 * Criteri, task e verification. Plan v7: `## Tasks & Acceptance` con `**Acceptance Criteria:**`;
 * plan migrati da v6: `## Acceptance Criteria` e `## Tasks / Subtasks`. Si contano solo i task di primo livello.
 */
function ticketContent(doc: Doc | undefined, plan: Doc | undefined) {
  const ta = plan ? section(plan.body, 'Tasks & Acceptance') : undefined
  const fromPlan = (ta ? afterLabel(ta, 'Acceptance Criteria') : undefined) ?? (plan ? section(plan.body, 'Acceptance Criteria') : undefined)
  const fromStory = doc ? section(doc.body, 'Acceptance Criteria') : undefined
  const tasksText = ta ?? (plan ? (section(plan.body, 'Tasks / Subtasks') ?? section(plan.body, 'Tasks')) : undefined)
  const steps = planSteps(tasksText)
  return {
    acceptance: listItems(fromPlan ?? fromStory ?? ''),
    acceptanceFrom: fromPlan !== undefined ? ('plan' as const) : fromStory !== undefined ? ('story' as const) : undefined,
    tasks: { done: steps.filter((s) => s.done).length, total: steps.length },
    steps,
    verification: (plan && section(plan.body, 'Verification')) || undefined,
  }
}

const SUB_ID_RE = /^(.+)\.[0-9]+$/

/** Requisito dell'epic per id, anche con sotto-id (`R1.2` → `R1`). */
export function requirementFor(requirements: Requirement[], id: string): Requirement | undefined {
  return requirements.find((r) => r.id === id) ?? requirements.find((r) => r.id === SUB_ID_RE.exec(id)?.[1])
}

/** Risolve i `covers` di una story sui requisiti del suo epic (anche `R1.2` → `R1`) e poi sui loro padri. */
export function parentCovers(covers: string[], requirements: Requirement[]): string[] {
  const out: string[] = []
  for (const c of covers) {
    const req = requirementFor(requirements, c)
    for (const x of req?.refs.length ? req.refs : [req ? req.id : c]) if (!out.includes(x)) out.push(x)
  }
  return out
}

export function buildTickets(epicSlug: string, epicFolder: string, docs: Map<string, Doc>, texts: Map<string, string>, warn: (s: string) => void): Ticket[] {
  const ticketsDir = `${epicFolder}/tickets`
  const tomlPath = `${ticketsDir}/tickets.toml`
  const toml = readToml(texts.get(tomlPath), warn, tomlPath)
  const entries = asTables(toml.entry)

  const inDir = [...docs.values()].filter((d) => dirname(d.path) === ticketsDir && d.name.endsWith('.md'))
  const ticketDocs = new Map<number, Doc>()
  const planDocs = new Map<number, Doc>()
  for (const d of inDir) {
    if (d.kind === 'plan') {
      const id = num(d.frontmatter.ticket)
      if (id !== undefined) planDocs.set(id, d)
    } else {
      const id = num(d.frontmatter.id)
      if (id !== undefined) ticketDocs.set(id, d)
    }
  }

  const tickets: Ticket[] = []
  const seen = new Set<number>()
  const add = (id: number, e: Record<string, unknown> | undefined, order: number) => {
    seen.add(id)
    const doc = ticketDocs.get(id)
    const plan = planDocs.get(id)
    const fm = doc?.frontmatter ?? {}
    const planStatus = str(plan?.frontmatter.status)
    const fileStatus = str(fm.status)
    const trackerStatus = str(fm.tracker_status)
    const rawStatus = planStatus ?? fileStatus ?? trackerStatus ?? str(e?.status)
    const planTitle = str(plan?.frontmatter.title)?.replace(/^[\d.]+\s+/, '')
    const conflicts: Conflict[] = []
    if (e && doc) {
      const scalar = (field: 'title' | 'risk', a: unknown, b: unknown) => {
        const x = str(a)?.trim(), y = str(b)?.trim()
        if (x !== undefined && y !== undefined && x !== y) conflicts.push({ field, toml: x, file: y })
      }
      scalar('title', e.title, fm.title)
      scalar('risk', e.risk, fm.risk)
      if (e.hitl !== undefined && fm.hitl !== undefined && Boolean(e.hitl) !== Boolean(fm.hitl))
        conflicts.push({ field: 'hitl', toml: String(Boolean(e.hitl)), file: String(Boolean(fm.hitl)) })
      if (e.covers !== undefined && fm.covers !== undefined) {
        const x = strList(e.covers).map((c) => c.trim()), y = strList(fm.covers).map((c) => c.trim())
        if ([...x].sort().join() !== [...y].sort().join()) conflicts.push({ field: 'covers', toml: x.join(', '), file: y.join(', ') })
      }
    }
    tickets.push({
      key: `${epicSlug}#${id}`,
      id,
      epicSlug,
      type: str(e?.type) ?? str(fm.type) ?? 'story',
      title: str(e?.title) ?? str(fm.title) ?? planTitle ?? doc?.title ?? `Ticket ${id}`,
      description: str(e?.description) ?? (doc ? section(doc.body, 'Description') : undefined),
      verify: str(e?.verify),
      covers: strList(e?.covers ?? fm.covers),
      coversParent: [],
      after: afterList(e?.after ?? fm.after),
      deps: [],
      hitl: Boolean(e?.hitl ?? fm.hitl),
      risk: str(e?.risk ?? fm.risk),
      rawStatus,
      status: normalizeStatus(rawStatus),
      planStatus,
      fileStatus,
      trackerStatus,
      order,
      doc,
      plan,
      trackerId: str(fm.tracker_id),
      remote: str(fm.remote),
      assignee: str(fm.assignee) || undefined,
      ...ticketContent(doc, plan),
      conflicts,
    })
    if (e?.after !== undefined && doc && fm.after !== undefined) afterPairs.set(tickets[tickets.length - 1], { toml: afterList(e.after), file: afterList(fm.after) })
  }
  entries.forEach((e, i) => {
    const id = num(e.id)
    if (id !== undefined) add(id, e, i)
  })
  let extra = entries.length
  for (const id of [...new Set([...ticketDocs.keys(), ...planDocs.keys()])].sort((a, b) => a - b)) {
    if (!seen.has(id)) add(id, undefined, extra++)
  }
  return tickets
}

const CROSS_RE = /^([0-9A-Za-z]+)\.([0-9A-Za-z]+)$/
const EPIC_RE = /^epic-[^/]+$/

/**
 * Risolve gli `after` di ticket ed epic di un'initiative, nell'ordine di `_resolve` di tickets.py (BMAD 7):
 * ticket dello stesso epic (numero, id, nome file) → `epic.entry` → `epic-<slug>` → tracker id.
 * Un numero tra virgolette non è mai l'id di un ticket vicino.
 */
export function resolveDeps(epics: Epic[], warn: (s: string) => void) {
  const tracker = new Map<string, { kind: 'ticket'; key: string } | { kind: 'epic'; slug: string }>()
  for (const e of epics) {
    if (e.trackerId) tracker.set(e.trackerId.toLowerCase(), { kind: 'epic', slug: e.slug })
    for (const t of e.tickets) if (t.trackerId) tracker.set(t.trackerId.toLowerCase(), { kind: 'ticket', key: t.key })
  }

  // Il confronto toml ↔ story risolve di nuovo gli stessi riferimenti: un avviso per riferimento basta.
  const reported = new Set<string>()
  const resolve = (raw: AfterRef, mates: Ticket[] | undefined, where: string): Dep => {
    if (typeof raw === 'object') {
      // Gate in tabella: l'epic con quell'id nella stessa initiative
      const ep = epics.find((e) => e.id !== undefined && String(e.id) === String(raw.epic))
      const needs = raw.needs?.trim() || undefined
      if (ep) return { ref: ep.slug, kind: 'epic', slug: ep.slug, ...(needs ? { needs } : {}) }
      const ref = `epic ${raw.epic}`
      const msg = `Dipendenza non risolta: ${where} → after ${ref}`
      if (!reported.has(msg)) warn(msg)
      reported.add(msg)
      return { ref, kind: 'unresolved' }
    }
    const ref = raw
    const text = String(ref)
    if (mates) {
      if (typeof ref === 'number') {
        const hit = mates.find((o) => o.id === ref)
        if (hit) return { ref, kind: 'ticket', key: hit.key }
      } else {
        const hit = mates.find((o) => o.doc && (o.doc.name === text || o.doc.name === `${text}.md`))
        if (hit) return { ref, kind: 'ticket', key: hit.key }
      }
    }
    const m = CROSS_RE.exec(text)
    const ep = m ? epics.find((e) => e.id !== undefined && String(e.id) === m[1]) : undefined
    if (m && ep) {
      const hit = ep.tickets.find((o) => String(o.id) === m[2])
      if (hit) return { ref, kind: 'ticket', key: hit.key }
    }
    if (EPIC_RE.test(text) && epics.some((e) => e.slug === text)) return { ref, kind: 'epic', slug: text }
    const hit = tracker.get(text.toLowerCase())
    if (hit) return { ref, ...hit }
    const msg = `Dipendenza non risolta: ${where} → after ${JSON.stringify(ref)}`
    if (!reported.has(msg)) warn(msg)
    reported.add(msg)
    return { ref, kind: 'unresolved' }
  }

  for (const e of epics) {
    for (const t of e.tickets) {
      const where = t.doc?.path ?? `${e.folder}/tickets/tickets.toml entry ${t.id}`
      t.deps = t.after.map((r) => resolve(r, e.tickets, where))
      const pair = afterPairs.get(t)
      if (pair) {
        const label = (d: Dep) => (d.kind === 'ticket' ? d.key : d.kind === 'epic' ? d.slug : String(d.ref))
        const norm = (refs: AfterRef[]) => [...new Set(refs.map((r) => label(resolve(r, e.tickets, where))))].sort().join(', ') || '—'
        const x = norm(pair.toml), y = norm(pair.file)
        if (x !== y) t.conflicts.push({ field: 'after', toml: x, file: y })
      }
    }
    e.gatedBy = e.after.map((r) => resolve(r, undefined, e.doc?.path ?? `tickets.toml epic ${e.slug}`))
  }
}

export function afterList(v: unknown): AfterRef[] {
  if (!Array.isArray(v)) return []
  const out: AfterRef[] = []
  for (const x of v) {
    if (typeof x === 'number' || typeof x === 'string') out.push(x)
    else if (x && typeof x === 'object' && !Array.isArray(x)) {
      const t = x as Record<string, unknown>
      if (typeof t.epic === 'number' || typeof t.epic === 'string') {
        out.push(typeof t.needs === 'string' ? { epic: t.epic, needs: t.needs } : { epic: t.epic })
      }
    }
  }
  return out
}
