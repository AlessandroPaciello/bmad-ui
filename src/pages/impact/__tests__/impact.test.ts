import { describe, expect, it } from 'vitest'
import { impactOf, rankByImpact } from '../model/impact'
import { build } from '@/entities/project/__tests__/helpers'

const O = '_bmad-output/initiative-x'
const T = `${O}/tickets`
const EA = `${T}/epic-a`
const EB = `${T}/epic-b`

const story = (id: number, status: string, extra = '') => `---\nid: ${id}\ntype: story\ntitle: T${id}\nstatus: ${status}\n${extra}---\n`

/**
 * epic-a: 1 ← 2 ← 3 (catena), 4 isolata.
 * epic-b: 1 dipende da a.1 (altro epic), 2 dipende da b.1.
 */
const project = (over: Record<string, string> = {}) =>
  build({
    [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\n---\n`,
    [`${T}/tickets.toml`]: `[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "A"\n\n[[epic]]\nid = 2\nslug = "epic-b"\ntitle = "B"\n`,
    [`${EA}/epic-a.md`]: `---\ntype: epic\ntitle: A\nparent: initiative-x\n---\n`,
    [`${EB}/epic-b.md`]: `---\ntype: epic\ntitle: B\nparent: initiative-x\n---\n`,
    [`${EA}/tickets/s1.md`]: story(1, 'in-progress'),
    [`${EA}/tickets/s2.md`]: story(2, 'backlog', 'after: [1]\n'),
    [`${EA}/tickets/s3.md`]: story(3, 'backlog', 'after: [2]\n'),
    [`${EA}/tickets/s4.md`]: story(4, 'backlog'),
    [`${EB}/tickets/s1.md`]: story(1, 'backlog', 'after: ["1.1"]\n'),
    [`${EB}/tickets/s2.md`]: story(2, 'backlog', 'after: [1]\n'),
    ...over,
  })

const keys = (ts: { key: string }[]) => ts.map((t) => t.key)

describe('impactOf', () => {
  const p = project()
  const a1 = p.tickets.get('epic-a#1')!

  it('separa i diretti da quelli a cascata, anche in altri epic', () => {
    const r = impactOf(p, a1)
    expect(keys(r.direct)).toEqual(['epic-a#2', 'epic-b#1'])
    expect(keys(r.cascade.map((c) => c.ticket))).toEqual(['epic-a#3', 'epic-b#2'])
  })

  it('a cascata dice tramite quale story', () => {
    const r = impactOf(p, a1)
    expect(r.cascade.map((c) => [c.ticket.key, c.via.key])).toEqual([
      ['epic-a#3', 'epic-a#2'],
      ['epic-b#2', 'epic-b#1'],
    ])
  })

  it('conta le story che aspettano e gli epic coinvolti', () => {
    const r = impactOf(p, a1)
    expect(r.waiting).toHaveLength(4)
    expect(r.waitingEpics.sort()).toEqual(['epic-a', 'epic-b'])
  })

  it('le story già fatte o abbandonate stanno nell\'elenco ma non contano come in attesa', () => {
    const q = project({ [`${EA}/tickets/s2.md`]: story(2, 'done', 'after: [1]\n'), [`${EA}/tickets/s3.md`]: story(3, 'dropped', 'after: [2]\n') })
    const r = impactOf(q, q.tickets.get('epic-a#1')!)
    expect(keys(r.direct)).toContain('epic-a#2')
    expect(keys(r.cascade.map((c) => c.ticket))).toContain('epic-a#3')
    expect(keys(r.waiting)).toEqual(['epic-b#1', 'epic-b#2'])
  })

  it('una story senza dipendenti non ha impatto', () => {
    const r = impactOf(p, p.tickets.get('epic-a#4')!)
    expect(r).toEqual({ direct: [], cascade: [], waiting: [], waitingEpics: [] })
  })

  it('i cicli non fanno girare all\'infinito né contano la story su se stessa', () => {
    const q = project({ [`${EA}/tickets/s1.md`]: story(1, 'in-progress', 'after: [3]\n') })
    const r = impactOf(q, q.tickets.get('epic-a#1')!)
    expect(keys(r.direct.concat(r.cascade.map((c) => c.ticket)))).not.toContain('epic-a#1')
    expect(new Set(keys(r.direct.concat(r.cascade.map((c) => c.ticket)))).size).toBe(r.direct.length + r.cascade.length)
  })
})

describe('rankByImpact', () => {
  it('ordina per lavoro in attesa e salta le story chiuse e quelle senza dipendenti', () => {
    const r = rankByImpact(project())
    expect(r.map((x) => [x.ticket.key, x.waiting])).toEqual([
      ['epic-a#1', 4],
      ['epic-a#2', 1],
      ['epic-b#1', 1],
    ])
  })

  it('rispetta il limite', () => {
    expect(rankByImpact(project(), 1)).toHaveLength(1)
  })
})
