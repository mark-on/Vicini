# Vicini — Conceptual Domain & Persistence Model

> **Document Role:** Canonical conceptual domain model (strictly non-executable Markdown specification — zero SQL migrations or ORM source files created prior to `T0.2` approval). Defines all entities, relationships, public venue coordinates for the Interactive Event Map, ownership, validation invariants, privacy classifications, granular consent semantics, controlled taxonomies, and synthetic demo personas.
> **Origin Notice:** Transferred from pre-event planning documentation into official repository `mark-on/Vicini` and extended with public venue map coordinates and location labels.
> **Cross-References:** Shared HTTP & Planner DTOs live in [`CONTRACTS.md`](./CONTRACTS.md); Privacy & Map Location Rules in [`PRIVACY_AND_ACCESSIBILITY.md`](./PRIVACY_AND_ACCESSIBILITY.md); Daily Question lifecycle in [`DAILY_QUESTIONS.md`](./DAILY_QUESTIONS.md); Social Graph & Engine semantics in [`SOCIAL_INTELLIGENCE_ENGINE.md`](./SOCIAL_INTELLIGENCE_ENGINE.md).

---

## 1. Privacy Classification Taxonomy

Every entity and attribute in Vicini is classified under one of five strict server-side visibility tiers:

| Classification Tag | Meaning | Permitted in Outbound `PlannerContextDTO`? |
| --- | --- | --- |
| `public_in_app` | Visible to authenticated seniors inside the app (e.g., published public events, public venue labels & public coordinates for the Interactive Event Map, controlled taxonomy catalogs). | **Only as opaque tokens, taxonomy tags, counts, and coarse zone/slot enums** (never raw DB IDs, exact venue names, or `publicLatitude`/`publicLongitude`). |
| `consented_discovery` | Visible to non-connected seniors **only** when `discoverable = true` (display name, age range, approximate neighborhood, short bio, shared interest tags). | **Never names/bios/IDs.** Only opaque token, coarse age-range code, zone proximity enum, shared tags, and bridge counts. |
| `server_only_matching` | Used exclusively by server-side Engine calculations when the user has explicitly granted the matching consent flag (`allowGroupPlanningInterests` or `allowGroupPlanningAvailability`). Never displayed raw to other users. | **Only as group-level aggregates** (`slotCompatibleCount`, `sharedInterestTags`). Never per-individual arrays or values. |
| `private_self` | Accessible only by the owning senior (or explicitly granted caregiver scope via dedicated Caregiver Service). | **Never** (except the session user's own minimized non-PII interest weights, novelty preference, and activity pace enum). |
| `prohibited_for_llm` | Strictly banned from ever leaving the server or entering any LLM prompt (emails, real names, DB UUIDs, auth tokens, caregiver links/permissions, unconsented profiles, declined/removed relationships, exact venue GPS coordinates). | **STRICTLY PROHIBITED.** |

---

## 2. Conceptual Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o| USER_PROFILES : "has profile"
    USERS ||--o{ USER_INTERESTS : "declares explicit"
    USERS ||--o{ USER_INTEREST_OVERRIDES : "corrects or suppresses"
    USERS ||--o{ USER_AVAILABILITIES : "declares preferred slots"
    USERS ||--o{ EVENTS : "organizes"
    USERS ||--o{ EVENT_PARTICIPATIONS : "participates in"
    EVENTS ||--o{ EVENT_PARTICIPATIONS : "has participants"
    EVENTS ||--o{ EVENT_INVITATIONS : "has invitations"
    USERS ||--o{ EVENT_INVITATIONS : "invites or receives"
    USERS ||--o{ SOCIAL_RELATIONSHIPS : "connects with"
    USERS ||--o{ SOCIAL_INTERACTIONS : "records voluntary check-in"
    DAILY_QUESTIONS ||--o{ DAILY_QUESTION_ANSWERS : "answered via"
    USERS ||--o{ DAILY_QUESTION_ANSWERS : "submits daily"
    USERS ||--o{ RECOMMENDATION_FEEDBACK : "dismisses or acts (P1)"
    USERS ||--o{ CAREGIVER_RELATIONSHIPS : "authorizes caregiver (P1)"
    CAREGIVER_RELATIONSHIPS ||--o{ CAREGIVER_PERMISSIONS : "grants granular scopes (P1)"
```

---

## 3. Conceptual Entities, Ownership, Constraints & Privacy

> **Identifier & Timestamp Convention:** All entity IDs are opaque prefixed strings generated server-side (`usr_...`, `evt_...`, `rel_...`, `inv_...`, `dq_...`). All point-in-time timestamps use ISO-8601 UTC; Daily Question calendar dates (`scheduledDate`) use `YYYY-MM-DD` in the user's canonical timezone (default `Europe/Rome`).

### 3.1 P0 Core Entities (11 Domain Entities + 1 Non-Binding Proposal Ledger)

| Entity | Responsibilities | Core Conceptual Fields (P0) | Future Fields (P1/P2) | Key Constraints, Uniqueness & Indexes | Owner & Privacy Tier |
| --- | --- | --- | --- | --- | --- |
| **`users`** | Account identity and role separation (`senior` vs. `caregiver`). | `id` (PK), `email` (unique), `displayName`, `role` (`senior` \| `caregiver`), `timezone` (default `Europe/Rome`), `createdAt`. | `authProviderId`, `deletedAt` (P2). | Unique `email`. Demo persona auth validates strictly against this table. | Self (`email` = `prohibited_for_llm`; `displayName` = `consented_discovery` / `public_in_app` when authorized). |
| **`user_profiles`** | Senior preferences, approximate urban area, social comfort, and **granular consent flags**. | `userId` (PK/FK -> `users`), `ageRange` (`60-69` \| `70-79` \| `80+`), `neighborhood` (controlled zone enum), `bioIt` (max 240 chars), `noveltyPreference` (`familiar` \| `balanced` \| `exploratory`), `socialActivityPace` (`low` \| `moderate` \| `active`, default `moderate`), `requiresStepFreeAccess` (bool, default `false`), `discoverable` (bool, default `false`), `showInEventLists` (bool, default `true`), `allowGroupPlanningInterests` (bool, default `false`), `allowGroupPlanningAvailability` (bool, default `false`), `updatedAt`. | `onboardingCompleted` (P1), `preferredFontScale` (P2), `highContrastMode` (P2). | **Exact home address and personal GPS coordinates are NEVER stored.** Index on `(discoverable, neighborhood)`. | Self. Consent flags & preferences = `private_self`; `ageRange`, `neighborhood`, `bioIt` = `consented_discovery`. |
| **`user_interests`** | **Explicit** user-selected interests ONLY (zero derived Daily Question rows). | `id` (PK), `userId` (FK), `tag` (controlled `InterestTag`), `updatedAt`. | `priorityOrder` (P2). | **Unique `(userId, tag)`**. Max 8 explicit tags per user. | Self (`server_only_matching` when `allowGroupPlanningInterests=true`; shared tags only in `consented_discovery`). |
| **`user_interest_overrides`** | User sovereignty over learned Daily Question inferences (explicit suppression or reset). | `id` (PK), `userId` (FK), `tag` (controlled `InterestTag`), `action` (`suppressed`), `suppressedAt` (ISO UTC), `updatedAt`. | `reasonCode` (P2). | **Unique `(userId, tag)`**. Any `daily_question_answers` row with `answeredAt <= suppressedAt` contributes `0.0` for `tag`. | Self (`private_self`; `prohibited_for_llm`). |
| **`user_availabilities`** | General weekly preferred time windows (soft preferences unless explicitly hard-filtered by user). | `id` (PK), `userId` (FK), `dayGroup` (`weekday` \| `weekend`), `timeSlot` (`morning` \| `afternoon` \| `evening`). | `blackoutDates`, `specificWeekday` (P2). | **Unique `(userId, dayGroup, timeSlot)`**. Zero declared rows = `unknown` availability (never treated as unavailable). | Self (`server_only_matching` ONLY when `allowGroupPlanningAvailability=true`; individual rows = `prohibited_for_llm`). |
| **`events`** | Public community or senior-created social activities rendered on the **Interactive Event Map**, List View, and AI Recommendations. | `id` (PK), `organizerId` (FK -> `users`), `title` (4..100 chars), `description` (10..800 chars), `categoryTag` (`InterestTag`), `secondaryTags` (0..2 tags), `venueId` (canonical `PublicVenueId`, server-resolved), `neighborhood` (derived from `venueId`), `venueName` (server-resolved public place, 3..120 chars), `locationLabel` (server-resolved Italian public meeting-point label, 3..140 chars), `publicLatitude` (server-resolved WGS84 latitude of public venue), `publicLongitude` (server-resolved WGS84 longitude of public venue), `startsAt` (ISO UTC), `endsAt` (ISO UTC), `maxParticipants` (int `2..50`), `accessibilityTags` (`AccessibilityTag[]`), `noveltyLevel` (`familiar` \| `gentle_stretch`), `status` (`published` \| `cancelled`), `createdAt`. | `recurrenceRule`, `indoorOutdoor`, `costLabel` (P2). | Check `maxParticipants >= 2`, `endsAt > startsAt`, duration `<= 12h`, canonical `venueId` resolved server-side (zero client-supplied coordinates/addresses), `publicLatitude` in `[-90, 90]`, `publicLongitude` in `[-180, 180]`. **Strictly public civic/community venues — never private residences.** Index on `(status, startsAt, neighborhood, categoryTag)` and `(status, publicLatitude, publicLongitude)` for map bounding-box queries. | Organizer (`public_in_app` for map/list rendering; exact `venueId`, `venueName`, `locationLabel`, `publicLatitude`, `publicLongitude` stay server-side until Layer 4 hydration — `prohibited_for_llm`). |
| **`event_participations`** | Transactional event attendance ledger & source of read-only `co_attendance` signals. | `id` (PK), `eventId` (FK), `userId` (FK), `status` (`joined` \| `left` \| `attended`), `joinedAt`, `updatedAt`. | `postEventNote` (P2). | **Unique `(eventId, userId)`**. Capacity enforced inside `BEGIN IMMEDIATE` transaction counting `status = 'joined'`. Organizer auto-enrolled on event creation and cannot leave without cancelling. | Self (`public_in_app` aggregate counts; names visible only if `showInEventLists=true`). |
| **`event_invitations`** | Explicit opt-in invitations created when a senior confirms an event or organizational proposal. | `id` (PK), `eventId` (FK), `inviterId` (FK), `inviteeId` (FK), `status` (`pending` \| `accepted` \| `declined`), `createdAt`, `respondedAt`. | `messageIt`, `expiresAt` (P1/P2). | **Unique `(eventId, inviteeId)`**. Inviter & invitee MUST hold an `accepted` `social_relationships` row. Only `inviteeId` may respond; `accepted` runs transactional capacity check and creates/updates `event_participations (joined)`. | Inviter & Invitee (`private_self`; `prohibited_for_llm`). |
| **`social_relationships`** | Consented social ties between seniors (**never auto-created from event co-attendance**). | `id` (PK), `pairKey` (unique canonical `min(a,b) + ":" + max(a,b)`), `requesterId` (FK), `addresseeId` (FK), `status` (`pending` \| `accepted` \| `declined` \| `removed`), `createdAt`, `updatedAt`. | `blockedByUserId` (P2). | **Unique `pairKey`** prevents duplicate bidirectional pending rows `(A->B)` and `(B->A)`. Check `requesterId != addresseeId`. Index on `(requesterId, status)` and `(addresseeId, status)`. | Both parties (`private_self`; only anonymized aggregate counts cross into `PlannerContextDTO`). |
| **`daily_questions`** | Curated, vetted, non-clinical, non-sensitive Italian editorial question catalog. | `id` (PK), `category` (`cibo_convivialita` \| `movimento_leggero` \| `cultura_intrattenimento` \| `creativita_scoperta` \| `stile_sociale`), `promptIt`, `presentationType` (`image_cards` \| `text_options`), `options` (structured array: `optionId`, `labelIt`, `imageAssetPath?`, `altTextIt`, `interestMappings[]`), `isActive`. | `locale`, `seasonTag` (P2). | Read-only editorial catalog seeded deterministically. Zero sensitive or clinical topics permitted. | System catalog (`public_in_app`). |
| **`daily_question_answers`** | Chronological record of one daily tap or skip per local calendar day. | `id` (PK), `userId` (FK), `questionId` (FK), `scheduledDate` (`YYYY-MM-DD` in user timezone), `status` (`answered` \| `skipped`), `selectedOptionId` (nullable), `previousOptionId` (nullable, audit of same-day revision), `revisionCount` (int, default `0`), `answeredAt` (ISO UTC), `revisedAt` (nullable ISO UTC). | `clientLocale` (P2). | **Unique `(userId, scheduledDate)`**. If `status='answered'`, `selectedOptionId` MUST match a valid option on `questionId`; if `status='skipped'`, `selectedOptionId` MUST be null. Only today's row may be revised when `allowRevision=true`. | Self (`private_self`; raw history = `prohibited_for_llm`, only computed tag weights/recency flags enter `PlannerContextDTO`). |
| **`planner_proposals`** | Server-owned non-binding TTL proposal snapshot & atomic confirmation idempotency ledger (`PlannerProposalService`). | `proposalId` (PK), `envelopeId`, `ownerUserId` (FK -> `users`), `objectiveType`, `proposalType`, `requiresConfirmationAction`, `stateFingerprint`, `authoritativeTargetJson`, `status` (`pending` \| `confirmed`), `createdAt` (ISO UTC), `expiresAt` (ISO UTC), `confirmedAt` (nullable ISO UTC), `resultPayloadJson` (nullable). | `cleanupPurgeAt` (P2). | Written ONLY by server-side `PlannerProposalService.savePendingProposals` after Layer 4 hydration (never by LLM; zero domain table writes until user confirms). Confirmation runs inside `BEGIN IMMEDIATE`, checking ownership, repeated/concurrent idempotency, `expiresAt`, optional `stateFingerprint`, and live DB revalidation before atomically committing domain writes + marking `confirmed`. Index on `(ownerUserId, status, expiresAt)`. | Owner (`private_self`; `prohibited_for_llm`). |

### 3.2 P1 Stretch & P2 Entities (4 Entities — Specified Upfront for Smooth Evolution)

| Entity | Tier | Responsibilities | Key Conceptual Fields | Key Constraints & Privacy |
| --- | --- | --- | --- | --- |
| **`social_interactions`** | **P1** (Optional seed rows for relationship continuity tests) | Voluntary check-ins or confirmed interactions supporting relationship maintenance without assuming offline silence. | `id` (PK), `actorUserId`, `targetUserId`, `eventId` (nullable), `interactionType` (`voluntary_checkin` \| `confirmed_invite_activity`), `occurredAt`. | Requires `accepted` connection. Drives `confirmed_interaction` & `repeated_interaction` edges. `private_self`; only coarse elapsed bucket enters `PlannerContextDTO`. |
| **`recommendation_feedback`** | **P1** | Tracks explicit user dismissals (*"Non ora"*) and proposal declines so repeated declines trigger respectful cooldowns and reduced suggestion intensity. | `id` (PK), `userId`, `targetType` (`event` \| `person` \| `neighbor_bundle`), `targetId`, `action` (`dismissed` \| `declined` \| `acted`), `createdAt`. | Enables 14-day dismissal suppression and repeated-decline backoff. Never logged automatically on read/organize. |
| **`caregiver_relationships`** | **P1** | Senior-authorized link to a trusted caregiver contact. | `id` (PK), `seniorUserId` (FK), `caregiverUserId` (FK), `relationshipLabel` (e.g., *"Figlia"*), `status` (`active` \| `revoked`), `createdAt`, `revokedAt`. | Unique `(seniorUserId, caregiverUserId)`. **Only `seniorUserId` may grant or revoke.** `prohibited_for_llm`. |
| **`caregiver_permissions`** | **P1** (P2 scopes stubbed) | Granular per-scope boolean grants enforced server-side on every caregiver read. | `id` (PK), `caregiverRelationshipId` (FK), `scope` (`activity_indicator` \| `selected_activity_summaries` \| `interest_distribution` \| `social_circle_summary` \| `approximate_neighborhood`), `granted` (bool, default `false`), `updatedAt`. *(P2 future scopes: `precise_location`, `step_count` — excluded from MVP.)* | Unique `(caregiverRelationshipId, scope)`. Caregiver read requires `relationship.status='active'` AND `scope.granted=true`. **Hard third-party privacy wall:** zero other seniors' PII ever returned. `prohibited_for_llm`. |

---

## 4. Granular Consent Semantics Summary

Vicini explicitly separates **six independent consent domains**—never conflating one with another:

| Consent Domain | Storage / Mechanism | Default (Real Users) | What It Authorizes | What It Does **NOT** Authorize |
| --- | --- | --- | --- | --- |
| **1. People Discovery** | `user_profiles.discoverable` | `false` | Appearing in *"Scopri nuove persone"* with consented display profile. | Does NOT share private schedule or allow unconsented group invites. |
| **2. Social Connection** | `social_relationships (status='accepted')` | Mutual opt-in | Viewing basic shared profile, sending/receiving direct event invitations, voluntary check-ins. | **Does NOT automatically grant access to private interests or availability for group planning.** |
| **3. Group-Planning Interests** | `user_profiles.allowGroupPlanningInterests` | `false` *(explicitly configured per synthetic persona in demo)* | Allowing the server-side Engine to include aggregated interest affinity when an `accepted` connection organizes a group activity. | Never exposes individual tag weights or dislikes to the organizer or LLM. |
| **4. Group-Planning Availability** | `user_profiles.allowGroupPlanningAvailability` | `false` *(explicitly configured per synthetic persona in demo)* | Allowing the server-side Engine to include aggregated time-slot overlap counts when an `accepted` connection organizes a group activity. | Never exposes individual busy/free schedules to the organizer or LLM. When `false`, availability is treated as `unknown`. |
| **5. Optional Map Geolocation** | Ephemeral browser permission on explicit button tap (*"Centra vicino a me"*) | Denied / Not requested until tapped | Centering the local map viewport temporarily on the user's device. | **Never** persisted in DB, never shared with other users, never sent to any LLM. |
| **6. Caregiver Access** | `caregiver_relationships` + `caregiver_permissions` | Revoked / all scopes `false` | Read-only visibility into specifically granted non-clinical summaries of the senior only. | Never grants write/action power; never leaks third-party senior data; never enters LLM context. |

---

## 5. Controlled Taxonomies & Public Neighborhood Map Centers (Canonical Reference)

| Taxonomy | Controlled Values (Plain Italian Display Labels Mapped on Server/UI) |
| --- | --- |
| **Interest / Event Category Tags (`InterestTag`, 12 tags)** | `lettura` (Lettura), `passeggiate` (Passeggiate), `cultura_musei` (Cultura e musei), `cucina_conviviale` (Cucina conviviale), `giochi_carte` (Giochi di carte e da tavolo), `giardinaggio` (Giardinaggio), `laboratorio_creativo` (Laboratori creativi), `cinema_teatro` (Cinema e teatro), `musica` (Musica), `ginnastica_dolce` (Ginnastica dolce), `caffe_chiacchiere` (Caffè e chiacchiere), `fotografia` (Fotografia). |
| **Approximate Neighborhoods (`Neighborhood`, 6 urban zones + adjacency)** | `porta_venezia` (Porta Venezia), `citta_studi` (Città Studi), `brera` (Brera), `isola` (Isola), `navigli` (Navigli), `porta_romana` (Porta Romana). Adjacent pairs pre-defined deterministically (e.g., `porta_venezia` $\leftrightarrow$ `citta_studi`, `brera`, `porta_romana`). |
| **Accessibility Tags (`AccessibilityTag`, 6 tags)** | `senza_barriere` (Senza barriere architettoniche), `posti_a_sedere` (Posti a sedere garantiti), `ritmo_calmo` (Ritmo calmo), `ambiente_silenzioso` (Ambiente tranquillo), `vicino_mezzi` (Vicino ai mezzi pubblici), `piccolo_gruppo` (Piccolo gruppo accogliente). |
| **Time Slots (`TimeWindowCode`, 6 slots)** | `weekday_morning`, `weekday_afternoon`, `weekday_evening`, `weekend_morning`, `weekend_afternoon`, `weekend_evening`. |

### Preset Public Neighborhood Centers & Community Meeting Points (No Geocoding API Required)
Used for manual neighborhood centering on the Interactive Event Map, default public coordinates during manual event creation, and Planning Engine public activity drafts (illustrative Milan public locations — strictly non-residential):

| `Neighborhood` | Default Map Center (`lat`, `lng`) | Illustrative Public Civic/Park Venues (Synthetic Seed & Presets) |
| --- | --- | --- |
| `porta_venezia` | `45.4748`, `9.2054` | Giardini Pubblici Indro Montanelli (`45.4742, 9.2008`), Centro Civico Via Melzo (`45.4730, 9.2091`), Biblioteca Venezia (`45.4754, 9.2072`) |
| `citta_studi` | `45.4781`, `9.2275` | Parco Leonardo da Vinci (`45.4785, 9.2271`), Centro Culturale Valvassori Peroni (`45.4796, 9.2361`) |
| `brera` | `45.4722`, `9.1879` | Orto Botanico di Brera (`45.4721, 9.1885`), Biblioteca Braidense / Piazzetta Brera (`45.4719, 9.1878`) |
| `isola` | `45.4883`, `9.1897` | Biblioteca degli Alberi / BAM (`45.4846, 9.1904`), Casa della Memoria (`45.4876, 9.1909`) |
| `navigli` | `45.4519`, `9.1774` | Darsena / Passeggiata Alzaia Naviglio Grande (`45.4526, 9.1783`), Parco Baden-Powell (`45.4501, 9.1712`) |
| `porta_romana` | `45.4515`, `9.2023` | Giardino della Guastalla (`45.4601, 9.1973`), Piazza Medaglie d'Oro / Centro Aggregazione (`45.4518, 9.2025`) |

---

## 6. Synthetic Demo Personas (Clearly Labeled Synthetic Seed Design)

| Synthetic Persona | Role & Age Range | Zone | Explicit Interests & Preferences | Consent Profile (Purpose in Demo & Tests) |
| --- | --- | --- | --- | --- |
| **Maria Rossi** (`usr_maria`) | `senior`, `70-79` | `porta_venezia` | `lettura`, `passeggiate`, `caffe_chiacchiere`; `noveltyPreference: balanced`, `socialActivityPace: moderate`. | Primary demo senior. Connected (`accepted`) with **Giuseppe** and **Anna**. Co-attended 2 past events with **Carlo** (NOT connected — proves co-attendance ≠ friendship). |
| **Giuseppe Bianchi** (`usr_giuseppe`) | `senior`, `70-79` | `porta_venezia` | `passeggiate`, `cultura_musei`, `caffe_chiacchiere`; `weekday_morning`, `weekend_morning`. | Connected with Maria; `allowGroupPlanningInterests: true`, `allowGroupPlanningAvailability: true`. Demonstrates group planning & independent invitation acceptance. |
| **Anna Conti** (`usr_anna`) | `senior`, `60-69` | `citta_studi` | `lettura`, `laboratorio_creativo`, `cucina_conviviale`; `weekend_morning`, `weekday_afternoon`. | Connected with Maria; `allowGroupPlanningInterests: true`, **`allowGroupPlanningAvailability: false`** (explicitly tests graceful **`unknown` availability** consent handling). |
| **Carlo Ferri** (`usr_carlo`) | `senior`, `70-79` | `brera` | `lettura`, `laboratorio_creativo`, `fotografia`; `weekday_morning`. | `discoverable: true`, NOT connected to Maria, shares 1 mutual connection (Giuseppe) and 2 past events (`co_attendance`) -> ideal *"Scopri nuove persone"* bridge candidate and organizer of `evt_ceramica_01`. |
| **Lucia Moretti** (`usr_lucia`) | `senior`, `80+` | `porta_romana` | `musica`, `caffe_chiacchiere`; `noveltyPreference: familiar`, `socialActivityPace: low`, `requiresStepFreeAccess: true`. | Tests cold-start / familiar-only / low-pace / hard step-free accessibility constraint (`senza_barriere`) and `discoverable: false` privacy exclusion when toggled. |
| **Elena Rossi** (`usr_elena_cg`) | `caregiver` | N/A | N/A (Caregiver role cannot browse senior social feeds or create events). | Authorized caregiver for Maria (P1 Stretch Caregiver Consent & Revocation demo). |
