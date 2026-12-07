import { EmptyState } from '@/shared/ui'
import { useBase } from '@/shared/lib/router'

/** Un indirizzo del repository che non corrisponde a nessuna pagina (un link vecchio o scritto male). */
export function PageNotFound() {
  const base = useBase()
  return (
    <EmptyState title="Pagina non trovata" exits={[{ label: 'Torna alla Situazione', to: base, primary: true }, { label: 'Apri il percorso di lettura', to: `${base}/reading` }]}>
      Non c'è una pagina a questo indirizzo. Può essere un link vecchio: dalla Situazione si raggiunge tutto il resto, oppure cerca per titolo o numero.
    </EmptyState>
  )
}
