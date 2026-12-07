import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactElement } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { build } from '@/entities/project/__tests__/helpers'
import { matchIssues, type IssuesState } from '@/entities/project'

/**
 * Rete di sicurezza: ogni stato vuoto o "non trovato" di una pagina intera deve offrire un'uscita (un collegamento
 * o un pulsante). Si attraversano le viste con un progetto vuoto e con indirizzi che non esistono.
 */

const empty = () => build({ '_bmad-output/note.md': '# Nota\n' })
const OUT = '_bmad-output/initiative-x'
const noEpics = () => build({ [`${OUT}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\n---\n` })

let project = empty()
let issues: IssuesState = { kind: 'off', store: 'repo' }
vi.mock('@/entities/project/model/store', () => ({
  useReady: () => ({
    project,
    issues,
    reloadIssues: () => {},
    token: '',
    repo: { owner: 'o', repo: 'r', ref: 'main', commitSha: 'abc1234', commitDate: new Date().toISOString() },
    source: { webUrl: (ref: string, p: string) => `https://github.com/o/r/blob/${ref}/${p}`, rawUrl: () => '', fetchBlob: async () => new Blob() },
  }),
}))

const m = {
  Situation: (await import('@/pages/home/ui/Situation')).Situation,
  ClientStatus: (await import('@/pages/home/ui/ClientStatus')).ClientStatus,
  TreeView: (await import('@/pages/tree')).TreeView,
  Board: (await import('@/pages/board')).Board,
  Graph: (await import('@/pages/graph')).Graph,
  Specs: (await import('@/pages/specs')).Specs,
  Traceability: (await import('@/pages/traceability')).Traceability,
  ImpactView: (await import('@/pages/impact')).ImpactView,
  ReadingView: (await import('@/pages/reading')).ReadingView,
  OthersView: (await import('@/pages/others')).OthersView,
  MilestoneView: (await import('@/pages/milestone')).MilestoneView,
  Maintenance: (await import('@/pages/maintenance')).Maintenance,
  IssueView: (await import('@/pages/issue')).IssueView,
  TicketView: (await import('@/pages/ticket')).TicketView,
  Timeline: (await import('@/pages/timeline')).Timeline,
  PageNotFound: (await import('@/pages/not-found')).PageNotFound,
  FileViewer: (await import('@/widgets/doc-viewer')).FileViewer,
}

function render(el: ReactElement, route: string, url: string) {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path={route} element={el} />
      </Routes>
    </MemoryRouter>,
  )
}

/** I blocchi `<div class="empty">…</div>`, con i div annidati bilanciati. */
function emptyBlocks(html: string): string[] {
  const out: string[] = []
  const start = /<div class="empty"[^>]*>/g
  for (let m = start.exec(html); m; m = start.exec(html)) {
    let depth = 1
    let i = m.index + m[0].length
    const tag = /<(\/?)div\b[^>]*>/g
    tag.lastIndex = i
    for (let t = tag.exec(html); t && depth > 0; t = tag.exec(html)) {
      depth += t[1] ? -1 : 1
      i = t.index + t[0].length
    }
    out.push(html.slice(m.index, i))
  }
  return out
}

const hasExit = (block: string) => /<a [^>]*href="/.test(block) || /<button\b/.test(block)

interface Case {
  name: string
  el: () => ReactElement
  route: string
  url: string
  setup?: () => void
}

