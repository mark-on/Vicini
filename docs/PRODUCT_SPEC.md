# Vicini — Authoritative Product Specification

> **Document Role:** Canonical specification of Vicini's product vision, two independent usage modes (Traditional Manual + Interactive Event Map vs. AI-Assisted Organization), five product pillars, Caregiver Experience, and all 8 End-to-End Organizational Use Cases.
> **Origin Notice:** Transferred from pre-event planning documentation into official repository `mark-on/Vicini` and updated to integrate the mandatory P0 Interactive Event Map.
> **Cross-References:** Daily Question details live in [`DAILY_QUESTIONS.md`](./DAILY_QUESTIONS.md); Social Principles in [`SOCIAL_PRINCIPLES.md`](./SOCIAL_PRINCIPLES.md); Analytical Engine in [`SOCIAL_INTELLIGENCE_ENGINE.md`](./SOCIAL_INTELLIGENCE_ENGINE.md); LLM Organizer in [`LLM_ORGANIZER.md`](./LLM_ORGANIZER.md); Privacy & Accessibility standards in [`PRIVACY_AND_ACCESSIBILITY.md`](./PRIVACY_AND_ACCESSIBILITY.md); API Contracts in [`CONTRACTS.md`](./CONTRACTS.md).

---

## 1. Authoritative Product Vision & Two Independent Usage Modes

**Vicini** is a social intelligence platform designed primarily for older adults (*anziani* / senior citizens). Its purpose is to support **meaningful, healthy, organic, and sustainable social relationships** while preserving **autonomy, dignity, accessibility, and privacy**.

### Two Independent Usage Modes (`APPROVED`)
Vicini must operate cleanly in **two independent, cooperating modes** sharing one canonical event and participation dataset:

- **Mode A — Traditional Manual Social Platform (Zero LLM Required):**
  - Users can browse and filter local events on an **Interactive Event Map** or **Accessible List View**, inspect public venue details and remaining capacity, join or leave events manually, create new events manually, answer or skip the **Daily Question**, manage profile/consent preferences, view connections, and accept or decline invitations **without ever invoking an LLM**.
- **Mode B — AI-Assisted Discovery & Organization:**
  - Users can ask Vicini to recommend adapted activities, surface compatible new people, or prepare a coherent group activity proposal (*"Organizza un'attività per me e i miei vicini"*).
  - The **Social Intelligence Engine** computes authorized feasible alternatives, scores, hard constraints, and factual evidence; the **Bounded LLM Social Organizer** makes the actual organizational decision (may select a feasible option below numerical Engine rank `#1`); deterministic validation, server hydration, explicit user confirmation, and independent invitee acceptance protect every step.

### Core Product Invariants (`APPROVED`)
1. **Quality Over Engagement Metrics:** Never optimize for raw attendance, connection counts, screen time, or addictive engagement loops.
2. **LLM Independence for Traditional Usage:** Every Mode A capability works 100% offline/without an LLM provider.
3. **LLM as Genuine Organizational Decision-Maker:** Never reduce the LLM to a chatbot or post-hoc text rewriter for Mode B organization.
4. **Human Sovereignty & Explicit Consent:** No state-changing mutation occurs without explicit user confirmation; invitees accept independently; private home addresses and other users' live locations are **never** exposed.
5. **Strict Non-Clinical Boundary:** Never diagnose loneliness, depression, cognitive decline, or mental health conditions; never claim that higher event attendance automatically improves psychological well-being.

---

## 2. Five Cooperating Product Pillars

