// Formato BMAD 7 (riferimento: BMAD-METHOD v7.2.0, skills/method/bmod-method/scripts/tickets.py).
import { describe, expect, it } from 'vitest'
import { normalizeStatus } from '../model/status'
import { build } from './helpers'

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
      `[[entry]]\nid = 5\ntitle = "Cinque"\nafter = ["1"]`,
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
    expect(deps(a, 5)).toEqual([{ kind: 'unresolved' }])
    expect(p.warnings).toContain(`Dipendenza non risolta: ${EB}/tickets/tickets.toml entry 4 → after "nope"`)
  })

  it('after degli epic', () => {
    expect(b.gatedBy.map(({ ref, ...d }) => d)).toEqual([{ kind: 'epic', slug: 'epic-a' }])
    expect(p.initiatives[0].epics[2].gatedBy.map(({ ref, ...d }) => d)).toEqual([{ kind: 'ticket', key: 'epic-a#2' }])
  })

  it('after degli epic in tabella: { epic = N, needs = "…" }', () => {
    const q = build({
      [`${O}/initiative-x.md`]: '---\ntype: initiative\ntitle: X\n---\n',
      [`${O}/tickets/tickets.toml`]: [
        '[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "A"',
        '[[epic]]\nid = 2\nslug = "epic-b"\ntitle = "B"\nafter = [{ epic = 1, needs = "il progetto isolato" }]',
        '[[epic]]\nid = 3\nslug = "epic-c"\ntitle = "C"\nafter = [{ epic = 1, needs = "uno" }, { epic = 2 }, { epic = 9 }]',
      ].join('\n\n'),
    })
    const [, eb, ec] = q.initiatives[0].epics
    expect(eb.gatedBy.map(({ ref, ...d }) => d)).toEqual([{ kind: 'epic', slug: 'epic-a', needs: 'il progetto isolato' }])
    expect(ec.gatedBy.map(({ ref, ...d }) => d)).toEqual([
      { kind: 'epic', slug: 'epic-a', needs: 'uno' },
      { kind: 'epic', slug: 'epic-b' },
      { kind: 'unresolved' },
    ])
    expect(q.warnings.some((w) => w.includes('epic 9'))).toBe(true)
  })

  it('indice dei ticket per chiave', () => {
    expect(p.tickets.get('epic-a#1')?.title).toBe('Uno')
  })
})

