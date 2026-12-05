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

- [x] Success Criteria della spec (parte con token: render statico con le issue lette da `gh`)
- [x] Browser reale senza token: pagina del ticket senza errori, documenti come prima; 1180 e 380 px
- [x] Review

Verifica visiva con dati veri: pagine statiche dei ticket 27, 41 e uno di Fondamenta, rese con il componente vero dai file del clone e dalle issue lette con il login di `gh`, controllate a 1180 e 380 px. Correzioni emerse: nessuno sconfinamento orizzontale a 380 px (`min-width: 0` sulle colonne, etichetta `Mirror` al posto di `Mirror (tracker_status)`); fonte dei criteri esplicita nel parser (`acceptanceFrom`) invece che dedotta dal testo; `requirementFor` condiviso con `parentCovers`. Nota: il ticket 41 ha solo mirror e GitHub perché la story non ha `status` e non c'è un plan, non quattro fonti come ipotizzato nella prima stesura della spec.

## Risks and Mitigations

| Rischio | Impatto | Mitigazione |
|---|---|---|
| Pagina più lunga e affollata | Medio | Card compatte, scenari comprimibili, documenti invariati sotto |
| Markdown dei criteri con sintassi inattesa | Basso | Stesso componente `Markdown` dei documenti |

## Open Questions

Nessuna.
