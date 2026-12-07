import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useReady } from '@/entities/project'
import { dirname, type MemlogEntry } from '@/entities/project'
import { DocLink } from '@/entities/project'
import { EmptyState, PageHeader } from '@/shared/ui'
import { fileHref, useBase } from '@/shared/lib/router'

const TAG_TONE: Record<string, string> = {
  decision: 'info', constraint: 'warning', direction: 'info', event: 'neutral', assumption: 'warning', capability: 'success',
  kill: 'error', crack: 'error', note: 'neutral', risk: 'error',
}

export function Timeline() {
  const { project } = useReady()
  const base = useBase()
  const [tab, setTab] = useState<'memlog' | 'docs'>('memlog')
  const [tags, setTags] = useState<string[]>([])
  const [q, setQ] = useState('')

  const tagCounts = useMemo(() => {
    const c: Record<string, number> = {}
    for (const m of project.memlog) c[m.tag] = (c[m.tag] ?? 0) + 1
    return Object.entries(c).sort((a, b) => b[1] - a[1])
  }, [project.memlog])

  const groups = useMemo(() => {
    const s = q.toLowerCase()
    const filtered = project.memlog.filter((m) => (!tags.length || tags.includes(m.tag)) && (!s || m.text.toLowerCase().includes(s)))
    const by = new Map<string, MemlogEntry[]>()
    for (const m of filtered) by.set(m.file, [...(by.get(m.file) ?? []), m])
    return [...by.entries()].sort((a, b) => (b[1][0].updated ?? '').localeCompare(a[1][0].updated ?? ''))
  }, [project.memlog, tags, q])

  const datedDocs = useMemo(
    () =>
      [...project.docs.values()]
        .filter((d) => d.date && d.kind !== 'memlog')
        .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')),
    [project.docs],
  )

  return (
    <>
      <PageHeader title="Decisioni e attività" subtitle="Voci dei .memlog.md e documenti datati">
        <div className="segmented">
          <button aria-pressed={tab === 'memlog'} onClick={() => setTab('memlog')}>Memlog</button>
          <button aria-pressed={tab === 'docs'} onClick={() => setTab('docs')}>Documenti per data</button>
        </div>
      </PageHeader>

      {tab === 'memlog' ? (
        <>
          <div className="row wrap filters">
            <input className="small-input" placeholder="Cerca nelle voci…" value={q} onChange={(e) => setQ(e.target.value)} />
            {tagCounts.map(([t, n]) => (
              <button
                key={t}
                className={`tag-filter tone-${TAG_TONE[t] ?? 'neutral'}`}
                aria-pressed={tags.includes(t)}
                onClick={() => setTags((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]))}
              >
                {t} <span className="muted">{n}</span>
              </button>
            ))}
            {tags.length > 0 && <button className="ghost small" onClick={() => setTags([])}>Azzera</button>}
          </div>
          {groups.map(([file, entries]) => (
            <section key={file} className="card memlog">
              <div className="card-head">
                <h3><Link to={fileHref(base, file)}>{entries[0].topic ?? dirname(file).split('/').pop()}</Link></h3>
                <span className="muted small num">{entries[0].updated?.replace('T', ' ')}</span>
              </div>
              <div className="muted small">{dirname(file)}</div>
              <ul className="memlog-list">
                {entries.map((m) => (
                  <li key={m.index}>
                    <span className={`badge tone-${TAG_TONE[m.tag] ?? 'neutral'}`}>{m.tag}</span>
                    <span>{m.text}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {!groups.length && (
            tags.length || q ? (
              <EmptyState title="Nessuna voce con questi filtri" exits={[{ label: 'Azzera i filtri', primary: true, onClick: () => { setTags([]); setQ('') } }, { label: 'Documenti per data', onClick: () => setTab('docs') }]} />
            ) : (
              <EmptyState title="Nessuna voce nei memlog" exits={[{ label: 'Documenti per data', primary: true, onClick: () => setTab('docs') }, { label: 'Sfoglia i file', to: `${base}/files` }]}>
                I diari delle decisioni sono i file <code>.memlog.md</code>: qui non ce n'è nessuno con voci.
              </EmptyState>
            )
          )}
        </>
      ) : (
        <section className="card">
          {datedDocs.map((d) => (
            <div key={d.path} className="recent-row">
              <span className="muted small num date-col">{d.date?.slice(0, 10)}</span>
              <DocLink doc={d} base={base} />
              <span className="muted small ellipsis grow right">{dirname(d.path)}</span>
            </div>
          ))}
        </section>
      )}
    </>
  )
}
