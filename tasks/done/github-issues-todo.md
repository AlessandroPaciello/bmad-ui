# Todo: github-issues

Spec: [spec/SPEC-github-issues.md](../../spec/SPEC-github-issues.md) · Piano: [plan.md](./plan.md)

Comandi: `npm test` · `BMAD_REPO=<clone di page-builder> GITHUB_TOKEN=<token> npm test` · `npm run build`

## Task 1: Spostare ticket e dipendenze in `src/lib/tickets.ts`

**Descrizione:** Refactor senza cambi di comportamento. Escono da `model.ts`: `buildTickets`, `ticketContent`, `listItems`, `afterLabel`, `parentCovers`, `resolveDeps`, conflitti e relativi tipi. `model.ts` riesporta i tipi pubblici.

**Criteri di accettazione:**
- [x] Nessun test modificato, tutti verdi (anche lo smoke test su page-builder)
- [x] Nessun import delle viste cambiato
- [x] `model.ts` sotto le 450 righe

**Verifica:** `npm test` · `BMAD_REPO=… npm test` · `npm run build`

**Dipendenze:** nessuna · **File:** `src/lib/model.ts`, `src/lib/tickets.ts` · **Dimensione:** S

## Task 2: `fetchIssues` (G1)

**Descrizione:** Query GraphQL su `repository.issues` (stati tutti, 100 per pagina, cursore, massimo 20 pagine) con i campi di `GhIssue`; errori distinti per token assente, 401, permessi (`FORBIDDEN`/"Resource not accessible"), repository non trovato, limite di richieste.

**Criteri di accettazione:**
- [x] Con `fetch` simulato: due pagine unite, campi mappati (`parent`, `blockedBy`, `milestone`, `stateReason`)
- [x] Ognuno dei 5 errori produce il suo messaggio; senza token nessuna chiamata a `fetch`
- [x] Il token non compare in nessun messaggio di errore

**Verifica:** `npm test` · smoke live: 41 issue su page-builder in una richiesta

**Dipendenze:** nessuna · **File:** `src/lib/issues.ts`, `src/lib/__tests__/issues.test.ts`, `src/lib/__tests__/real.test.ts` · **Dimensione:** S

## Checkpoint A

- [x] Test e build verdi; lettura dal vivo riuscita

## Task 3: Label dal config, `boardState`, `localState` (G2)

**Descrizione:** `TrackerConfig` aggiunge `types` e `status` con i default dello starter BMAD, sovrascritti da `[tickets.types]`/`[tickets.status]`. `boardState` dà lo stato GitHub della issue; `localState` applica `STATE_OF` allo status del plan.

**Criteri di accettazione:**
- [x] `CLOSED`+`NOT_PLANNED`/`DUPLICATE` → dropped; altro `CLOSED` → done; `OPEN` → label di stato, altrimenti backlog
- [x] Label di stato ridefinita nel config (es. `review = "in-review"`) riconosciuta
- [x] `localState` per gli 8 stati BMAD e per il plan assente

**Verifica:** `npm test` · **Dipendenze:** Task 2 · **File:** `src/lib/issues.ts`, `src/lib/model.ts`, test · **Dimensione:** S

## Task 4: `matchIssues` (G3)

**Descrizione:** Abbinamento per `tracker_id` di ticket, epic (issue) e initiative (milestone); liste `missing`, `unadopted` (label di tipo BMAD o milestone di un'initiative), conteggio `unpublished`.

**Criteri di accettazione:**
- [x] Ticket, epic e milestone abbinati nella fixture
- [x] Issue senza label BMAD e fuori milestone ignorata; con label `story` e senza file → `unadopted`
- [x] `tracker_id` senza issue → `missing`

**Verifica:** `npm test` · **Dipendenze:** Task 3 · **File:** `src/lib/issues.ts`, test · **Dimensione:** S

## Task 5: Differenze (G4)

**Descrizione:** Per ticket: `status`, `mirror`, `parent`, `milestone`, `blockedBy`, `hitl`, `risk`; per epic: `status`, `milestone`.

**Criteri di accettazione:**
- [x] Una fixture per ogni tipo di differenza, e un caso allineato senza differenze
- [x] `blockedBy` ignora le dipendenze non pubblicate
- [x] `parent`/`milestone` non controllati se epic/initiative non hanno `tracker_id`

**Verifica:** `npm test` · smoke live (Checkpoint B) · **Dipendenze:** Task 4 · **File:** `src/lib/issues.ts`, test · **Dimensione:** S

## Checkpoint B

- [x] Smoke test live: #128 `status` e `mirror`, #76 ↔ epic, milestone 1 ↔ initiative, nessun `unadopted`/`missing`

## Task 6: Integrazione (G5)

**Descrizione:** `IssuesState` in `state.tsx` (idle, off, no-token, loading, ready, error), caricato dopo il progetto e da "Ricarica"; riga in Panoramica; *Issues: read* nel testo della schermata di connessione.

**Criteri di accettazione:**
- [x] Store non GitHub → `off`, nessuna richiesta; senza token → `no-token`, nessuna richiesta
- [x] Un errore delle issue compare in Panoramica e non blocca le altre viste
- [x] Con token: `N issue · M differenze`

**Verifica:** `npm run build` · browser senza token; con token verifica dell'utente · **Dipendenze:** Task 5 · **File:** `src/state.tsx`, `src/views/Overview.tsx`, `src/views/Connect.tsx` · **Dimensione:** M

## Checkpoint C

- [x] Success Criteria della spec · browser · review
