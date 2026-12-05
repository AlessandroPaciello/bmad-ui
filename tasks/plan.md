# Implementation Plan: issues-view

Source spec: [spec/SPEC-issues-view.md](../spec/SPEC-issues-view.md) · Moduli precedenti: [done/](./done/)

## Overview

Una vista **Issue** con riepilogo, milestone e tre schede (Differenze, Da sistemare, Tutte le issue), il chip della issue nel Kanban e i collegamenti da menu e Panoramica. Prima le funzioni pure di presentazione con i test, poi i componenti condivisi, poi la vista scheda per scheda, infine Kanban e collegamenti.

## Architecture Decisions

- **Funzioni pure in `src/lib/issues.ts`**: `driftRows(project, report, filtro)` (righe in ordine di build, filtri per tipo, epic e ticket) e `filterIssues(report, filtro)` (testo, stato GitHub, abbinate). Le viste non contengono logica di filtro.
- **`IssueChip`** in `src/components/IssueChip.tsx`: unico modo di mostrare un numero di issue (V7), riusato da vista, Kanban e in futuro da `ticket-detail`. Anche i valori di `parent`/`blockedBy` nelle differenze (`#76`) diventano chip.
- **`reloadIssues()`** in `state.tsx` riusa `loadIssues` sul progetto corrente: "Rileggi issue" non ricarica i file.
- **Filtri nell'URL** solo per `ticket` (`issues?ticket=<key>`, usato dal Kanban); gli altri filtri restano stato locale.
- **Etichette e spiegazioni delle differenze** in una tabella `DRIFT_INFO` accanto ai tipi, così vista e Kanban usano gli stessi testi.

## Task List

### Phase 1: Dati e componenti

- [x] Task 1: `driftRows`, `filterIssues`, `DRIFT_INFO` con test
- [x] Task 2: `IssueChip`, `reloadIssues`, rotta `issues` e voce di menu condizionale con conteggio

### Checkpoint A

- [x] Test e build verdi; nel browser la voce di menu e la vista vuota con il messaggio sul token

### Phase 2: Vista

- [x] Task 3: Riepilogo, milestone e scheda Differenze con filtri (V2, V3)
- [x] Task 4: Schede Da sistemare e Tutte le issue (V4, V5)

### Phase 3: Collegamenti

- [ ] Task 5: Chip e segnale `≠ n` nel Kanban, link dalla Panoramica, filtro `?ticket=` (V6, V1)

### Checkpoint B (fine modulo)

- [ ] Success Criteria della spec (parte con token verificata dall'utente)
- [ ] Browser e accessibilità di base (schede, filtri, tabella)
- [ ] Review con `code-review-and-quality`

Dettaglio: [todo.md](./todo.md).

## Risks and Mitigations

| Rischio | Impatto | Mitigazione |
|---|---|---|
| La vista con dati veri non è verificabile nel browser automatico (serve il token) | Medio | Logica nelle funzioni pure testate con fixture che riproducono le 6 differenze di page-builder; verifica finale dell'utente con l'elenco atteso |
| Kanban più affollato | Basso | Chip e segnale solo se c'è una issue abbinata; dimensioni come i chip esistenti |

## Open Questions

Nessuna.
