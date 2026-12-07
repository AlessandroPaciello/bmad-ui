import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { build } from '@/entities/project/__tests__/helpers'

const OUT = '_bmad-output'
const O = `${OUT}/initiative-x`

const full: Record<string, string> = {
  [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\n---\n`,
  [`${O}/review-epic-2.md`]: `---\ntype: review\ntitle: Review epic 2\n---\n# Review epic 2\n\nOk.\n`,
  [`${O}/archive-v6/prd-v1.md`]: `---\ntitle: PRD v1\n---\n# PRD v1\n\nVecchio.\n`,
  [`${OUT}/forge/editor/forged-idea.md`]: `---\ntitle: Forge editor\n---\n# Forge editor\n`,
  [`${OUT}/spikes/canvas/readme.md`]: `---\ntitle: Spike canvas\n---\n# Spike canvas\n`,
  [`${OUT}/spikes/canvas/note.md`]: `# Nota\n`,
  [`${OUT}/brainstorming/session-1/brainstorm-intent.md`]: `---\ntitle: Idee iniziali\n---\n# Idee iniziali\n`,
}

let project = build(full)
vi.mock('@/entities/project/model/store', () => ({ useReady: () => ({ project }) }))
const { OthersView } = await import('../ui/OthersView')

function render(p = project) {
  project = p
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={['/o/r/main/others']}>
      <Routes>
        <Route path="/:owner/:repo/:ref/others" element={<OthersView />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('Altri documenti', () => {
  it('ha i gruppi Review, Forge e spike, Brainstorming e Archivio, con i conteggi', () => {
    const html = render()
    expect(html).toContain('<h1>Altri documenti</h1>')
    expect(html).toMatch(/Review <span class="muted num">1<\/span>/)
    expect(html).toMatch(/Forge e spike <span class="muted num">2<\/span>/)
    expect(html).toMatch(/Brainstorming <span class="muted num">1<\/span>/)
    expect(html).toMatch(/Archivio <span class="muted num">1<\/span>/)
  })

  it('ogni documento è un link e le cartelle dicono quanti documenti hanno', () => {
    const html = render()
    expect(html).toContain('Review epic 2')
    expect(html).toContain('Spike canvas')
    expect(html).toContain('2 documenti')
    expect(html).toContain('/o/r/main/files/_bmad-output/forge/editor/forged-idea.md')
  })

  it('l\'archivio sta in una sezione chiusa', () => {
    const html = render()
    expect(html).toMatch(/<details class="card specs-archive">/)
    expect(html).not.toMatch(/<details class="card specs-archive"[^>]* open/)
  })

  it('i gruppi vuoti non compaiono', () => {
    const html = render(build({ [`${O}/initiative-x.md`]: full[`${O}/initiative-x.md`], [`${O}/review-epic-2.md`]: full[`${O}/review-epic-2.md`] }))
    expect(html).toContain('Review')
    expect(html).not.toContain('Brainstorming')
    expect(html).not.toContain('Forge e spike')
    expect(html).not.toContain('Archivio')
  })

  it('niente da mostrare: lo dice e offre il percorso di lettura', () => {
    const html = render(build({ [`${O}/initiative-x.md`]: full[`${O}/initiative-x.md`] }))
    expect(html).toContain('Nessun altro documento')
    expect(html).toContain('/o/r/main/reading')
    expect(html).toContain('/o/r/main/files')
  })

  it('rimanda alle specifiche complete', () => {
    expect(render()).toContain('/o/r/main/specs')
  })
})
