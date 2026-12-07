import { describe, expect, it } from 'vitest'
import { isEpicArchitecture, readFirst } from '../model/read-first'
import { planSteps } from '../model/tickets'
import { build } from './helpers'

const O = '_bmad-output/initiative-x'
const T = `${O}/tickets`
const SPEC = `${O}/spec-x/SPEC.md`

const base = {
  [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\nsources: [${SPEC}]\n---\n`,
  [SPEC]: `---\nid: SPEC-x\n---\n\n# SPEC X\n\nContratto.\n`,
  [`${T}/tickets.toml`]: `[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "A"\n\n[[epic]]\nid = 2\nslug = "epic-b"\ntitle = "B"\n\n[[epic]]\nid = 3\nslug = "epic-c"\ntitle = "C"\n`,
  [`${T}/epic-a/epic-a.md`]: `---\ntype: epic\ntitle: A\nparent: initiative-x\n---\n`,
  [`${T}/epic-b/epic-b.md`]: `---\ntype: epic\ntitle: B\nparent: initiative-x\n---\n`,
  [`${T}/epic-c/epic-c.md`]: `---\ntype: epic\ntitle: C\nparent: initiative-x\n---\n`,
  [`${O}/arch/arch-epic-1.md`]: `---\ntype: architecture-epic\n---\n# Arch epic 1\n\nTesto.\n`,
  [`${O}/arch/arch-epic-2.md`]: `---\ntype: architecture-epic\n---\n# Arch epic 2\n\nTesto.\n`,
  [`${O}/arch/ARCHITECTURE-SPINE.md`]: `---\ntype: architecture-spine\n---\n# Spine\n\nTesto.\n`,
}

const names = (items: { doc: { name: string } }[]) => items.map((i) => i.doc.name)

describe('readFirst', () => {
  const p = build(base)
  const init = p.initiatives[0]
  const epic = (slug: string) => init.epics.find((e) => e.slug === slug)!

  it("SPEC dell'initiative più l'architettura dell'epic", () => {
    const r = readFirst(p, init, epic('epic-a'))
    expect(r.map((i) => i.role)).toEqual(['spec', 'architecture'])
    expect(names(r)).toEqual(['SPEC.md', 'arch-epic-1.md'])
  })

  it("non mescola l'architettura di un altro epic", () => {
    expect(names(readFirst(p, init, epic('epic-b')))).toEqual(['SPEC.md', 'arch-epic-2.md'])
  })

  it("senza architettura propria ripiega sulla spine, non su quella di un altro epic", () => {
    expect(names(readFirst(p, init, epic('epic-c')))).toEqual(['SPEC.md', 'ARCHITECTURE-SPINE.md'])
  })

  it("un'architettura superata non si propone", () => {
    const q = build({ ...base, [`${O}/arch/arch-epic-1.md`]: `---\ntype: architecture-epic\nsuperseded_by: arch-epic-1-v2\n---\n# Vecchia\n` })
    expect(names(readFirst(q, q.initiatives[0], q.initiatives[0].epics[0]))).toEqual(['SPEC.md', 'ARCHITECTURE-SPINE.md'])
  })

  it('senza initiative non propone nulla', () => {
    expect(readFirst(p, undefined, epic('epic-a'))).toEqual([])
  })

  it('isEpicArchitecture riconosce numero e slug, senza confondere epic-1 con epic-12', () => {
    const e1 = { slug: 'epic-a', id: 1 } as never
    expect(isEpicArchitecture({ name: 'arch-epic-1.md' } as never, e1)).toBe(true)
    expect(isEpicArchitecture({ name: 'arch-epic-12.md' } as never, e1)).toBe(false)
    expect(isEpicArchitecture({ name: 'arch-epic-a.md' } as never, e1)).toBe(true)
  })
})

describe('planSteps', () => {
  it('legge i passi di primo livello con il loro stato', () => {
    const s = planSteps('- [x] `a.ts` -- uno\n- [ ] `b.ts` -- due\n* [X] tre\n')
    expect(s).toEqual([
      { done: true, text: '`a.ts` -- uno' },
      { done: false, text: '`b.ts` -- due' },
      { done: true, text: 'tre' },
    ])
  })

  it('ignora i sotto-passi e unisce le righe di continuazione', () => {
    const s = planSteps('- [x] Task 1: uno\n  - [x] sotto\n  - [ ] sotto due\n- [ ] Task 2: due\n  che continua qui\n')
    expect(s).toEqual([
      { done: true, text: 'Task 1: uno' },
      { done: false, text: 'Task 2: due che continua qui' },
    ])
  })

  it('senza checkbox o senza testo non ci sono passi', () => {
    expect(planSteps(undefined)).toEqual([])
    expect(planSteps('- una voce\n- altra voce')).toEqual([])
  })
})
