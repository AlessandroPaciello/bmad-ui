import { str, strList } from '@/shared/lib/frontmatter'
import { basename, dirname } from '@/shared/lib/paths'
import { resolveDocRef } from '@/shared/lib/refs'
import type { Doc, Initiative, Project } from './project'

/** Decisione `AD-n` di una spine di architettura. */
export interface Decision {
  id: string
  title: string
  /** Stato tra parentesi quadre in fondo al titolo: `ADOPTED`, `rivisto 2026-09-12`, … */
  status?: string
}

export interface SpecEntry {
  doc: Doc
  summary?: string
}

export interface ArchitectureEntry extends SpecEntry {
  decisions: Decision[]
  /** Testo della nota "Superato…" / "Superseded…", se il documento si dichiara superato */
  superseded?: string
}

export interface SpecsView {
  core: SpecEntry[]
  companions: SpecEntry[]
  architecture: ArchitectureEntry[]
  ux: SpecEntry[]
  reviews: SpecEntry[]
  archive: SpecEntry[]
  /** Fonti dichiarate in `sources` ma non presenti tra i documenti */
  missing: string[]
}

export type ArtifactKind = 'forge' | 'spikes' | 'brainstorming'

export interface ArtifactGroup {
  kind: ArtifactKind
  folder: string
  title: string
  main: Doc
  count: number
  date?: string
}

const AD_RE = /^#{2,4}\s+(AD-\d+)\s*(?:—|–|-|:)\s*(.+?)\s*$/
const STATUS_RE = /\s*\[([^\]]+)\]\s*$/

/** Titoli `### AD-n — Titolo [STATO]`, nell'ordine del file. Le tabelle che citano AD-n non contano. */
export function parseDecisions(md: string): Decision[] {
  const out: Decision[] = []
  let fence = false
  for (const line of md.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence
    if (fence) continue
    const m = AD_RE.exec(line)
    if (!m) continue
    const st = STATUS_RE.exec(m[2])
    out.push({ id: m[1], title: (st ? m[2].slice(0, st.index) : m[2]).trim(), status: st?.[1].trim() })
  }
  return out
}

/** Sintesi breve: description, scope o purpose del frontmatter (se sono prosa); altrimenti il primo paragrafo di prosa. */
export function docSummary(doc: Doc): string | undefined {
  // Solo prosa: `purpose: build-substrate` è un'etichetta, non una sintesi.
  for (const k of ['description', 'scope', 'purpose']) {
    const v = str(doc.frontmatter[k])?.trim()
    if (v && /\s/.test(v) && v.length > 12) return v
  }
  const lines: string[] = []
  let fence = false
  for (const line of doc.body.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) {
      fence = !fence
      if (lines.length) break
      continue
    }
    if (fence) continue
    const t = line.trim()
    if (!t) {
      if (lines.length) break
      continue
    }
    if (/^(#|>|[-*+]\s|\d+[.)]\s|\||<|---|===)/.test(t)) {
      if (lines.length) break
      continue
    }
    lines.push(t)
  }
  return lines.length ? lines.join(' ') : undefined
}

/** Nota di superamento: blockquote o riga che inizia con "Superato"/"Superseded". */
export function supersededNote(doc: Doc): string | undefined {
  if (str(doc.frontmatter.superseded_by)) return `Superato da ${str(doc.frontmatter.superseded_by)}`
  for (const line of doc.body.split(/\r?\n/)) {
    const t = line.replace(/^\s*>\s*/, '').replace(/\*\*/g, '').trim()
    if (/^(superato|superseded)\b/i.test(t)) return t
  }
  return undefined
}

const isArchived = (path: string, folder: string) =>
  path.startsWith(folder + '/') && path.slice(folder.length + 1).split('/').slice(0, -1).some((p) => /^archive/i.test(p))

const isReview = (d: Doc) => d.kind === 'review' || /review|validation|readiness/i.test(d.name)

const ignored = (d: Doc) => d.kind === 'memlog' || d.kind === 'ticket' || d.kind === 'plan' || !/\.(md|markdown)$/i.test(d.path)

const byDateDesc = (a: SpecEntry, b: SpecEntry) => (b.doc.date ?? '').localeCompare(a.doc.date ?? '') || a.doc.path.localeCompare(b.doc.path)

