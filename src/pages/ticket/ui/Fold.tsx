import type { ReactNode } from 'react'

/**
 * Sezione che parte chiusa e si apre su richiesta (click o tastiera, grazie a `<details>`).
 * Serve a ridurre la densità: il contenuto secondario non sta in primo piano.
 */
export function Fold({ title, hint, flag, children, defaultOpen }: { title: string; hint?: string; flag?: string; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details className="fold" open={defaultOpen}>
      <summary>
        <span className="fold-title">{title}</span>
        {hint && <span className="muted small fold-hint">{hint}</span>}
        {flag && <span className="badge tone-warning fold-flag">{flag}</span>}
      </summary>
      <div className="fold-body">{children}</div>
    </details>
  )
}
