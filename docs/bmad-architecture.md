# Architettura: come bmad-ui legge un progetto BMAD

Mappa di come è organizzato un progetto BMAD, di quale modulo di dominio (`src/entities/project/model`, con `src/shared` per GitHub e i parser generici) interpreta ogni parte e di quale vista la mostra. Descrive il formato letto oggi (page-builder); le differenze di BMAD 7 sono in fondo.

## 1. Vista d'insieme

Tre livelli: file del repo BMAD → modulo di dominio che li interpreta → pagina (`src/pages`) che li mostra. La struttura di `src/` segue [Feature-Sliced Design](https://feature-sliced.design): vedi il README.

```mermaid
flowchart LR
  subgraph REPO["Repository BMAD (GitHub)"]
    CFG["_bmad/config.toml<br/>core, agents"]
    CSV["_bmad/**/module-help.csv"]
    TRK["_bmad/custom/<br/>ticketing-store-config.toml"]
    SK[".claude / .agents / .opencode<br/>/skills/*/SKILL.md"]
    OUT["_bmad-output/**<br/>initiative, epic, story, plan,<br/>spec, arch, ux, memlog…"]
    GHI[("GitHub Issues")]
  end

  subgraph LIB["src/shared + src/entities/project/model (senza React)"]
    GH["github.ts + cache.ts<br/>albero file, testi, cache per SHA"]
    FM["frontmatter.ts · toml.ts"]
    MODEL["project.ts<br/>buildProject()"]
    TIX["tickets.ts<br/>merge toml+story+plan, after"]
    ST["status.ts"]
    BLK["blocking.ts"]
    TR["traceability.ts"]
    SP["specs.ts"]
    GR["graph.ts (pages/graph)"]
    ISS["issues.ts"]
  end

  subgraph UI["src/pages"]
    OV[Overview]
    TREE[TreeView]
    BOARD[Board]
    TRACE[Traceability]
    SPECS[Specs]
    GRAPH[Graph]
    TL[Timeline]
    AG[Agents]
    FILES[Files]
    TV[TicketView]
    IV[Issues]
  end

  CFG & CSV & TRK & SK & OUT --> GH --> FM --> MODEL
  MODEL --> TIX --> ST
  GHI --> ISS
  MODEL --> BLK & TR & SP & GR & ISS

  MODEL --> OV & TREE & FILES & TL & AG
  BLK --> BOARD & TV
  TR --> TRACE
  SP --> SPECS
  GR --> GRAPH
  ISS --> IV & TV & BOARD
```

## 2. Com'è organizzato un progetto BMAD

### 2a. Cartelle

```mermaid
flowchart TD
  ROOT["repo/"] --> BMAD["_bmad/"]
  ROOT --> OUTF["_bmad-output/<br/>(o core.output_folder)"]
  ROOT --> SKD[".claude/skills/…"]

  BMAD --> C1["config.toml<br/>[core] output_folder, project_name<br/>[agents.*]"]
  BMAD --> C2["&lt;modulo&gt;/module-help.csv<br/>workflow dei moduli"]
  BMAD --> C3["custom/ticketing-store-config.toml<br/>store = github, repo, label"]

  OUTF --> INI["&lt;initiative&gt;/"]
  INI --> INIMD["&lt;initiative&gt;.md<br/>type: initiative<br/>## Requirements"]
  INI --> INIT["tickets/tickets.toml<br/>[[epic]] in ordine di build"]
  INI --> MEM[".memlog.md"]
  INI --> DOCS["spec / architecture / ux /<br/>forge / spikes / brainstorming"]
  INI --> EP["tickets/&lt;epic-slug&gt;/"]
  EP --> EPMD["&lt;epic&gt;.md<br/>type: epic, covers, after"]
  EP --> RETRO["*retrospective*.md"]
  EP --> EPT["tickets/"]
  EPT --> ETOML["tickets.toml<br/>[[entry]] id, title, after, covers"]
  EPT --> STORY["&lt;story&gt;.md<br/>id:, status, tracker_id"]
  EPT --> PLAN["*-plan.md<br/>ticket:, status"]
```

### 2b. Modello dei dati (prodotto da `buildProject`)

```mermaid
classDiagram
  class Project {
    outputFolder
    projectName
    docs : Map~path, Doc~
    initiatives[]
    tickets : Map~key, Ticket~
    memlog[]
    agents[]
    moduleSkills[]
    installedSkills[]
    tracker : TrackerConfig
    warnings[]
  }
  class Initiative {
    slug
    title
    status
    requirements[]  R1 (FR1)
    trackerId  milestone
  }
  class Epic {
    slug
    order  build
    covers[]  requisiti initiative
    requirements[]  R1 (parent R12)
    after[]
    gatedBy[]
    retrospective
  }
  class Ticket {
    key  epic#id
    type
    covers[]  requisiti epic
    after[]
    deps[]
    hitl
    risk
    status
    planStatus
    fileStatus
    trackerStatus
    conflicts[]
  }
  class Doc {
    path
    kind
    frontmatter
    body
    date
  }
  class Requirement {
    id
    refs[]
    text
    scenarios[]
  }

  Project "1" --> "*" Initiative
  Project "1" --> "*" Doc
  Initiative "1" --> "*" Epic
  Epic "1" --> "*" Ticket
  Initiative --> Requirement
  Epic --> Requirement
  Initiative --> Doc
  Epic --> Doc
  Ticket --> Doc : story
  Ticket --> Doc : plan
```

## 3. Le sezioni una per una

| Sezione | Cos'è | Da dove legge | Regole principali | Viste |
|---|---|---|---|---|
| **Config** | Impostazioni del progetto BMAD | `_bmad/config.toml` (ripiego `config.yaml`) | `output_folder` decide quali file indicizzare | tutte |
| **Initiative** | Obiettivo di alto livello, con i requisiti `FRn` | `.md` con `type: initiative` | requisiti da `**R1 (FR1):**` in `## Requirements` | Tree, Traceability, Specs, Overview |
| **Epic** | Blocco di lavoro dentro l'initiative | `[[epic]]` di `<init>/tickets/tickets.toml` + `.md` `type: epic` | l'ordine viene dal toml; gli epic presenti solo come file vanno in coda. `covers` → requisiti dell'initiative, `after` → gate | Tree, Graph, Traceability |
| **Ticket / story** | Unità di lavoro | `[[entry]]` del toml dell'epic + story (`id:`) + plan (`ticket:`) | per titolo, `after`, `covers` e `hitl` vince il toml; se differisce dal file → `conflicts` | Board, Graph, TicketView |
| **Stato** | Dove si trova un ticket | plan → story → `tracker_status` → toml | normalizzato in 7 gruppi (`status.ts`) | Board, Overview |
| **Dipendenze** | Ordine e blocchi | `after` di epic e ticket | risolte come `tickets.py`: numero locale → `epic.entry` → `epic-<slug>` → tracker id | Graph, Board (bloccati) |
| **Documenti** | Tutti gli altri artefatti | `_bmad-output/**` | tipo dedotto da `type` del frontmatter + pattern sui percorsi (`detectKind`) | Files, Specs |
| **Decisioni** | Diario delle decisioni | `.memlog.md` | voci filtrabili per tag e data | Timeline |
| **Agenti & skill** | Chi lavora e con quali workflow | `[agents]`, `module-help.csv`, `*/skills/*/SKILL.md` | — | Agents |
| **Tracker GitHub** | Mirror dei ticket come issue | `ticketing-store-config.toml` + API Issues | solo con `store = github` e token; abbinamento per `tracker_id` | Issues, TicketView, Board |

## 4. Flussi

### 4a. Caricamento di un repository

```mermaid
sequenceDiagram
  actor U as Utente
  participant C as Connect / Unlock
  participant S as store.tsx (ProjectProvider)
  participant G as GitHubSource
  participant DB as IndexedDB (cache)
  participant M as buildProject
  participant I as issues.ts

  U->>C: owner/repo@branch (+ token opz.)
  opt token salvato cifrato
    C->>S: unlockVault(passphrase) → token in memoria
  end
  S->>G: resolve() → commitSha + albero file
  S->>G: legge _bmad/config.toml → output_folder
  S->>S: filtra file (isTextForIndex)
  S->>G: readTexts(file)
  G->>DB: getMany(sha)
  G-->>G: scarica solo i blob mancanti (raw o GraphQL a lotti)
  G->>DB: putMany
  S->>M: buildProject({files, texts})
  M-->>S: Project
  par in parallelo, senza bloccare la UI
    S->>I: fetchIssues + matchIssues (se store = github e token)
  end
  S-->>U: viste pronte
```

### 4b. Assemblaggio di un ticket e del suo stato

```mermaid
flowchart TD
  E["[[entry]] in tickets.toml"] --> MERGE
  SD["story .md (id: N)"] --> MERGE
  PL["*-plan.md (ticket: N)"] --> MERGE
  MERGE{"merge per id"} --> CF{"title / risk / hitl / covers<br/>diversi tra toml e file?"}
  CF -- sì --> CONF["conflicts[] mostrati in UI<br/>(vince il toml)"]
  CF -- no --> T[Ticket]
  CONF --> T

  T --> S1{"plan.status?"}
  S1 -- sì --> RAW[rawStatus]
  S1 -- no --> S2{"story.status?"}
  S2 -- sì --> RAW
  S2 -- no --> S3{"tracker_status?"}
  S3 -- sì --> RAW
  S3 -- no --> S4["status dell'entry toml"] --> RAW
  RAW --> N["normalizeStatus →<br/>backlog · ready · in-progress ·<br/>review · done · blocked · dropped"]
  N --> B["Board / Overview"]
  T --> DEP["after → resolveDeps → deps"]
  DEP --> BL["blocking.ts: waitingOn / blockInfo"]
  BL --> B
```

### 4c. Catena di tracciabilità

```mermaid
flowchart LR
  CAP["Capability<br/>CAP-n nella SPEC/PRD"] -. "FRn ↔ CAP-n per numero (legacy)" .-> FR
  FR["Requisito initiative<br/>R1 (FR1)"] -- "covers dell'epic" --> EP[Epic]
  EP --> ER["Requisito epic<br/>R1 (parent R12)"]
  ER -- "covers della story" --> ST[Story / ticket]
  ST --> PR["avanzamento<br/>none · planned · active · done"]
  FR -. "nessun epic lo copre" .-> GAP(["buco di copertura"])
```

### 4d. Confronto con GitHub Issues

```mermaid
flowchart LR
  T["Ticket / Epic<br/>tracker_id"] -->|abbinamento per numero| GI[Issue GitHub]
  GI --> BS["boardState: label status:*<br/>o CLOSED → done / dropped"]
  T --> LS["localState: plan.status<br/>ready → backlog, blocked → in-progress"]
  BS & LS --> D{"confronto"}
  D --> DR["Drift: status · mirror · parent ·<br/>milestone · blockedBy · hitl · risk"]
  T -.->|tracker_id senza issue| MISS[missing]
  GI -.->|issue BMAD senza file| UNA[unadopted]
  T -.->|senza tracker_id| UNP[unpublished]
```

## 5. Cosa cambia con BMAD 7 (non ancora implementato)

Nuovi livelli e formati che il parser dovrà leggere, con page-builder come ripiego legacy.

```mermaid
flowchart LR
  PRG["program"] --> INI2["initiative"]
  INI2 --> CAPS["## Capabilities<br/>CAP-N · INIT-01"]
  INI2 --> EPS["[[epic]]"]
  INI2 --> DIR["[[entry]] senza epic"]
  INI2 --> BKL["backlog/"]
  EPS --> REQ7["E01-REQ-01"]
  EPS --> GATE["after a tabella<br/>{ epic = 1, needs = … }"]
  DOC7["arch-spine · arch-epic-* · ux-system-* ·<br/>DESIGN.md · EXPERIENCE.md · superseded_by"]
```
