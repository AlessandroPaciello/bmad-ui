import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useReady } from '../state'
import { blockInfo, waitingOn } from '../lib/blocking'
import { DocView } from '../components/DocViewer'
import { Empty, StatusBadge, fileHref, ticketHref, useBase } from '../components/ui'
import { WaitingList } from '../components/WaitingList'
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
  const block = blockInfo(t, project)
  const deps = waitingOn(t, project)
  const depLabel = (dep: (typeof deps)[number]['dep']) => {
    if (dep.kind === 'ticket') {
      const x = project.tickets.get(dep.key)
      return x ? `#${x.id}` : dep.key
    }
    if (dep.kind === 'epic') return epics.find((e) => e.slug === dep.slug)?.title ?? dep.slug
    return String(dep.ref)
  }
  const waitingTitle = block.waiting.map((w) => depLabel(w.dep)).join(', ')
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
      <TicketHeader t={t} epic={epic} match={match} repo={project.tracker.store === 'github' || t.remote ? issuesRepo : undefined} base={base} derivedBlocked={block.derived} waitingTitle={waitingTitle} />

      <div className="ticket-grid">
        <div className="ticket-col">
          <WorkCard t={t} />
          <VerifyCard t={t} />
        </div>
        <div className="ticket-col">
          <StatusCard t={t} match={match} repo={issuesRepo} />
          <section className="card" aria-labelledby="deps-h">
            <h2 id="deps-h" className="card-title">Dipende da</h2>
            {block.blocked && (
              <div className={`callout small ${block.derived ? 'warning' : ''}`} role="note">
                <strong>{block.derived ? 'In attesa di dipendenze aperte' : 'Bloccato'}</strong>
                {block.waiting.length > 0
                  ? <> — il ticket non può partire finché non sono soddisfatte.</>
                  : <> — blocco manuale, nessuna dipendenza aperta.</>}
              </div>
            )}
            {deps.length ? <WaitingList waiting={deps} project={project} base={base} /> : <p className="muted small">Nessuna dipendenza.</p>}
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
