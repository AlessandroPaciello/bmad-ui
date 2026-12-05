import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { GitHubSource, type RepoTarget, type ResolvedRepo } from './lib/github'
import { buildProject, isTextForIndex, type Project } from './lib/model'
import { fetchIssues, IssuesError, matchIssues, type IssueReport } from './lib/issues'

type LoadState =
  | { kind: 'idle' }
  | { kind: 'loading'; step: string; done?: number; total?: number }
  | { kind: 'error'; message: string }
  | { kind: 'ready' }

/** Issue GitHub: lette solo se lo store dei ticket è GitHub e c'è un token. Non bloccano mai il resto dell'app. */
export type IssuesState =
  | { kind: 'idle' }
  | { kind: 'off'; store: string }
  | { kind: 'no-token' }
  | { kind: 'loading' }
  | { kind: 'ready'; report: IssueReport; repo: string; fetchedAt: Date; truncated: boolean }
  | { kind: 'error'; message: string }

export interface Ctx {
  state: LoadState
  issues: IssuesState
  /** Rilegge solo le issue, senza ricaricare i file del progetto */
  reloadIssues: () => void
  project?: Project
  repo?: ResolvedRepo
  source?: GitHubSource
  load: (t: RepoTarget, opts?: { force?: boolean }) => Promise<ResolvedRepo | undefined>
  token: string
  setToken: (t: string, remember: boolean) => void
  rememberToken: boolean
}

/** Esportato per i render di prova dei componenti; nell'app si usa `ProjectProvider`. */
export const ProjectCtx = createContext<Ctx | null>(null)

const TOKEN_KEY = 'bmad-ui.token'

function readToken(): { token: string; remember: boolean } {
  const l = localStorage.getItem(TOKEN_KEY)
  if (l) return { token: l, remember: true }
  return { token: sessionStorage.getItem(TOKEN_KEY) ?? '', remember: false }
}

export function sameTarget(a: RepoTarget | undefined, b: RepoTarget | undefined) {
  return !!a && !!b && a.owner.toLowerCase() === b.owner.toLowerCase() && a.repo.toLowerCase() === b.repo.toLowerCase() && (!b.ref || a.ref === b.ref)
}

export function ProjectProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<LoadState>({ kind: 'idle' })
  const [project, setProject] = useState<Project>()
  const [repo, setRepo] = useState<ResolvedRepo>()
  const [source, setSource] = useState<GitHubSource>()
  const [{ token, remember }, setTok] = useState(readToken)
  const loadId = useRef(0)
  const [issues, setIssues] = useState<IssuesState>({ kind: 'idle' })
  const issuesId = useRef(0)

  const loadIssues = useCallback(async (p: Project, r: ResolvedRepo, tok: string) => {
    const id = ++issuesId.current
    if (p.tracker.store !== 'github') return setIssues({ kind: 'off', store: p.tracker.store })
    if (!tok) return setIssues({ kind: 'no-token' })
    const [owner, name] = p.tracker.repo?.split('/') ?? [r.owner, r.repo]
    if (!owner || !name) return setIssues({ kind: 'error', message: `Repository delle issue non valido: "${p.tracker.repo}"` })
    setIssues({ kind: 'loading' })
    try {
      const res = await fetchIssues({ owner, repo: name }, tok)
      if (id === issuesId.current) setIssues({ kind: 'ready', report: matchIssues(p, res.issues), repo: `${owner}/${name}`, fetchedAt: new Date(), truncated: res.truncated })
    } catch (e) {
      if (id === issuesId.current) setIssues({ kind: 'error', message: e instanceof IssuesError || e instanceof Error ? e.message : String(e) })
    }
  }, [])

  const setToken = useCallback((t: string, rem: boolean) => {
    localStorage.removeItem(TOKEN_KEY)
    sessionStorage.removeItem(TOKEN_KEY)
    if (t) (rem ? localStorage : sessionStorage).setItem(TOKEN_KEY, t)
    setTok({ token: t, remember: rem })
  }, [])

  const load = useCallback(
    async (target: RepoTarget, opts?: { force?: boolean }) => {
      if (!opts?.force && state.kind === 'ready' && sameTarget(repo, target)) {
        // Il token può essere arrivato dopo il primo caricamento (schermata di connessione): rileggi solo le issue.
        if (project && issues.kind === 'no-token' && token) loadIssues(project, repo!, token)
        return repo
      }
      const id = ++loadId.current
      const src = new GitHubSource(target, token || undefined)
      try {
        setState({ kind: 'loading', step: 'Lettura del repository…' })
        const { repo: r, files } = await src.resolve()
        if (id !== loadId.current) return
        const cfg = files.find((f) => f.path === '_bmad/config.toml')
        let output = '_bmad-output'
        if (cfg) {
          const t = await src.readTexts(r.commitSha, [cfg])
          const m = /output_folder\s*=\s*"(?:\{project-root\}\/?)?([^"]*)"/.exec(t.get(cfg.path) ?? '')
          if (m?.[1]) output = m[1].replace(/\/$/, '')
        }
        const wanted = files.filter((f) => isTextForIndex(f.path, output, f.size))
        setState({ kind: 'loading', step: 'Download dei documenti…', done: 0, total: wanted.length })
        const texts = await src.readTexts(r.commitSha, wanted, (done, total) => {
          if (id === loadId.current) setState({ kind: 'loading', step: 'Download dei documenti…', done, total })
        })
        if (id !== loadId.current) return
        const p = buildProject({ files, texts })
        if (r.truncated) p.warnings.unshift('Il repository è molto grande: GitHub ha troncato la lista dei file, alcuni documenti potrebbero mancare.')
        setProject(p)
        setRepo(r)
        setSource(src)
        setState({ kind: 'ready' })
        loadIssues(p, r, token)
        localStorage.setItem('bmad-ui.last', `${r.owner}/${r.repo}@${r.ref}`)
        return r
      } catch (e) {
        if (id === loadId.current) setState({ kind: 'error', message: e instanceof Error ? e.message : String(e) })
      }
    },
    [state.kind, repo, token, project, issues.kind, loadIssues],
  )

  const reloadIssues = useCallback(() => {
    if (project && repo) loadIssues(project, repo, token)
  }, [project, repo, token, loadIssues])

  return (
    <ProjectCtx.Provider value={{ state, issues, reloadIssues, project, repo, source, load, token, setToken, rememberToken: remember }}>
      {children}
    </ProjectCtx.Provider>
  )
}

export function useProject() {
  const c = useContext(ProjectCtx)
  if (!c) throw new Error('ProjectProvider mancante')
  return c
}

/** Versione per le viste dentro il layout del repo, dove il progetto è già caricato. */
export function useReady() {
  const c = useProject()
  if (!c.project || !c.repo || !c.source) throw new Error('Progetto non caricato')
  return { ...c, project: c.project, repo: c.repo, source: c.source }
}
