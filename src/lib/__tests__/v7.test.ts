// Formato BMAD 7 (riferimento: BMAD-METHOD v7.2.0, skills/method/bmod-method/scripts/tickets.py).
import { describe, expect, it } from 'vitest'
import { buildProject, type FileEntry, type Project } from '../model'
import { normalizeStatus } from '../status'

export function build(entries: Record<string, string>): Project {
  const texts = new Map(Object.entries(entries))
  const files: FileEntry[] = [...texts.keys()].map((path) => ({ path, sha: path, size: 10 }))
  return buildProject({ files, texts })
}

const O = '_bmad-output/initiative-x'
const T = `${O}/tickets`
const EA = `${T}/epic-a`

const base = {
  [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\n---\n\n## Requirements\n\n1. **R1 (FR1):** uno\n`,
  [`${T}/tickets.toml`]: `[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "A"\ncovers = ["R1"]\n`,
  [`${EA}/epic-a.md`]: `---\ntype: epic\ntitle: A\nparent: initiative-x\n---\n`,
}

describe('P1 — stati', () => {
  it('mappa gli 8 stati del plan di BMAD 7', () => {
    expect(normalizeStatus('draft')).toBe('backlog')
    expect(normalizeStatus('ready-for-dev')).toBe('ready')
    expect(normalizeStatus('in-progress')).toBe('in-progress')
    expect(normalizeStatus('in-review')).toBe('review')
    expect(normalizeStatus('built')).toBe('review')
    expect(normalizeStatus('done')).toBe('done')
    expect(normalizeStatus('blocked')).toBe('blocked')
    expect(normalizeStatus('dropped')).toBe('dropped')
  })

  it('tiene separati stato del plan, della story e del tracker', () => {
    const p = build({
      ...base,
      [`${EA}/tickets/tickets.toml`]: `[[entry]]\nid = 1\ntype = "story"\ntitle = "Uno"\n`,
      [`${EA}/tickets/story-uno.md`]: `---\nid: 1\ntype: story\ntitle: Uno\nstatus: in-progress\ntracker_id: "9"\ntracker_status: backlog\n---\n`,
      [`${EA}/tickets/story-uno-plan.md`]: `---\nticket: '1'\nstatus: 'built'\n---\n`,
    })
    const t = p.initiatives[0].epics[0].tickets[0]
    expect(t).toMatchObject({ status: 'review', rawStatus: 'built', planStatus: 'built', fileStatus: 'in-progress', trackerStatus: 'backlog' })
  })
})

describe('P2 — dipendenze', () => {
  const EB = `${T}/epic-b`
  const p = build({
    ...base,
    [`${T}/tickets.toml`]: `[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "A"\n\n[[epic]]\nid = 2\nslug = "epic-b"\ntitle = "B"\nafter = ["epic-a"]\n\n[[epic]]\nid = 3\nslug = "epic-c"\ntitle = "C"\nafter = ["1.2"]\n`,
    [`${EB}/epic-b.md`]: `---\ntype: epic\ntitle: B\nparent: initiative-x\n---\n`,
    [`${EA}/tickets/tickets.toml`]: [
      `[[entry]]\nid = 1\ntitle = "Uno"`,
      `[[entry]]\nid = 2\ntitle = "Due"\nafter = [1]`,
      `[[entry]]\nid = 3\ntitle = "Tre"\nafter = ["story-uno"]`,
      `[[entry]]\nid = 4\ntitle = "Quattro"\nafter = ["story-uno.md"]`,
    ].join('\n\n'),
    [`${EA}/tickets/story-uno.md`]: `---\nid: 1\ntype: story\ntitle: Uno\ntracker_id: "9"\n---\n`,
    [`${EB}/tickets/tickets.toml`]: [
      `[[entry]]\nid = 1\ntitle = "Cross"\nafter = ["1.2"]`,
      `[[entry]]\nid = 2\ntitle = "Epic"\nafter = ["epic-a"]`,
      `[[entry]]\nid = 3\ntitle = "Tracker"\nafter = ["9"]`,
      `[[entry]]\nid = 4\ntitle = "Nessuno"\nafter = ["nope"]`,
      `[[entry]]\nid = 5\ntitle = "Quotato"\nafter = ["1"]`,
    ].join('\n\n'),
  })
  const [a, b] = p.initiatives[0].epics
  const deps = (e: typeof a, id: number) => e.tickets.find((t) => t.id === id)!.deps.map(({ ref, ...d }) => d)

  it('numero, id e nome file di un ticket dello stesso epic', () => {
    expect(deps(a, 2)).toEqual([{ kind: 'ticket', key: 'epic-a#1' }])
    expect(deps(a, 3)).toEqual([{ kind: 'ticket', key: 'epic-a#1' }])
    expect(deps(a, 4)).toEqual([{ kind: 'ticket', key: 'epic-a#1' }])
  })

  it('epic.entry, epic-<slug> e tracker id', () => {
    expect(deps(b, 1)).toEqual([{ kind: 'ticket', key: 'epic-a#2' }])
    expect(deps(b, 2)).toEqual([{ kind: 'epic', slug: 'epic-a' }])
    expect(deps(b, 3)).toEqual([{ kind: 'ticket', key: 'epic-a#1' }])
  })

  it('riferimenti non risolti, anche un numero tra virgolette', () => {
    expect(deps(b, 4)).toEqual([{ kind: 'unresolved' }])
    expect(deps(b, 5)).toEqual([{ kind: 'unresolved' }])
    expect(p.warnings).toContain(`Dipendenza non risolta: ${EB}/tickets/tickets.toml entry 4 → after "nope"`)
  })

  it('after degli epic', () => {
    expect(b.gatedBy.map(({ ref, ...d }) => d)).toEqual([{ kind: 'epic', slug: 'epic-a' }])
    expect(p.initiatives[0].epics[2].gatedBy.map(({ ref, ...d }) => d)).toEqual([{ kind: 'ticket', key: 'epic-a#2' }])
  })

  it('indice dei ticket per chiave', () => {
    expect(p.tickets.get('epic-a#1')?.title).toBe('Uno')
  })
})
