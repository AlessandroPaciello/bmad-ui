import { describe, expect, it } from 'vitest'
import { lookupIssue, parseIssueQuery } from '../model/issue-view'
import { matchIssues, type GhIssue } from '../model/issues'
import { build } from './helpers'

const O = '_bmad-output/initiative-x'
const T = `${O}/tickets`
const EA = `${T}/epic-a`

/** Epic A su #76; story 1 su #9; story 2 su #10 e dipende dalla 1 (non ancora fatta). */
const project = () =>
  build({
    '_bmad/custom/ticketing-store-config.toml': `[tickets]\nstore = "github"\n`,
    [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\ntracker_id: "1"\n---\n`,
    [`${T}/tickets.toml`]: `[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "A"\n`,
    [`${EA}/epic-a.md`]: `---\ntype: epic\ntitle: A\nparent: initiative-x\ntracker_id: "76"\n---\n`,
    [`${EA}/tickets/tickets.toml`]: `[[entry]]\nid = 1\ntitle = "Uno"\n\n[[entry]]\nid = 2\ntitle = "Due"\nafter = [1]\n`,
    [`${EA}/tickets/story-uno.md`]: `---\nid: 1\ntype: story\ntitle: Uno\nstatus: backlog\ntracker_id: "9"\n---\n`,
    [`${EA}/tickets/story-due.md`]: `---\nid: 2\ntype: story\ntitle: Due\nstatus: backlog\ntracker_id: "10"\n---\n`,
  })

const gh = (number: number, extra: Partial<GhIssue> = {}): GhIssue => ({
  number, title: `#${number}`, url: `https://github.com/o/r/issues/${number}`, state: 'OPEN', labels: [], blockedBy: [], assignees: [], updatedAt: '', ...extra,
})

const p = project()
const report = matchIssues(p, [gh(76, { labels: ['epic'] }), gh(9, { labels: ['story'], parent: 76 }), gh(10, { labels: ['story'], parent: 76 }), gh(52)])

describe('parseIssueQuery', () => {
  it('riconosce #numero, anche con spazi', () => {
    expect(parseIssueQuery('#42')).toBe(42)
    expect(parseIssueQuery('  #42 ')).toBe(42)
    expect(parseIssueQuery('# 7')).toBe(7)
  })

  it('ignora testo che non è solo un numero di issue', () => {
    for (const q of ['42', '#', '#abc', '#42 pannello', 'story #42', '', '#-1']) expect(parseIssueQuery(q)).toBeUndefined()
  })
})

describe('lookupIssue', () => {
  it('abbina la issue al suo ticket, con epic e stato di blocco', () => {
    const r = lookupIssue(p, report, 10)
    expect(r.kind).toBe('found')
    if (r.kind !== 'found' || r.link.kind !== 'ticket') throw new Error('atteso un ticket')
    expect(r.link.ticket.key).toBe('epic-a#2')
    expect(r.link.epic?.slug).toBe('epic-a')
    expect(r.link.block.blocked).toBe(true)
  })

  it('un ticket senza dipendenze aperte non è bloccato', () => {
    const r = lookupIssue(p, report, 9)
    if (r.kind !== 'found' || r.link.kind !== 'ticket') throw new Error('atteso un ticket')
    expect(r.link.block.blocked).toBe(false)
  })

  it("abbina la issue di un epic all'epic", () => {
    const r = lookupIssue(p, report, 76)
    if (r.kind !== 'found' || r.link.kind !== 'epic') throw new Error('atteso un epic')
    expect(r.link.epic.slug).toBe('epic-a')
  })

  it('una issue letta ma senza file BMAD non ha collegamenti', () => {
    const r = lookupIssue(p, report, 52)
    expect(r).toMatchObject({ kind: 'found', link: { kind: 'none' } })
  })

  it('un numero che non è tra le issue lette è non trovato', () => {
    expect(lookupIssue(p, report, 999)).toEqual({ kind: 'not-found', number: 999 })
  })
})