| Pillar | Name | Purpose | P0 Hackathon Scope | P1 Stretch / P2 Vision |
| --- | --- | --- | --- | --- |
| **A** | **Traditional Social Platform & Interactive Event Map** | Standalone, accessible Italian social foundation: senior profiles, **Interactive Event Map + List View**, manual event creation/join/leave, pending event invitations, consented connections, Home dashboard, and **Daily Question** (*Domanda del giorno*). | **P0 Core** (seeded senior demo profiles, Profile/Consent editor, Accessible Home, Daily Question, **Interactive Event Map + List View + filters + accessible fallback**, Events CRUD/Join/Leave, Invitations accept/decline, Connections view & request). | **P1:** Multi-step Onboarding wizard, Connection inbox polish, voluntary check-ins, advanced map marker clustering.<br>**P2:** Production auth, recurring events, moderation/reporting, transit routing. |
| **B** | **Social Intelligence Engine** | Deterministic, privacy-enforcing analytical & constraint foundation (Social Graph, Interest, Availability, Discovery, Planning, Constraint modules). | **P0 Core** (all 6 logical modules producing meaningfully distinct feasible alternatives and grounded evidence for Activities, People, and minimal Neighbor Organization). | **P1:** Advanced multi-user group fairness optimization, persistent dismissal cooldowns.<br>**P2:** Scalable graph sidecar, longitudinal preference analysis. |
| **C** | **LLM Social Organizer** | Bounded organizational decision-maker comparing Engine-supplied feasible alternatives and choosing coherent proposals grounded in evidence (backed by deterministic validation, hydration, and transparent offline fallback). | **P0 Core** (single bounded structured-context call supporting Activity discovery, People discovery, and minimal *"Organizza un'attività per me e i miei vicini"* with explicit confirmation). | **P1:** Expanded relationship-maintenance & multi-neighbor scenarios.<br>**P2:** Evaluated iterative read-only Engine querying (`UNAPPROVED`). |
| **D** | **Optional Conversational & Voice Interaction** | Accessible Italian natural-language and optional voice entry point invoking the same validated services and confirmation gates. | **Deferred** (architectural seam preserved; UI 100% tap/button operable). | **P1 (Optional Prototype Only):** Text-first Italian intent assistant after Mandatory Prototype Review.<br>**P2:** Full Italian STT/TTS with permanent text equivalents. |
| **E** | **Caregiver Experience** | Senior-controlled, granular, revocable view for a trusted contact, enforcing server-side permissions and a hard third-party privacy wall. | **Schema & Privacy Rules Defined; UI/API Deferred to P1** unless `demo-p0-ready` finishes early. | **P1:** Senior permission toggle UI, Caregiver read-only summary view, immediate revocation (`403`), non-clinical emoji indicator (`😔/😐/😊/❔`).<br>**P2:** Separate opt-in precise location and authorized wearable step-count connectors. |

---

## 3. Mandatory P0 Feature: Interactive Event Map Specification (`PROPOSED` — `DEC-18`)

The **Interactive Event Map** is a first-class Mode A capability on `/events` (and linked directly from Home) that makes local neighborhood activities immediately visual, concrete, and approachable for older adults—while sharing the **exact same canonical event catalog and live participation state** used by List View and Mode B AI recommendations.

### 3.1 Required P0 Functional Capabilities
1. **Geographic Visualization of Available Social Events:** Displays published upcoming social events across approximate urban neighborhoods using **public community/civic venue coordinates** (`publicLatitude`, `publicLongitude`) and clear public venue labels.
2. **Clickable Event Markers with Accessible Category Icons:** Each event renders a large, high-contrast custom category marker icon (`>= 44–48px` clickable target, distinct shape/icon + color, descriptive Italian ARIA label) representing its `categoryTag` (e.g., walking, coffee, reading, creative workshop, culture, music).
3. **Event Preview & Detail Cards:** Clicking/tapping a marker opens a clear, uncluttered Italian **Preview Card** showing:
   - Event **title**,
   - **Date and time** (formatted clearly in Italian, e.g., *"Sabato 5 dicembre, 15:00 – 17:00"*),
   - **Public venue name & approximate neighborhood** (`locationLabel`, `neighborhood`),
   - **Remaining capacity** (`spotsRemaining` / `maxParticipants`) and current user status (*Iscritto*, *Organizzatore*, *Posti disponibili*, *Al completo*),
   - Accessibility badges (`senza_barriere`, `posti_a_sedere`, `ritmo_calmo`, etc.),
   - Direct actions: **"Partecipa" / "Annulla partecipazione"** and **"Vedi dettagli"** (navigating to full `/events/[id]`).
