# Implementation Plan: specs-view

Source spec: [spec/SPEC-specs-view.md](../spec/SPEC-specs-view.md) · Moduli precedenti: [done/](./done/)

## Overview

Prima la lettura pura (risoluzione condivisa dei riferimenti, decisioni AD, sintesi, associazione dei documenti, gruppi di artefatti) con i test; poi la pagina Specifiche con contratto, architettura, UX, review, archivio e artefatti; infine la verifica su page-builder e nel browser a 1180 e 380 px.

## Architecture Decisions

- `src/lib/refs.ts`: `resolveDocRef` condiviso con `traceability`, che accetta anche i riferimenti `../../_bmad-output/...` scritti dalla radice.
- `src/lib/specs.ts`: `parseDecisions`, `docSummary`, `buildSpecs`, `artifactGroups`. Nessuna modifica al modello.
- Contratto = `sources` dell'initiative; companion = `companions` della SPEC e dell'initiative, deduplicati; architettura/UX/review per tipo sotto la cartella dell'initiative, archivi esclusi.
- Le decisioni AD sono chiuse in un `<details>` per spine; archivio e artefatti in sezioni chiuse.
- Nuova rotta `/specs` e voce **Specifiche** dopo Tracciabilità.

## Task List

- [x] Task 1: `refs.ts` estratto, `specs.ts` con decisioni, sintesi, sezioni e artefatti, con test
- [x] Task 2: pagina Specifiche (contratto, statistiche, selettore initiative) e componente `DocRow`
- [x] Task 3: architettura con AD, UX, review, archivio e artefatti; rotta e voce di menu; CSS
- [x] Task 4: verifica su page-builder (1 SPEC, 5 companion, 2 spine/22 AD, 3 UX, 6 review), browser 1180 e 380 px

### Checkpoint (fine modulo)

- [x] Success Criteria della spec
- [x] Browser reale senza token: nessun errore, documenti apribili; 1180 e 380 px
- [x] Review

Verifica nel browser reale su page-builder (senza token): contratto con 1 SPEC ("contratto canonico") e 5 companion; 2 spine con 13 + 9 decisioni AD, la spine 2026-10-03 marcata *superata*; 3 documenti UX; 6 review; archivio (26) e artefatti (6 forge, 1 spike, 1 brainstorming) chiusi; i link aprono i documenti. Nessun errore in console; nessuno sconfinamento a 1180 e 380 px anche con tutti i dettagli aperti. 86 test passano, build verde.

Correzioni emerse: la sintesi delle spine usava `purpose: build-substrate` (ora `scope`, e solo testo in prosa); colonne `minmax(0, 1fr)` nelle card delle spine e negli elenchi, che si allargavano sulle parole lunghe a 380 px; stato delle decisioni ridotto alla parola chiave (`ADOPTED`) con il testo intero nel tooltip; nella sezione Review il tipo è sempre "Review" (il parser classifica come UX o architettura le review che stanno in quelle cartelle). Una mutazione sull'esclusione dell'archivio restava verde: aggiunto un report archiviato alla fixture.
