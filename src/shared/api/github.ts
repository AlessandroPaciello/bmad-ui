import { getMany, putMany } from './cache'

/** Un file dell'albero del repository */
export interface FileEntry {
  path: string
  sha: string
  size: number
}

export interface RepoTarget {
  owner: string
  repo: string
  ref?: string
}

export interface ResolvedRepo extends RepoTarget {
  ref: string
  commitSha: string
  commitDate?: string
  commitMessage?: string
  isPrivate?: boolean
  truncated: boolean
}

/** Accetta `owner/repo`, `owner/repo@branch` o un URL GitHub (anche /tree/<branch>/...). */
export function parseRepoInput(input: string): RepoTarget | null {
  const s = input.trim().replace(/\.git$/, '').replace(/\/+$/, '')
  const url = /^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/\s]+)\/([^/\s]+)(?:\/tree\/([^/\s]+))?/.exec(s)
  if (url) return { owner: url[1], repo: url[2], ref: url[3] }
  const short = /^([\w.-]+)\/([\w.-]+)(?:@([\w./-]+))?$/.exec(s)
  if (short) return { owner: short[1], repo: short[2], ref: short[3] }
  return null
}

export class GitHubError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message)
  }
}

const API = 'https://api.github.com'

export class GitHubSource {
  constructor(
    readonly target: RepoTarget,
    private readonly token?: string,
  ) {}

  private headers(accept = 'application/vnd.github+json'): HeadersInit {
    const h: Record<string, string> = { Accept: accept, 'X-GitHub-Api-Version': '2022-11-28' }
    if (this.token) h.Authorization = `Bearer ${this.token}`
    return h
  }

  private async api<T>(path: string): Promise<T> {
    const res = await fetch(`${API}${path}`, { headers: this.headers() })
    if (!res.ok) throw await toError(res, !!this.token)
    return res.json() as Promise<T>
  }

  async resolve(): Promise<{ repo: ResolvedRepo; files: FileEntry[] }> {
    const { owner, repo } = this.target
    const p = `/repos/${enc(owner)}/${enc(repo)}`
    let ref = this.target.ref
    let isPrivate: boolean | undefined
    if (!ref) {
      const info = await this.api<{ default_branch: string; private: boolean }>(p)
      ref = info.default_branch
      isPrivate = info.private
    }
    const commit = await this.api<{ sha: string; commit: { message: string; committer?: { date?: string } } }>(
      `${p}/commits/${encodeURIComponent(ref)}`,
    )
    const tree = await this.api<{ truncated: boolean; tree: { path: string; type: string; sha: string; size?: number }[] }>(
      `${p}/git/trees/${commit.sha}?recursive=1`,
    )
    const files = tree.tree.filter((t) => t.type === 'blob').map((t) => ({ path: t.path, sha: t.sha, size: t.size ?? 0 }))
    return {
      repo: {
        owner,
        repo,
        ref,
        commitSha: commit.sha,
        commitDate: commit.commit.committer?.date,
        commitMessage: commit.commit.message.split('\n')[0],
        isPrivate,
        truncated: tree.truncated,
      },
      files,
    }
  }

  /** Legge i file testuali: prima dalla cache per SHA, poi GraphQL a lotti (con token) o raw.githubusercontent (senza). */
  async readTexts(
    commitSha: string,
    entries: FileEntry[],
    onProgress?: (done: number, total: number) => void,
  ): Promise<Map<string, string>> {
    const cached = await getMany(entries.map((e) => e.sha))
    const out = new Map<string, string>()
    const missing: FileEntry[] = []
    for (const e of entries) {
      const v = cached.get(e.sha)
      if (v !== undefined) out.set(e.path, v)
      else missing.push(e)
    }
    let done = entries.length - missing.length
    onProgress?.(done, entries.length)
    const fresh: [string, string][] = []
    const record = (e: FileEntry, text: string) => {
      out.set(e.path, text)
      fresh.push([e.sha, text])
      onProgress?.(++done, entries.length)
    }

    if (this.token) {
      for (let i = 0; i < missing.length; i += 60) {
        const batch = missing.slice(i, i + 60)
        const texts = await this.graphqlBlobs(commitSha, batch)
        batch.forEach((e, j) => record(e, texts[j] ?? ''))
      }
    } else {
      await pool(missing, 24, async (e) => {
        const res = await fetchRetry(this.rawUrl(commitSha, e.path))
        if (!res.ok) throw await toError(res, false)
        record(e, await res.text())
      })
    }
    await putMany(fresh)
    return out
  }

