// Dettaglio di una milestone: avanzamento, scadenza, issue per stato con la story collegata, epic coinvolti. Senza React.
import { blockInfo, type BlockInfo } from './blocking'
import { issueOwners, type GhIssue, type IssueReport } from './issues'
import type { Epic, Project, Ticket } from './project'

const DAY = 86_400_000

export interface MilestoneIssue {
  issue: GhIssue
  /** La story BMAD collegata (per `tracker_id`), se c'è */
  ticket?: Ticket
  /** L'epic collegato: quello della story, o l'epic stesso se la issue è un epic */
  epic?: Epic
  block?: BlockInfo
}

export interface DueInfo {
  /** Scadenza, ISO */
  dueOn: string
  /** Giorni da oggi: negativi se è passata */
  daysLeft: number
}

export interface MilestoneDetail {
  number: number
  title: string
  closed: number
  total: number
  pct: number
  due?: DueInfo
  open: MilestoneIssue[]
  /** Le chiuse, dalla più recente */
  closedIssues: MilestoneIssue[]
  /** Epic coinvolti, nell'ordine di build */
  epics: Epic[]
}

/** Giorni di calendario tra oggi e la scadenza. `dueOn` è una data (GitHub la salva a mezzanotte UTC). */
export function dueInfo(dueOn: string | undefined, now: number): DueInfo | undefined {
  const t = dueOn ? Date.parse(dueOn) : NaN
  if (Number.isNaN(t)) return undefined
  const today = new Date(now)
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  const due = new Date(t)
  const dueUtc = Date.UTC(due.getUTCFullYear(), due.getUTCMonth(), due.getUTCDate())
  return { dueOn: dueOn!, daysLeft: Math.round((dueUtc - todayUtc) / DAY) }
}

/** La data e la frase relativa, separate: "20 dic" e "tra 14 giorni". */
export function dueParts(d: DueInfo): { date: string; relative: string } {
  const date = new Date(d.dueOn).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', timeZone: 'UTC' })
  if (d.daysLeft === 0) return { date, relative: 'oggi' }
  if (d.daysLeft === 1) return { date, relative: 'domani' }
  if (d.daysLeft > 1) return { date, relative: `tra ${d.daysLeft} giorni` }
  return { date, relative: d.daysLeft === -1 ? 'scaduta ieri' : `scaduta da ${-d.daysLeft} giorni` }
}

/** "20 dic · tra 14 giorni", "3 dic · scaduta da 3 giorni". */
export function dueLabel(d: DueInfo): string {
  const { date, relative } = dueParts(d)
  return `${date} · ${relative}`
}

/** Milestone presenti tra le issue, per il selettore: prima quelle con lavoro aperto, poi per numero. */
export interface MilestoneChoice {
  number: number
  title: string
  closed: number
  total: number
  dueOn?: string
}

export function milestoneChoices(report: IssueReport): MilestoneChoice[] {
  const by = new Map<number, MilestoneChoice>()
  for (const i of report.issues) {
    if (!i.milestone) continue
    const row = by.get(i.milestone.number) ?? { number: i.milestone.number, title: i.milestone.title, closed: 0, total: 0, dueOn: i.milestone.dueOn }
    row.total++
    if (i.state === 'CLOSED') row.closed++
    row.dueOn ??= i.milestone.dueOn
    by.set(i.milestone.number, row)
  }
  const hasOpen = (r: MilestoneChoice) => (r.closed < r.total ? 0 : 1)
  return [...by.values()].sort((a, b) => hasOpen(a) - hasOpen(b) || a.number - b.number)
}

export function milestoneDetail(project: Project, report: IssueReport, number: number, now: number): MilestoneDetail | undefined {
  const issues = report.issues.filter((i) => i.milestone?.number === number)
  if (!issues.length) return undefined
  const meta = issues[0].milestone!
  const dueOn = issues.map((i) => i.milestone?.dueOn).find(Boolean)

  const epics = project.initiatives.flatMap((i) => i.epics)
  const owners = issueOwners(report)
  const describe = (issue: GhIssue): MilestoneIssue => {
    const owner = owners.get(issue.number)
    if (owner?.kind === 'ticket') {
      const ticket = project.tickets.get(owner.key)
      return { issue, ticket, epic: epics.find((e) => e.slug === ticket?.epicSlug), block: ticket ? blockInfo(ticket, project) : undefined }
    }
    if (owner?.kind === 'epic') return { issue, epic: epics.find((e) => e.slug === owner.slug) }
    return { issue }
  }

  const items = issues.map(describe)
  const open = items.filter((x) => x.issue.state === 'OPEN')
  const closedIssues = items.filter((x) => x.issue.state === 'CLOSED').sort((a, b) => b.issue.updatedAt.localeCompare(a.issue.updatedAt))
  const involved = new Set(items.map((x) => x.epic?.slug).filter((s): s is string => !!s))
  const closed = closedIssues.length
  return {
    number,
    title: meta.title,
    closed,
    total: issues.length,
    pct: Math.round((closed / issues.length) * 100),
    due: dueInfo(dueOn, now),
    open,
    closedIssues,
    epics: epics.filter((e) => involved.has(e.slug)),
  }
}
