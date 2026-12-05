# Spec: specs-view — V1

Modulo `specs-view` della [capability map](./capability-map.md). Dipende da [parser-v7](./SPEC-parser-v7.md): documenti indicizzati con `kind`, frontmatter `sources`/`companions` e data. Legge solo file già nel repository, senza modifiche e senza rete.

## Objective

Oggi i documenti di specifica sono raggiungibili solo dalla **Struttura** o da **Documenti**, ordinati per cartella, e la **Panoramica** ne mostra gli ultimi otto. Non c'è un posto che risponda a "quale SPEC governa questa initiative, quali companion la completano, quali decisioni AD sono state prese, quali review l'hanno validata". La capability map lo chiama `specs-view`.

Il modulo aggiunge **Specifiche** (`/specs`): per initiative, il contratto cannonico (SPEC e companion), l'architettura con le decisioni `AD-n`, il design UX, le review e l'archivio storico. Forge, spike e brainstorming sono trasversali alle initiative e compaiono in una sezione a parte.

Su page-builder la SPEC ha 5 companion correnti, 2 spine di architettura (13 + 9 AD, la seconda superata), 3 documenti UX, 6 review e un archivio v6 di documenti storici.

## Requisiti

### D1 — Lettura dei documenti (`src/lib/specs.ts`)

Nuovo modulo puro e testato:

- `parseDecisions(md)`: legge i titoli `### AD-n — Titolo` (2–4 `#`) di una spine, nello stesso ordine del file; separa un eventuale stato finale tra parentesi quadre (`[ADOPTED]`, `[rivisto 2026-09-12]`, …) dal titolo. Le righe di tabella che citano `AD-n` non sono decisioni.
- `docSummary(doc)`: una sintesi breve, in quest'ordine: `description`, `scope`, `purpose` del frontmatter, solo se sono prosa (non etichette come `build-substrate`); altrimenti il primo paragrafo di prosa del corpo (si saltano titoli, blockquote, liste, tabelle e blocchi di codice).
- `buildSpecs(init, project)`:
  - **core**: i documenti risolti dalle `sources` dell'initiative (percorsi relativi alla radice o alla cartella dell'initiative); una fonte mancante finisce in `missing`, senza interrompere.
  - **companion**: `companions` della SPEC più `companions` dell'initiative, deduplicati, meno i core; architettura, UX e review vanno nelle rispettive sezioni, non tra i companion.
  - **architecture**, **ux**, **review**: documenti del tipo giusto sotto `initiative.folder` (o citati tra le fonti/companion), esclusi archivi; ordine per data decrescente, poi percorso.
  - **archive**: documenti sotto una cartella `archive*` dentro `initiative.folder`, esclusi memlog e ticket, in un elenco separato e chiuso.
  - Ogni voce ha `doc`, `summary` e, per l'architettura, `decisions` e `superseded` (la riga `> **Superato…**` / `Superseded`, se presente).
- `artifactGroups(project)`: gruppi per cartella sotto `forge/`, `spikes/` e `brainstorming/` dell'output folder; titolo dal documento principale (`forged-idea.md`, `README.md`, altrimenti il primo), conteggio dei markdown e link. I `.memlog.md` non contano.
- La risoluzione dei percorsi condivisa con `traceability` va estratta in `src/lib/refs.ts` e usata da entrambi, senza cambiare il comportamento attuale.

### D2 — Contratto

Prima sezione della pagina:

- La SPEC core in evidenza con badge "contratto canonico", titolo, data e sintesi; link al documento.
- I companion in righe compatte con tipo, titolo, data e sintesi; nessun duplicato.
- Se `sources` è vuoto o nessuna fonte esiste, un avviso spiega che l'initiative non dichiara una SPEC e che restano le altre sezioni.
- Un conteggio in testa: `1 SPEC · 5 companion`.

### D3 — Architettura e decisioni

Una card per spine:

- Titolo, data, sintesi e badge **superata** con il motivo in tooltip quando il documento si dichiara superato.
- Conteggio delle decisioni e, in un `<details>` chiuso, l'elenco `AD-n` con titolo e stato (`ADOPTED`, `rivisto …`, nessuno). Ogni decisione linka al documento.
- Spine senza `AD-n`: la card resta con "nessuna decisione AD".

### D4 — UX, review, archivio e artefatti

