import { describe, expect, it } from 'vitest'
import { allowedInClient, firstSegment, isItemActive, maintenanceHref, navSections, parseViewMode } from '../nav'

const labels = (mode: 'completa' | 'cliente', github: boolean) => navSections(mode, github).flatMap((s) => s.items.map((i) => i.label))

describe('navSections', () => {
  it('la vista completa ha le quattro sezioni nell\'ordine del documento UX', () => {
    expect(navSections('completa', true).map((s) => s.title)).toEqual(['Situazione', 'Sviluppo', 'Documentazione', 'Progetto'])
  })

  it('Manutenzione GitHub compare solo se lo store dei ticket è GitHub', () => {
    expect(labels('completa', true)).toContain('Manutenzione GitHub')
    expect(labels('completa', false)).not.toContain('Manutenzione GitHub')
  })

  it('Progetto: Agenti & skill e Manutenzione GitHub', () => {
    const p = navSections('completa', true).find((s) => s.title === 'Progetto')!
    expect(p.items.map((i) => i.label)).toEqual(['Agenti & skill', 'Manutenzione GitHub'])
    expect(navSections('completa', false).find((s) => s.title === 'Progetto')!.items.map((i) => i.label)).toEqual(['Agenti & skill'])
  })

  it('la vecchia pagina Issue non è più una voce di Sviluppo', () => {
    expect(labels('completa', true)).not.toContain('Issue')
  })

  it('il vecchio indirizzo /issues tiene acceso Manutenzione GitHub', () => {
    const m = navSections('completa', true).flatMap((s) => s.items).find((i) => i.to === 'maintenance')!
    expect(isItemActive(m, 'issues')).toBe(true)
    expect(isItemActive(m, 'maintenance')).toBe(true)
  })

  it('ogni vista di prima è ancora raggiungibile dal menu', () => {
    const to = navSections('completa', true).flatMap((s) => s.items.flatMap((i) => [i.to, ...(i.also ?? [])]))
    for (const route of ['', 'tree', 'board', 'milestone', 'trace', 'reading', 'specs', 'graph', 'impact', 'timeline', 'others', 'agents', 'files', 'maintenance', 'issues']) expect(to.concat(navSections('completa', true).flatMap((s) => s.items.flatMap((i) => i.also ?? [])))).toContain(route)
  })

  it('le route non hanno doppioni', () => {
    const to = navSections('completa', true).flatMap((s) => s.items.map((i) => i.to))
    expect(new Set(to).size).toBe(to.length)
  })

  it('la vista cliente ha solo due voci, senza sezioni né Issue', () => {
    expect(labels('cliente', true)).toEqual(['A che punto siamo', 'Percorso di lettura'])
    expect(navSections('cliente', true).every((s) => s.title === undefined)).toBe(true)
  })

  it('vista issue e scheda ticket non sono voci di menu', () => {
    const to = navSections('completa', true).flatMap((s) => s.items.map((i) => i.to))
    expect(to).not.toContain('ticket')
  })
})

describe('isItemActive', () => {
  const epic = navSections('completa', true)[0].items[1]
  it('Epic resta acceso sia su Albero sia su Kanban', () => {
    expect(isItemActive(epic, 'tree')).toBe(true)
    expect(isItemActive(epic, 'board')).toBe(true)
    expect(isItemActive(epic, 'trace')).toBe(false)
  })

  it('la pagina iniziale si accende solo su percorso vuoto', () => {
    const home = navSections('completa', true)[0].items[0]
    expect(isItemActive(home, '')).toBe(true)
    expect(isItemActive(home, '/')).toBe(true)
    expect(isItemActive(home, 'tree')).toBe(false)
  })

  it('un percorso annidato accende la voce del primo segmento', () => {
    const files = navSections('completa', true).flatMap((s) => s.items).find((i) => i.to === 'files')!
    expect(isItemActive(files, 'files/_bmad-output/x.md')).toBe(true)
  })

  it('Documentazione: Percorso di lettura, Decisioni, Altri documenti', () => {
    const doc = navSections('completa', true).find((s) => s.title === 'Documentazione')!
    expect(doc.items.map((i) => i.label)).toEqual(['Percorso di lettura', 'Decisioni', 'Altri documenti'])
  })

  it('la vecchia pagina Specifiche tiene acceso il Percorso di lettura', () => {
    const reading = navSections('completa', true).flatMap((s) => s.items).find((i) => i.to === 'reading')!
    expect(isItemActive(reading, 'specs')).toBe(true)
    expect(isItemActive(reading, 'reading/2')).toBe(true)
  })

  it('Milestone sta in Situazione, tra Epic e Requisiti', () => {
    const sit = navSections('completa', true).find((s) => s.title === 'Situazione')!
    expect(sit.items.map((i) => i.label)).toEqual(['Situazione', 'Epic', 'Milestone', 'Requisiti'])
  })

  it('Impatto sta in Sviluppo, tra Grafo e File', () => {
    const dev = navSections('completa', true).find((s) => s.title === 'Sviluppo')!
    expect(dev.items.map((i) => i.label)).toEqual(['Grafo dipendenze', 'Impatto', 'File'])
  })
})

describe('allowedInClient', () => {
  it('ammette home, specifiche e documenti; il resto no', () => {
    expect(allowedInClient('')).toBe(true)
    expect(allowedInClient('reading')).toBe(true)
    expect(allowedInClient('reading/3')).toBe(true)
    expect(allowedInClient('specs')).toBe(true)
    expect(allowedInClient('files/a.md')).toBe(true)
    for (const r of ['tree', 'board', 'milestone', 'trace', 'graph', 'impact', 'timeline', 'others', 'agents', 'issues', 'maintenance', 'ticket/e/1']) expect(allowedInClient(r)).toBe(false)
  })
})

describe('parseViewMode e firstSegment', () => {
  it('accetta solo valori noti', () => {
    expect(parseViewMode('cliente')).toBe('cliente')
    expect(parseViewMode('completa')).toBe('completa')
    expect(parseViewMode('altro')).toBeUndefined()
    expect(parseViewMode(null)).toBeUndefined()
  })
  it('firstSegment ignora gli slash iniziali', () => {
    expect(firstSegment('/tree/x')).toBe('tree')
    expect(firstSegment('')).toBe('')
  })
})

describe('maintenanceHref', () => {
  it('il vecchio indirizzo /issues porta alla Manutenzione GitHub, con ticket e filtri', () => {
    expect(maintenanceHref('/o/r/main')).toBe('/o/r/main/maintenance')
    expect(maintenanceHref('/o/r/main', '?ticket=epic-a%232')).toBe('/o/r/main/maintenance?ticket=epic-a%232')
    expect(maintenanceHref('/o/r/main', '?tab=tutte')).toBe('/o/r/main/maintenance?tab=tutte')
  })
})
