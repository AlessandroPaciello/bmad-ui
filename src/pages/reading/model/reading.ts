// Percorso di lettura: spec → architettura → UX → cosa si sta facendo ora. Senza React.
import { isEpicArchitecture } from '@/entities/project'
import { buildSpecs, specDocuments } from '@/entities/project'
import type { Doc, Epic, Initiative, Project } from '@/entities/project'

export type StepId = 'spec' | 'architecture' | 'ux' | 'now'

export interface ReadingStep {
  id: StepId
  /** 1..4 */
  n: number
  title: string
  /** Cosa si legge, a parole: "SPEC", "Architettura", "UX", "Epic in corso" */
  what: string
  /** Documenti da leggere (uno o più); vuoto per l'ultimo passo, che mostra gli epic */
  docs: Doc[]
  /** Epic in corso, solo per l'ultimo passo */
  epics: Epic[]
  /** Minuti di lettura stimati dai documenti; assente se non si leggono documenti */
  minutes?: number
  /** Il passo ha qualcosa da mostrare */
  available: boolean
}

const WORDS_PER_MINUTE = 200

/** Minuti di lettura, almeno 1, da un testo. */
export function readingMinutes(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE))
}

const UX_ORDER = (d: Doc) => (/experience/i.test(d.name) ? 0 : /design/i.test(d.name) ? 1 : 2)

/** I quattro passi per un'initiative. Senza initiative i passi esistono ma non hanno niente da mostrare. */
export function readingPath(project: Project, init: Initiative | undefined): ReadingStep[] {
  const view = init ? buildSpecs(init, project) : undefined
  const epics = init?.epics ?? []

  const spec = init && view ? specDocuments(init, project, view) : []

  // L'architettura generale: la prima non superata che non appartiene a un epic; altrimenti la prima non superata.
  const current = (view?.architecture ?? []).filter((a) => !a.superseded)
  const spine = current.find((a) => !epics.some((e) => isEpicArchitecture(a.doc, e))) ?? current[0]
  const architecture = spine ? [spine.doc] : []

  const ux = [...(view?.ux ?? []).map((e) => e.doc)].sort((a, b) => UX_ORDER(a) - UX_ORDER(b)).slice(0, 4)

  const active = epics.filter((e) => e.status === 'in-progress' || e.status === 'review')
  const next = epics.find((e) => e.status !== 'done' && e.status !== 'dropped')
  const now = active.length ? active : next ? [next] : []

  const minutes = (docs: Doc[]) => (docs.length ? docs.reduce((n, d) => n + readingMinutes(d.body), 0) : undefined)
  const step = (id: StepId, title: string, what: string, docs: Doc[], eps: Epic[] = []): Omit<ReadingStep, 'n'> => ({
    id, title, what, docs, epics: eps, minutes: minutes(docs), available: docs.length > 0 || eps.length > 0,
  })

  return [
    step('spec', "Cos'è il prodotto", 'SPEC', spec),
    step('architecture', 'Come è fatto', 'Architettura', architecture),
    step('ux', 'Come appare e si usa', 'UX', ux),
    step('now', 'Cosa si sta facendo ora', active.length || !next ? 'Epic in corso' : 'Prossimo epic', [], now),
  ].map((s, i) => ({ ...s, n: i + 1 }))
}

/** Il passo da aprire se non se ne sceglie uno: il primo disponibile non ancora letto, altrimenti il primo. */
export function firstToRead(steps: ReadingStep[], read: ReadonlySet<string>): ReadingStep {
  return steps.find((s) => s.available && !read.has(s.id)) ?? steps[0]
}
