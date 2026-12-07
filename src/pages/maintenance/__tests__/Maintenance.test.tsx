import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { build } from '@/entities/project/__tests__/helpers'
import { matchIssues, type GhIssue } from '@/entities/project'
import type { IssuesState } from '@/entities/project'

const O = '_bmad-output/initiative-x'
const T = `${O}/tickets`
const EA = `${T}/epic-a`

const project = build({
  '_bmad/custom/ticketing-store-config.toml': `[tickets]\nstore = "github"\n`,
  [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\ntracker_id: "1"\n---\n`,
  [`${T}/tickets.toml`]: `[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "Editor"\n`,
  [`${EA}/epic-a.md`]: `---\ntype: epic\ntitle: Editor\nparent: initiative-x\ntracker_id: "76"\n---\n`,
  [`${EA}/tickets/tickets.toml`]: `[[entry]]\nid = 1\ntitle = "Uno"\n\n[[entry]]\nid = 2\ntitle = "Due"\n\n[[entry]]\nid = 3\ntitle = "Tre"\n`,
  [`${EA}/tickets/s1.md`]: `---\nid: 1\ntype: story\ntitle: Uno\nstatus: backlog\ntracker_id: "9"\n---\n`,
  [`${EA}/tickets/s2.md`]: `---\nid: 2\ntype: story\ntitle: Due\nstatus: backlog\ntracker_id: "10"\n---\n`,
  [`${EA}/tickets/s3.md`]: `---\nid: 3\ntype: story\ntitle: Tre\nstatus: backlog\ntracker_id: "99"\n---\n`,
})

const gh = (number: number, extra: Partial<GhIssue> = {}): GhIssue => ({
  number, title: `Issue ${number}`, url: '', state: 'OPEN', labels: [], blockedBy: [], assignees: [], updatedAt: '2026-12-01T00:00:00Z', ...extra,
})
// #9 e #10 senza il padre e fuori milestone: differenze. #99 manca. #50 è BMAD senza file.
const list = [gh(76, { labels: ['epic'], milestone: { number: 1, title: 'X' } }), gh(9, { labels: ['story'] }), gh(10, { labels: ['story'] }), gh(50, { labels: ['story'] })]
const ready = (): IssuesState => ({ kind: 'ready', report: matchIssues(project, list), repo: 'o/r', fetchedAt: new Date(), truncated: false })

let issues: IssuesState = ready()
vi.mock('@/entities/project/model/store', () => ({ useReady: () => ({ project, issues, reloadIssues: () => {} }) }))
const { Maintenance } = await import('../ui/Maintenance')

function render(search = '', state?: IssuesState) {
  if (state) issues = state
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[`/o/r/main/maintenance${search}`]}>
      <Routes>
        <Route path="/:owner/:repo/:ref/maintenance" element={<Maintenance />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('Manutenzione GitHub', () => {
  it('sta in Progetto e ha le tre schede con i conteggi', () => {
    const html = render('', ready())
    expect(html).toContain('Progetto › Manutenzione GitHub')
    expect(html).toContain('<h1>Manutenzione GitHub</h1>')
    expect(html).toMatch(/Differenze \d+/)
    expect(html).toMatch(/Da sistemare 2/) // una issue BMAD senza file e un tracker_id senza issue
    expect(html).toContain('Tutte le issue 4')
  })

  it('apre le Differenze di default', () => {
    expect(render('', ready())).toMatch(/aria-pressed="true"[^>]*>Differenze/)
  })

  it('?tab= sceglie la scheda: da sistemare e tutte le issue', () => {
    expect(render('?tab=da-sistemare', ready())).toMatch(/aria-pressed="true"[^>]*>Da sistemare/)
    expect(render('?tab=tutte', ready())).toMatch(/aria-pressed="true"[^>]*>Tutte le issue/)
  })

  it('un valore sconosciuto di ?tab= apre le Differenze', () => {
    expect(render('?tab=boh', ready())).toMatch(/aria-pressed="true"[^>]*>Differenze/)
  })

  it('?ticket= mostra le differenze di una sola story, anche se la scheda dice altro', () => {
    const html = render('?tab=tutte&ticket=epic-a%231', ready())
    expect(html).toMatch(/aria-pressed="true"[^>]*>Differenze/)
  })

  it('senza token: lo spiega, rimanda ai dati dei file e non mostra le schede', () => {
    const html = render('', { kind: 'no-token' })
    expect(html).toContain('serve un')
    expect(html).toContain('/o/r/main/tree')
    expect(html).toContain('torna alla Situazione')
    expect(html).not.toContain('Da sistemare')
  })

  it('store non GitHub: spiega perché e offre le stesse uscite', () => {
    const html = render('', { kind: 'off', store: 'repo' })
    expect(html).toContain('«repo»')
    expect(html).toContain('/o/r/main/tree')
  })

  it('errore di lettura: mostra il messaggio e permette di rileggere', () => {
    const html = render('', { kind: 'error', message: 'Limite di richieste GitHub raggiunto' })
    expect(html).toContain('Limite di richieste GitHub raggiunto')
    expect(html).toContain('Rileggi issue')
  })

  it('in lettura: avvisa e non offre ancora di rileggere', () => {
    const html = render('', { kind: 'loading' })
    expect(html).toContain('Lettura delle issue GitHub')
    expect(html).toMatch(/disabled[^>]*>↻ Rileggi issue/)
  })
})
