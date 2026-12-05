import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useReady } from '../state'
import type { Dep } from '../lib/model'
import { DocView } from '../components/DocViewer'
import { Empty, StatusBadge, fileHref, ticketHref, useBase } from '../components/ui'
import { TicketHeader } from './ticket/TicketHeader'
import { VerifyCard, WorkCard } from './ticket/WorkCards'
import { StatusCard } from './ticket/StatusCard'
import { RequirementsCard } from './ticket/RequirementsCard'

export function TicketView() {
  const { epic: epicSlug, id } = useParams()
  const { project, issues, repo } = useReady()
  const base = useBase()
  const init = project.initiatives.find((i) => i.epics.some((e) => e.slug === epicSlug))
  const epic = init?.epics.find((e) => e.slug === epicSlug)
  const t = epic?.tickets.find((x) => String(x.id) === id)
  const [tab, setTab] = useState<'story' | 'plan'>()

  if (!epic || !t) return <Empty>Ticket non trovato.</Empty>
  const current = tab ?? (t.doc ? 'story' : 'plan')
  const dependents = [...project.tickets.values()].filter((x) => x.deps.some((d) => d.kind === 'ticket' && d.key === t.key))
  const epics = init?.epics ?? []
  const depLine = (d: Dep) => {
    if (d.kind === 'ticket') {
      const x = project.tickets.get(d.key)
      if (!x) return <span className="muted">{String(d.ref)} (non trovato)</span>
      const other = x.epicSlug !== t.epicSlug ? `${epics.find((e) => e.slug === x.epicSlug)?.title ?? x.epicSlug} · ` : ''
      return <><Link to={ticketHref(base, x)}>{other}#{x.id} {x.title}</Link> <StatusBadge status={x.status} /></>
    }
    if (d.kind === 'epic') {
      const e = epics.find((x) => x.slug === d.slug)
      return <>Epic {e?.doc ? <Link to={fileHref(base, e.doc.path)}>{e.title}</Link> : (e?.title ?? d.slug)} {e && <StatusBadge status={e.status} />}</>
    }
    return <span className="muted">{String(d.ref)} (non trovato)</span>
  }
  const match = issues.kind === 'ready' ? issues.report.tickets.get(t.key) : undefined
  const issuesRepo = issues.kind === 'ready' ? issues.repo : (/github\.com\/([^/]+\/[^/]+)\/issues\//.exec(t.remote ?? '')?.[1] ?? project.tracker.repo ?? `${repo.owner}/${repo.repo}`)
  const idx = epic.tickets.indexOf(t)
  const prev = epic.tickets[idx - 1]
  const next = epic.tickets[idx + 1]

  return (
    <>
      <nav className="crumbs small">
        {init && <Link to={fileHref(base, init.doc.path)}>{init.title}</Link>} ›{' '}
        {epic.doc ? <Link to={fileHref(base, epic.doc.path)}>{epic.title}</Link> : epic.title} › #{t.id}
        <span className="grow" />
        {prev && <Link to={ticketHref(base, prev)}>← #{prev.id}</Link>}
        {next && <Link to={ticketHref(base, next)}>#{next.id} →</Link>}
      </nav>
      <TicketHeader t={t} epic={epic} match={match} repo={project.tracker.store === 'github' || t.remote ? issuesRepo : undefined} base={base} />

      <div className="ticket-grid">
        <div className="ticket-col">
          <WorkCard t={t} />
          <VerifyCard t={t} />
        </div>
        <div className="ticket-col">
          <StatusCard t={t} match={match} repo={issuesRepo} />
          <section className="card" aria-labelledby="deps-h">
            <h2 id="deps-h" className="card-title">Dipende da</h2>
            {t.deps.length ? t.deps.map((d) => <div key={String(d.ref)}>{depLine(d)}</div>) : <p className="muted small">Nessuna dipendenza.</p>}
            <h3>Sblocca</h3>
            {dependents.length ? dependents.map((d) => (
              <div key={d.key}><Link to={ticketHref(base, d)}>{d.epicSlug !== t.epicSlug ? `${epics.find((e) => e.slug === d.epicSlug)?.title ?? d.epicSlug} · ` : ''}#{d.id} {d.title}</Link> <StatusBadge status={d.status} /></div>
            )) : <p className="muted small">Nessun ticket dipende da questo.</p>}
          </section>
          <RequirementsCard t={t} epic={epic} init={init} />
        </div>
      </div>

      {(t.doc || t.plan) && (
        <>
          <div className="segmented">
            {t.doc && <button aria-pressed={current === 'story'} onClick={() => setTab('story')}>Story</button>}
            {t.plan && <button aria-pressed={current === 'plan'} onClick={() => setTab('plan')}>Plan di sviluppo</button>}
          </div>
          {current === 'story' && t.doc && <DocView doc={t.doc} actions={<Link to={fileHref(base, t.doc.path)}>file</Link>} />}
          {current === 'plan' && t.plan && <DocView doc={t.plan} actions={<Link to={fileHref(base, t.plan.path)}>file</Link>} />}
        </>
      )}
    </>
  )
}
