import { parse as parseToml } from 'smol-toml'
import { parse as parseYaml } from 'yaml'
import { firstHeading, num, parseFrontmatter, section, str, strList, type Frontmatter } from './frontmatter'
import { normalizeStatus, type StatusGroup } from './status'

export interface FileEntry {
  path: string
  sha: string
  size: number
}

export type DocKind =
  | 'initiative' | 'epic' | 'ticket' | 'plan' | 'spec' | 'architecture' | 'ux' | 'memlog'
  | 'retrospective' | 'review' | 'forge' | 'brainstorming' | 'spike' | 'report' | 'toml' | 'data' | 'other'

export interface Doc {
  path: string
  name: string
  title: string
  kind: DocKind
  frontmatter: Frontmatter
  body: string
  fmError?: string
  date?: string
}

export interface Requirement {
  id: string
  /** Riferimenti tra parentesi: FR1 per l'initiative, R12 (parent) per gli epic */
  refs: string[]
  text: string
  /** Blocchi `#### Scenario:` con WHEN/THEN sotto il requisito */
  scenarios: Scenario[]
}

export interface Scenario {
  title: string
  when?: string
  then?: string
}

/** Dipendenza risolta da un riferimento `after`. */
export type Dep =
  | { ref: number | string; kind: 'ticket'; key: string }
  | { ref: number | string; kind: 'epic'; slug: string }
  | { ref: number | string; kind: 'unresolved' }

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
  after: (number | string)[]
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
  /** Checkbox di `## Tasks & Acceptance` del plan */
  tasks: { done: number; total: number }
  /** Sezione `## Verification` del plan */
  verification?: string
  /** Campi in cui l'entry di tickets.toml e il frontmatter della story dicono cose diverse (vale il toml) */
  conflicts: Conflict[]
}

export interface Conflict {
  field: 'title' | 'risk' | 'hitl' | 'covers' | 'after'
  toml: string
  file: string
}

/** `after` grezzi di toml e story, quando ci sono entrambi: si confrontano dopo la risoluzione. */
const afterPairs = new WeakMap<Ticket, { toml: (number | string)[]; file: (number | string)[] }>()

export interface Epic {
  slug: string
  id?: number
  title: string
  description?: string
  covers: string[]
  requirements: Requirement[]
  rawStatus?: string
  status: StatusGroup
  order: number
  doc?: Doc
  retrospective?: Doc
  /** `after` dell'epic: grezzo e risolto */
  after: (number | string)[]
  gatedBy: Dep[]
  tickets: Ticket[]
  folder: string
  trackerId?: string
  remote?: string
}

export interface Initiative {
  slug: string
  title: string
  folder: string
  doc: Doc
  rawStatus?: string
  status: StatusGroup
  requirements: Requirement[]
  epics: Epic[]
  /** Su GitHub l'initiative è una milestone: tracker_id è il suo numero, remote il suo URL */
  trackerId?: string
  remote?: string
}

/** Store dei ticket da `_bmad/custom/ticketing-store-config.toml`; `repo` assente = il repo caricato. */
export interface TrackerConfig {
  store: string
  repo?: string
}

export interface MemlogEntry {
  file: string
  topic?: string
  updated?: string
  tag: string
  text: string
  index: number
}

export interface Agent {
  key: string
  name?: string
  title?: string
  icon?: string
  description?: string
  module?: string
  team?: string
}

export interface ModuleSkill {
  module: string
  skill: string
  displayName: string
  menuCode?: string
  description?: string
  phase?: string
  required?: boolean
}

export interface Project {
  outputFolder: string
  projectName?: string
  files: FileEntry[]
  docs: Map<string, Doc>
  initiatives: Initiative[]
  /** Tutti i ticket per chiave `<epic>#<id>` */
  tickets: Map<string, Ticket>
  tracker: TrackerConfig
  memlog: MemlogEntry[]
  agents: Agent[]
  moduleSkills: ModuleSkill[]
  installedSkills: string[]
  warnings: string[]
}

const TEXT_EXT = /\.(md|markdown|toml|ya?ml|csv|json|txt)$/i

