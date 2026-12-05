import { Fragment, useState } from 'react'
import { Link } from 'react-router-dom'
import { useReady } from '../state'
import { Empty, PageHeader, StatusBadge, fileHref, ticketHref, useBase } from '../components/ui'

export function Traceability() {
  const { project } = useReady()
  const base = useBase()
  const [initSlug, setInitSlug] = useState(project.initiatives[0]?.slug)
  const init = project.initiatives.find((i) => i.slug === initSlug)
  const [epicSlug, setEpicSlug] = useState<string>()
  if (!init) return <Empty>Nessuna initiative trovata.</Empty>
  const epic = init.epics.find((e) => e.slug === epicSlug) ?? init.epics.find((e) => e.status !== 'done') ?? init.epics[0]

  const reqIds = init.requirements.length ? init.requirements.map((r) => r.id) : [...new Set(init.epics.flatMap((e) => e.covers))].sort(byReq)
  const uncovered = reqIds.filter((r) => !init.epics.some((e) => e.covers.includes(r)))

  return (
    <>
      <PageHeader title="Tracciabilità" subtitle="Requisiti dell'initiative → epic (covers) → story">
        {project.initiatives.length > 1 && (
          <select value={initSlug} onChange={(e) => setInitSlug(e.target.value)}>
            {project.initiatives.map((i) => <option key={i.slug} value={i.slug}>{i.title}</option>)}
          </select>
        )}
      </PageHeader>

      {uncovered.length > 0 && (
        <div className="callout warning">Requisiti non coperti da nessun epic: <strong>{uncovered.join(', ')}</strong></div>
      )}

      <section className="card">
        <h3>Requisiti × epic</h3>
        <div className="table-wrap">
          <table className="matrix">
            <thead>
              <tr>
                <th className="left">Requisito</th>
                {init.epics.map((e) => (
                  <th key={e.slug} title={e.title} className={e.slug === epic?.slug ? 'sel' : ''}>
                    <button className="link" onClick={() => setEpicSlug(e.slug)}>E{e.id ?? e.order + 1}</button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {reqIds.map((r) => {
                const req = init.requirements.find((x) => x.id === r)
                const n = init.epics.filter((e) => e.covers.includes(r)).length
                return (
                  <tr key={r} className={n ? '' : 'uncovered'}>
                    <td className="left req-cell">
                      <strong>{r}</strong>{req?.refs.length ? <span className="muted small"> ({req.refs.join(', ')})</span> : null}
                      {req && <div className="muted small clamp-2">{req.text}</div>}
                    </td>
                    {init.epics.map((e) => (
                      <td key={e.slug} className={`${e.covers.includes(r) ? `hit st-bg-${e.status}` : ''} ${e.slug === epic?.slug ? 'sel' : ''}`}>
                        {e.covers.includes(r) ? '●' : ''}
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="legend small muted">
          {init.epics.map((e) => <span key={e.slug}><strong>E{e.id ?? e.order + 1}</strong> {e.title}</span>)}
        </div>
      </section>

      {epic && (
        <section className="card">
          <div className="card-head">
            <h3>
              {epic.doc ? <Link to={fileHref(base, epic.doc.path)}>{epic.title}</Link> : epic.title}: requisiti dell'epic × story
            </h3>
            <StatusBadge status={epic.status} raw={epic.rawStatus} />
          </div>
          {!epic.tickets.length ? (
            <p className="muted">Nessun ticket in questo epic.</p>
          ) : (
            <EpicMatrix epic={epic} base={base} />
          )}
        </section>
      )}
    </>
  )
}

function EpicMatrix({ epic, base }: { epic: ReturnType<typeof useReady>['project']['initiatives'][number]['epics'][number]; base: string }) {
  const ids = [...new Set([...epic.requirements.map((r) => r.id), ...epic.tickets.flatMap((t) => t.covers)])].sort(byReq)
  return (
    <div className="table-wrap">
      <table className="matrix">
        <thead>
          <tr>
            <th className="left">Story</th>
            {ids.map((r) => {
              const req = epic.requirements.find((x) => x.id === r)
              return (
                <th key={r} title={req ? `${req.text}${req.refs.length ? ` (parent ${req.refs.join(', ')})` : ''}` : r}>
                  {r}
                  {req?.refs.length ? <div className="muted tiny">→{req.refs.join(',')}</div> : null}
                </th>
              )
            })}
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {epic.tickets.map((t) => (
            <Fragment key={t.key}>
              <tr>
                <td className="left"><Link to={ticketHref(base, t)}><span className="muted">#{t.id}</span> {t.title}</Link></td>
                {ids.map((r) => <td key={r} className={t.covers.includes(r) ? `hit st-bg-${t.status}` : ''}>{t.covers.includes(r) ? '●' : ''}</td>)}
                <td><StatusBadge status={t.status} raw={t.rawStatus} /></td>
              </tr>
            </Fragment>
          ))}
          <tr className="totals">
            <td className="left muted">Story per requisito</td>
            {ids.map((r) => {
              const n = epic.tickets.filter((t) => t.covers.includes(r)).length
              return <td key={r} className={n ? '' : 'uncovered'}>{n}</td>
            })}
            <td />
          </tr>
        </tbody>
      </table>
    </div>
  )
}

function byReq(a: string, b: string) {
  return (Number(a.replace(/\D/g, '')) || 0) - (Number(b.replace(/\D/g, '')) || 0)
}
