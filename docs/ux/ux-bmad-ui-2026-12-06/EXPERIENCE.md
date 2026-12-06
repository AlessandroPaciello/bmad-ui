---
title: bmad-ui EXPERIENCE
status: final
created: 2026-12-06
updated: 2026-12-06
sources: [README.md, docs/bmad-architecture.md, spec/, src/views, src/components]
---

# bmad-ui — Experience Spine

> Workspace web in sola lettura per esplorare un progetto BMAD da GitHub. Questo documento descrive struttura, flussi e comportamenti; lo stile visivo non è oggetto di questa fase. Gli esiti si traducono in wireframe Penpot (file "Bmad ui": pagine Blocchi, Sezioni, Flussi). Il codice di bmad-ui non viene modificato.

## Foundation

| Aspetto | Decisione |
|---|---|
| Piattaforma | App web statica (nessun server; il browser legge il repo via API GitHub) |
| Form-factor | Desktop primario. Tablet e mobile desiderabili ma **rimandati**: i wireframe sono solo desktop |
| UI system | Nessuna libreria di componenti scelta |
| DESIGN.md | Non ancora definito: nessuno stile visivo in questa fase |
| Utenti | Developer (Luca), PM (Giulia), clienti che non aprono il repo (Marco) |
| Scopi | Orientarsi nella documentazione BMAD; monitorare le attività svolte sul progetto |
| Problema | I dati ci sono tutti; alcune viste mostrano troppe informazioni e la navigazione è scomoda |
| Stakes | Strumento personale (portfolio, apprendimento), con possibile evoluzione verso la community BMAD |

## Information Architecture

### Sezioni (vista completa)

| Sezione | Contenuto |
|---|---|
| **Situazione** | Pagina riassuntiva · Epic (albero, con kanban come visualizzazione) · Milestone · Requisiti (tab Catena / Matrici) |
| **Sviluppo** | Grafo dipendenze · Impatto ("cosa blocco a valle") · File (albero dei file) |
| **Documentazione** | Percorso di lettura · Decisioni · Altri documenti (Review, Archivio, Forge, Spike, Brainstorming) |
| **Progetto** | Agenti & skill · Manutenzione GitHub (schede Differenze, Da sistemare, Tutte le issue) |

**Vista cliente** (stesso prodotto, interruttore "Vista cliente / Vista completa", disponibile a tutti): solo **A che punto siamo** + **Percorso di lettura**.

**A che punto siamo** (vista cliente) contiene:
- avanzamento per epic;
- milestone e scadenze;
- elenco dei requisiti con il loro stato (serve a "verificare una richiesta");
- ultime novità.

**Impatto**: tutto ciò che dipende da una story, anche in epic diversi.

### Superfici fuori dal menu

Vista issue e scheda ticket/story **non sono voci di menu**: si raggiungono solo da ricerca e collegamenti.

### Mappa vecchie viste → nuove

| Vista attuale | Destinazione | Nota |
|---|---|---|
| Panoramica | Situazione (pagina riassuntiva) | [ASSUMPTION] la pagina Situazione sostituisce la Panoramica |
| Struttura (tree) | Situazione › Epic (albero) | |
| Kanban (board) | Visualizzazione del dettaglio epic | Non più vista a sé |
| Issue (Differenze, Da sistemare, Tutte le issue) | Progetto › Manutenzione GitHub | Tre schede; raggiunta dal segnale GitHub e da `#42`. Nessuna voce "Issue" in Sviluppo: l'elenco sta in "Tutte le issue" |
| Tracciabilità (trace) | Situazione › Requisiti | Catena e Matrici diventano due tab |
| Specifiche (specs) | Documentazione › Percorso di lettura + Altri documenti | [ASSUMPTION] Contratto/Architettura/UX nel percorso; Review, Archivio, Forge, Spike, Brainstorming in Altri documenti (deciso) |
| Dipendenze (graph) | Sviluppo › Grafo dipendenze | |
| Decisioni (timeline) | Documentazione › Decisioni | Vedi Open Questions |
| Agenti & skill | Progetto › Agenti & skill | |
| Documenti (files) | Sviluppo › File | |
| TicketView | Scheda ticket/story | Fuori menu |
| — (nuova) | Vista issue | Fuori menu, atterraggio di `#42` |
| — (nuova) | Dettaglio milestone | Oggi non esiste |
| — (nuova) | Sviluppo › Impatto | "Cosa blocco a valle" |
| Connect / Unlock | Invariati | Non toccati in questa fase |

