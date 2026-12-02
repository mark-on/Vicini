# Vicini — LLM Social Organizer & Deterministic Validator Specification

> **Document Role:** Canonical specification for **Layer 3 (LLM Social Organizer)** and **Layer 4 (Deterministic Plan Validator & Hydrator)**, preserving three-stage contract separation, resolving all 13 mandatory safety/grounding/staleness/provenance requirements, and documenting the architectural evaluation of single bounded planning vs. iterative Engine querying.
> **Cross-References:** Descriptive DTO schemas live in [`CONTRACTS.md`](./CONTRACTS.md); Analytical Engine in [`SOCIAL_INTELLIGENCE_ENGINE.md`](./SOCIAL_INTELLIGENCE_ENGINE.md); Social Principles in [`SOCIAL_PRINCIPLES.md`](./SOCIAL_PRINCIPLES.md); Privacy Manifest in [`PRIVACY_AND_ACCESSIBILITY.md`](./PRIVACY_AND_ACCESSIBILITY.md); Evaluation Scenarios in [`AI_BEHAVIOR_EVAL.md`](./AI_BEHAVIOR_EVAL.md); Decision Statuses in [`DECISIONS.md`](./DECISIONS.md).

---

## 1. Role & Authority of the LLM Social Organizer

In Vicini, the **LLM Social Organizer** is the **organizational decision-maker** over Engine-verified feasible alternatives—NOT a free-form chatbot and NOT merely a text rewriter.

### Responsibilities
1. **Interpret the user's `UserSocialObjective`:** Understand whether the senior wants to discover activities, discover new people, organize an activity with neighbors, expand their social circle gently, or maintain existing connections—along with their novelty comfort and activity-level preferences.
2. **Evaluate meaningfully different feasible alternatives:** Compare Engine-supplied options across familiarity vs. gentle novelty, recent Daily Question curiosity, accessibility/pace, approximate proximity, group harmony, and relationship continuity.
3. **Exercise genuine qualitative organizational judgment:** Select the option(s) that best satisfy the user's objective and `SocialDecisionPrinciples`. **The LLM is explicitly permitted to select a feasible option ranked below numerical Engine rank `#1`** (e.g., selecting rank `#2` because it aligns with today's Daily Question or offers lower social pressure), provided it cites supporting Engine evidence.
4. **Produce a coherent, strictly structured organizational decision (`LLMDecisionDTO`):** Reference only closed-world `optionToken`s, `citedEvidenceIds`, `balanceGoal`, and `overrideTopRankReason`.

### Absolute Prohibitions (`APPROVED`)
- **Zero Direct Database Access:** The LLM never queries SQLite or any repository directly.
- **Zero Mutation Authority:** The LLM can never create events, enroll participants, send invitations, send connection requests, or alter user settings.
- **Zero Hard-Constraint Override:** Only options already validated by the Constraint Engine exist in `PlannerContextDTO`.
- **Zero Free-Form Factual Prose:** The LLM never generates names, dates, venues, addresses, or factual claims; user-facing Italian text is rendered deterministically by Layer 4 from server-owned data.
- **Full "Tool Calling by Design" Remains `UNAPPROVED` (`DEC-04`):** Open-ended multi-tool autonomous agent loops are excluded.

---

## 2. Three-Stage Contract Separation (Preserved & Hardened)

All conceptual field definitions (`OrganizeRequestDTO`, `PlannerContextDTO`, `LLMDecisionDTO`, `OrganizationPlanDTO`, `EvidenceItemDTO`) live canonically in [`CONTRACTS.md`](./CONTRACTS.md). Layer 2 validates `OrganizeRequestDTO` and hands it to Layer 5; Layer 3 and Layer 4 strictly enforce this three-stage data flow:

1. **Stage 1 — `PlannerContextDTO` (Layer 5 -> Layer 3):**
   - Strictly minimized, pseudonymized JSON payload safe to send to an approved hosted (or local) LLM.
   - Contains `UserSocialObjective`, condensed `SocialDecisionPrinciples` rules, user non-PII profile summary, and `feasibleOptions[]` (`CandidateOption` with opaque `optionToken`, typed `optionSignals`, advisory `engineScore`/`engineRank`, and typed `EvidenceItemDTO[]`).
   - Separated structurally from **`ServerPlanningEnvelope`**, which remains in server memory and holds the `PseudonymMap` (`optionToken` -> real DB IDs, public venue labels/coordinates, draft bundles) and live constraint snapshot. Public venue GPS coordinates never leave the server inside `PlannerContextDTO`.