4. **Manual Event Participation & Cancellation:** Users can join or cancel participation directly from the map preview card or detail screen via transactional `POST /api/events/:id/join` and `POST /api/events/:id/leave` (with two-step confirmation before leaving).
5. **Manual Event Creation:** Users can create a new public event manually (`/events/new`), selecting a public venue preset or neighborhood + public meeting point (attaching valid public coordinates) and immediately seeing the new marker appear on the map and in List View.
6. **Map / List View Switching:** Prominent, accessible segmented toggle (**`Vista Mappa`** | **`Vista Elenco`**) preserving all active filters and selection state cleanly.
7. **Category, Date & Geographic Filtering:** Clean, senior-friendly filter controls supporting `category`, `dateFrom` / `dateTo` (e.g., *Tutti*, *Oggi*, *Questa settimana*, *Fine settimana*), `neighborhood` selector, free-text search, and optional map bounding-box / open-spots filter (`GET /api/events`).
8. **Optional Geolocation With Explicit Permission:** A dedicated opt-in button (**"Centra vicino a me"**) requests browser Geolocation API **only** when explicitly tapped by the user. Denying or ignoring permission produces zero errors and leaves the map centered cleanly on the user's selected neighborhood.
9. **Manual Neighborhood Selection:** Always available dropdown/chip selector (*Porta Venezia*, *Città Studi*, *Brera*, *Isola*, *Navigli*, *Porta Romana*, *Tutti i quartieri*) that pans/filters the map without requiring browser geolocation.
10. **Accessible List Fallback When Map Cannot Load:** If map tiles fail to load (offline hackathon Wi-Fi, blocked tile server, or client error) or the user prefers non-spatial browsing, Vicini gracefully displays a calm Italian notice and renders the **100% functional Accessible List View** with identical filters, event cards, and join/leave controls.
11. **Shared Canonical State Across Map, List & AI Recommendations:** Joining, leaving, or creating an event on the map immediately updates the underlying SQLite `events` and `event_participations` tables—instantly reflected in List View, Home *"Prossimi eventi"*, and subsequent `POST /api/planner/organize` feasibility checks (e.g., newly joined or newly full events are excluded automatically).

### 3.2 Strict Map Privacy & Hackathon Scope Boundaries
- **Strictly Prohibited:** **NEVER** store, display, or transmit private home addresses, residential door numbers, or other users' live geographic locations/pins on the map. Every marker represents a **public community/civic venue** only.
- **Deferred Stretch Map Features (P1/P2 — Excluded from P0):** Marker clustering for hundreds of events, turn-by-turn transit routing, heatmaps, live third-party geocoding/autocomplete APIs, custom map drawing tools.

---

## 4. Caregiver Experience Specification (Pillar E)

The full caregiver vision is preserved across three clear delivery tiers so zero unsupported hardware assumptions sneak into the hackathon MVP.

### 4.1 Capability Staging (MVP vs. Stretch vs. Future)

| Capability | Delivery Tier | Authorized Data Source Required | Privacy & Ethical Guardrail |
| --- | --- | --- | --- |
| **Granular Permission Management & Immediate Revocation** | **P1 (Hackathon Stretch)** | Senior's explicit settings in Vicini DB | Unilateral senior control; server checks active grant on every request (`403` immediately upon revocation). |
| **Recorded Social-Activity Indicator (`😔 / 😐 / 😊 / ❔`)** | **P1 (Hackathon Stretch)** | Recorded Vicini platform events & voluntary check-ins only | Strictly **non-clinical**; mandatory disclaimer; explicit `❔` insufficient-data state. |
| **Interest Charts / Distribution** | **P1 (Hackathon Stretch)** | Senior's own explicit + recency-weighted interest categories | Displays category proportions only. |
| **Social-Circle Summary** | **P1 (Hackathon Stretch)** | Aggregate counts from senior's `accepted` connections & recent check-ins | **Hard Third-Party Privacy Wall:** aggregate counts ONLY (e.g., *"4 conoscenze attive"*). **Zero names, profiles, or details of other seniors.** |
| **Selected Activity Summaries** | **P1 (Hackathon Stretch)** | Senior's own confirmed/past event categories & dates | Shows category, date, and approximate neighborhood only; **never** exposes attendee lists or other participants' names. |
| **Approximate Location (Neighborhood)** | **P1 (Hackathon Stretch)** | Senior's self-declared approximate neighborhood | Coarse urban area only (e.g., *"Porta Venezia"*); never a street address. |
| **Precise Location (GPS)** | **P2 (Future — Excluded from Hackathon)** | Separate explicit mobile/OS GPS authorization & time-bounded sharing session | **MUST NOT** be fabricated or assumed available without an actual authorized location provider. Stub returns `UNSUPPORTED_IN_MVP`. |
| **Step Count** | **P2 (Future — Excluded from Hackathon)** | Separate explicit wearable / OS health connector | **MUST NOT** be fabricated or assumed available without an authorized health data source. Stub returns `UNSUPPORTED_IN_MVP`. |

