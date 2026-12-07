// Issue GitHub del progetto (store `github` di BMAD 7): lettura via GraphQL e confronto con i file.
// Si leggono solo metadati, mai il corpo delle issue. Riferimento: bmad-agent-po/config/github-ticketing.toml.
import type { Epic, Project, Ticket, TrackerLabels } from './project'
import { normalizeStatus, type StatusGroup } from './status'

/** Stati della board di BMAD 7 (`STATES` di tickets.py). */
export type BoardState = 'backlog' | 'in-progress' | 'review' | 'done' | 'dropped'

export interface GhIssue {
  number: number
  title: string
  url: string
  state: 'OPEN' | 'CLOSED'
  stateReason?: 'COMPLETED' | 'NOT_PLANNED' | 'DUPLICATE' | 'REOPENED'
  labels: string[]
  /** `dueOn` è la scadenza della milestone (ISO), se impostata */
  milestone?: { number: number; title: string; dueOn?: string }
  parent?: number
  blockedBy: number[]
  assignees: string[]
  updatedAt: string
}

export type IssuesErrorCode = 'no-token' | 'unauthorized' | 'forbidden' | 'not-found' | 'rate-limit' | 'other'

export class IssuesError extends Error {
  constructor(
    readonly code: IssuesErrorCode,
    message: string,
  ) {
    super(message)
  }
}

const GRAPHQL = 'https://api.github.com/graphql'

const QUERY = `query($o: String!, $r: String!, $after: String) {
  repository(owner: $o, name: $r) {
    issues(first: 100, after: $after, orderBy: { field: CREATED_AT, direction: ASC }) {
      pageInfo { hasNextPage endCursor }
      nodes {
        number title url state stateReason updatedAt
        labels(first: 50) { nodes { name } }
        milestone { number title dueOn }
        parent { number }
        blockedBy(first: 50) { nodes { number } }
        assignees(first: 10) { nodes { login } }
      }
    }
  }
}`

interface RawIssue {
  number: number
  title: string
  url: string
  state: 'OPEN' | 'CLOSED'
  stateReason: GhIssue['stateReason'] | null
  updatedAt: string
  labels: { nodes: { name: string }[] }
  milestone: { number: number; title: string; dueOn?: string | null } | null
  parent: { number: number } | null
  blockedBy: { nodes: { number: number }[] }
  assignees: { nodes: { login: string }[] }
}

interface RawResponse {
  data?: { repository?: { issues: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: RawIssue[] } } | null }
  errors?: { type?: string; message: string }[]
  message?: string
}

const MESSAGES: Record<IssuesErrorCode, string> = {
  'no-token': 'Per leggere le issue serve un token GitHub con permesso Issues: read.',
  unauthorized: 'Token non valido o scaduto: le issue non sono state lette.',
  forbidden: 'Il token non può leggere le issue di questo repository: aggiungi il permesso Issues: read.',
  'not-found': 'Repository delle issue non trovato, o il token non vi ha accesso.',
  'rate-limit': 'Limite di richieste GitHub raggiunto: riprova più tardi.',
  other: 'Lettura delle issue non riuscita.',
}

function fail(code: IssuesErrorCode, detail?: string): never {
  throw new IssuesError(code, detail ? `${MESSAGES[code]} (${detail})` : MESSAGES[code])
}

/** Legge tutte le issue (aperte e chiuse), 100 per pagina, fino a `maxPages` pagine. */
export async function fetchIssues(
  target: { owner: string; repo: string },
  token: string | undefined,
  opts: { fetch?: typeof fetch; maxPages?: number } = {},
): Promise<{ issues: GhIssue[]; truncated: boolean }> {
  if (!token) fail('no-token')
  const doFetch = opts.fetch ?? fetch
  const maxPages = opts.maxPages ?? 20
  const issues: GhIssue[] = []
  let after: string | null = null

  for (let pageNo = 1; ; pageNo++) {
    const res = await doFetch(GRAPHQL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: QUERY, variables: { o: target.owner, r: target.repo, after } }),
    })
    const json = (await res.json().catch(() => ({}))) as RawResponse
    if (res.status === 401) fail('unauthorized')
    if ((res.status === 403 || res.status === 429) && (res.headers.get('x-ratelimit-remaining') === '0' || /rate limit/i.test(json.message ?? '')))
      fail('rate-limit', resetTime(res))
    if (!res.ok) fail(res.status === 403 ? 'forbidden' : 'other', `HTTP ${res.status}`)

    const err = json.errors?.[0]
    if (err) {
      if (err.type === 'RATE_LIMITED') fail('rate-limit')
      if (err.type === 'FORBIDDEN' || /not accessible/i.test(err.message)) fail('forbidden')
      if (err.type === 'NOT_FOUND') fail('not-found')
      fail('other', err.message)
    }
    const conn = json.data?.repository?.issues
    if (!conn) fail('not-found')
    issues.push(...conn.nodes.map(toIssue))
    if (!conn.pageInfo.hasNextPage) return { issues, truncated: false }
    if (pageNo >= maxPages) return { issues, truncated: true }
    after = conn.pageInfo.endCursor
  }
}

