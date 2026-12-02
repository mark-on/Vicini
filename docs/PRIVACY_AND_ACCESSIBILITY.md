# Vicini — Privacy, Security & Senior Accessibility Specification

> **Document Role:** Canonical specification of Vicini's **Privacy-by-Construction** architecture, hosted LLM outbound data manifest, **Interactive Event Map location privacy & accessibility rules**, granular consent enforcement, non-production hackathon disclosure, and **Senior-First Visual, Motor & Cognitive Accessibility** standards.
> **Origin Notice:** Transferred from pre-event planning documentation into official repository `mark-on/Vicini` and updated to include Interactive Event Map privacy and accessibility requirements.
> **Cross-References:** Data model & privacy tags live in [`DATA_MODEL.md`](./DATA_MODEL.md); Planner & API contracts in [`CONTRACTS.md`](./CONTRACTS.md); Validator & execution revalidation in [`LLM_ORGANIZER.md`](./LLM_ORGANIZER.md); Ethical principles in [`SOCIAL_PRINCIPLES.md`](./SOCIAL_PRINCIPLES.md); Caregiver & Map scopes in [`PRODUCT_SPEC.md`](./PRODUCT_SPEC.md) (§3–§4).

---

## 1. Privacy-by-Construction Architecture (Zero Reliance on Regex PII Scrubbing)

Vicini does **not** rely on fragile post-hoc regex PII detection as its primary privacy safeguard. Privacy across the Analytical Engine and LLM Social Organizer is enforced **structurally** through six interlocking guarantees (`APPROVED` in principle — `DEC-08`):

1. **Pre-Invocation Consent & Minimization Gate (Layer 5):** Constraint Engine strips unauthorized records (`discoverable = false`, unconsented group-planning attributes, non-connected users, caregiver records, removed/declined ties).
2. **Server-Only Pseudonym Map (`ServerPlanningEnvelope`):** All real database IDs, display names, public venue names, public venue coordinates (`publicLatitude`, `publicLongitude`), and concrete ISO timestamps stay strictly in ephemeral server memory (`pseudonymMap`) and never cross into Layer 3.
3. **Opaque Pseudonymous Tokens (`PlannerContextDTO`):** Every candidate crosses to the LLM strictly as an opaque token (`opt_1..opt_8`, `ev_01..ev_99`) with coarse enum attributes (`same_zone`, `weekend_morning`, `70-79`).
4. **Closed-World Output Schema (`LLMDecisionDTO`):** LLM outputs only opaque tokens and fixed rationale enum codes—zero free-form factual prose.
5. **Server-Owned Evidence Maps & Audited Italian Templates:** User-facing explanations (`reasonsIt[]`, `overallStrategyIt`) are rendered deterministically on the server from validated `citedEvidenceIds` and audited templates.
6. **Aggregate-Only Group Matching:** For neighbor/group activities, only aggregate counts (`confirmedSlotCompatibleCount`, `unknownAvailabilityCount`, `sharedInterestTags`) enter `PlannerContextDTO` or rendered explanations—never individual schedules or dislikes.

---

## 2. Hosted LLM Outbound Data Manifest (Strict Allow/Deny Boundary)

| Permitted to Leave Server (`PlannerContextDTO`) | Strictly Prohibited From Leaving Server (Ever) |
| --- | --- |
| Ephemeral per-request `contextId` (`ctx_...`) and opaque option/evidence tokens (`opt_k`, `ev_k`). | Real full names, first names, display names, or bios of any user. |
| `UserSocialObjective` enums (`discover_activities`, `organize_neighbors_activity`, `preferredDayGroup`, `maxSelections`). | Email addresses, phone numbers, home street addresses, user geolocation coordinates, or exact venue GPS coordinates (`publicLatitude`/`publicLongitude` remain server-side!). |
| Condensed `SocialDecisionPrinciples` boolean/enum rules. | Database UUIDs, primary keys, session cookies, or environment secrets. |
| Session user's own non-PII `noveltyPreference`, `socialActivityPace`, `dataSufficiency`, `recentDeclineCount`, and controlled `InterestTag` weights (`[0..1]`, `boostedByDailyQuestion`). | Any profile with `discoverable = false` (for discovery) or declined/removed relationships. |
| Candidate `optionType`, `categoryTag`, `noveltyBucket`, advisory `engineScore` / `engineRank`, coarse `timeWindowCode`, coarse relative `zoneProximity` (`same_zone \| adjacent_zone \| other_zone`). | Individual neighbor availability matrices, individual interest vectors, or individual dislikes. |
| Explicitly typed aggregate counts (`spotsRemaining`, `maxParticipants`, `newPeopleCount`, `familiarConnectionsCount`, `mutualConnectionsCount`, `sharedPastEventsCount`, `confirmedSlotCompatibleCount`, `unknownAvailabilityCount`). | Event attendee names, intermediary mutual-connection names, or third-party PII. |
| Controlled `EvidenceFactCode` enums with strictly allow-listed tag/count/bucket `factDetail` fields. | Caregiver relationships, caregiver permissions, activity indicators, raw Daily Question text/timestamps, or any clinical/health data. |

