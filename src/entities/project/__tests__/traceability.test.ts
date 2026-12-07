import { describe, expect, it } from 'vitest'
import {
  buildChain,
  capabilityFor,
  chainCounts,
  filterRows,
  isCovered,
  initiativeCapabilities,
  parseCapabilities,
  requirementNumber,
  rowGroup,
  unmatchedCapabilities,
} from '../model/traceability'
import { build } from './helpers'

const O = '_bmad-output/initiative-x'
const T = `${O}/tickets`
const EA = `${T}/epic-a`
const EB = `${T}/epic-b`
const EC = `${T}/epic-c`
const SPEC = `${O}/spec-x/SPEC.md`

const spec = (caps: string) => `---\nid: SPEC-x\nsources: []\n---\n\n${caps}`

const capabilitiesMd = `# X

## Capabilities

- **CAP-1 — Pipeline token**
  - **intent:** prima riga
    continuazione dell'intent
  - **success:** il seme diventa temi. Dettaglio → [pipeline.md](./pipeline.md)

- **CAP-2 - Generazione**
  - **intent:** genera gli stili
  - **success:** la CI verifica i file generati

testo estraneo sotto le capability

## Next

- **CAP-9 — Fuori sezione**
  - **intent:** non va letto
  - **success:** mai
`

const story = (id: number, status: string, covers: string) =>
  `---\nid: ${id}\ntype: story\ntitle: T${id}\nstatus: ${status}\ncovers: [${covers}]\n---\n`

