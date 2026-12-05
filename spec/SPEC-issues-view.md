# Spec: issues-view — V1

Modulo `issues-view` della [capability map](./capability-map.md). Dipende da [github-issues](./SPEC-github-issues.md): usa `IssuesState` e `IssueReport` così come sono, senza nuove richieste a GitHub.

## Objective

Rendere visibili e navigabili le differenze tra i file BMAD e le issue GitHub, che oggi esistono solo come conteggio in Panoramica. Chi apre la vista deve capire in pochi secondi *cosa non torna, su quale ticket, e da che parte*, e arrivare al ticket o alla issue con un clic.

Su page-builder la vista deve mostrare le 6 differenze reali (#128 stato e mirror, #121 blocchi, #115 padre e milestone, #102 rischio) e lo stato della milestone dell'initiative.

## Requisiti

### V1 — Rotta e navigazione

- Nuova rotta `issues` (`#/owner/repo/branch/issues`) e voce **Issue** nel menu, visibile solo se lo store dei ticket è GitHub. Accanto alla voce, il numero di differenze quando le issue sono lette.
- La riga di stato della Panoramica porta alla vista.
- Se le issue non sono lette (`no-token`, `loading`, `error`) la vista mostra lo stesso messaggio della Panoramica, con il link alla schermata del token dove serve.

### V2 — Riepilogo

In testa: repository delle issue con link, ora di lettura, pulsante **Rileggi issue** (ricarica solo le issue, non il progetto). Poi cinque numeri: issue (aperte/chiuse), abbinate a un file, differenze, non adottate, ticket non pubblicati. Per ogni initiative con milestone: titolo della milestone, issue chiuse su totale, barra di avanzamento.

### V3 — Scheda "Differenze" (predefinita)

Una riga per ticket o epic con almeno una differenza, nell'ordine di build. Ogni riga:

- ticket (`#41 Carousel…`, link alla pagina del ticket) o epic (link al documento), epic di appartenenza;
- chip della issue (`issue 128`, link a GitHub) con lo stato GitHub;
- una voce per differenza: etichetta in italiano, valore nei file → valore su GitHub, e una frase che dice cosa significa.

| kind | Etichetta | Spiegazione |
|---|---|---|
| `status` | Stato | Lo stato di build (plan) e la board GitHub non coincidono |
| `mirror` | Mirror | `tracker_status` nel file è vecchio: va rieseguito il mirror |
| `parent` | Epic padre | La issue non è sub-issue dell'epic indicato nei file |
| `milestone` | Milestone | La issue non è nella milestone dell'initiative |
| `blockedBy` | Bloccata da | Le dipendenze `after` e i blocchi su GitHub non coincidono |
| `hitl` | HITL | Label `hitl` presente da una sola parte |
| `risk` | Rischio | La label `risk:` non corrisponde al rischio del ticket |

Filtri: per tipo di differenza (chip con conteggio, selezione multipla) e per epic. Se non ci sono differenze: messaggio "File e GitHub sono allineati".

### V4 — Scheda "Da sistemare"

- **Non adottate**: issue BMAD senza file locale (numero, titolo, label, milestone, link GitHub).
- **tracker_id senza issue**: ticket/epic con `tracker_id` che non esiste nel repository (link al ticket).

Ognuna con il proprio messaggio vuoto.

### V5 — Scheda "Tutte le issue"

Tabella: issue (chip con link), titolo, stato GitHub, label, ticket o epic abbinato (link) o "—", padre, bloccata da. Filtri: testo (titolo o numero), stato GitHub, abbinate/non abbinate. Ordinata per numero decrescente.

### V6 — Issue nel Kanban

Le schede del Kanban mostrano il chip della issue abbinata e, se il ticket ha differenze, un segnale (`≠ 2`) con le etichette nel `title`, che porta alla vista Issue filtrata su quel ticket (`issues?ticket=<key>`). Nessun cambiamento delle colonne: restano lo stato dei file.

### V7 — Distinzione tra ticket e issue

Il numero di un ticket resta `#41`; il numero di una issue appare sempre come chip `issue 128` (stile proprio, icona GitHub testuale), mai come `#128` accanto a un ticket.

## Tech Stack, Commands, Project Structure

Come in [SPEC-parser-v7](./SPEC-parser-v7.md). File nuovi: `src/views/Issues.tsx`, `src/components/IssueChip.tsx`; modifiche: `src/App.tsx` (rotta e menu), `src/state.tsx` (`reloadIssues`), `src/views/Board.tsx`, `src/views/Overview.tsx`, `src/styles.css`. La logica di filtro e raggruppamento sta in funzioni pure in `src/lib/issues.ts` (`driftRows`, `filterIssues`), testate.

## Code Style

Componenti come quelli esistenti (`PageHeader`, `Badge`, `StatusBadge`, `.card`, `.segmented`, `.table-wrap`), testi in italiano, nessuna nuova libreria UI.

## Testing Strategy

- Funzioni pure (`driftRows`: ordine di build, filtri per tipo ed epic; `filterIssues`: testo, stato, abbinate): test con fixture in `issues.test.ts`.
- Browser (skill `browser-testing-with-devtools`): senza token, vista e menu nel caso `no-token`; con un report costruito da fixture non è possibile nel browser, quindi la verifica con dati veri la fa l'utente con il token (elenco atteso sopra).
- Accessibilità di base: schede con `aria-pressed`, filtri con etichetta, tabella con intestazioni, link con testo esplicito.

## Boundaries

- Sempre: nessuna scrittura su GitHub; testi delle issue resi come testo (React), mai come HTML o markdown.
- Chiedere prima: nuove dipendenze, cambi al modello o a `matchIssues` oltre alle funzioni di presentazione.
- Mai: rendere il corpo delle issue (non viene letto).

## Success Criteria

- V1–V7 implementati; funzioni pure coperte da test; test esistenti invariati; build verde.
- Su page-builder con token: le 6 differenze attese visibili nella scheda Differenze, milestone 1 con il suo avanzamento, schede Da sistemare vuote, 41 issue nella scheda Tutte; nel Kanban il ticket 41 ha il chip `issue 128` e il segnale `≠ 2`.
- Senza token: voce di menu presente, vista con il messaggio sul token, nessuna richiesta GraphQL.

## Out of Scope (Deferred)

- Stato della issue e differenze nella pagina del ticket: modulo `ticket-detail`.
- Colonne del Kanban basate sullo stato GitHub o vista "board GitHub".
- Azioni correttive (generare comandi `gh` o prompt per Sofia).
- Cache persistente delle issue.

## Decisioni

- La voce **Issue** nel menu è nascosta quando lo store non è GitHub.
- Il segnale delle differenze nel Kanban porta alla vista Issue filtrata sul ticket.

Spec approvata.
