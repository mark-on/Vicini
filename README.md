# Vicini — Social Intelligence Platform for Older Adults

> **Official Repository & Pre-Bootstrap Status (`mark-on/Vicini` — December 2, 2026):**
> This is the official hackathon repository for **Vicini** (`https://github.com/mark-on/Vicini`). The planning documents in `README.md` and `docs/` were transferred from pre-event architectural planning and consolidated for hackathon execution.
>
> **Current Implementation Status:** Only `AGENTS.md`, `CLAUDE.md`, and non-executable planning documentation exist at this stage. **Zero application code, dependencies, database migrations, or executable TypeScript/Zod contracts have been created yet** pending explicit human approval of `T0.2 — Bootstrap & Frozen Contracts`. All items marked `PROPOSED` or `REQUIRES HUMAN REVIEW` in [`docs/DECISIONS.md`](./docs/DECISIONS.md) remain pending human sign-off.

---

## 1. What Is Vicini?

**Vicini** is an Italian-first social intelligence platform designed for older adults to establish, expand, and sustain **meaningful, healthy, organic, and sustainable social relationships** while preserving autonomy, dignity, accessibility, and privacy.

Vicini explicitly supports **two independent usage modes** ([`docs/PRODUCT_SPEC.md`](./docs/PRODUCT_SPEC.md)):
- **Mode A — Traditional Manual Social Platform (100% Usable Without an LLM):** Accessible **Interactive Event Map** and List View, event preview/detail cards, manual event participation/cancellation, manual event creation, profiles, consented connections, pending invitations, and the **Daily Question** (*Domanda del giorno*).
- **Mode B — AI-Assisted Discovery & Organization:** The deterministic **Social Intelligence Engine** (Social Graph, Interest, Availability, Discovery, Planning, Constraint modules) supplies authorized feasible alternatives and evidence to the **Bounded LLM Social Organizer**, which acts as the genuine organizational decision-maker subject to deterministic validation, server hydration, explicit user confirmation, and independent invitee acceptance.

In addition, the complete product vision preserves **Optional Conversational & Voice Interaction** (future decoupled seam) and a **Caregiver Experience** with granular, revocable, server-enforced permissions and a strictly non-clinical recorded-activity indicator.

---

## 2. Team & Governance Overview

Vicini is developed by a **three-person human team**, governed for software implementation by the two-coding-agent collaboration protocol already on `main` in [`AGENTS.md`](./AGENTS.md):

| Participant | Tooling / Role Status |
| --- | --- |
| **Developer 1** | Google Antigravity (**Gemini Hydrogen, Neon, Carbon**). Assigned coding focus: shared bootstrap & contracts, LLM Social Organizer prototype & implementation, accessible frontend UI (including Interactive Event Map). |
| **Developer 2** | **OpenAI Codex**. Assigned coding focus: database & persistence, application services, Social Graph, Analytical Engine, automated technical tests. |
| **Third Human Team Member** | Third team member — **technical responsibilities have not yet been formally defined or assigned** (no technical tasks are assigned here without explicit human approval; earlier non-coding product/evaluation ideas in `docs/` remain optional proposals awaiting team confirmation). |
| **Independent Integration Reviewer** | *Separate Gemini session (not a 4th human)* executing Mandatory Prototype Reviews (`prototype/*`) and Mandatory Combined Integration Reviews before merges into `main` (per [`AGENTS.md`](./AGENTS.md)). |

> **Hard Governance Constraints:** [`AGENTS.md`](./AGENTS.md) is preserved unchanged. Antigravity Orchestrator mode remains **prohibited**. Full **Tool Calling by Design** remains **UNAPPROVED**.

---

## 3. Canonical Documentation Map (Single Source of Truth)

