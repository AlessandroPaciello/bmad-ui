import { useEffect, type ReactNode } from 'react'
import { HashRouter, Navigate, NavLink, Outlet, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { ProjectProvider, useProject } from './state'
import { Connect } from './views/Connect'
import { Unlock } from './views/Unlock'
import { Overview } from './views/Overview'
import { TreeView } from './views/TreeView'
import { Board } from './views/Board'
import { Traceability } from './views/Traceability'
import { Graph } from './views/Graph'
import { Timeline } from './views/Timeline'
import { Agents } from './views/Agents'
import { Files } from './views/Files'
import { TicketView } from './views/TicketView'
import { Issues } from './views/Issues'
import { Specs } from './views/Specs'
import { Search } from './components/Search'

export function App() {
  return (
    <ProjectProvider>
      <VaultGate>
        <HashRouter>
          <Routes>
            <Route path="/" element={<Connect />} />
            <Route path="/:owner/:repo/:ref" element={<RepoLayout />}>
              <Route index element={<Overview />} />
              <Route path="tree" element={<TreeView />} />
              <Route path="board" element={<Board />} />
              <Route path="trace" element={<Traceability />} />
              <Route path="specs" element={<Specs />} />
              <Route path="graph" element={<Graph />} />
              <Route path="timeline" element={<Timeline />} />
              <Route path="agents" element={<Agents />} />
              <Route path="files/*" element={<Files />} />
              <Route path="ticket/:epic/:id" element={<TicketView />} />
              <Route path="issues" element={<Issues />} />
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

const NAV = [
  ['', 'Panoramica', '◎'],
  ['tree', 'Struttura', '☷'],
  ['board', 'Kanban', '▦'],
  ['trace', 'Tracciabilità', '⊞'],
  ['specs', 'Specifiche', '§'],
  ['graph', 'Dipendenze', '⇢'],
  ['timeline', 'Decisioni', '◷'],
  ['agents', 'Agenti & skill', '☺'],
  ['files', 'Documenti', '❐'],
] as const

/** Voce Issue: solo se lo store dei ticket è GitHub, subito dopo il Kanban. */
const ISSUES_NAV = ['issues', 'Issue', '≠'] as const

function RepoLayout() {
  const { owner = '', repo: name = '', ref = '' } = useParams()
  const { load, state, project, repo, issues } = useProject()

  useEffect(() => {
    load({ owner, repo: name, ref })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner, name, ref])

  const ready = state.kind === 'ready' && project && repo && repo.ref === ref && repo.owner.toLowerCase() === owner.toLowerCase()
  if (!ready) return <LoadingScreen state={state} />

  const base = `/${owner}/${name}/${encodeURIComponent(ref)}`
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
        <Search base={base} />
        <nav>
          {(project.tracker.store === 'github' ? [...NAV.slice(0, 3), ISSUES_NAV, ...NAV.slice(3)] : NAV).map(([to, label, icon]) => (
            <NavLink key={to} to={to ? `${base}/${to}` : base} end={!to}>
              <span className="nav-icon" aria-hidden="true">{icon}</span>
              {label}
              {to === 'issues' && issues.kind === 'ready' && issues.report.driftCount > 0 && (
                <span className="nav-count" title={`${issues.report.driftCount} differenze tra file e GitHub`}>{issues.report.driftCount}</span>
              )}
            </NavLink>
          ))}
        </nav>
        <button className="ghost small reload" onClick={() => load({ owner, repo: name, ref }, { force: true })}>
          ↻ Ricarica
        </button>
      </aside>
      <main className="content">
        <Outlet />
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
