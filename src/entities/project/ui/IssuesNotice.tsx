import { Link } from 'react-router-dom'
import type { IssuesState } from '../model/store'

/** Perché le issue non sono (ancora) disponibili. Niente se sono pronte. */
export function IssuesNotice({ issues }: { issues: IssuesState }) {
  switch (issues.kind) {
    case 'idle':
    case 'ready':
      return null
    case 'off':
      return <p className="muted small issues-line">Issue GitHub non lette: lo store dei ticket è «{issues.store}».</p>
    case 'no-token':
      return (
        <p className="muted small issues-line">
          Lo store dei ticket è GitHub: per confrontare le issue con i file serve un <Link to="/">token</Link> con permesso Issues: read-only.
        </p>
      )
    case 'loading':
      return <p className="muted small issues-line" role="status">Lettura delle issue GitHub…</p>
    case 'error':
      return <div className="callout warning small issues-line" role="alert">{issues.message}</div>
  }
}
