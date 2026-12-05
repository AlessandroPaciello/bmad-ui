# Spec: github-issues — V1

Modulo `github-issues` della [capability map](./capability-map.md). Dipende da [parser-v7](./SPEC-parser-v7.md).

## Objective

Leggere le issue GitHub del progetto e confrontarle con i file BMAD, per sapere dove GitHub e il repository non sono d'accordo. È il livello dati della futura vista Issue (`issues-view`) e dello stato della issue nel ticket (`ticket-detail`): questo modulo non aggiunge viste, solo dati, caricamento e un avviso.

Caso reale che deve emergere (page-builder@develop): la issue #128 (ticket 41, *Carousel*) ha la label `in-progress` su GitHub, mentre nel file `tracker_status` è `backlog` e non c'è un plan.

Riferimenti BMAD 7: `skills/method/bmad-agent-po/config/github-ticketing.toml` (label di tipo e stato, sub-issue, blocked-by, milestone); `tickets.py` (`STATE_OF`).

## Decisioni

- **Solo con token.** Le issue si leggono via GraphQL, che richiede autenticazione. Senza token il modulo non fa richieste e segnala che serve un token. Si usa lo stesso token dell'app; deve avere, oltre a *Contents: read*, anche **Issues: read** sul repository delle issue.
- **Si attiva solo se lo store è GitHub**: `project.tracker.store === 'github'`. Repository delle issue: `project.tracker.repo` se presente, altrimenti quello caricato.
- **Niente corpo delle issue.** Si leggono solo metadati (titolo, stato, label, milestone, padre, blocchi, assegnatari). Il confronto dei body resta fuori.
- **I file restano la fonte principale.** GitHub non sovrascrive nessun valore del modello: produce un report a parte.

## Requisiti

### G1 — Lettura

`fetchIssues(target, token)` in `src/lib/issues.ts` legge tutte le issue del repository (aperte e chiuse) con GraphQL, 100 per pagina, seguendo il cursore; massimo 20 pagine, oltre si ferma con un avviso. Per ogni issue:

```ts
interface GhIssue {
  number: number
  title: string
  url: string
  state: 'OPEN' | 'CLOSED'
  stateReason?: 'COMPLETED' | 'NOT_PLANNED' | 'DUPLICATE' | 'REOPENED'
  labels: string[]
  milestone?: { number: number; title: string }
  parent?: number
  blockedBy: number[]
  assignees: string[]
  updatedAt: string
}
```

Errori distinti con messaggio in italiano: token assente (nessuna richiesta), token non valido (401), permessi insufficienti (errore GraphQL `FORBIDDEN` / "Resource not accessible": suggerisce *Issues: read*), repository non trovato, limite di richieste.

### G2 — Stato della board

`boardState(issue, config)`: `CLOSED` + `NOT_PLANNED` o `DUPLICATE` → `dropped`; altro `CLOSED` → `done`; `OPEN` → la prima label di stato presente (`backlog`, `in-progress`, `review`, nomi da `[tickets.status]` del config del progetto se ridefiniti), altrimenti `backlog`.

Stato locale di un ticket secondo BMAD (`STATE_OF` sullo `status` del plan): assente, `draft`, `ready-for-dev` → `backlog`; `in-progress`, `blocked` → `in-progress`; `in-review`, `built` → `review`; `done` → `done`; `dropped` → `dropped`.

### G3 — Abbinamento

`matchIssues(project, issues)` produce un `IssueReport`:

- ticket ↔ issue per `tracker_id` = numero della issue; epic ↔ issue allo stesso modo; initiative ↔ milestone per `tracker_id` = numero della milestone;
- `missing`: ticket o epic con `tracker_id` senza issue corrispondente nel repository;
- `unadopted`: issue non abbinate che hanno una label di tipo BMAD (`epic`, `story`, `spike`, `bug`, o i nomi di `[tickets.types]`) oppure stanno nella milestone di un'initiative;
- `unpublished`: numero di ticket senza `tracker_id`.

### G4 — Differenze

