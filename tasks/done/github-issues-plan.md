# Implementation Plan: github-issues

Source spec: [spec/SPEC-github-issues.md](../../spec/SPEC-github-issues.md) · Modulo precedente: [done/parser-v7-plan.md](./parser-v7-plan.md)

## Overview

Leggere le issue con GraphQL, abbinarle a ticket, epic e initiative, calcolare le differenze e caricarle nell'app, con una riga di stato in Panoramica. Prima un refactor senza cambi di comportamento per alleggerire `model.ts`, poi la lettura (il punto più incerto: forma della risposta GraphQL e permessi del token), poi la logica pura, infine l'integrazione.

Domande aperte della spec risolte: le issue con label di tipo BMAD senza milestone né file locale sono `unadopted`; `built` locale vs `done` su GitHub è segnalato come differenza `status`.

## Architecture Decisions

- **`src/lib/tickets.ts`** prende da `model.ts` la costruzione dei ticket, il contenuto del ticket, i conflitti e la risoluzione delle dipendenze. `model.ts` resta il punto d'ingresso (`buildProject`) e riesporta i tipi: nessun import delle viste cambia.
- **`src/lib/issues.ts`**: `fetchIssues` (unica funzione con rete) + funzioni pure `boardState`, `localState`, `matchIssues`. Il report è indicizzato per chiave di ticket e slug di epic, così le viste future fanno lookup diretti.
- **Label da config**: `TrackerConfig` si estende con `types` e `status` (default dello starter BMAD, sovrascritti da `[tickets.types]`/`[tickets.status]` del progetto).
- **Caricamento in `state.tsx`** separato da quello del progetto: un errore sulle issue non blocca mai l'app.
- **Smoke test live** gira solo con `BMAD_REPO` e `GITHUB_TOKEN`; il token viene passato al comando senza passare dalla chat.

## Task List

### Phase 1: Fondamenta

- [x] Task 1: Spostare ticket e dipendenze in `src/lib/tickets.ts` (refactor, nessun cambio di comportamento)
- [x] Task 2: `fetchIssues` con GraphQL, paginazione ed errori (G1)

### Checkpoint A

- [x] Test e build verdi; smoke test live su page-builder legge 41 issue in una richiesta

### Phase 2: Logica

- [x] Task 3: Label dal config, `boardState` e `localState` (G2)
- [x] Task 4: `matchIssues`: abbinamento, `missing`, `unadopted`, `unpublished` (G3)
- [x] Task 5: Differenze di ticket ed epic (G4)

### Checkpoint B

- [x] Smoke test live: #128 con differenze `status` e `mirror`, #76 ↔ epic, milestone 1 ↔ initiative, niente `unadopted`/`missing`

Esito su page-builder: 6 differenze, tutte reali — #102 rischio (toml low, GitHub medium), #115 senza padre né milestone su GitHub, #121 bloccata da #119 su GitHub ma da #122 nei file, #128 stato e mirror.

### Phase 3: Integrazione

- [x] Task 6: Stato delle issue in `state.tsx`, riga in Panoramica, permesso nella schermata di connessione (G5)

### Checkpoint C (fine modulo)

- [x] Success Criteria della spec
- [x] Browser: Panoramica senza token (messaggio, nessuna richiesta GraphQL) — con token: verifica dell'utente
- [x] Review con `code-review-and-quality`

Esito della review: 6 mutazioni su 6 rilevate dai test di `issues.ts`. `state.tsx` non ha test unitari (il progetto non ha test React): verificato nel browser senza token. Note: un `repo` nel config scritto come URL invece di `owner/repo` dà "repository non trovato"; in Panoramica la lista "Prossimi nell'ordine di build" comprime i titoli lunghi (difetto preesistente, da sistemare con `derived-blocking`).

Dettaglio: [todo.md](./github-issues-todo.md).

## Risks and Mitigations

| Rischio | Impatto | Mitigazione |
|---|---|---|
| Il refactor rompe qualcosa | Medio | Nessun test cambia; smoke test su page-builder prima e dopo |
| Forma GraphQL o permessi diversi dal previsto | Medio | Task 2 subito, verificato dal vivo al Checkpoint A |
| Token non disponibile nel browser headless | Basso | Verifica con token nel browser fatta dall'utente su dev server o sito; nel test automatico il token passa da variabile d'ambiente |
| Repo con molte issue | Basso | 100 per pagina, massimo 20 pagine con avviso |

## Open Questions

Nessuna.
