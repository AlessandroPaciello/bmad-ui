import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useReady } from '@/entities/project'
import { impactOf, rankByImpact } from '../model/impact'
import { Empty, PageHeader } from '@/shared/ui'
import { TicketLine, ticketHref } from '@/entities/project'
import { useBase } from '@/shared/lib/router'

/**
 * Impatto ("cosa blocco a valle"): tutto ciò che dipende da una story, anche in altri epic.
 * La story arriva da `?ticket=<epic>#<id>` (link della scheda ticket) o si sceglie qui.
 */
export function ImpactView() {
  const { project } = useReady()
  const base = useBase()
  const [params, setParams] = useSearchParams()
  const key = params.get('ticket') ?? ''
  const epics = project.initiatives.flatMap((i) => i.epics)
  const ticket = project.tickets.get(key)

  const picker = (
    <select
      value={ticket?.key ?? ''}
      onChange={(e) => setParams(e.target.value ? { ticket: e.target.value } : {})}
      aria-label="Story da analizzare"
    >
      <option value="">Scegli una story…</option>
      {epics.map((e) => (
        <optgroup key={e.slug} label={e.title}>
          {e.tickets.map((t) => <option key={t.key} value={t.key}>#{t.id} · {t.title}</option>)}
        </optgroup>
      ))}
    </select>
  )

  if (!epics.some((e) => e.tickets.length)) {
    return (
      <>
        <PageHeader title="Impatto" subtitle="Cosa si ferma a valle se una story non va avanti" />
        <Empty>Nessuna story nel progetto. <Link to={`${base}/files`}>Sfoglia i file</Link> o <Link to={`${base}/specs`}>apri le specifiche</Link>.</Empty>
      </>
    )
  }

  if (!ticket) return <Start base={base} picker={picker} notFound={Boolean(key)} />

  const epic = epics.find((e) => e.slug === ticket.epicSlug)
  const impact = impactOf(project, ticket)
  const total = impact.direct.length + impact.cascade.length
  const epicName = (slug: string) => epics.find((e) => e.slug === slug)?.title ?? slug

  return (
    <>
      <p className="crumbs muted small">Sviluppo › Impatto</p>
      <PageHeader title={<>Cosa blocca <span className="muted num">#{ticket.id}</span> {ticket.title} a valle</>} subtitle={epic ? epic.title : undefined}>
        {picker}
      </PageHeader>

      {total === 0 ? (
        <div className="empty" role="status">
          <p><strong>Nessuna story dipende da questa</strong></p>
          <p className="muted">#{ticket.id} non sblocca altro lavoro, in nessun epic. Si può completare senza bloccare nessuno.</p>
          <div className="row wrap">
            <Link className="button" to={ticketHref(base, ticket)}>Torna alla scheda #{ticket.id}</Link>
            <Link className="button ghost" to={`${base}/graph?epic=${encodeURIComponent(ticket.epicSlug)}&ticket=${encodeURIComponent(ticket.key)}`}>Apri il grafo dipendenze</Link>
          </div>
        </div>
      ) : (
        <>
          <p className="impact-summary" role="status">
            {impact.waiting.length > 0
              ? <>Se #{ticket.id} resta ferma, aspettano <strong>{impact.waiting.length} {impact.waiting.length === 1 ? 'story' : 'story'}</strong> in <strong>{impact.waitingEpics.length} {impact.waitingEpics.length === 1 ? 'epic' : 'epic'}</strong>.</>
              : <>Le story a valle sono già chiuse: non aspettano più niente.</>}
          </p>

          <section className="card" aria-labelledby="direct-h">
            <h2 id="direct-h" className="card-title">Direttamente <span className="muted num">{impact.direct.length}</span></h2>
            {impact.direct.length ? impact.direct.map((t) => <TicketLine key={t.key} t={t} base={base} showEpic epics={epics} />) : <p className="muted small">Nessuna: le story a valle arrivano tutte a cascata.</p>}
          </section>

          <section className="card" aria-labelledby="cascade-h">
            <h2 id="cascade-h" className="card-title">A cascata <span className="muted num">{impact.cascade.length}</span></h2>
            {impact.cascade.length ? impact.cascade.map(({ ticket: t, via }) => (
              <div key={t.key} className="impact-row">
                <TicketLine t={t} base={base} showEpic epics={epics} />
                <span className="muted small impact-via">tramite <Link to={ticketHref(base, via)}>#{via.id}</Link>{via.epicSlug !== t.epicSlug ? ` · ${epicName(via.epicSlug)}` : ''}</span>
              </div>
            )) : <p className="muted small">Nessuna: niente dipende dalle story dirette.</p>}
          </section>

          <p>
            <Link to={`${base}/graph?epic=${encodeURIComponent(ticket.epicSlug)}&ticket=${encodeURIComponent(ticket.key)}`}>Vedi nel grafo →</Link>{' · '}
            <Link to={ticketHref(base, ticket)}>Scheda #{ticket.id} →</Link>
          </p>
        </>
      )}
    </>
  )
}

/** Nessuna story scelta: propone da dove partire, cioè le story aperte da cui dipende più lavoro. */
function Start({ base, picker, notFound }: { base: string; picker: ReactNode; notFound: boolean }) {
  const { project } = useReady()
  const rank = rankByImpact(project)
  const epics = project.initiatives.flatMap((i) => i.epics)
  return (
    <>
      <PageHeader title="Impatto" subtitle="Cosa si ferma a valle se una story non va avanti">{picker}</PageHeader>
      {notFound && <div className="callout warning small" role="alert">Non trovo la story richiesta. Sceglila dall'elenco o parti da una di quelle sotto.</div>}
      <section className="card" aria-labelledby="rank-h">
        <h2 id="rank-h" className="card-title">Da dove partire</h2>
        {rank.length ? (
          <>
            <p className="muted small">Le story ancora aperte da cui dipende più lavoro.</p>
            {rank.map(({ ticket, waiting }) => (
              <div key={ticket.key} className="impact-rank">
                <TicketLine t={ticket} base={base} showEpic epics={epics} />
                <Link className="small" to={`${base}/impact?ticket=${encodeURIComponent(ticket.key)}`}>{waiting} a valle →</Link>
              </div>
            ))}
          </>
        ) : (
          <p className="muted">Nessuna story aperta ha altro lavoro che la aspetta. Scegline una dall'elenco per vederne comunque le dipendenze, oppure <Link to={`${base}/graph`}>apri il grafo</Link>.</p>
        )}
      </section>
    </>
  )
}
