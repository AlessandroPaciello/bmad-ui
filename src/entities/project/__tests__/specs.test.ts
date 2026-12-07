import { describe, expect, it } from 'vitest'
import { artifactGroups, buildSpecs, docSummary, parseDecisions } from '../model/specs'
import { makeDoc } from '../model/project'
import { build } from './helpers'

const OUT = '_bmad-output'
const O = `${OUT}/initiative-x`
const SPEC = `${O}/spec-x/SPEC.md`
const ARCH = `${O}/architecture-x-2026-07-25/ARCHITECTURE-SPINE.md`
const ARCH_OLD = `${O}/architecture-x-2026-06-01/ARCHITECTURE-SPINE.md`

const spine = `---
type: architecture-spine
purpose: build-substrate
scope: 'Monolite esagonale con core estraibile e adapter.'
updated: '2026-10-17'
---

# Spine

| AD-1 riferito in tabella | parent AD-1 | nota |

### AD-1 — Core esagonale

testo

### AD-2 — Topologia monolite [ADOPTED]

## AD-3: Contratti unici [rivisto 2026-09-12]

\`\`\`
### AD-9 — dentro un blocco di codice
\`\`\`
`

const fixture = (sources = `[${SPEC}]`) =>
  build({
    [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\nsources: ${sources}\ncompanions: [${O}/ux-x/DESIGN.md, ${O}/spec-x/glossary.md]\n---\n`,
    [SPEC]: `---\nid: SPEC-x\ncompanions:\n  - ./glossary.md\n  - ./rbac.md\n  - ../architecture-x-2026-07-25/ARCHITECTURE-SPINE.md\n---\n\n# SPEC X\n\n> nota\n\nIl contratto completo.\n`,
    [`${O}/spec-x/glossary.md`]: `# Glossario\n\nTermini.\n`,
    [`${O}/spec-x/rbac.md`]: `# RBAC\n\nRuoli.\n`,
    [`${O}/spec-x/.memlog.md`]: `memlog`,
    [ARCH]: spine,
    [ARCH_OLD]: `---\ntype: architecture-spine\n---\n\n> **Superato (2026-10-17).** Sostituita dalla spine nuova.\n\n### AD-1 — Vecchia\n`,
    [`${O}/architecture-x-2026-07-25/reviews/review-rubric.md`]: `# Review rubric\n\nOk.\n`,
    [`${O}/ux-x/DESIGN.md`]: `---\ndescription: "Design system generato da Penpot."\n---\n# Design\n`,
    [`${O}/ux-x/EXPERIENCE.md`]: `# Experience\n\nFlussi.\n`,
    [`${O}/ux-x/validation-report.md`]: `# Validation\n\nEsito.\n`,
    [`${O}/archive-v6/epics.md`]: `# Epics v6\n\nStorico.\n`,
    [`${O}/archive-v6/implementation-readiness-report.md`]: `# Readiness\n\nVecchio.\n`,
    [`${O}/archive-v6/spec-old/SPEC.md`]: `# Vecchia SPEC\n`,
    [`${OUT}/initiative-y/initiative-y.md`]: `---\ntype: initiative\ntitle: Y\n---\n`,
    [`${OUT}/initiative-y/architecture-y/ARCHITECTURE-SPINE.md`]: `### AD-1 — Altra initiative\n`,
    [`${OUT}/forge/idea-a/forged-idea.md`]: `# Idea A\n`,
    [`${OUT}/forge/idea-a/simulazione.md`]: `# Simulazione\n`,
    [`${OUT}/forge/idea-a/.memlog.md`]: `memlog`,
    [`${OUT}/spikes/spike-b-2026-10-10/README.md`]: `# Spike B\n`,
    [`${OUT}/spikes/spike-b-2026-10-10/recipes/card.md`]: `# Card\n`,
    [`${OUT}/brainstorming/brain-c/brainstorm-intent.md`]: `# Brainstorm C\n`,
    [`${OUT}/brainstorming/brain-c/.memlog.md`]: `memlog`,
    [`${OUT}/forge/solo-memlog/.memlog.md`]: `memlog`,
  })

const paths = (xs: { doc: { path: string } }[]) => xs.map((x) => x.doc.path)

describe('decisioni AD', () => {
  it('legge titolo e stato, ignora tabelle e blocchi di codice', () => {
    expect(parseDecisions(spine)).toEqual([
      { id: 'AD-1', title: 'Core esagonale', status: undefined },
      { id: 'AD-2', title: 'Topologia monolite', status: 'ADOPTED' },
      { id: 'AD-3', title: 'Contratti unici', status: 'rivisto 2026-09-12' },
    ])
    expect(parseDecisions('# Nessuna decisione\n')).toEqual([])
  })
})

describe('sintesi', () => {
  it('preferisce il frontmatter, poi il primo paragrafo di prosa', () => {
    expect(docSummary(makeDoc('a/DESIGN.md', '---\ndescription: "Design system generato da Penpot."\n---\n# D\n\nAltro.\n'))).toBe('Design system generato da Penpot.')
    expect(docSummary(makeDoc('a/x.md', '# T\n\n> citazione\n\n- lista\n\nPrimo paragrafo\nsu due righe.\n\nSecondo.\n'))).toBe('Primo paragrafo su due righe.')
    expect(docSummary(makeDoc('a/y.md', '# Solo titolo\n'))).toBeUndefined()
  })
})

describe('specifiche di un\'initiative', () => {
  const view = () => {
    const p = fixture()
    return buildSpecs(p.initiatives.find((i) => i.slug === 'initiative-x')!, p)
  }

  it('contratto: SPEC dalle sources e companion deduplicati, senza architettura né UX', () => {
    const v = view()
    expect(paths(v.core)).toEqual([SPEC])
    expect(v.core[0].summary).toBe('Il contratto completo.')
    expect(paths(v.companions).sort()).toEqual([`${O}/spec-x/glossary.md`, `${O}/spec-x/rbac.md`])
    expect(v.missing).toEqual([])
  })

  it('architettura con decisioni e superamento, UX, review, archivio', () => {
    const v = view()
    expect(paths(v.architecture)).toEqual([ARCH, ARCH_OLD])
    expect(v.architecture[0].decisions).toHaveLength(3)
    expect(v.architecture[0].summary).toBe('Monolite esagonale con core estraibile e adapter.')
    expect(v.architecture[0].superseded).toBeUndefined()
    expect(v.architecture[1].superseded).toMatch(/^Superato/)
    expect(paths(v.ux).sort()).toEqual([`${O}/ux-x/DESIGN.md`, `${O}/ux-x/EXPERIENCE.md`])
    expect(paths(v.reviews).sort()).toEqual([`${O}/architecture-x-2026-07-25/reviews/review-rubric.md`, `${O}/ux-x/validation-report.md`])
    expect(paths(v.archive)).toEqual([`${O}/archive-v6/epics.md`, `${O}/archive-v6/implementation-readiness-report.md`, `${O}/archive-v6/spec-old/SPEC.md`])
  })

  it('nessun documento di altre initiative né memlog; nessun duplicato tra sezioni', () => {
    const v = view()
    const all = [...v.core, ...v.companions, ...v.architecture, ...v.ux, ...v.reviews, ...v.archive].map((x) => x.doc.path)
    expect(new Set(all).size).toBe(all.length)
    expect(all.some((p) => p.includes('initiative-y') || p.endsWith('.memlog.md'))).toBe(false)
  })

  it('fonte relativa all\'initiative e fonte mancante', () => {
    const p = fixture('["spec-x/SPEC.md", "spec-x/MANCANTE.md"]')
    const v = buildSpecs(p.initiatives.find((i) => i.slug === 'initiative-x')!, p)
    expect(paths(v.core)).toEqual([SPEC])
    expect(v.missing).toEqual(['spec-x/MANCANTE.md'])
  })
})

describe('artefatti', () => {
  it('raggruppa forge, spike e brainstorming per cartella con il documento principale', () => {
    const g = artifactGroups(fixture())
    expect(g.map((x) => [x.kind, x.title, x.count])).toEqual([
      ['brainstorming', 'Brainstorm C', 1],
      ['forge', 'Idea A', 2],
      ['spikes', 'Spike B', 2],
    ])
  })
})
