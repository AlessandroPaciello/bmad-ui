import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { build } from '@/entities/project/__tests__/helpers'
import { allowedInClient, type ViewMode } from '@/shared/config'
import { matchIssues, type GhIssue } from '@/entities/project'
import type { IssuesState } from '@/entities/project'

const O = '_bmad-output/initiative-x'
const T = `${O}/tickets`
const EA = `${T}/epic-a`
const EB = `${T}/epic-b`
const story = (id: number, status: string, covers: string, extra = '') => `---\nid: ${id}\ntype: story\ntitle: Story ${id}\nstatus: ${status}\ncovers: [${covers}]\n${extra}---\n`
const today = new Date().toISOString().slice(0, 10)

const files = {
  '_bmad/custom/ticketing-store-config.toml': `[tickets]\nstore = "github"\n`,
  [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\n---\n\n## Requirements\n\n1. **R1 (FR1):** Creare una pagina.\n2. **R2 (FR2):** Modificare le proprietà di un blocco.\n3. **R3 (FR3):** Programmare la pubblicazione.\n`,
  [`${T}/tickets.toml`]: `[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "Fondamenta"\ncovers = ["R1", "R2"]\n\n[[epic]]\nid = 2\nslug = "epic-b"\ntitle = "Editor"\n`,
  [`${EA}/epic-a.md`]: `---\ntype: epic\ntitle: Fondamenta\nparent: initiative-x\n---\n`,
  [`${EB}/epic-b.md`]: `---\ntype: epic\ntitle: Editor\nparent: initiative-x\n---\n`,
  [`${EA}/tickets/s1.md`]: story(1, 'done', 'R1', 'tracker_id: "9"\n'),
  [`${EA}/tickets/s2.md`]: story(2, 'in-progress', 'R2'),
  [`${EB}/tickets/s1.md`]: story(1, 'backlog', 'R2'),
  [`${O}/.memlog.md`]: `---\ntopic: X\nupdated: ${today}T01:00\n---\n\n- (decision) Niente drag and drop nella v1.\n`,
}

const gh = (number: number, extra: Partial<GhIssue> = {}): GhIssue => ({
  number, title: `Issue ${number}`, url: '', state: 'OPEN', labels: [], blockedBy: [], assignees: [], updatedAt: new Date().toISOString(), ...extra,
})

let project = build(files)
let issues: IssuesState = { kind: 'no-token' }
let commitDate: string | undefined = new Date(Date.now() - 2 * 3_600_000).toISOString()
vi.mock('@/entities/project/model/store', () => ({ useReady: () => ({ project, issues, repo: { commitDate } }) }))

const { ClientStatus } = await import('../ui/ClientStatus')
const { Home } = await import('../ui/Home')

const withMode = (mode: ViewMode) => function Layout() { return <Outlet context={{ mode }} /> }

function render(search = '', opts: { p?: typeof project; i?: IssuesState; mode?: ViewMode; home?: boolean } = {}) {
  project = opts.p ?? build(files)
  issues = opts.i ?? { kind: 'no-token' }
  const Layout = withMode(opts.mode ?? 'cliente')
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[`/o/r/main${search}`]}>
      <Routes>
        <Route path="/:owner/:repo/:ref" element={<Layout />}>
          <Route index element={opts.home ? <Home /> : <ClientStatus />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}
const ready = (list: GhIssue[]): IssuesState => ({ kind: 'ready', report: matchIssues(build(files), list), repo: 'o/r', fetchedAt: new Date(), truncated: false })

describe('A che punto siamo (Vista cliente)', () => {
  it('titolo, progetto e da quanto è aggiornato', () => {
    const html = render()
    expect(html).toContain('<h1>A che punto siamo</h1>')
    expect(html).toContain('aggiornato 2 ore fa')
  })

  it('avanzamento per epic, con la percentuale', () => {
    const html = render()
    expect(html).toContain('Avanzamento')
    expect(html).toContain('Fondamenta')
    expect(html).toContain('50%')
    expect(html).toContain('Editor')
  })

  it('molti epic: i primi otto in vista, gli altri in una sezione chiusa', () => {
    const many = Object.fromEntries(Array.from({ length: 11 }, (_, i) => [`${T}/e${i}/e${i}.md`, `---\ntype: epic\ntitle: Epic numero ${i}\nparent: initiative-x\n---\n`]))
    const html = render('', { p: build({ [`${O}/initiative-x.md`]: files[`${O}/initiative-x.md`], ...many }) })
    expect(html).toContain('Altri 3 epic')
    expect(html).toMatch(/<details class="more"(?![^>]* open)/)
    expect(render()).not.toContain('Altri ')
  })

  it('le richieste: conteggio dei completati e ogni stato scritto a parole', () => {
    const html = render()
    expect(html).toContain('1 di 3 completate')
    for (const w of ['fatto', 'in corso', 'non ancora pianificata']) expect(html).toContain(w)
    expect(html).toContain('FR1')
    expect(html).toContain('Creare una pagina.')
  })

  it('ultime novità: la decisione, e dice perché mancano le story completate senza issue', () => {
    const html = render()
    expect(html).toContain('Ultime novità')
    expect(html).toContain('Deciso: Niente drag and drop nella v1.')
    expect(html).toContain('Le story completate non compaiono')
  })

  it('con le issue: story completate nelle novità, milestone con scadenza', () => {
    const future = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10) + 'T00:00:00Z'
    const html = render('', { i: ready([gh(9, { labels: ['story'], state: 'CLOSED', milestone: { number: 1, title: 'v1 · MVP', dueOn: future } }), gh(10, { milestone: { number: 1, title: 'v1 · MVP', dueOn: future } })]) })
    expect(html).toContain('Completata: Story 1')
    expect(html).toContain('v1 · MVP')
    expect(html).toContain('tra ')
    expect(html).not.toContain('Le story completate non compaiono')
  })

  it('senza token: le milestone spiegano cosa manca, il resto resta visibile', () => {
    const html = render()
    expect(html).toContain('senza token non si vedono')
    expect(html).toContain('Collega un token GitHub')
    expect(html).toContain('Avanzamento')
    expect(html).toContain('Le richieste')
  })

  it('senza data del repository non inventa "aggiornato"', () => {
    commitDate = undefined
    expect(render()).not.toContain('aggiornato')
    commitDate = new Date(Date.now() - 2 * 3_600_000).toISOString()
  })
})

