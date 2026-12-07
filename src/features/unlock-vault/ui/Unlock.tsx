import { useState, type FormEvent } from 'react'
import { useProject } from '@/entities/project'
import { WrongPassphraseError } from '@/shared/lib/token-vault'

/** Mostrata all'avvio quando c'è un token cifrato salvato: va sbloccato prima di caricare il repository. */
export function Unlock() {
  const { unlockVault, skipUnlock, forgetVault } = useProject()
  const [pass, setPass] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!pass) return
    setBusy(true)
    setErr('')
    try {
      await unlockVault(pass)
    } catch (e) {
      setErr(e instanceof WrongPassphraseError ? 'Passphrase errata.' : `Impossibile sbloccare il token: ${e instanceof Error ? e.message : String(e)}`)
      setBusy(false)
    }
  }

  return (
    <div className="center-screen">
      <form className="card connect" onSubmit={submit}>
        <div className="brand big"><span className="logo">B</span> BMAD UI</div>
        <p className="muted">Su questo dispositivo è salvato un token GitHub cifrato. Inserisci la passphrase per usarlo in questa sessione.</p>
        <label className="field">
          <span>Passphrase</span>
          <input autoFocus type="password" value={pass} onChange={(e) => { setPass(e.target.value); setErr('') }} autoComplete="current-password" disabled={busy} />
        </label>
        {err && <p className="error-text">{err}</p>}
        <div className="row">
          <button type="submit" className="primary" disabled={busy || !pass}>{busy ? 'Sblocco…' : 'Sblocca'}</button>
          <button type="button" className="ghost small" onClick={skipUnlock} disabled={busy}>Continua senza token</button>
          <button
            type="button"
            className="ghost small"
            disabled={busy}
            onClick={() => {
              if (confirm('Eliminare il token salvato da questo dispositivo?')) forgetVault()
            }}
          >
            Dimentica token
          </button>
        </div>
      </form>
    </div>
  )
}