/** Documenti di specifica di un'initiative, divisi per sezione e senza duplicati. */
export function buildSpecs(init: Initiative, project: Project): SpecsView {
  const docs = project.docs
  const entry = (doc: Doc): SpecEntry => ({ doc, summary: docSummary(doc) })
  const used = new Set<string>()
  const missing: string[] = []

  const core: SpecEntry[] = []
  for (const s of strList(init.doc.frontmatter.sources)) {
    const p = resolveDocRef(init.doc.path, s, docs)
    if (!p) missing.push(s)
    else if (!used.has(p)) {
      used.add(p)
      core.push(entry(docs.get(p)!))
    }
  }

  // Riferimenti dichiarati: companion delle SPEC core e dell'initiative.
  const declared: Doc[] = []
  const refsOf = (d: Doc) => strList(d.frontmatter.companions).map((r) => resolveDocRef(d.path, r, docs))
  for (const p of [...core.flatMap((c) => refsOf(c.doc)), ...refsOf(init.doc)]) {
    if (p && !used.has(p) && !declared.some((d) => d.path === p)) declared.push(docs.get(p)!)
  }

  const inFolder = [...docs.values()].filter(
    (d) => d.path.startsWith(init.folder + '/') && !ignored(d) && !used.has(d.path) && !declared.includes(d),
  )
  const current = [...declared, ...inFolder].filter((d) => !isArchived(d.path, init.folder))

  const architecture: ArchitectureEntry[] = []
  const ux: SpecEntry[] = []
  const reviews: SpecEntry[] = []
  const companions: SpecEntry[] = []
  for (const d of current) {
    if (isReview(d)) reviews.push(entry(d))
    else if (d.kind === 'architecture') architecture.push({ ...entry(d), decisions: parseDecisions(d.body), superseded: supersededNote(d) })
    else if (d.kind === 'ux') ux.push(entry(d))
    else if (declared.includes(d)) companions.push(entry(d))
  }

  const archive = inFolder.filter((d) => isArchived(d.path, init.folder)).map(entry)

  return {
    core,
    companions,
    architecture: architecture.sort(byDateDesc),
    ux: ux.sort(byDateDesc),
    reviews: reviews.sort(byDateDesc),
    archive: archive.sort((a, b) => a.doc.path.localeCompare(b.doc.path)),
    missing,
  }
}

/**
 * La SPEC dell'initiative: le fonti dichiarate (`sources`) che sono davvero una SPEC, perché lì possono esserci anche
 * report o review. Se nessuna lo è, le SPEC nella cartella dell'initiative (esclusi gli archivi).
 */
export function specDocuments(init: Initiative, project: Project, view: SpecsView = buildSpecs(init, project)): Doc[] {
  const declared = view.core.map((e) => e.doc).filter((d) => d.kind === 'spec')
  if (declared.length) return declared
  return [...project.docs.values()]
    .filter((d) => d.kind === 'spec' && d.path.startsWith(init.folder + '/') && !isArchived(d.path, init.folder))
    .sort((a, b) => a.path.localeCompare(b.path))
}

const MAIN = ['forged-idea.md', 'readme.md', 'brainstorm-intent.md']

/** Cartelle di forge, spike e brainstorming dell'output folder, con il documento principale. */
export function artifactGroups(project: Project): ArtifactGroup[] {
  const groups = new Map<string, { kind: ArtifactKind; docs: Doc[] }>()
  for (const d of project.docs.values()) {
    if (d.kind === 'memlog' || !/\.(md|markdown)$/i.test(d.path)) continue
    const rest = d.path.startsWith(project.outputFolder + '/') ? d.path.slice(project.outputFolder.length + 1).split('/') : []
    const kind = rest[0] as ArtifactKind
    if (!['forge', 'spikes', 'brainstorming'].includes(kind) || rest.length < 3) continue
    const folder = `${project.outputFolder}/${rest[0]}/${rest[1]}`
    const g = groups.get(folder) ?? { kind, docs: [] }
    g.docs.push(d)
    groups.set(folder, g)
  }
  const out: ArtifactGroup[] = []
  for (const [folder, g] of groups) {
    const top = g.docs.filter((d) => dirname(d.path) === folder)
    const main =
      MAIN.map((n) => top.find((d) => d.name.toLowerCase() === n)).find(Boolean) ??
      top.sort((a, b) => a.path.localeCompare(b.path))[0] ??
      g.docs.sort((a, b) => a.path.localeCompare(b.path))[0]
    const date = g.docs.map((d) => d.date).filter(Boolean).sort().pop()
    out.push({ kind: g.kind, folder, title: main.title || basename(folder), main, count: g.docs.length, date })
  }
  return out.sort((a, b) => a.kind.localeCompare(b.kind) || (b.date ?? '').localeCompare(a.date ?? '') || a.folder.localeCompare(b.folder))
}
