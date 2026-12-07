import { Fragment, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Epic, Initiative } from '@/entities/project'
import { StatusBadge, ticketHref } from '@/entities/project'
import { fileHref } from '@/shared/lib/router'
import { byRequirementNumber } from '@/entities/project'

/** Le due matrici storiche: requisiti × epic e requisiti dell'epic × story. */
export function Matrices({ init, base }: { init: Initiative; base: string }) {
  const [epicSlug, setEpicSlug] = useState<string>()
  const epic = init.epics.find((e) => e.slug === epicSlug) ?? init.epics.find((e) => e.status !== 'done') ?? init.epics[0]

  const reqIds = init.requirements.length ? init.requirements.map((r) => r.id) : [...new Set(init.epics.flatMap((e) => e.covers))].sort(byRequirementNumber)

  return (
    <>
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
                        <Cell epic={e} covered={e.covers.includes(r)} gap={n === 0} />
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
        <div className="legend small muted matrix-key" aria-label="Legenda">
          <span>– nessuno</span><span>○ epic non iniziato</span><span>◉ epic in corso</span><span>● epic fatto</span><span>! buco: nessun epic lo copre</span>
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

/** Cella requisito × epic: il simbolo dice lo stato dell'epic che lo copre; `!` segna il buco. Anche a parole per chi non vede i simboli. */
function Cell({ epic, covered, gap }: { epic: Epic; covered: boolean; gap: boolean }) {
  if (covered) {
    const done = epic.status === 'done'
    const active = epic.status === 'in-progress' || epic.status === 'review'
    return (
      <>
        <span aria-hidden="true">{done ? '●' : active ? '◉' : '○'}</span>
        <span className="sr-only">coperto, epic {done ? 'fatto' : active ? 'in corso' : 'non iniziato'}</span>
      </>
    )
  }
  if (gap) return <><span aria-hidden="true" className="matrix-gap">!</span><span className="sr-only">buco: nessun epic lo copre</span></>
  return <><span aria-hidden="true" className="muted">–</span><span className="sr-only">non coperto da questo epic</span></>
}

function EpicMatrix({ epic, base }: { epic: Epic; base: string }) {
  const ids = [...new Set([...epic.requirements.map((r) => r.id), ...epic.tickets.flatMap((t) => t.covers)])].sort(byRequirementNumber)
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
