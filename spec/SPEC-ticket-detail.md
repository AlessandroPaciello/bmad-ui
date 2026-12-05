# Spec: ticket-detail — V1

Modulo `ticket-detail` della [capability map](./capability-map.md). Dipende da [parser-v7](./SPEC-parser-v7.md) (acceptance, tasks, verification, conflitti, stati separati, `coversParent`, scenari) e da [github-issues](./SPEC-github-issues.md) / [issues-view](./SPEC-issues-view.md) (`IssueChip`, `DRIFT_INFO`, report delle issue). Nessun nuovo dato: solo presentazione nella pagina del ticket.

## Objective

Oggi la pagina del ticket mostra descrizione, verifica di `tickets.toml`, dipendenze e i documenti story/plan da aprire. Per capire *cosa deve fare* il ticket, *a che punto è* e *se i dati sono coerenti* bisogna leggere il plan per intero e confrontare a mano file e GitHub. Il modulo porta in primo piano, sopra i documenti:

- criteri di accettazione e avanzamento dei task;
- requisiti coperti con il loro testo, il requisito dell'initiative da cui derivano e gli scenari WHEN/THEN;
- stato da tutte le fonti (plan, story, `tracker_status`, GitHub) con le differenze;
- conflitti tra `tickets.toml` e story.

Casi reali su page-builder: ticket 27 (4 criteri, task 8/8, conflitto `risk`, differenza `risk` con issue 102), ticket 41 (issue 128 *in corso* su GitHub, file *backlog*: due differenze), un ticket di *Fondamenta* (R1 dell'epic → R12 dell'initiative).

## Requisiti

### D1 — Testata

- Il link testuale `issue #128 ↗` diventa `IssueChip` con lo stato GitHub (`GitHub: In corso`), presi dal report quando le issue sono lette; altrimenti il chip usa `remote`/`tracker_id` senza stato.
- Se il ticket ha differenze con GitHub, segnale `≠ n` che porta a `issues?ticket=<key>` (come nel Kanban).
- Il badge di rischio mostra un'icona di avviso se c'è un conflitto su `risk` (dettaglio in D5).

### D2 — Criteri di accettazione

Card **Criteri di accettazione**: elenco di `acceptance` reso in markdown (grassetti e codice inline), con la fonte (*dal plan* / *dalla story*). Se ci sono task: barra `task fatti/totali`. Senza criteri: "Nessun criterio di accettazione nel plan o nella story" (caso normale per i plan con solo Intent).

### D3 — Verifica

La card esistente **Verifica** mostra `verify` di `tickets.toml` e, sotto, la sezione `## Verification` del plan in markdown (comandi, controlli manuali), con titolo "Dal plan".

### D4 — Stato da tutte le fonti

Card **Stato**: una riga per fonte presente — plan (`planStatus`), story (`fileStatus`), mirror (`trackerStatus`), GitHub (stato della issue) — con `StatusBadge` e valore grezzo nel `title`. Lo stato effettivo usato dall'app è evidenziato. Le differenze GitHub (`DRIFT_INFO`) sono elencate sotto, con valori leggibili come nella vista Issue.

### D5 — Conflitti tickets.toml ↔ story

Se `conflicts` non è vuoto: avviso con una riga per campo (`Rischio: tickets.toml low · story medium`) e la nota "l'app usa il valore di tickets.toml".

### D6 — Requisiti coperti

Card **Requisiti coperti** (sostituisce i chip `R1 → R12` della testata, che restano come chip sintetici): per ogni `covers`, id e testo del requisito dell'epic, requisito dell'initiative da cui deriva (`coversParent`, con testo) e scenari WHEN/THEN del requisito, comprimibili quando sono più di due. Requisiti non trovati: id con "non definito nell'epic".

### D7 — Layout

Due colonne su schermi larghi, una su stretti (≤ 760 px): a sinistra Descrizione, Criteri, Verifica; a destra Stato, Conflitti, Dipendenze, Requisiti. Sotto, invariati, i documenti story/plan. Ogni card con titolo `h2`/`h3` coerente con la pagina.

## Tech Stack, Commands, Project Structure

Come nei moduli precedenti. File: `src/views/TicketView.tsx` diviso in `src/views/ticket/` (una card per file se supera ~150 righe), `src/components/StatusSources.tsx` se riusabile, `src/styles.css`. Una funzione pura `statusSources(ticket, match?)` in `src/lib/issues.ts` (o `tickets.ts`) con test.

## Testing Strategy

- `statusSources`: test con fixture (solo plan, plan + mirror + GitHub, nessuna fonte).
- Verifica visiva con dati veri come per `issues-view`: render statico dei componenti con page-builder e le issue lette con `gh`, nessun token nel browser; ticket 27, 41 e un ticket di Fondamenta, a 1180 e 380 px.
- Browser reale (senza token): pagina del ticket senza errori in console, documenti story/plan come prima.

## Boundaries

- Sempre: testi da file resi con il componente `Markdown` esistente (niente HTML grezzo); nessuna nuova richiesta di rete.
- Chiedere prima: cambi al modello o al parser.
- Mai: rimuovere informazioni oggi presenti nella pagina.

## Success Criteria

- D1–D7 implementati; `statusSources` testata; test esistenti invariati; build verde.
- Ticket 27: 4 criteri, task 8/8, verification del plan, conflitto `risk`, con token differenza `Rischio` e chip `issue 102 · GitHub: Fatto`.
- Ticket 41: con token, stato con le fonti presenti (la story non ha `status` e il plan manca: mirror *Backlog* e GitHub *In corso*), due differenze, `≠ 2`.
- Ticket di Fondamenta con `R1`: requisito dell'epic e R12 dell'initiative con testo.

## Out of Scope (Deferred)

- Modifica dei ticket o azioni su GitHub.
- Storico delle modifiche del ticket (commit, PR).
- Blocchi derivati dalle dipendenze aperte: modulo `derived-blocking`.

## Decisioni

- I chip `R1 → R12` in testata restano come riepilogo; la card Requisiti dà il dettaglio.

Spec approvata.