- **UX**: card per `DESIGN`/`EXPERIENCE` (e altri documenti UX) con sintesi, data e link.
- **Review e validazione**: righe con titolo, data, tipo e link; nessun verdetto inventato. Sono review i documenti con `review`, `validation` o `readiness` nel nome, anche se stanno nella cartella dell'architettura o della UX.
- **Archivio**: `<details>` chiuso con i documenti storici e l'avviso che non fanno parte del contratto corrente.
- **Forge, spike e brainstorming**: sezione unica sotto le initiative, con un `<details>` chiuso per tipo e una riga per cartella (titolo, numero di documenti, link al principale).
- Sezioni vuote: una riga `muted` che dice perché (es. "Nessuna review sotto questa initiative"), non una card vuota.

### D5 — Layout e accessibilità

- Pagina con selettore initiative (se più di una), statistiche in testa, sezioni a piena larghezza; griglia a due colonne sopra 900 px, una sola sotto.
- Titoli `h1`/`h2`/`h3` coerenti; `<details>` per gli elenchi lunghi; nessun testo troncato senza `title`; nessuno sconfinamento a 380 px.
- Sintesi e nomi dai file sempre con il componente `Markdown` dove c'è prosa; niente HTML grezzo.

### D6 — Nessuna scrittura, nessuna rete

Solo lettura dei documenti già indicizzati; nessuna richiesta GitHub, nessun cambiamento a modello o parser. La fonte resta il repository.

## Tech Stack, Commands, Project Structure

Come nei moduli precedenti. File: `src/lib/refs.ts`, `src/lib/specs.ts`, `src/views/Specs.tsx`, `src/views/specs/Architecture.tsx`, `src/views/specs/Artifacts.tsx`, `src/components/DocRow.tsx`, `src/styles.css`, voce di menu e rotta `/specs` in `src/App.tsx`. Test in `src/lib/__tests__/specs.test.ts`.

## Testing Strategy

- `parseDecisions`: due spine, stati `[ADOPTED]` e `[rivisto …]`, titolo con trattino, tabella che cita `AD-n` ignorata, doc senza AD.
- `buildSpecs`: fonte relativa e assoluta, fonte mancante, companion della SPEC e dell'initiative deduplicati, architettura/UX/review separate, archivio escluso dalle sezioni correnti, documenti di un'altra initiative esclusi.
- `docSummary`: frontmatter prima del corpo, primo paragrafo che salta titoli e blockquote, corpo vuoto.
- `artifactGroups`: forge con più documenti, spike, brainstorming, `.memlog.md` escluso, cartella senza markdown esclusa.
- Page-builder: 1 core, 5 companion, 2 spine con 22 AD (13 + 9), 3 UX, 6 review, archivio non vuoto.
- Verifica visiva a 1180 e 380 px; browser reale senza token, nessun errore in console.

## Boundaries

- Sempre: leggere solo documenti indicizzati; mantenere il comportamento di `traceability`; rispettare i testi dei file.
- Chiedere prima: cambi al modello o al parser; nuove fonti dati; mostrare contenuti fuori dall'output folder.
- Mai: modificare o spostare documenti, dedurre un verdetto di review, usare GitHub, rimuovere la vista Documenti.

## Success Criteria

- D1–D6 implementati; `specs` testato; test esistenti invariati; `tsc`, `npm test` e `npm run build` verdi.
- Su page-builder: contratto con 1 SPEC e 5 companion; architettura con 2 spine e 22 decisioni totali, la spine 2026-10-03 marcata superata; 3 documenti UX; 6 review; archivio e artefatti presenti e chiusi.
- Le sezioni vuote spiegano perché; le fonti mancanti sono elencate; nessun duplicato tra core, companion e sezioni.
- A 380 px nessuno sconfinamento; nessun errore in console senza token.

## Out of Scope (Deferred)

- Rendere il corpo completo dei documenti dentro Specifiche: si continua ad aprire il documento.
- Modifica, confronto tra versioni o diff dei documenti.
- Documenti fuori dall'output folder o non indicizzati.
- Stato GitHub delle review o delle decisioni.

## Open Questions

Risolte con l'approvazione della spec: forge, spike e brainstorming in una sezione trasversale chiusa; decisioni AD in un elenco chiuso dentro ogni spine; archivio storico in una sezione chiusa.
