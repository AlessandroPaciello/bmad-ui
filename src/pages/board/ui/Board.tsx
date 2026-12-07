import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useReady } from '@/entities/project'
import { STATUS_LABEL } from '@/entities/project'
import { Badge, EmptyState, PageHeader } from '@/shared/ui'
import { TYPE_ICON, ticketHref } from '@/entities/project'
import { useBase } from '@/shared/lib/router'
import { EpicTabs } from '@/entities/project'
import { IssueChip } from '@/entities/project'
import { DRIFT_INFO, type IssueReport } from '@/entities/project'
import { blockInfo } from '@/entities/project'
import { WaitingList } from '@/entities/project'

const ORDER = ['blocked', 'backlog', 'ready', 'in-progress', 'review', 'done', 'dropped'] as const

export function Board() {
  const { project, issues } = useReady()
  const report = issues.kind === 'ready' ? issues.report : undefined
  const base = useBase()
  const epics = project.initiatives.flatMap((i) => i.epics)
  const [epic, setEpic] = useState('')
  const [type, setType] = useState('')
  const [q, setQ] = useState('')
  const [allDone, setAllDone] = useState(false)

  const tickets = useMemo(
    () =>
      epics
        .flatMap((e) => e.tickets)
        .filter((t) => (!epic || t.epicSlug === epic) && (!type || t.type === type) && (!q || t.title.toLowerCase().includes(q.toLowerCase()))),
    [epics, epic, type, q],
  )
  const infos = useMemo(() => new Map(tickets.map((t) => [t.key, blockInfo(t, project)])), [tickets, project])
  const blockedCount = tickets.filter((t) => infos.get(t.key)!.blocked).length
  const types = [...new Set(epics.flatMap((e) => e.tickets.map((t) => t.type)))]
  // I bloccati stanno davanti: sono la ragione per cui si apre la board, e a destra finirebbero fuori schermo.
  const cols = ORDER.filter((s) => s === 'blocked' ? blockedCount > 0 : s !== 'dropped' || tickets.some((t) => t.status === s))

  if (!epics.some((e) => e.tickets.length)) {
    return (
      <>
        <EpicTabs />
        <EmptyState title="Nessun ticket" exits={[{ label: 'Apri il percorso di lettura', to: `${base}/reading`, primary: true }, { label: 'Sfoglia i file', to: `${base}/files` }]}>
          Il Kanban mostra le story di un epic: senza ticket non ci sono colonne da riempire.
        </EmptyState>
      </>
    )
  }

  return (
    <>
      <EpicTabs epic={epic || undefined} />
      <PageHeader title="Kanban" subtitle={`${tickets.length} ticket${blockedCount ? ` · ${blockedCount} bloccati` : ''}`}>
        <input className="small-input" placeholder="Filtra…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={epic} onChange={(e) => setEpic(e.target.value)} aria-label="Epic">
          <option value="">Tutti gli epic</option>
          {epics.map((e) => <option key={e.slug} value={e.slug}>{e.title}</option>)}
        </select>
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Tipo">
          <option value="">Tutti i tipi</option>
          {types.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </PageHeader>
      <div className="board">
        {cols.map((s) => {
          const all = tickets.filter((t) => {
            const b = infos.get(t.key)!
            return s === 'blocked' ? b.blocked : t.status === s && !b.blocked
          })
          const items = s === 'done' && !allDone ? all.slice(0, 8) : all
          return (
            <section key={s} className={`column col-${s} ${all.length ? '' : 'is-empty'}`}>
              <h3>{s === 'blocked' ? 'Bloccati' : STATUS_LABEL[s]} <span className="muted">{all.length}</span></h3>
              {items.map((t) => (
                // Card con "stretched link": il titolo porta al ticket e copre la card; chip e segnale sono link a sé.
                <article key={t.key} className="kcard">
                  <div className="row small muted">
                    <span className={`ticket-type type-${t.type}`}>{TYPE_ICON[t.type] ?? '•'}</span>#{t.id}
                    {infos.get(t.key)!.derived && <Badge title="stato scritto nei file">{STATUS_LABEL[t.status]}</Badge>}
                    <span className="grow" />
                    {t.hitl && <Badge tone="warning">HITL</Badge>}
                    {t.risk && t.risk !== 'low' && <Badge tone="error">{t.risk}</Badge>}
                  </div>
                  <Link to={ticketHref(base, t)} className="kcard-title kcard-link">{t.title}</Link>
                  <div className="row wrap small">
                    {!epic && <span className="muted ellipsis">{epics.find((e) => e.slug === t.epicSlug)?.title}</span>}
                    {t.covers.map((c) => <span key={c} className="chip">{c}</span>)}
                  </div>
                  {infos.get(t.key)!.blocked && infos.get(t.key)!.waiting.length > 0 && (
                    <div className="kcard-waiting">
                      <span className="muted small">aspetta</span>
                      <WaitingList waiting={infos.get(t.key)!.waiting} project={project} base={base} />
                    </div>
                  )}
                  {report && issues.kind === 'ready' && <IssueLine ticketKey={t.key} report={report} repo={issues.repo} base={base} />}
                </article>
              ))}
              {s === 'done' && all.length > 8 && (
                <button className="link small" onClick={() => setAllDone((v) => !v)}>
                  {allDone ? 'Comprimi' : `Mostra tutti i ${all.length} fatti`}
                </button>
              )}
            </section>
          )
        })}
      </div>
    </>
  )
}

/** Issue abbinata al ticket e, se file e GitHub non coincidono, il segnale `≠ n` verso la vista Issue. */
function IssueLine({ ticketKey, report, repo, base }: { ticketKey: string; report: IssueReport; repo: string; base: string }) {
  const m = report.tickets.get(ticketKey)
  if (!m) return null
  const kinds = m.drifts.map((d) => DRIFT_INFO[d.kind].label).join(', ')
  return (
    <div className="row wrap small kcard-issue">
      <IssueChip number={m.issue.number} repo={repo} issue={m.issue} />
      {m.drifts.length > 0 && (
        <Link
          to={`${base}/maintenance?ticket=${encodeURIComponent(ticketKey)}`}
          className="drift-flag"
          title={`File e GitHub non coincidono: ${kinds}`}
          aria-label={`${m.drifts.length} differenze con GitHub: ${kinds}`}
        >
          ≠ {m.drifts.length}
        </Link>
      )}
    </div>
  )
}