Per ogni ticket abbinato, `drifts: Drift[]` con `Drift = { kind, local, github }`:

| kind | Locale | GitHub | Quando |
|---|---|---|---|
| `status` | stato BMAD del plan (G2) | `boardState` | diversi |
| `mirror` | `tracker_status` | `boardState` | `tracker_status` presente e diverso: il mirror non è aggiornato |
| `parent` | `tracker_id` dell'epic | `parent` | l'epic ha un `tracker_id` e non coincide |
| `milestone` | `tracker_id` dell'initiative | numero della milestone | l'initiative ha un `tracker_id` e non coincide |
| `blockedBy` | `tracker_id` delle dipendenze (solo quelle pubblicate) | `blockedBy` | insiemi diversi |
| `hitl` | `hitl` | label `hitl` | diversi |
| `risk` | `risk` | label `risk:<x>` | la issue ha una label `risk:` diversa |

Per gli epic abbinati: `status` (stato dell'epic vs `boardState`) e `milestone`.

### G5 — Caricamento nell'app

`state.tsx` espone `issues: IssuesState` = `idle | off | no-token | loading | ready(report, fetchedAt) | error(message)`:

- dopo il caricamento del progetto, se lo store è GitHub e c'è un token, parte il caricamento delle issue senza bloccare l'interfaccia;
- `off` se lo store non è GitHub, `no-token` se manca il token;
- "Ricarica" ricarica anche le issue; nessuna cache persistente in questa versione.

La Panoramica mostra una riga di stato: `N issue · M differenze` con link alla futura vista, oppure perché le issue non sono lette (store non GitHub, token mancante, errore). La schermata di connessione cita *Issues: read* tra i permessi del token.

## Tech Stack, Commands, Project Structure, Code Style

Come in [SPEC-parser-v7](./SPEC-parser-v7.md). Nuovo file `src/lib/issues.ts` (puro tranne `fetchIssues`, che usa `fetch`), test in `src/lib/__tests__/issues.test.ts`.

## Testing Strategy

- `boardState`, `matchIssues` e le differenze: test con fixture (progetto costruito con `build()` di `v7.test.ts` + array di `GhIssue`).
- `fetchIssues`: `fetch` simulato; verifica paginazione, mappatura dei campi e i cinque errori di G1.
- Smoke test opzionale con `BMAD_REPO` e `GITHUB_TOKEN` su page-builder:
  - #128 abbinata al ticket 41 con differenze `status` e `mirror` (`in-progress` su GitHub);
  - #76 abbinata all'epic design system;
  - milestone 1 abbinata all'initiative;
  - nessuna issue `unadopted` e nessun `missing`.
- Browser: con un token, la Panoramica di page-builder mostra il conteggio; senza, il messaggio sul token.

## Boundaries

- Sempre: token inviato solo a `api.github.com`; mai nei log, negli errori mostrati o nella cache; testi delle issue resi da React (escape), mai come HTML.
- Chiedere prima: cache persistente delle issue, nuove dipendenze, richieste per singola issue.
- Mai: scrivere su GitHub, leggere il corpo delle issue.

## Success Criteria

- G1–G5 coperti da test che passano; test esistenti invariati.
- Su page-builder con token: smoke test verde con le asserzioni sopra; caricamento delle issue in una sola richiesta (41 issue < 100).
- Senza token, nessuna richiesta GraphQL e messaggio chiaro in Panoramica.

## Out of Scope (Deferred)

- Vista Issue, badge nel Kanban e nel ticket: moduli `issues-view` e `ticket-detail`.
- Lettura senza token (REST), cache persistente con ETag.
- Pull request collegate, corpo delle issue, commenti.
- Progetti GitHub (Projects v2): BMAD 7 non li usa.

## Open Questions

1. Le issue con label di tipo BMAD ma fuori da ogni milestone e senza file locale: le consideriamo `unadopted` (proposta) o le ignoriamo?
2. Lo stato `status` per un ticket `built` su GitHub `done`: in BMAD è normale (il `done` lo mette l'utente). Proposta: segnalarlo comunque, la vista potrà mostrarlo come informativo.
