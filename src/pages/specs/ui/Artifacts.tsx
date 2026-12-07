import { Link } from 'react-router-dom'
import type { ArtifactGroup, ArtifactKind } from '@/entities/project'
import { fileHref } from '@/shared/lib/router'

const LABEL: Record<ArtifactKind, string> = { forge: 'Forge', spikes: 'Spike', brainstorming: 'Brainstorming' }

/** Forge, spike e brainstorming: trasversali alle initiative, un elenco chiuso per tipo. */
export function Artifacts({ groups, base }: { groups: ArtifactGroup[]; base: string }) {
  const kinds = (Object.keys(LABEL) as ArtifactKind[]).filter((k) => groups.some((g) => g.kind === k))
  return (
    <section className="card" aria-labelledby="artifacts-h">
      <h2 id="artifacts-h">Forge, spike e brainstorming</h2>
      {!kinds.length && <p className="muted small">Nessuna cartella di forge, spike o brainstorming nell'output.</p>}
      {kinds.map((k) => {
        const items = groups.filter((g) => g.kind === k)
        return (
          <details key={k} className="artifact-group">
            <summary>{LABEL[k]} ({items.length})</summary>
            <ul className="plain-list">
              {items.map((g) => (
                <li key={g.folder} className="row wrap artifact-row">
                  <Link to={fileHref(base, g.main.path)} className="grow" title={g.folder}>{g.title}</Link>
                  <span className="muted small">{g.count} {g.count === 1 ? 'documento' : 'documenti'}</span>
                  {g.date && <span className="muted small num">{g.date.slice(0, 10)}</span>}
                </li>
              ))}
            </ul>
          </details>
        )
      })}
    </section>
  )
}