const fixture = (sources = `[${SPEC}]`) =>
  build({
    [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\nsources: ${sources}\n---\n\n## Requirements\n\n1. **R1 (FR1):** Il sistema porta i token in Penpot.\n2. **R2 (FR2):** Il sistema genera le story.\n3. **R3:** Requisito senza capability.\n`,
    [`${T}/tickets.toml`]: `[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "A"\ncovers = ["R1", "R2"]\n\n[[epic]]\nid = 2\nslug = "epic-b"\ntitle = "B"\ncovers = ["R1", "R3"]\n\n[[epic]]\nid = 3\nslug = "epic-c"\ntitle = "C"\n`,
    [`${EA}/epic-a.md`]: `---\ntype: epic\ntitle: A\nparent: initiative-x\n---\n\n## Requirements\n\n### R1 (parent R1): Token\nIl tool sincronizza i token.\n\n### R2 (parent R2): Generazione\nGenera stili e story.\n`,
    [`${EB}/epic-b.md`]: `---\ntype: epic\ntitle: B\nparent: initiative-x\n---\n\n## Requirements\n\n### R1 (parent R1): Token anche qui\nAnche B eredita il requisito.\n`,
    [`${EC}/epic-c.md`]: `---\ntype: epic\ntitle: C\nparent: initiative-x\n---\n`,
    [`${EA}/tickets/s1.md`]: story(1, 'done', 'R1'),
    [`${EA}/tickets/s2.md`]: story(2, 'backlog', 'R2'),
    [`${EA}/tickets/s3.md`]: story(3, 'in-progress', 'R1.2'),
    [`${EB}/tickets/s1.md`]: story(1, 'review', 'R1'),
    [`${EC}/tickets/s1.md`]: story(1, 'backlog', 'R1'),
    [`${SPEC}`]: spec(capabilitiesMd),
  })

describe('capability della SPEC', () => {
  it('legge CAP, intent e success, con le continuazioni indentate', () => {
    const caps = parseCapabilities(capabilitiesMd, SPEC)
    expect(caps.map((c) => c.id)).toEqual(['CAP-1', 'CAP-2'])
    expect(caps[0]).toMatchObject({
      title: 'Pipeline token',
      intent: "prima riga continuazione dell'intent",
      success: 'il seme diventa temi. Dettaglio → [pipeline.md](./pipeline.md)',
      path: SPEC,
    })
    expect(caps[1]).toMatchObject({ title: 'Generazione', intent: 'genera gli stili' })
  })

  it('ignora le sezioni successive e i file senza Capabilities', () => {
    expect(parseCapabilities(capabilitiesMd, SPEC).some((c) => c.id === 'CAP-9')).toBe(false)
    expect(parseCapabilities('# Solo testo\n', SPEC)).toEqual([])
  })

  it('legge solo le fonti dichiarate, anche relative all\'initiative', () => {
    const p = fixture(`["spec-x/SPEC.md"]`)
    const set = initiativeCapabilities(p.initiatives[0], p)
    expect(set.capabilities.map((c) => c.id)).toEqual(['CAP-1', 'CAP-2'])
    expect(set.sources).toEqual([SPEC])
    expect(set.missing).toEqual([])
  })

  it('concatena più fonti dichiarate in sources', () => {
    const second = `${O}/spec-y/SPEC.md`
    const p = build({
      [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\nsources: ["${SPEC}", "${second}"]\n---\n\n## Requirements\n\n1. **R1 (FR1):** Uno.\n`,
      [`${SPEC}`]: spec(capabilitiesMd),
      [`${second}`]: spec('## Capabilities\n\n- **CAP-3 — Terza**\n  - **intent:** da un\'altra fonte\n  - **success:** ok\n'),
    })
    const set = initiativeCapabilities(p.initiatives[0], p)
    expect(set.capabilities.map((c) => c.id)).toEqual(['CAP-1', 'CAP-2', 'CAP-3'])
    expect(set.sources).toEqual([SPEC, second])
  })

  it('una fonte mancante non interrompe la lettura', () => {
    const p = fixture(`["${SPEC}", "spec-x/MANCANTE.md"]`)
    const set = initiativeCapabilities(p.initiatives[0], p)
    expect(set.capabilities).toHaveLength(2)
    expect(set.missing).toEqual(['spec-x/MANCANTE.md'])
  })
})

describe('corrispondenza requisito ↔ capability', () => {
  it('usa FRn nei refs, altrimenti Rn', () => {
    const cap = { id: 'CAP-7', title: '', intent: '', success: '', path: SPEC, order: 0 }
    expect(requirementNumber({ id: 'R1', refs: ['FR7'], text: '', scenarios: [] })).toBe(7)
    expect(requirementNumber({ id: 'R3', refs: [], text: '', scenarios: [] })).toBe(3)
    expect(capabilityFor({ id: 'R1', refs: ['FR7'], text: '', scenarios: [] }, [cap])?.id).toBe('CAP-7')
  })
})

describe('catena', () => {
  it('collega capability, requisiti degli epic e story, senza duplicati', () => {
    const p = fixture()
    const init = p.initiatives[0]
    const { capabilities } = initiativeCapabilities(init, p)
    const rows = buildChain(init, capabilities)
    expect(rows.map((r) => r.req.id)).toEqual(['R1', 'R2', 'R3'])

    const r1 = rows[0]
    expect(r1.capability?.id).toBe('CAP-1')
    expect(r1.epicReqs.map((x) => `${x.epic.slug}:${x.req.id}`)).toEqual(['epic-a:R1', 'epic-b:R1'])
    expect(r1.tickets.map((t) => t.key)).toEqual(['epic-a#1', 'epic-a#3', 'epic-b#1', 'epic-c#1'])
    expect(r1).toMatchObject({ done: 1, total: 4, progress: 'active' })
  })

  it('review non è fatto; senza story il requisito è non pianificato', () => {
    const p = fixture()
    const init = p.initiatives[0]
    const rows = buildChain(init, initiativeCapabilities(init, p).capabilities)
    expect(rows[1]).toMatchObject({ done: 0, total: 1, progress: 'planned' })
    expect(rows[2]).toMatchObject({ done: 0, total: 0, progress: 'none' })
    expect(rows[2].capability).toBeUndefined()
    expect(rows[2].coveringEpics.map((e) => e.slug)).toEqual(['epic-b'])
    expect(rows[1].coveringEpics.map((e) => e.slug)).toEqual(['epic-a'])
    expect(unmatchedCapabilities(rows, initiativeCapabilities(init, p).capabilities)).toEqual([])
  })

  it('elenca le capability senza requisito', () => {
    const p = fixture()
    const init = p.initiatives[0]
    const caps = [...initiativeCapabilities(init, p).capabilities, { id: 'CAP-8', title: 'Orfana', intent: '', success: '', path: SPEC, order: 9 }]
    const rows = buildChain(init, caps)
    expect(unmatchedCapabilities(rows, caps).map((c) => c.id)).toEqual(['CAP-8'])
  })
})

describe('initiative distinte', () => {
  it('stessi id di requisito in due initiative: la catena prende solo le story della propria', () => {
    const story = (id: number, covers: string) => `---\nid: ${id}\ntype: story\ntitle: S${id}\nstatus: done\ncovers: [${covers}]\n---\n`
    const p = build({
      '_bmad-output/initiative-a/initiative-a.md': '---\ntype: initiative\ntitle: A\n---\n\n## Requirements\n\n- R1: requisito di A\n',
      '_bmad-output/initiative-a/tickets/epic-a1/epic-a1.md': '---\ntype: epic\ntitle: A1\ncovers: [R1]\n---\n\n## Requirements\n\n- R1 (parent R1): epic di A\n',
      '_bmad-output/initiative-a/tickets/epic-a1/tickets/s1.md': story(1, 'R1'),
      '_bmad-output/initiative-b/initiative-b.md': '---\ntype: initiative\ntitle: B\n---\n\n## Requirements\n\n- R1: requisito di B\n',
      '_bmad-output/initiative-b/tickets/epic-b1/epic-b1.md': '---\ntype: epic\ntitle: B1\ncovers: [R1]\n---\n\n## Requirements\n\n- R1 (parent R1): epic di B\n',
      '_bmad-output/initiative-b/tickets/epic-b1/tickets/s1.md': story(1, 'R1'),
    })
    const [a, b] = p.initiatives
    expect(buildChain(a, [])[0].tickets.map((t) => t.key)).toEqual(['epic-a1#1'])
    expect(buildChain(b, [])[0].tickets.map((t) => t.key)).toEqual(['epic-b1#1'])
    expect(buildChain(a, [])[0].epicReqs.map((x) => x.epic.slug)).toEqual(['epic-a1'])
  })
})

describe('gruppi e filtri della catena', () => {
  // R1 attiva (una story fatta, altre no), R2 pianificata, R3 coperta ma senza story, R4 non coperta da nessun epic
  const p = build({
    [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\n---\n\n## Requirements\n\n1. **R1 (FR1):** Uno.\n2. **R2 (FR2):** Due.\n3. **R3 (FR3):** Tre.\n4. **R4 (FR4):** Quattro.\n5. **R5 (FR5):** Cinque.\n`,
    [`${T}/tickets.toml`]: `[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "A"\ncovers = ["R1", "R2", "R3", "R5"]\n`,
    [`${EA}/epic-a.md`]: `---\ntype: epic\ntitle: A\nparent: initiative-x\n---\n`,
    [`${EA}/tickets/s1.md`]: story(1, 'done', 'R1'),
    [`${EA}/tickets/s2.md`]: story(2, 'backlog', 'R1'),
    [`${EA}/tickets/s3.md`]: story(3, 'backlog', 'R2'),
    [`${EA}/tickets/s4.md`]: story(4, 'done', 'R5'),
  })
  const init = p.initiatives[0]
  const rows = buildChain(init, [])
  const group = (id: string) => rowGroup(rows.find((r) => r.req.id === id)!)

  it('ogni requisito cade in un gruppo solo', () => {
    expect(['R1', 'R2', 'R3', 'R4', 'R5'].map(group)).toEqual(['active', 'notStarted', 'notStarted', 'uncovered', 'done'])
  })

  it('coperto: lo elenca un epic in covers o lo eredita; un requisito senza epic non lo è', () => {
    expect(rows.map((r) => [r.req.id, isCovered(r)])).toEqual([['R1', true], ['R2', true], ['R3', true], ['R4', false], ['R5', true]])
  })

  it('una story in lavorazione o in review basta perché il requisito sia in corso, anche senza story fatte', () => {
    for (const status of ['in-progress', 'review']) {
      const q = build({
        [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\n---\n\n## Requirements\n\n1. **R1 (FR1):** Uno.\n`,
        [`${T}/tickets.toml`]: `[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "A"\ncovers = ["R1"]\n`,
        [`${EA}/epic-a.md`]: `---\ntype: epic\ntitle: A\nparent: initiative-x\n---\n`,
        [`${EA}/tickets/s1.md`]: story(1, status, 'R1'),
      })
      expect(rowGroup(buildChain(q.initiatives[0], [])[0])).toBe('active')
    }
  })

  it('i conteggi sommano al totale e il filtro "tutti" non toglie niente', () => {
    const c = chainCounts(rows)
    expect(c).toEqual({ all: 5, uncovered: 1, notStarted: 2, active: 1, done: 1 })
    expect(c.uncovered + c.notStarted + c.active + c.done).toBe(c.all)
    expect(filterRows(rows, 'all')).toHaveLength(5)
  })

  it('ogni filtro tiene solo i suoi requisiti, nell\'ordine originale', () => {
    expect(filterRows(rows, 'uncovered').map((r) => r.req.id)).toEqual(['R4'])
    expect(filterRows(rows, 'notStarted').map((r) => r.req.id)).toEqual(['R2', 'R3'])
    expect(filterRows(rows, 'active').map((r) => r.req.id)).toEqual(['R1'])
    expect(filterRows(rows, 'done').map((r) => r.req.id)).toEqual(['R5'])
  })
})
