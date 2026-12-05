# Implementation Plan: derived-blocking

Source spec: [spec/SPEC-derived-blocking.md](../spec/SPEC-derived-blocking.md) · Moduli precedenti: [done/](./done/)

## Overview

Prima la regola pura (prerequisiti `after` e gate degli epic, blocco derivato) con i test; poi il Kanban, la pagina del ticket e infine l'estrazione del layout del grafo con la vista "Tutti gli epic". Verifica su page-builder (#32, #38) e su una fixture con dipendenza cross-epic.

## Architecture Decisions

- `src/lib/blocking.ts` con `afterMet`, `gateMet`, `waitingOn`, `blockInfo`: nessun cambio al modello.
- Kanban: la colonna Bloccati unisce espliciti e derivati; i derivati non restano in Backlog/Pronto; Fatto limitato a 8 con pulsante.
- Pagina ticket: stato di ogni dipendenza e avviso di blocco; badge `in attesa` in testata solo per il derivato.
- `src/lib/graph.ts`: layout puro su un insieme di ticket, con modalità "Tutti gli epic"; `Graph.tsx` resta la vista.

## Task List

- [x] Task 1: `blocking` con test
- [x] Task 2: Kanban (colonna Bloccati, attesa, Fatto a 8)
- [x] Task 3: pagina del ticket (dipendenze, avviso, badge)
- [ ] Task 4: grafo estratto, tutti gli epic, nodi chiusi attenuati, test

### Checkpoint (fine modulo)

- [ ] Success Criteria della spec (page-builder: 2 bloccati, #32 e #38, Fatto compressa)
- [ ] Browser reale senza token: nessun errore, dipendenze e documenti come prima; 1180 e 380 px
- [ ] Review

## Risks and Mitigations

| Rischio | Impatto | Mitigazione |
|---|---|---|
| Regola diversa da BMAD | Medio | Test a tabella sulle soglie (review, done, dropped, gate) |
| Grafo unico troppo largo | Basso | Scorrimento orizzontale già presente, nodi attenuati |
| Colonna Fatto compressa nasconde ticket | Basso | Conteggio totale e pulsante "Mostra tutti" |

## Open Questions

Nessuna.
