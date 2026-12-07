import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { LoadingScreen, type LoadScreenState } from '../ui/LoadingScreen'

const render = (state: LoadScreenState, onRetry?: () => void) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <LoadingScreen state={state} onRetry={onRetry} target="o/r@main" />
    </MemoryRouter>,
  )

describe('LoadingScreen', () => {
  it('in caricamento mostra il passo e l\'avanzamento', () => {
    const html = render({ kind: 'loading', step: 'Download dei documenti…', done: 25, total: 50 })
    expect(html).toContain('Download dei documenti…')
    expect(html).toContain('25 / 50')
    expect(html).toContain('width:50%')
    expect(html).not.toContain('Ricarica')
  })

  it('errore: dice cosa è successo e offre Ricarica e Torna a Connect', () => {
    const html = render({ kind: 'error', message: 'HTTP 403: rate limit' }, () => {})
    expect(html).toContain('Impossibile caricare il repository')
    expect(html).toContain('<code>o/r@main</code>')
    expect(html).toContain('>Ricarica</button>')
    expect(html).toContain('Torna a Connect')
    expect(html).toContain('href="/"')
    expect(html).toContain('role="alert"')
  })

  it('il dettaglio tecnico c\'è ma è chiuso', () => {
    const html = render({ kind: 'error', message: 'HTTP 403: rate limit' }, () => {})
    expect(html).toContain("Dettagli dell&#x27;errore")
    expect(html).toContain('HTTP 403: rate limit')
    expect(html).toMatch(/<details class="error-details">/)
    expect(html).not.toMatch(/<details class="error-details"[^>]* open/)
  })

  it('senza modo di riprovare resta comunque l\'uscita verso Connect', () => {
    const html = render({ kind: 'error', message: 'boh' })
    expect(html).not.toContain('>Ricarica</button>')
    expect(html).toContain('Torna a Connect')
  })
})
