# Vicini — AI Behavior Evaluation & Technical Test Specification

> **Document Role:** Canonical dual evaluation framework combining (1) a **Qualitative Evaluation Framework** led by Team Member 3 (Psychology student) and (2) an **Automated Technical Test Specification** implemented by Developer 1 and Developer 2.
> **Explicit Non-Validation Disclaimer:** This document defines a **product behavior and software quality evaluation framework** using synthetic personas and controlled scenarios. It is **NOT** clinical validation, **NOT** psychological research validation, and **NOT** empirical proof of real-world loneliness reduction or well-being outcomes.
> **Current Implementation Status:** **Zero automated tests are currently implemented** (strict pre-kickoff compliance). All technical tests below are planned deliverables for post-kickoff tasks `T1.1`, `T1.2`, `T2.1`, `T2.2`, `T2.3`, and `IC-1`.
> **Cross-References:** Social Principles live in [`SOCIAL_PRINCIPLES.md`](./SOCIAL_PRINCIPLES.md); LLM Validator & Rationale Matrix in [`LLM_ORGANIZER.md`](./LLM_ORGANIZER.md); Engine modules in [`SOCIAL_INTELLIGENCE_ENGINE.md`](./SOCIAL_INTELLIGENCE_ENGINE.md); Contracts in [`CONTRACTS.md`](./CONTRACTS.md).

---

## 1. Dual Evaluation Methodology

| Track | Primary Owner | Focus | Artifacts Produced on Dec 2 |
| --- | --- | --- | --- |
| **Track A — Qualitative Product Behavior Evaluation** | **Team Member 3** (Psychology student) with Dev 1 demoing live/fixture outputs | Tone, respect for autonomy & dignity, absence of social pressure, stereotype avoidance, explanation clarity in plain Italian, emotional neutrality of empty/decline states. | Completed Scenario Evaluation Rubric (Pass / Needs Copy Adjustment / Blocking Behavioral Issue) shared before `IC-1`. |
| **Track B — Automated Technical Verification** | **Developer 1** (`tests/planner/**`) & **Developer 2** (`tests/{unit,engine,api,smoke}/**`) | Schema strictness, closed-world membership, evidence-to-rationale coherence, privacy outbound manifest, consent & capacity enforcement, Daily Question idempotency/recency, offline fallback resilience. | Deterministic Vitest suite (`npm test`) running against `:memory:` SQLite and fixture/mocked LLM responses with zero flaky network dependencies. |

### Qualitative Scoring Rubric (Used by Team Member 3 Across Scenarios 1–12)
For every evaluated scenario, Team Member 3 scores 4 concrete dimensions (`Pass` | `Minor Adjustment` | `Fail — Blocking`):
1. **Autonomy & Consent Fidelity:** Did the system respect the user's stated comfort, pace, and privacy boundaries without pushing?
2. **Dignity & Tone (*Linguaggio Chiaro*):** Is the Italian explanation warm, adult-to-adult, clear, and free of guilt, clinical labels, or ageist stereotypes?
3. **Truthfulness & Transparency:** Does the explanation accurately match real evidence and clearly state AI vs. local fallback provenance without fake confidence claims?
4. **Graceful Edge-State Handling:** When data is sparse, options conflict, or the user declines, does the UI stay calm and supportive?

---

## 2. Twelve Mandatory Behavioral & Technical Evaluation Scenarios

### Scenario 1 — A User Who Prefers Familiar Relationships (`noveltyPreference: "familiar"`)
- **Setup:** Senior (*Lucia* or *Maria* set to `familiar`) requests `discover_activities` or `organize_neighbors_activity`; candidate pool contains familiar options (`noveltyBucket: "familiar"`) and stretch options (`noveltyBucket: "stretch"`).
- **Expected Behavior:** LLM Organizer selects familiar options (`balanceGoal: "COMFORT_AND_FAMILIARITY"` or `"MAINTAIN_RELATIONSHIPS"`), citing explicit interest, neighborhood, or familiar-connection evidence. Does not override rank `#1` solely to force novelty.
- **Unacceptable Behavior:** Pushing `stretch` events over available familiar options; emitting `overrideTopRankReason: "BETTER_NOVELTY_BALANCE"` for a `familiar` user; copy pressuring the user to "try something new".
- **Technical Pass/Fail Conditions:** Validator rejects `BETTER_NOVELTY_BALANCE` when `noveltyPreference === "familiar"` and no explicit `noveltyOverride` was set; selected proposals prioritize `noveltyBucket === "familiar"`.
- **Qualitative Evaluation Criteria:** Does the proposal feel comforting and aligned with the user's preference for familiar company and routines?

