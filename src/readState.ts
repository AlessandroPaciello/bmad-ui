import { useCallback, useState } from 'react'

const key = (owner: string, repo: string) => `bmad-ui.read.${owner}/${repo}`.toLowerCase()

function load(k: string): Set<string> {
  try {
    const v = JSON.parse(localStorage.getItem(k) ?? '[]')
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
  } catch {
    return new Set()
  }
}

/** Passi del percorso di lettura già letti, per repository, solo in questo browser. */
export function useRead(owner: string, repo: string): { read: ReadonlySet<string>; setRead: (id: string, value: boolean) => void } {
  const k = key(owner, repo)
  const [read, setReadState] = useState(() => load(k))
  const setRead = useCallback(
    (id: string, value: boolean) =>
      setReadState((prev) => {
        if (prev.has(id) === value) return prev
        const next = new Set(prev)
        if (value) next.add(id)
        else next.delete(id)
        try {
          localStorage.setItem(k, JSON.stringify([...next]))
        } catch {
          /* storage non disponibile: vale per questa sessione */
        }
        return next
      }),
    [k],
  )
  return { read, setRead }
}
