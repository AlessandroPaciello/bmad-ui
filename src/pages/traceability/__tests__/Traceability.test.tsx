import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { build } from '@/entities/project/__tests__/helpers'

const O = '_bmad-output/initiative-x'
const T = `${O}/tickets`
const EA = `${T}/epic-a`
const EB = `${T}/epic-b`
const story = (id: number, status: string, covers: string) => `---\nid: ${id}\ntype: story\ntitle: Story ${id}\nstatus: ${status}\ncovers: [${covers}]\n---\n`

const files = {
  [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\n---\n\n## Requirements\n\n1. **R1 (FR1):** Il sistema porta i token in Penpot.\n2. **R2 (FR2):** Il sistema genera le story.\n3. **R3 (FR3):** Requisito in attesa.\n4. **R4 (FR4):** Requisito che nessuno copre.\n5. **R5 (FR5):** Requisito finito.\n`,
  [`${T}/tickets.toml`]: `[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "Editor"\ncovers = ["R1", "R2", "R3", "R5"]\nstatus = "in-progress"\n\n[[epic]]\nid = 2\nslug = "epic-b"\ntitle = "Publish"\ncovers = ["R1"]\n`,
  [`${EA}/epic-a.md`]: `---\ntype: epic\ntitle: Editor\nparent: initiative-x\nstatus: in-progress\n---\n`,
  [`${EB}/epic-b.md`]: `---\ntype: epic\ntitle: Publish\nparent: initiative-x\nstatus: done\n---\n`,
  [`${EA}/tickets/s1.md`]: story(1, 'done', 'R1'),
  [`${EA}/tickets/s2.md`]: story(2, 'backlog', 'R1'),
  [`${EA}/tickets/s3.md`]: story(3, 'backlog', 'R2'),
  [`${EA}/tickets/s4.md`]: story(4, 'done', 'R5'),
}

let project = build(files)
vi.mock('@/entities/project/model/store', () => ({ useReady: () => ({ project }) }))
const { Traceability } = await import('../ui/Traceability')

function render(search = '', p = project) {
  project = p
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[`/o/r/main/trace${search}`]}>
      <Routes>
        <Route path="/:owner/:repo/:ref/trace" element={<Traceability />} />
      </Routes>
    </MemoryRouter>,
  )
}

const ids = (html: string) => (html.match(/<h2>(R\d)/g) ?? []).map((x) => x.slice(4))

describe('Requisiti · Catena', () => {
  it('la pagina si chiama Requisiti e ha i tab Catena e Matrici', () => {
    const html = render()
    expect(html).toContain('<h1>Requisiti</h1>')
    expect(html).toContain('>Catena</button>')
    expect(html).toContain('>Matrici</button>')
  })

  it('ogni requisito parte chiuso e dice a colpo d\'occhio il suo stato', () => {
    const html = render()
    const rows = html.match(/<details class="card chain-card"[^>]*>/g) ?? []
    expect(rows).toHaveLength(5)
    expect(rows.every((r) => !r.includes(' open'))).toBe(true)
    expect(html).toContain('non coperto')
    expect(html).toContain('Il sistema porta i token in Penpot.') // riepilogo del requisito
  })

  it('i filtri hanno i conteggi e sommano al totale', () => {
    const html = render()
    for (const [label, n] of [['Tutti', 5], ['Non coperti', 1], ['Non iniziati', 2], ['In corso', 1], ['Fatti', 1]] as const) {
      expect(html).toMatch(new RegExp(`${label} <span class="muted num">${n}</span>`))
    }
  })

  it('senza filtro mostra tutti, nell\'ordine dei requisiti', () => {
    expect(ids(render())).toEqual(['R1', 'R2', 'R3', 'R4', 'R5'])
  })

  it('?filtro= mostra solo il gruppo scelto', () => {
    expect(ids(render('?filtro=non-coperti'))).toEqual(['R4'])
    expect(ids(render('?filtro=non-iniziati'))).toEqual(['R2', 'R3'])
    expect(ids(render('?filtro=in-corso'))).toEqual(['R1'])
    expect(ids(render('?filtro=fatti'))).toEqual(['R5'])
  })

  it('un filtro sconosciuto equivale a "tutti"', () => {
    expect(ids(render('?filtro=boh'))).toHaveLength(5)
  })

  it('il filtro scelto è segnato anche per i lettori di schermo', () => {
    expect(render('?filtro=fatti')).toMatch(/aria-pressed="true"[^>]*>Fatti/)
  })

  it('l\'avviso dei requisiti non coperti li elenca e propone di mostrarli', () => {
    const html = render()
    expect(html).toContain('Un requisito non è coperto')
    expect(html).toContain('<strong>R4</strong>')
    expect(html).toContain('Mostra solo questi')
    expect(render('?filtro=non-coperti')).not.toContain('Mostra solo questi')
  })

  it('filtro senza risultati: lo dice e rimanda a tutti', () => {
    const noneDone = build({ ...files, [`${EA}/tickets/s4.md`]: story(4, 'backlog', 'R5') })
    const html = render('?filtro=fatti', noneDone)
    expect(html).toContain('Nessun requisito in «Fatti»')
    expect(html).toContain('Mostra tutti i requisiti')
  })

  it('apri tutti e chiudi tutti ci sono', () => {
    const html = render()
    expect(html).toContain('Apri tutti')
    expect(html).toContain('Chiudi tutti')
  })
})

describe('Requisiti · Matrici', () => {
  it('?tab=matrici mostra le matrici e non la catena', () => {
    const html = render('?tab=matrici')
    expect(html).toContain('Requisiti × epic')
    expect(html).not.toContain('chain-card')
  })

  it('le celle dicono lo stato anche senza colore: simboli, testo e buco', () => {
    const html = render('?tab=matrici')
    expect(html).toContain('coperto, epic in corso')
    expect(html).toContain('coperto, epic fatto')
    expect(html).toContain('buco: nessun epic lo copre')
    expect(html).toContain('! buco')
    expect(html).toContain('○ epic non iniziato')
  })
})

describe('Requisiti · stati vuoti', () => {
  it('senza initiative: messaggio con uscite', () => {
    const html = render('', build({ '_bmad-output/note.md': '# Nota\n' }))
    expect(html).toContain('Nessuna initiative trovata')
    expect(html).toContain('/o/r/main/specs')
    expect(html).toContain('/o/r/main/files')
  })

  it('fonti senza capability: un avviso solo, nessun "capability non trovata" sulle righe', () => {
    const html = render('', build({
      ...files,
      [`${O}/note.md`]: '# Report dello spike\n\nNessuna capability qui.\n',
      [`${O}/initiative-x.md`]: files[`${O}/initiative-x.md`].replace('title: X\n', `title: X\nsources: [${O}/note.md]\n`),
    }))
    expect(html).not.toContain('capability non trovata')
    expect(html).toContain('Le fonti dell&#x27;initiative non hanno capability')
  })

  it('initiative senza requisiti numerati: lo spiega e le matrici restano', () => {
    const html = render('', build({ [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\n---\n` }))
    expect(html).toContain("non ha requisiti numerati")
  })
})
