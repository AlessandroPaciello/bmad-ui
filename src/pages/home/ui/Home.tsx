import { useLayoutMode } from '@/shared/lib/view-mode'
import { ClientStatus } from './ClientStatus'
import { Situation } from './Situation'

/** La pagina iniziale: la Situazione completa, o "A che punto siamo" nella Vista cliente. */
export function Home() {
  return useLayoutMode() === 'cliente' ? <ClientStatus /> : <Situation />
}
