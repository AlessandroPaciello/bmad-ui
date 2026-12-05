import { parse as parseYaml } from 'yaml'

export type Frontmatter = Record<string, unknown>

export interface ParsedDoc {
  data: Frontmatter
  body: string
  error?: string
}

const FM_RE = /^﻿?---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/

/** Separa il frontmatter YAML dal corpo markdown. Non lancia mai: un YAML rotto finisce in `error`. */
export function parseFrontmatter(text: string): ParsedDoc {
  const m = FM_RE.exec(text)
  if (!m) return { data: {}, body: text }
  const body = text.slice(m[0].length)
  try {
    const data = parseYaml(m[1])
    if (data && typeof data === 'object' && !Array.isArray(data)) return { data: data as Frontmatter, body }
    return { data: {}, body }
  } catch (e) {
    // BMAD scrive a volte valori non quotati con ": " dentro (es. `title: A: B`).
    // Fallback riga per riga: chiave = prima di ": ", valore = tutto il resto.
    const lenient = parseLenient(m[1])
    if (Object.keys(lenient).length) return { data: lenient, body }
    return { data: {}, body, error: e instanceof Error ? e.message : String(e) }
  }
}

function parseLenient(src: string): Frontmatter {
  const out: Frontmatter = {}
  let lastKey: string | undefined
  for (const line of src.split(/\r?\n/)) {
    const m = /^([A-Za-z_][\w-]*):(?:\s+(.*))?$/.exec(line)
    if (m) {
      lastKey = m[1]
      const raw = (m[2] ?? '').trim()
      out[lastKey] = raw === '' ? '' : scalar(raw)
    } else if (lastKey && /^\s+-\s+/.test(line)) {
      const prev = out[lastKey]
      const item = scalar(line.replace(/^\s+-\s+/, '').trim())
      out[lastKey] = Array.isArray(prev) ? [...prev, item] : [item]
    }
  }
  return out
}

function scalar(raw: string): unknown {
  if (/^[[{"']/.test(raw) || /^(true|false|null|-?\d+(\.\d+)?)$/.test(raw)) {
    try {
      return parseYaml(raw)
    } catch {
      /* resta stringa */
    }
  }
  return raw
}

export function str(v: unknown): string | undefined {
  if (v === null || v === undefined) return undefined
  if (typeof v === 'string') return v
  if (typeof v === 'number' || typeof v === 'boolean') return String(v)
  if (v instanceof Date) return v.toISOString().slice(0, 10)
  return undefined
}

export function strList(v: unknown): string[] {
  if (Array.isArray(v)) return v.map(str).filter((x): x is string => !!x)
  const s = str(v)
  return s ? [s] : []
}

export function num(v: unknown): number | undefined {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string' && /^\d+$/.test(v.trim())) return Number(v.trim())
  return undefined
}

/** Primo titolo `# ...` del corpo, se presente. */
export function firstHeading(body: string): string | undefined {
  const m = /^#\s+(.+)$/m.exec(body)
  return m?.[1].trim()
}

/** Estrae il contenuto di una sezione `## Nome` (fino al prossimo `## `). */
export function section(body: string, name: string): string | undefined {
  const lines = body.split(/\r?\n/)
  const start = lines.findIndex((l) => new RegExp(`^##\\s+${escapeRe(name)}\\s*$`, 'i').test(l))
  if (start < 0) return undefined
  const out: string[] = []
  for (let i = start + 1; i < lines.length; i++) {
    if (/^##\s/.test(lines[i])) break
    out.push(lines[i])
  }
  return out.join('\n').trim()
}

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
