# Vicini — Final Logical & Deployment Architecture

> **Document Role:** Canonical specification of Vicini's six-layer **Modular Monolith** architecture, all five architectural Mermaid diagrams, proposed technology stack & pre-bootstrap version verification checklist, **Interactive Event Map (`Leaflet` / `React Leaflet` / OpenStreetMap)** technical evaluation, and runtime application LLM inference provider evaluation.
> **Origin Notice:** Transferred from pre-event planning documentation into official repository `mark-on/Vicini` and updated with the P0 Interactive Event Map evaluation.
> **Cross-References:** Engine internals live in [`SOCIAL_INTELLIGENCE_ENGINE.md`](./SOCIAL_INTELLIGENCE_ENGINE.md); LLM Organizer & Validator rules in [`LLM_ORGANIZER.md`](./LLM_ORGANIZER.md); Domain Entities in [`DATA_MODEL.md`](./DATA_MODEL.md); Shared Contracts in [`CONTRACTS.md`](./CONTRACTS.md); Privacy & Accessibility in [`PRIVACY_AND_ACCESSIBILITY.md`](./PRIVACY_AND_ACCESSIBILITY.md); Decision Statuses in [`DECISIONS.md`](./DECISIONS.md).

---

## 1. Architectural Style: Six-Layer Modular Monolith (`PROPOSED` — `DEC-01`)

Vicini is architected as a **single-repository, single-runtime Modular Monolith** with strict internal layer boundaries and zero premature microservices, message brokers, external graph databases, or container orchestration.

- **Single shared type system:** TypeScript + Zod contracts in `src/contracts/` eliminate drift across UI (including Interactive Event Map), API routes, Social Intelligence Engine, and LLM Organizer.
- **100% locally runnable & portable:** Single Node.js process + local SQLite file (`./data/vicini.db`); degrades gracefully offline (both LLM -> deterministic fallback AND map tiles -> accessible list view).
- **Clean future extraction seams:** Layers 3, 4, 5, and 6 depend on frozen contracts rather than framework internals.

---

## 2. Layer Responsibilities, Dependencies & Hard Boundaries

