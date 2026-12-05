# Implementation Plan: ticket-detail

Source spec: [spec/SPEC-ticket-detail.md](../spec/SPEC-ticket-detail.md) · Moduli precedenti: [done/](./done/)

## Overview

Solo presentazione: i dati ci sono già. Prima la funzione pura per lo stato da tutte le fonti, poi la pagina del ticket divisa in card (una per file in `src/views/ticket/`), infine la verifica visiva con dati veri e nel browser.

## Architecture Decisions

- `statusSources(ticket, match?)` in `src/lib/issues.ts`: fonti in ordine plan → story → mirror → GitHub, con quella effettiva marcata (la prima tra le locali presenti, come `rawStatus`).
- `TicketView.tsx` resta il contenitore (dati, navigazione, documenti); le card vanno in `src/views/ticket/`.
- Testi dai file sempre con `Markdown`.

## Task List

- [x] Task 1: `statusSources` con test
- [x] Task 2: Testata (D1), Criteri (D2), Verifica (D3)
- [x] Task 3: Stato e differenze (D4), Conflitti (D5)
- [x] Task 4: Requisiti coperti (D6) e layout a due colonne (D7)

### Checkpoint (fine modulo)

- [ ] Success Criteria della spec (parte con token: render statico con le issue lette da `gh`)
- [ ] Browser reale senza token: pagina del ticket senza errori, documenti come prima; 1180 e 380 px
- [ ] Review

## Risks and Mitigations

| Rischio | Impatto | Mitigazione |
|---|---|---|
| Pagina più lunga e affollata | Medio | Card compatte, scenari comprimibili, documenti invariati sotto |
| Markdown dei criteri con sintassi inattesa | Basso | Stesso componente `Markdown` dei documenti |

## Open Questions

Nessuna.
