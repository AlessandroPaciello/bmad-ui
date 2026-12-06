# Inventario UI attuale (bmad-ui @ dcb7705)

Sintesi prodotta da un sottoagente explore leggendo src/App.tsx, src/views/**, src/components/**, src/styles.css.

## Navigazione globale
- Sidebar fissa 250px (styles.css:83); sotto 800px diventa blocco statico sopra il contenuto, nessun drawer (styles.css:97-101).
- HashRouter (App.tsx:23): `#/` Connect, `#/:owner/:repo/:ref/<vista>`.
- Voci sidebar (App.tsx:66-79): Panoramica, Struttura (tree), Kanban (board), Issue (solo store GitHub, badge driftCount), Tracciabilità (trace), Specifiche (specs), Dipendenze (graph), Decisioni (timeline), Agenti & skill (agents), Documenti (files).
- Header sidebar: brand (→ Connect), nome progetto, link repo/branch/commit, ricerca, nav, «↻ Ricarica».
- Ricerca globale `/` o Ctrl+K: min 2 caratteri, max 30 risultati su epic, ticket, documenti.
- Nessun selettore di branch (solo da Connect).

## Viste
- Connect: form repo, details token, passphrase, «Svuota cache».
- Unlock: passphrase, «Continua senza token», «Dimentica token».
- Overview: 5 Stat, riga issue, warning, card initiative con progress per epic, grid In lavorazione / Prossimi / Documenti recenti (~10 blocchi).
- Struttura: albero initiative→epic→ticket, «Nascondi completati», Espandi/Comprimi.
- Kanban: filtri testo/epic/tipo; colonne Bloccati*, backlog, pronto, in corso, review, fatto (8 + toggle), abbandonato*. Card con HITL, rischio, covers, aspetta, issue, ≠.
- Tracciabilità: selettore initiative, callout non coperti, segmented Catena / Matrici. Catena molto densa (5 sottoblocchi per requisito).
- Specifiche: 4 Stat, Contratto, Architettura, UX, Review, Archivio, Forge/Spike/Brainstorming (~7 blocchi).
- Dipendenze: select epic, chip epic, grafo SVG, callout non risolti, «Senza dipendenze».
- Decisioni: segmented Memlog / Documenti per data; ricerca, filtri tag.
- Agenti & skill: griglia agenti, tabella workflow, chip skill. Nessun link in entrata.
- Documenti: albero file + viewer (markdown, frontmatter, HTML sandbox).
- Issue: Summary (5 Stat, milestone), tab Differenze / Da sistemare / Tutte; filtro ?ticket=.
- TicketView: breadcrumb, header (>10 badge), 2 colonne: Descrizione, Verifica, Stato (per fonte, conflitti), Dipende da/Sblocca, Requisiti, tab Story/Plan (~8 blocchi).

## Componenti riusati
PageHeader, Stat, Empty, StatusBadge, Badge, Progress, KindBadge, DocLink, TicketLine, IssueChip, DriftList, IssuesNotice, WaitingList, DocRow, Markdown, DocView/FileViewer.

## Responsive
Un solo breakpoint strutturale (800px). Board a scroll orizzontale, tabelle overflow-x, grafo a dimensione fissa. Nessun hamburger/drawer: su mobile 9-10 voci nav sopra il contenuto.

## Problemi di navigazione osservati
- Viste raggiungibili solo da sidebar: Agenti, Kanban, Tracciabilità, Dipendenze, Decisioni, Specifiche.
- Vicoli ciechi: «Ticket non trovato» (TicketView.tsx:22), «Nessuna initiative» (Specs.tsx:28), «Nessun epic» (Graph.tsx:23).
- TicketView senza link a Kanban/Struttura/Grafo; solo breadcrumb e prev/next nell'epic.
- Brand → Connect: cambiare repo richiede reinserimento.
- Duplicazioni: conteggio drift in 4 punti; stato ticket in 5 viste; warning «non coperti» ripetuto.
- Più sovraccariche: TicketView, Tracciabilità/Catena; poi Overview, Specifiche, Issue Summary.
- Grafo non raggiungibile da Struttura o Kanban.
