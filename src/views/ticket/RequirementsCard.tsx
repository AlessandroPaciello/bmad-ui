import type { Epic, Initiative, Requirement, Ticket } from '../../lib/model'

const SUB_ID = /^(.+)\.[0-9]+$/

/** Requisiti coperti: testo del requisito dell'epic, requisito dell'initiative da cui deriva, scenari WHEN/THEN. */
export function RequirementsCard({ t, epic, init }: { t: Ticket; epic: Epic; init?: Initiative }) {
  if (!t.covers.length) return null
  const find = (c: string) => epic.requirements.find((r) => r.id === c) ?? epic.requirements.find((r) => r.id === SUB_ID.exec(c)?.[1])
  return (
    <section className="card" aria-labelledby="req-h">
      <h2 id="req-h" className="card-title">Requisiti coperti</h2>
      <ul className="plain-list req-list">
        {t.covers.map((c) => {
          const req = find(c)
          return (
            <li key={c}>
              <div><span className="chip">{c}</span> {req ? req.text : <span className="muted small">non definito nell'epic</span>}</div>
              {req && req.refs.map((ref) => {
                const parent = init?.requirements.find((r) => r.id === ref)
                return (
                  <div key={ref} className="small req-parent">
                    <span className="muted">dall'initiative</span> <span className="chip">{ref}</span> {parent ? <span className="muted">{parent.text}</span> : null}
                  </div>
                )
              })}
              {req && req.scenarios.length > 0 && <Scenarios req={req} />}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function Scenarios({ req }: { req: Requirement }) {
  const list = (
    <ul className="scenarios">
      {req.scenarios.map((s) => (
        <li key={s.title}>
          <strong>{s.title}</strong>
          {s.when && <div className="small"><span className="kw">WHEN</span> {s.when}</div>}
          {s.then && <div className="small"><span className="kw">THEN</span> {s.then}</div>}
        </li>
      ))}
    </ul>
  )
  if (req.scenarios.length <= 2) return list
  return (
    <details className="small">
      <summary>{req.scenarios.length} scenari</summary>
      {list}
    </details>
  )
}
