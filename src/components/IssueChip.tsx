import type { GhIssue } from '../lib/issues'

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

/** Valore di una differenza: i riferimenti `#n` diventano chip di issue, il resto resta testo. */
export function DriftValue({ value, repo }: { value: string; repo: string }) {
  if (!/^#\d+(, #\d+)*$/.test(value)) return <span>{value}</span>
  return (
    <span className="drift-issues">
      {value.split(', ').map((v) => <IssueChip key={v} number={Number(v.slice(1))} repo={repo} />)}
    </span>
  )
}
