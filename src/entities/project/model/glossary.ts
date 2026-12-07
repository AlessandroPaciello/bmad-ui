// Glossario BMAD a richiesta: i termini restano quelli di BMAD, la spiegazione si apre sul posto. Senza React.

export interface GlossaryEntry {
  term: string
  /** Altre forme con cui compare nel testo (plurali, varianti) */
  aliases?: string[]
  definition: string
}

export const GLOSSARY: GlossaryEntry[] = [
  { term: 'Initiative', definition: "L'obiettivo di alto livello del progetto: contiene i requisiti e gli epic che lo realizzano." },
  { term: 'Epic', definition: 'Un blocco di lavoro che raggruppa più story verso un obiettivo.' },
  { term: 'Story', aliases: ['storie', 'stories'], definition: "Un'unità di lavoro che si può completare e verificare da sola. Ha un plan con i passi da svolgere." },
  { term: 'Plan', definition: 'Il piano di sviluppo di una story: i passi da svolgere e come verificare che sia fatta.' },
  { term: 'HITL', definition: 'Human in the loop: serve una persona che approvi o decida prima di andare avanti.' },
  { term: 'SPEC', definition: 'Il contratto del prodotto: cosa deve fare, scritto in capability e requisiti.' },
  { term: 'Capability', aliases: ['capabilities'], definition: 'Una cosa che il prodotto deve saper fare, descritta nella SPEC (CAP-1, CAP-2…).' },
  { term: 'Spine', aliases: ['Architecture Spine'], definition: "Il documento di architettura di riferimento: la struttura e le decisioni principali (AD-1, AD-2…) su cui poggia il resto." },
  { term: 'Memlog', definition: 'Il diario di un lavoro: decisioni, vincoli ed eventi, uno per attività.' },
  { term: 'Gate', definition: 'Una condizione da soddisfare prima di far partire un epic.' },
]

export type TermPart = string | { text: string; entry: GlossaryEntry }

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// Le forme più lunghe prima, così "Architecture Spine" vince su "Spine".
const FORMS = GLOSSARY.flatMap((e) => [e.term, ...(e.aliases ?? [])].map((form) => ({ form, entry: e }))).sort((a, b) => b.form.length - a.form.length)
const PATTERN = new RegExp(`(?<![\\p{L}\\p{N}_-])(${FORMS.map((f) => escape(f.form)).join('|')})(?![\\p{L}\\p{N}_-])`, 'giu')
const byForm = new Map(FORMS.map((f) => [f.form.toLowerCase(), f.entry]))

/**
 * Spezza un testo in pezzi semplici e termini del glossario. Per non riempire il testo di evidenziazioni, ogni
 * termine si evidenzia solo la prima volta (`seen` è condiviso tra i pezzi di uno stesso blocco).
 */
export function splitTerms(text: string, seen: Set<string> = new Set()): TermPart[] {
  const out: TermPart[] = []
  let last = 0
  for (const m of text.matchAll(PATTERN)) {
    const entry = byForm.get(m[1].toLowerCase())
    if (!entry || seen.has(entry.term)) continue
    seen.add(entry.term)
    if (m.index! > last) out.push(text.slice(last, m.index))
    out.push({ text: m[1], entry })
    last = m.index! + m[1].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}
