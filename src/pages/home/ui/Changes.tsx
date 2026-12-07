import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { IssuesState } from '@/entities/project'
import type { Project } from '@/entities/project'
import { PERIOD_LABEL, changesSince, relativeDay, sinceFor, type Change, type Period } from '@/entities/project'
import { fileHref } from '@/shared/lib/router'
import { ticketHref } from '@/entities/project'

const clip = (s: string, n = 140) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s)

/**
 * Cosa è cambiato nel periodo scelto: di norma dall'ultima visita (il browser la ricorda). Alla prima visita
 * non c'è un'ultima visita: si parte dagli ultimi 7 giorni e lo dice.
 */
export function Changes({ project, issues, base, prev, now }: { project: Project; issues: IssuesState; base: string; prev?: number; now: number }) {
  const [period, setPeriod] = useState<Period>('visit')
  const { since, fallback } = sinceFor(period, prev, now)
  const changes = changesSince(project, issues.kind === 'ready' ? issues.report : undefined, since)
  const label = fallback ? PERIOD_LABEL['7d'] : PERIOD_LABEL[period]

  return (
    <section className="card" aria-labelledby="changed-h">
      <div className="measure-head">
        <h2 id="changed-h" className="card-title">Cosa è cambiato</h2>
        <label className="period">
          <span className="sr-only">Periodo</span>
          <select value={period} onChange={(e) => setPeriod(e.target.value as Period)} aria-label="Periodo">
            {(Object.keys(PERIOD_LABEL) as Period[]).map((p) => <option key={p} value={p}>{PERIOD_LABEL[p]}</option>)}
          </select>
        </label>
      </div>

      {fallback && (
        <p className="callout small" role="note">
          <strong>Prima visita.</strong> Non c'è ancora un'ultima visita da cui partire: mostro gli ultimi 7 giorni. Cambia il periodo quando vuoi.
        </p>
      )}

      {changes.length ? (
        <ul className="plain-list changes">
          {changes.map((c, i) => (
            <li key={i} className="change">
              <ChangeLine c={c} base={base} />
              <span className="muted small num change-when">{relativeDay(c.at, now)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted small">Niente di nuovo ({label.toLowerCase()}). Prova un periodo più lungo.</p>
      )}

      {issues.kind !== 'ready' && (
        <p className="muted small">Le story chiuse non compaiono: i file non dicono quando sono state chiuse, lo sanno solo le issue GitHub.</p>
      )}
      <p className="measure-link"><Link to={`${base}/timeline`}>Tutte le decisioni →</Link></p>
    </section>
  )
}

function ChangeLine({ c, base }: { c: Change; base: string }) {
  switch (c.kind) {
    case 'closed':
      return <span><span aria-hidden="true">● </span>Story <Link to={ticketHref(base, c.ticket)}><span className="muted num">#{c.ticket.id}</span> {c.ticket.title}</Link> chiusa</span>
    case 'decision':
      return <span><span aria-hidden="true">◆ </span>Decisione: <Link to={fileHref(base, c.file)}>{clip(c.text)}</Link></span>
    case 'doc':
      return <span><span aria-hidden="true">❐ </span>Documento aggiornato: <Link to={fileHref(base, c.doc.path)}>{c.doc.title}</Link></span>
  }
}
