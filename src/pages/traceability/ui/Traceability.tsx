import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useReady } from '@/entities/project'
import { Empty, PageHeader } from '@/shared/ui'
import { useBase } from '@/shared/lib/router'
import { buildChain, initiativeCapabilities, isCovered, type RowFilter } from '@/entities/project'
import { Chain, FILTER_PARAM } from './Chain'
import { Matrices } from './Matrices'

type Tab = 'catena' | 'matrici'

/**
 * Requisiti: la catena requisito → epic → story e le matrici di copertura, due visualizzazioni degli stessi requisiti.
 * Tab e filtro stanno nell'indirizzo (`?tab=matrici`, `?filtro=non-coperti`): si possono condividere.
 */
export function Traceability() {
  const { project } = useReady()
  const base = useBase()
  const [params, setParams] = useSearchParams()
  const [initSlug, setInitSlug] = useState(project.initiatives[0]?.slug)
  const init = project.initiatives.find((i) => i.slug === initSlug)
  const tab: Tab = params.get('tab') === 'matrici' ? 'matrici' : 'catena'
  const filter = (Object.entries(FILTER_PARAM).find(([, v]) => v === params.get('filtro'))?.[0] ?? 'all') as RowFilter

  const set = useMemo(() => (init ? initiativeCapabilities(init, project) : undefined), [init, project])
  const rows = useMemo(() => (init && set ? buildChain(init, project, set.capabilities) : []), [init, project, set])

  if (!init || !set) {
    return (
      <>
        <PageHeader title="Requisiti" subtitle="Requisiti dell'initiative → epic → story" />
        <Empty>
          Nessuna initiative trovata, quindi nessun requisito da tracciare. Intanto puoi leggere le <Link to={`${base}/specs`}>specifiche</Link> o sfogliare i <Link to={`${base}/files`}>file</Link>.
        </Empty>
      </>
    )
  }

  const uncovered = rows.filter((r) => !isCovered(r)).map((r) => r.req.id)
  const update = (changes: Record<string, string | undefined>) =>
    setParams((p) => {
      const n = new URLSearchParams(p)
      for (const [k, v] of Object.entries(changes)) (v ? n.set(k, v) : n.delete(k))
      return n
    }, { replace: true })

  return (
    <>
      <PageHeader title="Requisiti" subtitle="Requisiti dell'initiative → epic → story">
        {project.initiatives.length > 1 && (
          <select value={initSlug} onChange={(e) => setInitSlug(e.target.value)} aria-label="Initiative">
            {project.initiatives.map((i) => <option key={i.slug} value={i.slug}>{i.title}</option>)}
          </select>
        )}
        <div className="segmented" role="group" aria-label="Visualizzazione" style={{ marginBottom: 0 }}>
          <button aria-pressed={tab === 'catena'} onClick={() => update({ tab: undefined })}>Catena</button>
          <button aria-pressed={tab === 'matrici'} onClick={() => update({ tab: 'matrici', filtro: undefined })}>Matrici</button>
        </div>
      </PageHeader>

      {uncovered.length > 0 && (
        <div className="callout warning small" role="note">
          <span aria-hidden="true">⚠ </span>
          {uncovered.length === 1 ? 'Un requisito non è coperto' : `${uncovered.length} requisiti non sono coperti`} da nessun epic: <strong>{uncovered.join(', ')}</strong>.
          {tab === 'catena' && filter !== 'uncovered' && <> <button className="link" onClick={() => update({ filtro: FILTER_PARAM.uncovered })}>Mostra solo questi</button></>}
        </div>
      )}

      {tab === 'catena'
        ? <Chain init={init} base={base} set={set} rows={rows} filter={filter} onFilter={(f) => update({ filtro: FILTER_PARAM[f] })} />
        : <Matrices init={init} base={base} />}
    </>
  )
}
