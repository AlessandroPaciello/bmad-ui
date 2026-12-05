import { useReady } from '../state'
import { PageHeader } from '../components/ui'
import { IssuesNotice } from '../components/IssuesNotice'

/** Vista Issue: differenze tra i file BMAD e le issue GitHub. */
export function Issues() {
  const { issues, reloadIssues } = useReady()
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
    </>
  )
}
