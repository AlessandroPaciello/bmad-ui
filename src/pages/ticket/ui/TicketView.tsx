import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useReady } from '@/entities/project'
import { blockInfo, depLabel, waitingOn } from '@/entities/project'
import { DocView } from '@/widgets/doc-viewer'
import { EmptyState } from '@/shared/ui'
import { fileHref, useBase } from '@/shared/lib/router'
import { ticketHref } from '@/entities/project'
import { focusSearch } from '@/widgets/search'
import { readFirst } from '@/entities/project'
import { TicketHeader } from './TicketHeader'
import { VerifyCard, WorkCard } from './WorkCards'
import { StatusCard } from './StatusCard'
import { RequirementsCard } from './RequirementsCard'
import { Fold } from './Fold'
import { PlanSteps } from './PlanSteps'
import { Relations } from './Relations'
import { ReadFirst } from './ReadFirst'

export function TicketView() {
  const { epic: epicSlug, id } = useParams()
  const { project, issues, repo } = useReady()
  const base = useBase()
  const init = project.initiatives.find((i) => i.epics.some((e) => e.slug === epicSlug))
  const epic = init?.epics.find((e) => e.slug === epicSlug)
  const t = epic?.tickets.find((x) => String(x.id) === id)
  const [tab, setTab] = useState<'story' | 'plan'>()

  if (!epic || !t) {
    return (
      <EmptyState
        title="Ticket non trovato"
        exits={[{ label: 'Apri gli epic', to: `${base}/tree`, primary: true }, { label: 'Cerca di nuovo', onClick: focusSearch }]}
      >
        Non c'è un ticket con questo indirizzo in questo branch. Può essere stato rinominato o spostato: cercalo per titolo o numero.
      </EmptyState>
    )
  }
  const current = tab ?? (t.doc ? 'story' : 'plan')
  const dependents = [...project.tickets.values()].filter((x) => x.deps.some((d) => d.kind === 'ticket' && d.key === t.key))
  const epics = init?.epics ?? []
  const block = blockInfo(t, project)
  const deps = waitingOn(t, project)
  const waitingTitle = block.waiting.map((w) => depLabel(w.dep, project)).join(', ')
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
          <PlanSteps t={t} epic={epic} base={base} />
          <Fold title="Story" hint="descrizione, criteri di accettazione"><WorkCard t={t} /></Fold>
          {(t.verify || t.verification) && <Fold title="Verifica" hint="come si controlla che è fatto"><VerifyCard t={t} /></Fold>}
          {t.covers.length > 0 && <Fold title="Requisiti coperti" hint={t.covers.join(', ')}><RequirementsCard t={t} epic={epic} init={init} /></Fold>}
          <Fold
            title="Stato per fonte"
            hint="plan, story, GitHub; conflitti"
            flag={t.conflicts.length ? `⚠ ${t.conflicts.length} ${t.conflicts.length === 1 ? 'conflitto' : 'conflitti'}` : undefined}
          >
            <StatusCard t={t} match={match} repo={issuesRepo} />
          </Fold>
          {(t.doc || t.plan) && (
            <Fold title="Testo completo" hint="story e plan così come sono nei file">
              <div className="segmented">
                {t.doc && <button aria-pressed={current === 'story'} onClick={() => setTab('story')}>Story</button>}
                {t.plan && <button aria-pressed={current === 'plan'} onClick={() => setTab('plan')}>Plan di sviluppo</button>}
              </div>
              {current === 'story' && t.doc && <DocView doc={t.doc} actions={<Link to={fileHref(base, t.doc.path)}>file</Link>} />}
              {current === 'plan' && t.plan && <DocView doc={t.plan} actions={<Link to={fileHref(base, t.plan.path)}>file</Link>} />}
            </Fold>
          )}
        </div>
        <div className="ticket-col">
          <Relations t={t} epic={epic} epics={epics} project={project} base={base} block={block} deps={deps} dependents={dependents} />
          <ReadFirst items={readFirst(project, init, epic)} base={base} />
        </div>
      </div>
    </>
  )
}
