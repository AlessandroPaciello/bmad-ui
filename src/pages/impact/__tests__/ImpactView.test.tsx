import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { build } from '@/entities/project/__tests__/helpers'

const O = '_bmad-output/initiative-x'
const T = `${O}/tickets`
const EA = `${T}/epic-a`
const EB = `${T}/epic-b`
const story = (id: number, status: string, extra = '') => `---\nid: ${id}\ntype: story\ntitle: Story ${id}\nstatus: ${status}\n${extra}---\n`

const files = {
  [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\n---\n`,
  [`${T}/tickets.toml`]: `[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "Editor"\n\n[[epic]]\nid = 2\nslug = "epic-b"\ntitle = "Publish"\n`,
  [`${EA}/epic-a.md`]: `---\ntype: epic\ntitle: Editor\nparent: initiative-x\n---\n`,
  [`${EB}/epic-b.md`]: `---\ntype: epic\ntitle: Publish\nparent: initiative-x\n---\n`,
  [`${EA}/tickets/s1.md`]: story(1, 'in-progress'),
  [`${EA}/tickets/s2.md`]: story(2, 'backlog', 'after: [1]\n'),
  [`${EA}/tickets/s3.md`]: story(3, 'backlog', 'after: [2]\n'),
  [`${EA}/tickets/s4.md`]: story(4, 'backlog'),
  [`${EB}/tickets/s1.md`]: story(1, 'backlog', 'after: ["1.1"]\n'),
}

let project = build(files)
vi.mock('@/entities/project/model/store', () => ({ useReady: () => ({ project }) }))

const { ImpactView } = await import('../ui/ImpactView')

function render(search = '') {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[`/o/r/main/impact${search}`]}>
      <Routes>
        <Route path="/:owner/:repo/:ref/impact" element={<ImpactView />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('ImpactView', () => {
  it('con una story: riepilogo, diretti, a cascata con "tramite", anche in altri epic', () => {
    const html = render('?ticket=epic-a%231')
    expect(html).toContain('Cosa blocca')
    expect(html).toContain('aspettano')
    expect(html).toContain('<strong>3 story</strong>')
    expect(html).toContain('<strong>2 epic</strong>')
    expect(html).toContain('Direttamente')
    expect(html).toContain('A cascata')
    expect(html).toContain('tramite')
    expect(html).toContain('Publish') // story di un altro epic
    expect(html).toContain('Vedi nel grafo')
    expect(html).toContain('/o/r/main/graph?epic=epic-a&amp;ticket=epic-a%231')
  })

  it('nessuna story a valle: lo dice e offre le due uscite', () => {
    const html = render('?ticket=epic-a%234')
    expect(html).toContain('Nessuna story dipende da questa')
    expect(html).toContain('Torna alla scheda #4')
    expect(html).toContain('Apri il grafo dipendenze')
    expect(html).not.toContain('A cascata')
  })

  it('senza story scelta: propone da dove partire, ordinando per lavoro in attesa', () => {
    const html = render()
    expect(html).toContain('Da dove partire')
    expect(html).toContain('3 a valle')
    expect(html.indexOf('3 a valle')).toBeLessThan(html.indexOf('1 a valle'))
    expect(html).toContain('/o/r/main/impact?ticket=epic-a%231')
  })

  it('story richiesta inesistente: avviso e punto di partenza', () => {
    const html = render('?ticket=epic-z%239')
    expect(html).toContain('Non trovo la story richiesta')
    expect(html).toContain('Da dove partire')
  })

  it('il selettore elenca le story raggruppate per epic', () => {
    const html = render()
    expect(html).toContain('<optgroup label="Editor">')
    expect(html).toContain('<optgroup label="Publish">')
  })

  it('progetto senza story: stato vuoto con uscite', () => {
    project = build({ [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\n---\n` })
    const html = render()
    expect(html).toContain('Nessuna story nel progetto')
    expect(html).toContain('/o/r/main/files')
    project = build(files)
  })
})
