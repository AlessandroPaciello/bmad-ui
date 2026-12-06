import { NavLink } from 'react-router-dom'
import { useBase } from './ui'

/** Albero e Kanban sono due visualizzazioni degli stessi epic, non due viste a sé. */
export function EpicTabs() {
  const base = useBase()
  return (
    <nav className="view-tabs" aria-label="Visualizzazione degli epic">
      <NavLink to={`${base}/tree`}>Albero</NavLink>
      <NavLink to={`${base}/board`}>Kanban</NavLink>
    </nav>
  )
}
