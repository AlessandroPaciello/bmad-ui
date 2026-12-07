import { useCallback, useEffect, useState } from 'react'
import { useOutletContext, useSearchParams } from 'react-router-dom'
import { parseViewMode, type ViewMode } from '@/shared/config'

const KEY = 'bmad-ui.view'

function stored(): ViewMode {
  try {
    return parseViewMode(localStorage.getItem(KEY)) ?? 'completa'
  } catch {
    return 'completa'
  }
}

function persist(mode: ViewMode) {
  try {
    localStorage.setItem(KEY, mode)
  } catch {
    /* storage non disponibile: la scelta vale per questa sessione */
  }
}

/**
 * Vista cliente / completa. Il valore nell'indirizzo (`?vista=cliente`) vince su quello salvato:
 * così il link che il PM condivide apre la Vista cliente, e da lì la scelta resta anche navigando.
 */
export function useViewMode(): [ViewMode, (mode: ViewMode) => void] {
  const [params, setParams] = useSearchParams()
  const fromUrl = parseViewMode(params.get('vista'))
  const [mode, setMode] = useState<ViewMode>(() => fromUrl ?? stored())

  useEffect(() => {
    if (fromUrl) {
      setMode(fromUrl)
      persist(fromUrl)
    }
  }, [fromUrl])

  const choose = useCallback(
    (next: ViewMode) => {
      setMode(next)
      persist(next)
      setParams(
        (p) => {
          const n = new URLSearchParams(p)
          if (next === 'cliente') n.set('vista', 'cliente')
          else n.delete('vista')
          return n
        },
        { replace: true },
      )
    },
    [setParams],
  )

  return [mode, choose]
}

/** Cosa il layout del repository passa alle pagine: la vista scelta. */
export interface LayoutContext {
  mode: ViewMode
}

/** La vista (cliente o completa) dentro una pagina del repository; "completa" se non c'è un layout intorno. */
export function useLayoutMode(): ViewMode {
  return useOutletContext<LayoutContext | undefined>()?.mode ?? 'completa'
}
