import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { matchIssues, type GhIssue } from '@/entities/project'
import { build } from '@/entities/project/__tests__/helpers'
import type { IssuesState } from '@/entities/project'

const O = '_bmad-output/initiative-x'
const T = `${O}/tickets`
const EA = `${T}/epic-a`

const project = build({
  '_bmad/custom/ticketing-store-config.toml': `[tickets]\nstore = "github"\n`,
  [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\ntracker_id: "1"\n---\n`,
  [`${T}/tickets.toml`]: `[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "Editor"\n`,
  [`${EA}/epic-a.md`]: `---\ntype: epic\ntitle: Editor\nparent: initiative-x\ntracker_id: "76"\n---\n`,
  [`${EA}/tickets/tickets.toml`]: `[[entry]]\nid = 1\ntitle = "Uno"\n\n[[entry]]\nid = 2\ntitle = "Pannello proprietà"\nafter = [1]\n`,
  [`${EA}/tickets/story-uno.md`]: `---\nid: 1\ntype: story\ntitle: Uno\nstatus: backlog\ntracker_id: "9"\n---\n`,
  [`${EA}/tickets/story-due.md`]: `---\nid: 2\ntype: story\ntitle: Pannello proprietà\nstatus: backlog\ntracker_id: "42"\n---\n`,
})

const gh = (number: number, extra: Partial<GhIssue> = {}): GhIssue => ({
  number, title: `Issue ${number}`, url: `https://github.com/o/r/issues/${number}`, state: 'OPEN', labels: [], blockedBy: [], assignees: [], updatedAt: '', ...extra,
})
const report = matchIssues(project, [gh(76, { labels: ['epic'] }), gh(9), gh(42, { labels: ['story'], assignees: ['luca'], milestone: { number: 1, title: 'v1' } }), gh(57)])

let issues: IssuesState = { kind: 'ready', report, repo: 'o/r', fetchedAt: new Date(), truncated: false }
vi.mock('@/entities/project/model/store', () => ({ useReady: () => ({ project, issues, reloadIssues: () => {} }) }))

const { IssueView } = await import('../ui/IssueView')

function render(number: string, state?: IssuesState) {
  if (state) issues = state
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[`/o/r/main/issue/${number}`]}>
      <Routes>
        <Route path="/:owner/:repo/:ref/issue/:number" element={<IssueView />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('IssueView', () => {
  it('issue collegata a un ticket: posizione, stato, blocco e link alla scheda', () => {
    const html = render('42', { kind: 'ready', report, repo: 'o/r', fetchedAt: new Date(), truncated: false })
    expect(html).toContain('COLLEGATA A')
    expect(html).toContain('Editor')
    expect(html).toContain('Story 2 · Pannello proprietà')
    expect(html).toContain('■ bloccata')
    expect(html).toContain('Apri la scheda ticket')
    expect(html).toContain('/o/r/main/ticket/epic-a/2')
    expect(html).toContain('assegnata a luca')
    expect(html).toContain('Apri su GitHub')
  })

  it('issue senza ticket: lo dice e offre Manutenzione GitHub', () => {
    const html = render('57')
    expect(html).toContain('Nessun ticket collegato a questa issue.')
    expect(html).toContain('Vai a Manutenzione GitHub')
    expect(html).toContain('nessun assegnatario')
  })

  it('issue di un epic: mostra epic e link', () => {
    const html = render('76')
    expect(html).toContain('Epic · Editor')
  })

  it('numero non trovato: messaggio e due uscite', () => {
    const html = render('999')
    expect(html).toContain('Nessun ticket con questo numero')
    expect(html).toContain('#999')
    expect(html).toContain('Cerca di nuovo')
    expect(html).toContain('Apri Manutenzione GitHub')
  })

  it('numero non valido: non crasha e offre le stesse uscite', () => {
    const html = render('abc')
    expect(html).toContain('Issue non valida')
    expect(html).toContain('Cerca di nuovo')
  })

  it('senza token: i dati dei file restano raggiungibili', () => {
    const html = render('42', { kind: 'no-token' })
    expect(html).toContain('Senza token')
    expect(html).toContain('/o/r/main/tree')
  })

  it('store non GitHub: spiega perché e rimanda ai file', () => {
    const html = render('42', { kind: 'off', store: 'repo' })
    expect(html).toContain('«repo»')
    expect(html).toContain('/o/r/main/files')
  })

  it('errore di lettura: mostra il messaggio e permette di riprovare', () => {
    const html = render('42', { kind: 'error', message: 'Rate limit superato' })
    expect(html).toContain('Rate limit superato')
    expect(html).toContain('Riprova a leggere le issue')
  })
})
