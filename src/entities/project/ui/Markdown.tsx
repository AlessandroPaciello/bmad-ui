import { useEffect, useMemo, useState } from 'react'
import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Link } from 'react-router-dom'
import { useReady } from '../model/store'
import { dirname } from '../model/project'
import { fileHref, useBase } from '@/shared/lib/router'
import { withTerms } from './Glossary'

/** Risolve un percorso relativo rispetto alla cartella del documento. */
export function resolvePath(fromDir: string, href: string): string {
  const clean = decodeURIComponent(href.split('#')[0].split('?')[0])
  if (/^_bmad/.test(clean) || clean.startsWith('/')) return clean.replace(/^\/+/, '').replace(/^\{project-root\}\//, '')
  const parts = fromDir ? fromDir.split('/') : []
  for (const seg of clean.split('/')) {
    if (seg === '..') parts.pop()
    else if (seg && seg !== '.') parts.push(seg)
  }
  return parts.join('/')
}

/** I tag custom di BMAD (es. <frozen-after-approval>) diventano note leggibili invece di sparire. */
function preprocess(md: string) {
  return md
    .replace(/<frozen-after-approval(?:\s+reason="([^"]*)")?\s*>/g, (_, r) => `\n> 🔒 **Sezione congelata dopo l'approvazione**${r ? ` — _${r}_` : ''}\n`)
    .replace(/<\/frozen-after-approval>/g, '\n')
}

/** `glossary`: evidenzia i termini BMAD, con la spiegazione a richiesta (Percorso di lettura). */
export function Markdown({ text, path, glossary }: { text: string; path: string; glossary?: boolean }) {
  const { project } = useReady()
  const base = useBase()
  const dir = dirname(path)
  const known = useMemo(() => new Set(project.files.map((f) => f.path)), [project.files])

  const components: Components = useMemo(
    () => ({
      a({ href, children }) {
        if (!href) return <span>{children}</span>
        if (/^(https?:|mailto:)/.test(href)) return <a href={href} target="_blank" rel="noreferrer">{children}</a>
        if (href.startsWith('#')) return <a href={undefined}>{children}</a>
        const target = resolvePath(dir, href)
        if (known.has(target)) return <Link to={fileHref(base, target)}>{children}</Link>
        return <span className="dead-link" title={`File non trovato: ${target}`}>{children}</span>
      },
      img({ src, alt }) {
        if (typeof src !== 'string') return null
        if (/^(https?:|data:)/.test(src)) return <img src={src} alt={alt ?? ''} loading="lazy" />
        return <RepoImage path={resolvePath(dir, src)} alt={alt ?? ''} />
      },
      code({ className, children }) {
        const s = String(children)
        if (!className && known.has(s.replace(/^\{project-root\}\//, ''))) {
          return <Link to={fileHref(base, s.replace(/^\{project-root\}\//, ''))}><code>{children}</code></Link>
        }
        return <code className={className}>{children}</code>
      },
      table({ children }) {
        return <div className="table-wrap"><table>{children}</table></div>
      },
      ...(glossary
        ? {
            p({ children }) {
              return <p>{withTerms(children)}</p>
            },
            li({ children }) {
              return <li>{withTerms(children)}</li>
            },
          }
        : {}),
    }),
    [dir, known, base, glossary],
  )

  return (
    <div className="markdown">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {preprocess(text)}
      </ReactMarkdown>
    </div>
  )
}

export function RepoImage({ path, alt }: { path: string; alt: string }) {
  const { source, repo, token } = useReady()
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!token) {
      setUrl(source.rawUrl(repo.commitSha, path))
      return
    }
    let obj: string | undefined
    source.fetchBlob(repo.commitSha, path).then((b) => setUrl((obj = URL.createObjectURL(b)))).catch(() => setUrl(undefined))
    return () => {
      if (obj) URL.revokeObjectURL(obj)
    }
  }, [path, source, repo.commitSha, token])
  return url ? <img src={url} alt={alt} loading="lazy" /> : <span className="muted small">[{alt || path}]</span>
}
