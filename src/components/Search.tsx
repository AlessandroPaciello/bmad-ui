import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useReady } from '../state'
import { fileHref, ticketHref } from './ui'

interface Hit {
  label: string
  sub: string
  href: string
  score: number
}

/** Ricerca globale su ticket, epic e documenti (titolo, percorso, poi corpo). Scorciatoia: "/" o Ctrl+K. */
export function Search({ base }: { base: string }) {
  const { project } = useReady()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [sel, setSel] = useState(0)
  const nav = useNavigate()
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      const typing = t.tagName === 'INPUT' || t.tagName === 'TEXTAREA'
      if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) {
        e.preventDefault()
        input.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const hits = useMemo<Hit[]>(() => {
    const s = q.trim().toLowerCase()
    if (s.length < 2) return []
    const out: Hit[] = []
    for (const i of project.initiatives) {
      for (const e of i.epics) {
        if (e.title.toLowerCase().includes(s)) out.push({ label: e.title, sub: 'Epic', href: e.doc ? fileHref(base, e.doc.path) : `${base}/tree`, score: 3 })
        for (const t of e.tickets) {
          if (t.title.toLowerCase().includes(s) || `#${t.id}` === s || t.trackerId === s.replace('#', ''))
            out.push({ label: t.title, sub: `Ticket #${t.id} · ${e.title}`, href: ticketHref(base, t), score: 4 })
        }
      }
    }
    for (const d of project.docs.values()) {
      if (d.kind === 'ticket' || d.kind === 'plan') continue
      if (d.title.toLowerCase().includes(s) || d.path.toLowerCase().includes(s)) out.push({ label: d.title, sub: d.path, href: fileHref(base, d.path), score: 2 })
      else if (d.body.toLowerCase().includes(s)) out.push({ label: d.title, sub: `nel testo · ${d.path}`, href: fileHref(base, d.path), score: 1 })
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 30)
  }, [q, project, base])

  const go = (h: Hit) => {
    nav(h.href)
    setOpen(false)
    setQ('')
    input.current?.blur()
  }

  return (
    <div className="search">
      <input
        ref={input}
        value={q}
        placeholder="Cerca…  ( / )"
        aria-label="Cerca nel progetto"
        onChange={(e) => {
          setQ(e.target.value)
          setOpen(true)
          setSel(0)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setSel((x) => Math.min(x + 1, hits.length - 1)) }
          if (e.key === 'ArrowUp') { e.preventDefault(); setSel((x) => Math.max(x - 1, 0)) }
          if (e.key === 'Enter' && hits[sel]) go(hits[sel])
          if (e.key === 'Escape') { setOpen(false); input.current?.blur() }
        }}
      />
      {open && hits.length > 0 && (
        <ul className="search-results" role="listbox">
          {hits.map((h, i) => (
            <li key={h.href + i} role="option" aria-selected={i === sel} className={i === sel ? 'sel' : ''} onMouseDown={() => go(h)}>
              <div className="ellipsis">{h.label}</div>
              <div className="muted small ellipsis">{h.sub}</div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
