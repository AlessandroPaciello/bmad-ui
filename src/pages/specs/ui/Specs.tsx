import { useMemo, useState } from 'react'
import { useReady } from '@/entities/project'
import type { DocKind } from '@/entities/project'
import { artifactGroups, buildSpecs, type SpecEntry } from '@/entities/project'
import { Badge, EmptyState, PageHeader, Stat } from '@/shared/ui'
import { useBase } from '@/shared/lib/router'
import { DocRow } from '@/entities/project'
import { Architecture } from './Architecture'
import { Artifacts } from './Artifacts'

export function Specs() {
  const { project } = useReady()
  const base = useBase()
  const [initSlug, setInitSlug] = useState(project.initiatives[0]?.slug)
  const init = project.initiatives.find((i) => i.slug === initSlug)
  const view = useMemo(() => (init ? buildSpecs(init, project) : undefined), [init, project])
  const artifacts = useMemo(() => artifactGroups(project), [project])

  const selector = project.initiatives.length > 1 && (
    <select value={initSlug} onChange={(e) => setInitSlug(e.target.value)} aria-label="Initiative">
      {project.initiatives.map((i) => <option key={i.slug} value={i.slug}>{i.title}</option>)}
    </select>
  )

  if (!init || !view) {
    return (
      <>
        <PageHeader title="Specifiche" subtitle="Contratto, architettura, UX e review per initiative" />
        <EmptyState title="Nessuna initiative trovata" exits={[{ label: 'Apri il percorso di lettura', to: `${base}/reading`, primary: true }, { label: 'Sfoglia i file', to: `${base}/files` }]}>
          Senza una initiative non ci sono contratto, architettura o UX da elencare.
        </EmptyState>
        <Artifacts groups={artifacts} base={base} />
      </>
    )
  }

  const decisions = view.architecture.reduce((n, a) => n + a.decisions.length, 0)
  const list = (items: SpecEntry[], empty: string, kind?: DocKind) =>
    items.length ? items.map((x) => <DocRow key={x.doc.path} doc={x.doc} summary={x.summary} base={base} kind={kind} />) : <p className="muted small">{empty}</p>

  return (
    <>
      <PageHeader title="Specifiche" subtitle={`${init.title} · contratto, architettura, UX e review`}>{selector}</PageHeader>

      <div className="stats">
        <Stat label="Contratto" value={view.core.length} sub={`${view.companions.length} companion`} />
        <Stat label="Architettura" value={view.architecture.length} sub={`${decisions} decisioni AD`} />
        <Stat label="UX" value={view.ux.length} />
        <Stat label="Review" value={view.reviews.length} />
      </div>

      <section className="card" aria-labelledby="contract-h">
        <div className="card-head">
          <h2 id="contract-h">Contratto</h2>
          <span className="muted small">{view.core.length} SPEC · {view.companions.length} companion</span>
        </div>
        {view.missing.length > 0 && (
          <div className="callout warning small">Fonti dichiarate ma non trovate: <code>{view.missing.join(', ')}</code></div>
        )}
        {view.core.length === 0 && (
          <div className="callout small">L'initiative non dichiara una SPEC leggibile in <code>sources</code>: restano le altre sezioni.</div>
        )}
        {view.core.map((x) => (
          <div key={x.doc.path} className="spec-core">
            <DocRow doc={x.doc} summary={x.summary} base={base} extra={<Badge tone="info">contratto canonico</Badge>} />
          </div>
        ))}
        {view.core.length > 0 && <h3>Companion</h3>}
        {view.core.length > 0 && list(view.companions, 'Nessun companion dichiarato.')}
      </section>

      <section aria-labelledby="arch-h">
        <h2 id="arch-h" className="section-title">Architettura e decisioni</h2>
        <Architecture entries={view.architecture} base={base} />
      </section>

      <div className="grid-2 specs-two">
        <section className="card" aria-labelledby="ux-h">
          <h2 id="ux-h">UX</h2>
          {list(view.ux, 'Nessun documento UX sotto questa initiative.')}
        </section>
        <section className="card" aria-labelledby="rev-h">
          <h2 id="rev-h">Review e validazione</h2>
          {list(view.reviews, 'Nessuna review sotto questa initiative.', 'review')}
        </section>
      </div>

      {view.archive.length > 0 && (
        <details className="card specs-archive">
          <summary>Archivio storico ({view.archive.length})</summary>
          <p className="muted small">Documenti delle versioni precedenti: non fanno parte del contratto corrente.</p>
          {list(view.archive, '')}
        </details>
      )}

      <Artifacts groups={artifacts} base={base} />
    </>
  )
}
