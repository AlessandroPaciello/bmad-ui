// Smoke test opzionale su un checkout locale di un progetto BMAD:
//   BMAD_REPO=/percorso/al/repo npm test
// Le asserzioni `page-builder` valgono per AlessandroPaciello/page-builder@develop (vedi spec/SPEC-parser-v7.md).
import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { basename, join, relative } from 'node:path'
import { buildProject, isTextForIndex, type FileEntry, type Project } from '../model'
import { fetchIssues, matchIssues } from '../issues'

const root = process.env.BMAD_REPO

function walk(dir: string, acc: string[] = []) {
  for (const n of readdirSync(dir)) {
    if (n === '.git' || n === 'node_modules') continue
    const p = join(dir, n)
    if (statSync(p).isDirectory()) walk(p, acc)
    else acc.push(p)
  }
  return acc
}

function load(): Project {
  const files: FileEntry[] = walk(root!).map((p) => ({ path: relative(root!, p), sha: p, size: statSync(p).size }))
  const texts = new Map<string, string>()
  for (const f of files) if (isTextForIndex(f.path, '_bmad-output', f.size)) texts.set(f.path, readFileSync(join(root!, f.path), 'utf8'))
  return buildProject({ files, texts })
}

describe.skipIf(!root)('repo reale', () => {
  const p = root ? load() : undefined!
  const epic = (slug: string) => p.initiatives.flatMap((i) => i.epics).find((e) => e.slug === slug)!
  const ticket = (slug: string, id: number) => epic(slug).tickets.find((t) => t.id === id)!

  it('costruisce il progetto senza avvisi bloccanti', () => {
    for (const i of p.initiatives) {
      console.log(`${i.slug} [${i.status}] R=${i.requirements.length}`)
      for (const e of i.epics) {
        const done = e.tickets.filter((t) => t.status === 'done').length
        console.log(`  ${e.slug} [${e.status}] R=${e.requirements.length} ticket=${done}/${e.tickets.length}`)
      }
    }
    console.log('warnings:', p.warnings)
    expect(p.initiatives.length).toBeGreaterThan(0)
    expect(p.initiatives.every((i) => i.epics.length > 0)).toBe(true)
  })

  describe.skipIf(!root || basename(root) !== 'pb' && !root.includes('page-builder'))('page-builder', () => {
    const DS = 'epic-design-system-token-e-componenti-da-penpot'

    it('P1: stato del tracker separato', () => {
      expect(ticket(DS, 41)).toMatchObject({ trackerStatus: 'backlog', trackerId: '128' })
    })

    it('P2: tutte le dipendenze risolte, #38 dipende da 13 ticket', () => {
      expect(p.warnings.filter((w) => w.startsWith('Dipendenza non risolta'))).toEqual([])
      expect(ticket(DS, 38).deps.filter((d) => d.kind === 'ticket')).toHaveLength(13)
      for (const t of p.tickets.values()) for (const d of t.deps) if (d.kind === 'ticket') expect(p.tickets.has(d.key)).toBe(true)
    })

    it('P3: campi tracker e store', () => {
      expect(epic(DS).trackerId).toBe('76')
      expect(p.initiatives[0]).toMatchObject({ trackerId: '1', remote: 'https://github.com/AlessandroPaciello/page-builder/milestone/1' })
      expect(p.tracker).toMatchObject({ store: 'github', repo: 'AlessandroPaciello/page-builder' })
    })

    it('P4: criteri, task, verification e scenari', () => {
      const t = ticket(DS, 27)
      expect(t.acceptance).toHaveLength(4)
      expect(t.acceptance[0]).toMatch(/^Given la sezione Carousel/)
      expect(t.tasks).toEqual({ done: 8, total: 8 })
      expect(t.verification).toMatch(/pnpm check-types/)
      expect(epic('epic-editor-e-bozze').requirements[0].scenarios.length).toBeGreaterThan(0)
      const withPlan = [...p.tickets.values()].filter((x) => x.plan)
      // Alcuni plan hanno solo Intent e note: niente criteri né task, ed è corretto restituire liste vuote.
      expect(withPlan.filter((x) => /acceptance criteria/i.test(x.plan!.body) && !x.acceptance.length).map((x) => x.plan!.path)).toEqual([])
      expect(withPlan.filter((x) => /^[-*]\s+\[[ xX]\]/m.test(x.plan!.body) && !x.tasks.total).map((x) => x.plan!.path)).toEqual([])
      expect(withPlan.filter((x) => x.acceptance.length).length).toBe(42)
    })

    it('P5: conflitti toml ↔ story', () => {
      const all = [...p.tickets.values()].flatMap((t) => t.conflicts.map((c) => `${t.key} ${c.field}: ${c.toml} | ${c.file}`))
      console.log('conflitti:', all)
      expect(ticket(DS, 27).conflicts).toContainEqual({ field: 'risk', toml: 'low', file: 'medium' })
      expect(all.filter((c) => / after: /.test(c))).toEqual([])
    })

    it('P6: covers sul requisito dell\'initiative', () => {
      const f = epic('epic-fondamenta-e-accesso').tickets.find((t) => t.covers.includes('R1'))!
      expect(f.coversParent).toEqual(['R12'])
      const ids = new Set(p.initiatives[0].requirements.map((r) => r.id))
      const orphans = [...p.tickets.values()].flatMap((t) => t.coversParent.filter((c) => !ids.has(c)).map((c) => `${t.key} ${c}`))
      expect(orphans).toEqual([])
    })
  })
})

