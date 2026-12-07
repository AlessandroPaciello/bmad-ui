import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useReady } from '@/entities/project'
import { FileViewer } from '@/widgets/doc-viewer'
import { fileHref, useBase } from '@/shared/lib/router'
import type { FileEntry } from '@/entities/project'

interface Dir {
  name: string
  path: string
  dirs: Map<string, Dir>
  files: FileEntry[]
}

function buildTree(files: FileEntry[], root: string): Dir {
  const top: Dir = { name: root, path: root, dirs: new Map(), files: [] }
  for (const f of files) {
    if (!f.path.startsWith(root + '/')) continue
    const parts = f.path.slice(root.length + 1).split('/')
    let cur = top
    for (const p of parts.slice(0, -1)) {
      if (!cur.dirs.has(p)) cur.dirs.set(p, { name: p, path: `${cur.path}/${p}`, dirs: new Map(), files: [] })
      cur = cur.dirs.get(p)!
    }
    cur.files.push(f)
  }
  return top
}

export function Files() {
  const { project } = useReady()
  const base = useBase()
  const splat = useParams()['*'] ?? ''
  const path = splat.split('/').map(decodeURIComponent).join('/')
  const [filter, setFilter] = useState('')
  const tree = useMemo(() => buildTree(project.files, project.outputFolder), [project])
  const bmadTree = useMemo(() => buildTree(project.files.filter((f) => !/\/(scripts|tests?)\//.test(f.path)), '_bmad'), [project])

  const matches = filter.trim().length > 1
    ? project.files.filter((f) => (f.path.startsWith(project.outputFolder + '/') || f.path.startsWith('_bmad/')) && f.path.toLowerCase().includes(filter.toLowerCase())).slice(0, 200)
    : null

  return (
    <div className="files">
      <aside className="file-tree">
        <input className="small-input" placeholder="Filtra file…" value={filter} onChange={(e) => setFilter(e.target.value)} />
        {matches ? (
          <ul>
            {matches.map((f) => (
              <li key={f.path}>
                <Link to={fileHref(base, f.path)} className={f.path === path ? 'active' : ''} title={f.path}>{f.path.split('/').pop()}</Link>
                <div className="muted tiny ellipsis">{f.path}</div>
              </li>
            ))}
          </ul>
        ) : (
          <>
            <DirNode dir={tree} base={base} current={path} depth={0} />
            {bmadTree.files.length + bmadTree.dirs.size > 0 && <DirNode dir={bmadTree} base={base} current={path} depth={0} collapsed />}
          </>
        )}
      </aside>
      <section className="file-view">
        {path ? <FileViewer path={path} /> : <p className="muted">Seleziona un file dall’albero.</p>}
      </section>
    </div>
  )
}

function DirNode({ dir, base, current, depth, collapsed }: { dir: Dir; base: string; current: string; depth: number; collapsed?: boolean }) {
  const { project } = useReady()
  const [open, setOpen] = useState(!collapsed && (depth < 1 || current.startsWith(dir.path + '/')))
  const dirs = [...dir.dirs.values()].sort((a, b) => a.name.localeCompare(b.name))
  const files = [...dir.files].sort((a, b) => a.path.localeCompare(b.path))
  return (
    <div className="dir">
      <button className="dir-name" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="caret">{open ? '▾' : '▸'}</span> {dir.name}
      </button>
      {open && (
        <div className="dir-children">
          {dirs.map((d) => <DirNode key={d.path} dir={d} base={base} current={current} depth={depth + 1} />)}
          {files.map((f) => {
            const doc = project.docs.get(f.path)
            const name = f.path.split('/').pop()!
            return (
              <Link key={f.path} to={fileHref(base, f.path)} className={`file ${f.path === current ? 'active' : ''}`} title={doc?.title ?? name}>
                {name}
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
