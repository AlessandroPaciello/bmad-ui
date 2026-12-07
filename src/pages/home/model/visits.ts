import { useState } from 'react'
import { recordVisit, type VisitRecord } from '@/entities/project'

const key = (owner: string, repo: string) => `bmad-ui.visit.${owner}/${repo}`.toLowerCase()

function read(k: string): VisitRecord | undefined {
  try {
    const v = JSON.parse(localStorage.getItem(k) ?? 'null')
    return v && typeof v.at === 'number' ? { at: v.at, prev: typeof v.prev === 'number' ? v.prev : undefined } : undefined
  } catch {
    return undefined
  }
}

/**
 * Ricorda quando la pagina Situazione è stata vista, per repository, solo in questo browser.
 * `prev` è l'inizio della visita precedente (quella di un'altra sessione): da lì si contano i cambiamenti.
 * Chiamarlo più volte nella stessa sessione non lo sposta.
 */
export function useVisit(owner: string, repo: string): { prev?: number; now: number } {
  const [visit] = useState(() => {
    const now = Date.now()
    const k = key(owner, repo)
    const rec = recordVisit(read(k), now)
    try {
      localStorage.setItem(k, JSON.stringify(rec))
    } catch {
      /* storage non disponibile: nessun ricordo, ma la pagina funziona */
    }
    return { prev: rec.prev, now }
  })
  return visit
}
