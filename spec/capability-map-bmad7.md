# Capability Map: bmad-ui generico — BMAD 7 attuale + legacy

Obiettivo: l'app legge correttamente un progetto BMAD 7 scritto con i template attuali, non solo page-builder. I formati di page-builder (ID `R<n>`/`FR<n>`, capability in elenco con `intent`/`success`, euristiche sui nomi) restano supportati come ripiego legacy: page-builder deve continuare a mostrare esattamente quello che mostra oggi.

Riferimento: BMAD-METHOD `c978bf8` (2026-12-03) — `skills/method/bmad-agent-po/assets/*-template.md`, `tickets-template.toml`, `skills/method/bmod-method/scripts/tickets.py`, `skills/method/bmod-method/doc-templates/`.

## Accoppiamenti trovati

| Area | Oggi (formato page-builder) | BMAD 7 attuale |
|---|---|---|
| ID requisiti (`model.ts` `parseRequirements`) | solo `R\d+` con `(FR1)` / `(parent R12)` in `## Requirements` | epic: `**E01-REQ-01 — handle:**`; initiative: tabella `## Capabilities` con `CAP-N` / `E01` / `INIT-01` |
| Tracciabilità (`traceability.ts`) | `- **CAP-1 — …**` + `intent`/`success` nella SPEC; `FRn` ↔ `CAP-n` per numero | `covers` espliciti: epic `["CAP-1"]`, story `["E01-REQ-01"]` |
| `after` (`tickets.ts` `afterList`) | solo numeri e stringhe | gate di epic/initiative come tabelle `{ epic = 1, needs = "…" }` |
| Gerarchia (`model.ts` `buildProject`) | initiative → epic → ticket | anche `program` / `[[initiative]]`, initiative con `[[entry]]` senza epic, `backlog/` |
| Precedenze (`tickets.ts`) | toml vince su file; stato plan → story → tracker | `after`/`hitl` del file sostituiscono l'entry; stato board = `tracker_status` o `STATE_OF[plan status]` |
| Documenti (`detectKind`, `specs.ts`) | regex sui percorsi, `forged-idea.md`, `archive*`, nota «Superato» | `arch-spine`, `arch-epic-*`, `ux-system-*`, `ux-epic-*`, `DESIGN.md`, `EXPERIENCE.md`, `contract.yaml`, `prd-epic`, `superseded_by` |
| Test | smoke test solo su page-builder | — |

## Moduli

| Module id | Responsabilità | Dipende da |
|---|---|---|
| bmad7-fixture | Progetto di prova in `src/lib/__tests__/fixtures/bmad7/` scritto dai template attuali (program, initiative con epic, initiative senza epic, backlog, `after` a tabella, arch-spine/arch-epic, ux-system); test rossi che documentano le lacune; smoke test di page-builder invariato | — |
| ids-requirements | Lettura degli ID indipendente dal formato: voci in elenco e righe di tabella con ID BMAD 7 (`CAP-N`, `INIT-NN`, `E0X-REQ-xx`, `REQ-NN`, `INV-N`, `OKR-N`) e legacy (`R<n>`, `FR<n>`, `(parent R12)`); requisiti dell'initiative da `## Capabilities`, poi `## Requirements` | bmad7-fixture |
| ticket-tree | Albero e regole di `tickets.py`: program e initiative figlie, `[[entry]]` diretti nell'initiative, `backlog/`, `after` a tabella, precedenze file/entry e stato della board come BMAD; i conflitti restano visibili | bmad7-fixture |
| doc-classification | Tipo dei documenti dai nomi dei template e da `type`/`superseded_by` del frontmatter; le euristiche attuali come ripiego; nessun testo in italiano nel riconoscimento | bmad7-fixture |
| traceability-covers | Catena dai `covers` dichiarati (capability → epic → requisito dell'epic → story); capability lette anche dalla tabella dell'initiative o della PRD; abbinamento `FRn` ↔ `CAP-n` per numero solo per alberi legacy | ids-requirements, ticket-tree |

Ordine di build: bmad7-fixture → ids-requirements, ticket-tree, doc-classification → traceability-covers

## Decisioni prese

- Perimetro: BMAD 7 attuale come formato principale, formati di page-builder come ripiego (scelta dell'utente, 2026-12-05).
- Progetti BMAD v6 (`planning-artifacts/epics.md`, `sprint-status.yaml`) fuori perimetro: sono un altro modello dati.
- Traduzione dell'interfaccia fuori perimetro: è un problema diverso dalla genericità del parser.
- Regola di non regressione: lo smoke test di page-builder e i test esistenti non cambiano asserzioni, salvo dove BMAD dice esplicitamente altro (precedenze file/entry, stato della board); quei casi vanno elencati nella spec del modulo.

## Domande aperte

- Le differenze di precedenza con `tickets.py` (il file vince su `after`/`hitl`; `blocked` va in in-progress sulla board) cambierebbero cosa si vede su page-builder: allinearsi a BMAD o tenere il comportamento attuale?
- Serve un secondo progetto reale oltre a page-builder per lo smoke test, o basta la fixture dai template?
