// Smoke test opzionale su un checkout locale di un progetto BMAD:
//   BMAD_REPO=/percorso/al/repo npm test
import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { buildProject, isTextForIndex, type FileEntry } from '../model'

const root = process.env.BMAD_REPO

function walk(dir: string, acc: string[] = []) {
  for (const n of readdirSync(dir)) {
    if (n === '.git' || n === 'node_modules') continue
    const p = join(dir, n)
    if (statSync(p).isDirectory()) walk(p, acc)
    else acc.push(p)
  }
  return acc
}

describe.skipIf(!root)('repo reale', () => {
  it('costruisce il progetto senza avvisi bloccanti', () => {
    const files: FileEntry[] = walk(root!).map((p) => ({ path: relative(root!, p), sha: p, size: statSync(p).size }))
    const texts = new Map<string, string>()
    for (const f of files) if (isTextForIndex(f.path, '_bmad-output', f.size)) texts.set(f.path, readFileSync(join(root!, f.path), 'utf8'))
    const p = buildProject({ files, texts })
    for (const i of p.initiatives) {
      console.log(`${i.slug} [${i.status}] R=${i.requirements.length}`)
      for (const e of i.epics) {
        const done = e.tickets.filter((t) => t.status === 'done').length
        console.log(`  ${e.slug} [${e.status}] R=${e.requirements.length} ticket=${done}/${e.tickets.length}`)
      }
    }
    console.log('warnings:', p.warnings)
    expect(p.initiatives.length).toBeGreaterThan(0)
    expect(p.initiatives.every((i) => i.epics.length > 0)).toBe(true)
  })
})