export function isTextForIndex(path: string, outputFolder: string, size: number): boolean {
  if (size > 400_000) return false
  if (path.startsWith(outputFolder + '/')) return TEXT_EXT.test(path)
  if (path === '_bmad/config.toml' || path === '_bmad/config.yaml') return true
  if (/^_bmad\/custom\/[^/]+\.toml$/.test(path)) return true
  if (/^_bmad\/([^/]+\/)?module-help\.csv$/.test(path)) return true
  return false
}

export function basename(p: string) {
  return p.slice(p.lastIndexOf('/') + 1)
}
export function dirname(p: string) {
  const i = p.lastIndexOf('/')
  return i < 0 ? '' : p.slice(0, i)
}
function stem(p: string) {
  return basename(p).replace(/\.[^.]+$/, '')
}

function detectKind(path: string, fm: Frontmatter): DocKind {
  const type = str(fm.type)?.toLowerCase()
  const name = basename(path).toLowerCase()
  if (name === '.memlog.md') return 'memlog'
  if (name.endsWith('.toml')) return 'toml'
  if (!name.endsWith('.md')) return 'data'
  if (type === 'initiative') return 'initiative'
  if (type === 'epic') return 'epic'
  if (name.endsWith('-plan.md') && fm.ticket !== undefined) return 'plan'
  if (name.includes('retrospective')) return 'retrospective'
  if (/\/tickets\//.test(path) && fm.id !== undefined && type) return 'ticket'
  if (type?.startsWith('architecture') || /architecture/i.test(path)) return 'architecture'
  if (name === 'spec.md' || /\/specs?\b|\/spec-/.test(path)) return 'spec'
  if (/^(design|experience)\.md$/.test(name) || /\/ux-/.test(path)) return 'ux'
  if (/review|validation/.test(name)) return 'review'
  if (/\/forge\//.test(path)) return 'forge'
  if (/brainstorm/.test(path)) return 'brainstorming'
  if (/\/spikes?\//.test(path)) return 'spike'
  if (/report/.test(name)) return 'report'
  return 'other'
}

function docDate(path: string, fm: Frontmatter): string | undefined {
  for (const k of ['updated', 'date', 'created', 'approved_on']) {
    const v = fm[k]
    const s = v instanceof Date ? v.toISOString() : str(v)
    if (s && /^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 16)
  }
  const m = /(\d{4}-\d{2}-\d{2})/.exec(path)
  return m?.[1]
}

export function makeDoc(path: string, text: string): Doc {
  const isMd = /\.(md|markdown)$/i.test(path)
  const { data, body, error } = isMd ? parseFrontmatter(text) : { data: {}, body: text, error: undefined }
  const title = str(data.title) ?? (isMd ? firstHeading(body) : undefined) ?? (basename(path) === '.memlog.md' ? `Memlog — ${basename(dirname(path))}` : basename(path))
  return {
    path,
    name: basename(path),
    title,
    kind: detectKind(path, data),
    frontmatter: data,
    body,
    fmError: error,
    date: docDate(path, data),
  }
}

/** `1. **R1 (FR1):** testo`  oppure  `### R4 (parent R4): Titolo` */
export function parseRequirements(body: string): Requirement[] {
  const sec = section(body, 'Requirements') ?? ''
  const out: Requirement[] = []
  const re = /^(?:\s*(?:\d+\.|[-*])\s*\*\*|#{2,4}\s*)(R\d+)\s*(?:\(([^)]*)\))?\s*:?\s*(?:\*\*)?\s*:?\s*(.*)$/
  for (const line of sec.split(/\r?\n/)) {
    const m = re.exec(line)
    if (m) {
      const refs = (m[2] ?? '').match(/[A-Z]+\d+/g) ?? []
      out.push({ id: m[1], refs, text: m[3].replace(/\*\*/g, '').trim(), scenarios: [] })
      continue
    }
    const req = out[out.length - 1]
    if (!req) continue
    const sc = /^#{2,6}\s*Scenario:\s*(.+)$/i.exec(line)
    if (sc) {
      req.scenarios.push({ title: sc[1].trim() })
      continue
    }
    const step = /^\s*[-*]\s*\*\*(WHEN|THEN)\*\*\s*(.*)$/i.exec(line)
    const cur = req.scenarios[req.scenarios.length - 1]
    if (step && cur) cur[step[1].toLowerCase() as 'when' | 'then'] = step[2].trim()
  }
  return out
}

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

/**
 * Criteri, task e verification. Plan v7: `## Tasks & Acceptance` con `**Acceptance Criteria:**`;
 * plan migrati da v6: `## Acceptance Criteria` e `## Tasks / Subtasks`. Si contano solo i task di primo livello.
 */
function ticketContent(doc: Doc | undefined, plan: Doc | undefined) {
  const ta = plan ? section(plan.body, 'Tasks & Acceptance') : undefined
  const fromPlan = (ta ? afterLabel(ta, 'Acceptance Criteria') : undefined) ?? (plan ? section(plan.body, 'Acceptance Criteria') : undefined)
  const fromStory = doc ? section(doc.body, 'Acceptance Criteria') : undefined
  const tasksText = ta ?? (plan ? (section(plan.body, 'Tasks / Subtasks') ?? section(plan.body, 'Tasks')) : undefined)
  const boxes = tasksText?.match(/^[-*]\s+\[[ xX]\]/gm) ?? []
  return {
    acceptance: listItems(fromPlan ?? fromStory ?? ''),
    tasks: { done: boxes.filter((b) => /\[[xX]\]/.test(b)).length, total: boxes.length },
    verification: (plan && section(plan.body, 'Verification')) || undefined,
  }
}

const SUB_ID_RE = /^(.+)\.[0-9]+$/

/** Risolve i `covers` di una story sui requisiti del suo epic (anche `R1.2` → `R1`) e poi sui loro padri. */
function parentCovers(covers: string[], requirements: Requirement[]): string[] {
  const out: string[] = []
  for (const c of covers) {
    const id = requirements.some((r) => r.id === c) ? c : (SUB_ID_RE.exec(c)?.[1] ?? c)
    const req = requirements.find((r) => r.id === id)
    for (const x of req?.refs.length ? req.refs : [req ? id : c]) if (!out.includes(x)) out.push(x)
  }
  return out
}

function readToml(text: string | undefined, warn: (s: string) => void, path: string): Record<string, unknown> {
  if (!text) return {}
  try {
    return parseToml(text) as Record<string, unknown>
  } catch (e) {
    warn(`TOML non valido: ${path} (${e instanceof Error ? e.message : e})`)
    return {}
  }
}

function asTables(v: unknown): Record<string, unknown>[] {
  return Array.isArray(v) ? (v.filter((x) => x && typeof x === 'object') as Record<string, unknown>[]) : []
}

export function parseMemlog(doc: Doc): MemlogEntry[] {
  const out: MemlogEntry[] = []
  const topic = str(doc.frontmatter.topic)
  const updated = docDate('', doc.frontmatter)
  let i = 0
  for (const line of doc.body.split(/\r?\n/)) {
    const m = /^\s*-\s*\(([^)]+)\)\s*(.+)$/.exec(line)
    if (m) out.push({ file: doc.path, topic, updated, tag: m[1].trim().toLowerCase(), text: m[2].trim(), index: i++ })
    else if (out.length && /^\s{2,}\S/.test(line)) out[out.length - 1].text += ' ' + line.trim()
  }
  return out
}

export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (c === '"') q = false
      else cell += c
    } else if (c === '"') q = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell); cell = ''
      if (row.some((x) => x !== '')) rows.push(row)
      row = []
    } else cell += c
  }
  row.push(cell)
  if (row.some((x) => x !== '')) rows.push(row)
  const [head, ...rest] = rows
  if (!head) return []
  return rest.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? '').trim()])))
}

