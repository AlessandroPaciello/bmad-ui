# BMAD UI

Workspace web **in sola lettura** per esplorare un progetto [BMAD](https://github.com/bmad-code-org/BMAD-METHOD) direttamente da GitHub: initiative, epic, story, tracciabilità dei requisiti, dipendenze, decisioni e agenti. È un'app statica: non c'è un server, il browser legge il repository tramite le API di GitHub.

## Viste

| Vista | Cosa mostra | Da dove legge |
|---|---|---|
| **Panoramica** | Avanzamento per epic, ticket in corso e prossimi, documenti recenti | tutto |
| **Struttura** | Albero initiative → epic → story nell'ordine di build, con fonti e companion | `initiative-*.md`, `tickets/tickets.toml`, `epic-*.md` |
| **Kanban** | Ticket per stato, filtrabili per epic e tipo | `status` del plan, poi `status`/`tracker_status` della story |
| **Tracciabilità** | Matrice requisiti × epic (`covers`) e requisiti dell'epic × story, con i buchi di copertura | sezione `## Requirements`, `covers` |
| **Dipendenze** | Ordine degli epic e grafo `after` delle story | `after` (id locale o tracker id) |
| **Decisioni** | Voci dei `.memlog.md` filtrabili per tag, documenti per data | `.memlog.md`, `date`/`updated`/`created` |
| **Agenti & skill** | Agenti, workflow dei moduli, skill installate | `_bmad/config.toml`, `module-help.csv`, `.claude/skills` |
| **Documenti** | Browser dei file con markdown, frontmatter navigabile, anteprima dei mockup HTML | `_bmad-output/**` |

Ricerca globale con `/` o `Ctrl+K`.

## Uso

```bash
npm install
npm run dev      # http://localhost:5173
```

Inserisci `owner/repo`, `owner/repo@branch` oppure un URL GitHub (`https://github.com/owner/repo/tree/develop/...`). Gli URL dell'app sono condivisibili: `#/owner/repo/branch/board`.

- **Repo pubblici**: nessun token. Vengono fatte 2–3 chiamate API per caricamento (limite anonimo: 60/ora); i file arrivano da `raw.githubusercontent.com`.
- **Repo privati** o uso intensivo: un token *fine-grained* con **Contents: read-only** sul solo repository. In chiaro resta solo in memoria; se scegli *Ricorda su questo dispositivo* viene salvato in `localStorage` solo cifrato (AES-GCM, chiave derivata con PBKDF2 da una tua passphrase, mai salvata) e all'apertura della pagina ti viene chiesta la passphrase. Viene inviato solo a `api.github.com`; i file si leggono via GraphQL a lotti da 60.
- I file sono messi in cache in IndexedDB per SHA del blob: dopo il primo caricamento si scaricano solo i file cambiati.

I mockup HTML sono mostrati in un `iframe` con `sandbox="allow-scripts"` senza `allow-same-origin`, quindi i loro script non possono leggere il token né lo storage dell'app. Il markdown è reso senza HTML grezzo.

## Come interpreta la struttura BMAD

Diagrammi completi (struttura, modello dei dati, flussi): [`docs/bmad-architecture.md`](docs/bmad-architecture.md).

- **Cartella di output**: `[core].output_folder` di `_bmad/config.toml`, altrimenti `_bmad-output`.
- **Initiative**: qualsiasi `.md` con `type: initiative`; i requisiti sono le righe `**R1 (FR1):** …` della sezione `## Requirements`.
- **Epic**: `[[epic]]` di `<initiative>/tickets/tickets.toml` (ordine = ordine di build) uniti ai file con `type: epic`; i requisiti dell'epic accettano sia `**R1 (parent R12):**` sia `### R1 (parent R12): Titolo`.
- **Ticket**: `[[entry]]` di `<epic>/tickets/tickets.toml`, uniti per id al file della story (`id:`) e al plan (`*-plan.md` con `ticket:`). Lo stato viene dal plan, poi dalla story.
- Il frontmatter YAML è letto in modo tollerante: valori non quotati con `: ` (es. `title: Epic: X`) sono accettati come BMAD li scrive.

## Sviluppo

### Devcontainer

`.devcontainer/` ha la stessa impostazione di page-builder: container isolato (niente socket Docker, niente rete host, niente sudo), con Node 24, GitHub CLI, Claude Code, OpenCode e OpenChamber. In più c'è Google Chrome, perché `chrome-devtools-mcp` funzioni nel container.

- Aprilo da VS Code (**Reopen in Container**) o con `npx @devcontainers/cli up --workspace-folder .`. Alla creazione esegue `npm ci` e `npx skills install`.
- Porte, solo su `127.0.0.1` dell'host: **5173** per `npm run dev`, **3100** per OpenChamber (nel container è la 3000; è spostata per poter tenere acceso anche il devcontainer di page-builder).
- Login di `gh`, Claude Code, OpenCode e OpenChamber restano nei volumi `bmad-ui-*` tra un rebuild e l'altro.
- Nel container `chrome-devtools-mcp` gira headless e con `--no-sandbox`, tramite `~/.config/cd4a/config.json` (di root, in sola lettura). `.mcp.json` e `opencode.json` sono gli stessi dell'host. Il sandbox di Chrome non può partire col profilo seccomp di Docker, quindi l'isolamento è quello del container.
- OpenChamber ascolta su `0.0.0.0` senza password (`OPENCHAMBER_ALLOW_UNAUTHENTICATED_LAN`): la porta è pubblicata solo su localhost, quindi è come un OpenChamber locale. Per proteggerlo comunque, imposta `OPENCHAMBER_UI_PASSWORD`.

### Skill e MCP degli agenti

Le skill (da [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills)) non sono nel repo: è versionato solo `skills-lock.json`. Dopo il clone:

```bash
npx skills install   # ripristina le skill in .agents/skills (OpenCode) e .claude/skills (Claude Code)
```

Il server MCP `chrome-devtools`, usato da `browser-testing-with-devtools`, è configurato in `.mcp.json` (Claude Code) e `opencode.json` (OpenCode).

### Comandi

```bash
npm test                          # test del parser con fixture
BMAD_REPO=/path/al/repo npm test  # smoke test su un checkout locale reale
npm run build                     # typecheck + build in dist/
npm run lint:fsd                  # regole di Feature-Sliced Design
```

### Struttura del codice

`src/` segue [Feature-Sliced Design](https://feature-sliced.design/docs/get-started/overview). Ogni layer importa solo dai layer sotto di sé, e da fuori una slice si importa solo dal suo `index.ts` (alias `@/`, per esempio `@/entities/project`).

| Layer | Contenuto |
|---|---|
| `app/` | avvio, router, layout con il menu, stili globali |
| `pages/` | una cartella per pagina (`ui/`, e `model/` per la logica usata solo lì), più `not-found` |
| `widgets/` | blocchi grandi riusati: `search`, `doc-viewer`, `loading-screen` |
| `features/` | azioni dell'utente: `unlock-vault` (sblocco del token cifrato) |
| `entities/project/` | il dominio BMAD: modello, parser di ticket/spec/issue, analisi (stato, blocchi, tracciabilità, milestone), store React e componenti di dominio |
| `shared/` | senza dominio: client GitHub e cache (`api`), menu (`config`), utility e parser generici (`lib`), componenti di base (`ui`) |

Le regole si controllano con `npm run lint:fsd` ([Steiger](https://github.com/feature-sliced/steiger)), anche in CI. I test stanno in `__tests__/` accanto alla slice che verificano e possono importarne gli interni.

## Deploy

Il workflow `.github/workflows/deploy.yml` esegue test e build a ogni push su `main` e pubblica `dist/` su GitHub Pages. Va attivato una volta in **Settings → Pages → Source: GitHub Actions**.
