# Vicini — Shared Contracts Specification (Conceptual, Pre-Bootstrap)

> **Document Role:** Canonical descriptive specification of all shared contracts that will be frozen as executable TypeScript/Zod schemas in `src/contracts/` during post-approval bootstrap task `T0.2`.
> **Strict Compliance Notice:** Per task restrictions, all contracts are documented **descriptively in Markdown tables only** — zero executable TypeScript, Zod, or SQL source files have been created during `T0.1`.
> **Origin Notice:** Transferred from pre-event planning documentation into official repository `mark-on/Vicini` and updated to explicitly name **`OrganizeRequestDTO`** alongside **`PlannerContextDTO`**, **`LLMDecisionDTO`**, **`OrganizationPlanDTO`**, and **`EvidenceItemDTO`**, plus Interactive Event Map coordinates and filtering fields.
> **Cross-References:** Persistent entities live in [`DATA_MODEL.md`](./DATA_MODEL.md); LLM Organizer validation & rationale coherence matrix in [`LLM_ORGANIZER.md`](./LLM_ORGANIZER.md); Privacy & Map location rules in [`PRIVACY_AND_ACCESSIBILITY.md`](./PRIVACY_AND_ACCESSIBILITY.md); Daily Question rules in [`DAILY_QUESTIONS.md`](./DAILY_QUESTIONS.md).

---

## 1. Universal HTTP Envelope & Error Code Catalog

Every HTTP endpoint under `/api/*` returns a uniform JSON envelope:
- **Success Envelope:** `{ ok: true, data: <EndpointData> }`
- **Error Envelope:** `{ ok: false, error: { code: ErrorCode, messageIt: string, fieldErrors?: map of field name -> plain-Italian messages } }`

### Canonical Error Codes

| HTTP Status | `ErrorCode` | When Returned |
| --- | --- | --- |
| `400` | `VALIDATION_ERROR` | Malformed body, invalid enum/date/coordinates/`bbox`, out-of-range integer, unknown fields (including client-supplied coordinates/addresses on event creation or targets on confirmation), or invalid `selectedOptionId`. |
| `400` | `INVALID_VENUE` | Unknown or unauthorized canonical public `venueId` during event creation or proposal confirmation. |
| `401` | `UNAUTHENTICATED` | Missing or invalid server-side `vicini_session` cookie on any protected route. |
| `403` | `FORBIDDEN_ROLE` | Caregiver attempting a senior-only route (or senior attempting a caregiver-only route). |
| `403` | `FORBIDDEN_OWNERSHIP` | Acting user attempting to mutate, confirm, or respond to another user's private resource, proposal, or invitation. |
| `403` | `NOT_CONNECTED` | Attempting to invite or group-plan with a user who does not hold an `accepted` connection. |
| `403` | `TARGET_NOT_DISCOVERABLE` | Attempting to request a connection with a user whose `discoverable` flag is `false`. |
| `403` | `CAREGIVER_PERMISSION_REVOKED` | Caregiver querying a revoked relationship or ungranted scope (P1). |
| `404` | `RESOURCE_NOT_FOUND` | Unknown user, event, proposal, question, invitation, or relationship ID. |
| `409` | `EVENT_FULL` | Transactional capacity check failed (`joinedCount >= maxParticipants`). |
| `409` | `ALREADY_JOINED` | User is already `joined` to the target event. |
| `409` | `NOT_PARTICIPATING` | User attempts to leave an event they are not currently `joined` to. |
| `409` | `ORGANIZER_CANNOT_LEAVE` | Event organizer attempts to leave without cancelling. |
| `409` | `EVENT_ALREADY_STARTED` | Attempting to join, leave, confirm, or accept an invitation for an event whose `startsAt <= now`. |
| `409` | `ALREADY_ANSWERED_TODAY` | Conflicting same-day Daily Question submission when `allowRevision` is omitted or `false`. |
| `409` | `PAST_DATE_IMMUTABLE` | Attempting to revise a Daily Question from a prior calendar day. |
| `409` | `RELATIONSHIP_EXISTS` | Duplicate `pairKey` already exists in `social_relationships`. |
| `409` | `PROPOSAL_EXPIRED` | Confirming a pending proposal whose `expiresAt` has elapsed. |
| `409` | `PROPOSAL_STALE` | Confirming a proposal whose optional `stateFingerprint` does not match the persisted proposal version, or whose live permissions, consent, availability, accessibility, timing, or capacity changed in the database. |
| `500` | `INTERNAL_ERROR` | Unexpected server error (never leaks stack traces or PII to UI). |

---

## 2. Conceptual Planner & Three-Stage Contracts (`src/contracts/planner.ts` Post-`T0.2`)

All five explicitly required Planner contracts (**`OrganizeRequestDTO`**, **`PlannerContextDTO`**, **`LLMDecisionDTO`**, **`OrganizationPlanDTO`**, **`EvidenceItemDTO`**) and supporting DTOs are defined below with zero arbitrary `Record<string, ...>` dictionaries.

### 2.1 `OrganizeRequestDTO` (Client -> `POST /api/planner/organize`)

