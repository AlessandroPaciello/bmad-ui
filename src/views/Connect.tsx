import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { parseRepoInput } from '../lib/github'
import { clearCache } from '../lib/cache'
import { useProject } from '../state'

export function Connect() {
  const { token, setToken, hasVault, saveVault, forgetVault, askUnlock } = useProject()
  const last = localStorage.getItem('bmad-ui.last') ?? ''
  const [input, setInput] = useState(last)
  const [tok, setTok] = useState(token)
  const [remember, setRemember] = useState(hasVault)
  const [pass, setPass] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [cleared, setCleared] = useState(false)
  const nav = useNavigate()

  const trimmed = tok.trim()
  // Serve una passphrase solo se c'è un token nuovo da cifrare; quello già salvato e sbloccato non va ricifrato.
  const needPass = remember && !!trimmed && !(hasVault && trimmed === token)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const t = parseRepoInput(input)
    if (!t) {
      setErr('Formato non riconosciuto. Usa owner/repo, owner/repo@branch o un URL GitHub.')
      return
    }
    if (needPass && pass.length < 8) {
      setErr('Per salvare il token serve una passphrase di almeno 8 caratteri.')
      return
    }
    setBusy(true)
    try {
      if (!remember) forgetVault()
      else if (needPass) await saveVault(trimmed, pass)
    } catch (e) {
      setErr(`Impossibile salvare il token: ${e instanceof Error ? e.message : String(e)}`)
      setBusy(false)
      return
    }
    setToken(trimmed)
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
        <details className="token-box" open={!!tok || hasVault}>
          <summary>Token GitHub (per repo privati o oltre 60 richieste/ora)</summary>
          <label className="field">
            <span>Personal access token</span>
            <input type="password" value={tok} onChange={(e) => setTok(e.target.value)} placeholder="github_pat_…" autoComplete="off" />
          </label>
          <p className="muted small">
            Basta un token <em>fine-grained</em> sul solo repository con permessi <strong>Contents: read-only</strong> e, per vedere le issue GitHub dei progetti che le usano, <strong>Issues: read-only</strong>. Viene inviato solo ad api.github.com.
          </p>
          {hasVault && !token && (
            <p className="small">
              C'è un token salvato su questo dispositivo.{' '}
              <button type="button" className="ghost small" onClick={askUnlock}>Sbloccalo con la passphrase</button>
            </p>
          )}
          <label className="check">
            <input type="checkbox" checked={remember} onChange={(e) => { setRemember(e.target.checked); setErr('') }} /> Ricorda su questo dispositivo (cifrato con una passphrase)
          </label>
          {needPass && (
            <label className="field">
              <span>Passphrase</span>
              <input type="password" value={pass} onChange={(e) => { setPass(e.target.value); setErr('') }} autoComplete="new-password" placeholder="almeno 8 caratteri" />
            </label>
          )}
          <p className="muted small">
            {remember
              ? 'Nel browser resta solo il token cifrato (AES-GCM): a ogni apertura della pagina ti verrà chiesta la passphrase, che non viene mai salvata. Se la dimentichi, basta reinserire il token.'
              : 'Il token resta solo in memoria: ricaricando la pagina va reinserito. Togliendo la spunta si cancella anche quello eventualmente salvato.'}
          </p>
        </details>
        {err && <p className="error-text">{err}</p>}
        <div className="row">
          <button type="submit" className="primary" disabled={busy}>{busy ? 'Cifratura…' : 'Apri progetto'}</button>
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
