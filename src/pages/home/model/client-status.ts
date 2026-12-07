// "A che punto siamo" per chi non apre il repository: avanzamento per epic, richieste con il loro stato, novità. Senza React.
import { changesSince, relativeDay, type Change, DAY } from '@/entities/project'
import { epicProgress, type Epic, type Project } from '@/entities/project'
import type { IssueReport } from '@/entities/project'
import { buildChain, isCovered, isStarted, requirementTitle, type ChainRow } from '@/entities/project'

/** Dove si trova una richiesta (requisito), a parole che chi non legge i file capisce. */
export type RequestState = 'done' | 'active' | 'planned' | 'unplanned'

export const REQUEST_LABEL: Record<RequestState, string> = {
  done: 'fatto',
  active: 'in corso',
  planned: 'pianificato',
  unplanned: 'non ancora pianificata',
}

export interface Request {
  /** Id del requisito (R1) */
  id: string
  /** Riferimenti all'initiative (FR1) */
  refs: string[]
  title: string
  /** Gli epic che la realizzano */
  epics: string[]
  state: RequestState
  done: number
  total: number
}

/**
 * Una richiesta è fatta; in corso (qualche story fatta, o una in lavorazione o in review); pianificata (ha story
 * ma nessuna è partita); non ancora pianificata (nessun epic la copre, o non ha story).
 */
export function requestState(row: ChainRow): RequestState {
  if (!isCovered(row) || row.total === 0) return 'unplanned'
  if (row.progress === 'done') return 'done'
  return isStarted(row) ? 'active' : 'planned'
}

/** Le richieste di tutte le initiative, nell'ordine dei requisiti. */
export function requests(project: Project): Request[] {
  return project.initiatives.flatMap((init) =>
    buildChain(init, project, []).map((row) => ({
      id: row.req.id,
      refs: row.req.refs.filter((r) => r !== row.req.id),
      title: requirementTitle(row.req.text, 120),
      epics: [...new Set([...row.epicReqs.map((x) => x.epic), ...row.coveringEpics].map((e) => e.title))],
      state: requestState(row),
      done: row.done,
      total: row.total,
    })),
  )
}

const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Cerca una richiesta per parole (tutte devono comparire) in id, riferimenti (FR1), titolo ed epic. Senza testo le restituisce tutte. */
export function searchRequests(list: Request[], query: string): Request[] {
  const words = plain(query).split(/\s+/).filter(Boolean)
  if (!words.length) return list
  return list.filter((r) => {
    const hay = plain(`${r.id} ${r.refs.join(' ')} ${r.title} ${r.epics.join(' ')}`)
    return words.every((w) => hay.includes(w))
  })
}

export interface ClientEpic {
  epic: Epic
  pct: number
  done: number
  total: number
}

/** Avanzamento di ogni epic, nell'ordine di build. */
export function clientEpics(project: Project): ClientEpic[] {
  return project.initiatives.flatMap((i) => i.epics).map((epic) => ({ epic, ...epicProgress(epic) }))
}

/** "aggiornato 2 ore fa": da quando il repository è stato toccato l'ultima volta. */
export function updatedLabel(iso: string | undefined, now: number): string | undefined {
  const t = iso ? Date.parse(iso) : NaN
  if (Number.isNaN(t)) return undefined
  const minutes = Math.floor((now - t) / 60_000)
  if (minutes < 1) return 'aggiornato adesso'
  if (minutes < 60) return `aggiornato ${minutes} ${minutes === 1 ? 'minuto' : 'minuti'} fa`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `aggiornato ${hours} ${hours === 1 ? 'ora' : 'ore'} fa`
  const day = relativeDay(t, now)
  return `aggiornato ${day === 'oggi' ? 'oggi' : day}`
}

/** Novità degli ultimi giorni: story chiuse e decisioni, senza gli aggiornamenti di documenti (rumore per chi non li legge). */
export function clientNews(project: Project, report: IssueReport | undefined, now: number, days = 14, limit = 6): Change[] {
  return changesSince(project, report, now - days * DAY, 50)
    .filter((c) => c.kind !== 'doc')
    .slice(0, limit)
}
