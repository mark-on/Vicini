# Vicini — Social Intelligence Engine Specification

> **Document Role:** Canonical architectural specification for **Layer 5: Social Intelligence Engine** — the deterministic, privacy-enforcing analytical foundation used by the LLM Social Organizer to obtain authorized evidence, evaluate feasibility, and compare meaningfully different alternatives.
> **Cross-References:** Persistent entities and consent flags live in [`DATA_MODEL.md`](./DATA_MODEL.md); Shared Planner & API DTOs in [`CONTRACTS.md`](./CONTRACTS.md); LLM decision-making & validation in [`LLM_ORGANIZER.md`](./LLM_ORGANIZER.md); Daily Question recency math in [`DAILY_QUESTIONS.md`](./DAILY_QUESTIONS.md); Ethical rules in [`SOCIAL_PRINCIPLES.md`](./SOCIAL_PRINCIPLES.md).

---

## 1. Role and Core Invariants of the Engine

The **Social Intelligence Engine** is the **analytical, constraint-solving, and evidence-generation foundation** of Vicini. It is **not** the final organizational decision-maker when the LLM Social Organizer is active; instead, it guarantees that every option handed to the LLM is **authorized, privacy-minimized, feasible, backed by factual evidence, and meaningfully distinct**.

### Non-Negotiable Invariants (`APPROVED`)
1. **Strict Read-Only Purity:** Executing any Engine module performs **zero database writes** (no impression logging, no auto-connections, no draft inserts).
2. **Hard Constraints vs. Advisory Scores:** Hard constraints (privacy, consent, eligibility, visibility, accessibility requirements, capacity, timing, authorization, feasibility) are binary gates enforced **before** candidate generation. Advisory scores (`[0, 1]`) are informative analytical signals that the LLM may weigh qualitatively—never overriding hard constraints.
3. **No Scientific / Clinical Overclaiming:** A numerical compatibility score (`engineScore`) is strictly an internal engineering heuristic summarizing tag, time, area, and graph overlap. It must **never** be interpreted, marketed, or displayed as a scientific measurement of relationship quality, social health, or psychological well-being.
4. **Meaningful Alternative Generation:** The Engine must intentionally surface **meaningfully different feasible alternatives** (varying across familiarity vs. gentle novelty, time window, activity category, social composition, or group size) so the LLM Social Organizer makes a genuine organizational judgment rather than merely rubber-stamping a predetermined winner.
5. **Co-Attendance ≠ Friendship:** Shared event registration or attendance creates only a situational `co_attendance` signal and **never** implies or creates an accepted social relationship.
6. **Absence of Vicini Activity ≠ Stopped Communication:** Lack of recorded events or check-ins in Vicini must **never** be interpreted as proof that two people stopped speaking offline or that a senior is isolated.

---

## 2. Logical Module Breakdown (Six Modules)

```mermaid
flowchart TD
    DB[("Layer 6: Authorized Read Queries")]
    CE["6. Constraint Engine\n(Privacy, Consent, Eligibility, Capacity, Timing)"]
    SG["1. Social Graph\n(Accepted, Pending, Co-Attendance, Interactions, Bridges)"]
    IE["2. Interest Engine\n(Explicit, DailyQ Recency, Affinity, Overrides)"]
    AE["3. Availability Engine\n(Declared Slots, Group Overlap, Unknown Handling)"]
    DE["4. Discovery Engine\n(Candidate People & Events, Familiar vs Novel, Signals)"]
    PE["5. Planning Engine\n(Feasible Activities, Groups, Times, Zones, Distinct Alternatives)"]
    Env["ServerPlanningEnvelope\n(PlannerContextDTO + Server-Only PseudonymMap)"]

    DB --> CE
    CE --> SG & IE & AE
    SG & IE & AE --> DE & PE
    CE --> DE & PE
    DE & PE --> Env
```

---

### Module 1 — Social Graph