| Layer | Logical Name | Primary Responsibilities | Allowed Dependencies | Strictly Forbidden From |
| --- | --- | --- | --- | --- |
| **Layer 1** | **Presentation Layer** | Senior-accessible Italian UI: Mode A (Home, Daily Question, **Interactive Event Map + Accessible List Fallback**, Event Detail/Create, Invitations, Connections, Profile/Consent) and Mode B (Discover People, Neighbor Activity Organization Drafts & Confirmation Gates), typed API client, Zod-validated mock switch. | Shared Contracts, Layer 2 HTTP API, client-only Map renderer (`leaflet`). | Direct DB queries, direct LLM calls, bypassing confirmation gates, exposing private addresses/live user GPS, SSR-importing browser-only Leaflet. |
| **Layer 2** | **API & Application Services** | Session auth & role/ownership enforcement; thin HTTP route handlers; transactional System A services (Session, Profile/Consent/Overrides, Daily Question, Events & Map queries with server-side `venueId` resolution/CRUD/Join/Leave, Invitations, Connections, P1 Caregiver); `PlannerProposalService` (`savePendingProposals` + atomic/idempotent `confirmProposal` with execution-time revalidation); planner HTTP routes (`POST /api/planner/organize`, `POST /api/planner/proposals/:proposalId/confirm`). | Shared Contracts, Layer 3, Layer 4, Layer 5, Layer 6. | Trusting acting `userId` or event coordinates/addresses from client body; mutating domain tables during read/planning endpoints. |
| **Layer 3** | **LLM Social Organizer** | Receives strictly minimized, pseudonymized `PlannerContextDTO` (never raw DB records or precise coordinates); calls **one external runtime LLM** via **one server-side API key** to compare meaningfully distinct feasible alternatives against `UserSocialObjective` and `SocialDecisionPrinciples`; returns strictly closed-world `LLMDecisionDTO`. | Shared Contracts (`PlannerContextDTO`, `LLMDecisionDTO`), configured single runtime LLM Inference Client adapter. | Direct DB access; executing mutations; seeing real names/PII/server pseudonym maps/exact venue GPS; overriding hard constraints; generating free-form factual prose or unverified confidence scores. |
| **Layer 4** | **Deterministic Plan Validator & Hydrator** | Validates **both** LLM outputs and deterministic fallback outputs against strict schema, closed-world membership, evidence validity, Rationale-to-Evidence Coherence Matrix, and live hard constraints; runs `deterministicFallbackOrganizer` on outage/timeout/rejection; hydrates opaque tokens via server-only `PseudonymMap` into `OrganizationPlanDTO` with audited Italian templates, `proposalExpiresAt`, `stateFingerprint`, and truthful `decisionSource`. | Shared Contracts, Server-Only `ServerPlanningEnvelope` (Layer 5), Layer 5 read-only constraint checks. | Performing DB writes; disguising fallback as LLM output; passing unvalidated proposals. |
| **Layer 5** | **Social Intelligence Engine** | Deterministic, privacy-enforcing read-only analytical foundation (6 modules: Social Graph, Interest, Availability, Discovery, Planning, Constraint). Enforces hard constraints, aggregates only consented attributes, generates meaningfully distinct feasible alternatives across all three social expansion strategies (maintaining relationships, discovering new people through existing interests, discovering compatible new hobbies/social opportunities), attaches typed `EvidenceItemDTO[]`, and produces `ServerPlanningEnvelope` with canonical `venueId` and revalidation snapshots. | Shared Contracts, Layer 6 (read-only). | Mutating DB; leaking unconsented attributes; equating co-attendance with friendship; assuming connection grants group-planning data access. |
| **Layer 6** | **Persistence Layer** | SQLite schema (11 P0 domain tables with canonical `venueId` + server-resolved public venue coordinates, plus `planner_proposals` non-binding snapshot/idempotency ledger), Drizzle ORM repositories, `BEGIN IMMEDIATE` transactions, uniqueness constraints (`pairKey`, `(userId, scheduledDate)`), and deterministic Italian synthetic seed/reset CLI. | SQLite engine & Drizzle ORM only. | Ranking heuristics, LLM prompts, HTTP/UI logic. |

---

## 3. Architectural Diagrams (Mermaid)

### 3.1 Logical Architecture Diagram (Six Layers)

```mermaid
flowchart TD
    subgraph L1["Layer 1: Presentation Layer (Accessible Senior UI)"]
        UI["Mode A & B Pages (Home, DailyQ, Event Map + List Fallback, Discover, Organize, Profile)"]
        MapUI["Client-Only Interactive Event Map (Leaflet + Accessible Category Icons + List Fallback)"]
        Confirm["Explicit Confirmation Gates (Join, Leave, Create, Invite, Revoke)"]
        Client["Typed API Client (Live HTTP / Zod-Validated Mock Mode)"]
    end

    subgraph L2["Layer 2: API & Application Services (HTTP + Auth + Transactions)"]
        Routes["Next.js Route Handlers (Auth, Zod Validation, Error Envelopes)"]
        AppSvc["Application Services (Session, Profile, DailyQ, Events & Map Queries, Invites, Connections, P1 Caregiver)"]
        PlanCoord["Planning Request Coordinator (Read-Only Orchestration)"]
    end

    subgraph L3["Layer 3: LLM Social Organizer"]
        Prompt["Bounded Prompt & Schema Builder"]
        LLMClient["Runtime LLM Inference Adapter (External / Optional Local)"]
    end

    subgraph L4["Layer 4: Deterministic Plan Validator & Hydrator"]
        Validator["Schema + Closed-World + Evidence-Coherence + Hard-Constraint Validator"]
        Fallback["Deterministic Fallback Organizer (Same LLMDecisionDTO Output)"]
        Hydrator["Server Hydrator & Audited Italian Template Renderer"]
    end

    subgraph L5["Layer 5: Social Intelligence Engine (Read-Only Analytical Core)"]
        Constraint["Constraint Engine (Privacy, Consent, Eligibility, Capacity, Timing)"]
        Graph["Social Graph"]
        Interest["Interest Engine"]
        Avail["Availability Engine"]
        Discovery["Discovery Engine"]
        Planning["Planning Engine (Feasible Alternatives + Pseudonymization)"]
    end

    subgraph L6["Layer 6: Persistence Layer"]
        Repo["Drizzle ORM Repositories & Immediate Transactions"]
        DB[("SQLite Database (vicini.db / :memory:)")]
    end

    UI --> MapUI
    UI & MapUI --> Confirm --> Client --> Routes
    Routes --> AppSvc
    Routes --> PlanCoord
    AppSvc --> Repo --> DB

    PlanCoord --> Constraint
    Constraint --> Graph & Interest & Avail
    Graph & Interest & Avail --> Discovery & Planning
    Constraint --> Repo

    Planning -->|"PlannerContextDTO (Opaque Tokens Only)"| Prompt
    Prompt --> LLMClient
    LLMClient -->|"LLMDecisionDTO"| Validator
    Planning -->|"ServerPlanningEnvelope (Server-Only PseudonymMap)"| Validator
    Validator -. "Timeout / Unconfigured / Rejected" .-> Fallback
    Fallback -->|"LLMDecisionDTO (Must Pass Same Validator)"| Validator
    Validator -->|"Validated Decision + Provenance"| Hydrator
    Hydrator -->|"OrganizationPlanDTO (0 DB Writes)"| PlanCoord
```

