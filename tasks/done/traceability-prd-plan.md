# Implementation Plan: traceability-prd

Source spec: [spec/SPEC-traceability-prd.md](../spec/SPEC-traceability-prd.md) · Moduli precedenti: [done/](./done/)

## Overview

Prima la lettura pura delle capability della SPEC e la catena requisito → capability → requisiti degli epic → story, con i test; poi la scheda Catena e lo spostamento delle matrici esistenti in una scheda separata, senza modificarle. Verifica su page-builder (15 requisiti, 15 capability) e nel browser a 1180 e 380 px.

## Architecture Decisions

- `src/lib/traceability.ts`: `parseCapabilities`, `initiativeCapabilities`, `capabilityFor`, `buildChain`. Nessuna modifica a modello o parser.
- Solo la SPEC indicata in `sources` dell'initiative; i companion non si leggono. I percorsi si risolvono dalla radice e, se serve, dalla cartella dell'initiative.
- Corrispondenza per numero: `FRn` nei `refs` del requisito, altrimenti `Rn`, contro `CAP-n`.
- Avanzamento: `done` conta solo `status === 'done'`; `review` non è fatto. `none` / `planned` / `active` / `done`.
- Due schede: **Catena** (predefinita) e **Matrici** (il codice attuale, spostato).

## Task List

- [x] Task 1: `traceability.ts` con `parseCapabilities`, risoluzione delle fonti, corrispondenza e catena, con test
- [x] Task 2: scheda Catena (card per requisito, capability, requisiti degli epic, story, avanzamento)
- [x] Task 3: schede Catena / Matrici con le matrici spostate senza modifiche, avvisi comuni, CSS
- [x] Task 4: verifica su page-builder (15 requisiti, 15 capability, R3 → CAP-3), browser 1180 e 380 px

### Checkpoint (fine modulo)

- [x] Success Criteria della spec
- [x] Browser reale senza token: nessun errore, matrici invariate; 1180 e 380 px
- [x] Review

Verifica nel browser reale su page-builder (senza token): 15 card, 15 capability abbinate, nessuna "capability non trovata"; R3 con CAP-3, il requisito dell'epic e 9 story raggruppate per epic (5 fatte); R1 con 7 story e la copertura dichiarata dall'epic Design system. Matrici invariate (2 tabelle). 78 test passano, build verde, nessun errore in console e nessuno sconfinamento a 1180 e 380 px.

Correzioni emerse dal controllo visivo: le story sono raggruppate per epic invece di stipare il titolo dell'epic nella riga (a 380 px il titolo del ticket aveva larghezza zero e si sovrapponeva); aggiunta la copertura dagli epic (`covers`) quando nessun requisito dell'epic cita il requisito.