function resetTime(res: Response): string | undefined {
  const reset = res.headers.get('x-ratelimit-reset')
  return reset ? `reset alle ${new Date(Number(reset) * 1000).toLocaleTimeString()}` : undefined
}

function toIssue(n: RawIssue): GhIssue {
  return {
    number: n.number,
    title: n.title,
    url: n.url,
    state: n.state,
    ...(n.stateReason ? { stateReason: n.stateReason } : {}),
    labels: n.labels.nodes.map((l) => l.name),
    ...(n.milestone ? { milestone: { number: n.milestone.number, title: n.milestone.title, ...(n.milestone.dueOn ? { dueOn: n.milestone.dueOn } : {}) } } : {}),
    ...(n.parent ? { parent: n.parent.number } : {}),
    blockedBy: n.blockedBy.nodes.map((b) => b.number),
    assignees: n.assignees.nodes.map((a) => a.login),
    updatedAt: n.updatedAt,
  }
}

/** Stato della board che la issue rappresenta: chiusa = done o dropped, aperta = label di stato (default backlog). */
export function boardState(issue: GhIssue, labels: TrackerLabels): BoardState {
  if (issue.state === 'CLOSED') return issue.stateReason === 'NOT_PLANNED' || issue.stateReason === 'DUPLICATE' ? 'dropped' : 'done'
  for (const s of ['in-progress', 'review', 'backlog'] as const) if (issue.labels.includes(labels.status[s])) return s
  return 'backlog'
}

/** Stato della board che BMAD ricava dallo status del plan (`STATE_OF`): ready → backlog, blocked → in-progress. */
export function localState(planStatus: string | undefined): BoardState {
  const g = normalizeStatus(planStatus)
  return g === 'ready' ? 'backlog' : g === 'blocked' ? 'in-progress' : g
}

/** Differenza tra file e GitHub su un ticket o un epic. */
export interface Drift {
  kind: 'status' | 'mirror' | 'parent' | 'milestone' | 'blockedBy' | 'hitl' | 'risk'
  local: string
  github: string
}

export interface IssueMatch {
  issue: GhIssue
  /** Stato della board su GitHub */
  state: BoardState
  drifts: Drift[]
}

export interface IssueReport {
  issues: GhIssue[]
  byNumber: Map<number, GhIssue>
  /** Per chiave di ticket `<epic>#<id>` */
  tickets: Map<string, IssueMatch>
  /** Per slug di epic */
  epics: Map<string, IssueMatch>
  /** Milestone dell'initiative (per slug), come la riportano le sue issue */
  milestones: Map<string, { number: number; title: string }>
  /** `tracker_id` locali senza issue nel repository */
  missing: { kind: 'ticket' | 'epic'; key: string; trackerId: string }[]
  /** Issue BMAD (label di tipo o milestone di un'initiative) senza file locale */
  unadopted: GhIssue[]
  /** Ticket senza `tracker_id` */
  unpublished: number
  /** Totale delle differenze di ticket ed epic */
  driftCount: number
}

const issueNo = (trackerId: string | undefined) => (trackerId && /^\d+$/.test(trackerId.trim()) ? Number(trackerId) : undefined)

