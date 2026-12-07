import { Children, cloneElement, isValidElement, useId, useState, type ReactNode } from 'react'
import { splitTerms, type GlossaryEntry } from '../model/glossary'

/**
 * Un termine BMAD con la spiegazione a richiesta: al clic (o con Invio) si apre una nota sul posto, senza cambiare pagina.
 * Il termine resta quello di BMAD; la spiegazione non è mai imposta.
 */
export function Term({ entry, children }: { entry: GlossaryEntry; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <>
      <button type="button" className="term" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen((o) => !o)}>
        {children}
      </button>
      {open && (
        <span id={id} role="note" className="term-note">
          <strong>{entry.term}</strong>: {entry.definition}
        </span>
      )}
    </>
  )
}

/** Evidenzia i termini del glossario nel testo di un blocco (anche dentro grassetto e corsivo). */
export function withTerms(children: ReactNode, seen: Set<string> = new Set()): ReactNode {
  return Children.map(children, (child) => {
    if (typeof child === 'string') {
      return splitTerms(child, seen).map((part, i) => (typeof part === 'string' ? part : <Term key={i} entry={part.entry}>{part.text}</Term>))
    }
    if (isValidElement<{ children?: ReactNode }>(child) && (child.type === 'strong' || child.type === 'em')) {
      return cloneElement(child, undefined, withTerms(child.props.children, seen))
    }
    return child
  })
}
