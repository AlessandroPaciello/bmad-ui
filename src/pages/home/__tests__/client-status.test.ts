import { describe, expect, it } from 'vitest'
import { clientEpics, clientNews, requests, searchRequests, updatedLabel } from '../model/client-status'
import { matchIssues, type GhIssue } from '@/entities/project'
import { requirementTitle } from '@/entities/project'
import { build } from '@/entities/project/__tests__/helpers'

const O = '_bmad-output/initiative-x'
const T = `${O}/tickets`
const EA = `${T}/epic-a`
const EB = `${T}/epic-b`
const story = (id: number, status: string, covers: string, extra = '') => `---\nid: ${id}\ntype: story\ntitle: T${id}\nstatus: ${status}\ncovers: [${covers}]\n${extra}---\n`

const project = build({
  '_bmad/custom/ticketing-store-config.toml': `[tickets]\nstore = "github"\n`,
  [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\n---\n\n## Requirements\n\n1. **R1 (FR1):** Creare una pagina con il suo titolo.\n2. **R2 (FR2):** Modificare le proprietà di un blocco.\n3. **R3 (FR3):** Pubblicare una pagina.\n4. **R4 (FR4):** Programmare la pubblicazione.\n5. **R5 (FR5):** Caricare immagini.\n`,
  [`${T}/tickets.toml`]: `[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "Fondamenta"\ncovers = ["R1", "R2", "R5"]\n\n[[epic]]\nid = 2\nslug = "epic-b"\ntitle = "Editor"\ncovers = ["R3"]\n`,
  [`${EA}/epic-a.md`]: `---\ntype: epic\ntitle: Fondamenta\nparent: initiative-x\n---\n`,
  [`${EB}/epic-b.md`]: `---\ntype: epic\ntitle: Editor\nparent: initiative-x\n---\n`,
  [`${EA}/tickets/s1.md`]: story(1, 'done', 'R1', 'tracker_id: "9"\n'),
  [`${EA}/tickets/s2.md`]: story(2, 'done', 'R2'),
  [`${EA}/tickets/s3.md`]: story(3, 'backlog', 'R2'),
  [`${EB}/tickets/s1.md`]: story(1, 'backlog', 'R3'),
  [`${O}/.memlog.md`]: `---\ntopic: X\nupdated: 2026-12-05T10:00\n---\n\n- (decision) Niente drag and drop.\n`,
  [`${O}/spec/SPEC.md`]: `---\ntitle: SPEC\nupdated: 2026-12-05\n---\n# SPEC\n`,
})

const NOW = Date.parse('2026-12-06T12:00:00')
const gh = (number: number, extra: Partial<GhIssue> = {}): GhIssue => ({
  number, title: `Issue ${number}`, url: '', state: 'OPEN', labels: [], blockedBy: [], assignees: [], updatedAt: '', ...extra,
})

describe('richieste', () => {
  const list = requests(project)
  const byId = (id: string) => list.find((r) => r.id === id)!

  it('ogni requisito è una richiesta con il suo stato a parole', () => {
    expect(list.map((r) => [r.id, r.state])).toEqual([
      ['R1', 'done'],
      ['R2', 'active'],
      ['R3', 'planned'],
      ['R4', 'unplanned'], // nessun epic la copre
      ['R5', 'unplanned'], // coperta da un epic ma senza story
    ])
  })

  it('titolo, riferimenti all\'initiative ed epic che la realizzano', () => {
    expect(byId('R1')).toMatchObject({ title: 'Creare una pagina con il suo titolo.', refs: ['FR1'], epics: ['Fondamenta'] })
    expect(byId('R3').epics).toEqual(['Editor'])
    expect(byId('R4').epics).toEqual([])
  })

  it('conta le story fatte', () => {
    expect([byId('R2').done, byId('R2').total]).toEqual([1, 2])
  })
})

describe('requestState: una story in lavorazione vale "in corso"', () => {
  const state = (b1: string) => {
    const p = build({
      [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\n---\n\n## Requirements\n\n1. **R1 (FR1):** Uno.\n`,
      [`${T}/tickets.toml`]: `[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "A"\ncovers = ["R1"]\n`,
      [`${EA}/epic-a.md`]: `---\ntype: epic\ntitle: A\nparent: initiative-x\n---\n`,
      [`${EA}/tickets/s1.md`]: story(1, b1, 'R1'),
    })
    return requests(p)[0].state
  }

  it('in lavorazione o in review: in corso, anche se nessuna è ancora fatta', () => {
    expect(state('in-progress')).toBe('active')
    expect(state('review')).toBe('active')
  })

  it('in coda: pianificata; fatta: fatto', () => {
    expect(state('backlog')).toBe('planned')
    expect(state('ready')).toBe('planned')
    expect(state('done')).toBe('done')
  })
})

describe('searchRequests', () => {
  const list = requests(project)
  const ids = (q: string) => searchRequests(list, q).map((r) => r.id)

  it('senza testo restituisce tutte', () => {
    expect(ids('')).toHaveLength(5)
    expect(ids('   ')).toHaveLength(5)
  })

  it('cerca per id, riferimento FR e parole del titolo, senza maiuscole né accenti', () => {
    expect(ids('r2')).toEqual(['R2'])
    expect(ids('FR3')).toEqual(['R3'])
    expect(ids('PROPRIETA')).toEqual(['R2'])
    expect(ids('pubblica')).toEqual(['R3', 'R4'])
  })

  it('più parole: devono esserci tutte', () => {
    expect(ids('pubblicare pagina')).toEqual(['R3'])
    expect(ids('pubblicare immagini')).toEqual([])
  })

  it('cerca anche tra gli epic', () => {
    expect(ids('fondamenta')).toEqual(['R1', 'R2', 'R5'])
  })

  it('una richiesta che non c\'è non dà risultati', () => {
    expect(ids('esportazione pdf a colori')).toEqual([])
  })
})

describe('epic e aggiornamento', () => {
  it('avanzamento per epic nell\'ordine di build', () => {
    expect(clientEpics(project).map((e) => [e.epic.title, e.pct])).toEqual([['Fondamenta', 67], ['Editor', 0]])
  })

  it('aggiornato: minuti, ore, ieri e giorni', () => {
    expect(updatedLabel('2026-12-06T11:59:40', NOW)).toBe('aggiornato adesso')
    expect(updatedLabel('2026-12-06T11:15:00', NOW)).toBe('aggiornato 45 minuti fa')
    expect(updatedLabel('2026-12-06T10:00:00', NOW)).toBe('aggiornato 2 ore fa')
    expect(updatedLabel('2026-12-06T11:00:00', NOW)).toBe('aggiornato 1 ora fa')
    expect(updatedLabel('2026-12-05T08:00:00', NOW)).toBe('aggiornato ieri')
    expect(updatedLabel('2026-12-01T08:00:00', NOW)).toBe('aggiornato 5 giorni fa')
  })

  it('senza data valida non dice nulla', () => {
    expect(updatedLabel(undefined, NOW)).toBeUndefined()
    expect(updatedLabel('boh', NOW)).toBeUndefined()
  })
})

describe('novità', () => {
  const report = matchIssues(project, [gh(9, { labels: ['story'], state: 'CLOSED', updatedAt: '2026-12-05T08:00:00Z' })])

  it('story chiuse e decisioni, non i documenti aggiornati', () => {
    const news = clientNews(project, report, NOW)
    expect(news.map((n) => n.kind).sort()).toEqual(['closed', 'decision'])
  })

  it('senza issue restano le decisioni', () => {
    expect(clientNews(project, undefined, NOW).map((n) => n.kind)).toEqual(['decision'])
  })

  it('rispetta periodo e limite', () => {
    expect(clientNews(project, report, NOW, 0.1)).toEqual([])
    expect(clientNews(project, report, NOW, 14, 1)).toHaveLength(1)
  })
})

describe('requirementTitle', () => {
  it('prima riga senza markdown, accorciata', () => {
    expect(requirementTitle('**Il sistema** `fa` _cose_\nseconda riga')).toBe('Il sistema fa cose')
    expect(requirementTitle('x'.repeat(200), 20)).toHaveLength(20)
    expect(requirementTitle('')).toBe('')
  })
})
