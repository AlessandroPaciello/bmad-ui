import { Link, useParams } from 'react-router-dom'
import { useReady } from '../state'
import { Empty, PageHeader, useBase } from '../components/ui'
import { useVisit } from '../visits'
import { Measures } from './situation/Measures'
import { Changes } from './situation/Changes'
import { Attention } from './situation/Attention'

/**
 * Situazione: a che punto siamo. Tre misure (epic, milestone, requisiti), cosa è cambiato dall'ultima visita
 * e cosa richiede attenzione. Ogni misura apre il suo dettaglio.
 */
export function Situation() {
  const { project, issues } = useReady()
  const base = useBase()
  const { owner = '', repo = '' } = useParams()
  const visit = useVisit(owner, repo)

  return (
    <>
      <PageHeader title="Situazione" subtitle={`${project.projectName ?? 'Progetto'} · cartella di output ${project.outputFolder}`} />

      {project.warnings.length > 0 && (
        <details className="callout warning">
          <summary>{project.warnings.length} avvisi durante la lettura</summary>
          <ul>{project.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
        </details>
      )}

      {project.initiatives.length === 0 && (
        <Empty>
          Nessuna initiative trovata in <code>{project.outputFolder}</code>. Il viewer cerca file markdown con <code>type: initiative</code> nel frontmatter;
          intanto puoi navigare i <Link to={`${base}/files`}>documenti</Link> o leggere le <Link to={`${base}/specs`}>specifiche</Link>.
        </Empty>
      )}

      <Measures project={project} issues={issues} base={base} />
      <div className="situation-cols">
        <Changes project={project} issues={issues} base={base} prev={visit.prev} now={visit.now} />
        <Attention project={project} issues={issues} base={base} />
      </div>
    </>
  )
}