| Document | Canonical Scope (Single Source of Truth For...) |
| --- | --- |
| [`AGENTS.md`](./AGENTS.md) | Governing Gemini/Codex collaboration rules, Git permissions, branch conventions, review gates, and communication/model-recommendation formats (already on `main`). |
| [`docs/DECISIONS.md`](./docs/DECISIONS.md) | Master Architectural Decision Register (`DEC-01`..`DEC-18`) with explicit statuses (`APPROVED`, `PROPOSED`, `REJECTED`, `DEFERRED`, `REQUIRES HUMAN REVIEW`) and resolved contradictions log. |
| [`docs/PRODUCT_SPEC.md`](./docs/PRODUCT_SPEC.md) | Product vision, Mode A vs. Mode B independence, **Interactive Event Map (P0)** specification, Caregiver Experience, and all 8 End-to-End Organizational Use Cases. |
| [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) | 6-layer Modular Monolith design, 5 Mermaid diagrams, proposed stack + version verification checklist, **Leaflet / React Leaflet / OpenStreetMap** map evaluation, and runtime LLM provider evaluation. |
| [`docs/SOCIAL_INTELLIGENCE_ENGINE.md`](./docs/SOCIAL_INTELLIGENCE_ENGINE.md) | Conceptual specification of the 6 Analytical Engine modules (Social Graph, Interest, Availability, Discovery, Planning, Constraint), inputs/outputs, dependencies, and acceptance criteria. |
| [`docs/LLM_ORGANIZER.md`](./docs/LLM_ORGANIZER.md) | Bounded LLM Social Organizer & Deterministic Validator/Hydrator specification, 3-stage contract flow, all 13 safety/grounding/staleness/provenance rules, single-call MVP vs. deferred iterative querying. |
| [`docs/SOCIAL_PRINCIPLES.md`](./docs/SOCIAL_PRINCIPLES.md) | 12 Social & Psychological Decision Principles translated into expected/undesirable AI behaviors, scenarios, qualitative criteria, and epistemic boundaries. |
| [`docs/DAILY_QUESTIONS.md`](./docs/DAILY_QUESTIONS.md) | Primary Daily Question (*Domanda del giorno*) lifecycle, 7 resolved state/idempotency/revision/timezone/override rules, and initial non-executable Editorial Question Catalog (`REQUIRES HUMAN REVIEW`). |
| [`docs/DATA_MODEL.md`](./docs/DATA_MODEL.md) | Conceptual domain entities (including public venue coordinates & location labels for the Event Map), Mermaid ER diagram, privacy tiers, granular consent semantics, taxonomies, and synthetic personas. |
| [`docs/CONTRACTS.md`](./docs/CONTRACTS.md) | Descriptive Markdown specifications for `OrganizeRequestDTO`, `PlannerContextDTO`, `LLMDecisionDTO`, `OrganizationPlanDTO`, `EvidenceItemDTO`, and all HTTP/JSON API contracts (including map filtering & coordinates). |
| [`docs/PRIVACY_AND_ACCESSIBILITY.md`](./docs/PRIVACY_AND_ACCESSIBILITY.md) | Privacy-by-Construction LLM boundary, outbound manifest, Event Map location privacy & accessible list fallback, granular consent matrix, and Senior-First visual/motor/cognitive accessibility standards. |
| [`docs/AI_BEHAVIOR_EVAL.md`](./docs/AI_BEHAVIOR_EVAL.md) | Qualitative Evaluation Rubric and Automated Technical Test Specification across 12 mandatory behavioral and adversarial scenarios. |
| [`docs/DEVELOPMENT_ROADMAP.md`](./docs/DEVELOPMENT_ROADMAP.md) | Optimized December 2, 2026 schedule (16:00 CET submission deadline), P0/P1/P2 scope, fast-path milestones, safe reduced scope, and Risk Register. |
| [`docs/TEAM_RESPONSIBILITIES.md`](./docs/TEAM_RESPONSIBILITIES.md) | Coding task allocation matrix (Gemini & Codex zero-overlap file ownership, sequential per developer, mandatory Prototype & Integration Reviews) plus pending third-member scope note. |
| [`docs/DEMO_PLAN.md`](./docs/DEMO_PLAN.md) | Pitch & live demo narrative (Mode A Interactive Event Map + Mode B Daily Question & LLM Organizer), honest disclosure matrix, failure fallbacks, and submission compliance checklist. |

---

## 4. Planned Repository Layout (Post-`T0.2` Only — Not Yet Created)

> **Status:** `PROPOSED` — Pending explicit human approval of `T0.2 — Bootstrap & Frozen Contracts`.

- `src/contracts/` — Frozen shared TypeScript & Zod schemas (baseline `T0.2`).
- `src/db/` — SQLite + Drizzle schema, database client, and deterministic Italian synthetic seed (Developer 2).
- `src/domain/` — Pure domain rules, error types, and effective interest weight computation (Developer 2).
- `src/services/` — Authorized application services for sessions, profiles, Daily Question, events & map queries, invitations, connections, and P1 caregiver permissions (Developer 2).
- `src/engine/` — Pure TypeScript Social Intelligence Engine (6 modules) (Developer 2).
- `src/planner/` — Bounded LLM Social Organizer, Validator, Hydrator, Italian Templates, and Deterministic Fallback (Developer 1).
- `src/app/api/` — Thin HTTP route handlers split cleanly by ownership.
- `src/components/` & `src/app/(app)/` — Senior-accessible Italian UI (including `src/components/map/` for the Interactive Event Map), typed API client, and Zod-validated mocks (Developer 1).
- `public/` — Local static assets (Daily Question SVG illustrations and accessible map category marker SVGs).
- `tests/` — Vitest contract, domain, engine, planner-adversarial, API integration, and demo smoke tests.

---

## 5. Local Setup & Running the Integrated Application

### Prerequisites
- Node.js 20+ and npm
- A valid Google Gemini API key (`GEMINI_API_KEY`) authorized for the **Generative Language API** (`generativelanguage.googleapis.com`). If omitted, Vicini runs transparently in validated `deterministic_fallback` mode without silently mocking APIs.

### Quick Start (Fresh Checkout)
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` (never commit `.env.local`) and set your server-side `GEMINI_API_KEY`:
   ```env
   DEMO_MODE=true
   NEXT_PUBLIC_DEMO_MODE=true
   NEXT_PUBLIC_USE_MOCKS=false
   DATABASE_URL=./data/vicini.db
   # Optional for local HTTP loopback; set explicitly behind a proxy/HTTPS to match the exact URL:
   # APP_ORIGIN=http://localhost:3000
   NEXT_PUBLIC_MAP_TILE_URL=https://tile.openstreetmap.org/{z}/{x}/{y}.png
   VICINI_LLM_PROVIDER=gemini
   VICINI_LLM_MODEL=gemini-3.5-flash-lite
   GEMINI_API_KEY=<YOUR_GEMINI_API_KEY>
   ```
   Leave `VICINI_LLM_THINKING_LEVEL`, `LLM_THINKING_LEVEL`, and `VICINI_API_ORIGIN` unset. Rebuild whenever `NEXT_PUBLIC_*` variables change.
3. Initialize and seed the local SQLite database:
   ```bash
   npm run demo:reset
   ```
4. Build and start the production server:
   ```bash
   npx next build --webpack
   npm run start
   ```
5. Open `http://localhost:3000` (select a demo persona such as **Maria Rossi** for the Senior experience and **Vic**, or **Luca Rossi** for the Caregiver summary view).

### Verification Commands
```bash
npm run typecheck
npm run lint
npm test
```