### 3.2 Component Diagram

```mermaid
flowchart LR
    subgraph Shared["Shared Frozen Contracts (src/contracts/)"]
        Tax["Taxonomy, Public Venues & Error Codes"]
        ApiContracts["System A, Map Query & Caregiver DTOs"]
        PlanContracts["OrganizeRequestDTO / PlannerContextDTO / LLMDecisionDTO / OrganizationPlanDTO / EvidenceItemDTO"]
    end

    subgraph WebApp["Web Presentation (Dev 1)"]
        Shell["Accessible AppShell & Demo Switcher"]
        HomeMod["Home + Daily Question Widget"]
        EventsMod["Events Map (Leaflet Client-Only) + List View + Create/Detail"]
        OrgMod["Discover People & Neighbor Organizer Views"]
        ProfileMod["Profile, Interest Overrides & Consent Controls"]
    end

    subgraph ServicesMod["Backend Services & Persistence (Dev 2)"]
        AuthSvc["Session & Role Guard"]
        DailyQSvc["Daily Question Scheduler & History Service"]
        EventSvc["Transactional Events, Public Coordinates & Invitations Service"]
        ConnSvc["Connections & PairKey Consent Service"]
        EnginePkg["Social Intelligence Engine (6 Submodules)"]
        DbPkg["Drizzle Schema, Repositories & Synthetic Seed"]
    end

    subgraph PlannerMod["LLM Organizer & Validation Boundary (Dev 1)"]
        OrgSvc["Organizer Coordinator"]
        LlmAdapter["Configurable LLM Provider Client"]
        ValPkg["Closed-World & Rationale Validator"]
        HydratePkg["Hydrator & Italian Evidence Templates"]
        FallPkg["Deterministic Fallback Selector"]
    end

    WebApp -. "Typed Against" .-> Shared
    ServicesMod -. "Typed Against" .-> Shared
    PlannerMod -. "Typed Against" .-> Shared

    WebApp -->|"REST / JSON"| AuthSvc
    AuthSvc --> DailyQSvc & EventSvc & ConnSvc & OrgSvc
    DailyQSvc & EventSvc & ConnSvc --> DbPkg
    EnginePkg -->|"Read-Only"| DbPkg
    OrgSvc -->|"1. Build Envelope"| EnginePkg
    OrgSvc -->|"2. Decide"| LlmAdapter
    OrgSvc -->|"3. Validate"| ValPkg
    OrgSvc -->|"Fallback"| FallPkg
    FallPkg --> ValPkg
    ValPkg --> HydratePkg
```

### 3.3 Data-Flow Diagram (Privacy & Pseudonymization Boundary)

