import { describe, expect, it } from 'vitest'
import { layoutGraph } from '../model/graph'
import { build } from '@/entities/project/__tests__/helpers'

const O = '_bmad-output/initiative-x'
const T = `${O}/tickets`
const EA = `${T}/epic-a`
const EB = `${T}/epic-b`

const story = (id: number, extra = '') => `---\nid: ${id}\ntype: story\ntitle: T${id}\nstatus: backlog\n${extra}---\n`

const base = {
  [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\n---\n`,
  [`${T}/tickets.toml`]: `[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "A"\n\n[[epic]]\nid = 2\nslug = "epic-b"\ntitle = "B"\n`,
  [`${EA}/epic-a.md`]: `---\ntype: epic\ntitle: A\nparent: initiative-x\n---\n`,
  [`${EB}/epic-b.md`]: `---\ntype: epic\ntitle: B\nparent: initiative-x\n---\n`,
}

describe('grafo delle dipendenze', () => {
  const cross = () =>
    build({
      ...base,
      [`${EA}/tickets/s1.md`]: story(1, 'after: ["2.1"]\n'),
      [`${EB}/tickets/s1.md`]: story(1),
    })

  it('con tutti i ticket disegna le frecce tra epic', () => {
    const p = cross()
    const a = p.tickets.get('epic-a#1')!
    const b = p.tickets.get('epic-b#1')!
    const l = layoutGraph([a, b])
    expect(l.edges).toEqual([{ from: b, to: a }])
    expect(l.external).toEqual([])
    expect(l.nodes.find((n) => n.t === b)!.x).toBe(0)
    expect(l.nodes.find((n) => n.t === a)!.x).toBeGreaterThan(0)
  })

  it('in un solo epic la dipendenza esterna resta fuori dal disegno', () => {
    const p = cross()
    const l = layoutGraph([p.tickets.get('epic-a#1')!])
    expect(l.edges).toEqual([])
    expect(l.external).toHaveLength(1)
    expect(l.isolated.map((t) => t.key)).toEqual(['epic-a#1'])
  })

  it('regge i cicli e non duplica le frecce', () => {
    const p = build({
      ...base,
      [`${EA}/tickets/s1.md`]: story(1, 'after: [2, 2]\n'),
      [`${EA}/tickets/s2.md`]: story(2, 'after: [1]\n'),
    })
    const l = layoutGraph([p.tickets.get('epic-a#1')!, p.tickets.get('epic-a#2')!])
    expect(l.nodes).toHaveLength(2)
    expect(l.edges).toHaveLength(2)
  })
})
