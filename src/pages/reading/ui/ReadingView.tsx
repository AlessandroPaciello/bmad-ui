import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useReady } from '@/entities/project'
import { useRead } from '../model/read-state'
import { epicProgress } from '@/entities/project'
import { firstToRead, readingPath, type ReadingStep } from '../model/reading'
import { DocView } from '@/widgets/doc-viewer'
import { PageHeader, Progress } from '@/shared/ui'
import { StatusBadge, TicketLine } from '@/entities/project'
import { fileHref, useBase } from '@/shared/lib/router'

/**
 * Percorso di lettura: spec → architettura → UX → cosa si sta facendo ora. Un ordine guidato per capire
 * cosa si costruisce, senza dover sapere dove sta ogni documento. I passi letti si ricordano in questo browser.
 */
export function ReadingView() {
  const { project } = useReady()
  const base = useBase()
  const { owner = '', repo = '', step: stepParam } = useParams()
  const [initSlug, setInitSlug] = useState(project.initiatives[0]?.slug)
  const init = project.initiatives.find((i) => i.slug === initSlug)
  const steps = useMemo(() => readingPath(project, init), [project, init])
  const { read, setRead } = useRead(owner, repo)

  const key = (s: ReadingStep) => `${init?.slug ?? '-'}:${s.id}`
  const readIds = new Set(steps.filter((s) => read.has(key(s))).map((s) => s.id))
  const current = steps.find((s) => String(s.n) === stepParam) ?? firstToRead(steps, readIds)
  const next = steps[current.n]
  const prev = steps[current.n - 2]
  const isRead = readIds.has(current.id)
  const stepHref = (s: ReadingStep) => `${base}/reading/${s.n}`

  return (
    <>
      <PageHeader title="Percorso di lettura" subtitle="Dalla specifica a cosa si sta facendo ora, in quattro passi">
        {project.initiatives.length > 1 && (
          <select value={initSlug} onChange={(e) => setInitSlug(e.target.value)} aria-label="Initiative">
            {project.initiatives.map((i) => <option key={i.slug} value={i.slug}>{i.title}</option>)}
          </select>
        )}
        <span className="muted small" role="status">{readIds.size} di {steps.length} letti</span>
      </PageHeader>

      <div className="reading">
        <nav aria-label="Passi del percorso">
          <ol className="reading-steps">
            {steps.map((s) => {
              const done = readIds.has(s.id)
              const status = !s.available ? 'non disponibile' : done ? 'letto' : 'da leggere'
              return (
                <li key={s.id}>
                  <Link to={stepHref(s)} className={s.id === current.id ? 'active' : undefined} aria-current={s.id === current.id ? 'step' : undefined}>
                    <span className={`step-no ${done ? 'done' : ''} ${s.available ? '' : 'missing'}`} aria-hidden="true">{!s.available ? '✕' : done ? '✓' : s.n}</span>
                    <span className="grow">
                      <strong>{s.title}</strong>
                      <span className="muted small reading-meta">{s.what}{s.minutes ? ` · ${s.minutes} min` : ''} · {status}</span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ol>
          <p className="small"><Link to={`${base}/specs`}>Tutti i documenti di specifica →</Link></p>
        </nav>

        <section className="reading-main" aria-labelledby="step-h" key={`${init?.slug}:${current.id}`}>
          <p className="muted small">PASSO {current.n} DI {steps.length}</p>
          <h2 id="step-h">{current.title}</h2>

          {!current.available ? (
            <div className="empty" role="status">
              <p><strong>Documento non disponibile in questo branch.</strong></p>
              <p className="muted">{current.what}: non c'è niente da leggere per questo passo{init ? '' : ', perché non c\'è nessuna initiative'}. Passa al passo successivo.</p>
              <div className="row wrap">
                {next ? <Link className="button" to={stepHref(next)}>Vai al passo {next.n} →</Link> : <Link className="button" to={base}>Torna alla Situazione</Link>}
                <Link className="button ghost" to={`${base}/files`}>Sfoglia i file</Link>
              </div>
            </div>
          ) : current.docs.length > 0 ? (
            <Docs step={current} />
          ) : (
            <Now step={current} base={base} />
          )}

          {current.available && (
            <div className="row wrap reading-nav">
              {prev && <Link className="button ghost" to={stepHref(prev)}>← {prev.title}</Link>}
              <span className="grow" />
              <button className="ghost" aria-pressed={isRead} onClick={() => setRead(key(current), !isRead)}>{isRead ? '✓ Letto' : 'Segna come letto'}</button>
              {next && <Link className="button" to={stepHref(next)} onClick={() => setRead(key(current), true)}>Avanti: {next.title} →</Link>}
            </div>
          )}
        </section>
      </div>
    </>
  )
}

/** Uno o più documenti del passo; con più documenti si sceglie con i tab. */
function Docs({ step }: { step: ReadingStep }) {
  const [i, setI] = useState(0)
  const { source, repo } = useReady()
  const doc = step.docs[Math.min(i, step.docs.length - 1)]
  const gh = <a className="muted small" href={source.webUrl(repo.ref, doc.path)} target="_blank" rel="noreferrer">Apri su GitHub ↗</a>
  return (
    <>
      {step.docs.length > 1 && (
        <div className="segmented" role="group" aria-label="Documento">
          {step.docs.map((d, k) => <button key={d.path} aria-pressed={k === i} onClick={() => setI(k)}>{d.title}</button>)}
        </div>
      )}
      <DocView doc={doc} actions={gh} glossary frontmatter="closed" />
    </>
  )
}

/** L'ultimo passo non è un documento: sono gli epic in corso e le loro story aperte. */
function Now({ step, base }: { step: ReadingStep; base: string }) {
  const { project } = useReady()
  const epics = project.initiatives.flatMap((i) => i.epics)
  return (
    <>
      {step.epics.map((e) => {
        const p = epicProgress(e)
        const open = e.tickets.filter((t) => t.status === 'in-progress' || t.status === 'review')
        return (
          <article key={e.slug} className="card">
            <div className="card-head">
              <h3>{e.doc ? <Link to={fileHref(base, e.doc.path)}>{e.title}</Link> : e.title}</h3>
              <StatusBadge status={e.status} raw={e.rawStatus} />
            </div>
            <Progress value={p.done} total={p.total} />
            {open.length > 0 ? open.slice(0, 5).map((t) => <TicketLine key={t.key} t={t} base={base} showEpic={false} epics={epics} />) : <p className="muted small">Nessuna story in corso in questo epic.</p>}
          </article>
        )
      })}
      <p><Link to={`${base}/tree`}>Tutti gli epic →</Link></p>
    </>
  )
}

