import type { Ticket } from '../../lib/model'
import { Markdown } from '../../components/Markdown'

/** Descrizione e criteri di accettazione. Il titolo lo dà la sezione che lo contiene. */
export function WorkCard({ t }: { t: Ticket }) {
  const source = t.acceptanceFrom === 'plan' ? t.plan : t.acceptanceFrom === 'story' ? t.doc : undefined
  const path = source?.path ?? t.plan?.path ?? t.doc?.path ?? ''
  return (
    <div>
      <h3>Descrizione</h3>
      {t.description ? <p>{t.description}</p> : <p className="muted small">Nessuna descrizione in tickets.toml o nella story.</p>}
      <div className="row card-subhead">
        <h3>Criteri di accettazione</h3>
        {t.acceptance.length > 0 && source && <span className="muted small">{source === t.plan ? 'dal plan' : 'dalla story'}</span>}
      </div>
      {t.acceptance.length ? (
        <div className="acceptance"><Markdown text={t.acceptance.map((a) => `- ${a}`).join('\n')} path={path} /></div>
      ) : (
        <p className="muted small">Nessun criterio di accettazione nel plan o nella story.</p>
      )}
    </div>
  )
}

/** Verifica: quella di tickets.toml e la sezione Verification del plan. */
export function VerifyCard({ t }: { t: Ticket }) {
  return (
    <div>
      {t.verify && <p>{t.verify}</p>}
      {t.verification && t.plan && (
        <>
          <h3>Dal plan</h3>
          <div className="verification"><Markdown text={t.verification} path={t.plan.path} /></div>
        </>
      )}
    </div>
  )
}
