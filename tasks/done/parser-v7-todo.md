# Todo: parser-v7

Spec: [spec/SPEC-parser-v7.md](../../spec/SPEC-parser-v7.md) · Piano: [plan.md](./plan.md)

Comandi: `npm test` · `BMAD_REPO=<clone di page-builder> npm test` · `npm run build`

## Task 1: Stati v7 e stati separati (P1)

**Descrizione:** `StatusGroup` aggiunge `dropped`; la mappa segue `STATUSES` di BMAD 7 (`built`/`in-review` → review, `ready-for-dev` → ready, `dropped` → dropped, `blocked` → blocked). Il ticket espone `planStatus`, `fileStatus`, `trackerStatus` accanto a `status`/`rawStatus`.

**Criteri di accettazione:**
- [x] `normalizeStatus` dà il gruppo della tabella P1 per ognuno degli 8 stati di BMAD 7
- [x] Un ticket con plan `done` e `tracker_status: backlog` ha `status = 'done'`, `planStatus = 'done'`, `trackerStatus = 'backlog'`
- [x] Il Kanban mostra la colonna "Abbandonato" solo se ci sono ticket `dropped`

**Verifica:** `npm test` · `npm run build` · smoke: ticket 41 del design system ha `trackerStatus = 'backlog'`

**Dipendenze:** nessuna

**File:** `src/lib/status.ts`, `src/lib/model.ts`, `src/views/Board.tsx`, `src/styles.css`, `src/lib/__tests__/model.test.ts`, `src/lib/__tests__/real.test.ts`

**Dimensione:** S

## Task 2: Risoluzione delle dipendenze a livello di initiative (P2)

**Descrizione:** `buildProject` risolve `after` di ticket ed epic con le 5 regole della spec in ordine, produce `Ticket.deps` e `Epic.gatedBy`, e un avviso per ogni riferimento non risolto. `Graph` e `TicketView` usano `deps` al posto di `resolveAfter`; il grafo resta intra-epic (le dipendenze tra epic sono di `derived-blocking`), il ticket mostra anche quelle verso altri epic.

**Criteri di accettazione:**
- [x] Fixture con le 5 forme (numero, id/nome file, `1.2`, `epic-<slug>`, tracker id) risolte nel ticket o epic atteso; una forma inesistente dà `kind: 'unresolved'` e un avviso con percorso
- [x] `after` di un epic produce `gatedBy` con lo slug dell'epic indicato
- [x] Il grafo di page-builder (epic design system) ha gli stessi archi di prima

**Verifica:** `npm test` · `npm run build` · smoke: nessun avviso "after" non risolto · browser: vista Dipendenze e pagina del ticket 38

**Dipendenze:** Task 1

**File:** `src/lib/model.ts`, `src/views/Graph.tsx`, `src/views/TicketView.tsx`, `src/lib/__tests__/model.test.ts`, `src/lib/__tests__/real.test.ts`

**Dimensione:** M

## Checkpoint A

- [x] Test e build verdi, smoke test verde
- [x] Kanban e Dipendenze di page-builder nel browser come prima

## Task 3: Campi tracker e config dello store (P3)

**Descrizione:** `Initiative` ed `Epic` leggono `tracker_id` e `remote`; `Ticket` legge `assignee`; `Project.tracker` viene da `_bmad/custom/ticketing-store-config.toml`, con default `{ store: 'repo' }`.

**Criteri di accettazione:**
- [x] Fixture con config `store = "github"` e `repo = "o/r"` → `project.tracker` corretto; senza file → `{ store: 'repo' }`
- [x] Epic e initiative con `tracker_id` lo espongono come stringa

**Verifica:** `npm test` · smoke: epic design system `trackerId = '76'`, initiative `trackerId = '1'` con remote della milestone, `tracker = { store: 'github', repo: 'AlessandroPaciello/page-builder' }`

**Dipendenze:** Task 1

**File:** `src/lib/model.ts`, `src/lib/__tests__/model.test.ts`, `src/lib/__tests__/real.test.ts`

**Dimensione:** S

## Task 4: Criteri di accettazione, task, verification, scenari (P4)

**Descrizione:** Dal plan: lista dopo `**Acceptance Criteria:**` in `## Tasks & Acceptance`, conteggio delle checkbox della stessa sezione, sezione `## Verification`; fallback `## Acceptance Criteria` della story. Dagli epic: `#### Scenario:` con WHEN/THEN sotto ogni requisito.

**Criteri di accettazione:**
- [x] Fixture di plan → `acceptance` con le voci, `tasks = { done, total }` corretti, `verification` presente
- [x] Senza plan né sezione → `acceptance = []`, `tasks = { done: 0, total: 0 }`
- [x] Requisito di epic con due scenari → `scenarios` con titolo, when, then

**Verifica:** `npm test` · smoke: ticket 27 ha 4 criteri e task 8/8

**Dipendenze:** Task 1

**File:** `src/lib/model.ts`, `src/lib/frontmatter.ts`, `src/lib/__tests__/model.test.ts`, `src/lib/__tests__/real.test.ts`

**Dimensione:** S

## Task 5: Conflitti tickets.toml ↔ story (P5)

**Descrizione:** Con entry e story entrambe presenti, `Ticket.conflicts` elenca i campi `title`, `risk`, `hitl`, `covers`, `after` diversi dopo normalizzazione (`after` confrontato sulle dipendenze risolte).

**Criteri di accettazione:**
- [x] Fixture con `risk` diverso → un conflitto `{ field: 'risk', toml, file }`
- [x] Stessi valori con ordine o spazi diversi → nessun conflitto
- [x] Valore mostrato invariato (toml prima)

**Verifica:** `npm test` · smoke: ticket 27 ha il conflitto `risk` low/medium

**Dipendenze:** Task 2

**File:** `src/lib/model.ts`, `src/lib/__tests__/model.test.ts`, `src/lib/__tests__/real.test.ts`

**Dimensione:** S

## Task 6: Covers risolti sul requisito padre (P6)

**Descrizione:** `Ticket.coversParent` risolve ogni `covers` sul requisito dell'epic (anche `R1.2` → `R1`) e poi sui suoi `refs` padre.

**Criteri di accettazione:**
- [x] Story con `covers = ["R1"]` in un epic con `R1 (parent R12)` → `coversParent = ["R12"]`
- [x] `R1.2` → stesso risultato di `R1`; requisito assente → id originale

**Verifica:** `npm test` · smoke: un ticket dell'epic fondamenta con `R1` ha `coversParent = ['R12']`

**Dipendenze:** Task 1

**File:** `src/lib/model.ts`, `src/lib/__tests__/model.test.ts`, `src/lib/__tests__/real.test.ts`

**Dimensione:** XS

## Checkpoint B

- [x] Success Criteria della spec soddisfatti
- [x] Browser: Struttura, Kanban, Dipendenze, Ticket su page-builder
- [x] Review con `code-review-and-quality`
