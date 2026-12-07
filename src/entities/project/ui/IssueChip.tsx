import type { Drift, GhIssue } from '../model/issues'
import { normalizeStatus, STATUS_LABEL } from '../model/status'

/**
 * Numero di una issue GitHub. È l'unico modo in cui l'app mostra una issue, per non confonderla
 * con il numero di un ticket (`#41`): sempre "issue 128", con lo stato aperta/chiusa quando è noto.
 */
export function IssueChip({ number, repo, issue }: { number: number; repo: string; issue?: GhIssue }) {
  const state = issue ? (issue.state === 'OPEN' ? 'aperta' : 'chiusa') : undefined
  return (
    <a
      className={`issue-chip ${issue ? `issue-${issue.state.toLowerCase()}` : ''}`}
      href={issue?.url ?? `https://github.com/${repo}/issues/${number}`}
      target="_blank"
      rel="noreferrer"
      aria-label={`issue ${number}${state ? `, ${state}` : ''} (apre GitHub)`}
      title={issue ? `${issue.title}${state ? ` — ${state}` : ''}` : undefined}
    >
      issue {number}
    </a>
  )
}

/** Valore di una differenza: stati con le etichette dell'app (grezzo nel title), hitl come sì/no, `#n` come chip di issue. */
export function DriftValue({ kind, value, repo }: { kind: Drift['kind']; value: string; repo: string }) {
  if ((kind === 'status' || kind === 'mirror') && value !== '—') return <span title={value}>{STATUS_LABEL[normalizeStatus(value)]}</span>
  if (kind === 'hitl') return <span>{value === 'true' ? 'sì' : 'no'}</span>
  if (!/^#\d+(, #\d+)*$/.test(value)) return <span>{value}</span>
  return (
    <span className="drift-issues">
      {value.split(', ').map((v) => <IssueChip key={v} number={Number(v.slice(1))} repo={repo} />)}
    </span>
  )
}

/** Elenco delle differenze tra file e GitHub: etichetta, valore nei file → su GitHub, spiegazione. */
export function DriftList({ drifts, repo, info }: { drifts: Drift[]; repo: string; info: Record<Drift['kind'], { label: string; explain: string }> }) {
  return (
    <dl className="drift-list">
      {drifts.map((d) => (
        <div key={d.kind} className="drift-item">
          <dt>{info[d.kind].label}</dt>
          <dd>
            <span className="drift-values">
              <span className="muted small">file</span> <DriftValue kind={d.kind} value={d.local} repo={repo} />
              <span aria-hidden="true"> → </span>
              <span className="muted small">GitHub</span> <DriftValue kind={d.kind} value={d.github} repo={repo} />
            </span>
            <span className="muted small drift-explain">{info[d.kind].explain}</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}
