// Impatto: cosa resta fermo a valle se una story non va avanti. Senza React.
import type { Project, Ticket } from '@/entities/project'

export interface ImpactItem {
  ticket: Ticket
  /** La story, tra quelle a valle, da cui dipende per prima: spiega il "a cascata" */
  via: Ticket
}

export interface Impact {
  /** Dipendono dalla story con un `after` */
  direct: Ticket[]
  /** Dipendono da una di quelle a valle, anche in altri epic */
  cascade: ImpactItem[]
  /** Quelle a valle ancora da fare (non fatte né abbandonate): sono quelle che aspettano davvero */
  waiting: Ticket[]
  /** Epic delle story in attesa */
  waitingEpics: string[]
}

const closed = (t: Ticket) => t.status === 'done' || t.status === 'dropped'

/** Chi dipende da chi, per chiave di ticket, nell'ordine di build. */
function dependentsIndex(project: Project): Map<string, Ticket[]> {
  const index = new Map<string, Ticket[]>()
  for (const t of project.tickets.values()) {
    for (const dep of t.deps) {
      if (dep.kind !== 'ticket' || dep.key === t.key) continue
      const list = index.get(dep.key) ?? []
      if (!list.includes(t)) list.push(t)
      index.set(dep.key, list)
    }
  }
  return index
}

/** Tutto ciò che dipende dalla story: prima i diretti, poi a cascata (visita in ampiezza, con guardia sui cicli). */
export function impactOf(project: Project, ticket: Ticket, index = dependentsIndex(project)): Impact {
  const direct = (index.get(ticket.key) ?? []).filter((t) => t !== ticket)
  const seen = new Set<string>([ticket.key, ...direct.map((t) => t.key)])
  const cascade: ImpactItem[] = []
  const queue = [...direct]
  while (queue.length) {
    const via = queue.shift()!
    for (const t of index.get(via.key) ?? []) {
      if (seen.has(t.key)) continue
      seen.add(t.key)
      cascade.push({ ticket: t, via })
      queue.push(t)
    }
  }
  const waiting = [...direct, ...cascade.map((c) => c.ticket)].filter((t) => !closed(t))
  return { direct, cascade, waiting, waitingEpics: [...new Set(waiting.map((t) => t.epicSlug))] }
}

export interface ImpactRank {
  ticket: Ticket
  waiting: number
}

/** Story ancora aperte da cui dipende più lavoro, dalla più "pesante": il punto di partenza quando non se ne sceglie una. */
export function rankByImpact(project: Project, limit = 8): ImpactRank[] {
  const index = dependentsIndex(project)
  const all = [...project.tickets.values()] // ordine di build del progetto
  return all
    .map((ticket, pos) => ({ ticket, pos }))
    .filter(({ ticket }) => !closed(ticket))
    .map(({ ticket, pos }) => ({ ticket, pos, waiting: impactOf(project, ticket, index).waiting.length }))
    .filter((r) => r.waiting > 0)
    .sort((a, b) => b.waiting - a.waiting || a.pos - b.pos)
    .slice(0, limit)
    .map(({ ticket, waiting }) => ({ ticket, waiting }))
}
