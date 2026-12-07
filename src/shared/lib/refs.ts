import { dirname } from './paths'

/** Qualcosa che sa dire se un percorso esiste: `Map<string, …>` o `Set<string>`. */
export interface DocLookup {
  has(path: string): boolean
}

function normalize(path: string): string {
  const out: string[] = []
  for (const part of path.split('/')) {
    if (!part || part === '.') continue
    if (part === '..') out.pop()
    else out.push(part)
  }
  return out.join('/')
}

/**
 * Risolve un riferimento a un documento: com'è scritto, senza `./`, dalla radice
 * (togliendo i `../` iniziali) o relativo al documento che lo cita. Restituisce
 * il primo percorso esistente. Non lancia mai.
 */
export function resolveDocRef(fromPath: string, ref: string, docs: DocLookup): string | undefined {
  const s = ref.trim()
  if (!s) return undefined
  const candidates = [
    s,
    normalize(s),
    s.replace(/^\.\//, ''),
    s.replace(/^(\.\.\/)+/, ''),
    normalize(`${dirname(fromPath)}/${s}`),
  ]
  return candidates.find((p) => p && docs.has(p))
}