| Field | Type / Allowed Values | Required | Description |
| --- | --- | --- | --- |
| `objective` | `UserSocialObjective` (see §2.2) | Yes | Senior's explicit organizational goal, optional novelty override, timeframe preference, and selection cap. |
| `excludeIds` | Array of opaque entity IDs (`0..20`) | Optional | Stateless refresh/dismissal exclusion list (never written to DB during read-only planning). |
| `neighborConnectionIds` | Array of `userId` strings (`1..4`) | Optional (used with `organize_neighbors_activity`) | Subset of `accepted` connections selected by the organizer; server enforces `403 NOT_CONNECTED` if any ID is not an active `accepted` connection. |

### 2.2 `UserSocialObjective` (Nested Inside `OrganizeRequestDTO` & `PlannerContextDTO`)

| Field | Type / Allowed Values | Required | Description |
| --- | --- | --- | --- |
| `objectiveType` | `discover_activities` \| `discover_people` \| `organize_neighbors_activity` \| `maintain_relationships` *(P1)* \| `meet_new_people_via_activity` *(P1)* | Yes | Primary social goal selected by the senior. |
| `noveltyOverride` | `familiar` \| `balanced` \| `exploratory` | Optional | Temporary per-request novelty override without altering saved profile setting. |
| `preferredDayGroup` | `weekday` \| `weekend` \| `any` | Optional | Optional timeframe preference (default `any`). |
| `strictTimeConstraint` | Boolean (default `false`) | Optional | When `true`, `preferredDayGroup` acts as a hard Constraint Engine filter rather than an advisory signal. |
| `maxSelections` | Integer `1..5` | Yes | Maximum number of proposals to return (default `3` for discovery, `2` for neighbor activity organization). |

### 2.3 `SocialDecisionPrinciples` (Condensed Non-Overridable Rules Supplied to LLM Organizer)

| Field | Type / Value | Description |
| --- | --- | --- |
| `respectUserAutonomy` | Constant `true` | Never push novelty when `noveltyPreference === "familiar"` unless explicitly requested. |
| `respectLowActivityPace` | Enum mirrored from profile (`low` \| `moderate` \| `active`) | When `low`, prefer calm, small-group, lower-commitment options and fewer simultaneous selections. |
| `allowOverrideTopNumericalRank` | Constant `true` | Explicitly authorizes selecting a feasible option below `engineRank: 1` when qualitatively justified by cited evidence. |
| `avoidSocialPressure` | Constant `true` | Never prioritize high-intensity or repetitive clique-only options when low-pressure balanced alternatives exist. |
| `mustCiteOnlyProvidedEvidenceIds` | Constant `true` | Closed-world grounding requirement enforced by Layer 4 Validator. |
| `noUnverifiedConfidenceClaims` | Constant `true` | Prohibits self-assessed confidence scores. |

### 2.4 `EvidenceItemDTO` (Typed Closed-World Evidence — Zero Arbitrary Dictionaries)

Every `EvidenceItemDTO` consists of `{ evidenceId, factCode, factDetail }` where `evidenceId` is an ephemeral opaque ID (`ev_01..ev_99`) and `factDetail` is a **strictly discriminated object** allowing ONLY the exact fields listed for its `factCode`:

| `factCode` | Allowed Typed Fields Inside `factDetail` (Strict Allow-List) | Server Italian Template Summary Concept |
| --- | --- | --- |
| `DAILY_QUESTION_ALIGNMENT` | `interestTag` (`InterestTag`), `daysAgo` (int `0..7`) | *"In linea con la tua risposta di oggi (o recente): [Label]"* |
| `EXPLICIT_INTEREST_MATCH` | `interestTag` (`InterestTag`) | *"Corrisponde al tuo interesse per [Label]"* |
| `GENTLE_AFFINITY_BRIDGE` | `fromInterestTag` (`InterestTag`), `toInterestTag` (`InterestTag`) | *"Una piccola novità vicina al tuo interesse per [FromLabel]"* |
| `SAME_OR_ADJACENT_NEIGHBORHOOD` | `zoneProximity` (`same_zone` \| `adjacent_zone`) | *"Nel tuo quartiere"* / *"In un quartiere vicino"* |
| `AVAILABILITY_OVERLAP` | `timeWindowCode` (`TimeWindowCode`) | *"Compatibile con la tua fascia preferita ([SlotLabel])"* |
| `ACCESSIBILITY_FIT` | `accessibilityTag` (`AccessibilityTag`) | *"Accessibilità indicata: [AccessibilityLabel]"* |
| `LOW_PRESSURE_SMALL_GROUP` | `maxParticipants` (int `2..12`) | *"Piccolo gruppo accogliente (massimo N persone)"* |
| `NEW_PEOPLE_OPPORTUNITY` | `newPeopleCount` (int `>= 1`) | *"Opportunità di incontrare nuove persone del quartiere"* |
| `FAMILIAR_FACE_PRESENT` | `familiarConnectionsCount` (int `>= 1`) | *"Partecipa anche una persona che già conosci"* (never names unconsented user) |
| `MUTUAL_CONNECTION_BRIDGE` | `mutualConnectionsCount` (int `>= 1`) | *"N conoscenza/e in comune"* (never names intermediary) |
| `CO_ATTENDANCE_HISTORY` | `sharedPastEventsCount` (int `>= 1`) | *"Avete partecipato in passato a un evento simile"* (never calls them friends) |
| `GROUP_SLOT_COMPATIBILITY` | `confirmedCompatibleCount` (int), `unknownAvailabilityCount` (int), `totalGroupSize` (int), `timeWindowCode` (`TimeWindowCode`) | *"Orario compatibile con X su Y persone (Z da confermare)"* |
| `GROUP_SHARED_AFFINITY` | `sharedInterestTag` (`InterestTag`), `consentedMemberCount` (int) | *"Buona affinità con gli interessi condivisi del gruppo ([Label])"* |
| `RELATIONSHIP_MAINTENANCE_DUE` | `daysBucket` (`over_21_days` \| `over_45_days`) | *"Un'occasione semplice per rivedervi con calma"* (never implies stopped communication) |

