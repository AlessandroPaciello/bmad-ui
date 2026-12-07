import type { Dep, Project, Ticket } from './project'
import type { StatusGroup } from './status'

/** Una voce da cui il ticket dipende, con lo stato attuale del prerequisito. */
export interface WaitingDep {
  dep: Dep
  /** Gruppo di stato del ticket o dell'epic a cui punta; assente se il riferimento non è risolto */
  status?: StatusGroup
  met: boolean
  /** La voce viene dal gate dell'epic, non dall'`after` del ticket */
  gate: boolean
}

export interface BlockInfo {
  blocked: boolean
  /** Blocco calcolato dalle dipendenze aperte, non scritto nei file */
  derived: boolean
  /** Solo le voci aperte */
  waiting: WaitingDep[]
}

/** Ticket di un progetto per chiave `<epic>#<id>`. */
function ticket(project: Project, key: string): Ticket | undefined {
  return project.tickets.get(key)
}

/** Epic di un progetto per slug. */
function epic(project: Project, slug: string) {
  return project.initiatives.flatMap((i) => i.epics).find((e) => e.slug === slug)
}

/** Stato del prerequisito: ticket, epic o niente se il riferimento non è risolto. */
function depStatus(dep: Dep, project: Project): StatusGroup | undefined {
  if (dep.kind === 'ticket') return ticket(project, dep.key)?.status
  if (dep.kind === 'epic') return epic(project, dep.slug)?.status
  return undefined
}

/**
 * Un `after` è soddisfatto quando il ticket è fatto o in review (BMAD: `built` e `in-review` valgono
 * review); un epic solo quando è fatto. Un riferimento irrisolto non è mai soddisfatto.
 */
export function afterMet(dep: Dep, project: Project): boolean {
  const s = depStatus(dep, project)
  if (dep.kind === 'ticket') return s === 'done' || s === 'review'
  if (dep.kind === 'epic') return s === 'done'
  return false
}

/** I gate dell'epic aspettano solo `done`, anche quando puntano a un ticket. */
export function gateMet(dep: Dep, project: Project): boolean {
  return depStatus(dep, project) === 'done'
}

/** Come si chiama una dipendenza a parole: `#3` per un ticket, il titolo per un epic, il riferimento grezzo se irrisolto. */
export function depLabel(dep: Dep, project: Project): string {
  if (dep.kind === 'ticket') {
    const x = project.tickets.get(dep.key)
    return x ? `#${x.id}` : dep.key
  }
  if (dep.kind === 'epic') return epic(project, dep.slug)?.title ?? dep.slug
  return String(dep.ref)
}

/** `after` del ticket e gate del suo epic, senza duplicati; ogni voce dice se è soddisfatta. */
export function waitingOn(t: Ticket, project: Project): WaitingDep[] {
  const out: WaitingDep[] = []
  const seen = new Set<string>()
  const add = (dep: Dep, gate: boolean) => {
    const id = `${gate ? 'gate' : 'after'}:${dep.kind}:${dep.kind === 'ticket' ? dep.key : dep.kind === 'epic' ? dep.slug : String(dep.ref)}`
    if (seen.has(id)) return
    seen.add(id)
    out.push({ dep, status: depStatus(dep, project), met: gate ? gateMet(dep, project) : afterMet(dep, project), gate })
  }
  for (const dep of t.deps) add(dep, false)
  for (const dep of epic(project, t.epicSlug)?.gatedBy ?? []) add(dep, true)
  return out
}

/**
 * Blocco di un ticket. Come `classify` di BMAD 7: fatto e abbandonato mai; `blocked` è un blocco
 * esplicito; in corso e in review restano aperti; backlog e pronto diventano bloccati se un
 * prerequisito (`after` o gate dell'epic) non è soddisfatto.
 */
export function blockInfo(t: Ticket, project: Project): BlockInfo {
  if (t.status === 'done' || t.status === 'dropped') return { blocked: false, derived: false, waiting: [] }
  const waiting = waitingOn(t, project).filter((w) => !w.met)
  if (t.status === 'blocked') return { blocked: true, derived: false, waiting }
  if ((t.status === 'backlog' || t.status === 'ready') && waiting.length > 0) return { blocked: true, derived: true, waiting }
  return { blocked: false, derived: false, waiting: [] }
}
