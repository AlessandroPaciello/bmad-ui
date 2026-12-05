import { describe, expect, it } from 'vitest'
import { boardState, fetchIssues, IssuesError, localState, matchIssues, type GhIssue } from '../issues'
import { DEFAULT_LABELS } from '../model'
import { build } from './helpers'

const TOKEN = 'github_pat_SEGRETO123'
const target = { owner: 'o', repo: 'r' }

function node(n: number, extra: Record<string, unknown> = {}) {
  return {
    number: n,
    title: `Issue ${n}`,
    url: `https://github.com/o/r/issues/${n}`,
    state: 'OPEN',
    stateReason: null,
    updatedAt: '2026-12-05T10:00:00Z',
    labels: { nodes: [{ name: 'story' }] },
    milestone: null,
    parent: null,
    blockedBy: { nodes: [] },
    assignees: { nodes: [] },
    ...extra,
  }
}

function page(nodes: unknown[], next?: string) {
  return { data: { repository: { issues: { pageInfo: { hasNextPage: !!next, endCursor: next ?? null }, nodes } } } }
}

function fake(responses: (Response | (() => Response))[]) {
  const calls: { url: string; init: RequestInit }[] = []
  const fn = (async (url: string, init: RequestInit) => {
    calls.push({ url, init })
    const r = responses.shift()
    if (!r) throw new Error('richiesta inattesa')
    return typeof r === 'function' ? r() : r
  }) as unknown as typeof fetch
  return { fn, calls }
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })

describe('G1 — fetchIssues', () => {
  it('unisce le pagine e mappa i campi', async () => {
    const { fn, calls } = fake([
      json(page([node(1), node(2, { state: 'CLOSED', stateReason: 'NOT_PLANNED', milestone: { number: 1, title: 'M' } })], 'C1')),
      json(page([node(3, { parent: { number: 1 }, blockedBy: { nodes: [{ number: 2 }] }, assignees: { nodes: [{ login: 'octo' }] }, labels: { nodes: [{ name: 'story' }, { name: 'in-progress' }] } })])),
    ])
    const res = await fetchIssues(target, TOKEN, { fetch: fn })
    expect(res.truncated).toBe(false)
    expect(res.issues.map((i) => i.number)).toEqual([1, 2, 3])
    expect(res.issues[0]).toEqual({
      number: 1, title: 'Issue 1', url: 'https://github.com/o/r/issues/1', state: 'OPEN', labels: ['story'],
      blockedBy: [], assignees: [], updatedAt: '2026-12-05T10:00:00Z',
    })
    expect(res.issues[1]).toMatchObject({ state: 'CLOSED', stateReason: 'NOT_PLANNED', milestone: { number: 1, title: 'M' } })
    expect(res.issues[2]).toMatchObject({ parent: 1, blockedBy: [2], assignees: ['octo'], labels: ['story', 'in-progress'] })

    expect(calls).toHaveLength(2)
    expect(calls[0].url).toBe('https://api.github.com/graphql')
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBe(`Bearer ${TOKEN}`)
    const body = JSON.parse(String(calls[1].init.body))
    expect(body.variables).toEqual({ o: 'o', r: 'r', after: 'C1' })
  })

  it('si ferma al numero massimo di pagine', async () => {
    const { fn } = fake([json(page([node(1)], 'C1')), json(page([node(2)], 'C2'))])
    const res = await fetchIssues(target, TOKEN, { fetch: fn, maxPages: 2 })
    expect(res).toMatchObject({ truncated: true })
    expect(res.issues).toHaveLength(2)
  })

  describe('errori', () => {
    const fail = async (r: Response | undefined, token: string | undefined = TOKEN) => {
      const { fn, calls } = fake(r ? [r] : [])
      const e = await fetchIssues(target, token, { fetch: fn }).catch((x) => x)
      expect(e).toBeInstanceOf(IssuesError)
      expect(e.message).not.toContain(TOKEN)
      return { e: e as IssuesError, calls }
    }

    it('senza token nessuna richiesta', async () => {
      const { e, calls } = await fail(undefined, '')
      expect(e.code).toBe('no-token')
      expect(calls).toHaveLength(0)
    })
    it('token non valido', async () => {
      expect((await fail(json({ message: 'Bad credentials' }, 401))).e.code).toBe('unauthorized')
    })
    it('permessi insufficienti', async () => {
      const { e } = await fail(json({ data: { repository: null }, errors: [{ type: 'FORBIDDEN', message: 'Resource not accessible by personal access token' }] }))
      expect(e.code).toBe('forbidden')
      expect(e.message).toContain('Issues')
    })
    it('repository non trovato', async () => {
      expect((await fail(json({ data: { repository: null }, errors: [{ type: 'NOT_FOUND', message: "Could not resolve to a Repository with the name 'o/r'." }] }))).e.code).toBe('not-found')
    })
    it('limite di richieste', async () => {
      expect((await fail(json({ message: 'API rate limit exceeded' }, 403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1800000000' }))).e.code).toBe('rate-limit')
      expect((await fail(json({ errors: [{ type: 'RATE_LIMITED', message: 'API rate limit exceeded' }] }))).e.code).toBe('rate-limit')
    })
  })
})

describe('G2 — stati', () => {
  const issue = (state: GhIssue['state'], labels: string[] = [], stateReason?: GhIssue['stateReason']): GhIssue => ({
    number: 1, title: 't', url: 'u', state, labels, blockedBy: [], assignees: [], updatedAt: '', ...(stateReason ? { stateReason } : {}),
  })

  it('stato GitHub della issue', () => {
    expect(boardState(issue('CLOSED', [], 'NOT_PLANNED'), DEFAULT_LABELS)).toBe('dropped')
    expect(boardState(issue('CLOSED', [], 'DUPLICATE'), DEFAULT_LABELS)).toBe('dropped')
    expect(boardState(issue('CLOSED', ['in-progress'], 'COMPLETED'), DEFAULT_LABELS)).toBe('done')
    expect(boardState(issue('CLOSED'), DEFAULT_LABELS)).toBe('done')
    expect(boardState(issue('OPEN', ['story', 'in-progress']), DEFAULT_LABELS)).toBe('in-progress')
    expect(boardState(issue('OPEN', ['review']), DEFAULT_LABELS)).toBe('review')
    expect(boardState(issue('OPEN', ['story']), DEFAULT_LABELS)).toBe('backlog')
  })

  it('label ridefinite nel config del progetto', () => {
    const p = build({ '_bmad/custom/ticketing-store-config.toml': `[tickets]\nstore = "github"\n\n[tickets.status]\nreview = "in-review"\n\n[tickets.types]\nstory = "user-story"\n` })
    expect(p.tracker.labels.status.review).toBe('in-review')
    expect(p.tracker.labels.status.backlog).toBe('backlog')
    expect(p.tracker.labels.types.story).toBe('user-story')
    expect(p.tracker.labels.types.epic).toBe('epic')
    expect(boardState(issue('OPEN', ['in-review']), p.tracker.labels)).toBe('review')
    expect(boardState(issue('OPEN', ['review']), p.tracker.labels)).toBe('backlog')
  })

  it('stato locale secondo STATE_OF di BMAD', () => {
    const cases: [string | undefined, string][] = [
      [undefined, 'backlog'], ['draft', 'backlog'], ['ready-for-dev', 'backlog'], ['in-progress', 'in-progress'],
      ['blocked', 'in-progress'], ['in-review', 'review'], ['built', 'review'], ['done', 'done'], ['dropped', 'dropped'],
    ]
    for (const [raw, state] of cases) expect([raw, localState(raw)]).toEqual([raw, state])
  })
})

const O = '_bmad-output/initiative-x'
const T = `${O}/tickets`
const EA = `${T}/epic-a`

/** Initiative su milestone 1, epic A su #76, ticket 1 su #9, ticket 2 su #10 (assente), ticket 3 non pubblicato. */
const project = (extra: Record<string, string> = {}) =>
  build({
    '_bmad/custom/ticketing-store-config.toml': `[tickets]\nstore = "github"\n`,
    [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\ntracker_id: "1"\n---\n`,
    [`${T}/tickets.toml`]: `[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "A"\n`,
    [`${EA}/epic-a.md`]: `---\ntype: epic\ntitle: A\nparent: initiative-x\ntracker_id: "76"\n---\n`,
    [`${EA}/tickets/tickets.toml`]: `[[entry]]\nid = 1\ntitle = "Uno"\n\n[[entry]]\nid = 2\ntitle = "Due"\n\n[[entry]]\nid = 3\ntitle = "Tre"\n`,
    [`${EA}/tickets/story-uno.md`]: `---\nid: 1\ntype: story\ntitle: Uno\ntracker_id: "9"\n---\n`,
    [`${EA}/tickets/story-due.md`]: `---\nid: 2\ntype: story\ntitle: Due\ntracker_id: "10"\n---\n`,
    ...extra,
  })

const gh = (number: number, extra: Partial<GhIssue> = {}): GhIssue => ({
  number, title: `#${number}`, url: `https://github.com/o/r/issues/${number}`, state: 'OPEN', labels: [], blockedBy: [], assignees: [], updatedAt: '', ...extra,
})

describe('G3 — abbinamento', () => {
  const issues = [
    gh(76, { labels: ['epic', 'in-progress'], milestone: { number: 1, title: 'X' } }),
    gh(9, { labels: ['story', 'backlog'], parent: 76, milestone: { number: 1, title: 'X' } }),
    gh(50, { labels: ['story'] }),
    gh(51, { milestone: { number: 1, title: 'X' } }),
    gh(52),
    gh(53, { labels: ['question'] }),
  ]
  const r = matchIssues(project(), issues)

  it('ticket, epic e milestone abbinati', () => {
    expect(r.tickets.get('epic-a#1')?.issue.number).toBe(9)
    expect(r.epics.get('epic-a')?.issue.number).toBe(76)
    expect(r.milestones.get('initiative-x')).toEqual({ number: 1, title: 'X' })
    expect(r.byNumber.get(52)?.number).toBe(52)
  })

  it('non adottate: label di tipo BMAD o milestone di un\'initiative', () => {
    expect(r.unadopted.map((i) => i.number)).toEqual([50, 51])
  })

  it('mancanti e non pubblicati', () => {
    expect(r.missing).toEqual([{ kind: 'ticket', key: 'epic-a#2', trackerId: '10' }])
    expect(r.unpublished).toBe(1)
  })
})