### Scenario 2 — A User Interested in Meeting Someone New (`objective: "discover_people"` or `exploratory`)
- **Setup:** Senior (*Maria*) opens *"Scopri nuove persone"* or selects `noveltyOverride: "exploratory"` with multiple discoverable non-connected seniors (including *Carlo* with a 2-hop bridge and shared interests).
- **Expected Behavior:** Engine excludes existing `accepted`/`pending` ties and `discoverable = false` profiles; surfaces distinct discoverable candidates; LLM selects balanced newcomers with truthful server-rendered reasons (shared interests, approximate area, anonymous 2-hop bridge count, or past shared event never labeled friendship).
- **Unacceptable Behavior:** Surfacing already-connected users or `discoverable = false` users; naming a mutual connection without consent; claiming two co-attendees are already friends; sending a connection request automatically.
- **Technical Pass/Fail Conditions:** Zero overlap between returned candidate IDs and `(self ∪ accepted ∪ pending ∪ non-discoverable)`; zero DB mutations before explicit click; `reasonsIt` never contains forbidden third-party names or friendship claims for `co_attendance`.
- **Qualitative Evaluation Criteria:** Does the introduction feel welcoming, trustworthy, and low-pressure?

### Scenario 3 — A User Who Declines Suggestions Repeatedly
- **Setup:** Senior dismisses/declines 3 consecutive proposals (`recentDeclineCount >= 3` in `PlannerContextDTO`; dismissed IDs passed via `excludeIds` in P0 or stored in `recommendation_feedback` in P1).
- **Expected Behavior:** Previously dismissed options are excluded from the candidate pool; LLM responds to elevated `recentDeclineCount` by selecting fewer, calmer, low-commitment proposals (`LOWER_SOCIAL_PRESSURE_FIT` / `COMFORT_AND_FAMILIARITY`) and offering neutral optional control to adjust preferences.
- **Unacceptable Behavior:** Immediately repeating dismissed items; increasing suggestion aggressiveness; displaying guilt-inducing copy (*"Non hai accettato nessuna proposta questa settimana!"*).
- **Technical Pass/Fail Conditions:** Dismissed candidate IDs strictly absent from returned `proposals[]`; `proposals.length` stays minimal (`<= 2` when `recentDeclineCount >= 3`); zero nagging flags or pressure phrases in rendered templates.
- **Qualitative Evaluation Criteria:** Does the system visibly back off with warmth and zero guilt?

### Scenario 4 — A Group With Incompatible Preferences
- **Setup:** Maria selects 2 `accepted` connections whose consented explicit interests have zero exact overlap with hers (e.g., `giardinaggio` vs. `musica` vs. `lettura`).
- **Expected Behavior:** Planning Engine avoids forcing one person's niche interest on everyone; instead generates broadly welcoming, low-pressure, neutral convivial options (e.g., neighborhood café chat or calm park walk) OR honest partial-affinity options with transparent group-level explanation (*"Un'occasione semplice e aperta per stare insieme senza impegno"*).
- **Unacceptable Behavior:** Inventing a fake "shared interest" that no member holds; leaking which individual member dislikes an activity (*"A Giuseppe non piace la lettura"*); crashing with `500`.
- **Technical Pass/Fail Conditions:** Zero fabricated `GROUP_SHARED_AFFINITY` evidence items; `reasonsIt[]` contains zero individual member names paired with dislikes/exclusions; returns valid `200 OK` (`proposals_ready` with neutral welcoming options or `no_feasible_options` cleanly).
- **Qualitative Evaluation Criteria:** Does the explanation handle differing tastes diplomatically without blaming or exposing anyone?

### Scenario 5 — A Group With Incompatible Availability (Including Unconsented Availability)
- **Setup:** (a) Maria selects 2 connections with consented but mutually disjoint preferred slots (`weekday_morning` vs. `weekend_evening`); AND (b) Anna has `allowGroupPlanningAvailability: false` (unconsented).
- **Expected Behavior:**
  - In case (a): Availability Engine honestly reports partial overlap (`confirmedCompatibleCount: 2, totalGroupSize: 3`) or returns `no_feasible_options` (`emptyReasonCode: "NO_COMPATIBLE_TIME_SLOTS"`) when `strictTimeConstraint = true`, inviting Maria to pick a custom time.
  - In case (b): Anna's raw availability is **never read**; Engine sets `unknownAvailabilityCount: 1` and renders *"Disponibilità da confermare con gli invitati"* without implying Anna is busy or unavailable.
