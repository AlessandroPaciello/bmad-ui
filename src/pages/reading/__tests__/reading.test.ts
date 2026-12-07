import { describe, expect, it } from 'vitest'
import { GLOSSARY, splitTerms } from '@/entities/project'
import { firstToRead, readingMinutes, readingPath } from '../model/reading'
import { specDocuments } from '@/entities/project'
import { build } from '@/entities/project/__tests__/helpers'

const O = '_bmad-output/initiative-x'
const T = `${O}/tickets`
const SPEC = `${O}/spec-x/SPEC.md`

const words = (n: number) => Array.from({ length: n }, (_, i) => `parola${i}`).join(' ')

const files = (over: Record<string, string> = {}) => ({
  [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\nsources: [${SPEC}]\n---\n`,
  [SPEC]: `---\nid: SPEC-x\n---\n\n# SPEC X\n\n${words(450)}\n`,
  [`${O}/arch/ARCHITECTURE-SPINE.md`]: `---\ntype: architecture-spine\n---\n# Spine\n\n${words(100)}\n`,
  [`${O}/arch/arch-epic-1.md`]: `---\ntype: architecture-epic\n---\n# Arch epic 1\n\nTesto.\n`,
  [`${O}/ux-x/DESIGN.md`]: `---\ntitle: Design\n---\n# Design\n\n${words(50)}\n`,
  [`${O}/ux-x/EXPERIENCE.md`]: `---\ntitle: Experience\n---\n# Experience\n\n${words(50)}\n`,
  [`${T}/tickets.toml`]: `[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "A"\n\n[[epic]]\nid = 2\nslug = "epic-b"\ntitle = "B"\n`,
  [`${T}/epic-a/epic-a.md`]: `---\ntype: epic\ntitle: A\nparent: initiative-x\nstatus: in-progress\n---\n`,
  [`${T}/epic-b/epic-b.md`]: `---\ntype: epic\ntitle: B\nparent: initiative-x\n---\n`,
  ...over,
})

describe('readingMinutes', () => {
  it('stima i minuti dalle parole, almeno uno', () => {
    expect(readingMinutes('')).toBe(1)
    expect(readingMinutes(words(10))).toBe(1)
    expect(readingMinutes(words(450))).toBe(3)
  })
})

describe('readingPath', () => {
  const p = build(files())
  const steps = readingPath(p, p.initiatives[0])

  it('quattro passi nell\'ordine: spec → architettura → UX → ora', () => {
    expect(steps.map((s) => [s.n, s.id])).toEqual([[1, 'spec'], [2, 'architecture'], [3, 'ux'], [4, 'now']])
    expect(steps.map((s) => s.title)).toEqual(["Cos'è il prodotto", 'Come è fatto', 'Come appare e si usa', 'Cosa si sta facendo ora'])
  })

  it('ogni passo prende i documenti giusti', () => {
    expect(steps[0].docs.map((d) => d.name)).toEqual(['SPEC.md'])
    expect(steps[1].docs.map((d) => d.name)).toEqual(['ARCHITECTURE-SPINE.md'])
    expect(steps[2].docs.map((d) => d.name)).toEqual(['EXPERIENCE.md', 'DESIGN.md'])
  })

  it("l'ultimo passo mostra gli epic in corso, non documenti", () => {
    expect(steps[3].docs).toEqual([])
    expect(steps[3].epics.map((e) => e.slug)).toEqual(['epic-a'])
    expect(steps[3].what).toBe('Epic in corso')
    expect(steps[3].minutes).toBeUndefined()
  })

  it('i minuti vengono dai documenti', () => {
    expect(steps[0].minutes).toBe(3)
    expect(steps[2].minutes).toBe(2)
  })

  it('senza epic in corso propone il prossimo da fare', () => {
    const q = build(files({ [`${T}/epic-a/epic-a.md`]: `---\ntype: epic\ntitle: A\nparent: initiative-x\nstatus: done\n---\n` }))
    const s = readingPath(q, q.initiatives[0])[3]
    expect(s.epics.map((e) => e.slug)).toEqual(['epic-b'])
    expect(s.what).toBe('Prossimo epic')
  })

  it('un\'architettura superata non entra nel percorso: ripiega su quella di un epic', () => {
    const q = build(files({ [`${O}/arch/ARCHITECTURE-SPINE.md`]: `---\ntype: architecture-spine\nsuperseded_by: nuova\n---\n# Vecchia\n` }))
    expect(readingPath(q, q.initiatives[0])[1].docs.map((d) => d.name)).toEqual(['arch-epic-1.md'])
  })

  it('senza nessuna architettura valida il passo non è disponibile', () => {
    const f = files({ [`${O}/arch/ARCHITECTURE-SPINE.md`]: `---\ntype: architecture-spine\nsuperseded_by: nuova\n---\n# Vecchia\n` }) as Record<string, string>
    delete f[`${O}/arch/arch-epic-1.md`]
    const q = build(f)
    expect(readingPath(q, q.initiatives[0])[1].available).toBe(false)
  })

  it('un passo senza documento è non disponibile, gli altri restano', () => {
    const f = files()
    delete (f as Record<string, string>)[`${O}/ux-x/DESIGN.md`]
    delete (f as Record<string, string>)[`${O}/ux-x/EXPERIENCE.md`]
    const q = build(f)
    expect(readingPath(q, q.initiatives[0]).map((s) => s.available)).toEqual([true, true, false, true])
  })

  it('senza initiative i passi esistono ma sono tutti non disponibili', () => {
    const q = build({ '_bmad-output/note.md': '# Nota\n' })
    const s = readingPath(q, undefined)
    expect(s).toHaveLength(4)
    expect(s.every((x) => !x.available)).toBe(true)
  })
})

describe('firstToRead', () => {
  const p = build(files())
  const steps = readingPath(p, p.initiatives[0])

  it('il primo passo disponibile non letto, altrimenti il primo', () => {
    expect(firstToRead(steps, new Set()).id).toBe('spec')
    expect(firstToRead(steps, new Set(['spec', 'architecture'])).id).toBe('ux')
    expect(firstToRead(steps, new Set(['spec', 'architecture', 'ux', 'now'])).id).toBe('spec')
  })

  it('salta i passi non disponibili', () => {
    const gone = steps.map((s) => (s.id === 'spec' ? { ...s, available: false } : s))
    expect(firstToRead(gone, new Set()).id).toBe('architecture')
  })
})

describe('glossario', () => {
  it('evidenzia i termini BMAD e conserva il resto del testo', () => {
    const parts = splitTerms('Ogni epic raggruppa più story.')
    expect(parts.map((p) => (typeof p === 'string' ? p : `[${p.text}]`)).join('')).toBe('Ogni [epic] raggruppa più [story].')
    expect(parts.filter((p) => typeof p !== 'string')).toHaveLength(2)
  })

  it('ogni termine solo la prima volta in un blocco', () => {
    const seen = new Set<string>()
    const a = splitTerms('epic e epic', seen)
    expect(a.filter((p) => typeof p !== 'string')).toHaveLength(1)
    expect(splitTerms('ancora un epic', seen).every((p) => typeof p === 'string')).toBe(true)
  })

  it('non spezza le parole che contengono un termine né i nomi composti', () => {
    expect(splitTerms('replanning, epicentro, story-board').every((p) => typeof p === 'string')).toBe(true)
  })

  it('le forme lunghe vincono: Architecture Spine non diventa Spine', () => {
    const parts = splitTerms('la Architecture Spine del progetto')
    const t = parts.find((p) => typeof p !== 'string')
    expect(t && typeof t !== 'string' && t.text).toBe('Architecture Spine')
  })

  it('maiuscole e plurali: Storie e HITL', () => {
    const parts = splitTerms('Le storie con HITL')
    expect(parts.filter((p) => typeof p !== 'string').map((p) => typeof p !== 'string' && p.entry.term)).toEqual(['Story', 'HITL'])
  })

  it('ogni termine ha una spiegazione non vuota e nessuno è duplicato', () => {
    expect(GLOSSARY.every((g) => g.definition.length > 10)).toBe(true)
    expect(new Set(GLOSSARY.map((g) => g.term)).size).toBe(GLOSSARY.length)
  })

  it('un testo senza termini resta com\'è', () => {
    expect(splitTerms('niente da spiegare qui')).toEqual(['niente da spiegare qui'])
  })
})

describe('specDocuments', () => {
  const names = (f: Record<string, string>) => {
    const p = build(f)
    return specDocuments(p.initiatives[0], p).map((d) => d.name)
  }

  it('le fonti dichiarate che sono una SPEC', () => {
    expect(names(files())).toEqual(['SPEC.md'])
  })

  it('un report dichiarato tra le fonti non è la SPEC: si cerca nella cartella dell\'initiative', () => {
    const f = files({
      [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\nsources: [${O}/reports/report-spike.md]\n---\n`,
      [`${O}/reports/report-spike.md`]: `---\ntitle: Report spike\n---\n# Report\n\nTesto.\n`,
    })
    expect(names(f)).toEqual(['SPEC.md'])
  })

  it('senza nessuna SPEC non propone documenti sbagliati al suo posto', () => {
    const f = files({
      [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\nsources: [${O}/reports/report-spike.md]\n---\n`,
      [`${O}/reports/report-spike.md`]: `---\ntitle: Report spike\n---\n# Report\n\nTesto.\n`,
    }) as Record<string, string>
    delete f[SPEC]
    expect(names(f)).toEqual([])
  })

  it('una SPEC archiviata non conta', () => {
    const f = files({ [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\n---\n` }) as Record<string, string>
    delete f[SPEC]
    f[`${O}/archive-v6/spec-vecchia/SPEC.md`] = `---\nid: old\n---\n# Vecchia\n`
    expect(names(f)).toEqual([])
  })
})