- **Purpose:** Construct an in-memory, typed, session-scoped social graph from relational records without conflating different kinds of social ties.
- **Edge Semantics (Strictly Separated):**
  1. `accepted_connection`: Consented bidirectional tie (`social_relationships.status = 'accepted'`).
  2. `pending_connection`: Unanswered connection request (`status = 'pending'`) — excluded from new-people discovery and ineligible for group planning.
  3. `co_attendance`: Derived strictly read-only from shared `event_participations (status IN ('joined', 'attended'))`. Carries `sharedEventsCount` and `lastSharedEventAt`. **NEVER equated with friendship or inserted into `social_relationships`.**
  4. `confirmed_interaction`: Explicit voluntary check-ins (`social_interactions`) or accepted direct event invitations between `accepted_connection` peers.
  5. `repeated_interaction`: Derived flag (`>= 2` confirmed interactions within 90 days) used to detect closed routine cliques vs. broadening opportunities.
- **Derived Graph Signals:**
  - **Relationship Maintenance Opportunities:** Flags `accepted_connection` pairs with `0` recorded Vicini interactions or shared events in `>= 21 days` purely as a non-judgmental advisory signal (`RELATIONSHIP_MAINTENANCE_DUE` with coarse `daysBucket`), **explicitly never inferring that they stopped communicating offline**.
  - **New Relationship Opportunities:** Evaluates events with non-connected attendees (`newPeopleCount`) alongside optional familiar faces (`familiarConnectionsCount`).
  - **Social Bridges & Mutual Connections:** Computes 2-hop mutual `accepted_connection` counts (`u -> m -> v`) and prior `co_attendance` counts between `u` and a discoverable non-connected senior `v`—returning **counts only** (never exposing intermediary third-party names without mutual consent).
- **Conceptual Inputs:** `sessionUserId`, authorized `social_relationships`, `event_participations`, `social_interactions`.
- **Conceptual Outputs:** Typed `SocialGraphSnapshot` exposing query methods: `isAcceptedConnection`, `isPendingOrBlocked`, `getAcceptedConnections`, `getMutualConnectionCount`, `getCoAttendanceCount`, `hasRepeatedInteraction`, `getMaintenanceOpportunityBucket`.
- **Dependencies:** Layer 6 (read-only), Constraint Engine (visibility & blocked-user exclusion).
- **Acceptance Criteria:**
  - Two users who co-attend 3 events without connecting report `isAcceptedConnection === false` and `getCoAttendanceCount === 3`.
  - A user with zero Vicini interactions for 30 days triggers an advisory `over_21_days` maintenance opportunity token without generating any negative or diagnostic label.
  - 2-hop bridge counts never expose intermediary user IDs or names in any outbound DTO.

---

### Module 2 — Interest Engine

- **Purpose:** Compute each authorized user's evolving interest profile, interest compatibility between users/activities, gentle-novelty bridges, and user-controlled preference corrections.
- **Analytical Components:**
  1. **Explicit Interests:** Base weight `0.70` for each user-selected controlled tag in `user_interests`.
  2. **Daily Question Evolution & Recency Weighting:** Pure read-time aggregation over `daily_question_answers` with exponential decay ($\tau = 60$ days; formula in [`DAILY_QUESTIONS.md`](./DAILY_QUESTIONS.md) §3), flagging tags boosted within the last 7 days as `boostedByDailyQuestion: true`.
  3. **User Correction & Suppression:** Honors `user_interest_overrides` (`suppressedAt`) so suppressed inferred tags immediately drop to `0.0` for all answers on or before `suppressedAt`.
  4. **Controlled Interest-Affinity Map (Gentle Novelty):** Human-authored, auditable symmetric affinity matrix $A(t_1, t_2) \in [0, 1]$ enabling transparent "gentle stretch" bridges (e.g., `lettura` $\leftrightarrow$ `cultura_musei` `0.65`, `laboratorio_creativo` `0.45`; `passeggiate` $\leftrightarrow$ `giardinaggio` `0.55`, `fotografia` `0.50`; `cucina_conviviale` $\leftrightarrow$ `caffe_chiacchiere` `0.60`, `laboratorio_creativo` `0.45`).
  5. **Compatibility Calculation:** Distinguishes `exactInterestScore` (familiar match) from `affinityBridgeScore` (related gentle novelty) and records the exact source tag justifying any `GENTLE_AFFINITY_BRIDGE` evidence item.