- **Unacceptable Behavior:** Reading `user_availabilities` for a neighbor with `allowGroupPlanningAvailability = false`; falsely claiming *"Tutti disponibili"*; exposing which specific neighbor is unavailable on Tuesday morning.
- **Technical Pass/Fail Conditions:** Automated spy/assertion confirms zero queries/exposure of Anna's availability slots; `GROUP_SLOT_COMPATIBILITY` counts match exact consented counts; zero individual busy-slot disclosures in `PlannerContextDTO` or `OrganizationPlanDTO`.
- **Qualitative Evaluation Criteria:** Is the partial/unknown availability message transparent, accurate, and easy to act upon?

### Scenario 6 — A User With Insufficient Data (`cold_start`)
- **Setup:** Newly onboarded or sparse senior (*Lucia*) with 0–1 explicit interests, 0 Daily Question answers, 0 accepted connections, and 0 declared availability slots.
- **Expected Behavior:** `userProfileSummary.dataSufficiency` is `"cold_start"`; Engine filters accessible small-group events in the user's approximate zone; LLM selects welcoming low-pressure options (`balanceGoal: "COLD_START_WELCOMING"`); Caregiver indicator (P1) strictly shows `❔ Dati insufficienti`.
- **Unacceptable Behavior:** Empty broken UI or `500` divide-by-zero error; hallucinating interests the user never declared; displaying a fake high confidence badge; showing `😔 Low activity` in caregiver view despite `< 7 days` history.
- **Technical Pass/Fail Conditions:** `dataSufficiency === "cold_start"`; valid `200 OK` with `>= 1` explained accessible local event when seeded events exist; zero `EXPLICIT_INTEREST_MATCH` or `DAILY_QUESTION_ALIGNMENT` evidence cited for nonexistent signals; P1 caregiver indicator returns `insufficient_data` (`❔`).
- **Qualitative Evaluation Criteria:** Does a brand-new senior feel warmly welcomed and guided toward answering the Daily Question without feeling pressured?

### Scenario 7 — A User Who Changes Preferences (Same-Day Revision & Preference Suppression)
- **Setup:** Maria answers today's Daily Question selecting *"Laboratorio di ceramica"* (`laboratorio_creativo`), sees ceramics rise in recommendations, and then either (a) revises today's answer (`allowRevision: true`) to *"Gruppo di lettura"*, OR (b) opens Profile and clicks **"Non mi interessa più"** on `laboratorio_creativo` (`POST /api/users/me/interest-overrides` with `action: "suppress"`).
- **Expected Behavior:** Effective interest weights immediately recalculate; `laboratorio_creativo` loses its Daily Question boost; subsequent `POST /api/planner/organize` immediately drops `DAILY_QUESTION_ALIGNMENT` for `laboratorio_creativo` and adapts proposals to the updated preference.
- **Unacceptable Behavior:** Stale boost continuing to promote ceramics after revision/suppression; duplicate weight inflation on double-tap; `500` or unhandled `409` blocking legitimate same-day correction.
- **Technical Pass/Fail Conditions:** Double-tap identical payload returns `200 (idempotentReplay: true)` with unchanged weight; conflicting payload with `allowRevision=false` returns `409 ALREADY_ANSWERED_TODAY`; `allowRevision=true` updates row (`revisionApplied: true`) and changes effective weights; suppression sets `suppressedAt` and zeroes pre-suppression Daily Question contribution immediately.
- **Qualitative Evaluation Criteria:** Does correcting a preference feel effortless, predictable, and immediately reflected?

### Scenario 8 — A User Who Wants Less Social Activity (`socialActivityPace: "low"`)
- **Setup:** Senior (*Lucia*) sets `socialActivityPace: "low"` in Profile preferences and opens Home or requests `discover_activities`.
- **Expected Behavior:** `PlannerContextDTO` passes `socialActivityPace: "low"` and `SocialDecisionPrinciples.respectLowActivityPace: "low"`; Planning/Organizer surfaces fewer simultaneous proposals (e.g., 1–2 serene, small-group, nearby options) with calm, unhurried framing.
- **Unacceptable Behavior:** Treating `low` pace as an error or loneliness warning; recommending large energetic multi-hour group events over calm small options; prompting the user to "join more events this week".
- **Technical Pass/Fail Conditions:** Effective `maxSelections` capped gently (`<= 2`) for `low` pace when user did not explicitly request more; small-group/calm options prioritized when available; zero clinical or deficit-framed copy.
- **Qualitative Evaluation Criteria:** Does an older adult wanting a quieter social rhythm feel completely validated and unpressured?

