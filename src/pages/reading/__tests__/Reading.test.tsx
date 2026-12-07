import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { build } from '@/entities/project/__tests__/helpers'

const O = '_bmad-output/initiative-x'
const T = `${O}/tickets`
const SPEC = `${O}/spec-x/SPEC.md`
const EA = `${T}/epic-a`

const base = (over: Record<string, string> = {}): Record<string, string> => ({
  [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\nsources: [${SPEC}]\n---\n`,
  [SPEC]: `---\nid: SPEC-x\n---\n\n# SPEC X\n\nOgni epic raggruppa più story verso un obiettivo.\n`,
  [`${O}/arch/ARCHITECTURE-SPINE.md`]: `---\ntype: architecture-spine\n---\n# Architecture Spine X\n\nLa struttura.\n`,
  [`${O}/ux-x/DESIGN.md`]: `---\ntitle: Design X\n---\n# Design\n\nColori.\n`,
  [`${O}/ux-x/EXPERIENCE.md`]: `---\ntitle: Experience X\n---\n# Experience\n\nFlussi.\n`,
  [`${T}/tickets.toml`]: `[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "Editor"\n`,
  [`${EA}/epic-a.md`]: `---\ntype: epic\ntitle: Editor\nparent: initiative-x\nstatus: in-progress\n---\n`,
  [`${EA}/tickets/s1.md`]: `---\nid: 1\ntype: story\ntitle: Canvas\nstatus: in-progress\n---\n`,
  [`${EA}/tickets/s2.md`]: `---\nid: 2\ntype: story\ntitle: Selezione\nstatus: done\n---\n`,
  ...over,
})

let project = build(base())
vi.mock('@/entities/project/model/store', () => ({
  useReady: () => ({ project, source: { webUrl: (ref: string, p: string) => `https://github.com/o/r/blob/${ref}/${p}` }, repo: { ref: 'main' } }),
}))
const { ReadingView } = await import('../ui/ReadingView')

function render(step = '', p = project) {
  project = p
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[`/o/r/main/reading${step ? `/${step}` : ''}`]}>
      <Routes>
        <Route path="/:owner/:repo/:ref/reading" element={<ReadingView />} />
        <Route path="/:owner/:repo/:ref/reading/:step" element={<ReadingView />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('Percorso di lettura', () => {
  it('quattro passi nell\'ordine, con cosa si legge e lo stato a parole', () => {
    const html = render()
    for (const t of ["Cos&#x27;è il prodotto", 'Come è fatto', 'Come appare e si usa', 'Cosa si sta facendo ora']) expect(html).toContain(t)
    expect(html.indexOf('Come è fatto')).toBeLessThan(html.indexOf('Come appare e si usa'))
    expect(html).toContain('da leggere')
    expect(html).toContain('0 di 4 letti')
    expect(html).toContain('SPEC · 1 min')
  })

  it('senza passo apre il primo da leggere: la specifica', () => {
    const html = render()
    expect(html).toContain('PASSO 1 DI 4')
    expect(html).toContain('SPEC X')
    expect(html).toContain('/o/r/main/reading/2') // avanti
  })

  it('il passo di architettura mostra la spine; ha indietro e avanti', () => {
    const html = render('2')
    expect(html).toContain('PASSO 2 DI 4')
    expect(html).toContain('Architecture Spine X')
    expect(html).toContain('← Cos&#x27;è il prodotto')
    expect(html).toContain('Avanti: Come appare e si usa')
  })

  it('la UX ha un tab per documento, prima l\'esperienza', () => {
    const html = render('3')
    expect(html.indexOf('>Experience X</button>')).toBeGreaterThan(-1)
    expect(html.indexOf('>Experience X</button>')).toBeLessThan(html.indexOf('>Design X</button>'))
  })

  it('l\'ultimo passo mostra gli epic in corso e le loro story aperte, e non ha "Avanti"', () => {
    const html = render('4')
    expect(html).toContain('Editor')
    expect(html).toContain('Canvas')
    expect(html).not.toContain('Avanti:')
    expect(html).toContain('/o/r/main/tree')
  })

  it('i termini BMAD hanno la spiegazione a richiesta, chiusa di partenza', () => {
    const html = render('1')
    expect(html).toMatch(/<button[^>]*class="term"[^>]*aria-expanded="false"[^>]*>epic<\/button>/)
    expect(html).toMatch(/<button[^>]*class="term"[^>]*>story<\/button>/)
    expect(html).not.toContain('role="note"')
  })

  it('un passo senza documento è segnalato con testo e icona e fa andare avanti', () => {
    const f = base()
    delete f[`${O}/ux-x/DESIGN.md`]
    delete f[`${O}/ux-x/EXPERIENCE.md`]
    const html = render('3', build(f))
    expect(html).toContain('Documento non disponibile in questo branch.')
    expect(html).toContain('non disponibile')
    expect(html).toContain('✕')
    expect(html).toContain('Vai al passo 4')
    expect(html).not.toContain('Segna come letto')
  })

  it('senza initiative: tutti i passi mancano, con uscite', () => {
    const html = render('', build({ '_bmad-output/note.md': '# Nota\n' }))
    expect(html).toContain('Documento non disponibile in questo branch.')
    expect(html).toContain('non c&#x27;è nessuna initiative')
    expect(html).toContain('/o/r/main/files')
  })

  it('rimanda a tutte le specifiche e un passo inesistente apre il primo da leggere', () => {
    const html = render('9', build(base()))
    expect(html).toContain('/o/r/main/specs')
    expect(html).toContain('PASSO 1 DI 4')
  })
})
