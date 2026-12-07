import { describe, expect, it } from 'vitest'
import { boardState, DRIFT_INFO, driftCounts, driftRows, fetchIssues, filterIssues, issueOwners, IssuesError, localState, matchIssues, statusSources, type GhIssue } from '../model/issues'
import { DEFAULT_LABELS } from '../model/project'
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

describe('G1 — scadenza della milestone', () => {
  it('legge dueOn quando c\'è e lo omette quando manca', async () => {
    const { fn, calls } = fake([
      json(page([
        node(1, { milestone: { number: 1, title: 'v1', dueOn: '2026-12-20T00:00:00Z' } }),
        node(2, { milestone: { number: 2, title: 'v2', dueOn: null } }),
      ])),
    ])
    const res = await fetchIssues(target, TOKEN, { fetch: fn })
    expect(res.issues[0].milestone).toEqual({ number: 1, title: 'v1', dueOn: '2026-12-20T00:00:00Z' })
    expect(res.issues[1].milestone).toEqual({ number: 2, title: 'v2' })
    expect(JSON.parse(String(calls[0].init.body)).query).toContain('milestone { number title dueOn }')
  })
})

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

describe('G4 — differenze', () => {
  const ms = { number: 1, title: 'X' }
  // Ticket 1 (#9) allineato: plan in-progress, mirror in-progress, padre #76, milestone 1, dipende da ticket 4 (#11), hitl e rischio coerenti.
  const files = (story: string, plan = `---\nticket: 1\nstatus: in-progress\n---\n`): Record<string, string> => ({
    [`${EA}/tickets/tickets.toml`]: `[[entry]]\nid = 1\ntitle = "Uno"\nafter = [4]\nhitl = true\nrisk = "medium"\n\n[[entry]]\nid = 2\ntitle = "Due"\n\n[[entry]]\nid = 4\ntitle = "Quattro"\n\n[[entry]]\nid = 5\ntitle = "Cinque"\n`,
    [`${EA}/tickets/story-uno.md`]: story,
    [`${EA}/tickets/story-uno-plan.md`]: plan,
    [`${EA}/tickets/story-quattro.md`]: `---\nid: 4\ntype: story\ntitle: Quattro\ntracker_id: "11"\n---\n`,
  })
  const aligned = `---\nid: 1\ntype: story\ntitle: Uno\ntracker_id: "9"\ntracker_status: in-progress\n---\n`
  const issue9 = (extra: Partial<GhIssue> = {}) =>
    gh(9, { labels: ['story', 'in-progress', 'hitl', 'risk:medium'], parent: 76, milestone: ms, blockedBy: [11], ...extra })
  const others = [gh(76, { labels: ['epic', 'in-progress'], milestone: ms }), gh(10, { parent: 76, milestone: ms }), gh(11, { parent: 76, milestone: ms })]
  const drifts = (story: string, issue: GhIssue, plan?: string) =>
    matchIssues(project(files(story, plan)), [issue, ...others]).tickets.get('epic-a#1')!.drifts

  it('nessuna differenza quando tutto coincide', () => {
    const r = matchIssues(project(files(aligned)), [issue9(), ...others])
    expect(r.tickets.get('epic-a#1')!.drifts).toEqual([])
  })

  it('stato del plan e mirror', () => {
    expect(drifts(aligned.replace('tracker_status: in-progress', 'tracker_status: backlog'), issue9(), `---\nticket: 1\nstatus: built\n---\n`)).toEqual([
      { kind: 'status', local: 'review', github: 'in-progress' },
      { kind: 'mirror', local: 'backlog', github: 'in-progress' },
    ])
  })

  it('padre e milestone', () => {
    expect(drifts(aligned, issue9({ parent: undefined, milestone: { number: 2, title: 'Y' } }))).toEqual([
      { kind: 'parent', local: '#76', github: '—' },
      { kind: 'milestone', local: '1', github: '2' },
    ])
  })

  it('blocchi: solo le dipendenze pubblicate', () => {
    expect(drifts(aligned, issue9({ blockedBy: [11, 12] }))).toEqual([{ kind: 'blockedBy', local: '#11', github: '#11, #12' }])
    // ticket 5 non pubblicato: aggiungerlo alle dipendenze non cambia nulla
    const withUnpublished = files(aligned)
    withUnpublished[`${EA}/tickets/tickets.toml`] = withUnpublished[`${EA}/tickets/tickets.toml`].replace('after = [4]', 'after = [4, 5]')
    expect(matchIssues(project(withUnpublished), [issue9(), ...others]).tickets.get('epic-a#1')!.drifts).toEqual([])
  })

  it('hitl e rischio', () => {
    expect(drifts(aligned, issue9({ labels: ['story', 'in-progress', 'risk:high'] }))).toEqual([
      { kind: 'hitl', local: 'true', github: 'false' },
      { kind: 'risk', local: 'medium', github: 'high' },
    ])
  })

  it('padre e milestone non controllati senza tracker_id di epic e initiative', () => {
    const f = files(aligned)
    f[`${EA}/epic-a.md`] = `---\ntype: epic\ntitle: A\nparent: initiative-x\n---\n`
    f[`${O}/initiative-x.md`] = `---\ntype: initiative\ntitle: X\n---\n`
    const r = matchIssues(project(f), [issue9({ parent: 99, milestone: { number: 5, title: 'Z' } }), ...others])
    expect(r.tickets.get('epic-a#1')!.drifts).toEqual([])
  })

  it('epic: stato e milestone; totale delle differenze', () => {
    const f = files(aligned)
    f[`${EA}/epic-a.md`] = `---\ntype: epic\ntitle: A\nparent: initiative-x\ntracker_id: "76"\nstatus: done\n---\n`
    const r = matchIssues(project(f), [issue9(), gh(76, { labels: ['epic', 'in-progress'] }), gh(10, { parent: 76, milestone: ms }), gh(11, { parent: 76, milestone: ms })])
    expect(r.epics.get('epic-a')!.drifts).toEqual([
      { kind: 'status', local: 'done', github: 'in-progress' },
      { kind: 'milestone', local: '1', github: '—' },
    ])
    expect(r.driftCount).toBe(2)
  })
})