```mermaid
flowchart LR
    DB[("SQLite DB\n(Real Names, Emails,\nUUIDs, Public Venue Coords,\nConsent Flags, History)")]
    Auth["Authorized Data Loader\n(Filters by Session &\nExplicit Consent Flags)"]
    Engine["Social Intelligence Engine\n(Scores, Aggregates,\nGenerates Feasible Options)"]
    Split{"Server Privacy\nBoundary Split"}
    Env["Server-Only Memory\nServerPlanningEnvelope\n(PseudonymMap:\nopt_1 -> Real Entities,\nPublic Coords, TTL)"]
    Ctx["Outbound Minimized Payload\nPlannerContextDTO\n(Opaque opt_k, ev_k,\nTaxonomy Tags, Counts,\nCoarse Zone/Slot Enums)"]
    LLM["Hosted / Local LLM\n(No DB, No PII,\nNo GPS Coordinates,\nClosed-World JSON Only)"]
    Dec["LLMDecisionDTO\n(Selected opt_k,\ncitedEvidenceIds,\nBalance & Override Codes)"]
    Val["Deterministic Validator\n& Server Hydrator\n(Re-checks Constraints,\nRenders Italian Templates)"]
    Out["OrganizationPlanDTO\n(Authorized Display Names,\nPublic Venues, ISO Times,\nGrounded Reasons,\nExpiresAt & Provenance)"]

    DB --> Auth --> Engine --> Split
    Split -->|"Never Leaves Server"| Env
    Split -->|"Permitted Outbound Only"| Ctx
    Ctx --> LLM --> Dec --> Val
    Env --> Val
    Val --> Out
```

### 3.4 Organizational Decision Sequence Diagram (End-to-End Including Confirmation & Revalidation)

```mermaid
sequenceDiagram
    actor Senior as Senior User (Maria)
    participant UI as Layer 1: Accessible UI
    participant API as Layer 2: API & Services
    participant Eng as Layer 5: Analytical Engine
    participant LLM as Layer 3: LLM Social Organizer
    participant Val as Layer 4: Validator & Hydrator
    participant DB as Layer 6: SQLite Persistence

    Senior->>UI: Select objective ("Organizza con i tuoi vicini") + click "Prepara proposta"
    UI->>API: POST /api/planner/organize (OrganizeRequestDTO, read-only)
    API->>API: Authenticate session & validate OrganizeRequestDTO
    API->>Eng: buildPlanningEnvelope(sessionUserId, request)
    Eng->>DB: Read authorized profile, accepted connections, consent flags, events, DailyQ answers
    DB-->>Eng: Authorized raw records
    Eng->>Eng: Apply hard constraints, aggregate consented signals, generate distinct feasible options
    Eng-->>API: ServerPlanningEnvelope (PlannerContextDTO + server-only PseudonymMap)

    alt Zero feasible options
        API-->>UI: OrganizationPlanDTO (status: no_feasible_options, decisionSource: not_applicable_empty)
    else >= 1 feasible option
        API->>LLM: decide(PlannerContextDTO) [timeout <= 5s]
        alt LLM responds in time
            LLM-->>API: Raw LLMDecisionDTO
            API->>Val: validate(rawDecision, envelope)
        else Timeout / Error / Unconfigured
            API->>Val: runFallbackAndValidate(envelope)
        end
        alt LLM validation failed
            Val->>Val: Log rejection code, run deterministicFallbackOrganizer(ctx), validate fallback output
        end
        Val->>Val: Hydrate real authorized entities & render audited Italian templates
        Val-->>API: OrganizationPlanDTO (proposalExpiresAt, stateFingerprint)
        API->>DB: savePendingProposals (non-binding TTL snapshot in planner_proposals; 0 domain writes)
        API-->>UI: 200 OK OrganizationPlanDTO
    end

    UI-->>Senior: Display Draft Card (activity, neighbors, time, public venue, grounded reasons, provenance badge)
    Senior->>UI: Review draft -> click "Conferma, crea evento e invia inviti"
    UI->>API: POST /api/planner/proposals/:proposalId/confirm ({ stateFingerprint? })
    API->>DB: BEGIN IMMEDIATE TRANSACTION (PlannerProposalService.confirmProposal)
    API->>DB: Verify ownership, idempotent/concurrent replay, expiration, optional stateFingerprint, and live DB permissions/consent/availability/accessibility/venueId/timing/capacity
    alt Already confirmed (repeated or concurrent call)
        API->>DB: COMMIT (no-op)
        API-->>UI: 200 OK ConfirmProposalResponse (idempotentReplay: true, same outcome)
    else Expired, stale, or constraint violated
        API->>DB: ROLLBACK
        API-->>UI: 409 PROPOSAL_EXPIRED / 409 PROPOSAL_STALE / 403 NOT_CONNECTED / 400 INVALID_VENUE / 409 EVENT_FULL
        UI-->>Senior: Calm Italian explanation + one-tap "Aggiorna proposta"
    else Valid
        API->>DB: Insert event (server-resolved venueId) + organizer joined + pending event_invitations + mark proposal confirmed
        API->>DB: COMMIT
        API-->>UI: 200 OK ConfirmProposalResponse (idempotentReplay: false, createdEvent + pending invitations)
        UI-->>Senior: Confirmation screen ("Evento creato e inviti inviati")
    end
```

