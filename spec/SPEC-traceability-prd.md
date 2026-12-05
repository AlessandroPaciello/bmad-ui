# Spec: traceability-prd — V1

Modulo `traceability-prd` della [capability map](./capability-map.md). Dipende da [parser-v7](./SPEC-parser-v7.md): requisiti con `refs`, `covers`, `coversParent`, ticket e stati. Legge la SPEC indicata in `sources` dell'initiative, senza modificare file.

## Objective

Oggi **Tracciabilità** mostra due matrici: requisiti dell'initiative × epic e requisiti dell'epic × story. Manca il livello che BMAD 7 ha messo al posto del PRD: la **SPEC-kernel** con le sue capability `CAP-n`. Manca anche una lettura per requisito di *cosa è pianificato* e *cosa è fatto*: le matrici dicono chi copre cosa, non a che punto è un requisito.

Il modulo aggiunge una vista **Catena**: `CAP-n` della SPEC → requisito dell'initiative (`FRn` / `Rn`) → requisiti degli epic che lo ereditano → story che lo coprono, con stato *non pianificato / pianificato / in corso / fatto*. Su page-builder i requisiti sono 15 e le capability 15, con corrispondenza `FRn` ↔ `CAP-n` verificata; R3, per esempio, è coperto da CAP-3 e da più story.

Le matrici attuali restano, in una scheda separata.

## Requisiti

### D1 — Capability della SPEC

Nuovo `src/lib/traceability.ts`, puro e testato:

- `parseCapabilities(md, path)`: legge la sezione `## Capabilities` e i bullet `- **CAP-n — Titolo**` con i sotto-campi `**intent:**` e `**success:**` (le righe di continuazione indentate si uniscono); si ferma al CAP successivo o a un'altra sezione. Restituisce `{ id, title, intent, success, path, order }`, in ordine di numero.
- `initiativeCapabilities(init, project)`: risolve i percorsi di `doc.frontmatter.sources` su `project.docs` e concatena le capability; i companion non si leggono. Un file mancante o un CAP malformato non interrompe la vista.
- **Corrispondenza:** per un requisito si usa il numero di `FRn` nei `refs` (altrimenti quello di `Rn`) e si cerca il `CAP-n` con lo stesso numero. Senza corrispondenza il requisito resta nella catena con "capability non trovata"; le capability senza requisito si elencano in una nota, per far emergere lo scostamento SPEC ↔ requisiti.

### D2 — Catena per requisito

Una card per ogni requisito dell'initiative, nell'ordine dei file:

- **Testata:** `R1 (FR1)`, chip `CAP-1` con link al file SPEC, badge di avanzamento, conteggio "3 storie · 1 fatta".
- **Requisito:** il testo, con il componente `Markdown`.
- **Capability:** titolo, `intent` in Markdown (i link relativi si risolvono sulla SPEC), `success` in un `<details>` chiuso.
- **Requisiti degli epic:** ogni requisito dell'epic che riferisce questo requisito (in `refs`, `R1` o `FR1`, anche con sotto-id `R1.2`), con nome e stato dell'epic e link al documento. Se nessun requisito dell'epic lo cita ma l'epic lo elenca in `covers`, l'epic compare lo stesso come "coperto dagli epic": la copertura dichiarata non si perde.
- **Story:** i ticket con `coversParent` che contiene il requisito, più quelli che coprono un requisito dell'epic collegato (senza duplicati), con link, stato e epic quando sono più di uno. I ticket si mostrano con `TicketLine`.
- **Avanzamento:** `non pianificato` (nessuna story), `pianificato` (story ma nessuna fatta), `in corso` (alcune fatte), `fatto` (tutte fatte). Contano come fatte solo le story con stato `done`; `review` non è fatto. Barra `fatte/totali` con etichetta accessibile.
- Requisito senza epic: avviso "nessun epic copre questo requisito", come il callout di oggi; requisito senza story: "non pianificato".

### D3 — Matrici

Le due matrici esistenti (requisiti × epic, requisiti dell'epic × story) restano identiche in una scheda **Matrici**: nessuna informazione viene rimossa. La scheda **Catena** è quella predefinita. Un controllo segmentato permette di passare dall'una all'altra; lo stato è locale alla vista. L'avviso dei requisiti non coperti resta sopra entrambe.

### D4 — Layout e accessibilità

- Card della catena a piena larghezza, con due colonne su schermi larghi (a sinistra requisito e capability, a destra copertura e story) e una sola sotto 900 px.
- Titoli `h2`/`h3` coerenti, `<details>` per il testo lungo, barra con `aria-label` "n di m storie fatte", nessuno sconfinamento orizzontale a 380 px.
- Testi dei file sempre con `Markdown`; niente HTML grezzo.

### D5 — Nessuna scrittura, nessuna rete

Solo lettura di file già indicizzati; nessuna richiesta GitHub e nessuna modifica al modello o al parser. La fonte resta la SPEC nei file.

## Tech Stack, Commands, Project Structure

Come nei moduli precedenti. File: `src/lib/traceability.ts`, `src/views/Traceability.tsx` (contenitore e schede), `src/views/traceability/Chain.tsx`, `src/views/traceability/Matrices.tsx` (matrici spostate senza modifiche), `src/styles.css`. Test in `src/lib/__tests__/traceability.test.ts`.

## Testing Strategy

- `parseCapabilities`: fixture con due CAP, `intent` e `success` su più righe, testo estraneo e seconda fonte.
- Corrispondenza `FRn` ↔ `CAP-n`, requisito senza CAP, capability senza requisito.
- Catena: requisito con due epic, story fatte/in review/backlog; `done` esclude review; nessun duplicato; sotto-id `R1.2`; `coversParent`.
- Page-builder: 15 requisiti, 15 capability, tutti abbinati; R3 ha CAP-3 e almeno una story.
- Verifica visiva delle due schede a 1180 e 380 px; browser reale senza token, nessun errore in console.

## Boundaries

- Sempre: leggere solo `sources`, non i companion; mantenere le matrici; rispettare i testi dei file.
- Chiedere prima: cambi al modello o al parser; nuove fonti dati.
- Mai: modificare SPEC o requisiti, usare GitHub per la tracciabilità, rimuovere informazioni dalle matrici.

## Success Criteria

- D1–D5 implementati; `traceability` testato; test esistenti invariati; build verde.
- Su page-builder la scheda Catena mostra 15 requisiti con 15 capability abbinate e l'epic che li copre; R1, R2, R3, R4 e R12 hanno story, gli altri risultano *non pianificato* perché quei requisiti non hanno ancora story. R3 mostra CAP-3, il requisito dell'epic e le sue 9 story.
- I badge distinguono *non pianificato*, *pianificato*, *in corso* e *fatto*; `review` non conta come fatto.
- La scheda Matrici è identica a prima; a 380 px non c'è sconfinamento.

## Out of Scope (Deferred)

- Capability dai companion o da altre fonti.
- Stato delle issue GitHub nella catena: i file restano la fonte.
- Modifica di requisiti o dei loro collegamenti.
- Tracciamento dei task dentro le story: già nella pagina del ticket.

## Open Questions

Risolte con l'approvazione della spec:

1. Due schede, **Catena** (predefinita) e **Matrici**.
2. "Fatto" quando **tutte** le story sono `done`; `review` escluso.
