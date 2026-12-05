import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useReady } from '../state'
import { resolveAfter } from '../lib/model'
import { DocView } from '../components/DocViewer'
import { Badge, Empty, StatusBadge, TYPE_ICON, fileHref, ticketHref, useBase } from '../components/ui'

export function TicketView() {
  const { epic: epicSlug, id } = useParams()
  const { project } = useReady()
  const base = useBase()
  const init = project.initiatives.find((i) => i.epics.some((e) => e.slug === epicSlug))
  const epic = init?.epics.find((e) => e.slug === epicSlug)
  const t = epic?.tickets.find((x) => String(x.id) === id)
  const [tab, setTab] = useState<'story' | 'plan'>()

  if (!epic || !t) return <Empty>Ticket non trovato.</Empty>
  const current = tab ?? (t.doc ? 'story' : 'plan')
  const deps = t.after.map((r) => ({ r, t: resolveAfter(r, epic.tickets) }))
  const dependents = epic.tickets.filter((x) => x.after.some((r) => resolveAfter(r, epic.tickets) === t))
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
      <header className="ticket-head">
        <h1><span className={`ticket-type type-${t.type}`}>{TYPE_ICON[t.type] ?? '•'}</span> {t.title}</h1>
        <div className="row wrap">
          <StatusBadge status={t.status} raw={t.rawStatus} />
          <Badge>{t.type}</Badge>
          {t.risk && <Badge tone={t.risk === 'low' ? undefined : 'error'}>rischio {t.risk}</Badge>}
          {t.hitl && <Badge tone="warning">HITL</Badge>}
          {t.covers.map((c) => {
            const req = epic.requirements.find((r) => r.id === c)
            return <span key={c} className="chip" title={req?.text}>{c}{req?.refs.length ? ` → ${req.refs.join(',')}` : ''}</span>
          })}
          {t.remote && <a href={t.remote} target="_blank" rel="noreferrer" className="small">issue #{t.trackerId} ↗</a>}
        </div>
      </header>

      <div className="grid-2 ticket-meta">
        <section className="card">
          {t.description && <><h3>Descrizione</h3><p>{t.description}</p></>}
          {t.verify && <><h3>Verifica</h3><p>{t.verify}</p></>}
          {!t.description && !t.verify && <p className="muted">Nessuna descrizione in tickets.toml.</p>}
        </section>
        <section className="card">
          <h3>Dipende da</h3>
          {deps.length ? deps.map(({ r, t: d }) => (
            <div key={String(r)}>{d ? <Link to={ticketHref(base, d)}>#{d.id} {d.title}</Link> : <span className="muted">{String(r)} (non trovato)</span>} {d && <StatusBadge status={d.status} />}</div>
          )) : <p className="muted small">Nessuna dipendenza.</p>}
          <h3>Sblocca</h3>
          {dependents.length ? dependents.map((d) => (
            <div key={d.key}><Link to={ticketHref(base, d)}>#{d.id} {d.title}</Link> <StatusBadge status={d.status} /></div>
          )) : <p className="muted small">Nessun ticket dipende da questo.</p>}
        </section>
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
