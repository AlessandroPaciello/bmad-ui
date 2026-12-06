// Pagina Situazione: le tre misure, "cosa è cambiato" e "richiede attenzione". Senza React.
import { blockInfo, depLabel } from './blocking'
import type { IssueReport } from './issues'
import { epicProgress, type Doc, type Epic, type Project, type Ticket } from './model'
import { buildChain, byRequirementNumber, isCovered } from './traceability'

export const DAY = 86_400_000

// --- Visite: "dall'ultima visita"

/** Quando si è vista la pagina l'ultima volta (`at`) e la volta prima, in una sessione diversa (`prev`). */
export interface VisitRecord {
  at: number
  prev?: number
}

/** Più visite ravvicinate sono la stessa sessione: navigare avanti e indietro non azzera "dall'ultima visita". */
export const SESSION_GAP = 30 * 60_000

export function recordVisit(stored: VisitRecord | undefined, now: number): VisitRecord {
  if (!stored) return { at: now }
  if (now - stored.at > SESSION_GAP) return { at: now, prev: stored.at }
  return { at: now, prev: stored.prev }
}

export type Period = 'visit' | '7d' | '30d'

export const PERIOD_LABEL: Record<Period, string> = {
  visit: "Dall'ultima visita",
  '7d': 'Ultimi 7 giorni',
  '30d': 'Ultimi 30 giorni',
}

/** Da quando contare i cambiamenti. Alla prima visita non c'è un'ultima visita: si ripiega sugli ultimi 7 giorni. */
export function sinceFor(period: Period, prev: number | undefined, now: number): { since: number; fallback: boolean } {
  if (period === '7d') return { since: now - 7 * DAY, fallback: false }
  if (period === '30d') return { since: now - 30 * DAY, fallback: false }
  return prev === undefined ? { since: now - 7 * DAY, fallback: true } : { since: prev, fallback: false }
}

/** "oggi", "ieri", "3 giorni fa". */
export function relativeDay(ts: number, now: number): string {
  const days = Math.floor((startOfDay(now) - startOfDay(ts)) / DAY)
  if (days <= 0) return 'oggi'
  if (days === 1) return 'ieri'
  return `${days} giorni fa`
}

function startOfDay(ts: number) {
  const d = new Date(ts)
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
}

// --- Le tre misure

export interface EpicMeasure {
  total: number
  closed: number
  /** Gli epic ancora aperti, nell'ordine di build, con l'avanzamento delle story */
  open: { epic: Epic; done: number; total: number }[]
}

export function epicMeasure(project: Project, limit = 3): EpicMeasure {
  const epics = project.initiatives.flatMap((i) => i.epics)
  const open = epics
    .filter((e) => e.status !== 'done' && e.status !== 'dropped')
    .slice(0, limit)
    .map((epic) => ({ epic, ...pick(epicProgress(epic)) }))
  return { total: epics.length, closed: epics.filter((e) => e.status === 'done').length, open }
}

const pick = (p: { done: number; total: number }) => ({ done: p.done, total: p.total })

export interface RequirementsMeasure {
  total: number
  /** Requisiti con tutte le story fatte; assente se l'initiative non dichiara i requisiti e non si può sapere */
  done?: number
  covered: number
  /** Requisiti che nessun epic copre */
  uncovered: string[]
}

/** Requisiti di tutte le initiative: gli stessi criteri della vista Requisiti (un requisito è coperto se un epic lo cita in `covers`). */
export function requirementsMeasure(project: Project): RequirementsMeasure {
  let total = 0
  let covered = 0
  let done = 0
  let doneKnown = true
  const uncovered: string[] = []
  for (const init of project.initiatives) {
    if (init.requirements.length) {
      // Stessa definizione di "coperto" della pagina Requisiti
      const rows = buildChain(init, project, [])
      total += rows.length
      covered += rows.filter(isCovered).length
      uncovered.push(...rows.filter((r) => !isCovered(r)).map((r) => r.req.id))
      done += rows.filter((r) => r.progress === 'done').length
    } else {
      // Nessun requisito dichiarato: gli id vengono dai `covers` degli epic, quindi sono tutti coperti per costruzione
      const ids = [...new Set(init.epics.flatMap((e) => e.covers))].sort(byRequirementNumber)
      total += ids.length
      covered += ids.length
      if (ids.length) doneKnown = false
    }
  }
  return { total, done: doneKnown ? done : undefined, covered, uncovered }
}

