import { parse as parseToml } from 'smol-toml'

export function readToml(text: string | undefined, warn: (s: string) => void, path: string): Record<string, unknown> {
  if (!text) return {}
  try {
    return parseToml(text) as Record<string, unknown>
  } catch (e) {
    warn(`TOML non valido: ${path} (${e instanceof Error ? e.message : e})`)
    return {}
  }
}

export function asTables(v: unknown): Record<string, unknown>[] {
  return Array.isArray(v) ? (v.filter((x) => x && typeof x === 'object') as Record<string, unknown>[]) : []
}