describe('presentazione', () => {
  const ms = { number: 1, title: 'X' }
  const EB = `${T}/epic-b`
  // Due epic: A (#76) con ticket 1 (#9) e 2 (#10), B (#80) con ticket 1 (#20). Differenze su epic B, ticket A#2, A#1, B#1.
  const p = project({
    [`${T}/tickets.toml`]: `[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "A"\n\n[[epic]]\nid = 2\nslug = "epic-b"\ntitle = "B"\n`,
    [`${EB}/epic-b.md`]: `---\ntype: epic\ntitle: B\nparent: initiative-x\ntracker_id: "80"\nstatus: done\n---\n`,
    [`${EB}/tickets/tickets.toml`]: `[[entry]]\nid = 1\ntitle = "B uno"\n`,
    [`${EB}/tickets/story-b-uno.md`]: `---\nid: 1\ntype: story\ntitle: B uno\ntracker_id: "20"\n---\n`,
  })
  const issues = [
    gh(76, { labels: ['epic'], milestone: ms }),
    gh(9, { title: 'Prima storia', labels: ['story', 'in-progress'], parent: 76, milestone: ms }),
    gh(10, { title: 'Seconda', labels: ['story', 'hitl'], parent: 76, milestone: ms }),
    gh(80, { labels: ['epic'], state: 'CLOSED', stateReason: 'COMPLETED', milestone: ms }),
    gh(20, { title: 'Terza', labels: ['story'], parent: 99, milestone: ms }),
    gh(30, { title: 'Estranea', labels: ['story'], state: 'CLOSED', stateReason: 'COMPLETED' }),
  ]
  const r = matchIssues(p, issues)
  const keys = (rows: ReturnType<typeof driftRows>) => rows.map((x) => `${x.key}:${x.drifts.map((d) => d.kind).join('+')}`)

  it('righe in ordine di build, epic prima dei suoi ticket', () => {
    expect(keys(driftRows(p, r))).toEqual(['epic-a#1:status', 'epic-a#2:hitl', 'epic-b#1:parent'])
    // epic B: done nei file e chiuso su GitHub, nessuna differenza; epic A senza status nei file ma senza label → allineato
  })

  it('filtri per tipo, epic e ticket', () => {
    expect(keys(driftRows(p, r, { kinds: new Set(['hitl', 'parent']) }))).toEqual(['epic-a#2:hitl', 'epic-b#1:parent'])
    expect(keys(driftRows(p, r, { epic: 'epic-b' }))).toEqual(['epic-b#1:parent'])
    expect(keys(driftRows(p, r, { ticket: 'epic-a#2' }))).toEqual(['epic-a#2:hitl'])
    const row = driftRows(p, r, { ticket: 'epic-a#2' })[0]
    expect(row).toMatchObject({ kind: 'ticket', title: 'Due', epic: { slug: 'epic-a' }, match: { issue: { number: 10 } } })
  })

  it('una riga di epic quando l\'epic ha differenze', () => {
    const r2 = matchIssues(p, issues.map((i) => (i.number === 80 ? gh(80, { labels: ['epic', 'in-progress'], milestone: ms }) : i)))
    expect(keys(driftRows(p, r2))).toEqual(['epic-a#1:status', 'epic-a#2:hitl', 'epic-b:status', 'epic-b#1:parent'])
    expect(driftRows(p, r2, { epic: 'epic-b' })[0]).toMatchObject({ kind: 'epic', title: 'B' })
  })

  it('conteggi per tipo e testi per ogni tipo', () => {
    expect(driftCounts(r)).toEqual({ status: 1, hitl: 1, parent: 1 })
    for (const k of ['status', 'mirror', 'parent', 'milestone', 'blockedBy', 'hitl', 'risk'] as const) {
      expect(DRIFT_INFO[k].label).toBeTruthy()
      expect(DRIFT_INFO[k].explain).toBeTruthy()
    }
  })

  it('proprietari delle issue', () => {
    const o = issueOwners(r)
    expect(o.get(9)).toEqual({ kind: 'ticket', key: 'epic-a#1' })
    expect(o.get(80)).toEqual({ kind: 'epic', slug: 'epic-b' })
    expect(o.has(30)).toBe(false)
  })

  it('filtro delle issue: testo, stato, abbinate; ordine decrescente', () => {
    const n = (f: Parameters<typeof filterIssues>[2]) => filterIssues(r, p.tracker.labels, f).map((i) => i.number)
    expect(n({})).toEqual([80, 76, 30, 20, 10, 9])
    expect(n({ q: 'TERZA' })).toEqual([20])
    expect(n({ q: '#7' })).toEqual([76])
    expect(n({ state: 'done' })).toEqual([80, 30])
    expect(n({ matched: 'unmatched' })).toEqual([30])
    expect(n({ matched: 'matched', state: 'in-progress' })).toEqual([9])
  })
})

