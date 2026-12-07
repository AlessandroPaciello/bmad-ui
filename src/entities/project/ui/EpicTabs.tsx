import { NavLink } from 'react-router-dom'
import { useBase } from '@/shared/lib/router'

/**
 * Albero e Kanban sono due visualizzazioni degli stessi epic, non due viste a sé.
 * Accanto, il collegamento al grafo delle dipendenze (di un epic, se se ne sta guardando uno).
 */
export function EpicTabs({ epic }: { epic?: string }) {
  const base = useBase()
  return (
    <div className="view-tabs-row">
      <nav className="view-tabs" aria-label="Visualizzazione degli epic">
        <NavLink to={`${base}/tree`}>Albero</NavLink>
        <NavLink to={`${base}/board`}>Kanban</NavLink>
      </nav>
      <NavLink className="small" to={epic ? `${base}/graph?epic=${encodeURIComponent(epic)}` : `${base}/graph`}>Grafo dipendenze →</NavLink>
    </div>
  )
}
