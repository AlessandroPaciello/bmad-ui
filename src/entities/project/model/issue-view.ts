// Vista issue: cosa mostrare di una issue GitHub e a quale ticket o epic è collegata. Senza React.
import { blockInfo, type BlockInfo } from './blocking'
import type { Drift, GhIssue, IssueReport } from './issues'
import type { Epic, Project, Ticket } from './project'

/** `#42` (con o senza spazi dopo il #) è il numero di una issue; ogni altro testo no. */
export function parseIssueQuery(q: string): number | undefined {
  const m = /^#\s*(\d{1,7})$/.exec(q.trim())
  return m ? Number(m[1]) : undefined
}

/** Cosa è collegato alla issue nei file BMAD. */
export type IssueLink =
  | { kind: 'ticket'; ticket: Ticket; epic?: Epic; block: BlockInfo; drifts: Drift[] }
  | { kind: 'epic'; epic: Epic; drifts: Drift[] }
  | { kind: 'none' }

export type IssueLookup =
  | { kind: 'found'; issue: GhIssue; link: IssueLink }
  | { kind: 'not-found'; number: number }

/** Cerca la issue per numero tra quelle lette e la abbina al suo ticket o epic (per `tracker_id`). */
export function lookupIssue(project: Project, report: IssueReport, number: number): IssueLookup {
  const issue = report.byNumber.get(number)
  if (!issue) return { kind: 'not-found', number }

  const epics = project.initiatives.flatMap((i) => i.epics)
  for (const [key, m] of report.tickets) {
    if (m.issue.number !== number) continue
    const ticket = project.tickets.get(key)
    if (ticket) return { kind: 'found', issue, link: { kind: 'ticket', ticket, epic: epics.find((e) => e.slug === ticket.epicSlug), block: blockInfo(ticket, project), drifts: m.drifts } }
  }
  for (const [slug, m] of report.epics) {
    if (m.issue.number !== number) continue
    const epic = epics.find((e) => e.slug === slug)
    if (epic) return { kind: 'found', issue, link: { kind: 'epic', epic, drifts: m.drifts } }
  }
  return { kind: 'found', issue, link: { kind: 'none' } }
}
