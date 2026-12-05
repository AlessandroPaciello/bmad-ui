# Spec: derived-blocking — V1

Modulo `derived-blocking` della [capability map](./capability-map.md). Dipende da [parser-v7](./SPEC-parser-v7.md): `after` risolti in `ticket.deps`, gate degli epic in `epic.gatedBy`, gruppi di stato. Nessuna nuova fonte di dati e nessuna scrittura.

## Objective

Oggi un ticket in *Backlog* con un `after` ancora aperto sembra pronto a partire: la colonna dice solo lo stato scritto nei file. BMAD invece lo considera **bloccato** finché i prerequisiti non sono soddisfatti (`classify` in `tickets.py`): il blocco è *derivato*, non uno stato da salvare. Il modulo rende visibile questa condizione nel Kanban, nella pagina del ticket e nel grafo delle dipendenze, e comprime la colonna *Fatto* che sui progetti maturi occupa tutto lo schermo.

Dati reali su page-builder: 68 ticket, 46 fatti; due ticket bloccati per derivazione — **#32** (aspetta #41) e **#38** (aspetta #32, #41, #42, #43). Nessuna dipendenza attraversa gli epic: il caso cross-epic si verifica con fixture.

## Requisiti

### D1 — Regola di blocco (funzioni pure)

Nuovo `src/lib/blocking.ts`, testato, che rispecchia `classify` di BMAD 7:

- `afterMet(dep, project)`: un ticket è soddisfatto se il suo gruppo è `done` **o** `review` (BMAD: `in-review` e `built` valgono `review`); un epic è soddisfatto solo se è `done`; un riferimento non risolto non è mai soddisfatto.
- `gateMet(dep, project)`: i gate di un epic (`epic.gatedBy`) aspettano **solo** `done`, anche quando il riferimento è un ticket. È l'asimmetria di `classify` (`met` include review, il gate no).
- `waitingOn(t, project)`: unisce `t.deps` e i `gatedBy` del suo epic, senza duplicati, in ordine; ogni voce dice se è soddisfatta e a cosa punta (ticket, epic, irrisolto).
- `blockInfo(t, project)`:
  - `done` e `dropped` non sono mai bloccati;
  - `status === 'blocked'` è bloccato esplicito (`derived: false`);
  - `in-progress` e `review` **non** diventano bloccati anche con dipendenze aperte (come BMAD);
  - `backlog`/`ready` con almeno una voce non soddisfatta sono bloccati derivati (`derived: true`);
  - `waiting` contiene solo le voci aperte (per un blocco esplicito può essere vuoto: blocco manuale).

`dropped` come prerequisito resta **non soddisfatto**, come in BMAD: il ticket dipendente resta in attesa e il motivo è visibile.

### D2 — Kanban

- La colonna **Bloccati** contiene i bloccati espliciti più quelli derivati; compare solo se ce ne sono (come oggi).
- I derivati non compaiono anche in Backlog/Pronto: nessuna card duplicata.
- La card derivata mantiene il badge dello stato scritto (es. `Backlog`) e aggiunge una riga "aspetta" con i link ai prerequisiti aperti e il loro `StatusBadge`; per un gate di epic mostra il titolo dell'epic.
- Il conteggio nell'intestazione è quello filtrato, come per le altre colonne.
- La colonna **Fatto** mostra al massimo 8 card, poi il pulsante "Mostra tutti i N fatti" e "Comprimi"; il limite si applica dopo i filtri e l'intestazione continua a mostrare il totale. La scelta è per vista, non salvata.

### D3 — Pagina del ticket

- **Dipende da** mostra ogni voce con lo stato attuale; le soddisfatte restano neutre, le aperte hanno un segno di attenzione. I gate dell'epic hanno una riga propria ("Gate dell'epic").
- Se il ticket è bloccato, un avviso nella card: *Bloccato* per quello esplicito, *In attesa di dipendenze aperte* per il derivato, con l'elenco dei link. Un blocco esplicito senza dipendenze aperte dice che è manuale.
- Nella testata, badge di avviso `in attesa` quando il blocco è derivato, con il motivo nel `title`.
- Un ticket in corso o in review con dipendenze aperte **non** viene marcato bloccato, ma le dipendenze restano segnate come aperte.

