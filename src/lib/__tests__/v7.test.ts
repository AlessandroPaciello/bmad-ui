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