### 4.2 Granular Permissions, Consent & Non-Clinical Activity Indicator (`APPROVED`)
- **Explicit Per-Scope Opt-In & Immediate Revocation:** Every scope defaults to `granted = false`. Server enforces `(caregiverUserId, seniorUserId, scope)` on every request; revoking immediately returns `403 CAREGIVER_PERMISSION_REVOKED`. Caregivers are strictly read-only and never see third-party senior PII.
- **Non-Clinical Activity Indicator Rules:**
  - `❔ Dati insufficienti` (`insufficient_data`): Account age `< 7 days`, opted out, or `< 2` observation weeks. Missing check-ins are **never** proof of inactivity.
  - `😔 Attività registrata su Vicini più bassa del solito` (`low_recorded_activity`): `>= 14 days` history AND `0` or `< 40%` of user's own trailing 28-day baseline.
  - `😐 Attività registrata su Vicini nella media` (`moderate_recorded_activity`): `40%–120%` of personal baseline (or `1–2` recorded activities in 14 days).
  - `😊 Attività registrata su Vicini più alta del solito` (`higher_recorded_activity`): `> 120%` of personal baseline (or `>= 3` recorded activities in 14 days).
  - **Mandatory Disclaimer:** *"Questo indicatore riflette solo le attività registrate su Vicini. Non misura l'umore, la solitudine o lo stato di salute e non sostituisce un contatto personale."*

---

## 5. End-to-End Organizational Use Cases (8 Scenarios)

> **Critical Consent Invariant Across All Use Cases:** Having an `accepted` social connection does **NOT** automatically grant consent to access another person's private interests or availability for group planning. Group planning aggregates only attributes explicitly consented via `allowGroupPlanningInterests` and `allowGroupPlanningAvailability` ([`DATA_MODEL.md`](./DATA_MODEL.md)); unconsented attributes are treated as `unknown`.

### Use Case 1 — Traditional Event Discovery, Interactive Map & Manual Participation (`P0` — Mode A)
- **User Objective:** Senior (*Maria*) opens *"Eventi"* to explore nearby activities visually on the **Interactive Event Map** (or switches to **List View**), filters by category/date/neighborhood (or optionally taps *"Centra vicino a me"*), clicks a category marker to read the preview card, joins or cancels an event manually, or creates a new public neighborhood event.
- **Engine Analysis:** None required (handled deterministically by Event Application Service); Constraint rules enforce `status = published`, future `startsAt`, valid public venue coordinates, and transactional capacity.
- **Feasible Alternatives:** Filtered open/upcoming public events rendered simultaneously as accessible map markers and structured list cards.
- **Information Supplied to LLM:** **None.** Proves complete Mode A usability without an LLM.
- **LLM Organizational Decision:** **None** (direct user selection).
- **Expected Explanation:** Clear factual card metadata (title, date/time, public venue & approximate neighborhood, remaining spots, accessibility badges, OSM attribution).
- **Validation:** Server validates filter enums/dates/bounds, session auth, public coordinate ranges, future start time, `spotsRemaining > 0`, and non-duplicate participation inside a DB transaction.
- **User Confirmation:** Direct click *"Partecipa all'evento"* (and two-step confirmation dialog before *"Annulla partecipazione"* or publishing a newly created event).
- **Execution:** `POST /api/events/:id/join`, `POST /api/events/:id/leave`, and `POST /api/events` update canonical SQLite state shared immediately across Map View, List View, Home, and Mode B AI recommendations.
- **Failure & Empty States:** Full event disables join (`409 EVENT_FULL`); zero filter matches show calm reset CTA; denied geolocation stays calmly on selected neighborhood; offline/unavailable map tiles automatically fall back to the full **Accessible List View**.