### 3.5 Deployment Architecture Diagram (Hackathon Local vs. Future Production)

```mermaid
flowchart LR
    subgraph Hackathon["Hackathon Local Deployment (Dec 2, 2026 — Portable & Offline-Resilient)"]
        Browser["Presenter / Evaluator Browser (localhost:3000)"]
        NodeApp["Single Node.js Process\n(Next.js App + API + Engine + Validator)"]
        SQLite[("Local SQLite File\n(./data/vicini.db)")]
        Seed["Deterministic Seed / Reset CLI"]
        MapTiles["OSM-Compatible Map Tiles\n(Degrades to Accessible List View Offline)"]
        HostedLLM["Optional Approved Hosted LLM API\n(Pseudonymized JSON Only;\nFallback Offline if Absent)"]

        Browser -->|"HTTP localhost"| NodeApp
        Browser -. "HTTPS Map Tiles\n(List Fallback if Offline)" .-> MapTiles
        NodeApp --> SQLite
        Seed -->|"Resets Clean Synthetic State"| SQLite
        NodeApp -. "HTTPS + .env.local Key\n(Deterministic Fallback if Offline)" .-> HostedLLM
    end

    subgraph Future["Future Evolution (Horizon B — Post-Hackathon)"]
        PWA["Senior & Caregiver Web / PWA Clients"]
        ManagedApp["Managed Web / Container Host (HTTPS + Real Auth)"]
        Postgres[("Managed PostgreSQL")]
        TileCDN["Managed Commercial / Self-Hosted Vector Tile Service"]
        Provider["Managed EU-Compliant / Local LLM Inference"]

        PWA -->|"HTTPS"| ManagedApp
        PWA -->|"HTTPS"| TileCDN
        ManagedApp --> Postgres
        ManagedApp -. "Pseudonymized Context" .-> Provider
    end
```

---

## 4. Proposed Technology Stack & Pre-Bootstrap Version Verification (`PROPOSED` — `DEC-01` & `DEC-18`)

> **Compliance Notice:** Zero packages are installed prior to human authorization of `T0.2`. Verify exact compatible versions via `npm view <pkg> version peerDependencies` at `T0.2` before locking `package.json`.