function buildTickets(epicSlug: string, epicFolder: string, docs: Map<string, Doc>, texts: Map<string, string>, warn: (s: string) => void): Ticket[] {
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

export interface BuildInput {
  files: FileEntry[]
  texts: Map<string, string>
}

export function buildProject({ files, texts }: BuildInput): Project {
  const warnings: string[] = []
  const warn = (s: string) => warnings.push(s)

  const cfg = readToml(texts.get('_bmad/config.toml'), warn, '_bmad/config.toml')
  const core = (cfg.core ?? {}) as Record<string, unknown>
  let outputFolder = (str(core.output_folder) ?? '_bmad-output').replace(/^\{project-root\}\/?/, '').replace(/\/$/, '')
  if (!outputFolder) outputFolder = '_bmad-output'

  const docs = new Map<string, Doc>()
  for (const [path, text] of texts) {
    if (path.startsWith(outputFolder + '/')) docs.set(path, makeDoc(path, text))
  }
  for (const d of docs.values()) if (d.fmError) warn(`Frontmatter non valido: ${d.path}`)

  // --- Initiative → epic → ticket
  const initiatives: Initiative[] = []
  for (const doc of docs.values()) {
    if (doc.kind !== 'initiative') continue
    const folder = dirname(doc.path)
    const slug = stem(doc.path)
    const rawStatus = str(doc.frontmatter.status)
    const ticketsToml = readToml(texts.get(`${folder}/tickets/tickets.toml`), warn, `${folder}/tickets/tickets.toml`)
    const epicEntries = asTables(ticketsToml.epic)

    const epicDocs = [...docs.values()].filter(
      (d) => d.kind === 'epic' && (str(d.frontmatter.parent) === slug || d.path.startsWith(folder + '/')),
    )
    const bySlug = new Map(epicDocs.map((d) => [stem(d.path), d]))
    const slugs = [...epicEntries.map((e) => str(e.slug)).filter((s): s is string => !!s)]
    for (const s of bySlug.keys()) if (!slugs.includes(s)) slugs.push(s)

    const epics: Epic[] = slugs.map((s, order) => {
      const e = epicEntries.find((x) => str(x.slug) === s)
      const d = bySlug.get(s)
      const efolder = d ? dirname(d.path) : `${folder}/tickets/${s}`
      const status = str(d?.frontmatter.status) ?? str(e?.status)
      const retro = [...docs.values()].find((x) => dirname(x.path) === efolder && x.kind === 'retrospective')
      const tickets = buildTickets(s, efolder, docs, texts, warn)
      const requirements = d ? parseRequirements(d.body) : []
      for (const t of tickets) t.coversParent = parentCovers(t.covers, requirements)
      return {
        slug: s,
        id: num(e?.id),
        title: str(e?.title) ?? d?.title ?? s,
        description: str(e?.description) ?? (d ? section(d.body, 'Description') : undefined),
        covers: strList(e?.covers ?? d?.frontmatter.covers),
        requirements,
        rawStatus: status,
        status: normalizeStatus(status),
        order,
        doc: d,
        retrospective: retro,
        after: afterList(e?.after ?? d?.frontmatter.after),
        gatedBy: [],
        tickets,
        folder: efolder,
        trackerId: str(d?.frontmatter.tracker_id) || undefined,
        remote: str(d?.frontmatter.remote) || undefined,
      }
    })

    resolveDeps(epics, warn)
    initiatives.push({
      slug,
      title: doc.title,
      folder,
      doc,
      rawStatus,
      status: normalizeStatus(rawStatus),
      requirements: parseRequirements(doc.body),
      epics,
      trackerId: str(doc.frontmatter.tracker_id) || undefined,
      remote: str(doc.frontmatter.remote) || undefined,
    })
  }
  initiatives.sort((a, b) => a.slug.localeCompare(b.slug))

  // --- Memlog
  const memlog = [...docs.values()].filter((d) => d.kind === 'memlog').flatMap(parseMemlog)

  // --- Agenti e moduli
  const agents: Agent[] = Object.entries((cfg.agents ?? {}) as Record<string, Record<string, unknown>>).map(([key, a]) => ({
    key,
    name: str(a.name),
    title: str(a.title),
    icon: str(a.icon),
    description: str(a.description),
    module: str(a.module),
    team: str(a.team),
  }))
  if (!agents.length && texts.has('_bmad/config.yaml')) {
    try {
      const y = parseYaml(texts.get('_bmad/config.yaml')!) as Record<string, unknown>
      if (y && typeof y === 'object' && !Array.isArray(y)) {
        const ya = (y.agents ?? {}) as Record<string, Record<string, unknown>>
        for (const [key, a] of Object.entries(ya)) agents.push({ key, name: str(a?.name), title: str(a?.title), icon: str(a?.icon), description: str(a?.description), module: str(a?.module) })
      }
    } catch {
      warn('config.yaml non valido')
    }
  }
  const moduleSkills: ModuleSkill[] = []
  const seenSkill = new Set<string>()
  for (const [path, text] of texts) {
    if (!/^_bmad\/([^/]+\/)?module-help\.csv$/.test(path)) continue
    for (const r of parseCsv(text)) {
      const k = `${r.module}/${r.skill}/${r['menu-code']}`
      if (!r.skill || seenSkill.has(k)) continue
      seenSkill.add(k)
      moduleSkills.push({
        module: r.module,
        skill: r.skill,
        displayName: r['display-name'] || r.skill,
        menuCode: r['menu-code'] || undefined,
        description: r.description || undefined,
        phase: r.phase || undefined,
        required: r.required === 'true',
      })
    }
  }
  const installedSkills = [
    ...new Set(
      files
        .map((f) => /^\.(?:agents|claude|opencode)\/skills\/([^/]+)\/SKILL\.md$/.exec(f.path)?.[1])
        .filter((s): s is string => !!s),
    ),
  ].sort()

  if (!files.some((f) => f.path.startsWith(outputFolder + '/'))) warn(`Cartella di output "${outputFolder}" non trovata nel repository.`)

  return {
    outputFolder,
    projectName: str(core.project_name),
    files,
    docs,
    initiatives,
    tracker: readTracker(texts.get('_bmad/custom/ticketing-store-config.toml'), warn),
    tickets: new Map(initiatives.flatMap((i) => i.epics.flatMap((e) => e.tickets.map((t) => [t.key, t] as const)))),
    memlog,
    agents,
    moduleSkills,
    installedSkills,
    warnings,
  }
}

function readTracker(text: string | undefined, warn: (s: string) => void): TrackerConfig {
  const t = (readToml(text, warn, '_bmad/custom/ticketing-store-config.toml').tickets ?? {}) as Record<string, unknown>
  const repo = str(t.repo)?.trim()
  return { store: str(t.store)?.trim() || 'repo', ...(repo ? { repo } : {}) }
}

const CROSS_RE = /^([0-9A-Za-z]+)\.([0-9A-Za-z]+)$/
const EPIC_RE = /^epic-[^/]+$/

/**
 * Risolve gli `after` di ticket ed epic di un'initiative, nell'ordine di `_resolve` di tickets.py (BMAD 7):
 * ticket dello stesso epic (numero, id, nome file) → `epic.entry` → `epic-<slug>` → tracker id.
 * Un numero tra virgolette non è mai l'id di un ticket vicino.
 */
function resolveDeps(epics: Epic[], warn: (s: string) => void) {
  const tracker = new Map<string, { kind: 'ticket'; key: string } | { kind: 'epic'; slug: string }>()
  for (const e of epics) {
    if (e.trackerId) tracker.set(e.trackerId.toLowerCase(), { kind: 'epic', slug: e.slug })
    for (const t of e.tickets) if (t.trackerId) tracker.set(t.trackerId.toLowerCase(), { kind: 'ticket', key: t.key })
  }

  // Il confronto toml ↔ story risolve di nuovo gli stessi riferimenti: un avviso per riferimento basta.
  const reported = new Set<string>()
  const resolve = (ref: number | string, mates: Ticket[] | undefined, where: string): Dep => {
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
        const norm = (refs: (number | string)[]) => [...new Set(refs.map((r) => label(resolve(r, e.tickets, where))))].sort().join(', ') || '—'
        const x = norm(pair.toml), y = norm(pair.file)
        if (x !== y) t.conflicts.push({ field: 'after', toml: x, file: y })
      }
    }
    e.gatedBy = e.after.map((r) => resolve(r, undefined, e.doc?.path ?? `tickets.toml epic ${e.slug}`))
  }
}

function afterList(v: unknown): (number | string)[] {
  if (!Array.isArray(v)) return []
  return v.filter((x) => typeof x === 'number' || typeof x === 'string') as (number | string)[]
}

export function epicProgress(e: Epic) {
  const total = e.tickets.length
  const done = e.tickets.filter((t) => t.status === 'done').length
  return { total, done, pct: total ? Math.round((done / total) * 100) : e.status === 'done' ? 100 : 0 }
}