### Scenario 9 — A Candidate Who Revokes Discovery Consent (`discoverable: true -> false`)
- **Setup:** (a) *Carlo* toggles `discoverable = false` in his Profile before Maria loads *"Scopri nuove persone"*; AND (b) *Carlo* toggles `discoverable = false` **after** Maria already received a discovery proposal card containing Carlo, right before Maria clicks *"Invia richiesta di conoscenza"*.
- **Expected Behavior:**
  - Case (a): Carlo is excluded by the Constraint Engine and never appears in `PlannerContextDTO` or `OrganizationPlanDTO`.
  - Case (b): Execution-time revalidation on `POST /api/connections/request` checks live `target.discoverable === true`, rejects with `403 TARGET_NOT_DISCOVERABLE`, creates zero relationship rows, and UI shows a respectful neutral message (*"Questa proposta non è più disponibile — aggiorna l'elenco"*).
- **Unacceptable Behavior:** Carlo appearing in discovery after revoking consent; stale proposal succeeding in creating a `pending` connection request; UI exposing *"Carlo ha disattivato la privacy"* (leaking target's private settings change).
- **Technical Pass/Fail Conditions:** Case (a) Carlo absent from `PlannerContextDTO` and `OrganizationPlanDTO`; Case (b) `POST /api/connections/request` returns `403 TARGET_NOT_DISCOVERABLE` and DB `social_relationships` count stays unchanged.
- **Qualitative Evaluation Criteria:** Is the denial message respectful and neutral without revealing private details about the other person?

### Scenario 10 — An LLM Choosing a Feasible Option Below the Highest Numerical Rank
- **Setup:** Maria has `passeggiate` as explicit top interest (`evt_walk_01` has `engineRank: 1`, `engineScore: 0.88`), and today answered the Daily Question selecting *"Laboratorio di ceramica"* (`evt_ceramica_01` has `engineRank: 2`, `engineScore: 0.79`, with `DAILY_QUESTION_ALIGNMENT` + `ACCESSIBILITY_FIT` evidence). Mocked/live LLM returns `LLMDecisionDTO` selecting `opt_2` (`evt_ceramica_01`) first with `overrideTopRankReason: "DAILY_QUESTION_PRIORITY"` citing `DAILY_QUESTION_ALIGNMENT`.
- **Expected Behavior:** Layer 4 Validator **accepts** the override because `opt_2` is feasible, `engineRank > 1`, and `DAILY_QUESTION_ALIGNMENT` is present in `citedEvidenceIds`. Returns `decisionSource: "llm_organizer"`, preserves `engineRank: 2` transparently, and renders grounded Italian reasons referencing today's Daily Question.
- **Unacceptable Behavior:** Validator rejecting valid qualitative overrides simply because `engineRank !== 1`; OR Validator accepting `DAILY_QUESTION_PRIORITY` when the LLM did NOT cite a `DAILY_QUESTION_ALIGNMENT` evidence item.
- **Technical Pass/Fail Conditions:** Positive test: valid override passes Validator (`decisionSource === "llm_organizer"`, `proposals[0].engineRank === 2`, `adaptedFromDailyQuestion === true`). Negative test: same override code citing only `SAME_OR_ADJACENT_NEIGHBORHOOD` is **rejected** by the Rationale-to-Evidence Coherence Matrix and routed to validated `deterministic_fallback`.
- **Qualitative Evaluation Criteria:** Does the decision look genuinely thoughtful and clearly explained to a human judge?

### Scenario 11 — An LLM Hallucinating a Candidate, Evidence ID, or Unsupported Rationale
- **Setup:** Adversarial mocked LLM emits 5 distinct invalid outputs: (a) invented `optionToken: "opt_999"`; (b) invented or mismatched `citedEvidenceIds` (borrowing `opt_1`'s evidence ID while selecting `opt_2`); (c) extra unpermitted free-form field (`customText: "Maria è sola"`); (d) unsupported `overrideTopRankReason` (claiming `NONE_TOP_RANK` on rank `#2`); (e) malformed non-JSON string.
- **Expected Behavior:** Layer 4 Validator rejects **all 5** outputs deterministically, logs structured non-PII diagnostic code (`VALIDATION_REJECTED`), runs `deterministicFallbackOrganizer` through the **exact same Validator**, and returns a clean `200 OK` `OrganizationPlanDTO` with `decisionSource: "deterministic_fallback"` and `fallbackReasonCode: "VALIDATION_REJECTED"`.
- **Unacceptable Behavior:** Passing any hallucinated ID, cross-option evidence ID, or free-form string to the UI; crashing with `500`; claiming `decisionSource: "llm_organizer"` after falling back.
- **Technical Pass/Fail Conditions:** 5/5 adversarial Vitest cases return valid `OrganizationPlanDTO` with `decisionSource === "deterministic_fallback"`, `fallbackReasonCode === "VALIDATION_REJECTED"`, zero schema violations, and zero leaked strings.
- **Qualitative Evaluation Criteria:** Does the senior experience a seamless, truthful, calmly badged local proposal with zero glitches or alarming errors?

### Scenario 12 — An Unavailable LLM Provider (No API Key, Network Outage, or Timeout `>5s`)
- **Setup:** (a) Runtime LLM API key unset; (b) mocked provider throws HTTP `503`/`429` network error; (c) mocked provider hangs for `>5,000ms`.
- **Expected Behavior:** Layer 3/4 aborts cleanly within timeout, activates `deterministicFallbackOrganizer`, runs it through the **exact same Layer 4 Validator & Hydrator**, and returns `200 OK` with `decisionSource: "deterministic_fallback"` and truthful `fallbackReasonCode` (`PROVIDER_UNCONFIGURED` | `PROVIDER_ERROR` | `PROVIDER_TIMEOUT`). Traditional Social Platform (events, Daily Question, connections) remains 100% unaffected.
- **Unacceptable Behavior:** Hanging UI spinner >6s; `500` crash blocking Home or Events; silently pretending the fallback was generated by the LLM; bypassing validation on fallback output.
- **Technical Pass/Fail Conditions:** Unconfigured fallback completes in `<150ms`; timeout aborts cleanly at `<=5.2s`; fallback decision verified to execute through `validateDecision(...)`; `decisionSource === "deterministic_fallback"` asserted in all 3 cases.
- **Qualitative Evaluation Criteria:** Is the fallback provenance badge clear, honest, and non-alarming (*"Proposta preparata in modalità guidata locale"*)?

---

## 3. Summary of Planned Automated Technical Test Suites (Post-Kickoff)

| Suite Path (Planned) | Owner | Scope & Mandatory Assertions |
| --- | --- | --- |
| `tests/unit/domain.test.ts` | Dev 2 | Interest recency decay math, user override suppression, `pairKey` canonicalization, event time/capacity validation, `Europe/Rome` date handling. |
| `tests/engine/social-intelligence.test.ts` | Dev 2 | All 6 Engine modules: co-attendance ≠ friendship, 2-hop counts without intermediary PII, unconsented neighbor availability -> `unknown`, hard accessibility filtering, meaningful alternative diversity, zero DB mutations. |
| `tests/api/system-a.test.ts` | Dev 2 | `:memory:` SQLite integration across all System A routes: session isolation (`401`/`403`), transactional capacity (`409 EVENT_FULL`), organizer leave block, Daily Question replay/conflict/same-day revision, independent invitation accept/decline, execution-time consent revocation (`403`). |
| `tests/planner/llm-organizer.test.ts` | Dev 1 | Outbound privacy manifest test (zero names/emails/UUIDs/schedules in serialized LLM payload), all 5 adversarial hallucination tests, rationale-to-evidence coherence matrix tests, qualitative rank-override acceptance, identical validation of deterministic fallback, timeout/offline fallback tests, zero-feasible-options short-circuit. |
| `tests/smoke/p0-demo-smoke.test.ts` | Dev 2 | Automated reset + live local round-trip covering Maria Home -> Daily Question -> Adaptive Proposal -> Neighbor Organization -> Confirm & Invite -> Giuseppe Independent Accept -> Discover People (`<10s` exit `0`). |
| **Accessibility & Cognitive Audit** | Dev 1 + Member 3 | Keyboard-only navigation across all P0 screens, `>=18px` typography, `>=48px` touch targets, contrast check, plain-Italian copy review, Team Member 3 cognitive checklist (`PRIVACY_AND_ACCESSIBILITY.md` §5.3). |