export interface MilestoneRow {
  number: number
  title: string
  closed: number
  total: number
}

/** Avanzamento di ogni milestone dalle sue issue (chiuse / totali). Prima quelle con lavoro aperto, poi per numero. */
export function milestoneMeasure(report: IssueReport): MilestoneRow[] {
  const by = new Map<number, MilestoneRow>()
  for (const i of report.issues) {
    if (!i.milestone) continue
    const row = by.get(i.milestone.number) ?? { number: i.milestone.number, title: i.milestone.title, closed: 0, total: 0 }
    row.total++
    if (i.state === 'CLOSED') row.closed++
    by.set(i.milestone.number, row)
  }
  const open = (r: MilestoneRow) => (r.closed < r.total ? 0 : 1)
  return [...by.values()].sort((a, b) => open(a) - open(b) || a.number - b.number)
}

// --- Richiede attenzione

export interface BlockedItem {
  ticket: Ticket
  /** Da cosa aspetta, a parole (`#3`, il titolo di un epic); vuoto per un blocco scritto a mano */
  waiting: string[]
}

/** Story bloccate (a mano o per dipendenze aperte), nell'ordine di build. */
export function blockedTickets(project: Project): BlockedItem[] {
  const out: BlockedItem[] = []
  for (const ticket of project.tickets.values()) {
    const info = blockInfo(ticket, project)
    if (info.blocked) out.push({ ticket, waiting: info.waiting.map((w) => depLabel(w.dep, project)) })
  }
  return out
}

/** Segnale GitHub: quante cose non tornano tra i file e le issue (differenze, issue non adottate, tracker_id senza issue). */
export function githubSignal(report: IssueReport): number {
  return report.driftCount + report.unadopted.length + report.missing.length
}

// --- Cosa è cambiato

export type Change =
  | { kind: 'closed'; at: number; ticket: Ticket }
  | { kind: 'decision'; at: number; text: string; file: string }
  | { kind: 'doc'; at: number; doc: Doc }

const NOT_REPORTED: Doc['kind'][] = ['memlog', 'plan', 'ticket', 'toml', 'data']

const time = (s: string | undefined) => {
  const t = s ? Date.parse(s) : NaN
  return Number.isNaN(t) ? undefined : t
}

/**
 * Cosa è cambiato da `since`: story chiuse (dalle issue GitHub: i file non dicono quando), decisioni dei memlog
 * e documenti datati. Dal più recente.
 */
export function changesSince(project: Project, report: IssueReport | undefined, since: number, limit = 12): Change[] {
  const out: Change[] = []
  if (report) {
    for (const [key, m] of report.tickets) {
      const at = time(m.issue.updatedAt)
      const ticket = project.tickets.get(key)
      if (ticket && m.issue.state === 'CLOSED' && at !== undefined && at >= since) out.push({ kind: 'closed', at, ticket })
    }
  }
  for (const m of project.memlog) {
    const at = time(m.updated)
    if (m.tag === 'decision' && at !== undefined && at >= since) out.push({ kind: 'decision', at, text: m.text, file: m.file })
  }
  for (const doc of project.docs.values()) {
    const at = time(doc.date)
    if (at !== undefined && at >= since && !NOT_REPORTED.includes(doc.kind)) out.push({ kind: 'doc', at, doc })
  }
  return out.sort((a, b) => b.at - a.at).slice(0, limit)
}
