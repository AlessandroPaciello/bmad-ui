// "Da leggere prima": i documenti da aprire prima di iniziare una story. Senza React.
import { buildSpecs, specDocuments } from './specs'
import type { Doc, Epic, Initiative, Project } from './project'

export type ReadFirstRole = 'spec' | 'architecture'

export interface ReadFirstItem {
  role: ReadFirstRole
  doc: Doc
}

/** L'architettura è dell'epic se il nome del file cita lo slug o il numero dell'epic (`arch-epic-3`, `arch-epic-editor`). */
export function isEpicArchitecture(doc: Doc, epic: Epic): boolean {
  const name = doc.name.toLowerCase()
  if (name.includes(epic.slug.toLowerCase())) return true
  return epic.id !== undefined && new RegExp(`epic[-_ ]?0*${epic.id}(?!\\d)`).test(name)
}

/**
 * La SPEC dell'initiative (le fonti dichiarate) e l'architettura dell'epic. Se l'epic non ha un'architettura
 * sua, vale quella generale: l'unica non riferita a un altro epic. Al massimo un documento per ruolo e per fonte.
 */
export function readFirst(project: Project, init: Initiative | undefined, epic: Epic): ReadFirstItem[] {
  if (!init) return []
  const specs = buildSpecs(init, project)
  const out: ReadFirstItem[] = specDocuments(init, project, specs).map((doc) => ({ role: 'spec' as const, doc }))

  const own = specs.architecture.filter((a) => isEpicArchitecture(a.doc, epic) && !a.superseded)
  const others = init.epics.filter((e) => e.slug !== epic.slug)
  const spine = specs.architecture.filter((a) => !a.superseded && !others.some((o) => isEpicArchitecture(a.doc, o)))
  for (const a of own.length ? own : spine.slice(0, 1)) out.push({ role: 'architecture', doc: a.doc })
  return out
}
