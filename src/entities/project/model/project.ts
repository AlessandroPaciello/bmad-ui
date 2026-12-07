import { parse as parseYaml } from 'yaml'
import { firstHeading, parseFrontmatter, section, str, strList, num, type Frontmatter } from '@/shared/lib/frontmatter'
import { normalizeStatus, type StatusGroup } from './status'
import { basename, dirname } from '@/shared/lib/paths'
import { asTables, readToml } from '@/shared/lib/toml'
import type { FileEntry } from '@/shared/api'
import { afterList, buildTickets, parentCovers, resolveDeps, type AfterRef, type Dep, type Ticket } from './tickets'

export { basename, dirname } from '@/shared/lib/paths'
export { listItems, type Conflict, type Dep, type Ticket } from './tickets'

/** Un file dell'albero del repository: il tipo nasce in shared/api, qui resta per chi lo usa col modello. */
export type { FileEntry } from '@/shared/api'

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
  after: AfterRef[]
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
  labels: TrackerLabels
}

/** Label dello store GitHub: `[tickets.types]` e `[tickets.status]` (done e dropped sono lo stato chiuso, non label). */
export interface TrackerLabels {
  types: Record<string, string>
  status: { backlog: string; 'in-progress': string; review: string }
}

/** Default dello starter BMAD 7 (`bmad-agent-po/config/github-ticketing.toml`). */
export const DEFAULT_LABELS: TrackerLabels = {
  types: { program: '', initiative: 'milestone', epic: 'epic', story: 'story', spike: 'spike', bug: 'bug' },
  status: { backlog: 'backlog', 'in-progress': 'in-progress', review: 'review' },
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

/**
 * `1. **R1 (FR1):** testo`, `- R1 (spike (b)1): testo` (elenco semplice, parentesi annidate)
 * oppure `### R4 (parent R4): Titolo`.
 */
export function parseRequirements(body: string): Requirement[] {
  const sec = section(body, 'Requirements') ?? ''
  const out: Requirement[] = []
  const re = /^(?:\s*(?:\d+\.|[-*])\s*(?:\*\*)?|#{2,4}\s*)(R\d+)(?=[\s(:*]|$)\s*(?:\(((?:[^()]|\([^()]*\))*)\))?\s*:?\s*(?:\*\*)?\s*:?\s*(.*)$/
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
  const strings = (v: unknown) =>
    Object.fromEntries(Object.entries((v ?? {}) as Record<string, unknown>).flatMap(([k, x]) => (typeof x === 'string' ? [[k, x.trim()]] : [])))
  const status = strings(t.status)
  const labels: TrackerLabels = {
    types: { ...DEFAULT_LABELS.types, ...strings(t.types) },
    status: {
      backlog: status.backlog || DEFAULT_LABELS.status.backlog,
      'in-progress': status['in-progress'] || DEFAULT_LABELS.status['in-progress'],
      review: status.review || DEFAULT_LABELS.status.review,
    },
  }
  return { store: str(t.store)?.trim() || 'repo', ...(repo ? { repo } : {}), labels }
}

export function epicProgress(e: Epic) {
  const total = e.tickets.length
  const done = e.tickets.filter((t) => t.status === 'done').length
  return { total, done, pct: total ? Math.round((done / total) * 100) : e.status === 'done' ? 100 : 0 }
}
