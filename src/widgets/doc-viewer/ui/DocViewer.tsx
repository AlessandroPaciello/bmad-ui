import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useReady } from '@/entities/project'
import type { Doc } from '@/entities/project'
import { Markdown, RepoImage, resolvePath } from '@/entities/project'
import { dirname } from '@/entities/project'
import { EmptyState } from '@/shared/ui'
import { KindBadge } from '@/entities/project'
import { fileHref, useBase } from '@/shared/lib/router'

const IMG = /\.(png|jpe?g|gif|webp|svg)$/i

/** Mostra qualsiasi file del repo: markdown (con frontmatter), immagini, HTML in sandbox, testo. */
export function FileViewer({ path }: { path: string }) {
  const { project, source, repo } = useReady()
  const base = useBase()
  const doc = project.docs.get(path)
  const entry = project.files.find((f) => f.path === path)
  const [text, setText] = useState<string>()
  const [err, setErr] = useState<string>()

  const needsFetch = !doc && entry && !IMG.test(path)
  useEffect(() => {
    setText(undefined)
    setErr(undefined)
    if (!needsFetch) return
    if (entry!.size > 2_000_000) {
      setErr('File troppo grande per l’anteprima.')
      return
    }
    source
      .fetchBlob(repo.commitSha, path)
      .then((b) => b.text())
      .then(setText)
      .catch((e) => setErr(e instanceof Error ? e.message : String(e)))
  }, [path, needsFetch, entry, source, repo.commitSha])

  const gh = (
    <a className="muted small" href={source.webUrl(repo.ref, path)} target="_blank" rel="noreferrer">
      Apri su GitHub ↗
    </a>
  )

  if (!entry) {
    return (
      <EmptyState title="File non trovato" exits={[{ label: 'Torna ai file', to: `${base}/files`, primary: true }, { label: 'Apri il percorso di lettura', to: `${base}/reading` }]}>
        Non c'è <code>{path}</code> in questo branch: può essere stato spostato o rinominato.
      </EmptyState>
    )
  }
  if (doc) return <DocView doc={doc} actions={gh} />

  const name = path.split('/').pop()!
  return (
    <article className="doc">
      <header className="doc-head">
        <h1>{name}</h1>
        <div className="row small"><code className="muted">{path}</code>{gh}</div>
      </header>
      {IMG.test(path) ? (
        <div className="image-view"><RepoImage path={path} alt={name} /></div>
      ) : err ? (
        <p className="error-text">{err}</p>
      ) : text === undefined ? (
        <p className="muted">Caricamento…</p>
      ) : /\.html?$/i.test(path) ? (
        <HtmlPreview html={text} />
      ) : (
        <pre className="code">{text}</pre>
      )}
    </article>
  )
}

function HtmlPreview({ html }: { html: string }) {
  const [mode, setMode] = useState<'preview' | 'source'>('preview')
  return (
    <>
      <div className="segmented">
        <button aria-pressed={mode === 'preview'} onClick={() => setMode('preview')}>Anteprima</button>
        <button aria-pressed={mode === 'source'} onClick={() => setMode('source')}>Sorgente</button>
      </div>
      {mode === 'preview' ? (
        // Niente allow-same-origin: gli script della pagina non possono leggere token o storage dell'app.
        <iframe className="html-preview" sandbox="allow-scripts" srcDoc={html} title="Anteprima HTML" />
      ) : (
        <pre className="code">{html}</pre>
      )}
    </>
  )
}

const LINK_KEYS = new Set(['sources', 'companions', 'context', 'inputDocuments', 'supersedes', 'superseded_by', 'binds'])

/** `glossary`: spiegazioni a richiesta sui termini BMAD. `frontmatter`: 'closed' lo tiene chiuso (di default è aperto, tranne nei plan). */
export function DocView({ doc, actions, hideTitle, glossary, frontmatter }: { doc: Doc; actions?: ReactNode; hideTitle?: boolean; glossary?: boolean; frontmatter?: 'closed' }) {
  const { project } = useReady()
  const base = useBase()
  const isMd = /\.(md|markdown)$/i.test(doc.path)
  const known = useMemo(() => new Set(project.files.map((f) => f.path)), [project.files])
  const fm = Object.entries(doc.frontmatter)

  const renderValue = (k: string, v: unknown): ReactNode => {
    const list = Array.isArray(v) ? v : [v]
    if (LINK_KEYS.has(k) || list.some((x) => typeof x === 'string' && project.docs.has(x))) {
      return (
        <div className="fm-links">
          {list.map((x, i) => {
            const s = String(x)
            const direct = s.replace(/^\{project-root\}\//, '')
            const target = known.has(direct) ? direct : resolvePath(dirname(doc.path), s)
            return known.has(target) ? (
              <Link key={i} to={fileHref(base, target)}>{project.docs.get(target)?.title ?? target}</Link>
            ) : (
              <span key={i}>{s}</span>
            )
          })}
        </div>
      )
    }
    if (typeof v === 'string' && /^https?:\/\//.test(v)) return <a href={v} target="_blank" rel="noreferrer">{v}</a>
    if (v instanceof Date) return v.toISOString().slice(0, 16).replace('T', ' ')
    if (Array.isArray(v)) return v.map((x, i) => <span key={i} className="chip">{typeof x === 'object' ? JSON.stringify(x) : String(x)}</span>)
    if (v && typeof v === 'object') return <code className="small">{JSON.stringify(v)}</code>
    return String(v)
  }

  return (
    <article className="doc">
      {!hideTitle && (
        <header className="doc-head">
          <div className="row"><KindBadge kind={doc.kind} /><h1>{doc.title}</h1></div>
          <div className="row small"><code className="muted">{doc.path}</code>{actions}</div>
        </header>
      )}
      {fm.length > 0 && (
        <details className="frontmatter" open={doc.kind !== 'plan' && frontmatter !== 'closed'}>
          <summary>Frontmatter</summary>
          <dl>
            {fm.map(([k, v]) => (
              <div key={k} className="fm-row"><dt>{k}</dt><dd>{renderValue(k, v)}</dd></div>
            ))}
          </dl>
        </details>
      )}
      {isMd ? <Markdown text={doc.body} path={doc.path} glossary={glossary} /> : <pre className="code">{doc.body}</pre>}
    </article>
  )
}