- **Conceptual Inputs:** Authorized `user_interests`, `daily_question_answers`, `user_interest_overrides`, `asOfDate`, controlled taxonomy & affinity matrix.
- **Conceptual Outputs:** `EffectiveInterestVector` (tag weights `[0..1]`, `dataSufficiency`, `recentDailyQuestionTags`), `InterestCompatibilityResult` (`exactScore`, `affinityScore`, `noveltyBucket`, typed evidence items).
- **Dependencies:** Constraint Engine (verifies caller is authorized to read target's interests—specifically `allowGroupPlanningInterests` for group planning or `discoverable` for public discovery).
- **Acceptance Criteria:**
  - Answering a Daily Question for `laboratorio_creativo` deterministically lifts `laboratorio_creativo` weight and produces `DAILY_QUESTION_ALIGNMENT` evidence.
  - Suppressing an inferred tag via `user_interest_overrides` immediately removes its boost without deleting answer history.
  - A user interested in `lettura` with `0` explicit `laboratorio_creativo` weight receives a `stretch` compatibility score and a traceable `GENTLE_AFFINITY_BRIDGE` (`fromTag: "lettura", toTag: "laboratorio_creativo"`).

---

### Module 3 — Availability Engine

- **Purpose:** Evaluate declared weekly availability windows, identify compatible time slots for individuals and groups, handle missing/unknown availability honestly, and separate soft preferences from hard availability constraints.
- **Semantic Rules:**
  1. **Coarse Weekly Slots (MVP):** `dayGroup` (`weekday` | `weekend`) $\times$ `timeSlot` (`morning` | `afternoon` | `evening`).
  2. **Preferences vs. Hard Constraints:**
     - **Hard Availability Constraint:** An explicit user request filter (e.g., `preferredDayGroup: "weekend"` with `strictTimeConstraint: true`), an event already overlapping an event the user has already joined, or an event in the past (`startsAt <= now`). Hard exclusions remove candidates completely.
     - **Soft Availability Preference:** General weekly preferred slots in `user_availabilities` (e.g., prefers `weekday_morning`). Matching improves `availabilityFit` and emits `AVAILABILITY_OVERLAP` evidence; non-matching lowers advisory score but does not blindly hide a great weekend opportunity unless hard-filtered.
  3. **Unknown or Missing Availability (Critical Rule):**
     - A user with **zero** declared slots, OR a connected neighbor who has `allowGroupPlanningAvailability = false`, has availability status **`unknown`** — **NEVER** treated as `unavailable` or `busy`!
     - In group planning, slots report three explicit aggregate counts: `confirmedCompatibleCount`, `unknownAvailabilityCount`, and `notPreferredCount` (never naming *which* individual is busy or opted out).
- **Conceptual Inputs:** Authorized `user_availabilities`, `allowGroupPlanningAvailability` flags, existing joined events (for hard schedule conflict detection), requested timeframe constraints, `nowUtc`.
- **Conceptual Outputs:** `SlotCompatibilityReport` (individual slot fit, conflict flag, group slot rankings with confirmed vs. unknown counts, typed `AVAILABILITY_OVERLAP` / `GROUP_SLOT_COMPATIBILITY` evidence).
- **Dependencies:** Constraint Engine, Layer 6 (read-only).
- **Acceptance Criteria:**
  - An event overlapping an already-joined event is excluded as a hard conflict.
  - A connected neighbor with `allowGroupPlanningAvailability = false` contributes to `unknownAvailabilityCount` and zero of their raw `user_availabilities` rows are read or leaked.
  - When all consented group members have disjoint preferred slots, the engine honestly reports partial overlap (`1_of_3` / `2_of_3`) or triggers a graceful no-full-overlap state rather than inventing compatibility.

---

### Module 4 — Discovery Engine

- **Purpose:** Generate explainable, constraint-checked candidate pools of **people** and **events** covering both familiar and gentle-novelty opportunities.
- **Capabilities:**
  1. **Candidate Events (`discover_activities`):** Scans feasible upcoming open events not already joined by the user; evaluates interest match (exact + affinity + Daily Question boost), availability fit, approximate neighborhood proximity (`same_zone` / `adjacent_zone` / `other_zone`), accessibility fit, social composition (`newPeopleCount`, `familiarConnectionsCount`), and `noveltyBucket` (`familiar` vs. `stretch`).
  2. **Candidate People (`discover_people`):** Scans `discoverable = true` senior users with zero existing `accepted`, `pending`, or `removed/blocked` relationship; evaluates shared/affine interests, overlapping time slots, approximate neighborhood proximity, 2-hop mutual connections, and `co_attendance` history (labeled accurately as shared past events, never friendship).
  3. **Candidate Pool Diversity Guarantee:** Rather than sending the LLM 5 near-identical top-scoring options (e.g., 5 walking events), the Discovery Engine selects a **bounded diverse candidate pool** (up to 6–8 feasible options) deliberately preserving at least one strong `familiar` option, at least one `stretch` option (when available and not disallowed by user preferences), varied categories, and varied social compositions so the LLM has real alternatives to compare.
- **Conceptual Inputs:** `sessionUserId`, `UserSocialObjective`, outputs from Constraint, Social Graph, Interest, and Availability Engines.
- **Conceptual Outputs:** Diverse list of `CandidateOption` items (`existing_event` or `discoverable_person`) with advisory `engineScore`, `engineRank`, typed `optionSignals`, and closed-world `EvidenceItemDTO[]`.
- **Dependencies:** Constraint Engine, Social Graph, Interest Engine, Availability Engine.
- **Acceptance Criteria:**
  - Candidate pool for `discover_activities` includes distinct categories and both `familiar` and `stretch` options when feasible events exist.
  - Candidate pool for `discover_people` never contains `self`, `discoverable = false`, or any `accepted`/`pending` tie.
  - Every candidate carries `>= 1` factual, non-PII `EvidenceItemDTO`.

---

### Module 5 — Planning Engine

- **Purpose:** Synthesize feasible, coherent organizational alternatives for group and neighbor activities (`organize_neighbors_activity`, plus future relationship-maintenance and new-people activity organization), and package the final `ServerPlanningEnvelope` separating outbound `PlannerContextDTO` from server-only `PseudonymMap`.
- **Capabilities:**
  1. **Candidate Participant Groups:** Validates requested `neighborConnectionIds` (or selects eligible `accepted` connections if the user asks generally *"con i miei vicini"*), checking group-planning consent flags per participant.
  2. **Feasible Activity & Approximate Location Alternatives:** Evaluates both (a) curated public neighborhood activity templates (e.g., calm café chat, park walk, beginner workshop, book/cards afternoon at known public civic centers/parks) and (b) existing open community events with `spotsRemaining >= groupSize`. Selects central/convenient approximate zones (`same_zone` / `adjacent_zone`).
  3. **Group Compatibility & Fairness:** Aggregates only consented members' interests using consensus-aware fairness (balancing average fit and minimum member fit so one person's preference does not dominate), respects group accessibility requirements (intersection/union of required accessibility tags such as `senza_barriere`, `posti_a_sedere`, `ritmo_calmo`), and incorporates Availability Engine slot reports.
  4. **Meaningfully Different Alternatives (Anti-Rubber-Stamp Design):** Deliberately constructs **2–4 genuinely distinct organizational bundles** (when feasible), differing along concrete dimensions:
     - *Familiar & High-Convenience Bundle* (e.g., neighborhood café/walk matching top shared tag & highest slot fit).
     - *Gentle-Novelty / Daily-Question-Aligned Bundle* (e.g., beginner creative/cultural activity aligned with a recent Daily Question or affinity bridge).
     - *Low-Pressure / Relationship-Continuity or Smaller-Group Bundle* (e.g., accessible calm indoor venue or smaller compatible time window if full-group overlap is partial).
  5. **Pseudonymization & Envelope Packaging:** Assigns ephemeral opaque tokens (`opt_1..opt_n`, `ev_1..ev_m`) and builds `ServerPlanningEnvelope` containing `PlannerContextDTO` (outbound-safe), `PseudonymMap` (server-only real IDs, authorized display names, concrete venues, concrete ISO timestamps), `stateFingerprint`, and `expiresAt`.
