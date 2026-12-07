import { Link } from 'react-router-dom'
import type { ReadFirstItem } from '@/entities/project'
import { KindBadge } from '@/entities/project'
import { fileHref } from '@/shared/lib/router'

/** Documenti da leggere prima di iniziare: la SPEC e l'architettura dell'epic. Niente se non ce ne sono. */
export function ReadFirst({ items, base }: { items: ReadFirstItem[]; base: string }) {
  if (!items.length) return null
  return (
    <section className="card" aria-labelledby="read-h">
      <h2 id="read-h" className="card-title">Da leggere prima</h2>
      <ul className="plain-list">
        {items.map((i) => (
          <li key={i.doc.path} className="row wrap">
            <KindBadge kind={i.doc.kind} />
            <Link to={fileHref(base, i.doc.path)} title={i.doc.path}>{i.doc.title}</Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