describe('P3 — campi tracker e store', () => {
  const files = {
    ...base,
    [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\ntracker_id: "1"\nremote: "https://github.com/o/r/milestone/1"\n---\n`,
    [`${EA}/epic-a.md`]: `---\ntype: epic\ntitle: A\nparent: initiative-x\ntracker_id: "76"\nremote: "https://github.com/o/r/issues/76"\n---\n`,
    [`${EA}/tickets/story-uno.md`]: `---\nid: 1\ntype: story\ntitle: Uno\ntracker_id: "9"\nassignee: "octo"\n---\n`,
  }

  it('tracker_id e remote di initiative ed epic, assignee del ticket', () => {
    const p = build(files)
    const i = p.initiatives[0]
    expect(i).toMatchObject({ trackerId: '1', remote: 'https://github.com/o/r/milestone/1' })
    expect(i.epics[0]).toMatchObject({ trackerId: '76', remote: 'https://github.com/o/r/issues/76' })
    expect(i.epics[0].tickets[0]).toMatchObject({ trackerId: '9', assignee: 'octo' })
  })

  it('un tracker id di epic risolve un after', () => {
    const p = build({ ...files, [`${EA}/tickets/tickets.toml`]: `[[entry]]\nid = 1\ntitle = "Uno"\n\n[[entry]]\nid = 2\ntitle = "Due"\nafter = ["76"]\n` })
    expect(p.initiatives[0].epics[0].tickets[1].deps).toEqual([{ ref: '76', kind: 'epic', slug: 'epic-a' }])
  })

  it('config dello store, con default repo', () => {
    const p = build({ ...files, '_bmad/custom/ticketing-store-config.toml': `[tickets]\nstore = "github"\nrepo = "o/r"\n` })
    expect(p.tracker).toMatchObject({ store: 'github', repo: 'o/r' })
    expect(build(files).tracker).toMatchObject({ store: 'repo' })
    expect(build(files).tracker.repo).toBeUndefined()
    expect(build({ ...files, '_bmad/custom/ticketing-store-config.toml': `[tickets]\nstore = "github"\nrepo = ""\n` }).tracker).toMatchObject({ store: 'github' })
    expect(build({ ...files, '_bmad/custom/ticketing-store-config.toml': `[tickets]\nstore = "github"\nrepo = ""\n` }).tracker.repo).toBeUndefined()
  })
})

describe('P4 — contenuto del ticket', () => {
  const plan = [
    `---\nticket: '1'\nstatus: 'done'\n---\n`,
    `## Intent\n\nx\n`,
    `## Tasks & Acceptance\n\n**Execution:**\n- [x] \`a.ts\` -- uno\n- [x] \`b.ts\` -- due\n- [ ] \`c.ts\` -- tre\n`,
    `**Acceptance Criteria:**\n- Given A, when B, then C\n- Given D,\n  when E, then F\n\n## Verification\n\n**Commands:**\n- \`npm test\` -- verde\n`,
  ].join('\n')

  it('criteri, task e verification dal plan', () => {
    const p = build({
      ...base,
      [`${EA}/tickets/story-uno.md`]: `---\nid: 1\ntype: story\ntitle: Uno\n---\n`,
      [`${EA}/tickets/story-uno-plan.md`]: plan,
    })
    const t = p.initiatives[0].epics[0].tickets[0]
    expect(t.acceptance).toEqual(['Given A, when B, then C', 'Given D, when E, then F'])
    expect(t.acceptanceFrom).toBe('plan')
    expect(t.tasks).toEqual({ done: 2, total: 3 })
    expect(t.verification).toBe('**Commands:**\n- `npm test` -- verde')
  })

  it('plan migrato da v6: lista numerata e Tasks / Subtasks', () => {
    const p = build({
      ...base,
      [`${EA}/tickets/story-uno-plan.md`]: `---\nticket: 1\nstatus: done\n---\n\n## Acceptance Criteria\n\n1. **Given** A **When** B\n2. **And** C\n\n## Tasks / Subtasks\n\n- [x] Task 1: uno (AC: #1)\n  - [x] sotto\n  - [ ] sotto due\n- [ ] Task 2: due\n`,
    })
    const t = p.initiatives[0].epics[0].tickets[0]
    expect(t.acceptance).toEqual(['**Given** A **When** B', '**And** C'])
    expect(t.acceptanceFrom).toBe('plan')
    expect(t.tasks).toEqual({ done: 1, total: 2 })
  })

  it('senza plan: criteri dalla story, altrimenti vuoti', () => {
    const p = build({
      ...base,
      [`${EA}/tickets/story-uno.md`]: `---\nid: 1\ntype: story\ntitle: Uno\n---\n\n## Acceptance Criteria\n\n- primo\n- secondo\n`,
      [`${EA}/tickets/story-due.md`]: `---\nid: 2\ntype: story\ntitle: Due\n---\n`,
    })
    const [a, b] = p.initiatives[0].epics[0].tickets
    expect(a.acceptance).toEqual(['primo', 'secondo'])
    expect(a.acceptanceFrom).toBe('story')
    expect(b).toMatchObject({ acceptance: [], acceptanceFrom: undefined, tasks: { done: 0, total: 0 }, verification: undefined })
  })

  it('scenari WHEN/THEN dei requisiti dell\'epic', () => {
    const p = build({
      ...base,
      [`${EA}/epic-a.md`]: [
        `---\ntype: epic\ntitle: A\nparent: initiative-x\n---\n`,
        `## Requirements\n\n### R1 (parent R1): Composizione\nIl Tool deve comporre.\n`,
        `#### Scenario: Composizione pagina\n- **WHEN** l'utente trascina\n- **THEN** l'anteprima si aggiorna\n`,
        `#### Scenario: Struttura serializzata\n- **WHEN** salva\n- **THEN** il JSON è stabile\n`,
        `### R2 (parent R2): Altro\ntesto\n`,
      ].join('\n'),
    })
    const [r1, r2] = p.initiatives[0].epics[0].requirements
    expect(r1.scenarios).toEqual([
      { title: 'Composizione pagina', when: "l'utente trascina", then: "l'anteprima si aggiorna" },
      { title: 'Struttura serializzata', when: 'salva', then: 'il JSON è stabile' },
    ])
    expect(r2.scenarios).toEqual([])
  })
})

describe('P5 — conflitti tickets.toml ↔ story', () => {
  const toml = `[[entry]]\nid = 1\ntitle = "Uno"\n\n[[entry]]\nid = 2\ntitle = "Due"\nrisk = "low"\nhitl = false\ncovers = ["R1", "R2"]\nafter = [1]\n`
  const story = (fm: string) => `---\nid: 2\ntype: story\n${fm}\n---\n`
  const ticket2 = (fm: string) =>
    build({
      ...base,
      [`${EA}/tickets/tickets.toml`]: toml,
      [`${EA}/tickets/story-uno.md`]: `---\nid: 1\ntype: story\ntitle: Uno\ntracker_id: "9"\n---\n`,
      [`${EA}/tickets/story-due.md`]: story(fm),
    }).initiatives[0].epics[0].tickets[1]

  it('segnala i campi diversi e lascia il valore del toml', () => {
    const t = ticket2(`title: "Due bis"\nrisk: medium\nhitl: true\ncovers: [R1]\nafter: []`)
    expect(t.conflicts).toEqual([
      { field: 'title', toml: 'Due', file: 'Due bis' },
      { field: 'risk', toml: 'low', file: 'medium' },
      { field: 'hitl', toml: 'false', file: 'true' },
      { field: 'covers', toml: 'R1, R2', file: 'R1' },
      { field: 'after', toml: 'epic-a#1', file: '—' },
    ])
    expect(t).toMatchObject({ title: 'Due', risk: 'low', hitl: false })
  })

  it('nessun conflitto con ordine, spazi o forma di after diversi', () => {
    expect(ticket2(`title: " Due "\nrisk: low\nhitl: false\ncovers: [R2, R1]\nafter: ["9"]`).conflicts).toEqual([])
  })

  it('un after non risolto dà un solo avviso anche con il confronto toml ↔ story', () => {
    const p = build({
      ...base,
      [`${EA}/tickets/tickets.toml`]: `[[entry]]\nid = 1\ntitle = "Uno"\nafter = ["nope"]\n`,
      [`${EA}/tickets/story-uno.md`]: `---\nid: 1\ntype: story\ntitle: Uno\nafter: ["nope"]\n---\n`,
    })
    expect(p.warnings.filter((w) => w.startsWith('Dipendenza non risolta'))).toHaveLength(1)
  })

  it('nessun conflitto se il campo manca da una parte', () => {
    expect(ticket2(`title: Due`).conflicts).toEqual([])
  })
})

describe('P6 — covers risolti sul requisito padre', () => {
  it('requisito dell\'epic → padre, anche R1.2; senza requisito resta l\'id', () => {
    const p = build({
      ...base,
      [`${EA}/epic-a.md`]: `---\ntype: epic\ntitle: A\nparent: initiative-x\n---\n\n## Requirements\n\n1. **R1 (parent R12):** uno\n2. **R2:** senza padre\n3. **R3 (parent R4, R5):** due padri\n`,
      [`${EA}/tickets/tickets.toml`]: [
        `[[entry]]\nid = 1\ntitle = "A"\ncovers = ["R1"]`,
        `[[entry]]\nid = 2\ntitle = "B"\ncovers = ["R1.2", "R1"]`,
        `[[entry]]\nid = 3\ntitle = "C"\ncovers = ["R2", "R9"]`,
        `[[entry]]\nid = 4\ntitle = "D"\ncovers = ["R3"]`,
      ].join('\n\n'),
    })
    const cp = p.initiatives[0].epics[0].tickets.map((t) => t.coversParent)
    expect(cp).toEqual([['R12'], ['R12'], ['R2', 'R9'], ['R4', 'R5']])
  })
})