/** Abbina le issue a ticket ed epic per `tracker_id` e l'initiative alla milestone. */
export function matchIssues(project: Project, issues: GhIssue[]): IssueReport {
  const { labels } = project.tracker
  const byNumber = new Map(issues.map((i) => [i.number, i]))
  const tickets = new Map<string, IssueMatch>()
  const epics = new Map<string, IssueMatch>()
  const milestones = new Map<string, { number: number; title: string }>()
  const missing: IssueReport['missing'] = []
  const adopted = new Set<number>()
  let unpublished = 0

  const link = (trackerId: string | undefined, kind: 'ticket' | 'epic', key: string, into: Map<string, IssueMatch>) => {
    const n = issueNo(trackerId)
    if (n === undefined) return
    const issue = byNumber.get(n)
    if (!issue) return void missing.push({ kind, key, trackerId: trackerId! })
    adopted.add(n)
    into.set(key, { issue, state: boardState(issue, labels), drifts: [] })
  }

  for (const i of project.initiatives) {
    const m = issueNo(i.trackerId)
    const ms = m === undefined ? undefined : issues.find((x) => x.milestone?.number === m)?.milestone
    if (ms) milestones.set(i.slug, ms)
    for (const e of i.epics) {
      link(e.trackerId, 'epic', e.slug, epics)
      for (const t of e.tickets) {
        if (!t.trackerId) unpublished++
        link(t.trackerId, 'ticket', t.key, tickets)
      }
    }
  }

  const typeLabels = new Set(Object.entries(labels.types).filter(([k, v]) => v && k !== 'initiative' && k !== 'program').map(([, v]) => v))
  const milestoneNos = new Set(project.initiatives.map((i) => issueNo(i.trackerId)).filter((n) => n !== undefined))
  const unadopted = issues.filter(
    (x) => !adopted.has(x.number) && (x.labels.some((l) => typeLabels.has(l)) || (x.milestone && milestoneNos.has(x.milestone.number))),
  )

  for (const i of project.initiatives) {
    const ms = issueNo(i.trackerId)
    const milestoneDrift = (issue: GhIssue): Drift[] =>
      ms !== undefined && issue.milestone?.number !== ms ? [{ kind: 'milestone', local: String(ms), github: issue.milestone ? String(issue.milestone.number) : '—' }] : []
    for (const e of i.epics) {
      const em = epics.get(e.slug)
      if (em) {
        const local = localState(e.rawStatus)
        if (local !== em.state) em.drifts.push({ kind: 'status', local, github: em.state })
        em.drifts.push(...milestoneDrift(em.issue))
      }
      const parent = issueNo(e.trackerId)
      for (const t of e.tickets) {
        const m = tickets.get(t.key)
        if (!m) continue
        const d = m.drifts
        const { issue, state } = m
        const local = localState(t.planStatus)
        if (local !== state) d.push({ kind: 'status', local, github: state })
        if (t.trackerStatus && t.trackerStatus !== state) d.push({ kind: 'mirror', local: t.trackerStatus, github: state })
        if (parent !== undefined && issue.parent !== parent) d.push({ kind: 'parent', local: `#${parent}`, github: issue.parent ? `#${issue.parent}` : '—' })
        d.push(...milestoneDrift(issue))
        const blockers = t.deps
          .map((dep) => issueNo(dep.kind === 'ticket' ? project.tickets.get(dep.key)?.trackerId : dep.kind === 'epic' ? i.epics.find((x) => x.slug === dep.slug)?.trackerId : undefined))
          .filter((n): n is number => n !== undefined)
        const a = numbers(blockers), b = numbers(issue.blockedBy)
        if (a !== b) d.push({ kind: 'blockedBy', local: a, github: b })
        const hitl = issue.labels.includes('hitl')
        if (t.hitl !== hitl) d.push({ kind: 'hitl', local: String(t.hitl), github: String(hitl) })
        const risk = issue.labels.find((l) => l.startsWith('risk:'))?.slice(5)
        if (risk !== undefined && risk !== t.risk) d.push({ kind: 'risk', local: t.risk ?? '—', github: risk })
      }
    }
  }

  const driftCount = [...tickets.values(), ...epics.values()].reduce((n, m) => n + m.drifts.length, 0)
  return { issues, byNumber, tickets, epics, milestones, missing, unadopted, unpublished, driftCount }
}

const numbers = (ns: number[]) => [...new Set(ns)].sort((a, b) => a - b).map((n) => `#${n}`).join(', ') || '—'

// --- Presentazione: righe, filtri e testi usati dalla vista Issue e dal Kanban.

export type DriftKind = Drift['kind']

export const DRIFT_INFO: Record<DriftKind, { label: string; explain: string }> = {
  status: { label: 'Stato', explain: 'Lo stato di build (plan) e la board GitHub non coincidono' },
  mirror: { label: 'Mirror', explain: 'tracker_status nel file è vecchio: va rieseguito il mirror' },
  parent: { label: 'Epic padre', explain: "La issue non è sub-issue dell'epic indicato nei file" },
  milestone: { label: 'Milestone', explain: "La issue non è nella milestone dell'initiative" },
  blockedBy: { label: 'Bloccata da', explain: 'Le dipendenze after e i blocchi su GitHub non coincidono' },
  hitl: { label: 'HITL', explain: 'Label hitl presente da una sola parte' },
  risk: { label: 'Rischio', explain: 'La label risk: non corrisponde al rischio del ticket' },
}

