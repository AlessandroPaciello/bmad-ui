/**
 * Struttura del menu, senza React: sezioni, voci e regole di visibilità.
 * Fonte: docs/ux/ux-bmad-ui-2026-12-06/EXPERIENCE.md (Information Architecture).
 *
 * Le route restano quelle di sempre (`tree`, `board`, `trace`…): il menu le raggruppa
 * ma non le rinomina, così i link esistenti continuano a funzionare. Le voci
 * del menu finale che non hanno ancora una vista non ce ne sono più: quelle vecchie si raggiungono dal nuovo.
 */

export type ViewMode = 'completa' | 'cliente'

export interface NavItem {
  /** Percorso relativo al repo; '' è la pagina iniziale */
  to: string
  label: string
  icon: string
  /** Altri percorsi che tengono acceso questa voce */
  also?: string[]
  /** Visibile solo se lo store dei ticket è GitHub */
  githubOnly?: boolean
}

export interface NavSection {
  title?: string
  items: NavItem[]
}

const FULL: NavSection[] = [
  {
    title: 'Situazione',
    items: [
      { to: '', label: 'Situazione', icon: '◎' },
      { to: 'tree', label: 'Epic', icon: '☷', also: ['board'] },
      { to: 'milestone', label: 'Milestone', icon: '⚑' },
      { to: 'trace', label: 'Requisiti', icon: '⊞' },
    ],
  },
  {
    title: 'Sviluppo',
    items: [
      { to: 'graph', label: 'Grafo dipendenze', icon: '⇢' },
      { to: 'impact', label: 'Impatto', icon: '⇊' },
      { to: 'files', label: 'File', icon: '❐' },
    ],
  },
  {
    title: 'Documentazione',
    items: [
      { to: 'reading', label: 'Percorso di lettura', icon: '§', also: ['specs'] },
      { to: 'timeline', label: 'Decisioni', icon: '◷' },
      { to: 'others', label: 'Altri documenti', icon: '❐' },
    ],
  },
  {
    title: 'Progetto',
    items: [
      { to: 'agents', label: 'Agenti & skill', icon: '☺' },
      { to: 'maintenance', label: 'Manutenzione GitHub', icon: '≠', also: ['issues'], githubOnly: true },
    ],
  },
]

/**
 * Vista cliente: solo due voci. "A che punto siamo" è la pagina iniziale nella Vista cliente (una versione
 * semplificata della Situazione); "Percorso di lettura" è lo stesso della vista completa.
 */
const CLIENT: NavSection[] = [
  {
    items: [
      { to: '', label: 'A che punto siamo', icon: '◎' },
      { to: 'reading', label: 'Percorso di lettura', icon: '§', also: ['specs'] },
    ],
  },
]

export function navSections(mode: ViewMode, hasGithubStore: boolean): NavSection[] {
  const sections = mode === 'cliente' ? CLIENT : FULL
  return sections
    .map((s) => ({ ...s, items: s.items.filter((i) => !i.githubOnly || hasGithubStore) }))
    .filter((s) => s.items.length > 0)
}

/** Primo segmento del percorso relativo al repo ('' per la pagina iniziale) */
export function firstSegment(rel: string): string {
  return rel.split('/').filter(Boolean)[0] ?? ''
}

export function isItemActive(item: NavItem, rel: string): boolean {
  const seg = firstSegment(rel)
  return seg === item.to || (item.also?.includes(seg) ?? false)
}

/** Percorsi raggiungibili nella Vista cliente: le sue due voci e i documenti che il percorso di lettura apre. */
export function allowedInClient(rel: string): boolean {
  const seg = firstSegment(rel)
  return seg === '' || seg === 'reading' || seg === 'specs' || seg === 'files'
}

/** Il valore di `?vista=` nell'indirizzo, se valido */
export function parseViewMode(value: string | null | undefined): ViewMode | undefined {
  return value === 'cliente' || value === 'completa' ? value : undefined
}

/** Il vecchio indirizzo `/issues` (Sviluppo › Issue) porta alla Manutenzione GitHub e conserva `?ticket=` e il resto. */
export function maintenanceHref(base: string, search = ''): string {
  return `${base}/maintenance${search}`
}
