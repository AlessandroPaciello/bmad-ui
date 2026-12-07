import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { build } from '@/entities/project/__tests__/helpers'
import { matchIssues, type GhIssue } from '@/entities/project'
import type { IssuesState } from '@/entities/project'

const O = '_bmad-output/initiative-x'
const T = `${O}/tickets`
const EA = `${T}/epic-a`
const story = (id: number, status: string, extra = '') => `---\nid: ${id}\ntype: story\ntitle: Story ${id}\nstatus: ${status}\n${extra}---\n`

const project = build({
  '_bmad/custom/ticketing-store-config.toml': `[tickets]\nstore = "github"\n`,
  [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\ntracker_id: "1"\n---\n`,
  [`${T}/tickets.toml`]: `[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "Editor"\n`,
  [`${EA}/epic-a.md`]: `---\ntype: epic\ntitle: Editor\nparent: initiative-x\ntracker_id: "76"\n---\n`,
  [`${EA}/tickets/s1.md`]: story(1, 'done', 'tracker_id: "9"\n'),
  [`${EA}/tickets/s2.md`]: story(2, 'backlog', 'tracker_id: "10"\nafter: [3]\n'),
  [`${EA}/tickets/s3.md`]: story(3, 'in-progress', 'tracker_id: "11"\n'),
})

const gh = (number: number, extra: Partial<GhIssue> = {}): GhIssue => ({
  number, title: `Issue ${number}`, url: '', state: 'OPEN', labels: [], blockedBy: [], assignees: [], updatedAt: '2026-12-01T00:00:00Z', ...extra,
})
const FUTURE = '2099-12-20T00:00:00Z'
const list = [
  gh(9, { milestone: { number: 1, title: 'v1 MVP', dueOn: FUTURE }, state: 'CLOSED' }),
  gh(10, { milestone: { number: 1, title: 'v1 MVP', dueOn: FUTURE } }),
  gh(11, { milestone: { number: 1, title: 'v1 MVP', dueOn: FUTURE } }),
  gh(30, { milestone: { number: 1, title: 'v1 MVP', dueOn: FUTURE } }),
  gh(50, { milestone: { number: 2, title: 'v0', dueOn: '2020-01-01T00:00:00Z' }, state: 'CLOSED' }),
  gh(51, { milestone: { number: 3, title: 'Vecchia', dueOn: '2020-01-01T00:00:00Z' } }),
  gh(52, { milestone: { number: 4, title: 'Senza data' } }),
]

let issues: IssuesState = { kind: 'ready', report: matchIssues(project, list), repo: 'o/r', fetchedAt: new Date(), truncated: false }
vi.mock('@/entities/project/model/store', () => ({ useReady: () => ({ project, issues }) }))

const { MilestoneView } = await import('../ui/MilestoneView')

function render(path = '/o/r/main/milestone', state?: IssuesState) {
  if (state) issues = state
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/:owner/:repo/:ref/milestone" element={<MilestoneView />} />
        <Route path="/:owner/:repo/:ref/milestone/:number" element={<MilestoneView />} />
      </Routes>
    </MemoryRouter>,
  )
}
const ready = (l: GhIssue[] = list): IssuesState => ({ kind: 'ready', report: matchIssues(project, l), repo: 'o/r', fetchedAt: new Date(), truncated: false })

describe('MilestoneView', () => {
  it('senza numero apre la prima milestone con lavoro aperto', () => {
    const html = render('/o/r/main/milestone', ready())
    expect(html).toContain('v1 MVP')
    expect(html).toContain('25%')
    expect(html).toContain('1 / 4 issue chiuse')
  })

  it('scadenza, epic coinvolti e selettore con le altre milestone', () => {
    const html = render('/o/r/main/milestone/1')
    expect(html).toContain('tra ')
    expect(html).toContain('giorni')
    expect(html).toContain('Editor')
    expect(html).toContain('<option value="2">v0 (1/1)</option>')
  })

  it('aperte: story collegata con stato e blocco, e issue senza story dichiarata come tale', () => {
    const html = render('/o/r/main/milestone/1')
    expect(html).toContain('Aperte')
    expect(html).toContain('/o/r/main/ticket/epic-a/2')
    expect(html).toContain('■ bloccata')
    expect(html).toContain('senza story collegata')
    expect(html).toContain('/o/r/main/issue/30')
  })

  it('chiuse di recente, con quando', () => {
    const html = render('/o/r/main/milestone/1')
    expect(html).toContain('Chiuse di recente')
    expect(html).toMatch(/oggi|ieri|\d+ giorni fa/)
  })

  it('tutte chiuse: lo dice', () => {
    expect(render('/o/r/main/milestone/2')).toContain('Tutte le issue di questa milestone sono chiuse.')
  })

  it('scaduta con lavoro aperto: segnalata a parole', () => {
    const html = render('/o/r/main/milestone/3')
    expect(html).toContain('scaduta da')
    expect(html).toContain('in ritardo')
  })

  it('senza scadenza lo dice', () => {
    expect(render('/o/r/main/milestone/4')).toContain('la milestone non ha una data')
  })

  it('milestone inesistente: messaggio con uscita, selettore ancora disponibile', () => {
    const html = render('/o/r/main/milestone/42')
    expect(html).toContain('Milestone non trovata')
    expect(html).toContain('torna alla Situazione')
    expect(html).toContain('aria-label="Milestone"')
  })

  it('nessuna issue con milestone: stato vuoto con uscita', () => {
    const html = render('/o/r/main/milestone', ready([gh(1)]))
    expect(html).toContain('Nessuna issue ha una milestone')
    expect(html).toContain('/o/r/main/maintenance?tab=tutte')
  })

  it('senza token: spiega e rimanda ai dati dei file', () => {
    const html = render('/o/r/main/milestone', { kind: 'no-token' })
    expect(html).toContain('senza token non si vedono')
    expect(html).toContain('Collega un token GitHub')
    expect(html).toContain('i dati dei file restano disponibili')
    expect(html).toContain('/o/r/main/tree')
  })

  it('store non GitHub: spiega perché', () => {
    expect(render('/o/r/main/milestone', { kind: 'off', store: 'repo' })).toContain('«repo»')
  })
})