export interface DriftRow {
  kind: 'epic' | 'ticket'
  /** Chiave del ticket o slug dell'epic */
  key: string
  title: string
  epic: Epic
  ticket?: Ticket
  match: IssueMatch
  drifts: Drift[]
}

export interface DriftFilter {
  kinds?: Set<DriftKind>
  epic?: string
  ticket?: string
}

/** Ticket ed epic con differenze, in ordine di build (l'epic prima dei suoi ticket). */
export function driftRows(project: Project, report: IssueReport, f: DriftFilter = {}): DriftRow[] {
  const rows: DriftRow[] = []
  const keep = (ds: Drift[]) => (f.kinds ? ds.filter((d) => f.kinds!.has(d.kind)) : ds)
  for (const i of project.initiatives) {
    for (const e of i.epics) {
      if (f.epic && e.slug !== f.epic) continue
      const em = report.epics.get(e.slug)
      if (em && !f.ticket) {
        const drifts = keep(em.drifts)
        if (drifts.length) rows.push({ kind: 'epic', key: e.slug, title: e.title, epic: e, match: em, drifts })
      }
      for (const t of e.tickets) {
        if (f.ticket && t.key !== f.ticket) continue
        const m = report.tickets.get(t.key)
        const drifts = m ? keep(m.drifts) : []
        if (m && drifts.length) rows.push({ kind: 'ticket', key: t.key, title: t.title, epic: e, ticket: t, match: m, drifts })
      }
    }
  }
  return rows
}

/** Numero di differenze per tipo (solo i tipi presenti). */
export function driftCounts(report: IssueReport): Partial<Record<DriftKind, number>> {
  const out: Partial<Record<DriftKind, number>> = {}
  for (const m of [...report.epics.values(), ...report.tickets.values()]) for (const d of m.drifts) out[d.kind] = (out[d.kind] ?? 0) + 1
  return out
}

export type IssueOwner = { kind: 'ticket'; key: string } | { kind: 'epic'; slug: string }

/** Ticket o epic abbinato a ogni issue. */
export function issueOwners(report: IssueReport): Map<number, IssueOwner> {
  const out = new Map<number, IssueOwner>()
  for (const [slug, m] of report.epics) out.set(m.issue.number, { kind: 'epic', slug })
  for (const [key, m] of report.tickets) out.set(m.issue.number, { kind: 'ticket', key })
  return out
}

export interface IssueFilter {
  q?: string
  state?: BoardState | ''
  matched?: 'all' | 'matched' | 'unmatched'
}

/** Issue filtrate per testo (titolo o numero), stato GitHub e abbinamento, dalla più recente. */
export function filterIssues(report: IssueReport, labels: TrackerLabels, f: IssueFilter): GhIssue[] {
  const q = f.q?.trim().toLowerCase().replace(/^#/, '') ?? ''
  const owners = issueOwners(report)
  return report.issues
    .filter((i) => !q || String(i.number).includes(q) || i.title.toLowerCase().includes(q))
    .filter((i) => !f.state || boardState(i, labels) === f.state)
    .filter((i) => !f.matched || f.matched === 'all' || (f.matched === 'matched') === owners.has(i.number))
    .sort((a, b) => b.number - a.number)
}

export interface StatusSource {
  source: 'plan' | 'story' | 'mirror' | 'github'
  raw: string
  group: StatusGroup
  /** La fonte da cui l'app prende lo stato del ticket */
  effective: boolean
}

/** Stato del ticket secondo ogni fonte presente: plan, story, tracker_status (mirror) e issue GitHub. */
export function statusSources(t: Ticket, match?: IssueMatch): StatusSource[] {
  const local: [StatusSource['source'], string | undefined][] = [['plan', t.planStatus], ['story', t.fileStatus], ['mirror', t.trackerStatus]]
  const out: StatusSource[] = []
  for (const [source, raw] of local) {
    if (raw) out.push({ source, raw, group: normalizeStatus(raw), effective: !out.length })
  }
  if (match) out.push({ source: 'github', raw: match.state, group: match.state, effective: false })
  return out
}