### D4 — Dipendenze (grafo)

- Il selettore epic aggiunge **Tutti gli epic**: un unico grafo con i ticket di tutta l'initiative e le frecce anche tra epic.
- Il layout esce da `Graph.tsx` e va in `src/lib/graph.ts` (puro, testabile), con una funzione che accetta un insieme di ticket e risolve i riferimenti fuori insieme; il layout per singolo epic resta identico.
- Nel grafo unico ogni nodo porta il numero dell'epic (`E3`); le dipendenze cross-epic sono frecce normali. La vista per epic continua a elencare le dipendenze esterne come oggi, senza disegnarle.
- I nodi chiusi (`done`, `dropped`) sono attenuati; hover e focus li riportano pieni. Una legenda lo spiega.
- Con tutti gli epic, i riferimenti irrisolti restano un avviso e i ticket senza dipendenze finiscono in un `<details>` chiuso con il conteggio.

### D5 — Nessuna persistenza

Nessuna scrittura su file o GitHub: il blocco derivato è solo presentazione. Lo stato salvato nei file resta la fonte.

## Tech Stack, Commands, Project Structure

Come nei moduli precedenti. File: `src/lib/blocking.ts`, `src/lib/graph.ts` (layout estratto), `src/views/Board.tsx`, `src/views/Graph.tsx`, `src/views/TicketView.tsx` e `src/views/ticket/`, `src/styles.css`. Test in `src/lib/__tests__/blocking.test.ts` e `graph.test.ts`.

## Testing Strategy

- `blocking`: tabella con prerequisito backlog / ready / in-progress / review / done / dropped; gate di epic aperto e chiuso; riferimento irrisolto; blocco esplicito; ticket con `after` e gate insieme; review soddisfa `after` ma non il gate.
- `graph`: dipendenza cross-epic inclusa nel grafo unico ed esclusa in quello per epic; nodo chiuso segnalato; guardia sui cicli.
- Verifica visiva con page-builder: Kanban (2 bloccati, Done compressa), ticket #32 e #38, grafo unico; fixture per il caso cross-epic. 1180 e 380 px.
- Browser reale senza token: nessun errore in console, dipendenze e documenti come prima.

## Boundaries

- Sempre: rispecchiare le regole di BMAD documentate sopra; testi dai file con `Markdown`; nessuna richiesta di rete aggiuntiva.
- Chiedere prima: cambi al modello o al parser; modifiche al significato degli stati.
- Mai: cambiare lo stato dei ticket, scrivere `blocked` nei file, alterare l'ordine di build.

## Success Criteria

- D1–D5 implementati; `blocking` e `graph` testati; test esistenti invariati; build verde.
- Su page-builder il Kanban mostra **2 bloccati**: #32 (aspetta #41) e #38 (aspetta #32, #41, #42, #43), con i link; *Fatto* parte compressa (46).
- La pagina di #32 elenca le dipendenze aperte e l'avviso *In attesa*; #38 idem.
- Il grafo unico si apre con i ticket che hanno dipendenze e le loro frecce (gli altri stanno nel dettaglio "Senza dipendenze"); una fixture con dipendenza cross-epic la disegna.

## Out of Scope (Deferred)

- Modifica dello stato o azioni sui ticket.
- Calcolo dell'ordine di build (già nel grafo per epic).
- Blocchi che dipendono dallo stato delle issue GitHub: i file restano la fonte.

## Decisioni

- Un prerequisito `dropped` resta non soddisfatto, come in BMAD: il dipendente resta in attesa e il motivo è visibile.
- La colonna *Fatto* mostra 8 card, poi il pulsante per espanderla.

Spec approvata.
