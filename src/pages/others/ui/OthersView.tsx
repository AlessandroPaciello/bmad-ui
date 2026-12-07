import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useReady } from '@/entities/project'
import { artifactGroups, buildSpecs, type ArtifactGroup, type SpecEntry } from '@/entities/project'
import { Empty, PageHeader } from '@/shared/ui'
import { fileHref, useBase } from '@/shared/lib/router'
import { DocRow } from '@/entities/project'

/**
 * Altri documenti: quello che non sta nel percorso di lettura. Review, forge e spike, brainstorming, archivio.
 * Le cartelle di forge, spike e brainstorming sono dell'intero output; review e archivio dell'initiative.
 */
export function OthersView() {
  const { project } = useReady()
  const base = useBase()
  const [initSlug, setInitSlug] = useState(project.initiatives[0]?.slug)
  const init = project.initiatives.find((i) => i.slug === initSlug)
  const view = useMemo(() => (init ? buildSpecs(init, project) : undefined), [init, project])
  const artifacts = useMemo(() => artifactGroups(project), [project])

  const reviews = view?.reviews ?? []
  const archive = view?.archive ?? []
  const forge = artifacts.filter((g) => g.kind === 'forge' || g.kind === 'spikes')
  const brainstorming = artifacts.filter((g) => g.kind === 'brainstorming')
  const empty = !reviews.length && !archive.length && !forge.length && !brainstorming.length

  const docs = (items: SpecEntry[]) => items.map((x) => <DocRow key={x.doc.path} doc={x.doc} summary={x.summary} base={base} />)

  return (
    <>
      <PageHeader title="Altri documenti" subtitle="Review, forge e spike, brainstorming e archivio: quello che non sta nel percorso di lettura">
        {project.initiatives.length > 1 && (
          <select value={initSlug} onChange={(e) => setInitSlug(e.target.value)} aria-label="Initiative">
            {project.initiatives.map((i) => <option key={i.slug} value={i.slug}>{i.title}</option>)}
          </select>
        )}
      </PageHeader>

      {empty && (
        <Empty>
          Nessun altro documento: niente review, forge, spike, brainstorming o archivio. <Link to={`${base}/reading`}>Apri il percorso di lettura</Link> o <Link to={`${base}/files`}>sfoglia i file</Link>.
        </Empty>
      )}

      <Group id="rev-h" title="Review" count={reviews.length}>{docs(reviews)}</Group>
      <Group id="forge-h" title="Forge e spike" count={forge.length}><Artifacts groups={forge} base={base} /></Group>
      <Group id="brain-h" title="Brainstorming" count={brainstorming.length}><Artifacts groups={brainstorming} base={base} /></Group>

      {archive.length > 0 && (
        <details className="card specs-archive">
          <summary>Archivio <span className="muted num">{archive.length}</span></summary>
          <p className="muted small">Documenti delle versioni precedenti: non fanno parte del contratto corrente.</p>
          {docs(archive)}
        </details>
      )}

      <p className="small"><Link to={`${base}/specs`}>Tutte le specifiche (contratto, architettura, UX) →</Link></p>
    </>
  )
}

/** Un gruppo si mostra solo se ha qualcosa dentro. */
function Group({ id, title, count, children }: { id: string; title: string; count: number; children: ReactNode }) {
  if (!count) return null
  return (
    <section className="card" aria-labelledby={id}>
      <h2 id={id} className="card-title">{title} <span className="muted num">{count}</span></h2>
      {children}
    </section>
  )
}

function Artifacts({ groups, base }: { groups: ArtifactGroup[]; base: string }) {
  return (
    <ul className="plain-list">
      {groups.map((g) => (
        <li key={g.folder} className="row wrap artifact-row">
          <span className="badge">{g.kind === 'spikes' ? 'Spike' : g.kind === 'forge' ? 'Forge' : 'Brainstorming'}</span>
          <Link to={fileHref(base, g.main.path)} className="grow" title={g.folder}>{g.title}</Link>
          <span className="muted small">{g.count} {g.count === 1 ? 'documento' : 'documenti'}</span>
          {g.date && <span className="muted small num">{g.date.slice(0, 10)}</span>}
        </li>
      ))}
    </ul>
  )
}
