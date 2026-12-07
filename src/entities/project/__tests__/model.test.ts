import { describe, expect, it } from 'vitest'
import { parseFrontmatter } from '@/shared/lib/frontmatter'
import { buildProject, parseCsv, parseMemlog, parseRequirements, makeDoc, type FileEntry } from '../model/project'
import { normalizeStatus } from '../model/status'
import { parseRepoInput } from '@/shared/api'

const O = '_bmad-output/initiative-demo'
const T = `${O}/tickets`
const E = `${T}/epic-uno`

const texts = new Map<string, string>([
  ['_bmad/config.toml', `[core]\nproject_name = "demo"\noutput_folder = "{project-root}/_bmad-output"\n\n[agents.bmad-agent-pm]\nmodule = "bmm"\nname = "John"\ntitle = "Product Manager"\nicon = "📋"\n`],
  ['_bmad/module-help.csv', `module,skill,display-name,menu-code,description,action,args,phase,preceded-by,followed-by,required,output-location,outputs\nbmm,bmad-prd,"[PR] PRD, completo",PR,Crea il PRD,run,,plan,,,true,,\n`],
  [`${O}/initiative-demo.md`, `---\ntype: initiative\ntitle: "Demo"\nstatus: in-progress\n---\n\n# Demo\n\n## Requirements\n\n1. **R1 (FR1):** Primo requisito.\n2. **R2 (FR2):** Secondo requisito.\n\n## Constraints\n`],
  [`${T}/tickets.toml`, `[[epic]]\nid = 1\nslug = "epic-uno"\ntitle = "Epic uno"\ncovers = ["R1"]\n\n[[epic]]\nid = 2\nslug = "epic-due"\ntitle = "Epic due"\ncovers = ["R2"]\n`],
  [`${E}/epic-uno.md`, `---\ntype: epic\ntitle: Epic: uno con due punti\nparent: initiative-demo\nstatus: in-progress\n---\n\n## Requirements\n\n### R1 (parent R1): Cosa\ntesto\n`],
  [`${E}/tickets/tickets.toml`, `[[entry]]\nid = 1\ntype = "story"\ntitle = "Prima"\ncovers = ["R1"]\nafter = []\n\n[[entry]]\nid = 2\ntype = "story"\ntitle = "Seconda"\ncovers = ["R1"]\nafter = [1]\n`],
  [`${E}/tickets/story-prima-plan.md`, `---\nticket: 1\ntitle: '1.1 Prima'\nstatus: 'done'\n---\nbody`],
  [`${E}/tickets/story-seconda.md`, `---\nid: 2\ntype: story\ntitle: "Seconda"\nparent: epic-uno\ntracker_id: "77"\ntracker_status: backlog\n---\n\n## Description\n\nDesc seconda.\n`],
  [`${E}/tickets/bug-extra.md`, `---\nid: 3\ntype: bug\ntitle: "Bug fuori toml"\nafter: ["77"]\n---\n`],
  [`${O}/.memlog.md`, `---\ntopic: Demo\nupdated: 2026-07-26T09:06\n---\n\n- (decision) Usiamo X.\n- (event) Fatto Y\n  continua qui.\n`],
])
const files: FileEntry[] = [...texts.keys(), '.claude/skills/bmad-prd/SKILL.md'].map((path) => ({ path, sha: path, size: 10 }))

