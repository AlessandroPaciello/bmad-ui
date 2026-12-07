import { useEffect, type ReactNode } from 'react'
import { HashRouter, Link, Navigate, NavLink, Outlet, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ProjectProvider, useProject } from '@/entities/project'
import { allowedInClient, isItemActive, navSections } from '@/shared/config'
import { useViewMode, type LayoutContext } from '@/shared/lib/view-mode'
import { Connect } from '@/pages/connect'
import { Unlock } from '@/features/unlock-vault'
import { Home } from '@/pages/home'
import { TreeView } from '@/pages/tree'
import { Board } from '@/pages/board'
import { Traceability } from '@/pages/traceability'
import { Graph } from '@/pages/graph'
import { Timeline } from '@/pages/timeline'
import { Agents } from '@/pages/agents'
import { Files } from '@/pages/files'
import { TicketView } from '@/pages/ticket'
import { IssuesRedirect, Maintenance } from '@/pages/maintenance'
import { IssueView } from '@/pages/issue'
import { ImpactView } from '@/pages/impact'
import { MilestoneView } from '@/pages/milestone'
import { ReadingView } from '@/pages/reading'
import { OthersView } from '@/pages/others'
import { Specs } from '@/pages/specs'
import { Search } from '@/widgets/search'

export function App() {
  return (
    <ProjectProvider>
      <VaultGate>
        <HashRouter>
          <Routes>
            <Route path="/" element={<Connect />} />
            <Route path="/:owner/:repo/:ref" element={<RepoLayout />}>
              <Route index element={<Home />} />
              <Route path="tree" element={<TreeView />} />
              <Route path="board" element={<Board />} />
              <Route path="trace" element={<Traceability />} />
              <Route path="specs" element={<Specs />} />
              <Route path="reading" element={<ReadingView />} />
              <Route path="reading/:step" element={<ReadingView />} />
              <Route path="others" element={<OthersView />} />
              <Route path="graph" element={<Graph />} />
              <Route path="impact" element={<ImpactView />} />
              <Route path="milestone" element={<MilestoneView />} />
              <Route path="milestone/:number" element={<MilestoneView />} />
              <Route path="timeline" element={<Timeline />} />
              <Route path="agents" element={<Agents />} />
              <Route path="files/*" element={<Files />} />
              <Route path="ticket/:epic/:id" element={<TicketView />} />
              <Route path="maintenance" element={<Maintenance />} />
              <Route path="issues" element={<IssuesRedirect />} />
              <Route path="issue/:number" element={<IssueView />} />
            </Route>
            <Route path="/:owner/:repo" element={<DefaultBranch />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </HashRouter>
      </VaultGate>
    </ProjectProvider>
  )
}

/** Se c'è un token cifrato salvato, chiede la passphrase prima di montare le route: così il primo caricamento usa già il token. */
function VaultGate({ children }: { children: ReactNode }) {
  const { vaultLocked } = useProject()
  return vaultLocked ? <Unlock /> : <>{children}</>
}

/** `#/owner/repo` senza branch: risolve il default branch e reindirizza. */
function DefaultBranch() {
  const { owner = '', repo = '' } = useParams()
  const { load, state } = useProject()
  const nav = useNavigate()
  useEffect(() => {
    load({ owner, repo }).then((r) => r && nav(`/${r.owner}/${r.repo}/${encodeURIComponent(r.ref)}`, { replace: true }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner, repo])
  return <LoadingScreen state={state} />
}

function RepoLayout() {
  const { owner = '', repo: name = '', ref = '' } = useParams()
  const { load, state, project, repo, issues } = useProject()
  const { pathname } = useLocation()
  const [mode, setMode] = useViewMode()
  // Segmenti dopo /owner/repo/ref
  const rel = pathname.split('/').filter(Boolean).slice(3).join('/')

  useEffect(() => {
    load({ owner, repo: name, ref })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner, name, ref])

  const ready = state.kind === 'ready' && project && repo && repo.ref === ref && repo.owner.toLowerCase() === owner.toLowerCase()
  if (!ready) return <LoadingScreen state={state} />

  const base = `/${owner}/${name}/${encodeURIComponent(ref)}`
  // Nella Vista cliente le superfici fuori dal suo menu non esistono: si torna alla pagina iniziale.
  if (mode === 'cliente' && !allowedInClient(rel)) return <Navigate to={base} replace />
  const sections = navSections(mode, project.tracker.store === 'github')
  return (
    <div className="shell">
      <aside className="sidebar">
        <NavLink to="/" className="brand" title="Cambia repository">
          <span className="logo">B</span> BMAD UI
        </NavLink>
        <div className="repo-box">
          <div className="repo-name">{project.projectName ?? repo.repo}</div>
          <a className="muted small" href={`https://github.com/${repo.owner}/${repo.repo}/tree/${repo.ref}`} target="_blank" rel="noreferrer">
            {repo.owner}/{repo.repo} · {repo.ref}
          </a>
          <div className="muted small" title={repo.commitMessage}>
            {repo.commitSha.slice(0, 7)} {repo.commitDate ? `· ${new Date(repo.commitDate).toLocaleDateString()}` : ''}
          </div>
        </div>
        {mode === 'completa' && <Search base={base} />}
        <nav aria-label="Menu principale">
          {sections.map((s) => (
            <div key={s.title ?? 'vista-cliente'} className="nav-section">
              {s.title && <div className="nav-title">{s.title}</div>}
              {s.items.map((item) => {
                const active = isItemActive(item, rel)
                return (
                  <Link key={item.to} to={item.to ? `${base}/${item.to}` : base} className={active ? 'active' : undefined} aria-current={active ? 'page' : undefined}>
                    <span className="nav-icon" aria-hidden="true">{item.icon}</span>
                    {item.label}
                    {item.to === 'maintenance' && issues.kind === 'ready' && issues.report.driftCount > 0 && (
                      <span className="nav-count" title={`${issues.report.driftCount} differenze tra file e GitHub`}>{issues.report.driftCount}</span>
                    )}
                  </Link>
                )
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <label className="view-toggle" title="La Vista cliente mostra solo A che punto siamo e il Percorso di lettura">
            <input
              type="checkbox"
              role="switch"
              checked={mode === 'cliente'}
              onChange={(e) => setMode(e.target.checked ? 'cliente' : 'completa')}
            />
            <span>Vista cliente</span>
          </label>
          <button className="ghost small reload" onClick={() => load({ owner, repo: name, ref }, { force: true })}>
            ↻ Ricarica
          </button>
        </div>
      </aside>
      <main className="content">
        <Outlet context={{ mode } satisfies LayoutContext} />
      </main>
    </div>
  )
}

function LoadingScreen({ state }: { state: ReturnType<typeof useProject>['state'] }) {
  return (
    <div className="center-screen">
      {state.kind === 'error' ? (
        <div className="card error-card">
          <h2>Impossibile caricare il repository</h2>
          <p>{state.message}</p>
          <NavLink to="/" className="button">Torna indietro</NavLink>
        </div>
      ) : (
        <div className="loading">
          <div className="spinner" />
          <p>{state.kind === 'loading' ? state.step : 'Caricamento…'}</p>
          {state.kind === 'loading' && state.total ? (
            <div className="progress"><div style={{ width: `${((state.done ?? 0) / state.total) * 100}%` }} /></div>
          ) : null}
          {state.kind === 'loading' && state.total ? <p className="muted small">{state.done} / {state.total}</p> : null}
        </div>
      )}
    </div>
  )
}