describe('stato da tutte le fonti', () => {
  const p = project({
    [`${EA}/tickets/story-uno.md`]: `---\nid: 1\ntype: story\ntitle: Uno\nstatus: in-progress\ntracker_id: "9"\ntracker_status: backlog\n---\n`,
    [`${EA}/tickets/story-uno-plan.md`]: `---\nticket: 1\nstatus: built\n---\n`,
  })
  const r = matchIssues(p, [gh(9, { labels: ['story', 'review'] })])
  const t1 = p.tickets.get('epic-a#1')!

  it('plan, story, mirror e GitHub, con la fonte effettiva', () => {
    expect(statusSources(t1, r.tickets.get(t1.key))).toEqual([
      { source: 'plan', raw: 'built', group: 'review', effective: true },
      { source: 'story', raw: 'in-progress', group: 'in-progress', effective: false },
      { source: 'mirror', raw: 'backlog', group: 'backlog', effective: false },
      { source: 'github', raw: 'review', group: 'review', effective: false },
    ])
  })

  it('senza plan è effettiva la story; senza issue niente GitHub', () => {
    const p2 = project({ [`${EA}/tickets/story-uno.md`]: `---\nid: 1\ntype: story\ntitle: Uno\nstatus: done\n---\n` })
    expect(statusSources(p2.tickets.get('epic-a#1')!)).toEqual([{ source: 'story', raw: 'done', group: 'done', effective: true }])
  })

  it('nessuna fonte', () => {
    expect(statusSources(p.tickets.get('epic-a#2')!)).toEqual([])
  })
})
