# Spec: parser-v7 — V1

Modulo `parser-v7` della [capability map](./capability-map.md).

## Objective

Allineare il modello di `src/lib` al formato di BMAD 7 (riferimento: BMAD-METHOD v7.2.0, `tickets.py`), così che le viste e i moduli successivi (`github-issues`, `derived-blocking`, `traceability-prd`, `ticket-detail`) lavorino su dati corretti. Nessuna vista nuova: le viste esistenti cambiano solo quanto basta per compilare e non perdere funzioni.

Problemi osservati su `page-builder@develop` che questo modulo risolve:

- `built` e `dropped` finiscono in Backlog (`normalizeStatus`).
- `after` del tipo `"2.27"` (epic.entry), `"epic-<slug>"`, nome file e il `after` degli epic (gate) non vengono risolti: le dipendenze tra epic non esistono.
- `tracker_id`/`remote` di initiative ed epic sono ignorati (initiative → milestone 1, epic design system → issue #76).
- Lo stato del plan e `tracker_status` sono fusi in `rawStatus`: non si può vedere che la issue #128 (ticket 41) è `in-progress` su GitHub e `backlog` nel file.
- I criteri di accettazione (`**Acceptance Criteria:**` del plan), i task (`- [x]`) e gli scenari WHEN/THEN degli epic non sono estratti.
- `tickets.toml` e file della story divergono (ticket 27: `risk` low vs medium) senza segnalazione.
- I `covers` di una story usano gli id del suo epic (R1 → parent R12) ma sono mostrati come se fossero dell'initiative.

## Requisiti

### P1 — Stati

`StatusGroup` diventa `backlog | ready | in-progress | review | done | blocked | dropped`.

| Valore grezzo | Gruppo |
|---|---|
| `draft`, `""` | backlog |
| `ready-for-dev` | ready |
| `in-progress` | in-progress |
| `in-review`, `built`, `review` | review |
| `done` | done |
| `blocked` | blocked |
| `dropped` | dropped |

I sinonimi già gestiti restano. Il `Ticket` espone separatamente:

- `planStatus` (`status` del plan), `fileStatus` (`status` della story), `trackerStatus` (`tracker_status` della story);
- `status`/`rawStatus` effettivi come oggi: plan, poi story, poi `tracker_status`, poi entry.

### P2 — Dipendenze

Le dipendenze si risolvono a livello di initiative al build del progetto, seguendo l'ordine di `_resolve` di BMAD:

1. numero → id di un ticket dello stesso epic;
2. stringa uguale all'id (alfanumerico) o al nome file (con o senza `.md`) di un ticket dello stesso epic;
3. `<epicId>.<entryId>` (`^[0-9A-Za-z]+\.[0-9A-Za-z]+$`) → entry `entryId` dell'epic con `id = epicId` nel `tickets.toml` dell'initiative;
4. `epic-<slug>` → l'intero epic (dipendenza da epic);
5. `tracker_id` di un ticket o di un epic dell'initiative.

Ogni ticket ha `deps: Dep[]`, dove `Dep = { ref, kind: 'ticket', key } | { ref, kind: 'epic', slug } | { ref, kind: 'unresolved' }`. L'`after` di un epic (frontmatter o `[[epic]]` del toml) diventa `gatedBy: Dep[]` dell'epic, risolto con le regole 3–5 (come in BMAD, dove il gate può essere un epic o un singolo ticket). Un numero tra virgolette non è mai l'id di un ticket vicino (regola di BMAD): vale solo come tracker id. I riferimenti non risolti producono un avviso con percorso del file e riferimento. `resolveAfter` resta per compatibilità o viene sostituito nei chiamanti (`Graph`, `TicketView`) senza cambiarne il comportamento visibile.

### P3 — Campi tracker e store

- `Initiative` ed `Epic` hanno `trackerId` e `remote`; `Ticket` aggiunge `assignee`.
- `Project.tracker = { store: string, repo?: string }` da `_bmad/custom/ticketing-store-config.toml` (`[tickets].store`, `[tickets].repo`); assente → `{ store: 'repo' }`. `repo` vuoto significa il repo caricato (lo risolve `github-issues`).

### P4 — Contenuto del ticket

- `acceptance: string[]`: voci della lista sotto `**Acceptance Criteria:**` nella sezione `## Tasks & Acceptance` del plan; in mancanza, la sezione `## Acceptance Criteria` della story.
- `tasks: { done: number; total: number }`: checkbox `- [ ]`/`- [x]` di primo livello della stessa sezione del plan.
- Plan migrati da v6 (10 su 46 in page-builder): criteri dalla sezione `## Acceptance Criteria` del plan (lista anche numerata), task da `## Tasks / Subtasks`.
- `verification?: string`: sezione `## Verification` del plan.
- `Requirement.scenarios: { title: string; when?: string; then?: string }[]` dai blocchi `#### Scenario:` sotto ogni requisito dell'epic.

### P5 — Conflitti

`Ticket.conflicts: { field, toml, file }[]` per `title`, `risk`, `hitl`, `covers`, `after` quando entry di `tickets.toml` e frontmatter della story sono entrambi presenti e diversi (confronto normalizzato: liste ordinate, stringhe senza spazi ai bordi, `after` confrontato dopo la risoluzione). Il valore mostrato resta quello di oggi (toml prima).

### P6 — Covers risolti

`Ticket.coversParent: string[]`: ogni `covers` della story risolto sul requisito dell'epic (anche nella forma `R1.2` → `R1`) e poi sui suoi `refs` padre (es. `R1` dell'epic fondamenta → `R12`). Senza requisito corrispondente resta l'id originale.

