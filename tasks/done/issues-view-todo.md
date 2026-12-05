# Todo: issues-view

Spec: [spec/SPEC-issues-view.md](../../spec/SPEC-issues-view.md) · Piano: [plan.md](./plan.md)

Comandi: `npm test` · `npm run build`

## Task 1: Funzioni di presentazione

**Descrizione:** In `src/lib/issues.ts`: `DRIFT_INFO` (etichetta e spiegazione per ogni tipo), `driftRows` (ticket ed epic con differenze in ordine di build, con epic di appartenenza; filtri tipo/epic/ticket), `filterIssues` (testo su titolo o numero, stato GitHub, abbinate/non abbinate; ordine per numero decrescente) e `driftCounts` per i chip dei filtri.

**Criteri di accettazione:**
- [x] Fixture con differenze su più epic: righe in ordine di build, epic prima dei suoi ticket
- [x] Filtri combinati (tipo + epic, ticket singolo) e conteggi per tipo
- [x] `filterIssues`: testo su numero e titolo senza maiuscole, stato, abbinate

**Verifica:** `npm test` · **Dipendenze:** nessuna · **File:** `src/lib/issues.ts`, `src/lib/__tests__/issues.test.ts` · **Dimensione:** S

## Task 2: Componenti, stato, rotta

**Descrizione:** `IssueChip` (numero, stato aperta/chiusa, link a GitHub); `reloadIssues` nel contesto; rotta `issues` con vista scheletro che gestisce `no-token`/`loading`/`error`; voce **Issue** nel menu solo con store GitHub, con conteggio differenze.

**Criteri di accettazione:**
- [x] Menu: voce assente con store non GitHub, presente con store GitHub
- [x] Vista senza token: messaggio con link alla schermata del token, nessuna richiesta GraphQL
- [x] `IssueChip` ha testo accessibile ("issue 128, aperta")

**Verifica:** `npm run build` · browser · **Dipendenze:** Task 1 · **File:** `src/components/IssueChip.tsx`, `src/state.tsx`, `src/App.tsx`, `src/views/Issues.tsx`, `src/styles.css` · **Dimensione:** M

## Checkpoint A

- [x] Test e build verdi; menu e vista senza token nel browser

## Task 3: Riepilogo, milestone, scheda Differenze

**Descrizione:** Testata con repo, ora di lettura e "Rileggi issue"; cinque numeri; avanzamento per milestone; scheda Differenze con righe, voci (etichetta, file → GitHub, spiegazione), filtri per tipo (chip multipli) ed epic, messaggio quando è tutto allineato.

**Criteri di accettazione:**
- [x] Ogni riga ha link al ticket (o al documento dell'epic) e chip della issue
- [x] I valori `#n` di padre e blocchi sono resi come `IssueChip`
- [x] Filtri con etichetta accessibile; schede con `aria-pressed`

**Verifica:** `npm run build` · browser (senza token: non raggiungibile; struttura verificata con il report vuoto) · **Dipendenze:** Task 2 · **File:** `src/views/Issues.tsx`, `src/styles.css` · **Dimensione:** M

## Task 4: Schede Da sistemare e Tutte le issue

**Descrizione:** Liste di non adottate e `tracker_id` senza issue con messaggi vuoti; tabella di tutte le issue con filtri (testo, stato, abbinate) e link al ticket/epic abbinato.

**Criteri di accettazione:**
- [x] Tabella con intestazioni e `overflow-x` su schermi stretti
- [x] Messaggi vuoti distinti per le due liste

**Verifica:** `npm run build` · **Dipendenze:** Task 3 · **File:** `src/views/Issues.tsx`, `src/styles.css` · **Dimensione:** S

## Task 5: Kanban, Panoramica, filtro per ticket

**Descrizione:** Nel Kanban chip della issue e segnale `≠ n` (etichette nel `title`) che porta a `issues?ticket=<key>`; la vista legge `ticket` dall'URL e mostra un filtro rimovibile; la riga della Panoramica porta alla vista.

**Criteri di accettazione:**
- [x] Scheda del Kanban invariata per i ticket senza issue
- [x] `issues?ticket=<key>` mostra solo quel ticket, con "Mostra tutte"

**Verifica:** `npm run build` · browser · **Dipendenze:** Task 3 · **File:** `src/views/Board.tsx`, `src/views/Overview.tsx`, `src/views/Issues.tsx` · **Dimensione:** S

## Checkpoint B

- [x] Success Criteria · browser e accessibilità di base · review · verifica dell'utente con token
