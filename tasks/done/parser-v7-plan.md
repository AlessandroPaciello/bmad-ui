# Implementation Plan: parser-v7

Source spec: [spec/SPEC-parser-v7.md](../../spec/SPEC-parser-v7.md)

## Overview

Allineare `src/lib` a BMAD 7 in sei passi piccoli, uno per requisito della spec (P1–P6). Ogni passo parte da un test rosso in `model.test.ts`, aggiunge la sua asserzione allo smoke test su page-builder e lascia app e build funzionanti. Le viste cambiano solo dove un tipo cambia.

## Architecture Decisions

- **Le dipendenze si risolvono al build del progetto**, non nelle viste. `buildProject` costruisce per ogni initiative un indice (ticket per epic, epic per id e per slug, tracker id) e assegna `deps` a ogni ticket e `gatedBy` a ogni epic. `resolveAfter` sparisce: `Graph` e `TicketView` leggono `t.deps`. Così `derived-blocking` riusa lo stesso dato.
- **Lo stato effettivo non cambia regola** (plan → story → `tracker_status` → entry); si aggiungono solo i campi separati. Le viste mostrano gli stessi stati di oggi, tranne `built`/`dropped` che ora finiscono nel gruppo giusto.
- **Colonna `dropped` nel Kanban solo se non vuota**, come `blocked` oggi. Stile `st-dropped` neutro e attenuato.
- **I contenuti del ticket (P4) si estraggono con `section()`** già presente in `frontmatter.ts`, più un helper per la lista dopo un'etichetta in grassetto.
- **Smoke test**: `real.test.ts` cerca i ticket per epic slug e id, così le asserzioni restano leggibili; gira solo con `BMAD_REPO`.

## Task List

### Phase 1: Fondamenta (rischio più alto prima)

- [x] Task 1: Stati v7 e stati separati (P1)
- [x] Task 2: Risoluzione delle dipendenze a livello di initiative (P2)

### Checkpoint A

- [x] `npm test` e `npm run build` verdi; smoke test su page-builder verde
- [x] Nel browser: Kanban e Dipendenze di page-builder come prima, con i nuovi stati

### Phase 2: Dati per i moduli successivi

- [x] Task 3: Campi tracker su initiative/epic/ticket e config dello store (P3)
- [x] Task 4: Criteri di accettazione, task, verification, scenari (P4)
- [x] Task 5: Conflitti tickets.toml ↔ story (P5)
- [x] Task 6: Covers risolti sul requisito padre (P6)

### Checkpoint B (fine modulo)

- [x] Tutti i Success Criteria della spec soddisfatti
- [x] Verifica nel browser di Struttura, Kanban, Dipendenze, Ticket
- [x] Review (`code-review-and-quality`) prima del merge

Esito della review: corretto un avviso duplicato per gli `after` non risolti (confronto toml ↔ story); aggiunto il caso "numero tra virgolette" con un ticket che ha la story, scoperto con una mutazione sopravvissuta. Da tenere presente: `model.ts` è a ~700 righe, prima di `github-issues` conviene spostare ticket e dipendenze in `src/lib/tickets.ts`; gli id alfanumerici dei ticket (ammessi da BMAD) non sono ancora supportati dal modello, come prima.

Dettaglio dei task: [todo.md](./todo.md).

## Risks and Mitigations

| Rischio | Impatto | Mitigazione |
|---|---|---|
| Spostare la risoluzione di `after` rompe il grafo intra-epic | Medio | Test sul comportamento attuale prima di spostare il codice; controllo nel browser al Checkpoint A |
| Forme di `after` non viste in page-builder (alfanumeriche, nome file) | Basso | Fixture dedicate copiate dalle regole di `tickets.py` `_resolve` |
| Il formato del plan cambia tra versioni di BMAD | Basso | Estrazione tollerante: sezione assente = lista vuota, nessun errore |
| Il repo di prova cambia su `develop` | Basso | Lo smoke test è opzionale; i valori attesi sono documentati nella spec |

## Open Questions

Nessuna.