---

## 3. Interactive Event Map Location Privacy Rules (`APPROVED`)

1. **Public Civic & Community Venues Only (Server-Resolved `venueId`):** Map markers (`publicLatitude`, `publicLongitude`, `locationLabel`, `venueName`, `neighborhood`) represent **only authorized public meeting places** from the canonical public venue catalog (`PUBLIC_VENUE_PRESETS`). Event creation (`POST /api/events`) accepts **only** a canonical `venueId` and rejects arbitrary client-supplied coordinates, free-text addresses, or unknown/unauthorized venues (`400 INVALID_VENUE` / `400 VALIDATION_ERROR`). Public coordinates remain preserved in event read DTOs strictly for Interactive Event Map rendering.
2. **Zero Private Home Addresses:** Vicini never collects, persists, or renders any user's residential address. User profiles store only a coarse `neighborhood` enum.
3. **Zero Live Location of Other Users:** The map NEVER displays live locations, GPS pins, or home markers of other seniors, connections, or caregivers.
4. **Strictly Opt-In Browser Geolocation:**
   - Geolocation (`navigator.geolocation.getCurrentPosition`) is **never** triggered automatically on page load.
   - It runs **only** if the senior explicitly taps **"Centra vicino a me"** and grants browser permission.
   - Client-side coordinates obtained from optional geolocation are used ephemerally in memory solely to pan/center the local map viewport—**never persisted in SQLite, never shared with other users, and never sent to any LLM**.
   - Declining geolocation triggers zero error alerts; the manual neighborhood selector remains permanently available.

---

## 4. Granular Consent & Authorization Enforcement Matrix

| Operation | Server-Side Authorization Check | Consent & Privacy Guarantee |
| --- | --- | --- |
| **Any protected `/api/*` call** | Validates `vicini_session` cookie against `users` (`401` if absent, `403` if wrong role). Acting `userId` is **never** accepted from request body. | Prevents spoofing or cross-role access. |
| **Interactive Event Map & Event APIs (`GET /api/events`, `/join`, `/leave`, `POST /api/events`)** | Authenticated `senior` session; resolves canonical `venueId` server-side into public venue labels & coordinates (rejects unknown/unauthorized venues and arbitrary client coordinates); hides individual attendee names where `showInEventLists = false`. | Public venues only; zero private user addresses or live user positions. |
| **People Discovery (`discover_people`)** | Filters strictly to `role = 'senior'`, `discoverable = true`, `id != self`, no existing `social_relationships` row. | Re-checked at plan time AND on `POST /api/connections/request` / proposal confirmation (`403 TARGET_NOT_DISCOVERABLE` if revoked). |
| **Neighbor / Group Organization (`organize_neighbors_activity`)** | Verifies every selected neighbor holds an `accepted` connection (`403 NOT_CONNECTED`). Checks `allowGroupPlanningInterests` and `allowGroupPlanningAvailability` independently per neighbor. | **Connection ≠ automatic access to private interests/availability.** Unconsented attributes are treated as `unknown`. |
| **Confirming an AI Proposal (`POST /api/planner/proposals/:proposalId/confirm`)** | Resolves authoritative proposal server-side by `proposalId`; verifies `sessionUserId` ownership (`403 FORBIDDEN_OWNERSHIP`), repeated/concurrent idempotency, expiration (`409 PROPOSAL_EXPIRED`), optional `stateFingerprint` version comparison (`409 PROPOSAL_STALE`), and always revalidates live DB permissions, consent, availability, accessibility, canonical venue, timing, and capacity inside `BEGIN IMMEDIATE`. | Zero domain-table writes occur prior to explicit click *"Conferma"*. Every invited neighbor receives a `pending` invitation and accepts or declines independently. |
| **Caregiver Read (`GET /api/caregiver/summary/:seniorId`, P1)** | Verifies `relationship.status = 'active'` AND filters fields strictly to `caregiver_permissions.granted = true`. | Immediate revocation (`403 CAREGIVER_PERMISSION_REVOKED`). **Third-party privacy wall:** zero names/profiles of other seniors ever returned. |

---

## 5. Mandatory Hackathon Safeguards vs. Production-Only Security (Honest Disclosure)

| Protection | Mandatory in Dec 2 Hackathon Prototype? | Explicitly Production-Only (Horizon B) |
| --- | --- | --- |
| Data minimization (age range + approximate zone; public event venues only; zero clinical questions) | **YES — Mandatory** | Automated GDPR retention & right-to-erasure pipelines |
| Server-side session role/ownership checks & transactional capacity | **YES — Mandatory** | Passwordless/OAuth2/SPID-CIE auth, MFA, rate-limiting WAF |
| Pseudonymized zero-PII `PlannerContextDTO` + closed-world validator | **YES — Mandatory** | Formal third-party security audit & signed LLM DPA |
| Granular consent flags (`discoverable`, group-planning flags, opt-in geolocation, P1 caregiver scopes) | **YES — Mandatory** | Legal power-of-attorney verification & immutable audit logs |
| Explicit human confirmation gate + execution-time revalidation | **YES — Mandatory** | Cryptographic action-confirmation tokens |
| Non-clinical activity indicator disclaimer & `❔` insufficient-data state | **YES — Mandatory** | Independent ethics board & longitudinal user study |
| HTTPS/TLS termination, DB encryption-at-rest, secret vaults, pen-testing | **No (localhost demo only — explicitly disclosed)** | **YES — Mandatory prior to any real user data** |