## Tech Stack

TypeScript, React 19, Vite, Vitest; `smol-toml` e `yaml` per il parsing. Nessuna nuova dipendenza.

## Commands

```bash
npm test                                   # test con fixture
BMAD_REPO=/percorso/a/page-builder npm test   # smoke test sul repo reale
npm run build                              # typecheck + build
```

## Project Structure

- `src/lib/model.ts`, `src/lib/status.ts`, `src/lib/frontmatter.ts`: le modifiche del modulo (puro, niente React, niente rete).
- `src/lib/__tests__/model.test.ts`: fixture v7 aggiunte.
- `src/lib/__tests__/real.test.ts`: asserzioni su page-builder quando `BMAD_REPO` è impostato.
- `src/views/*`: solo adeguamenti di compilazione.

## Code Style

Lo stile esistente: funzioni piccole, `str`/`num`/`strList` per leggere il frontmatter in modo tollerante, nomi in inglese e testi in italiano.

```ts
const rawStatus = str(plan?.frontmatter.status) ?? str(fm.status) ?? str(fm.tracker_status) ?? str(e?.status)
```

## Testing Strategy

TDD: per ogni requisito P1–P6 prima un test rosso in `model.test.ts`, poi il codice. Lo smoke test su page-builder verifica:

- ticket 41 (epic design system): `trackerStatus = 'backlog'`, `trackerId = '128'`;
- epic design system: `trackerId = '76'`; initiative: `trackerId = '1'`, `remote` della milestone;
- `project.tracker = { store: 'github', repo: 'AlessandroPaciello/page-builder' }`;
- ticket 27: conflitto `risk` (toml `low`, file `medium`), 4 criteri di accettazione, task 8/8;
- nessun avviso di `after` non risolto.

## Boundaries

- Sempre: test prima del codice, `npm test` e `npm run build` verdi prima di ogni commit, `src/lib` senza React né rete.
- Chiedere prima: nuove dipendenze, cambio del significato di `status`/`rawStatus` mostrato nelle viste.
- Mai: rimuovere test esistenti, scrivere nei repo letti.

## Success Criteria

- P1–P6 coperti da test che passano.
- I test esistenti passano senza modifiche al loro significato.
- Lo smoke test su page-builder passa con le asserzioni sopra.
- Le viste esistenti funzionano come prima (verifica nel browser di Struttura, Kanban, Dipendenze, Ticket).

## Out of Scope (Deferred)

- Qualsiasi chiamata a GitHub: modulo `github-issues`.
- Mostrare stati `dropped`/`blocked` derivati, conflitti, criteri di accettazione: moduli `derived-blocking` e `ticket-detail`.
- Collegamento FRn → CAP-n della SPEC: modulo `traceability-prd`.
- Stati dei documenti non-ticket (`approved`, `final`, `superseded`, `complete`).

## Decisioni

- `superseded` e gli altri stati dei documenti restano fuori da questo modulo.
- I ticket `blocked` restano un gruppo a sé, anche se la board di BMAD li mostra come `in-progress`.

Spec approvata.