2. **Stage 2 — `LLMDecisionDTO` (Layer 3 -> Layer 4):**
   - Strictly closed-world structured output containing `overallBalanceGoal` and `selections[]`, where each selection contains ONLY `optionToken`, `citedEvidenceIds[]` (`1..3`), `balanceGoal`, and `overrideTopRankReason`.
   - **No free-form strings. No self-assessed `confidence` field.**
3. **Stage 3 — `OrganizationPlanDTO` (Layer 4 -> Layer 2 -> Layer 1):**
   - Server-validated, server-hydrated non-binding proposal returned to the UI with `status`, `decisionSource`, optional `fallbackReasonCode`, `generatedAt`, `proposalExpiresAt`, `stateFingerprint`, `overallStrategyIt`, and hydrated `proposals[]` containing audited Italian `reasonsIt[]` and authorized display payloads. **Zero domain-table writes** (`POST /api/planner/organize` stores only non-binding TTL snapshots in `planner_proposals` via Developer 2's `PlannerProposalService.savePendingProposals` so later confirmation resolves authoritative data server-side).
4. **Stage 4 — Explicit Proposal Confirmation (`POST /api/planner/proposals/:proposalId/confirm`):**
   - Invoked ONLY upon explicit user confirmation. Thin planner HTTP route delegates to Developer 2's `PlannerProposalService.confirmProposal`, which executes inside `BEGIN IMMEDIATE` enforcing `sessionUserId` ownership, repeated/concurrent idempotency, expiration (`409 PROPOSAL_EXPIRED`), optional `stateFingerprint` version comparison (`409 PROPOSAL_STALE`), and always-on live DB revalidation of permissions, consent, availability, accessibility, canonical public `venueId`, timing, and capacity. Invitees independently accept `pending` invitations; the LLM retains **zero mutation authority**.

---

## 3. Resolution of All 13 Mandatory Architectural & Safety Issues (`PROPOSED` -> Ready for Approval)

| # | Issue Addressed | Authoritative Design Resolution |
| --- | --- | --- |
| **1** | **Eliminate arbitrary evidence & aggregate dictionaries** | Replaced open-ended `Record<string, string \| number \| boolean>` in `EvidenceItemDTO.params` and `CandidateOption.aggregateSignals` with **strictly typed, discriminated conceptual fields**: every `EvidenceFactCode` allows ONLY its declared non-PII fields (e.g., `DAILY_QUESTION_ALIGNMENT` -> `{ interestTag, daysAgo }`), and every `optionType` has an explicitly typed `optionSignals` structure (defined in [`CONTRACTS.md`](./CONTRACTS.md)). Unknown keys are rejected by schema validation. |
| **2** | **Separate server-only pseudonym map from LLM context** | Engine outputs `ServerPlanningEnvelope = { envelopeId, createdAt, expiresAt, stateFingerprint, plannerContext, pseudonymMap, constraintSnapshot }`. Layer 3 receives **only** `envelope.plannerContext`; `pseudonymMap` never leaves server memory and is never serialized into prompts or logs. |
| **3** | **Prevent unnecessary disclosure of names, precise locations, private preferences, or individual schedules** | Enforced by construction: `PlannerContextDTO` contains zero display names, zero emails, zero DB UUIDs, zero street addresses or exact venue names (coarse zone proximity enum `same_zone \| adjacent_zone \| other_zone` only), zero individual neighbor availability arrays (aggregate `slotCompatibleCount` / `unknownAvailabilityCount` only), zero private dislikes, and zero unconsented user data (see [`PRIVACY_AND_ACCESSIBILITY.md`](./PRIVACY_AND_ACCESSIBILITY.md)). |
| **4** | **Structured, closed-world candidate selection** | LLM is constrained via provider-native Structured Output JSON Schema (and verified by server Zod validation) to choose exclusively from enumerated `optionToken` strings, enumerated `EvidenceFactCode`/`evidenceId` references, and fixed `BalanceGoalCode` / `OverrideReasonCode` enums. |
| **5** | **Validate every selected candidate and every evidence reference** | Layer 4 Validator checks: (a) strict schema match with zero unknown keys; (b) `1 <= selections.length <= maxSelections`; (c) zero duplicate `optionToken`s; (d) every `optionToken` exists in `plannerContext.feasibleOptions`; (e) every `citedEvidenceIds` array has `1..3` unique IDs and EVERY ID exists in **that specific candidate's** `evidence[]` array. |
| **6** | **Validate that selected rationale codes are supported by cited evidence** | Layer 4 enforces a deterministic **Rationale-to-Evidence Coherence Matrix** (Section 4 below). If the LLM claims `overrideTopRankReason: "DAILY_QUESTION_PRIORITY"` without citing an evidence item whose `factCode === "DAILY_QUESTION_ALIGNMENT"` (or claims `NONE_TOP_RANK` on rank `#2`), the Validator **rejects** the decision and activates the validated deterministic fallback. |
| **7** | **Render factual explanations from server-owned information** | Layer 4 Hydrator renders `overallStrategyIt` and `reasonsIt[]` exclusively through audited, deterministic Italian explanation templates populated from server-owned `EvidenceItemDTO` fields and hydrated DB records. The LLM never writes factual text shown to seniors. |
| **8** | **Define behavior when there are no feasible alternatives** | When `plannerContext.feasibleOptions.length === 0`, the Coordinator **short-circuits before calling the LLM** (zero API call, zero latency waste, zero hallucination risk) and returns `OrganizationPlanDTO` with `status: "no_feasible_options"`, `decisionSource: "not_applicable_empty"`, `proposals: []`, an honest `emptyReasonCode` (e.g., `NO_UPCOMING_EVENTS`, `NO_CONSENTED_NEIGHBORS`, `NO_COMPATIBLE_TIME_SLOTS`, `NO_DISCOVERABLE_PEOPLE`), and calm, non-pressuring Italian next-step guidance. |
| **9** | **Define stale & expired proposal handling** | Every `OrganizationPlanDTO` includes `generatedAt`, `proposalExpiresAt` (default **15 minutes** after generation), and `stateFingerprint` (deterministic digest of relevant event capacities/start times, candidate consent flags, and user preference revision). Non-binding proposal snapshots are persisted in `planner_proposals` bound to `sessionUserId`. UI displays a gentle *"Proposta non più aggiornata — Aggiorna"* banner after expiry. Confirming a pending proposal after `expiresAt` returns `409 PROPOSAL_EXPIRED`; passing a mismatched optional `stateFingerprint` or hitting drifted live state returns `409 PROPOSAL_STALE` (or specific domain error) with zero partial writes. |
| **10** | **Define execution-time revalidation & idempotency after user confirmation** | Generating `OrganizationPlanDTO` writes **zero** domain rows (`events`, `event_participations`, `event_invitations`, `social_relationships`). When the user clicks **"Conferma"**, the UI invokes `POST /api/planner/proposals/:proposalId/confirm` (`ConfirmProposalBody = { stateFingerprint? }`), delegating to Developer 2's `PlannerProposalService.confirmProposal` inside a single `BEGIN IMMEDIATE` transaction. Authoritative proposal targets and canonical `venueId` are resolved strictly server-side; repeated or concurrent confirmations return the exact same authoritative outcome (`idempotentReplay: true`) with zero duplicates; and permissions, consent, availability, accessibility, event timing, canonical venue, and capacity are **always** revalidated against live DB state before committing. Invitees always receive `pending` invitations and accept independently. |
| **11** | **Apply the same validation rules to deterministic fallback proposals** | `deterministicFallbackOrganizer(plannerContext)` produces an identical `LLMDecisionDTO` object and MUST pass through the **exact same `validateDecision(decision, envelope)` + `hydratePlan(...)` pipeline** before returning to the user. Zero separate unvalidated code paths. (If even a fallback candidate fails a live re-check due to concurrent mutation, it is pruned cleanly or returns `no_feasible_options`.) |
| **12** | **Distinguish measured confidence from unverified self-assessment** | **Removed `confidence` from `LLMDecisionDTO` and `OrganizationPlanDTO`.** LLMs cannot self-report calibrated probability without empirical evaluation against real-world ground truth, which does not exist in a synthetic MVP. Never show unsupported confidence scores, percentages, or "AI is 95% sure" badges. Show only objective, verifiable metadata: `dataSufficiency`, `engineRank`, `citedEvidenceIds`, and `decisionSource`. |
| **13** | **Clearly identify LLM vs. deterministic fallback provenance** | Every `OrganizationPlanDTO` explicitly returns `decisionSource: "llm_organizer" \| "deterministic_fallback" \| "not_applicable_empty"` plus structured `fallbackReasonCode` (`PROVIDER_UNCONFIGURED` \| `PROVIDER_TIMEOUT` \| `PROVIDER_ERROR` \| `VALIDATION_REJECTED` when fallback runs). UI renders a clear, honest Italian provenance badge (*"Proposta dell'Organizzatore AI"* vs. *"Proposta in modalità guidata locale"*). |

---

## 4. Deterministic Rationale-to-Evidence Coherence Matrix (Layer 4 Validator)

The Validator rejects any `LLMDecisionDTO` selection (from either LLM or fallback) violating ANY rule in these two tables:

### 4.1 `overrideTopRankReason` Validation Rules

| `overrideTopRankReason` | Required `engineRank` Condition | Required Evidence / Candidate Condition (In That Option's `citedEvidenceIds`) |
| --- | --- | --- |
| `NONE_TOP_RANK` | `selectedOption.engineRank === 1` | Any `>= 1` valid `citedEvidenceId` on that option. |
| `DAILY_QUESTION_PRIORITY` | `selectedOption.engineRank > 1` | Must cite at least one evidence item with `factCode === "DAILY_QUESTION_ALIGNMENT"`. |
| `BETTER_NOVELTY_BALANCE` | `selectedOption.engineRank > 1` | `selectedOption.noveltyBucket === "stretch"` AND must cite `GENTLE_AFFINITY_BRIDGE` or `NEW_PEOPLE_OPPORTUNITY` (and user `noveltyPreference !== "familiar"` unless user explicitly overrode novelty). |
| `AVOID_ROUTINE_CLIQUE` | `selectedOption.engineRank > 1` | Must cite `NEW_PEOPLE_OPPORTUNITY` or `MUTUAL_CONNECTION_BRIDGE`. |
| `STRONGER_GROUP_HARMONY` | `selectedOption.engineRank > 1` | Must cite `GROUP_SLOT_COMPATIBILITY` or `GROUP_SHARED_AFFINITY` (valid for `neighbor_activity_bundle`). |
| `RELATIONSHIP_CONTINUITY_PRIORITY` | `selectedOption.engineRank > 1` | Must cite `RELATIONSHIP_MAINTENANCE_DUE`. |
| `LOWER_SOCIAL_PRESSURE_FIT` | `selectedOption.engineRank > 1` | Must cite `ACCESSIBILITY_FIT` or `LOW_PRESSURE_SMALL_GROUP`. |

### 4.2 `balanceGoal` Coherence Rules

| `balanceGoal` | Required Supporting Condition |
| --- | --- |
| `MAINTAIN_RELATIONSHIPS` | Option is `neighbor_activity_bundle` OR cites `RELATIONSHIP_MAINTENANCE_DUE` or `FAMILIAR_FACE_PRESENT`. |
| `EXPAND_SOCIAL_CIRCLE` | Option is `discoverable_person` OR cites `NEW_PEOPLE_OPPORTUNITY` or `MUTUAL_CONNECTION_BRIDGE`. |
| `GENTLE_NOVELTY` | `selectedOption.noveltyBucket === "stretch"` OR cites `DAILY_QUESTION_ALIGNMENT` or `GENTLE_AFFINITY_BRIDGE`. |
| `GROUP_HARMONY` | Option is `neighbor_activity_bundle` AND cites `GROUP_SLOT_COMPATIBILITY` or `GROUP_SHARED_AFFINITY` or `ACCESSIBILITY_FIT`. |
| `COMFORT_AND_FAMILIARITY` | `selectedOption.noveltyBucket === "familiar"` AND cites `EXPLICIT_INTEREST_MATCH`, `SAME_OR_ADJACENT_NEIGHBORHOOD`, `AVAILABILITY_OVERLAP`, or `LOW_PRESSURE_SMALL_GROUP`. |
| `COLD_START_WELCOMING` | `plannerContext.userProfileSummary.dataSufficiency === "cold_start"` OR `"limited"`. |

---

## 5. End-to-End Decision & Validation Pipeline (Conceptual Flow)

```text
1. Layer 5 builds ServerPlanningEnvelope (authorized, filtered, pseudonymized, <= 8 distinct options).
2. If envelope.plannerContext.feasibleOptions is empty:
     -> Short-circuit immediately; return OrganizationPlanDTO(status="no_feasible_options",
        decisionSource="not_applicable_empty", emptyReasonCode=...).
3. If runtime LLM provider is explicitly approved & configured:
     -> Send ONLY envelope.plannerContext + system prompt embedding SocialDecisionPrinciples
        with hard timeout (5,000 ms) and strict JSON Schema response constraint.
     -> Run validateDecision(llmOutput, envelope):
          Check 1: Strict schema (zero extra fields, valid enums, 1..maxSelections, unique tokens)
          Check 2: Closed-world optionToken membership in plannerContext.feasibleOptions
          Check 3: Closed-world citedEvidenceIds membership on each exact option (1..3 unique IDs)
          Check 4: Rationale-to-Evidence Coherence Matrix (§4.1 & §4.2)
          Check 5: Live hard-constraint re-check (capacity, future time, consent, discoverable)
     -> If ALL 5 checks pass:
          -> Hydrate via server-only PseudonymMap + audited Italian templates
          -> Return OrganizationPlanDTO(decisionSource="llm_organizer")
     -> Else:
          -> Record structured validation failure diagnostics (no PII logged)
          -> Proceed to Step 4 with fallbackReasonCode="VALIDATION_REJECTED"
4. Deterministic Fallback Path (triggered on PROVIDER_UNCONFIGURED | PROVIDER_TIMEOUT | PROVIDER_ERROR | VALIDATION_REJECTED):
     -> Generate fallbackDecision = deterministicFallbackOrganizer(envelope.plannerContext)
        (emits identical LLMDecisionDTO schema with coherent rationale codes)
     -> Run THE EXACT SAME validateDecision(fallbackDecision, envelope)
     -> Hydrate via THE EXACT SAME server Hydrator + audited Italian templates
     -> Return OrganizationPlanDTO(decisionSource="deterministic_fallback", fallbackReasonCode=...)
```

---

## 6. Architectural Evaluation: Single Bounded Context Call vs. Iterative Engine Querying

> **Decision Reference:** `DEC-04B` (`PROPOSED` for MVP) vs. `DEC-04C` (`DEFERRED` / `UNAPPROVED`) and `DEC-04` (`REJECTED` / `UNAPPROVED`).

| Dimension | Option 1: Single Bounded Structured-Context Call *(Proposed for MVP — `DEC-04B`)* | Option 2: Iterative Read-Only Engine Querying *(Future Option — `DEC-04C`, **UNAPPROVED**)* | Option 3: Full "Tool Calling by Design" *(Excluded — `DEC-04`, **UNAPPROVED**)* |
| --- | --- | --- | --- |
| **How It Works** | Engine pre-computes 4–8 meaningfully distinct feasible alternatives across relevant trade-offs in one `PlannerContextDTO`; LLM makes one bounded decision call returning `LLMDecisionDTO`; Layer 4 validates & hydrates. | LLM can issue 1–3 bounded read-only structured queries to the Engine (e.g., *"widen neighborhood radius"* or *"try subset of 2 neighbors"*) before selecting a final `LLMDecisionDTO`. | Autonomous LLM orchestrates arbitrary read/write application tools across open-ended loops. |
| **Genuine LLM Decision Authority?** | **Yes** — Because the Planning/Discovery Engine supplies genuinely different alternatives (familiar vs. stretch, different time windows, different categories/group compositions), the LLM performs real qualitative organizational trade-offs. | **Higher for Complex Multi-Constraint Negotiation** — Useful when initial strict filters yield zero options or large combinatorial spaces (dozens of neighbors & venues). | Over-broad; mixes decision reasoning with mutation execution authority. |
| **Latency & Hackathon Reliability** | **~1–2s (1 round-trip)**; trivial 5s timeout; deterministic fallback activates cleanly. | **~4–10s (2–4 round-trips)**; high risk of timeout or cascading malformed queries during live demo. | Unpredictable latency, high token cost, fragile under demo pressure. |
| **Privacy & Audit Surface** | **Minimal & Provable** — Exactly one outbound payload audited by a single manifest test. | Larger surface — every intermediate tool argument & return payload must be pseudonymized and validated. | Highest risk of unauthorized data access or unintended side effects. |
| **Implementation Effort (Dec 2 Hackathon)** | **Fits a 1-day hackathon** cleanly within `T1.1` prototype + `PR-1` review + `T2.2` graduation. | Too complex for a single-day hackathon; risks failing `demo-p0-ready`. | Out of scope and unapproved. |

### Architectural Verdict
- **For the December 2, 2026 MVP (`DEC-04B` — `PROPOSED`):** A **single bounded structured-context planning call** is **sufficient and strongly recommended**. As long as the Analytical Engine deliberately generates meaningfully distinct feasible alternatives (instead of near-duplicate items), a single bounded call delivers genuine LLM organizational reasoning with low latency, provable zero-PII outbound privacy, and full deterministic validation.
- **For Post-Hackathon Horizon B (`DEC-04C` — `DEFERRED` / `UNAPPROVED`):** Bounded iterative read-only Engine querying (e.g., automatic relaxation queries when strict constraints yield zero full-group overlaps) is preserved cleanly as a future architectural option behind Layer 3's coordinator boundary—it must **not** be implemented without separate human authorization and a dedicated Prototype Review.