### 2.5 `CandidateOption` (Typed Feasible Option Inside `PlannerContextDTO`)

| Field | Type / Allowed Values | Required | Description |
| --- | --- | --- | --- |
| `optionToken` | Opaque string (`opt_1`..`opt_8`) | Yes | Ephemeral per-request token mapped server-side in `PseudonymMap`. |
| `optionType` | `existing_event` \| `discoverable_person` \| `neighbor_activity_bundle` | Yes | Discriminator for `optionSignals`. |
| `categoryTag` | `InterestTag` | Optional (required for event/bundle) | Primary controlled activity category. |
| `noveltyBucket` | `familiar` \| `stretch` | Yes | Analytical familiarity classification. |
| `engineScore` | Number `[0.00..1.00]` | Yes | Advisory heuristic score only (NOT a scientific well-being measure). |
| `engineRank` | Integer `1..N` | Yes | 1-based advisory rank within this candidate pool. |
| `timeWindowCode` | `TimeWindowCode` | Optional (required for event/bundle) | Coarse day/time slot enum. |
| `zoneProximity` | `same_zone` \| `adjacent_zone` \| `other_zone` | Yes | Coarse relative geographic proximity (never GPS coordinates). |
| `optionSignals` | **Strictly Typed Discriminated Structure** (see below) | Yes | Replaces untyped `aggregateSignals` map completely. |
| `evidence` | Array of `EvidenceItemDTO` (`>= 1` item) | Yes | Closed-world factual evidence allowed for citation on this option. |

**Strictly Typed `optionSignals` by `optionType`:**
- `existing_event`: `{ spotsRemaining (int), maxParticipants (int), totalJoinedCount (int), newPeopleCount (int), familiarConnectionsCount (int), accessibilityTags (AccessibilityTag[]), hasDailyQuestionMatch (bool) }`.
- `discoverable_person`: `{ sharedInterestTags (InterestTag[]), affineInterestTags (InterestTag[]), overlappingSlotCount (int), mutualConnectionsCount (int), sharedPastEventsCount (int), ageRangeCode (60-69 | 70-79 | 80+) }`.
- `neighbor_activity_bundle`: `{ invitedCount (int), totalGroupSize (int), confirmedSlotCompatibleCount (int), unknownAvailabilityCount (int), consentedInterestCount (int), sharedInterestTags (InterestTag[]), accessibilityTags (AccessibilityTag[]), createsNewEvent (bool), hasQuietConnectionIncluded (bool) }`.

### 2.6 `PlannerContextDTO` (Stage 1 — Outbound Context Permitted to Cross to LLM)

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `contextId` | Ephemeral opaque string (`ctx_...`) | Yes | Correlation token for this single request. |
| `objective` | `UserSocialObjective` | Yes | Senior's explicit organizational goal and parameters. |
| `principles` | `SocialDecisionPrinciples` | Yes | Condensed social decision guardrails. |
| `userProfileSummary` | `{ noveltyPreference, socialActivityPace, dataSufficiency (sufficient \| limited \| cold_start), recentDeclineCount (int), topInterests: [{ tag, weight, boostedByDailyQuestion }], recentActivityCategories: [{ tag, count }] }` | Yes | Minimized non-PII summary of session user ONLY. Zero names, emails, addresses, GPS coordinates, or DB IDs. |
| `feasibleOptions` | Array of `CandidateOption` (`1..8` items) | Yes | Meaningfully distinct feasible options verified by Constraint Engine. |

### 2.7 `ServerPlanningEnvelope` (Server-Only Memory Structure — NEVER Sent to LLM)

| Field | Type | Description |
| --- | --- | --- |
| `envelopeId` | String | Matches `plannerContext.contextId`. |
| `sessionUserId` | String | Authenticated senior DB ID. |
| `createdAt` | ISO-8601 UTC | Generation timestamp. |
| `expiresAt` | ISO-8601 UTC | Proposal staleness expiry (`createdAt + 15 minutes`). |
| `stateFingerprint` | SHA-256 hex digest | Deterministic fingerprint of candidate live capacities, start times, consent flags, and user preference revision. |
| `plannerContext` | `PlannerContextDTO` | The ONLY sub-object permitted to leave the server. |
| `pseudonymMap` | Map `optionToken -> ServerHydrationTarget` | Holds real DB `eventId`, `targetUserId`, authorized `suggestedParticipants[]`, canonical `venueId`, server-resolved public `venueName`, `locationLabel`, `publicLatitude`, `publicLongitude`, concrete ISO `startsAt`/`endsAt`, `timeWindowCode`, server-only `participantRevalidationSnapshots[]`, and full server-owned `EvidenceItemDTO` lookup table. |

### 2.8 `LLMDecisionDTO` (Stage 2 — Strict Closed-World Output From LLM OR Fallback)