const R = '/:owner/:repo/:ref'
const cases: Case[] = [
  { name: 'Situazione senza initiative', el: () => <m.Situation />, route: R, url: '/o/r/main' },
  { name: 'Struttura senza initiative', el: () => <m.TreeView />, route: `${R}/tree`, url: '/o/r/main/tree' },
  { name: 'Kanban senza ticket', el: () => <m.Board />, route: `${R}/board`, url: '/o/r/main/board', setup: () => { project = noEpics() } },
  { name: 'Grafo senza epic', el: () => <m.Graph />, route: `${R}/graph`, url: '/o/r/main/graph' },
  { name: 'Specifiche senza initiative', el: () => <m.Specs />, route: `${R}/specs`, url: '/o/r/main/specs' },
  { name: 'Requisiti senza initiative', el: () => <m.Traceability />, route: `${R}/trace`, url: '/o/r/main/trace' },
  { name: 'Impatto senza story', el: () => <m.ImpactView />, route: `${R}/impact`, url: '/o/r/main/impact' },
  { name: 'Percorso di lettura: passo senza documento', el: () => <m.ReadingView />, route: `${R}/reading`, url: '/o/r/main/reading' },
  { name: 'Altri documenti senza documenti', el: () => <m.OthersView />, route: `${R}/others`, url: '/o/r/main/others' },
  {
    name: 'Milestone senza milestone',
    el: () => <m.MilestoneView />, route: `${R}/milestone`, url: '/o/r/main/milestone',
    setup: () => { issues = { kind: 'ready', report: matchIssues(project, []), repo: 'o/r', fetchedAt: new Date(), truncated: false } },
  },
  { name: 'Manutenzione GitHub senza GitHub', el: () => <m.Maintenance />, route: `${R}/maintenance`, url: '/o/r/main/maintenance' },
  { name: 'Manutenzione GitHub senza token', el: () => <m.Maintenance />, route: `${R}/maintenance`, url: '/o/r/main/maintenance', setup: () => { issues = { kind: 'no-token' } } },
  { name: 'Issue con numero non valido', el: () => <m.IssueView />, route: `${R}/issue/:number`, url: '/o/r/main/issue/abc' },
  {
    name: 'Issue non trovata',
    el: () => <m.IssueView />, route: `${R}/issue/:number`, url: '/o/r/main/issue/999',
    setup: () => { issues = { kind: 'ready', report: matchIssues(project, []), repo: 'o/r', fetchedAt: new Date(), truncated: false } },
  },
  { name: 'Issue senza token', el: () => <m.IssueView />, route: `${R}/issue/:number`, url: '/o/r/main/issue/42', setup: () => { issues = { kind: 'no-token' } } },
  { name: 'Issue con store non GitHub', el: () => <m.IssueView />, route: `${R}/issue/:number`, url: '/o/r/main/issue/42' },
  { name: 'Ticket non trovato', el: () => <m.TicketView />, route: `${R}/ticket/:epic/:id`, url: '/o/r/main/ticket/nessuno/9' },
  { name: 'Decisioni senza memlog', el: () => <m.Timeline />, route: `${R}/timeline`, url: '/o/r/main/timeline' },
  { name: 'File non trovato', el: () => <m.FileViewer path="_bmad-output/non-esiste.md" />, route: `${R}/files`, url: '/o/r/main/files' },
  { name: 'Indirizzo sconosciuto', el: () => <m.PageNotFound />, route: `${R}/*`, url: '/o/r/main/boh/boh' },
]

describe('ogni stato vuoto o "non trovato" ha un\'uscita', () => {
  for (const c of cases) {
    it(c.name, () => {
      project = empty()
      issues = { kind: 'off', store: 'repo' }
      c.setup?.()
      const html = render(c.el(), c.route, c.url)
      const blocks = emptyBlocks(html)
      expect(blocks.length, `nessuno stato vuoto riconoscibile in «${c.name}»`).toBeGreaterThan(0)
      for (const b of blocks) expect(hasExit(b), `vicolo cieco in «${c.name}»: ${b.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 120)}`).toBe(true)
    })
  }
})

describe('il controllo sa riconoscere un vicolo cieco', () => {
  it('un blocco senza link né pulsanti non passa', () => {
    expect(hasExit('<div class="empty"><p>Nessun epic.</p></div>')).toBe(false)
    expect(hasExit('<div class="empty"><p>Nessun epic. <a href="/x">Vai</a></p></div>')).toBe(true)
    expect(emptyBlocks('<div class="empty"><div class="row"><a href="/x">x</a></div></div><div>fuori</div>')).toHaveLength(1)
  })
})
