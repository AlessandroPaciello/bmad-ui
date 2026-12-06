import { describe, expect, it } from 'vitest'
import { allowedInClient, firstSegment, isItemActive, navSections, parseViewMode } from '../nav'

const labels = (mode: 'completa' | 'cliente', github: boolean) => navSections(mode, github).flatMap((s) => s.items.map((i) => i.label))

describe('navSections', () => {
  it('la vista completa ha le quattro sezioni nell\'ordine del documento UX', () => {
    expect(navSections('completa', true).map((s) => s.title)).toEqual(['Situazione', 'Sviluppo', 'Documentazione', 'Progetto'])
  })

  it('Issue compare solo se lo store dei ticket è GitHub', () => {
    expect(labels('completa', true)).toContain('Issue')
    expect(labels('completa', false)).not.toContain('Issue')
  })

  it('ogni vista di prima è ancora raggiungibile dal menu', () => {
    const to = navSections('completa', true).flatMap((s) => s.items.flatMap((i) => [i.to, ...(i.also ?? [])]))
    for (const route of ['', 'tree', 'board', 'milestone', 'trace', 'specs', 'graph', 'impact', 'timeline', 'agents', 'files', 'issues']) expect(to).toContain(route)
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

  it('Milestone sta in Situazione, tra Epic e Requisiti', () => {
    const sit = navSections('completa', true).find((s) => s.title === 'Situazione')!
    expect(sit.items.map((i) => i.label)).toEqual(['Situazione', 'Epic', 'Milestone', 'Requisiti'])
  })

  it('Impatto sta in Sviluppo, tra Grafo e File', () => {
    const dev = navSections('completa', true).find((s) => s.title === 'Sviluppo')!
    expect(dev.items.map((i) => i.label)).toEqual(['Issue', 'Grafo dipendenze', 'Impatto', 'File'])
  })
})

describe('allowedInClient', () => {
  it('ammette home, specifiche e documenti; il resto no', () => {
    expect(allowedInClient('')).toBe(true)
    expect(allowedInClient('specs')).toBe(true)
    expect(allowedInClient('files/a.md')).toBe(true)
    for (const r of ['tree', 'board', 'milestone', 'trace', 'graph', 'impact', 'timeline', 'agents', 'issues', 'ticket/e/1']) expect(allowedInClient(r)).toBe(false)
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
