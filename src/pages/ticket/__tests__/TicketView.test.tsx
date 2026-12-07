import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { build } from '@/entities/project/__tests__/helpers'

const O = '_bmad-output/initiative-x'
const T = `${O}/tickets`
const EA = `${T}/epic-a`

const project = build({
  [`${O}/initiative-x.md`]: `---\ntype: initiative\ntitle: X\nsources: [${O}/spec-x/SPEC.md]\n---\n\n## Requirements\n\n**R1 (FR1):** Pannello proprietà\n`,
  [`${O}/spec-x/SPEC.md`]: `---\nid: SPEC-x\n---\n\n# SPEC X\n\nContratto.\n`,
  [`${O}/arch/arch-epic-1.md`]: `---\ntype: architecture-epic\n---\n# Architettura Editor\n\nTesto.\n`,
  [`${T}/tickets.toml`]: `[[epic]]\nid = 1\nslug = "epic-a"\ntitle = "Editor"\n`,
  [`${EA}/epic-a.md`]: `---\ntype: epic\ntitle: Editor\nparent: initiative-x\n---\n\n## Requirements\n\n**R1 (parent R1):** Il pannello mostra le proprietà.\n`,
  [`${EA}/tickets/tickets.toml`]:
    `[[entry]]\nid = 1\ntitle = "Modello"\nrisk = "high"\n\n` +
    `[[entry]]\nid = 2\ntitle = "Pannello proprietà"\nafter = [1]\ncovers = ["R1"]\n\n` +
    `[[entry]]\nid = 3\ntitle = "Shortcut"\n`,
  [`${EA}/tickets/story-uno.md`]: `---\nid: 1\ntype: story\ntitle: Modello\nstatus: backlog\nrisk: low\n---\n\nStory.\n`,
  [`${EA}/tickets/story-due.md`]: `---\nid: 2\ntype: story\ntitle: Pannello proprietà\nstatus: backlog\n---\n\nStory.\n\n## Acceptance Criteria\n\n- Mostra i campi\n`,
  [`${EA}/tickets/story-due-plan.md`]:
    `---\nticket: 2\nstatus: in-progress\n---\n\n## Tasks & Acceptance\n\n**Execution:**\n- [x] \`schema.ts\` -- schema dati\n- [x] Componente PropertyField\n- [ ] Validazione input\n  - [ ] sotto-passo\n- [ ] Test e2e del pannello\n\n**Acceptance Criteria:**\n- Mostra i campi\n`,
  [`${EA}/tickets/story-tre.md`]: `---\nid: 3\ntype: story\ntitle: Shortcut\nstatus: backlog\n---\n\nStory.\n`,
})

vi.mock('@/entities/project/model/store', () => ({
  useReady: () => ({ project, issues: { kind: 'off', store: 'repo' }, repo: { owner: 'o', repo: 'r', ref: 'main' } }),
}))

const { TicketView } = await import('../ui/TicketView')

function render(id: string) {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[`/o/r/main/ticket/epic-a/${id}`]}>
      <Routes>
        <Route path="/:owner/:repo/:ref/ticket/:epic/:id" element={<TicketView />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('TicketView', () => {
  const html = render('2')

  it('la checklist del plan sta in alto, prima di ogni sezione chiusa', () => {
    const steps = html.indexOf('Passi del plan')
    expect(steps).toBeGreaterThan(-1)
    expect(html.indexOf('class="fold"')).toBeGreaterThan(steps)
    expect(html).toContain('2 / 4')
  })

  it('ogni passo dice anche a parole se è fatto o da fare, senza i sotto-passi', () => {
    expect(html).toContain('Fatto: ')
    expect(html).toContain('Da fare: ')
    expect(html).toContain('<code>schema.ts</code>')
    expect(html).toContain('Validazione input')
    expect(html).not.toContain('sotto-passo')
  })

  it('le sezioni secondarie partono chiuse', () => {
    const folds = html.match(/<details class="fold"[^>]*>/g) ?? []
    expect(folds.length).toBeGreaterThanOrEqual(4)
    expect(folds.every((d) => !d.includes(' open'))).toBe(true)
    for (const title of ['Story', 'Requisiti coperti', 'Stato per fonte']) expect(html).toContain(`>${title}</span>`)
  })

  it('relazioni: aspetta, sblocca e link al grafo dell\'epic', () => {
    expect(html).toContain('Relazioni')
    expect(html).toContain('Aspetta')
    expect(html).toContain('Sblocca')
    expect(html).toContain('/o/r/main/graph?epic=epic-a')
  })

  it('"Impatto a valle" sta accanto a "Sblocca" e porta alla vista Impatto di questa story', () => {
    const sblocca = html.indexOf('>Sblocca</h3>')
    const impatto = html.indexOf('Impatto a valle')
    expect(sblocca).toBeGreaterThan(-1)
    expect(impatto).toBeGreaterThan(sblocca)
    expect(impatto - sblocca).toBeLessThan(250)
    expect(html).toContain('/o/r/main/impact?ticket=epic-a%232')
  })

  it('"Da leggere prima": SPEC e architettura dell\'epic', () => {
    expect(html).toContain('Da leggere prima')
    expect(html).toContain('SPEC X')
    expect(html).toContain('Architettura Editor')
  })

  it('senza plan: avviso con uscite, la story come riferimento, nessuna checklist', () => {
    const h = render('3')
    expect(h).toContain('Questa story non ha un plan')
    expect(h).toContain('Apri la story')
    expect(h).toContain("Vai all&#x27;epic")
    expect(h).not.toContain('Passi del plan')
  })

  it('un conflitto tra toml e story è segnalato sulla sezione chiusa', () => {
    const h = render('1')
    expect(h).toContain('⚠ 1 conflitto')
    expect((h.match(/<details class="fold"[^>]*>/g) ?? []).every((d) => !d.includes(' open'))).toBe(true)
  })

  it('ticket inesistente: messaggio, non un errore', () => {
    expect(render('99')).toContain('Ticket non trovato')
  })
})