| Field | Type / Allowed Values | Required | Validation Rule |
| --- | --- | --- | --- |
| `overallBalanceGoal` | `MAINTAIN_RELATIONSHIPS` \| `EXPAND_SOCIAL_CIRCLE` \| `GENTLE_NOVELTY` \| `GROUP_HARMONY` \| `COMFORT_AND_FAMILIARITY` \| `COLD_START_WELCOMING` | Yes | Must be valid enum; zero unknown keys allowed. |
| `selections` | Array (`1..maxSelections`) | Yes | Non-empty; unique `optionToken` per item. |
| `selections[].optionToken` | String | Yes | MUST exist in `plannerContext.feasibleOptions`. |
| `selections[].citedEvidenceIds` | Array of Strings (`1..3`) | Yes | Unique IDs; EVERY ID MUST exist in that exact option's `evidence[]`. |
| `selections[].balanceGoal` | `BalanceGoalCode` enum | Yes | MUST pass Layer 4 Rationale-to-Evidence Coherence Matrix (`LLM_ORGANIZER.md` §4.2). |
| `selections[].overrideTopRankReason` | `NONE_TOP_RANK` \| `DAILY_QUESTION_PRIORITY` \| `BETTER_NOVELTY_BALANCE` \| `AVOID_ROUTINE_CLIQUE` \| `STRONGER_GROUP_HARMONY` \| `RELATIONSHIP_CONTINUITY_PRIORITY` \| `LOWER_SOCIAL_PRESSURE_FIT` | Yes | MUST pass Layer 4 Rationale-to-Evidence Coherence Matrix (`LLM_ORGANIZER.md` §4.1). |

> **Deliberately Omitted:** `confidence` is **prohibited** from `LLMDecisionDTO` (unverified model self-assessment). Free-form factual prose is also **prohibited**.

### 2.9 `OrganizationPlanDTO` (Stage 3 — Validated & Hydrated Response Returned to UI)

| Field | Type / Allowed Values | Required | Description |
| --- | --- | --- | --- |
| `status` | `proposals_ready` \| `no_feasible_options` | Yes | Separates normal proposals from empty-state short-circuit. |
| `objectiveType` | `UserSocialObjective.objectiveType` | Yes | Echoes requested organizational goal. |
| `decisionSource` | `llm_organizer` \| `deterministic_fallback` \| `not_applicable_empty` | Yes | Transparent provenance indicator (never disguised). |
| `fallbackReasonCode` | `PROVIDER_UNCONFIGURED` \| `PROVIDER_TIMEOUT` \| `PROVIDER_ERROR` \| `VALIDATION_REJECTED` | Optional (ONLY when `deterministic_fallback`) | Non-sensitive operational diagnostic code. |
| `emptyReasonCode` | `NO_UPCOMING_EVENTS` \| `NO_DISCOVERABLE_PEOPLE` \| `NO_CONSENTED_NEIGHBORS` \| `NO_COMPATIBLE_TIME_SLOTS` \| `CONSTRAINTS_TOO_NARROW` | Optional (ONLY when `no_feasible_options`) | Truthful reason for empty state. |
| `adaptedFromDailyQuestion` | Boolean | Yes | `true` if any selected proposal cites `DAILY_QUESTION_ALIGNMENT`. |
| `dataSufficiency` | `sufficient` \| `limited` \| `cold_start` | Yes | Factual data-coverage indicator (NOT fake model confidence). |
| `generatedAt` | ISO-8601 UTC | Yes | Generation timestamp. |
| `proposalExpiresAt` | ISO-8601 UTC | Yes | Client staleness hint (`generatedAt + 15 min`). |
| `stateFingerprint` | String | Yes | Token forwarded on confirmation for staleness verification. |
| `overallStrategyIt` | Plain Italian string | Yes | Rendered deterministically by Layer 4 templates from `overallBalanceGoal` (or calm empty-state template). |
| `proposals` | Array of `HydratedProposalDTO` (`0..maxSelections`) | Yes | Each proposal carries `proposalId`, `proposalType` (`existing_event` \| `discoverable_person` \| `neighbor_activity_draft`), `engineRank`, `noveltyBucket`, `balanceGoal`, `overrideTopRankReason`, `reasonsIt[]` (server-rendered from `citedEvidenceIds`), `requiresConfirmationAction` (`join_event` \| `request_connection` \| `create_and_invite_event`), and strictly ONE hydrated authorized payload (`event` [`EventSummaryDTO`, including canonical `venueId` and server-resolved public map coordinates], `person` [`DiscoverablePersonDTO`], or `activityDraft` with `title`, `description`, `categoryTag`, `venueId`, `neighborhood`, `venueName`, `locationLabel`, `publicLatitude`, `publicLongitude`, `startsAt`, `endsAt`, `maxParticipants`, `accessibilityTags`, `suggestedParticipants[]`, `availabilitySummaryIt`). |

### 2.10 Stage 4 — Explicit AI Proposal Confirmation & Persistence Contracts (`POST /api/planner/proposals/:proposalId/confirm`)

Vicini preserves all three social expansion strategies (**maintaining existing relationships**, **discovering new people through existing interests**, and **discovering compatible new hobbies and social opportunities**). Direct group invitations remain restricted to `accepted` connections for P0, while public event discovery and independent connection requests remain available.