### Use Case 2 — Adaptive Suggestions After Answering the Daily Question (`P0` — Mode B)
- **User Objective:** Maria answers today's *"Domanda del giorno"* on Home (tapping illustrated card *"Laboratorio di ceramica"*) and sees her recommended activities adapt visibly.
- **Engine Analysis:** `POST /api/daily-question/answer` persists the choice. Subsequent `POST /api/planner/organize` (`OrganizeRequestDTO` with `objectiveType: "discover_activities"`) recomputes effective interest weights (explicit + recency-decayed Daily Question minus overrides), filters feasible future events, and generates meaningfully different feasible options with `EvidenceItemDTO[]`.
- **Feasible Alternatives:** 4–8 distinct upcoming events spanning `familiar` and `stretch` buckets, categories, and time slots.
- **Information Supplied to LLM:** Pseudonymized `PlannerContextDTO` (zero names, zero exact venue addresses/GPS coordinates, zero attendee PII; coarse `zoneProximity` only).
- **LLM Organizational Decision:** Evaluates familiar rank `#1` vs. fresh-interest rank `#2` (`evt_ceramica_01`) and selects `evt_ceramica_01` first with `overrideTopRankReason: "DAILY_QUESTION_PRIORITY"` citing `DAILY_QUESTION_ALIGNMENT` + `ACCESSIBILITY_FIT`, balanced with a familiar option.
- **Expected Explanation:** Server-rendered Italian templates referencing today's Daily Question, accessibility, and proximity, with transparent provenance badge (*Organizzatore AI* vs. *Modalità guidata locale*).
- **Validation, Confirmation & Execution:** Layer 4 validates closed-world tokens, evidence-to-rationale coherence, and live constraints (applying identical validation to deterministic fallback). Non-binding cards shown (0 DB writes); Maria clicks *"Partecipa"* to run transactional `POST /api/events/:id/join` (syncing immediately with the Event Map!).
- **Failure & Empty States:** Skipping Daily Question leaves weights intact; zero feasible events short-circuits before calling LLM (`status: "no_feasible_options"`).

### Use Case 3 — Discovering New People (`P0` — Mode B)
- **User Objective:** Maria opens *"Scopri nuove persone"* (`objectiveType: "discover_people"`) to find compatible older adults outside her current circle.
- **Engine Analysis:** Excludes self, `discoverable = false`, and existing `accepted`/`pending`/`removed` ties; computes shared/affine interests, time overlaps, coarse neighborhood proximity, anonymous 2-hop mutual-connection counts, and `co_attendance` history (**never equated with friendship**).
- **Feasible Alternatives:** 3–8 discoverable non-connected candidates tokenized as `opt_1..opt_k`.
- **Information Supplied to LLM:** Pseudonymized `PlannerContextDTO` with zero names, emails, or third-party mutual-connection names.
- **LLM Organizational Decision:** Balances compatibility, novelty comfort, and gentle bridges (`MUTUAL_CONNECTION_BRIDGE`, `AVAILABILITY_OVERLAP`).
- **Expected Explanation:** Server-rendered truthful Italian bullets (*"Condividete l'interesse per la lettura"*, *"1 conoscenza in comune"*, *"Avete partecipato in passato a un evento simile"*).
- **Validation, Confirmation & Execution:** Closed-world + coherence + live `discoverable` re-check; non-binding cards -> explicit click *"Invia richiesta di conoscenza"* -> `POST /api/connections/request` enforces `discoverable === true` and unique `pairKey`.
- **Failure & Empty States:** Zero eligible candidates short-circuits cleanly before LLM call with gentle guidance to browse the Event Map.

