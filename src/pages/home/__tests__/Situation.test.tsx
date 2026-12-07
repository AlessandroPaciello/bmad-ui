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
const today = new Date().toISOString().slice(0, 10)

const files = {
  '_bmad/custom/ticketing-store-config.toml': `[tickets]\nstore = "github"\n`,
  [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\ntracker_id: "1"\n---\n\n## Requirements\n\n1. **R1 (FR1):** Uno.\n2. **R2 (FR2):** Due.\n`,
  [`${T}/tickets.toml`]: `[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "Editor"\ncovers = ["R1"]\n`,
  [`${EA}/epic-a.md`]: `---\ntype: epic\ntitle: Editor\nparent: initiative-x\n---\n\n## Requirements\n\n### R1 (parent R1): Uno\nTesto.\n`,
  [`${EA}/tickets/s1.md`]: story(1, 'done', 'covers: [R1]\ntracker_id: "9"\n'),
  [`${EA}/tickets/s2.md`]: story(2, 'blocked', 'covers: [R1]\n'),
  [`${EA}/tickets/s3.md`]: story(3, 'backlog', 'after: [2]\n'),
  [`${O}/.memlog.md`]: `---\ntopic: X\nupdated: ${today}\n---\n\n- (decision) Niente drag and drop.\n`,
}

const gh = (number: number, extra: Partial<GhIssue> = {}): GhIssue => ({
  number, title: `Issue ${number}`, url: '', state: 'OPEN', labels: [], blockedBy: [], assignees: [], updatedAt: '', ...extra,
})

let project = build(files)
let issues: IssuesState = { kind: 'no-token' }
vi.mock('@/entities/project/model/store', () => ({ useReady: () => ({ project, issues }) }))

const { Situation } = await import('../ui/Situation')

function render(p = project, i: IssuesState = issues) {
  project = p
  issues = i
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={['/o/r/main']}>
      <Routes>
        <Route path="/:owner/:repo/:ref" element={<Situation />} />
      </Routes>
    </MemoryRouter>,
  )
}

const ready = (p = build(files), list: GhIssue[] = []): IssuesState => ({ kind: 'ready', report: matchIssues(p, list), repo: 'o/r', fetchedAt: new Date(), truncated: false })

describe('Situazione', () => {
  it('ha le tre misure allo stesso livello, ognuna con il suo dettaglio', () => {
    const html = render()
    for (const t of ['>Epic<', '>Milestone<', '>Requisiti<']) expect(html).toContain(t)
    expect(html).toContain('/o/r/main/tree')
    expect(html).toContain('/o/r/main/trace')
    expect(html).toContain('0 / 1 chiusi')
    expect(html).toContain('2 totali')
  })

  it('richiede attenzione: bloccate con da cosa aspettano e requisiti non coperti', () => {
    const html = render()
    expect(html).toContain('Bloccate')
    expect(html).toContain('blocco scritto a mano')
    expect(html).toContain('aspetta #2')
    expect(html).toContain('Requisiti non coperti:')
    expect(html).toContain('R2')
    expect(html).toContain('Vedi Requisiti')
  })

  it('molte bloccate: ne mostra alcune e rimanda al Kanban; le attese lunghe si abbreviano', () => {
    const many = build({
      ...files,
      ...Object.fromEntries([5, 6, 7, 8, 9].map((n) => [`${EA}/tickets/s${n}.md`, story(n, 'blocked')])),
      [`${EA}/tickets/s4.md`]: story(4, 'backlog', 'after: [5, 6, 7, 8, 9]\n'),
    })
    const html = render(many)
    expect(html).toMatch(/e altre \d+: <a[^>]*\/o\/r\/main\/board/)
    expect(html).toContain('aspetta #5, #6, #7 e altre 2')
  })

  it('lo stato bloccato è anche scritto, non solo colorato', () => {
    expect(render()).toContain('■ bloccata')
  })

  it('prima visita: lo dice e usa gli ultimi 7 giorni', () => {
    const html = render()
    expect(html).toContain('Prima visita')
    expect(html).toContain('ultimi 7 giorni')
  })

  it('cosa è cambiato: decisioni recenti con rimando a tutte le decisioni', () => {
    const html = render()
    expect(html).toContain('Cosa è cambiato')
    expect(html).toContain('Decisione:')
    expect(html).toContain('Niente drag and drop.')
    expect(html).toContain('Tutte le decisioni')
    expect(html).toContain('/o/r/main/timeline')
  })

  it('senza token: le milestone spiegano cosa manca e come collegarlo, i dati dei file restano', () => {
    const html = render(build(files), { kind: 'no-token' })
    expect(html).toContain('senza token non si vedono')
    expect(html).toContain('Collega un token GitHub')
    expect(html).toContain('Bloccate')
    expect(html).toContain('Le story chiuse non compaiono')
  })

  it('store non GitHub: spiega perché non ci sono milestone', () => {
    expect(render(build(files), { kind: 'off', store: 'repo' })).toContain('«repo»')
  })

  it('con le issue: avanzamento delle milestone e segnale GitHub discreto', () => {
    const p = build(files)
    const html = render(p, ready(p, [gh(9, { state: 'CLOSED', milestone: { number: 1, title: 'v1 MVP' }, labels: ['story'] }), gh(60, { milestone: { number: 1, title: 'v1 MVP' } })]))
    expect(html).toContain('v1 MVP')
    expect(html).toContain('/o/r/main/milestone/1')
    expect(html).toContain('/o/r/main/milestone"')
    expect(html).toContain('GitHub:')
    expect(html).toContain('disallineament')
    expect(html).toContain('/o/r/main/maintenance')
    expect(html).not.toContain('Le story chiuse non compaiono')
  })

  it('niente da segnalare: lo dice invece di restare vuota', () => {
    const clean = build({
      [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\n---\n\n## Requirements\n\n1. **R1 (FR1):** Uno.\n`,
      [`${T}/tickets.toml`]: `[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "Editor"\ncovers = ["R1"]\n`,
      [`${EA}/epic-a.md`]: `---\ntype: epic\ntitle: Editor\nparent: initiative-x\n---\n`,
      [`${EA}/tickets/s1.md`]: story(1, 'in-progress', 'covers: [R1]\n'),
    })
    const html = render(clean, { kind: 'no-token' })
    expect(html).toContain('Niente richiede attenzione')
    expect(html).toContain('Niente di nuovo')
  })

  it('progetto senza initiative: messaggio con uscite, nessun errore', () => {
    const html = render(build({ '_bmad-output/note.md': '# Nota\n' }), { kind: 'off', store: 'repo' })
    expect(html).toContain('Nessuna initiative trovata')
    expect(html).toContain('/o/r/main/files')
    expect(html).toContain('/o/r/main/specs')
    expect(html).toContain('Nessun epic')
  })
})