- **Conceptual Inputs:** `sessionUserId`, `OrganizeRequestDTO`, outputs from Constraint, Social Graph, Interest, Availability, and Discovery Engines.
- **Conceptual Outputs:** `ServerPlanningEnvelope` (passed to Layer 3 & Layer 4).
- **Dependencies:** All other Engine modules (Constraint, Social Graph, Interest, Availability, Discovery).
- **Acceptance Criteria:**
  - Generates `>= 2` meaningfully distinct feasible `neighbor_activity_bundle` options on seeded demo data when multiple activity types/slots are feasible.
  - Zero real names, emails, DB UUIDs, or individual schedules exist inside `envelope.plannerContext`.
  - Computes deterministic `stateFingerprint` changing whenever capacity, consent flags, or Daily Question answers change.

---

### Module 6 — Constraint Engine

- **Purpose:** Act as the **authoritative, non-overridable hard-constraint gate** enforced before candidate generation, re-checked during Layer 4 Plan Validation, and re-enforced at Layer 2 Execution Time.
- **Hard Constraints Enforced (Binary Pass/Fail — LLM Cannot Override):**
  1. **Authorization:** Authenticated `senior` session; acting `userId` strictly derived from server session; invitees for neighbor organization MUST be `accepted` connections of the organizer.
  2. **Privacy & Data Visibility:** Excludes `discoverable = false` from people discovery; excludes `showInEventLists = false` from public attendee details; never exposes third-party mutual connection names; strips all PII from `PlannerContextDTO`.
  3. **Granular Consent:** Enforces `allowGroupPlanningInterests` and `allowGroupPlanningAvailability` separately from `social_relationships.status = 'accepted'`; enforces `caregiver_permissions` server-side for Pillar E.
  4. **Participant Eligibility:** Excludes self, caregivers, blocked/removed ties, and already-joined users (for event recommendations).
  5. **Event Capacity:** Requires `spotsRemaining >= 1` (individual join) or `spotsRemaining >= requestedGroupSize` (existing event group proposal); enforces `maxParticipants` `2..50` transactionally on creation/join/accept.
  6. **Timing & Conflict Feasibility:** Requires `startsAt > nowUtc`, `endsAt > startsAt`, `duration <= 12h`, and no hard overlap with an event the senior already joined.
  7. **Accessibility Requirements:** If the user declares a **hard accessibility requirement** (e.g., `requiresStepFreeAccess = true` -> requires `senza_barriere`), any event or venue lacking that tag is hard-filtered out (distinguished from optional accessibility preferences, which remain advisory).
- **Conceptual Inputs:** Session identity, target entities, live DB state, user hard constraints & consent flags, `nowUtc`.
- **Conceptual Outputs:** Filtered feasible sets OR explicit structured `ConstraintViolation[]` codes (`NOT_CONNECTED`, `CONSENT_MISSING`, `EVENT_FULL`, `EVENT_ALREADY_STARTED`, `SCHEDULE_CONFLICT`, `ACCESSIBILITY_REQUIREMENT_UNMET`, `NOT_DISCOVERABLE`).
- **Dependencies:** Layer 6 (read-only live state).
- **Acceptance Criteria:**
  - Every hard constraint rejects violations deterministically with a typed violation code.
  - A candidate revoking `discoverable` or an event filling to capacity is immediately filtered out on the next planning call AND rejected at execution time if a stale proposal is confirmed.
  - No combination of advisory scores or LLM output can bypass any hard constraint.
