import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { parseRepoInput } from '../lib/github'
import { clearCache } from '../lib/cache'
import { useProject } from '../state'

export function Connect() {
  const { token, setToken, rememberToken } = useProject()
  const last = localStorage.getItem('bmad-ui.last') ?? ''
  const [input, setInput] = useState(last)
  const [tok, setTok] = useState(token)
  const [remember, setRemember] = useState(rememberToken)
  const [err, setErr] = useState('')
  const [cleared, setCleared] = useState(false)
  const nav = useNavigate()

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const t = parseRepoInput(input)
    if (!t) {
      setErr('Formato non riconosciuto. Usa owner/repo, owner/repo@branch o un URL GitHub.')
      return
    }
    setToken(tok.trim(), remember)
    nav(t.ref ? `/${t.owner}/${t.repo}/${encodeURIComponent(t.ref)}` : `/${t.owner}/${t.repo}`)
  }

  return (
    <div className="center-screen">
      <form className="card connect" onSubmit={submit}>
        <div className="brand big"><span className="logo">B</span> BMAD UI</div>
        <p className="muted">
          Esplora un progetto BMAD direttamente da GitHub: initiative, epic, story, tracciabilità, dipendenze e decisioni. Sola lettura, nessun server.
        </p>
        <label className="field">
          <span>Repository</span>
          <input autoFocus value={input} onChange={(e) => { setInput(e.target.value); setErr('') }} placeholder="owner/repo@branch oppure https://github.com/owner/repo/tree/branch" />
        </label>
        <details className="token-box" open={!!tok}>
          <summary>Token GitHub (per repo privati o oltre 60 richieste/ora)</summary>
          <label className="field">
            <span>Personal access token</span>
            <input type="password" value={tok} onChange={(e) => setTok(e.target.value)} placeholder="github_pat_…" autoComplete="off" />
          </label>
          <p className="muted small">
            Basta un token <em>fine-grained</em> sul solo repository con permessi <strong>Contents: read-only</strong> e, per vedere le issue GitHub dei progetti che le usano, <strong>Issues: read-only</strong>. Resta nel browser e viene inviato solo ad api.github.com.
          </p>
          <label className="check">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Ricorda su questo dispositivo (altrimenti solo per questa scheda)
          </label>
        </details>
        {err && <p className="error-text">{err}</p>}
        <div className="row">
          <button type="submit" className="primary">Apri progetto</button>
          <button
            type="button"
            className="ghost small"
            onClick={async () => {
              await clearCache()
              setCleared(true)
            }}
          >
            {cleared ? 'Cache svuotata ✓' : 'Svuota cache'}
          </button>
        </div>
      </form>
    </div>
  )
}
