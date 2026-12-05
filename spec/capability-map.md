# Capability Map: bmad-ui MVP — specifiche BMAD 7 e issue GitHub

Obiettivo dell'MVP: una vista più dettagliata delle specifiche generate con BMAD 7 e del loro stato su GitHub, restando un'app statica in sola lettura.

| Module id | Responsabilità | Dipende da |
|---|---|---|
| parser-v7 | Modello allineato a BMAD 7: stati del plan e della board, `after` tra epic e gate di epic, campi tracker su initiative/epic/ticket, config dello store, criteri di accettazione e task, conflitti `tickets.toml` ↔ file, `covers` risolti sul requisito padre | — |
| github-issues | Lettura delle issue via GraphQL (serve il token), abbinamento per `tracker_id`, calcolo delle differenze file ↔ GitHub | parser-v7 |
| derived-blocking | Ticket bloccati da `after`/gate aperti, grafo anche tra epic, nodi chiusi attenuati, colonna Fatto compressa | parser-v7 |
| traceability-prd | Catena SPEC (CAP-n) → requisito dell'initiative (FRn/Rn) → requisito dell'epic → story, con "pianificato" e "fatto" distinti | parser-v7 |
| specs-view | Vista Specifiche: SPEC, companion, architettura (decisioni AD-n), UX, review, spike, forge per initiative | parser-v7 |
| issues-view | Vista Issue: differenze, issue non adottate, avanzamento milestone; numero e stato issue in Kanban | github-issues |
| ticket-detail | Criteri di accettazione, task, conflitti e stato della issue nella pagina del ticket | parser-v7, github-issues |

Ordine di build: parser-v7 → github-issues, derived-blocking, traceability-prd, specs-view → issues-view, ticket-detail

## Decisioni prese

- Integrazione GitHub: opzione B (issue lette dal vivo, PR fuori dall'MVP).
- Issue solo con token: GraphQL, con *Issues: read*. Senza token l'app funziona come prima e indica che per le issue serve il token (decisione del 2026-12-05, sostituisce "token facoltativo").
- Requisiti dell'initiative ↔ SPEC: `FRn` corrisponde a `CAP-n` della SPEC indicata in `sources` dell'initiative. Verificato su page-builder (15 FR, 15 CAP, titoli coerenti). Se una SPEC non ha `CAP-n`, si mostra solo il link al documento.
- I file del repo sono la fonte principale; GitHub serve al confronto e non sovrascrive niente.

Le ultime tre sono le scelte consigliate, adottate in attesa di conferma.

## Riferimenti

- BMAD-METHOD v7.2.0: `skills/method/bmod-method/scripts/tickets.py` (STATUSES, STATE_OF, `_resolve`), `skills/method/bmad-agent-po/config/github-ticketing.toml`.
- Progetto di prova: `AlessandroPaciello/page-builder@develop`.
