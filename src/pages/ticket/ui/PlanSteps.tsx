import { Link } from 'react-router-dom'
import type { Epic, Ticket } from '@/entities/project'
import { fileHref } from '@/shared/lib/router'

/** Testo con `codice` tra apici inversi reso come <code>. */
function Inline({ text }: { text: string }) {
  return (
    <>
      {text.split(/(`[^`]+`)/).map((part, i) =>
        part.startsWith('`') && part.endsWith('`') && part.length > 2 ? <code key={i}>{part.slice(1, -1)}</code> : <span key={i}>{part}</span>,
      )}
    </>
  )
}

/**
 * I passi del plan sono le attività da svolgere: stanno in alto, ben visibili. Lo stato di ogni passo è
 * anche scritto (non solo nel simbolo). Senza passi la scheda dice perché e dove guardare.
 */
export function PlanSteps({ t, epic, base }: { t: Ticket; epic: Epic; base: string }) {
  if (t.steps.length) {
    return (
      <section className="card plan-steps" aria-labelledby="steps-h">
        <div className="card-head">
          <h2 id="steps-h" className="card-title">Passi del plan</h2>
          <span className="muted small num">{t.tasks.done} / {t.tasks.total}</span>
        </div>
        <ol className="plain-list steps-list">
          {t.steps.map((s, i) => (
            <li key={i} className={s.done ? 'step done' : 'step'}>
              <span className="step-mark" aria-hidden="true">{s.done ? '☑' : '☐'}</span>
              <span className="sr-only">{s.done ? 'Fatto: ' : 'Da fare: '}</span>
              <span className="step-text"><Inline text={s.text} /></span>
            </li>
          ))}
        </ol>
      </section>
    )
  }

  return (
    <section className="callout small plan-missing" role="note" aria-labelledby="steps-h">
      <strong id="steps-h">{t.plan ? 'Il plan non ha passi da spuntare' : 'Questa story non ha un plan'}</strong>
      <p>{t.plan ? 'Non c\'è una checklist di attività: la story qui sotto è il riferimento.' : 'Non ci sono passi da svolgere. Qui sotto la story come riferimento.'}</p>
      <div className="row wrap">
        {t.plan && <Link className="button" to={fileHref(base, t.plan.path)}>Apri il plan</Link>}
        {t.doc && <Link className={t.plan ? 'button ghost' : 'button'} to={fileHref(base, t.doc.path)}>Apri la story</Link>}
        <Link className="button ghost" to={epic.doc ? fileHref(base, epic.doc.path) : `${base}/tree`}>Vai all'epic</Link>
      </div>
    </section>
  )
}
