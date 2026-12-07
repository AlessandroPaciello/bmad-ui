import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { build } from '@/entities/project/__tests__/helpers'

// Due initiative con epic numerati da 1: la striscia non le deve mescolare.
const A = '_bmad-output/initiative-a'
const B = '_bmad-output/initiative-b'
const project = build({
  [`${A}/initiative-a.md`]: '---\ntype: initiative\ntitle: Alfa\n---\n',
  [`${A}/tickets/tickets.toml`]: [
    '[[epic]]\nid = 1\nslug = "epic-a1"\ntitle = "Primo di Alfa"',
    '[[epic]]\nid = 2\nslug = "epic-a2"\ntitle = "Secondo di Alfa"\nafter = [{ epic = 1, needs = "le fondamenta" }]',
    '[[epic]]\nid = 3\nslug = "epic-a3"\ntitle = "Terzo di Alfa"\nafter = [{ epic = 1 }, { epic = 2 }]',
  ].join('\n\n'),
  [`${B}/initiative-b.md`]: '---\ntype: initiative\ntitle: Beta\n---\n',
  [`${B}/tickets/tickets.toml`]: '[[epic]]\nid = 1\nslug = "epic-b1"\ntitle = "Primo di Beta"\n',
})

vi.mock('@/entities/project/model/store', () => ({ useReady: () => ({ project }) }))
const { Graph } = await import('../ui/Graph')

function render() {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={['/o/r/main/graph']}>
      <Routes>
        <Route path="/:owner/:repo/:ref/graph" element={<Graph />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('Dipendenze · striscia degli epic', () => {
  it('un gruppo per initiative, con il suo titolo', () => {
    const html = render()
    const groups = html.match(/<section class="epic-group"/g) ?? []
    expect(groups).toHaveLength(2)
    expect(html).toMatch(/epic-group-title[^>]*>Alfa</)
    expect(html).toMatch(/epic-group-title[^>]*>Beta</)
  })

  it('niente frecce d\'ordine: ogni epic dice quali epic aspetta', () => {
    const html = render()
    expect(html).not.toContain('class="arrow"')
    expect(html).toContain('aspetta E1')
    expect(html).toContain('aspetta E1, E2')
    expect(html).toContain('le fondamenta') // il needs nel tooltip
  })

  it('il menu degli epic è diviso per initiative', () => {
    const html = render()
    expect(html).toContain('<optgroup label="Alfa">')
    expect(html).toContain('<optgroup label="Beta">')
  })
})