| Component | Proposed Technology | Pre-Bootstrap Compatibility Checks Required at `T0.2` |
| --- | --- | --- |
| **Runtime & Package Manager** | **Node.js** + **`npm`** | Verified on Dev 1 host: Node `v24.21.0`, `npm 12.2.3`. Confirm Dev 2's OS and Node version (`>=20.11`). |
| **Web & API Framework** | **Next.js (App Router)** + **React** | Verify latest stable Next.js and its exact required `react` / `react-dom` peer versions. |
| **Language** | **TypeScript** (`strict: true`) | Verify compatible TypeScript release (`noUncheckedIndexedAccess`, `strictNullChecks`). |
| **Styling** | **Tailwind CSS** | Verify current stable Tailwind CSS + PostCSS integration with chosen Next.js release. |
| **Interactive Event Map (`DEC-18`)** | **`leaflet`** + **`@types/leaflet`** (+ optional **`react-leaflet`** if React peer matches cleanly) | See §5 below: verify `react-leaflet` peer compatibility against chosen React version (`react-leaflet` v4 requires React 18; v5 targets React 19). If any peer conflict exists, use direct `leaflet` inside a thin `"use client"` `useEffect`/`useRef` wrapper with `next/dynamic({ ssr: false })`. |
| **Database & Driver** | **SQLite** via **`better-sqlite3`** (primary) OR **`@libsql/client`** (`file:` fallback) | **Critical Node 24 check:** Verify native prebuilds for `better-sqlite3` succeed on BOTH Dev 1 (Node 24 Linux) and Dev 2's machine. If any native build friction appears, immediately swap `src/db/client.ts` to `@libsql/client` (`file:./data/vicini.db`). |
| **ORM** | **Drizzle ORM** + **`drizzle-kit`** | Verify compatibility with chosen SQLite driver and transaction API (`BEGIN IMMEDIATE`). |
| **Contract Validation** | **Zod** | Verify Zod v3 vs. v4 compatibility with JSON Schema export (for LLM structured outputs) and TypeScript strict inference. |
| **Testing** | **Vitest** | Verify path alias (`@/*`) support and fast `:memory:` SQLite execution. |
| **Icons** | **`lucide-react`** | Verify React peer compatibility; always pair icons with visible Italian text labels. |

---

## 5. Interactive Event Map Technical Evaluation (`PROPOSED` — `DEC-18`)

Evaluating **Leaflet + React Leaflet + OpenStreetMap-compatible tiles** for the P0 Interactive Event Map:

| Evaluation Dimension | Findings & Architectural Recommendation |
| --- | --- |
| **1. Next.js App Router SSR Compatibility** | Leaflet references `window` and `document` at module evaluation time and will crash during SSR if imported naively. **Mandatory pattern:** Isolate the map inside a `"use client"` component (`src/components/map/EventMapCanvas.tsx`) loaded strictly via `next/dynamic(() => import(...), { ssr: false })`, importing `leaflet/dist/leaflet.css` on the client side only. |
| **2. `react-leaflet` vs. Direct `leaflet` Wrapper** | `react-leaflet` v4 declares React 18 peer dependencies and causes install/runtime friction on React 19; `react-leaflet` v5 targets React 19+. **Verification rule at `T0.2`:** Check `npm view react-leaflet version peerDependencies`. If peer dependencies match the installed React major cleanly, `react-leaflet` is acceptable; otherwise, a **direct `leaflet` + `@types/leaflet` React `useRef`/`useEffect` component (~60 lines)** eliminates peer-dependency risk completely while offering full control over accessible markers and tile error listeners. |
| **3. Custom Accessible Category Markers (Bundler Fix)** | Default Leaflet PNG marker assets (`marker-icon.png`) frequently break under Next.js Webpack/Turbopack asset hashing. **Superior solution:** Render every event marker with custom **`L.divIcon`** containing high-contrast inline SVG category icons (`>= 44x44px` button-styled markers with distinct icon + color + Italian `aria-label` + keyboard focus support), solving both bundler issues and senior accessibility simultaneously. |
| **4. Attribution Obligations (Mandatory)** | OpenStreetMap map data is licensed under the **Open Database License (ODbL)**. The map MUST prominently display **`© OpenStreetMap contributors`** (plus tile provider attribution if using an OSM-based basemap such as Carto Positron/Voyager) in Leaflet's attribution control and map caption. |
| **5. Tile Provider Usage Constraints & Offline Resilience** | `tile.openstreetmap.org` is a volunteer-operated service governed by the **OSM Tile Usage Policy**: light interactive demo browsing is permitted with standard browser `Referer`, **bulk downloading, scraping, or heavy production traffic is prohibited**, and tiles may throttle or fail on crowded hackathon Wi-Fi. **Mandatory mitigation:** (a) keep zoom/pan interactions normal and lightweight; (b) allow tile URL override via `NEXT_PUBLIC_MAP_TILE_URL` (e.g., OSM standard or OSM-based Carto Voyager light basemap with proper attribution); (c) attach a Leaflet `tileerror` listener + load-timeout guard that automatically shows a calm Italian banner and switches seamlessly to the **100% functional Accessible List View** whenever tiles fail to load! |
| **6. Hackathon Scope Discipline** | Keep P0 map practical: public venue markers, clickable preview card, join/leave action, neighborhood centering, optional opt-in geolocation button, category/date/neighborhood filtering, and Map/List toggle. Defer clustering, routing, heatmaps, and live geocoding APIs to P1/P2. |