To ensure authoritative server-side resolution, user-bound ownership, expiration enforcement, execution-time revalidation, and atomic idempotency while preserving **zero LLM mutation authority**:

- **`ConfirmProposalBody`** (`POST /api/planner/proposals/:proposalId/confirm` JSON body): `{ stateFingerprint?: string }` (strict — rejects any client-supplied event, target user, venue, coordinate, or invitee overrides). When supplied, `stateFingerprint` compares the proposal version presented to the user against the persisted proposal version (`409 PROPOSAL_STALE` on mismatch).
- **`ConfirmProposalRequest`** (service input): `{ proposalId: string, stateFingerprint?: string }`.
- **`ConfirmProposalResponse`** (uniform `200 OK`, discriminated on `action`):
  - Common fields: `proposalId`, `status: "confirmed"`, `confirmedAt` (ISO-8601 UTC), `idempotentReplay` (boolean).
  - `action: "join_event"` → `participation: EventParticipationResponse`.
  - `action: "request_connection"` → `connectionRequest: RequestConnectionResponse` (`status: "pending"`; target accepts independently).
  - `action: "create_and_invite_event"` → `createdEvent: CreateEventResponse` (organizer joined only) + `invitations: EventInvitationDTO[]` (all created with `status: "pending"`; invitees independently accept/decline via `POST /api/invitations/:id/respond`).
