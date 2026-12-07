import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { useReady } from '@/entities/project'
import { Empty, PageHeader } from '@/shared/ui'
import { useBase } from '@/shared/lib/router'
import { maintenanceHref } from '@/shared/config'
import { IssuesNotice } from '@/entities/project'
import { Summary } from './Summary'
import { DriftsTab } from './DriftsTab'
import { FixTab } from './FixTab'
import { AllIssuesTab } from './AllIssuesTab'

export type MaintenanceTab = 'differenze' | 'da-sistemare' | 'tutte'

const TAB_PARAM = (v: string | null): MaintenanceTab => (v === 'da-sistemare' || v === 'tutte' ? v : 'differenze')

/**
 * Manutenzione GitHub (Progetto): dove i file BMAD e le issue GitHub non coincidono, cosa va sistemato e l'elenco
 * di tutte le issue. Tre schede: Differenze, Da sistemare, Tutte le issue. La scheda sta nell'indirizzo
 * (`?tab=da-sistemare`); `?ticket=` mostra le differenze di una sola story.
 */
export function Maintenance() {
  const { issues, reloadIssues, project } = useReady()
  const base = useBase()
  const [params, setParams] = useSearchParams()
  const ticket = params.get('ticket') ?? undefined
  const tab: MaintenanceTab = ticket ? 'differenze' : TAB_PARAM(params.get('tab'))
  const choose = (t: MaintenanceTab) => setParams(t === 'differenze' ? {} : { tab: t }, { replace: true })

  return (
    <>
      <p className="crumbs muted small">Progetto › Manutenzione GitHub</p>
      <PageHeader
        title="Manutenzione GitHub"
        subtitle={issues.kind === 'ready' ? `${issues.repo} · letto alle ${issues.fetchedAt.toLocaleTimeString()}` : 'Confronto tra i file BMAD e le issue GitHub'}
      >
        {issues.kind !== 'off' && issues.kind !== 'no-token' && (
          <button className="ghost small" onClick={reloadIssues} disabled={issues.kind === 'loading'}>↻ Rileggi issue</button>
        )}
      </PageHeader>
      <IssuesNotice issues={issues} />
      {(issues.kind === 'off' || issues.kind === 'no-token') && (
        <Empty>
          Senza le issue GitHub non c'è niente da confrontare, ma i dati dei file restano disponibili: <Link to={base}>torna alla Situazione</Link> o <Link to={`${base}/tree`}>apri gli epic</Link>.
        </Empty>
      )}
      {issues.kind === 'ready' && (
        <>
          <Summary project={project} report={issues.report} />
          <div className="segmented" role="group" aria-label="Sezione">
            <button aria-pressed={tab === 'differenze'} onClick={() => choose('differenze')}>Differenze {issues.report.driftCount}</button>
            <button aria-pressed={tab === 'da-sistemare'} onClick={() => choose('da-sistemare')}>
              Da sistemare {issues.report.unadopted.length + issues.report.missing.length}
            </button>
            <button aria-pressed={tab === 'tutte'} onClick={() => choose('tutte')}>Tutte le issue {issues.report.issues.length}</button>
          </div>
          {tab === 'differenze' && (
            <DriftsTab project={project} report={issues.report} repo={issues.repo} base={base} ticket={ticket} onClearTicket={() => setParams({}, { replace: true })} />
          )}
          {tab === 'da-sistemare' && <FixTab project={project} report={issues.report} repo={issues.repo} base={base} />}
          {tab === 'tutte' && <AllIssuesTab project={project} report={issues.report} repo={issues.repo} base={base} />}
        </>
      )}
    </>
  )
}

/** Il vecchio indirizzo `/issues` (Sviluppo › Issue) porta alla Manutenzione GitHub, conservando `?ticket=`. */
export function IssuesRedirect() {
  const base = useBase()
  const { search } = useLocation()
  return <Navigate to={maintenanceHref(base, search)} replace />
}