---

## 6. Runtime Application LLM Inference Provider Evaluation (`REQUIRES HUMAN REVIEW` — `DEC-09`)

### 6.1 Developer Coding Models vs. Single Application Runtime Inference LLM
- **Developer AI Coding Agents (Development Time Only):** Gemini Hydrogen / Neon / Carbon (Dev 1 in Google Antigravity) and OpenAI Codex (Dev 2). **Gemini and Codex are development agents, NOT separate runtime LLMs inside Vicini.**
- **Single Application Runtime Inference LLM (`src/planner/llmClient.ts`):** The Vicini application uses **exactly one external runtime LLM** invoked server-side through **one server-side API key** (configured in `.env.local`) to read `PlannerContextDTO` and emit `LLMDecisionDTO`, backed by the mandatory local `deterministic_fallback` when unconfigured, timed out, errored, or rejected by validation.
- **Mandatory Security & Billing Rules:** A ChatGPT or Antigravity subscription does **NOT** automatically grant programmatic REST API access. NEVER commit API keys (`.env.local` gitignored; `.env.example` placeholders only). NEVER activate an external inference provider without explicit human approval.

### 6.2 Provider Comparison & Recommendation

| Option | Structured Output | Italian & Org Reasoning | Latency & Cost | Demo Reliability & Privacy | Status |
| --- | --- | --- | --- | --- | --- |
| **Google Gemini API (verified Flash-tier)** | High (`responseMimeType` + `responseSchema`) | Strong | ~0.6–2.0s; negligible cost | High with key + Wi-Fi; zero PII leaves server (`PlannerContextDTO`) | **Recommended Primary (`REQUIRES HUMAN REVIEW`)** |
| **OpenAI API (verified fast/mini tier)** | Very High (`strict: true` JSON Schema) | Strong | ~0.6–2.0s; negligible cost | High with separate API key; zero PII leaves server | **Recommended Secondary (`REQUIRES HUMAN REVIEW`)** |
| **Local Inference (Ollama 4B–8B)** | Medium (variable without grammar) | Medium | 2–15s CPU risk; multi-GB pull | Ollama not installed on Dev 1 host | **`DEFERRED`** |
| **Deterministic Fallback Organizer** | 100% Guaranteed (same Validator) | Rule-based templates | `<50ms`; \$0 | **100% Offline-Safe Mandatory Safety Net** | **`APPROVED` (Fallback)** |

**Architecture Pattern:** Implement `src/planner/llmClient.ts` behind a provider-agnostic `LLMProviderAdapter` configured via `VICINI_LLM_PROVIDER` (`gemini` | `openai`) and `VICINI_LLM_MODEL` in `.env.local`, with a strict 5-second timeout falling back transparently to `deterministic_fallback`.

---

## 7. Future Architectural Extension Seams (Excluded from P0)

1. **Conversational & Voice Interaction Seam (Pillar D):** Future `src/assistant/` maps Italian text/STT into `OrganizeRequestDTO` or read queries calling Layer 2 services—always preserving confirmation gates and text equivalents.
2. **Iterative Read-Only Engine Querying (`DEC-04C`):** Evaluated in [`LLM_ORGANIZER.md`](./LLM_ORGANIZER.md) (§6) — **`DEFERRED` / `UNAPPROVED`**.
3. **Full Tool Calling by Design (`DEC-04`):** Remains explicitly **`REJECTED` for MVP / `UNAPPROVED`**.
