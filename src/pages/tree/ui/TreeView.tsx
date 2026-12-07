import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useReady } from '@/entities/project'
import { epicProgress, type Initiative } from '@/entities/project'
import { EpicTabs } from '@/entities/project'
import { DocLink, StatusBadge, TicketLine } from '@/entities/project'
import { EmptyState, PageHeader, Progress } from '@/shared/ui'
import { fileHref, useBase } from '@/shared/lib/router'

export function TreeView() {
  const { project } = useReady()
  const base = useBase()
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const [hideDone, setHideDone] = useState(false)
  const toggle = (k: string) => setOpen((o) => ({ ...o, [k]: !o[k] }))
  const all = (v: boolean) => setOpen(Object.fromEntries(project.initiatives.flatMap((i) => i.epics.map((e) => [e.slug, v]))))

  if (!project.initiatives.length) {
    return (
      <>
        <EpicTabs />
        <EmptyState title="Nessuna initiative trovata" exits={[{ label: 'Apri il percorso di lettura', to: `${base}/reading`, primary: true }, { label: 'Sfoglia i file', to: `${base}/files` }]}>
          Senza una initiative non ci sono epic da mostrare: il viewer cerca file markdown con <code>type: initiative</code> in <code>{project.outputFolder}</code>.
        </EmptyState>
      </>
    )
  }

  return (
    <>
      <EpicTabs />
      <PageHeader title="Struttura" subtitle="Initiative → epic → story, nell'ordine di build di tickets.toml">
        <label className="check"><input type="checkbox" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} /> Nascondi completati</label>
        <button className="ghost small" onClick={() => all(true)}>Espandi tutto</button>
        <button className="ghost small" onClick={() => all(false)}>Comprimi</button>
      </PageHeader>
      {project.initiatives.map((i) => (
        <section key={i.slug} className="tree">
          <div className="tree-node level-0">
            <span className="node-icon">◉</span>
            <Link to={fileHref(base, i.doc.path)} className="grow"><strong>{i.title}</strong></Link>
            <StatusBadge status={i.status} raw={i.rawStatus} />
          </div>
          <Companions i={i} base={base} />
          {i.epics.map((e) => {
            const p = epicProgress(e)
            const isOpen = open[e.slug] ?? e.status === 'in-progress'
            const tickets = hideDone ? e.tickets.filter((t) => t.status !== 'done') : e.tickets
            if (hideDone && e.status === 'done' && !tickets.length) return null
            return (
              <div key={e.slug} className="tree-epic">
                <button className="tree-node level-1" onClick={() => toggle(e.slug)} aria-expanded={isOpen}>
                  <span className="caret">{isOpen ? '▾' : '▸'}</span>
                  <span className="muted num">E{e.id ?? e.order + 1}</span>
                  <span className="grow ellipsis left">{e.title}</span>
                  {e.covers.map((c) => <span key={c} className="chip">{c}</span>)}
                  <StatusBadge status={e.status} raw={e.rawStatus} />
                  <Progress value={p.done} total={p.total} />
                </button>
                {isOpen && (
                  <div className="tree-children">
                    {e.description && <p className="muted small epic-desc">{e.description}</p>}
                    <div className="row wrap small">
                      {e.doc && <DocLink doc={e.doc} base={base} />}
                      {e.retrospective && <DocLink doc={e.retrospective} base={base} />}
                    </div>
                    {tickets.map((t) => <TicketLine key={t.key} t={t} base={base} />)}
                    {!tickets.length && <p className="muted small">Nessun ticket.</p>}
                  </div>
                )}
              </div>
            )
          })}
        </section>
      ))}
    </>
  )
}

function Companions({ i, base }: { i: Initiative; base: string }) {
  const { project } = useReady()
  const paths = [...new Set([...(i.doc.frontmatter.sources as string[] | undefined ?? []), ...(i.doc.frontmatter.companions as string[] | undefined ?? [])])]
  const docs = paths.map((p) => project.docs.get(String(p))).filter((d) => !!d)
  if (!docs.length) return null
  return (
    <div className="companions">
      <span className="muted small">Fonti e companion:</span>
      {docs.map((d) => <DocLink key={d.path} doc={d} base={base} />)}
    </div>
  )
}