### Superficie → percorsi che ci arrivano

| Superficie | Ci si arriva da |
|---|---|
| Situazione (riassunto) | Menu; apertura app [ASSUMPTION: pagina iniziale in vista completa] |
| Dettaglio epic (albero/kanban) | Menu Situazione; misura "epic" della pagina Situazione; riquadro "Collegata a" (Epic); scheda ticket |
| Dettaglio milestone | Misura "milestone" della pagina Situazione; menu Situazione |
| Requisiti (Catena / Matrici) | Misura "requisiti" della pagina Situazione; menu Situazione; requisiti nella scheda ticket [ASSUMPTION] |
| Vista issue | Ricerca `#42`; Manutenzione GitHub › Tutte le issue |
| Scheda ticket/story | Link da vista issue; ricerca; dettaglio epic (albero/kanban); grafo; "Richiede attenzione" [ASSUMPTION] |
| Grafo dipendenze | Menu Sviluppo; dettaglio epic; scheda ticket [ASSUMPTION: oggi assente, da aggiungere] |
| Impatto | Scheda ticket, link accanto a "Sblocca"; menu Sviluppo |
| Altri documenti | Menu Documentazione |
| File | Menu Sviluppo; link a documento |
| Percorso di lettura | Menu Documentazione; vista cliente; link condiviso dal PM |
| Decisioni | Menu Documentazione; decisioni recenti in Situazione rimandano qui [ASSUMPTION] |
| Agenti & skill | Solo menu Progetto (nessun link in entrata, come oggi) |
| Manutenzione GitHub | Segnale discreto GitHub (pagina Situazione); menu Progetto |
| A che punto siamo (cliente) | Vista cliente; link condiviso dal PM |

## Voice and Tone

| Regola | Esempio |
|---|---|
| Gergo BMAD invariato per tutti, anche nella vista cliente | "Epic", "Story", "Plan", "HITL" restano tali |
| Spiegazioni e glossario **a richiesta**, mai imposti | Al clic sul termine si apre una spiegazione breve inline; nessuna pagina Glossario |
| Frasi utili a riferire lo stato | "Epic 3 al 60%, bloccato su X" |
| Uno stato vuoto dice cosa fare dopo | "Nessun ticket con questo numero. Cerca di nuovo o apri le issue." |

## Component Patterns

Comportamentali; l'aspetto è demandato a DESIGN.md.

