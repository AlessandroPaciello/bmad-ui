import { describe, expect, it } from 'vitest'
import { afterMet, blockInfo, gateMet, waitingOn } from '../model/blocking'
import { build } from './helpers'

const O = '_bmad-output/initiative-x'
const T = `${O}/tickets`
const EA = `${T}/epic-a`
const EB = `${T}/epic-b`

/** Story minima: id, stato e campi extra (es. `after`). */
const story = (id: number, status: string, extra = '') => `---\nid: ${id}\ntype: story\ntitle: T${id}\nstatus: ${status}\n${extra}---\n`

const base = {
  [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\n---\n`,
  [`${T}/tickets.toml`]: `[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "A"\n\n[[epic]]\nid = 2\nslug = "epic-b"\ntitle = "B"\n`,
  [`${EA}/epic-a.md`]: `---\ntype: epic\ntitle: A\nparent: initiative-x\n---\n`,
  [`${EB}/epic-b.md`]: `---\ntype: epic\ntitle: B\nparent: initiative-x\n---\n`,
}

/** Epic-a con un ticket per ogni stato; il 7 dipende da tutti; il 2 è in review (built). */
const mixed = () =>
  build({
    ...base,
    [`${EA}/tickets/s1.md`]: story(1, 'backlog'),
    [`${EA}/tickets/s2.md`]: story(2, 'built'),
    [`${EA}/tickets/s3.md`]: story(3, 'in-progress'),
    [`${EA}/tickets/s4.md`]: story(4, 'in-review'),
    [`${EA}/tickets/s5.md`]: story(5, 'done'),
    [`${EA}/tickets/s6.md`]: story(6, 'dropped'),
    [`${EA}/tickets/s7.md`]: story(7, 'backlog', 'after: [1, 2, 3, 4, 5, 6]\n'),
  })

describe('prerequisiti', () => {
  it('dopo un ticket: fatto o in review sono soddisfatti, dropped no', () => {
    const p = mixed()
    const t7 = p.tickets.get('epic-a#7')!
    expect(waitingOn(t7, p).map((w) => w.met)).toEqual([false, true, false, true, true, false])
  })

  it('un riferimento irrisolto non è mai soddisfatto', () => {
    const p = build({ ...base, [`${EA}/tickets/s1.md`]: story(1, 'backlog', 'after: ["zzz"]\n') })
    const t = p.tickets.get('epic-a#1')!
    const [w] = waitingOn(t, p)
    expect(w).toMatchObject({ met: false })
    expect(w.dep.kind).toBe('unresolved')
  })
})

describe('blocco derivato', () => {
  it('backlog e pronto con dipendenze aperte sono bloccati derivati', () => {
    const p = mixed()
    expect(blockInfo(p.tickets.get('epic-a#7')!, p)).toMatchObject({ blocked: true, derived: true })
    expect(blockInfo(p.tickets.get('epic-a#7')!, p).waiting.map((w) => w.dep.kind === 'ticket' && w.dep.key)).toEqual([
      'epic-a#1', 'epic-a#3', 'epic-a#6',
    ])
    const ready = build({ ...base, [`${EA}/tickets/s1.md`]: story(1, 'ready-for-dev', 'after: [2]\n'), [`${EA}/tickets/s2.md`]: story(2, 'backlog') })
    expect(blockInfo(ready.tickets.get('epic-a#1')!, ready)).toMatchObject({ blocked: true, derived: true })
  })

  it('in corso e in review non diventano bloccati', () => {
    const p = mixed()
    expect(blockInfo(p.tickets.get('epic-a#3')!, p)).toMatchObject({ blocked: false, derived: false })
    expect(blockInfo(p.tickets.get('epic-a#4')!, p)).toMatchObject({ blocked: false, derived: false })
    const t = build({ ...base, [`${EA}/tickets/s1.md`]: story(1, 'in-progress', 'after: [2]\n'), [`${EA}/tickets/s2.md`]: story(2, 'backlog') })
    expect(blockInfo(t.tickets.get('epic-a#1')!, t).blocked).toBe(false)
  })

  it('fatto e abbandonato non sono mai bloccati', () => {
    const p = mixed()
    expect(blockInfo(p.tickets.get('epic-a#5')!, p).blocked).toBe(false)
    expect(blockInfo(p.tickets.get('epic-a#6')!, p).blocked).toBe(false)
  })

  it('lo stato blocked è un blocco esplicito, anche senza dipendenze aperte', () => {
    const p = build({ ...base, [`${EA}/tickets/s1.md`]: story(1, 'blocked') })
    expect(blockInfo(p.tickets.get('epic-a#1')!, p)).toEqual({ blocked: true, derived: false, waiting: [] })
  })

  it('senza dipendenze non c\'è blocco', () => {
    const p = build({ ...base, [`${EA}/tickets/s1.md`]: story(1, 'ready-for-dev') })
    expect(blockInfo(p.tickets.get('epic-a#1')!, p)).toEqual({ blocked: false, derived: false, waiting: [] })
  })
})

describe('gate degli epic', () => {
  const gated = (target: string) =>
    build({
      ...base,
      [`${EB}/epic-b.md`]: `---\ntype: epic\ntitle: B\nparent: initiative-x\nafter: ["${target}"]\n---\n`,
      [`${EA}/tickets/s2.md`]: story(2, 'built'),
      [`${EB}/tickets/s1.md`]: story(1, 'backlog'),
      [`${EB}/tickets/s2.md`]: story(2, 'done'),
    })

  it('il gate aspetta solo done: una review lo lascia aperto', () => {
    const p = gated('1.2')
    const gate = p.initiatives[0].epics.find((e) => e.slug === 'epic-b')!.gatedBy[0]
    const target = p.tickets.get('epic-a#2')!
    expect(afterMet(gate, p)).toBe(true)
    expect(gateMet(gate, p)).toBe(false)
    expect(blockInfo(p.tickets.get('epic-b#1')!, p)).toMatchObject({ blocked: true, derived: true })
    expect(blockInfo(p.tickets.get('epic-b#1')!, p).waiting[0]).toMatchObject({ gate: true, met: false })
    expect(blockInfo(p.tickets.get('epic-b#2')!, p).blocked).toBe(false)
    expect(target.status).toBe('review')
  })

  it('un gate soddisfatto non blocca', () => {
    const q = build({
      ...base,
      [`${EB}/epic-b.md`]: `---\ntype: epic\ntitle: B\nparent: initiative-x\nafter: ["1.2"]\n---\n`,
      [`${EA}/tickets/s2.md`]: story(2, 'done'),
      [`${EB}/tickets/s1.md`]: story(1, 'backlog'),
    })
    expect(blockInfo(q.tickets.get('epic-b#1')!, q).blocked).toBe(false)
  })
})
