import { Link, useNavigate, useParams } from 'react-router-dom'
import { useReady } from '@/entities/project'
import { dueParts, milestoneChoices, milestoneDetail, type MilestoneDetail, type MilestoneIssue } from '@/entities/project'
import { relativeDay } from '@/entities/project'
import { Empty, PageHeader, Progress, Stat } from '@/shared/ui'
import { StatusBadge, ticketHref } from '@/entities/project'
import { useBase } from '@/shared/lib/router'
import { whyNoMilestones } from '@/entities/project'

const RECENT = 5

/**
 * Dettaglio di una milestone: avanzamento, scadenza, epic coinvolti e le issue per stato, ognuna con la story
 * a cui è collegata. Le milestone vengono dalle issue GitHub, quindi serve un token.
 */
export function MilestoneView() {
  const { issues } = useReady()
  const base = useBase()

  if (issues.kind !== 'ready') {
    return (
      <>
        <Header />
        <Empty>
          {whyNoMilestones(issues)}{' '}
          {issues.kind === 'no-token' && <><Link to="/">Collega un token GitHub</Link>, oppure </>}
          <Link to={base}>torna alla Situazione</Link> o <Link to={`${base}/tree`}>apri gli epic</Link>: i dati dei file restano disponibili.
        </Empty>
      </>
    )
  }
  return <Ready base={base} />
}

function Header({ children }: { children?: React.ReactNode }) {
  return <PageHeader title="Milestone" subtitle="Avanzamento e scadenza, dalle issue GitHub">{children}</PageHeader>
}

function Ready({ base }: { base: string }) {
  const { project, issues } = useReady()
  const { number } = useParams()
  const nav = useNavigate()
  if (issues.kind !== 'ready') return null
  const choices = milestoneChoices(issues.report)
  const requested = number === undefined ? undefined : Number(number)
  const picker = choices.length > 0 && (
    <select value={requested ?? choices[0].number} onChange={(e) => nav(`${base}/milestone/${e.target.value}`)} aria-label="Milestone">
      {choices.map((c) => <option key={c.number} value={c.number}>{c.title} ({c.closed}/{c.total})</option>)}
    </select>
  )

  if (choices.length === 0) {
    return (
      <>
        <Header />
        <Empty>Nessuna issue ha una milestone. Assegnane una su GitHub, oppure <Link to={`${base}/maintenance?tab=tutte`}>guarda le issue</Link>.</Empty>
      </>
    )
  }

  const n = requested ?? choices[0].number
  const detail = Number.isInteger(n) ? milestoneDetail(project, issues.report, n, Date.now()) : undefined
  if (!detail) {
    return (
      <>
        <Header>{picker}</Header>
        <div className="empty" role="status">
          <p><strong>Milestone non trovata</strong></p>
          <p className="muted">Nessuna issue ha la milestone {number}. Scegline un'altra dall'elenco o <Link to={base}>torna alla Situazione</Link>.</p>
        </div>
      </>
    )
  }
  return <Detail d={detail} base={base} picker={picker} />
}

function Detail({ d, base, picker }: { d: MilestoneDetail; base: string; picker: React.ReactNode }) {
  const now = Date.now()
  const overdue = d.due !== undefined && d.due.daysLeft < 0 && d.closed < d.total
  const due = d.due && dueParts(d.due)
  return (
    <>
      <p className="crumbs muted small"><Link to={base}>Situazione</Link> › Milestone</p>
      <PageHeader title={d.title}>{picker}</PageHeader>

      <div className="stats">
        <Stat label="Avanzamento" value={`${d.pct}%`} sub={`${d.closed} / ${d.total} issue chiuse`} />
        <Stat label="Scadenza" value={due ? due.date : 'Nessuna'} tone={overdue ? 'error' : undefined} sub={due ? `${due.relative}${overdue ? ' · in ritardo, con lavoro ancora aperto' : ''}` : 'la milestone non ha una data'} />
        <Stat label="Epic coinvolti" value={d.epics.length} sub={d.epics.length ? d.epics.map((e) => e.title).join(', ') : 'nessuna issue è collegata a un epic'} />
      </div>
      <Progress value={d.closed} total={d.total} label={false} />

      <section className="card milestone-section" aria-labelledby="open-h">
        <h2 id="open-h" className="card-title">Aperte <span className="muted num">{d.open.length}</span></h2>
        {d.open.length ? d.open.map((x) => <IssueRow key={x.issue.number} x={x} base={base} />) : <p className="muted small">Tutte le issue di questa milestone sono chiuse.</p>}
      </section>

      <section className="card milestone-section" aria-labelledby="closed-h">
        <h2 id="closed-h" className="card-title">Chiuse di recente <span className="muted num">{d.closedIssues.length}</span></h2>
        {d.closedIssues.length ? d.closedIssues.slice(0, RECENT).map((x) => <IssueRow key={x.issue.number} x={x} base={base} when={relativeDay(Date.parse(x.issue.updatedAt), now)} />) : <p className="muted small">Nessuna issue chiusa ancora.</p>}
        {d.closedIssues.length > RECENT && <p className="muted small">e altre {d.closedIssues.length - RECENT} chiuse.</p>}
      </section>
    </>
  )
}

/** Una issue: la story BMAD a cui è collegata (con stato e blocco), oppure il titolo della issue se non ne ha. */
function IssueRow({ x, base, when }: { x: MilestoneIssue; base: string; when?: string }) {
  const { issue, ticket, epic, block } = x
  return (
    <div className="milestone-row">
      <Link className="muted num" to={`${base}/issue/${issue.number}`} title="Apri la issue">#{issue.number}</Link>
      <span className="grow">
        {ticket ? <Link to={ticketHref(base, ticket)}>{ticket.title}</Link> : <Link to={`${base}/issue/${issue.number}`}>{issue.title}</Link>}
        {epic && <span className="muted small"> · {ticket ? epic.title : `Epic ${epic.title}`}</span>}
        {!ticket && !epic && <span className="muted small"> · senza story collegata</span>}
      </span>
      {ticket && <StatusBadge status={ticket.status} raw={ticket.rawStatus} />}
      {block?.blocked && <span className="badge st-blocked">■ bloccata</span>}
      {when && <span className="muted small num">{when}</span>}
    </div>
  )
}