| Componente | Dove | Regole di comportamento |
|---|---|---|
| Ricerca globale | Ovunque | Si apre con `/` o `Ctrl+K`. `#42` (numero issue) porta alla **vista issue**. Cerca anche epic, ticket, documenti |
| Riquadro "Collegata a" | Vista issue | Mostra posizione (Epic › Story), stato, bloccata sì/no. Link alla scheda ticket/story. Dipendenze e plan **non** qui. Senza ticket: "Nessun ticket collegato" + uscita verso Manutenzione GitHub |
| Link "Impatto" | Scheda ticket | Accanto a "Sblocca": apre Impatto con tutto ciò che dipende dalla story, anche in altri epic |
| Tab Catena / Matrici | Requisiti | Due visualizzazioni degli stessi requisiti; Catena è densa, quindi i sottoblocchi partono chiusi [ASSUMPTION] |
| Elenco requisiti con stato | A che punto siamo (cliente) | Permette di verificare se una richiesta è coperta e a che punto è |
| Checklist del plan | Scheda ticket/story | In alto, ben visibile: i passi del plan sono le attività da svolgere. Dipendenze e relazioni sotto |
| "Da leggere prima" | Scheda ticket/story | Documenti collegati (spec §, architettura dell'epic) da leggere prima di partire; sotto relazioni e Impatto |
| Sezioni chiuse | Scheda ticket, Requisiti, viste dense | Il contenuto secondario parte chiuso; si apre su richiesta per ridurre la densità [ASSUMPTION: quali blocchi partono chiusi] |
| Misure della Situazione | Pagina Situazione | Tre misure allo stesso livello (epic, milestone, requisiti); ognuna apre la propria sezione di dettaglio |
| "Cosa è cambiato" | Pagina Situazione | Selettore periodo: default **dall'ultima visita** (bmad-ui la ricorda), modificabile; alla prima visita ripiega sugli ultimi 7 giorni. Elenca story chiuse e **decisioni recenti**, con rimando a Documentazione › Decisioni |
| "Richiede attenzione" | Pagina Situazione | Lavoro bloccato e requisiti scoperti |
| Segnale GitHub | Pagina Situazione | Discreto, non prioritario: indica disallineamenti e porta a Manutenzione GitHub |
| Interruttore vista | Globale | "Vista cliente / Vista completa", disponibile a tutti; cambia menu e superfici visibili |
| Kanban | Dettaglio epic | Visualizzazione alternativa all'albero dello stesso epic, non una vista a sé |
| Percorso di lettura | Documentazione, vista cliente | Ordine guidato: spec → architettura → UX → cosa si sta facendo ora |

## State Patterns

[ASSUMPTION] Elenco stati ricavato dal codice attuale. **Regola:** ogni stato vuoto o "non trovato" offre un'uscita (oggi sono vicoli ciechi).

| Stato | Superficie | Trattamento / uscita |
|---|---|---|
| Caricamento | Tutte | Indicatore di caricamento; issue GitHub in parallelo senza bloccare la UI |
| Vuoto | Liste, epic, initiative | Messaggio + link alla superficie che ha senso (es. "Nessun epic" → Percorso di lettura o File) |
| Non trovato | Ricerca `#42`, scheda ticket | Proporre ricerca di nuovo + link a Manutenzione GitHub |
| Issue senza ticket | Vista issue | Riquadro "Collegata a": "Nessun ticket collegato" + uscita verso Manutenzione GitHub |
| Nessuna dipendenza a valle | Impatto | [ASSUMPTION] "Nessuna story dipende da questa" + ritorno alla scheda ticket |
| Errore | Caricamento repo | Messaggio + "Ricarica" o ritorno a Connect |
| Senza token / GitHub non configurato | Issue, vista issue, Milestone, segnale GitHub | Dati da file restano visibili; il resto spiega cosa manca e come collegare il token |
| Ticket bloccato | Riquadro "Collegata a", scheda ticket, epic | "Bloccata sì" + da cosa; stato non affidato al solo colore |
| Conflitto toml/file | Scheda ticket | Segnalato; vince il toml; dettaglio in sezione chiusa [ASSUMPTION] |

## Interaction Primitives

- `/` e `Ctrl+K`: ricerca globale; `#` + numero: issue.
- Click su posizione/relazione = navigazione alla superficie collegata (epic, story, grafo).
- Sezioni chiuse: si aprono con click o tastiera.
- Interruttore Vista cliente / completa sempre raggiungibile.
- Collegamenti condivisibili (link del PM al cliente): il link conserva la Vista cliente.

## Accessibility Floor

[ASSUMPTION] Minimo, da confermare:

- Navigazione completa da tastiera; ordine di tab = ordine di lettura.
- Ricerca apribile con `/` e `Ctrl+K`.
- Stato (bloccato, fatto, disallineato) mai affidato al solo colore: sempre anche testo o icona.

## Key Flows

### L1 — Luca (developer): da una issue a posizione e dipendenze

Luca sa da GitHub quale issue ha in carico (assegnatario); bmad-ui non serve a dire "le mie", ma a leggerne le relazioni.

1. Luca apre bmad-ui e preme `/`.
2. Digita `#42`; il primo risultato è la issue.
3. Atterra sulla **vista issue**: riquadro "Collegata a" con Epic › Story, stato, bloccata sì/no.
4. Segue il link alla **scheda ticket/story**: checklist del plan in alto, poi dipendenze (dipende da / sblocca).
5. Apre il **grafo dell'epic** dalla scheda ticket.
6. **Climax:** capisce subito quale ticket è, a quale story/epic appartiene e da cosa dipende o cosa blocca. Schermata chiave: la vista issue (passo 3), dove "Collegata a" lo dice subito.
7. Dal link accanto a "Sblocca" apre **Impatto**: vede tutto ciò che dipende dalla story, anche in altri epic, e capisce se può bloccare altri lavori.

Fallimento: `#42` non trovato → messaggio + ricerca di nuovo / Manutenzione GitHub. Issue senza ticket → "Nessun ticket collegato" con uscita verso Manutenzione GitHub.

### L2 — Luca (developer): story in carico, cosa fare

1. Luca arriva alla scheda ticket/story (da `#42` via vista issue, o da ricerca).
2. In alto vede la **checklist dei passi del plan**.
3. Il resto (descrizione, verifica, requisiti, conflitti) è in sezioni chiuse.
4. In "Da leggere prima" trova spec e architettura da leggere prima di partire.
5. **Climax:** sa quali attività svolgere e cosa leggere senza scorrere la scheda. Schermata chiave: la scheda ticket (passo 2).

Fallimento: ticket senza plan → [ASSUMPTION] la scheda lo dice e mostra la story come riferimento.

### G1 — Giulia (PM): il punto della situazione

Occasioni: abitudine settimanale, domanda di qualcuno, dopo merge/rilascio, prima di una riunione.

1. Giulia apre bmad-ui nella pagina **Situazione**.
2. In alto, tre misure allo stesso livello: epic, milestone, requisiti.
3. Sotto, **Cosa è cambiato** dall'ultima visita (periodo modificabile): story chiuse e decisioni recenti.
4. **Richiede attenzione**: lavoro bloccato e requisiti scoperti.
5. Se serve, apre una misura nel dettaglio (epic con albero/kanban, milestone, requisiti).
6. **Climax:** "sa cosa dire" — es. "siamo al 60% dell'epic 3, bloccati su X". Schermata chiave: Situazione (passo 1), che contiene già le tre misure.
7. Facoltativo: il segnale GitHub discreto la porta a Manutenzione GitHub.

Fallimento: prima visita (nessuna "ultima visita") → periodo di ripiego: ultimi 7 giorni. Senza token → milestone e segnale GitHub spiegano cosa manca.

### M1 — Marco (cliente): capire cosa si costruisce

Occasioni: sapere a che punto è, verificare una richiesta, leggere la documentazione, link ricevuto dal PM.

1. Marco apre bmad-ui (o il link di Giulia) in **Vista cliente**.
2. Vede due voci: **A che punto siamo** e **Percorso di lettura**.
3. Se vuole verificare una richiesta, in **A che punto siamo** la trova nell'elenco dei requisiti e ne legge lo stato (accanto ci sono avanzamento per epic, milestone e scadenze, ultime novità).
4. Segue il percorso: spec → architettura → UX → cosa si sta facendo ora.
5. Davanti a un termine BMAD apre la spiegazione a richiesta.
6. **Climax:** ha capito cosa si costruisce.

Fallimento: documento del percorso mancante → [ASSUMPTION] il passo è segnalato e si passa al successivo. Richiesta non presente fra i requisiti → [ASSUMPTION] lo stato vuoto lo dice e rimanda al Percorso di lettura.

## Open Questions

| Domanda | Stato |
|---|---|
| Decisioni recenti in Situazione: rimando a Documentazione › Decisioni | Non bloccante; [ASSUMPTION] rimando, non duplicato |
| Story nel periodo dentro "Cosa è cambiato" | Non bloccante |
| Mobile e tablet | Rimandati |
| Cambio repo/branch senza ripassare da Connect | Fuori scope, problema noto |