---

## 6. Senior-First Visual, Motor & Cognitive Accessibility Standards (`APPROVED`)

### 6.1 Visual & Motor Requirements
- **Readable Typography:** Minimum **`18px` (`1.125rem`)** body text across the entire app; `22px–30px` headings; line-height `>= 1.5`; clean sans-serif font; zero tiny `12px` captions.
- **High Contrast:** Warm off-white background (`#FAF9F6` / `#FFFFFF`), deep charcoal body text (`#1A1A1A`, contrast `> 14:1`), primary action buttons (`#1B5E4A` deep emerald or `#1D4ED8` royal blue with `#FFFFFF` text, **WCAG AAA `>= 7:1` target**, strict `>= 4.5:1` floor). Never rely on color alone—always pair icons with visible Italian text labels.
- **Generous Touch Targets:** Every button, link, toggle, and input **`>= 48x48px`** (Daily Question cards **`>= 72px` tall**; map marker hit targets **`>= 44–48px`**) with **`>= 12px` spacing**.
- **Simple, Predictable Navigation:** Maximum **4–5 top-level navigation items** with visible icons AND Italian labels (*Home*, *Eventi*, *Scopri*, *Organizza*, *Profilo*).
- **Full Keyboard & Assistive Access:** Visible high-contrast focus outlines (`>= 3px solid`), semantic landmarks, `<label>` associations, descriptive Italian `alt` text on Daily Question illustrations, and ARIA live announcements.

### 6.2 Interactive Event Map Accessibility Standards
- **Prominent Map / List Toggle:** **`Vista Mappa`** | **`Vista Elenco`** rendered as large `>=48px` high-contrast buttons directly above the event area so keyboard-only, screen-reader, or low-vision users never depend on map dragging or pinch-zooming.
- **Accessible Category Markers:** Custom `L.divIcon` markers pair distinct high-contrast category icons with readable Italian tooltips/ARIA labels (e.g., *"Passeggiata ai Giardini — Sabato 10:00 — 4 posti disponibili"*).
- **Large Zoom & Neighborhood Controls:** Large, clearly labeled **`+` / `-`** zoom buttons and a plain-Italian neighborhood selector alongside optional **"Centra vicino a me"**.
- **Uncluttered Preview Card:** Clicking a marker displays an accessible preview card (title, date/time, public venue, spots remaining, accessibility tags, primary **"Partecipa"** button, **"Vedi dettagli"** link, and large **"Chiudi"** button) without cramped tiny Leaflet default popups.
- **Automatic Offline / Tile-Error Fallback:** If map tiles fail to load, the UI calmly displays *"Mappa non disponibile al momento: ecco l'elenco completo degli eventi"* and renders the full Accessible List View automatically.
- **Mandatory Attribution:** Clearly visible `© OpenStreetMap contributors` attribution whenever map tiles are rendered.

### 6.3 Cognitive Accessibility & Plain Italian (*Linguaggio Chiaro*)
- **Zero English Jargon:** Use plain Italian (*"Home"*, *"Eventi"*, *"Vista Mappa"*, *"Vista Elenco"*, *"Proposte per te"*, *"Perché questa proposta"*, *"Modalità guidata locale"*).
- **Low Cognitive Load:** Show 2–3 proposals at once; 1 primary action per card; calm scannable copy; zero streaks, urgency counters, or guilt language.
- **Non-Ambiguous Confirmation & Error Recovery:** Two-step confirmation dialogs (`[Conferma]` / `[Torna indietro]`) before publishing events, leaving events, sending invites, or revoking access; same-day *"Cambia risposta di oggi"* on the Daily Question.

### 6.4 Cognitive Accessibility Review Checklist (Optional Team Review Reference)
Before `IC-1` integration freeze, the team should verify every core screen (including the Event Map & List fallback) against these 8 checks:
1. Is the purpose of the screen clear within **5 seconds** without verbal explanation?
2. Is every button label a concrete, reassuring Italian verb?
3. Are Daily Question illustrations and Map category icons immediately recognizable and paired with text?
4. Can every event be discovered and joined identically via **Vista Elenco** without using the map?
5. Are AI explanations (*"Perché questa proposta"*) honest, clear, and free of patronizing or stereotypical phrasing?
6. Is it unmistakable that an organizational draft creates **zero** events/invites until **"Conferma"** is clicked?
7. Are privacy, consent, and optional geolocation controls explained in plain everyday Italian?
8. Is there zero clinical, diagnostic, or pressuring wording anywhere?
