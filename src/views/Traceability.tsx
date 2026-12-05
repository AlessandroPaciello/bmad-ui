import { useState } from 'react'
import { useReady } from '../state'
import { Empty, PageHeader, useBase } from '../components/ui'
import { byRequirementNumber } from '../lib/traceability'
import { Chain } from './traceability/Chain'
import { Matrices } from './traceability/Matrices'

export function Traceability() {
  const { project } = useReady()
  const base = useBase()
  const [initSlug, setInitSlug] = useState(project.initiatives[0]?.slug)
  const [tab, setTab] = useState<'chain' | 'matrices'>('chain')
  const init = project.initiatives.find((i) => i.slug === initSlug)

  if (!init) return <Empty>Nessuna initiative trovata.</Empty>
  const reqIds = init.requirements.length ? init.requirements.map((r) => r.id) : [...new Set(init.epics.flatMap((e) => e.covers))].sort(byRequirementNumber)
  const uncovered = reqIds.filter((r) => !init.epics.some((e) => e.covers.includes(r)))

  return (
    <>
      <PageHeader title="Tracciabilità" subtitle="Requisiti dell'initiative → epic (covers) → story">
        {project.initiatives.length > 1 && (
          <select value={initSlug} onChange={(e) => setInitSlug(e.target.value)} aria-label="Initiative">
            {project.initiatives.map((i) => <option key={i.slug} value={i.slug}>{i.title}</option>)}
          </select>
        )}
      </PageHeader>

      {uncovered.length > 0 && (
        <div className="callout warning">Requisiti non coperti da nessun epic: <strong>{uncovered.join(', ')}</strong></div>
      )}

      <div className="segmented" role="group" aria-label="Vista">
        <button aria-pressed={tab === 'chain'} onClick={() => setTab('chain')}>Catena</button>
        <button aria-pressed={tab === 'matrices'} onClick={() => setTab('matrices')}>Matrici</button>
      </div>

      {tab === 'chain'
        ? <Chain init={init} project={project} base={base} />
        : <Matrices init={init} base={base} />}
    </>
  )
}
