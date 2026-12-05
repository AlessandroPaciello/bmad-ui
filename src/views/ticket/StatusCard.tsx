import type { Ticket, Conflict } from '../../lib/model'
import { DRIFT_INFO, statusSources, type IssueMatch, type StatusSource } from '../../lib/issues'
import { DriftList } from '../../components/IssueChip'
import { StatusBadge } from '../../components/ui'

const SOURCE_LABEL: Record<StatusSource['source'], string> = { plan: 'Plan', story: 'Story', mirror: 'Mirror', github: 'Issue GitHub' }
const FIELD_LABEL: Record<Conflict['field'], string> = { title: 'Titolo', risk: 'Rischio', hitl: 'HITL', covers: 'Requisiti (covers)', after: 'Dipendenze (after)' }

/** Stato secondo ogni fonte, differenze con GitHub e conflitti tra tickets.toml e story. */
export function StatusCard({ t, match, repo }: { t: Ticket; match?: IssueMatch; repo?: string }) {
  const sources = statusSources(t, match)
  return (
    <section className="card" aria-labelledby="status-h">
      <h2 id="status-h" className="card-title">Stato</h2>
      {sources.length ? (
        <table className="status-sources">
          <tbody>
            {sources.map((s) => (
              <tr key={s.source}>
                <th scope="row" title={s.source === 'mirror' ? 'tracker_status: stato scritto su GitHub dal tracker' : undefined}>{SOURCE_LABEL[s.source]}</th>
                <td><StatusBadge status={s.group} raw={s.raw} /></td>
                <td><code className="muted small">{s.raw}</code></td>
                <td className="small">{s.effective && <strong>usato dall'app</strong>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="muted small">Nessuno stato nel plan, nella story o su GitHub: il ticket è in backlog.</p>
      )}
      {match && match.drifts.length > 0 && repo && (
        <>
          <h3>Differenze con GitHub</h3>
          <DriftList drifts={match.drifts} repo={repo} info={DRIFT_INFO} />
        </>
      )}
      {t.conflicts.length > 0 && (
        <div className="callout warning small conflicts" role="note">
          <strong>tickets.toml e story non coincidono</strong> — l'app usa il valore di tickets.toml.
          <ul>
            {t.conflicts.map((c) => (
              <li key={c.field}>{FIELD_LABEL[c.field]}: tickets.toml <code>{c.toml}</code> · story <code>{c.file}</code></li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