### Use Case 4 — Organizing an Activity With Existing Connections (`P0` Minimal Vertical Slice — Mode B; `P1` Advanced Group Optimization)
- **User Objective:** Maria chooses *"Organizza un'attività per me e i miei vicini"* (`objectiveType: "organize_neighbors_activity"`), optionally selects 1–3 `accepted` connections (*Giuseppe*, *Anna*), and clicks **"Prepara una proposta"**.
- **Engine Analysis:** Verifies `accepted` connection status (`403 NOT_CONNECTED` otherwise); checks each neighbor's explicit `allowGroupPlanningInterests` and `allowGroupPlanningAvailability` flags (treating unconsented attributes as `unknown`); generates 2–4 meaningfully distinct feasible `neighbor_activity_bundle` options (different activity types, time windows, public venues with coordinates, and pace).
- **Feasible Alternatives:** Distinct bundles (e.g., familiar morning café in Porta Venezia vs. gentle-stretch afternoon beginner workshop vs. weekend park walk).
- **Information Supplied to LLM:** Pseudonymized `PlannerContextDTO` with aggregate group signals only (`totalGroupSize`, `confirmedSlotCompatibleCount`, `unknownAvailabilityCount`, `sharedInterestTags`). Zero individual schedules or dislikes.
- **LLM Organizational Decision:** Selects a coherent primary bundle (plus up to 1 alternative) citing group evidence (`LLMDecisionDTO`).
- **Expected Explanation:** Server-rendered group-level Italian bullets (including honest *"disponibilità da confermare con gli invitati"* when a neighbor did not share availability).
- **Validation, Confirmation & Execution:** Layer 4 validates & hydrates authorized neighbor names, public venue & coordinates, concrete future ISO timestamps, `proposalExpiresAt`, and `stateFingerprint` (0 DB writes). Maria reviews/edits Draft Card -> explicitly clicks **"Conferma, crea evento e invia inviti"** -> `POST /api/events` runs execution-time revalidation inside a transaction, creates the public event (which also appears on the Event Map!), enrolls Maria, and creates `pending` `event_invitations`. Each invitee independently accepts (`POST /api/invitations/:id/respond` with transactional capacity check) or declines quietly.
- **Failure & Empty States:** Incompatible preferences -> welcoming neutral activity options; incompatible availability -> partial-overlap disclosure or `NO_COMPATIBLE_TIME_SLOTS`; stale proposal -> `409 PROPOSAL_STALE` with one-tap refresh.

### Use Case 5 — Organizing an Activity With Opportunities to Meet New People (`P1` Stretch / `P0` Event-Discovery Overlap)
- **User Objective:** Maria seeks an activity mixing familiar comfort (e.g., 1 known neighbor) with welcoming opportunities to meet new neighborhood residents.
- **Engine Analysis & LLM Decision:** Engine contrasts open small-group events (`newPeopleCount >= 1`, `familiarConnectionsCount >= 1`) against all-newcomer events or open draft bundles; LLM balances comfort vs. novelty without exposing unconsented attendee names; standard validation, confirmation, and transactional execution apply.
- **Failure & Empty States:** Falls back cleanly to open draft bundle or calm empty state.

### Use Case 6 — Maintaining an Existing Social Relationship (`P1` Stretch)
- **User Objective:** Maria wants a low-pressure occasion to reconnect with trusted ties without guilt.
- **Engine Analysis & LLM Decision:** Social Graph surfaces `RELATIONSHIP_MAINTENANCE_DUE` purely from Vicini interaction recency (**never** implying offline silence); LLM selects calm familiar 1-to-1/small-group proposals (`MAINTAIN_RELATIONSHIPS`); standard validation, confirmation, and independent invitee acceptance apply.
- **Failure & Empty States:** Zero accepted connections guides calmly to Event Map or People Discovery.

### Use Case 7 — Caregiver Permission Grant and Revocation (`P1` Stretch)
- **User Objective:** Senior (*Maria*) grants trusted caregiver (*Elena*) granular read-only scopes, edits them, and revokes access immediately.
- **Engine / LLM Involvement:** **None** (deterministic server-enforced Caregiver Service; caregiver data never enters LLM context).
- **Validation, Confirmation & Execution:** Two-step confirmation on grant/revoke -> `PUT /api/caregiver/permissions` / `DELETE /api/caregiver/relationships/:id`; `GET /api/caregiver/summary/:seniorId` strictly filters fields, enforces third-party privacy wall, and returns `403 CAREGIVER_PERMISSION_REVOKED` immediately upon revocation.
- **Failure & Empty States:** Insufficient-data senior displays `❔ Dati insufficienti`; revoked caregiver sees calm revocation notice.

### Use Case 8 — Future Natural-Language and Voice Interaction (`P2` Long-Term Roadmap / Optional Isolated `P1` Prototype)
- **User Objective:** Senior speaks or types natural Italian requests (*"Trova una passeggiata per sabato"*, *"Iscrivimi"*, *"Organizza un caffè con Anna"*).
- **Engine / LLM Involvement:** Bounded intent extraction into `OrganizeRequestDTO` or read query -> invokes exact same Engine/Planner/Services (**Full Tool Calling by Design remains `UNAPPROVED`**).
- **Validation, Confirmation & Execution:** Read intents render visual cards (including map/list results); ALL state-changing intents pause on an explicit visual Confirmation Card (`[Conferma]` / `[Annulla]`). Text/button UI remains 100% equivalent if microphone or LLM is unavailable.
