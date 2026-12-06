import { Link } from 'react-router-dom'

/** Stato del caricamento di un repository (lo stesso di `useProject().state`). */
export type LoadScreenState =
  | { kind: 'idle' }
  | { kind: 'loading'; step: string; done?: number; total?: number }
  | { kind: 'error'; message: string }
  | { kind: 'ready' }

/**
 * Caricamento di un repository: avanzamento, oppure l'errore. Senza menu, perché senza repository non c'è niente da
 * navigare. L'errore dice cosa fare: ricaricare o tornare a Connect (per cambiare repository o token); il dettaglio
 * tecnico sta in una sezione chiusa.
 */
export function LoadingScreen({ state, onRetry, target }: { state: LoadScreenState; onRetry?: () => void; target?: string }) {
  if (state.kind === 'error') {
    return (
      <div className="center-screen">
        <div className="card error-card" role="alert">
          <h2>Impossibile caricare il repository</h2>
          <p>{target ? <code>{target}</code> : 'Il repository'} non si può leggere in questo momento. Controlla la connessione o riprova tra poco; se il repository è privato serve un token.</p>
          <div className="row wrap">
            {onRetry && <button className="primary" onClick={onRetry}>Ricarica</button>}
            <Link className="button ghost" to="/">Torna a Connect</Link>
          </div>
          <details className="error-details">
            <summary>Dettagli dell'errore</summary>
            <pre className="code">{state.message}</pre>
          </details>
        </div>
      </div>
    )
  }
  return (
    <div className="center-screen">
      <div className="loading" role="status">
        <div className="spinner" />
        <p>{state.kind === 'loading' ? state.step : 'Caricamento…'}</p>
        {state.kind === 'loading' && state.total ? (
          <div className="progress"><div style={{ width: `${((state.done ?? 0) / state.total) * 100}%` }} /></div>
        ) : null}
        {state.kind === 'loading' && state.total ? <p className="muted small">{state.done} / {state.total}</p> : null}
      </div>
    </div>
  )
}
