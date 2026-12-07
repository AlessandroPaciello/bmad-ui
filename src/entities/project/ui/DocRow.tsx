import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Doc, DocKind } from '../model/project'
import { Markdown } from './Markdown'
import { KindBadge } from './badges'
import { fileHref } from '@/shared/lib/router'

/** Riga di un documento: tipo, titolo con link, data e sintesi facoltativa. */
export function DocRow({ doc, summary, base, extra, kind }: { doc: Doc; summary?: string; base: string; extra?: ReactNode; kind?: DocKind }) {
  return (
    <div className="doc-row">
      <div className="row wrap doc-row-head">
        <KindBadge kind={kind ?? doc.kind} />
        <Link to={fileHref(base, doc.path)} className="doc-row-title" title={doc.path}>{doc.title}</Link>
        {extra}
        <span className="grow" />
        {doc.date && <span className="muted small num">{doc.date.slice(0, 10)}</span>}
      </div>
      {summary && (
        <div className="doc-row-summary small muted">
          <Markdown text={summary} path={doc.path} />
        </div>
      )}
    </div>
  )
}