describe('Le richieste: ricerca', () => {
  it('?cerca= filtra le richieste', () => {
    const html = render('?cerca=pubblicazione')
    expect(html).toContain('Programmare la pubblicazione.')
    expect(html).not.toContain('Creare una pagina.')
  })

  it('cerca anche per riferimento FR e senza badare ad accenti e maiuscole', () => {
    expect(render('?cerca=fr2')).toContain('proprietà di un blocco')
    expect(render('?cerca=PROPRIETA')).toContain('proprietà di un blocco')
  })

  it('richiesta non trovata: lo dice e rimanda al Percorso di lettura, con "Cancella ricerca"', () => {
    const html = render('?cerca=esportazione%20pdf')
    expect(html).toContain('Nessuna richiesta corrisponde')
    expect(html).toContain('«esportazione pdf»')
    expect(html).toContain('/o/r/main/reading')
    expect(html).toContain('Cancella ricerca')
    expect(html).toContain('0') // il conteggio resta quello di tutte le richieste
    expect(html).toContain('1 di 3 completate')
  })

  it('senza richieste dichiarate: stato vuoto con uscita, niente campo di ricerca', () => {
    const html = render('', { p: build({ [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\n---\n` }) })
    expect(html).toContain('Nessuna richiesta dichiarata')
    expect(html).toContain('/o/r/main/reading')
    expect(html).not.toContain('type="search"')
  })

  it('senza epic: lo dice e rimanda al percorso', () => {
    const html = render('', { p: build({ '_bmad-output/note.md': '# Nota\n' }) })
    expect(html).toContain('Ancora nessun epic')
    expect(html).toContain('/o/r/main/reading')
  })
})

describe('la Vista cliente non porta fuori dal suo perimetro', () => {
  const hrefs = (html: string) => [...html.matchAll(/href="\/o\/r\/main([^"]*)"/g)].map((m) => m[1].replace(/^\//, '').split('?')[0])

  it('ogni collegamento interno va a una pagina che il cliente può aprire', () => {
    for (const search of ['', '?cerca=esportazione']) {
      const html = render(search, { i: ready([gh(9, { state: 'CLOSED', labels: ['story'] })]) })
      const links = hrefs(html)
      expect(links.length).toBeGreaterThan(0)
      for (const l of links) expect(allowedInClient(l), `href non ammesso: /${l}`).toBe(true)
    }
  })
})

describe('Home: sceglie la pagina iniziale dalla vista', () => {
  it('Vista cliente: A che punto siamo', () => {
    expect(render('', { mode: 'cliente', home: true })).toContain('A che punto siamo')
  })

  it('vista completa: la Situazione', () => {
    const html = render('', { mode: 'completa', home: true })
    expect(html).toContain('<h1>Situazione</h1>')
    expect(html).not.toContain('Le richieste')
  })
})
