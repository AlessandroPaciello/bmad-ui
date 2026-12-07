import { Link, useParams } from 'react-router-dom'
import { useReady } from '@/entities/project'
import { DRIFT_INFO, type Drift, type GhIssue } from '@/entities/project'
import { lookupIssue, type IssueLink } from '@/entities/project'
import { Badge, Empty, PageHeader } from '@/shared/ui'
import { StatusBadge, ticketHref } from '@/entities/project'
import { fileHref, useBase } from '@/shared/lib/router'
import { IssuesNotice } from '@/entities/project'
import { focusSearch } from '@/widgets/search'

/**
 * Vista issue (`#42`): la issue GitHub come oggetto a sé, con il riquadro "Collegata a" che dice dove sta
 * nei file BMAD. Dipendenze e plan stanno nella scheda ticket, a un clic. Non è una voce di menu: ci si arriva
 * dalla ricerca o da un link. GitHub si legge solo per metadati: il corpo della issue non è disponibile.
 */
export function IssueView() {
  const { number } = useParams()
  const n = Number(number)
  const { project, issues, reloadIssues } = useReady()
  const base = useBase()
  const valid = Number.isInteger(n) && n > 0

  const header = (title: string, sub?: string) => <PageHeader title={title} subtitle={sub} />

  if (!valid) return <>{header('Issue non valida')}<NotFound base={base} text="Il numero della issue non è valido." /></>

  switch (issues.kind) {
    case 'off':
      return (
        <>
          {header(`Issue #${n}`)}
          <Empty>
            Lo store dei ticket di questo progetto è «{issues.store}»: le issue GitHub non vengono lette.{' '}
            <Link to={base}>Torna alla Situazione</Link> o <Link to={`${base}/files`}>sfoglia i file</Link>.
          </Empty>
        </>
      )
    case 'no-token':
      return (
        <>
          {header(`Issue #${n}`)}
          <IssuesNotice issues={issues} />
          <Empty>
            Senza token le issue non si leggono, ma i ticket sì: <Link to={`${base}/tree`}>apri gli epic</Link> o <Link to={base}>torna alla Situazione</Link>.
          </Empty>
        </>
      )
    case 'idle':
    case 'loading':
      return <>{header(`Issue #${n}`)}<IssuesNotice issues={{ kind: 'loading' }} /></>
    case 'error':
      return (
        <>
          {header(`Issue #${n}`)}
          <IssuesNotice issues={issues} />
          <button className="ghost small" onClick={reloadIssues}>↻ Riprova a leggere le issue</button>
        </>
      )
  }

  const found = lookupIssue(project, issues.report, n)
  if (found.kind === 'not-found') return <>{header(`Issue #${n}`)}<NotFound base={base} text={`Nessuna issue con il numero #${n} tra quelle lette di ${issues.repo}.`} /></>

  const { issue, link } = found
  return (
    <>
      <p className="crumbs muted small"><Link to={`${base}/maintenance?tab=tutte`}>Progetto › Manutenzione GitHub</Link></p>
      <PageHeader title={<><span className="muted num">#{issue.number}</span> {issue.title}</>}>
        <a className="button" href={issue.url} target="_blank" rel="noreferrer">Apri su GitHub ↗</a>
      </PageHeader>
      <IssueFacts issue={issue} />
      <LinkedTo link={link} base={base} />
      {link.kind !== 'none' && link.drifts.length > 0 && <Differences drifts={link.drifts} link={link} base={base} />}
    </>
  )
}

function NotFound({ base, text }: { base: string; text: string }) {
  return (
    <div className="empty" role="status">
      <p><strong>Nessun ticket con questo numero.</strong></p>
      <p className="muted">{text} Cerca di nuovo o apri le issue.</p>
      <div className="row wrap">
        <button className="primary" onClick={focusSearch}>Cerca di nuovo</button>
        <Link className="button ghost" to={`${base}/maintenance?tab=tutte`}>Apri Manutenzione GitHub</Link>
      </div>
    </div>
  )
}

function IssueFacts({ issue }: { issue: GhIssue }) {
  return (
    <div className="row wrap issue-facts">
      <Badge tone={issue.state === 'OPEN' ? 'success' : undefined}>{issue.state === 'OPEN' ? 'aperta' : issue.stateReason === 'NOT_PLANNED' ? 'chiusa · non pianificata' : 'chiusa'}</Badge>
      {issue.labels.map((l) => <span key={l} className="chip">{l}</span>)}
      {issue.milestone && <span className="muted small">milestone {issue.milestone.title}</span>}
      <span className="muted small">{issue.assignees.length ? `assegnata a ${issue.assignees.join(', ')}` : 'nessun assegnatario'}</span>
    </div>
  )
}

function LinkedTo({ link, base }: { link: IssueLink; base: string }) {
  return (
    <section className="card linked-card" aria-labelledby="linked-title">
      <h2 id="linked-title" className="small muted">COLLEGATA A</h2>
      {link.kind === 'ticket' && (
        <>
          <p className="linked-where">
            {link.epic && <><Link to={link.epic.doc ? fileHref(base, link.epic.doc.path) : `${base}/tree`}>{link.epic.title}</Link> › </>}
            <strong>Story {link.ticket.id} · {link.ticket.title}</strong>
          </p>
          <div className="row wrap">
            <StatusBadge status={link.ticket.status} raw={link.ticket.rawStatus} />
            {/* Lo stato non sta solo nel colore: anche il testo dice se è bloccata */}
            <span className={`badge ${link.block.blocked ? 'st-blocked' : ''}`}>{link.block.blocked ? '■ bloccata' : 'non bloccata'}</span>
          </div>
          <p><Link className="button" to={ticketHref(base, link.ticket)}>Apri la scheda ticket →</Link></p>
        </>
      )}
      {link.kind === 'epic' && (
        <>
          <p className="linked-where"><strong>Epic · {link.epic.title}</strong></p>
          <div className="row wrap"><StatusBadge status={link.epic.status} raw={link.epic.rawStatus} /></div>
          <p><Link className="button" to={link.epic.doc ? fileHref(base, link.epic.doc.path) : `${base}/tree`}>Apri l'epic →</Link></p>
        </>
      )}
      {link.kind === 'none' && (
        <>
          <p>Nessun ticket collegato a questa issue.</p>
          <p><Link className="button" to={`${base}/maintenance`}>Vai a Manutenzione GitHub →</Link></p>
        </>
      )}
    </section>
  )
}

/** Differenze con i file: secondaria, solo se ci sono. */
function Differences({ drifts, link, base }: { drifts: Drift[]; link: Exclude<IssueLink, { kind: 'none' }>; base: string }) {
  const key = link.kind === 'ticket' ? link.ticket.key : undefined
  return (
    <section className="card" aria-labelledby="diff-title">
      <h2 id="diff-title" className="small muted">DIFFERENZE CON I FILE</h2>
      <ul className="plain-list">
        {drifts.map((d, i) => (
          <li key={i}>
            <strong>{DRIFT_INFO[d.kind].label}</strong>: file «{d.local}», GitHub «{d.github}» <span className="muted small">· {DRIFT_INFO[d.kind].explain}</span>
          </li>
        ))}
      </ul>
      {key && <Link to={`${base}/maintenance?ticket=${encodeURIComponent(key)}`}>Vai a Manutenzione GitHub →</Link>}
    </section>
  )
}