- **`PersistableProposalRecord` & `PlannerProposalService`** (implemented by Developer 2 in `src/services/**` + `src/db/**`, invoked by Developer 1's planner HTTP routes):
  - `savePendingProposals(records)`: called by `POST /api/planner/organize` after Layer 4 hydration to store non-binding TTL snapshots in `planner_proposals` bound to `ownerUserId` (zero mutations to domain tables `events`, `event_participations`, `event_invitations`, or `social_relationships`).
  - `confirmProposal(sessionUserId, request)`: runs inside a single `BEGIN IMMEDIATE` transaction enforcing:
    1. Proposal existence (`404 RESOURCE_NOT_FOUND`) and ownership (`proposal.ownerUserId === sessionUserId`, else `403 FORBIDDEN_OWNERSHIP`).
    2. **Repeated and concurrent idempotency:** if already `confirmed`, returns the exact persisted authoritative outcome (`200 OK`, `idempotentReplay: true`) without duplicating events, invitations, relationships, or participation records.
    3. **Expiration:** rejects pending proposals past `expiresAt` (`409 PROPOSAL_EXPIRED`).
    4. **Optional version comparison:** if `stateFingerprint` is provided and mismatches the persisted proposal version, returns `409 PROPOSAL_STALE`.
    5. **Live DB execution-time revalidation (always runs regardless of `stateFingerprint`):** revalidates permissions, consent (`discoverable`, `accepted` connections, `allowGroupPlanningInterests`, `allowGroupPlanningAvailability`), availability (`user_availabilities` vs `timeWindowCode`), accessibility (`requiresStepFreeAccess` vs `senza_barriere`), canonical public `venueId` (`400 INVALID_VENUE`), event timing (`startsAt > now`), and capacity before atomically committing domain writes and marking the proposal `confirmed`.

---

## 3. Shared Event & Map DTO Shapes (`EventSummaryDTO` & `EventDetailDTO`)

Shared across **Interactive Event Map**, **Accessible List View**, **Home**, and **Mode B AI Proposals** so participation state is always 100% consistent:

| Field | Present In | Type / Constraints | Description |
| --- | --- | --- | --- |
| `id`, `title`, `categoryTag`, `secondaryTags` | Summary & Detail | String, `InterestTag`, `InterestTag[]` | Core identity & category icon mapping for map markers. |
| `venueId`, `neighborhood`, `venueName`, `locationLabel` | Summary & Detail | `PublicVenueId`, `Neighborhood`, String, String | Canonical public venue ID and server-resolved civic/community venue display (never a private residence). |
| `publicLatitude`, `publicLongitude` | Summary & Detail | Number (`[-90, 90]`, `[-180, 180]`) | Server-resolved public meeting-point WGS84 coordinates preserved in read DTOs for Interactive Event Map markers. |
| `startsAt`, `endsAt` | Summary & Detail | ISO-8601 UTC | Event schedule displayed in `Europe/Rome` local time on UI. |
| `maxParticipants`, `participantCount`, `spotsRemaining` | Summary & Detail | Integers (`spotsRemaining >= 0`) | Live server-computed capacity availability. |
| `viewerStatus` | Summary & Detail | `none` \| `joined` \| `invited` \| `organizer` | Current session user's participation state (drives map preview & list buttons). |
| `accessibilityTags` | Summary & Detail | `AccessibilityTag[]` | Plain-Italian accessibility badges. |
| `description`, `organizerDisplayName`, `visibleParticipants[]` | Detail only | String, String, Array of `{ userId, displayName }` | Full event detail; `visibleParticipants` includes ONLY attendees with `showInEventLists === true`. |

---

## 4. HTTP / JSON Application API Contracts

### 4.1 P0 Core Endpoints (All Validated Against Frozen `src/contracts/` Schemas)

| Endpoint | Auth | Request / Query Structure | Response `data` Structure | Validation, Side Effects & Key Errors | Implementing Owner (Backend / UI) |
| --- | --- | --- | --- | --- | --- |
| `GET /api/session` | Public | None | `{ activeUser: SessionUserDTO \| null, demoMode: boolean, demoPersonas: DemoPersonaSummaryDTO[] }` | Never `401`. Read-only. Lists synthetic demo personas so UI shows 1-tap Demo Picker when `activeUser === null`. | Dev 2 / Dev 1 |
| `POST /api/session/switch` | Public (Demo Mode) | `{ userId: string }` | `{ activeUser: SessionUserDTO }` | Verifies `userId` exists in seeded `users`. Sets HTTP-only `vicini_session` cookie. Errors: `404`, `403`. | Dev 2 / Dev 1 |
| `GET /api/users/me/profile` | Senior | None | `{ profile: UserProfileDTO, explicitInterests: InterestTag[], inferredInterests: InferredInterestDTO[], suppressedTags: InterestTag[], effectiveWeights: EffectiveWeightDTO[], availabilities: AvailabilitySlotDTO[] }` | Read-only. Dynamically computes `effectiveWeights` from explicit interests + recency-decayed Daily Question answers minus `user_interest_overrides`. Errors: `401`, `403`. | Dev 2 / Dev 1 |
| `PUT /api/users/me/profile` | Senior | `{ neighborhood?, noveltyPreference?, socialActivityPace?, requiresStepFreeAccess?, discoverable?, showInEventLists?, allowGroupPlanningInterests?, allowGroupPlanningAvailability?, bioIt?, explicitInterests?: InterestTag[] (1..8), availabilities?: AvailabilitySlotDTO[] }` | Same as `GET /api/users/me/profile` | Validates controlled enums and `1..8` explicit tags. Replaces explicit `user_interests` and `user_availabilities` without deleting `daily_question_answers` history. Errors: `400`, `401`, `403`. | Dev 2 / Dev 1 |
| `POST /api/users/me/interest-overrides` | Senior | `{ tag: InterestTag, action: "suppress" \| "promote" \| "clear_suppression" }` | `{ explicitInterests, suppressedTags, effectiveWeights }` | Implements user sovereignty over learned preferences (`suppress` -> `user_interest_overrides`). Errors: `400`, `401`, `403`. | Dev 2 / Dev 1 |
| `GET /api/daily-question/today` | Senior | Optional demo query `?dateOverride=YYYY-MM-DD` (active only when `DEMO_MODE=true`) | `{ scheduledDate, timezone, status: "pending" \| "answered" \| "skipped" \| "exhausted", question: DailyQuestionDTO \| null, selectedOptionId: string \| null, canReviseToday: boolean }` | Read-only. Server computes `Europe/Rome` local date and deterministic non-repeating selection. Errors: `400`, `401`, `403`. | Dev 2 / Dev 1 |
| `POST /api/daily-question/answer` | Senior | `{ questionId: string, scheduledDate: YYYY-MM-DD, status: "answered" \| "skipped", selectedOptionId?: string \| null, allowRevision?: boolean }` | `{ recorded: true, idempotentReplay: boolean, revisionApplied: boolean, status, affectedInterests: InterestTag[] }` | Identical replay -> `200 (idempotentReplay: true)`. Conflicting same-day with `allowRevision=false` -> `409 ALREADY_ANSWERED_TODAY`. Same-day change with `allowRevision=true` -> updates row (`revisionApplied: true`). Past date -> `409 PAST_DATE_IMMUTABLE`. Skip adds `0` weight. | Dev 2 / Dev 1 |
| `GET /api/events` | Senior | `?q=&category=&neighborhood=&dateFrom=&dateTo=&bbox=minLat,minLng,maxLat,maxLng&hasSpotsOnly=true\|false&accessibility=&scope=upcoming\|past\|mine&limit=50&offset=0` | `{ events: EventSummaryDTO[], total: number, mapDefaults: { centerLat, centerLng, zoom } }` | Read-only. Powers **both** Interactive Event Map and Accessible List View identically. Validates `bbox` coordinate bounds (`minLat < maxLat`, `minLng < maxLng`), ISO date filters, and enum values (`400 VALIDATION_ERROR`). | Dev 2 / Dev 1 |
| `GET /api/events/:id` | Senior | Path `id` | `{ event: EventDetailDTO }` | Read-only. Includes public venue coordinates & map link; participant names shown ONLY where `showInEventLists=true`. Errors: `401`, `403`, `404`. | Dev 2 / Dev 1 |
| `POST /api/events` | Senior | `{ title, description, categoryTag, secondaryTags?, venueId, startsAt, endsAt, maxParticipants, accessibilityTags, inviteConnectionIds?: string[] }` | `{ event: EventDetailDTO, invitationsCreated: number }` (`201 Created`) | **Mode A manual creation inside `BEGIN IMMEDIATE` transaction:** resolves canonical public `venueId` server-side into `neighborhood`, `venueName`, `locationLabel`, `publicLatitude`, `publicLongitude`; rejects unknown/unauthorized venues (`400 INVALID_VENUE` / `400 VALIDATION_ERROR`) and rejects arbitrary client-supplied coordinates or address labels (`.strict()`); verifies `startsAt > now`, `endsAt > startsAt`, `maxParticipants` `2..50`, and that EVERY `inviteConnectionId` is currently an `accepted` connection (`403 NOT_CONNECTED`). Newly created event immediately appears on the Event Map and List View. | Dev 2 / Dev 1 |
| `POST /api/events/:id/join` | Senior | `{}` | `{ eventId, status: "joined", participantCount, spotsRemaining }` | Transactional check: published, future start time, `spotsRemaining > 0`, not already joined. Auto-accepts any pending invitation for `(eventId, userId)`. Updates capacity immediately across Map, List, and AI Planner. Errors: `404`, `409 EVENT_FULL`, `409 ALREADY_JOINED`, `409 EVENT_ALREADY_STARTED`. | Dev 2 / Dev 1 |
| `POST /api/events/:id/leave` | Senior | `{}` | `{ eventId, status: "left", participantCount, spotsRemaining }` | Blocks organizer (`409 ORGANIZER_CANNOT_LEAVE`), past events (`409 EVENT_ALREADY_STARTED`), non-participants (`409 NOT_PARTICIPATING`). Frees 1 spot transactionally. | Dev 2 / Dev 1 |
| `GET /api/invitations` | Senior | `?direction=received\|sent` (default `received`) | `{ invitations: EventInvitationDTO[] }` | Read-only. Lists pending/recent invitations for authenticated senior. | Dev 2 / Dev 1 |
| `POST /api/invitations/:id/respond` | Senior | `{ action: "accept" \| "decline" }` | `{ invitationId, eventId, status: "accepted" \| "declined", participantCount?, spotsRemaining? }` | Enforces `sessionUserId === invitation.inviteeId` (`403 FORBIDDEN_OWNERSHIP`). `accept` runs transactional future-time & capacity check (`409 EVENT_FULL`) before enrolling invitee; `decline` records quietly. | Dev 2 / Dev 1 |
| `GET /api/connections` | Senior | None | `{ accepted: ConnectionSummaryDTO[], pendingSent: ConnectionSummaryDTO[], pendingReceived: ConnectionSummaryDTO[] }` | Read-only. Shows consented ties only (never event co-attendees). | Dev 2 / Dev 1 |
| `POST /api/connections/request` | Senior | `{ targetUserId: string }` | `{ relationshipId, targetUserId, status: "pending" }` (`201 Created`) | Explicit Mode A connection management only (manual discoverable-person listing `GET /api/users/discoverable` is cancelled under `DEC-20`). Verifies `targetUserId !== sessionUserId`, live `target.discoverable === true` (`403 TARGET_NOT_DISCOVERABLE`), and unique `pairKey` (`409 RELATIONSHIP_EXISTS`). | Dev 2 / Dev 1 |
| `POST /api/connections/:id/respond` | Senior | `{ action: "accept" \| "decline" }` | `{ relationshipId, status: "accepted" \| "declined" }` | Enforces `sessionUserId === relationship.addresseeId` (`403 FORBIDDEN_OWNERSHIP`) and current status `pending`. | Dev 2 / Dev 1 |
| `POST /api/planner/organize` | Senior | **`OrganizeRequestDTO`** (see §2.1) | **`OrganizationPlanDTO`** (see §2.9) | **Zero mutations to domain tables** (`events`, `event_participations`, `event_invitations`, `social_relationships`); LLM has zero DB/mutation authority. If `neighborConnectionIds` supplied, verifies all are `accepted` connections (`403 NOT_CONNECTED`). Runs Layer 5 Engine -> Layer 3 single runtime LLM -> Layer 4 Validator/Fallback/Hydrator, then calls Dev 2's `PlannerProposalService.savePendingProposals` to store non-binding TTL proposal snapshots bound to `sessionUserId`. | Dev 1 (Route + Planner) wiring Dev 2 (Engine + Proposal Store) / Dev 1 (UI) |
| `POST /api/planner/proposals/:proposalId/confirm` | Senior | **`ConfirmProposalBody`** (`{ stateFingerprint?: string }`, see §2.10) | **`ConfirmProposalResponse`** (`200 OK`, see §2.10) | Resolves authoritative proposal server-side by `proposalId`; enforces `sessionUserId` ownership (`403 FORBIDDEN_OWNERSHIP`), repeated/concurrent idempotency (`idempotentReplay: true`), expiration (`409 PROPOSAL_EXPIRED`), optional `stateFingerprint` version comparison (`409 PROPOSAL_STALE`), and always revalidates live DB permissions, consent, availability, accessibility, canonical venue (`400 INVALID_VENUE`), timing, and capacity inside `BEGIN IMMEDIATE`. Invitees receive `pending` invitations and accept independently. | Dev 1 (Thin HTTP Route) delegating to Dev 2 (`PlannerProposalService`) / Dev 1 (UI) |

### 4.2 P1 Stretch Endpoints (Specified Upfront — Implemented Only After `demo-p0-ready` Freeze)

| Endpoint | Auth | Purpose & Key Guarantees |
| --- | --- | --- |
| `POST /api/feedback` | Senior | Records explicit dismissal/decline (`{ targetType, targetId, action: "dismissed" \| "declined" }`) into `recommendation_feedback` for 14-day cooldown and repeated-decline backoff. |
| `POST /api/interactions/checkin` | Senior | Records optional voluntary interaction between `accepted` connections (`{ targetUserId, eventId? }`). |
| `GET /api/caregiver/permissions` & `PUT /api/caregiver/permissions` | Senior | Lists and updates granular boolean `caregiver_permissions` scopes for the senior's own caregiver relationship(s). |
| `DELETE /api/caregiver/relationships/:id` | Senior | Immediately revokes caregiver access (`status = 'revoked'`); subsequent caregiver reads return `403 CAREGIVER_PERMISSION_REVOKED`. |
| `GET /api/caregiver/summary/:seniorId` | Caregiver | Server-enforced read returning ONLY explicitly granted scopes, mandatory non-clinical disclaimer, `insufficient_data` (`❔`) when history `< 7 days`, zero third-party senior PII, and `UNSUPPORTED_IN_MVP` stubs for `precise_location` / `step_count`. |

---

## 5. Approved Additive Extension — Caregiver Contracts & Event-Centered Discovery Alignment (`src/contracts/caregiver.ts`, `src/contracts/planner.ts`, `DEC-20`)

Approved human-authorized contracts published atop `feat/caregiver-contracts` (`dc3826e`). All caregiver contracts in `src/contracts/caregiver.ts` are preserved intact. Per **`DEC-20`** (Mandatory Final Product Corrections), direct person-to-person matchmaking (`discover_people`, `discoverable_person`, planner `request_connection`, and the previously requested `GET /api/users/discoverable` endpoint) is retired in favor of **event-centered social discovery (`PERSON -> EVENT <- PERSON`)**:
- `UserSocialObjectiveSchema` supports optional `socialGoal: "balanced_activities" | "explore_hobbies" | "meet_new_people_via_events"` on `discover_activities` (alongside `meet_new_people_via_activity`, `organize_neighbors_activity`, and `maintain_relationships`).
- `OrganizeRequestDTOSchema` strictly rejects retired `"discover_people"` rather than silently reinterpreting it.
- Planner candidates, hydration targets, hydrated proposals, persistable records, and `POST /api/planner/proposals/:proposalId/confirm` exclusively support `"existing_event"` (`"join_event"`) and `"neighbor_activity_draft"` (`"create_and_invite_event"`).
- `VIC_INTENT_KINDS` (`organize_request`, `refine_previous`, `explain_proposals`, `app_help`, `clarification_needed`, `out_of_domain`) defines Vic's strict domain-restriction and unified voice+text conversational routing taxonomy.

### 5.1 Caregiver Permission Scopes & `ProtectedSection<T>`

Eight canonical senior-controlled boolean scopes (`CAREGIVER_PERMISSION_SCOPES`, all defaulting to `false`):
- `senior_summary`
- `connections_count`
- `upcoming_activities`
- `activity_history`
- `interests`
- `synthetic_steps`
- `recorded_activity_index`
- `synthetic_location`

Every scope in `GET /api/caregiver/summary/:seniorId` is wrapped in the discriminated union `ProtectedSection<T>`:
- `{ status: "not_shared", reasonIt: string }` — mandatory when the scope is not in `grantedScopes` (zero data leakage).
- `{ status: "insufficient_data", reasonIt: string }` — returned when the scope is granted but deterministic sufficiency rules are not met.
- `{ status: "available", data: T }` — returned only when granted and sufficient.

### 5.2 Deterministic Recorded Social Activity Indicator (`recorded_activity_index`)

- Counts **only** distinct events with explicitly confirmed attendance (`countedParticipationStatus: "attended"`).
- Enrollment (`joined`) and invitation acceptance are **never** counted as attendance.
- Uses a rolling **28-day** reference period (`windowDays: 28`) with **`Europe/Rome`** calendar boundaries.
- Requires **at least 3 distinct recorded attendance days** (`minimumRequiredDays: 3`, `distinctAttendanceDaysCount >= 3`) to return `status: "available"`; otherwise the section MUST return `status: "insufficient_data"`.
- Prohibits arbitrary `0–100` scores and any clinical, medical, or psychological inference; always carries `nonClinicalDisclaimerIt`.

### 5.3 Explicit Synthetic Source Metadata (`synthetic_steps` & `synthetic_location`)

Both `CaregiverSyntheticStepsDTOSchema` and `CaregiverSyntheticLocationDTOSchema` require `sourceMeta: SyntheticSourceMetadataSchema` with `isSynthetic: true`, `source: "synthetic_demo_fixture"`, `labelIt`, and `disclaimerIt`. `synthetic_location` is strictly limited to coarse neighborhood / canonical public civic venue references (never residential addresses or live GPS tracking).

### 5.4 Caregiver Endpoints (`GET /api/users/discoverable` Cancelled under `DEC-20`)

| Endpoint | Auth | Request / Params Schema | Response `data` Schema | Notes |
| --- | --- | --- | --- | --- |
| `GET /api/caregiver/summary/:seniorId` | Caregiver | `CaregiverSummaryParamsSchema` | `CaregiverSummaryResponseSchema` | Active relationship required (`403 CAREGIVER_PERMISSION_REVOKED` when revoked). Enforces third-party privacy wall (zero other seniors' names/IDs). |
| `PUT /api/users/me/caregiver-grants` | Senior | `UpdateCaregiverGrantsRequestSchema` (`{ caregiverUserId, relationshipStatus?, grants }`) | `UpdateCaregiverGrantsResponseSchema` (`CaregiverGrantRecordDTOSchema`) | Senior updates all 8 granular scope grants and/or revokes (`relationshipStatus: "revoked"`). Optional companion read shape: `GetCaregiverGrantsResponseSchema`. |
