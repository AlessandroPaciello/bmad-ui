import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useReady } from '../state'
import { PageHeader, useBase } from '../components/ui'
import { IssuesNotice } from '../components/IssuesNotice'
import { Summary } from './issues/Summary'
import { DriftsTab } from './issues/DriftsTab'
import { FixTab } from './issues/FixTab'
import { AllIssuesTab } from './issues/AllIssuesTab'

type Tab = 'drifts' | 'fix' | 'all'

/** Vista Issue: differenze tra i file BMAD e le issue GitHub. */
export function Issues() {
  const { issues, reloadIssues, project } = useReady()
  const base = useBase()
  const [params, setParams] = useSearchParams()
  const ticket = params.get('ticket') ?? undefined
  const [tab, setTab] = useState<Tab>('drifts')
  const current: Tab = ticket ? 'drifts' : tab

  return (
    <>
      <PageHeader
        title="Issue GitHub"
        subtitle={issues.kind === 'ready' ? `${issues.repo} · letto alle ${issues.fetchedAt.toLocaleTimeString()}` : 'Confronto tra i file BMAD e le issue'}
      >
        {issues.kind !== 'off' && issues.kind !== 'no-token' && (
          <button className="ghost small" onClick={reloadIssues} disabled={issues.kind === 'loading'}>↻ Rileggi issue</button>
        )}
      </PageHeader>
      <IssuesNotice issues={issues} />
      {issues.kind === 'ready' && (
        <>
          <Summary project={project} report={issues.report} />
          <div className="segmented" role="group" aria-label="Sezione">
            <button aria-pressed={current === 'drifts'} onClick={() => setTab('drifts')}>Differenze {issues.report.driftCount}</button>
            <button aria-pressed={current === 'fix'} onClick={() => { setParams({}); setTab('fix') }}>
              Da sistemare {issues.report.unadopted.length + issues.report.missing.length}
            </button>
            <button aria-pressed={current === 'all'} onClick={() => { setParams({}); setTab('all') }}>Tutte le issue {issues.report.issues.length}</button>
          </div>
          {current === 'drifts' && (
            <DriftsTab project={project} report={issues.report} repo={issues.repo} base={base} ticket={ticket} onClearTicket={() => setParams({})} />
          )}
          {current === 'fix' && <FixTab project={project} report={issues.report} repo={issues.repo} base={base} />}
          {current === 'all' && <AllIssuesTab project={project} report={issues.report} repo={issues.repo} base={base} />}
        </>
      )}
    </>
  )
}