describe('buildProject', () => {
  const p = buildProject({ files, texts })

  it('trova initiative, requisiti ed epic in ordine', () => {
    expect(p.projectName).toBe('demo')
    expect(p.initiatives).toHaveLength(1)
    const i = p.initiatives[0]
    expect(i.requirements.map((r) => r.id)).toEqual(['R1', 'R2'])
    expect(i.requirements[0].refs).toEqual(['FR1'])
    expect(i.epics.map((e) => e.slug)).toEqual(['epic-uno', 'epic-due'])
    expect(i.epics[0].status).toBe('in-progress')
    expect(i.epics[0].requirements[0]).toMatchObject({ id: 'R1', refs: ['R1'], text: 'Cosa' })
  })

  it('unisce toml, story e plan per id', () => {
    const t = p.initiatives[0].epics[0].tickets
    expect(t.map((x) => x.id)).toEqual([1, 2, 3])
    expect(t[0].status).toBe('done')
    expect(t[0].plan?.path).toContain('story-prima-plan.md')
    expect(t[1].doc?.path).toContain('story-seconda.md')
    expect(t[1].status).toBe('backlog')
    expect(t[1].description).toBe('Desc seconda.')
    expect(t[2].type).toBe('bug')
  })

  it('risolve after per id locale e tracker id', () => {
    const t = p.initiatives[0].epics[0].tickets
    expect(t[1].deps).toEqual([{ ref: 1, kind: 'ticket', key: 'epic-uno#1' }])
    expect(t[2].deps).toEqual([{ ref: '77', kind: 'ticket', key: 'epic-uno#2' }])
  })

  it('legge memlog, agenti e skill', () => {
    expect(p.memlog.map((m) => m.tag)).toEqual(['decision', 'event'])
    expect(p.memlog[1].text).toBe('Fatto Y continua qui.')
    expect(p.agents[0]).toMatchObject({ name: 'John', icon: '📋' })
    expect(p.moduleSkills[0].displayName).toBe('[PR] PRD, completo')
    expect(p.installedSkills).toEqual(['bmad-prd'])
    expect(p.warnings).toEqual([])
  })
})

describe('helpers', () => {
  it('frontmatter tollerante', () => {
    expect(parseFrontmatter('---\ntitle: A: B\ncovers: [R1, R2]\n---\nx').data).toEqual({ title: 'A: B', covers: ['R1', 'R2'] })
  })
  it('requisiti in elenco e in heading', () => {
    expect(parseRequirements('## Requirements\n\n1. **R3 (parent R2, R5):** testo\n### R4: altro\n## X\n1. **R9 (FR9):** no')).toEqual([
      { id: 'R3', refs: ['R2', 'R5'], text: 'testo', scenarios: [] },
      { id: 'R4', refs: [], text: 'altro', scenarios: [] },
    ])
  })
  it('requisiti in elenco semplice, senza grassetto, con parentesi annidate nei riferimenti', () => {
    const body = '## Requirements\n\nGli id citati sono quelli dello spike.\n\n- R1 (spike (b)1): primo testo\n- R3 (spike (b)3, P1, P2): terzo\n- R11: senza riferimenti\n* R12 (parent R4): asterisco'
    expect(parseRequirements(body)).toEqual([
      { id: 'R1', refs: [], text: 'primo testo', scenarios: [] },
      { id: 'R3', refs: ['P1', 'P2'], text: 'terzo', scenarios: [] },
      { id: 'R11', refs: [], text: 'senza riferimenti', scenarios: [] },
      { id: 'R12', refs: ['R4'], text: 'asterisco', scenarios: [] },
    ])
  })
  it('csv con virgolette', () => {
    expect(parseCsv('a,b\n"x, y","q""z"\n')).toEqual([{ a: 'x, y', b: 'q"z' }])
  })
  it('memlog', () => {
    expect(parseMemlog(makeDoc('x/.memlog.md', '- (note) ciao'))[0]).toMatchObject({ tag: 'note', text: 'ciao' })
  })
  it('status', () => {
    expect(normalizeStatus('ready-for-dev')).toBe('ready')
    expect(normalizeStatus('complete')).toBe('done')
    expect(normalizeStatus(undefined)).toBe('backlog')
  })
  it('input repository', () => {
    expect(parseRepoInput('https://github.com/a/b/tree/develop/_bmad-output')).toEqual({ owner: 'a', repo: 'b', ref: 'develop' })
    expect(parseRepoInput('a/b@feat/x')).toEqual({ owner: 'a', repo: 'b', ref: 'feat/x' })
    expect(parseRepoInput('nope')).toBeNull()
  })
})
