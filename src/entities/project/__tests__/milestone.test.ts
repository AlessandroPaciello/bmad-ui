import { describe, expect, it } from 'vitest'
import { dueInfo, dueLabel, milestoneChoices, milestoneDetail } from '../model/milestone'
import { matchIssues, type GhIssue } from '../model/issues'
import { build } from './helpers'

const O = '_bmad-output/initiative-x'
const T = `${O}/tickets`
const EA = `${T}/epic-a`
const EB = `${T}/epic-b`
const story = (id: number, status: string, extra = '') => `---\nid: ${id}\ntype: story\ntitle: T${id}\nstatus: ${status}\n${extra}---\n`

/** epic-a su #76 (story 1 → #9 fatta, 2 → #10 bloccata da 1? no: 2 aspetta 3) ; epic-b su #80 (story 1 → #20). */
const project = build({
  '_bmad/custom/ticketing-store-config.toml': `[tickets]\nstore = "github"\n`,
  [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\ntracker_id: "1"\n---\n`,
  [`${T}/tickets.toml`]: `[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "A"\n\n[[epic]]\nid = 2\nslug = "epic-b"\ntitle = "B"\n`,
  [`${EA}/epic-a.md`]: `---\ntype: epic\ntitle: A\nparent: initiative-x\ntracker_id: "76"\n---\n`,
  [`${EB}/epic-b.md`]: `---\ntype: epic\ntitle: B\nparent: initiative-x\ntracker_id: "80"\n---\n`,
  [`${EA}/tickets/s1.md`]: story(1, 'done', 'tracker_id: "9"\n'),
  [`${EA}/tickets/s2.md`]: story(2, 'backlog', 'tracker_id: "10"\nafter: [3]\n'),
  [`${EA}/tickets/s3.md`]: story(3, 'in-progress', 'tracker_id: "11"\n'),
  [`${EB}/tickets/s1.md`]: story(1, 'backlog', 'tracker_id: "20"\n'),
})

const ms = (number: number, title: string, dueOn?: string) => ({ number, title, ...(dueOn ? { dueOn } : {}) })
const gh = (number: number, extra: Partial<GhIssue> = {}): GhIssue => ({
  number, title: `Issue ${number}`, url: '', state: 'OPEN', labels: [], blockedBy: [], assignees: [], updatedAt: '2026-12-01T00:00:00Z', ...extra,
})
const NOW = Date.parse('2026-12-06T12:00:00')
const V1 = ms(1, 'v1 · MVP', '2026-12-20T00:00:00Z')

const report = matchIssues(project, [
  gh(76, { milestone: V1, labels: ['epic'] }),
  gh(9, { milestone: V1, state: 'CLOSED', updatedAt: '2026-12-04T10:00:00Z' }),
  gh(10, { milestone: V1 }),
  gh(11, { milestone: V1, state: 'CLOSED', updatedAt: '2026-12-05T10:00:00Z' }),
  gh(20, { milestone: V1 }),
  gh(30, { milestone: V1 }), // issue senza story BMAD
  gh(99, { milestone: ms(2, 'v0', '2026-10-01T00:00:00Z'), state: 'CLOSED' }),
  gh(98),
])

describe('dueInfo e dueLabel', () => {
  it('conta i giorni di calendario, anche se la scadenza è a mezzanotte UTC', () => {
    expect(dueInfo('2026-12-20T00:00:00Z', NOW)?.daysLeft).toBe(14)
    expect(dueInfo('2026-12-06T00:00:00Z', NOW)?.daysLeft).toBe(0)
    expect(dueInfo('2026-12-03T00:00:00Z', NOW)?.daysLeft).toBe(-3)
  })

  it('senza data valida non c\'è scadenza', () => {
    expect(dueInfo(undefined, NOW)).toBeUndefined()
    expect(dueInfo('boh', NOW)).toBeUndefined()
  })

  it('la frase dice se è tra quanto o da quanto', () => {
    expect(dueLabel({ dueOn: '2026-12-20T00:00:00Z', daysLeft: 14 })).toBe('20 dic · tra 14 giorni')
    expect(dueLabel({ dueOn: '2026-12-07T00:00:00Z', daysLeft: 1 })).toContain('domani')
    expect(dueLabel({ dueOn: '2026-12-06T00:00:00Z', daysLeft: 0 })).toContain('oggi')
    expect(dueLabel({ dueOn: '2026-12-03T00:00:00Z', daysLeft: -3 })).toBe('3 dic · scaduta da 3 giorni')
    expect(dueLabel({ dueOn: '2026-12-05T00:00:00Z', daysLeft: -1 })).toContain('scaduta ieri')
  })
})

describe('milestoneChoices', () => {
  it('prima le milestone con lavoro aperto, con scadenza e avanzamento', () => {
    expect(milestoneChoices(report)).toEqual([
      { number: 1, title: 'v1 · MVP', closed: 2, total: 6, dueOn: '2026-12-20T00:00:00Z' },
      { number: 2, title: 'v0', closed: 1, total: 1, dueOn: '2026-10-01T00:00:00Z' },
    ])
  })
})

describe('milestoneDetail', () => {
  const d = milestoneDetail(project, report, 1, NOW)!

  it('avanzamento e scadenza', () => {
    expect([d.closed, d.total, d.pct]).toEqual([2, 6, 33])
    expect(d.due).toMatchObject({ daysLeft: 14 })
    expect(d.title).toBe('v1 · MVP')
  })

  it('aperte con la story collegata e il blocco; chiuse dalla più recente', () => {
    expect(d.open.map((x) => x.issue.number)).toEqual([76, 10, 20, 30])
    const i10 = d.open.find((x) => x.issue.number === 10)!
    expect(i10.ticket?.key).toBe('epic-a#2')
    expect(i10.block?.blocked).toBe(true)
    expect(d.closedIssues.map((x) => x.issue.number)).toEqual([11, 9])
  })

  it('una issue senza story BMAD resta nell\'elenco, senza collegamenti', () => {
    const i30 = d.open.find((x) => x.issue.number === 30)!
    expect(i30.ticket).toBeUndefined()
    expect(i30.epic).toBeUndefined()
  })

  it('epic coinvolti, anche quando la issue è l\'epic stesso, nell\'ordine di build', () => {
    expect(d.epics.map((e) => e.slug)).toEqual(['epic-a', 'epic-b'])
    const only = milestoneDetail(project, matchIssues(project, [gh(76, { milestone: V1 })]), 1, NOW)!
    expect(only.epics.map((e) => e.slug)).toEqual(['epic-a'])
  })

  it('una milestone senza scadenza non ha due', () => {
    const r = matchIssues(project, [gh(9, { milestone: ms(5, 'senza data') })])
    expect(milestoneDetail(project, r, 5, NOW)!.due).toBeUndefined()
  })

  it('numero inesistente: niente', () => {
    expect(milestoneDetail(project, report, 42, NOW)).toBeUndefined()
  })
})