// Lettura dal vivo delle issue: serve GITHUB_TOKEN con Issues: read su page-builder.
describe.skipIf(!process.env.GITHUB_TOKEN)('issue di page-builder dal vivo', () => {
  it('G1: tutte le issue in una richiesta, con padre, blocchi e milestone', async () => {
    let calls = 0
    const counted = ((url: string, init: RequestInit) => (calls++, fetch(url, init))) as typeof fetch
    const { issues, truncated } = await fetchIssues({ owner: 'AlessandroPaciello', repo: 'page-builder' }, process.env.GITHUB_TOKEN, { fetch: counted })
    console.log(`issue lette: ${issues.length}, richieste: ${calls}`)
    expect(truncated).toBe(false)
    expect(calls).toBe(1)
    expect(issues.length).toBeGreaterThanOrEqual(41)
    const byNo = new Map(issues.map((i) => [i.number, i]))
    expect(byNo.get(128)).toMatchObject({ state: 'OPEN', parent: 76, milestone: { number: 1 } })
    expect(byNo.get(128)!.labels).toContain('in-progress')
    expect(byNo.get(91)!.blockedBy).toHaveLength(3)
    expect(byNo.get(76)!.labels).toContain('epic')
  })

  it.skipIf(!root)('G3/G4: abbinamento e differenze', async () => {
    const p = load()
    const { issues } = await fetchIssues({ owner: 'AlessandroPaciello', repo: 'page-builder' }, process.env.GITHUB_TOKEN)
    const r = matchIssues(p, issues)
    const all = [...r.tickets.entries(), ...r.epics.entries()].flatMap(([k, m]) => m.drifts.map((d) => `#${m.issue.number} ${k} ${d.kind}: ${d.local} | ${d.github}`))
    console.log('differenze:', all, 'non adottate:', r.unadopted.map((i) => i.number), 'mancanti:', r.missing, 'non pubblicati:', r.unpublished)
    const t41 = r.tickets.get('epic-design-system-token-e-componenti-da-penpot#41')!
    expect(t41.issue.number).toBe(128)
    expect(t41.drifts).toEqual(expect.arrayContaining([
      { kind: 'status', local: 'backlog', github: 'in-progress' },
      { kind: 'mirror', local: 'backlog', github: 'in-progress' },
    ]))
    expect(r.epics.get('epic-design-system-token-e-componenti-da-penpot')!.issue.number).toBe(76)
    expect(r.milestones.get('initiative-page-builder')?.number).toBe(1)
    expect(r.unadopted).toEqual([])
    expect(r.missing).toEqual([])
  })
})