  private async graphqlBlobs(commitSha: string, batch: FileEntry[]): Promise<(string | undefined)[]> {
    const fields = batch
      .map((e, i) => `f${i}: object(expression: ${JSON.stringify(`${commitSha}:${e.path}`)}) { ... on Blob { text } }`)
      .join('\n')
    const query = `query($o: String!, $r: String!) { repository(owner: $o, name: $r) { ${fields} } }`
    const res = await fetch(`${API}/graphql`, {
      method: 'POST',
      headers: { ...this.headers('application/json'), 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables: { o: this.target.owner, r: this.target.repo } }),
    })
    if (!res.ok) throw await toError(res, true)
    const json = (await res.json()) as { data?: { repository?: Record<string, { text?: string } | null> }; errors?: { message: string }[] }
    if (!json.data?.repository) throw new GitHubError(json.errors?.[0]?.message ?? 'Risposta GraphQL non valida')
    return batch.map((_, i) => json.data!.repository![`f${i}`]?.text ?? undefined)
  }

  rawUrl(commitSha: string, path: string) {
    const { owner, repo } = this.target
    return `https://raw.githubusercontent.com/${enc(owner)}/${enc(repo)}/${commitSha}/${path.split('/').map(encodeURIComponent).join('/')}`
  }

  /** Scarica un file (immagine, html, codice) su richiesta. */
  async fetchBlob(commitSha: string, path: string): Promise<Blob> {
    if (!this.token) {
      const res = await fetchRetry(this.rawUrl(commitSha, path))
      if (!res.ok) throw await toError(res, false)
      return res.blob()
    }
    const { owner, repo } = this.target
    const res = await fetchRetry(
      `${API}/repos/${enc(owner)}/${enc(repo)}/contents/${path.split('/').map(encodeURIComponent).join('/')}?ref=${commitSha}`,
      { headers: this.headers('application/vnd.github.raw') },
    )
    if (!res.ok) throw await toError(res, true)
    return res.blob()
  }

  webUrl(ref: string, path: string) {
    const { owner, repo } = this.target
    return `https://github.com/${owner}/${repo}/blob/${encodeURIComponent(ref)}/${path.split('/').map(encodeURIComponent).join('/')}`
  }
}

function enc(s: string) {
  return encodeURIComponent(s)
}

async function toError(res: Response, hasToken: boolean): Promise<GitHubError> {
  let msg = `${res.status} ${res.statusText}`
  try {
    const j = (await res.json()) as { message?: string }
    if (j.message) msg = j.message
  } catch {
    /* corpo non JSON */
  }
  if (res.status === 404)
    return new GitHubError(hasToken ? 'Repository o branch non trovato (o il token non ha accesso).' : 'Repository o branch non trovato. Se il repo è privato serve un token.', 404)
  if (res.status === 401) return new GitHubError('Token non valido o scaduto.', 401)
  if (res.status === 403 || res.status === 429) {
    const reset = res.headers.get('x-ratelimit-reset')
    const when = reset ? ` (reset alle ${new Date(Number(reset) * 1000).toLocaleTimeString()})` : ''
    return new GitHubError(`Limite di richieste GitHub raggiunto${when}. ${hasToken ? '' : 'Con un token il limite sale da 60 a 5000 richieste/ora.'}`, res.status)
  }
  return new GitHubError(msg, res.status)
}

/** fetch con un paio di tentativi sugli errori di rete e sui 5xx transitori. */
async function fetchRetry(url: string, init?: RequestInit, tries = 3): Promise<Response> {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, init)
      if (res.status >= 500 && i < tries) throw new Error(`HTTP ${res.status}`)
      return res
    } catch (e) {
      if (i >= tries) throw e
      await new Promise((r) => setTimeout(r, 300 * i))
    }
  }
}

async function pool<T>(items: T[], size: number, fn: (t: T) => Promise<void>) {
  let i = 0
  const workers = Array.from({ length: Math.min(size, items.length) }, async () => {
    while (i < items.length) await fn(items[i++])
  })
  await Promise.all(workers)
}
