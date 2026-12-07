import { describe, expect, it } from 'vitest'
import { matchIssues, type GhIssue } from '../model/issues'
import {
  DAY, SESSION_GAP, blockedTickets, changesSince, epicMeasure, githubSignal, milestoneMeasure,
  recordVisit, relativeDay, requirementsMeasure, sinceFor,
} from '../model/situation'
import { build } from './helpers'

const O = '_bmad-output/initiative-x'
const T = `${O}/tickets`
const EA = `${T}/epic-a`
const EB = `${T}/epic-b`

const story = (id: number, status: string, extra = '') => `---\nid: ${id}\ntype: story\ntitle: T${id}\nstatus: ${status}\n${extra}---\n`

/**
 * Initiative con tre requisiti (R3 non coperto da nessun epic).
 * epic-a (covers R1, R2): s1 fatta (#9), s2 bloccata a mano, s3 aspetta s2.
 * epic-b (covers R1): s1 in corso, tutto il resto fuori.
 */
const project = (over: Record<string, string> = {}) =>
  build({
    '_bmad/custom/ticketing-store-config.toml': `[tickets]\nstore = "github"\n`,
    [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\ntracker_id: "1"\n---\n\n## Requirements\n\n1. **R1 (FR1):** Uno.\n2. **R2 (FR2):** Due.\n3. **R3 (FR3):** Tre.\n`,
    [`${T}/tickets.toml`]: `[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "A"\ncovers = ["R1", "R2"]\n\n[[epic]]\nid = 2\nslug = "epic-b"\ntitle = "B"\ncovers = ["R1"]\n`,
    [`${EA}/epic-a.md`]: `---\ntype: epic\ntitle: A\nparent: initiative-x\n---\n\n## Requirements\n\n### R1 (parent R1): Uno\nTesto.\n\n### R2 (parent R2): Due\nTesto.\n`,
    [`${EB}/epic-b.md`]: `---\ntype: epic\ntitle: B\nparent: initiative-x\n---\n\n## Requirements\n\n### R1 (parent R1): Uno\nTesto.\n`,
    [`${EA}/tickets/s1.md`]: story(1, 'done', 'covers: [R1]\ntracker_id: "9"\n'),
    [`${EA}/tickets/s2.md`]: story(2, 'blocked', 'covers: [R2]\n'),
    [`${EA}/tickets/s3.md`]: story(3, 'backlog', 'after: [2]\ncovers: [R2]\n'),
    [`${EB}/tickets/s1.md`]: story(1, 'in-progress', 'covers: [R1]\n'),
    [`${O}/.memlog.md`]: `---\ntopic: X\nupdated: 2026-12-04T10:00\n---\n\n- (decision) Niente drag and drop.\n- (event) Altro.\n`,
    [`${O}/old/.memlog.md`]: `---\ntopic: Vecchio\nupdated: 2026-10-01T10:00\n---\n\n- (decision) Decisione vecchia.\n`,
    [`${O}/spec/SPEC.md`]: `---\ntitle: SPEC\nupdated: 2026-12-03\n---\n# SPEC\n`,
    [`${O}/spec/vecchio.md`]: `---\ntitle: Vecchio\nupdated: 2026-09-01\n---\n# Vecchio\n`,
    ...over,
  })

const gh = (number: number, extra: Partial<GhIssue> = {}): GhIssue => ({
  number, title: `#${number}`, url: '', state: 'OPEN', labels: [], blockedBy: [], assignees: [], updatedAt: '', ...extra,
})

const NOW = Date.parse('2026-12-06T12:00:00')

describe('visite', () => {
  it('la prima visita non ha una visita precedente', () => {
    expect(recordVisit(undefined, NOW)).toEqual({ at: NOW })
  })

  it('più visite ravvicinate sono la stessa sessione e non cambiano il riferimento', () => {
    const first = recordVisit({ at: NOW - 3 * DAY }, NOW)
    expect(first).toEqual({ at: NOW, prev: NOW - 3 * DAY })
    expect(recordVisit(first, NOW + 5 * 60_000)).toEqual({ at: NOW + 5 * 60_000, prev: NOW - 3 * DAY })
  })

  it('oltre il tempo di sessione la visita precedente diventa il riferimento', () => {
    expect(recordVisit({ at: NOW, prev: NOW - 9 * DAY }, NOW + SESSION_GAP + 1)).toEqual({ at: NOW + SESSION_GAP + 1, prev: NOW })
  })

  it('sinceFor: ultima visita, 7 e 30 giorni; alla prima visita ripiega su 7 giorni', () => {
    expect(sinceFor('visit', NOW - 3 * DAY, NOW)).toEqual({ since: NOW - 3 * DAY, fallback: false })
    expect(sinceFor('visit', undefined, NOW)).toEqual({ since: NOW - 7 * DAY, fallback: true })
    expect(sinceFor('7d', NOW - DAY, NOW)).toEqual({ since: NOW - 7 * DAY, fallback: false })
    expect(sinceFor('30d', undefined, NOW)).toEqual({ since: NOW - 30 * DAY, fallback: false })
  })

  it('relativeDay conta i giorni di calendario', () => {
    expect(relativeDay(Date.parse('2026-12-06T01:00:00'), NOW)).toBe('oggi')
    expect(relativeDay(Date.parse('2026-12-05T23:00:00'), NOW)).toBe('ieri')
    expect(relativeDay(Date.parse('2026-12-03T09:00:00'), NOW)).toBe('3 giorni fa')
  })
})

describe('misure', () => {
  const p = project()

  it('epic: totale, chiusi e gli aperti con avanzamento', () => {
    const m = epicMeasure(p)
    expect(m.total).toBe(2)
    expect(m.closed).toBe(0)
    expect(m.open.map((o) => [o.epic.slug, o.done, o.total])).toEqual([['epic-a', 1, 3], ['epic-b', 0, 1]])
    expect(epicMeasure(p, 1).open).toHaveLength(1)
  })

  it('requisiti: coperti e non coperti; completato solo se tutte le story che lo coprono sono fatte', () => {
    expect(requirementsMeasure(p)).toEqual({ total: 3, done: 0, covered: 2, uncovered: ['R3'] })
    const q = project({ [`${EB}/tickets/s1.md`]: story(1, 'done', 'covers: [R1]\n') })
    expect(requirementsMeasure(q)).toMatchObject({ done: 1, covered: 2 })
  })

  it('milestone: avanzamento dalle issue, prima quelle con lavoro aperto', () => {
    const rows = milestoneMeasure(
      matchIssues(p, [
        gh(1, { milestone: { number: 1, title: 'v1' }, state: 'CLOSED' }),
        gh(2, { milestone: { number: 1, title: 'v1' } }),
        gh(3, { milestone: { number: 2, title: 'v0' }, state: 'CLOSED' }),
        gh(4),
      ]),
    )
    expect(rows).toEqual([
      { number: 1, title: 'v1', closed: 1, total: 2 },
      { number: 2, title: 'v0', closed: 1, total: 1 },
    ])
  })
})

describe('richiede attenzione', () => {
  const p = project()

  it('bloccate: a mano e per dipendenze, con da cosa aspettano', () => {
    const b = blockedTickets(p)
    expect(b.map((x) => [x.ticket.key, x.waiting])).toEqual([
      ['epic-a#2', []],
      ['epic-a#3', ['#2']],
    ])
  })

  it('segnale GitHub: differenze, non adottate e tracker_id senza issue', () => {
    expect(githubSignal(matchIssues(p, [gh(9, { labels: ['story'] }), gh(50, { labels: ['story'] })]))).toBeGreaterThan(0)
    expect(githubSignal(matchIssues(p, []))).toBe(1) // #9 ha tracker_id ma nessuna issue
  })
})

describe('changesSince', () => {
  const p = project()
  const report = matchIssues(p, [gh(9, { labels: ['story'], state: 'CLOSED', updatedAt: '2026-12-05T08:00:00Z' })])
  const since = Date.parse('2026-12-02T00:00:00')

  it('unisce story chiuse, decisioni e documenti, dal più recente', () => {
    const c = changesSince(p, report, since)
    expect(c.map((x) => x.kind)).toEqual(['closed', 'decision', 'doc'])
    expect(c[0]).toMatchObject({ kind: 'closed', ticket: { key: 'epic-a#1' } })
    expect(c[1]).toMatchObject({ kind: 'decision', text: 'Niente drag and drop.' })
  })

  it('esclude quello più vecchio del periodo e le voci non decisioni', () => {
    const c = changesSince(p, report, since)
    expect(JSON.stringify(c)).not.toContain('Decisione vecchia')
    expect(JSON.stringify(c)).not.toContain('Altro.')
    expect(c.some((x) => x.kind === 'doc' && x.doc.title === 'Vecchio')).toBe(false)
  })

  it('senza issue le story chiuse non si possono datare: restano decisioni e documenti', () => {
    expect(changesSince(p, undefined, since).map((x) => x.kind)).toEqual(['decision', 'doc'])
  })

  it('un periodo più lungo ne include di più; il limite si rispetta', () => {
    expect(changesSince(p, report, Date.parse('2026-09-15T00:00:00')).length).toBeGreaterThan(changesSince(p, report, since).length)
    expect(changesSince(p, report, 0, 2)).toHaveLength(2)
  })

  it('una story ancora aperta non è "chiusa", anche se aggiornata di recente', () => {
    const open = matchIssues(p, [gh(9, { labels: ['story'], updatedAt: '2026-12-05T08:00:00Z' })])
    expect(changesSince(p, open, since).some((x) => x.kind === 'closed')).toBe(false)
  })
})
