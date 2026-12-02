# Vicini — Bootstrap & Shared Contracts Handoff (`T0.2` / `IC-0`)

> **Status:** `IC-0 CONTRACT ALIGNMENT COMPLETE — READY FOR FINAL REVIEW` — Shared contracts in `src/contracts/` have been aligned with Codex Astra's technical review and explicit approval from both human developers (`DEC-19`). Pending final human merge of `feat/bootstrap-contracts` into `main` to establish baseline `<B0>` (per [`../AGENTS.md`](../AGENTS.md) §5 & §6).

---

## 1. Git Reference

- **Branch:** `feat/bootstrap-contracts`
- **Base `main` SHA:** `e94737c` (`docs: import pre-event agent collaboration protocol`)
- **Migrated Planning Docs Commit SHA:** `d24950d` (`docs: add migrated planning documentation`)
- **Initial Foundation & Contracts Commit SHA:** `f94047d` (`feat(bootstrap): initialize foundation and shared contracts`)
- **Initial Handoff Commit SHA:** `a524599` (`docs(handoff): add bootstrap handoff for Codex and human review`)
- **IC-0 Final Contract Alignment:** Latest commit on `feat/bootstrap-contracts` (see Git log on `origin/feat/bootstrap-contracts`).

To inspect from Developer 2's machine without affecting active local branches:

```bash
git fetch origin
git log --oneline main..origin/feat/bootstrap-contracts
git diff a524599..origin/feat/bootstrap-contracts
```

To verify locally on Developer 2's machine (`IC-0` gate):

```bash
git fetch origin
git checkout -B verify/bootstrap origin/feat/bootstrap-contracts
npm ci
npm run typecheck
npm run lint
npm test
npm run build -- --webpack
```

---

## 2. Verified Runtime, Locked Stack & Build Compatibility

Verified across both developer machines (`package.json` and `package-lock.json` remain unchanged — **zero dependency downgrades**):

- **Developer 1 host (`Node v24.21.0`, `npm 12.2.3`, Linux):** `npm run typecheck`, `npm run lint`, `npm test`, default Turbopack build (`npm run build`), and Webpack build (`npm run build -- --webpack`) verified.
- **Developer 2 host (Codex Astra verification on `a524599`):** `npm ci`, `npm run typecheck`, `npm run lint`, all contract tests, persistent SQLite operations, and Webpack production build (`npm run build -- --webpack`) passed. **Note:** Default Turbopack build (`npm run build`) encountered a local port-binding issue on Developer 2's machine and therefore is **not** claimed to pass on both machines. Use **`npm run build -- --webpack`** as the verified cross-machine production build workaround (no redundant script added to `package.json`).

| Package / Tool | Version Range in `package.json` | Verification Notes |
| --- | --- | --- |
| `next` | `^16.4.6` | App Router; `serverExternalPackages: ["better-sqlite3"]` configured in `next.config.ts`. Use `npm run build -- --webpack` where Turbopack hits local port-binding limits. |
| `react` / `react-dom` | `^19.3.1` | Clean peer match with Next 16, `lucide-react`, and `react-leaflet@5`. |
| `typescript` | `^6.0.3` | Pinned to 6.x (TS 7.0 is not yet supported by `typescript-eslint` inside `eslint-config-next`). `strict: true`, `noUncheckedIndexedAccess: true`. |
| `tailwindcss` / `@tailwindcss/postcss` | `^4.3.5` | Configured via `postcss.config.mjs` and `src/app/globals.css`. |
| `zod` | `^4.6.7` | Strict schemas (`.strict()`, discriminated unions, `superRefine`) across all contracts; supports `z.toJSONSchema()` for LLM structured output. |
| `vitest` | `^5.1.2` | Configured via `vitest.config.mts` with `@/*` path alias (`src/*`). |
| `leaflet` / `@types/leaflet` / `react-leaflet` | `^1.9.4` / `^1.9.23` / `^5.0.0` | Clean React 19 peer match (`DEC-18`). Load map strictly client-side via `next/dynamic({ ssr: false })`. |
| `drizzle-orm` / `drizzle-kit` | `^0.45.4` / `^0.31.11` | Installed & locked for Developer 2 (`src/db/`). |
| `better-sqlite3` / `@types/better-sqlite3` | `^13.2.0` / `^9.6.0` | Verified natively (`:memory:` and persistent SQLite operations) on both Developer 1 and Developer 2 hosts. |
| `tsx` | `^4.23.15` | Pre-installed for `npm run db:seed` and `npm run demo:reset`. |
| `eslint` / `eslint-config-next` | `^9.39.5` / `^16.4.6` | Zero peer-resolution warnings; flat config in `eslint.config.mjs`. |

---

## 3. Available Scripts (`package.json`)

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Next.js local dev server (`http://localhost:3000`). |
| `npm run build` | Default Next.js Turbopack production build (`next build`). Verified on Developer 1's host only. |
| `npm run build -- --webpack` | **Verified cross-machine Webpack production build workaround** (`next build --webpack`). |
| `npm run start` | Run built production server. |
| `npm run typecheck` | Strict TypeScript type checking (`tsc --noEmit`). |
| `npm run lint` | ESLint check across the repository. |
| `npm test` | Run Vitest suite once (`vitest run`). |
| `npm run test:watch` | Run Vitest in watch mode. |
| `npm run db:push` | Pre-wired for Developer 2 (`drizzle-kit push`). |
| `npm run db:seed` | Pre-wired for Developer 2 (`tsx scripts/seed.ts`). |
| `npm run demo:reset` | Pre-wired for Developer 2 (`tsx scripts/demo-reset.ts`). |

---

## 4. Shared Contracts & IC-0 Alignment Summary (`src/contracts/`)

All modules are re-exported from [`src/contracts/index.ts`](../src/contracts/index.ts) and verified by [`tests/contracts/contracts.test.ts`](../tests/contracts/contracts.test.ts):

- [`src/contracts/taxonomy.ts`](../src/contracts/taxonomy.ts) — `InterestTag` (12), `Neighborhood` (6) + adjacency + default map centers, canonical `PUBLIC_VENUE_IDS` / `PublicVenueIdSchema` / `PUBLIC_VENUE_PRESETS` (13 public civic/park venues, zero private addresses) + `PUBLIC_VENUE_BY_ID` & `getPublicVenueById(venueId)` server-side resolver, `AccessibilityTag` (6), `DayGroup`, `TimeSlot`, `TimeWindowCode` (6), `AgeRange`, `NoveltyPreference`, `SocialActivityPace`, `UserRole`, `ZoneProximity`, ISO date/timestamp and WGS84 schemas.
- [`src/contracts/errors.ts`](../src/contracts/errors.ts) — All 20 canonical `ApiErrorCode`s (including `INVALID_VENUE` `400` and `PROPOSAL_EXPIRED` `409`), HTTP status mapping (`API_ERROR_HTTP_STATUS`), uniform `ApiSuccessEnvelope` / `ApiErrorEnvelope` schemas, and `okEnvelope` / `errorEnvelope` helpers.
- [`src/contracts/modules.ts`](../src/contracts/modules.ts) — `MODULE_RESPONSIBILITIES` registry documenting Layers `0..6`, exact path ownership (including `POST /api/planner/proposals/:proposalId/confirm` for Dev 1 and `planner_proposals` + `PlannerProposalService` for Dev 2), allowed dependencies, and hard boundaries.
- [`src/contracts/session.ts`](../src/contracts/session.ts) — `SessionUserDTO`, `DemoPersonaSummaryDTO`, `GetSessionResponse`, `SwitchSessionRequest/Response`.
- [`src/contracts/profile.ts`](../src/contracts/profile.ts) — `UserProfileDTO` (with granular consent flags), `AvailabilitySlotDTO`, `InferredInterestDTO`, `EffectiveWeightDTO`, `GetProfileResponse`, `UpdateProfileRequest`, `InterestOverrideRequest/Response`.
- [`src/contracts/daily-question.ts`](../src/contracts/daily-question.ts) — `DailyQuestionDTO`, `DailyQuestionOptionDTO`, `DailyQuestionTodayQuery/Response`, `DailyQuestionAnswerRequest/Response` (enforcing `answered` requires `selectedOptionId` and `skipped` forbids it).
- [`src/contracts/events.ts`](../src/contracts/events.ts) — `EventSummaryDTO` & `EventDetailDTO` (with canonical `venueId` plus server-resolved `neighborhood`, `venueName`, `locationLabel`, `publicLatitude`, `publicLongitude` preserved for Interactive Event Map rendering), `EventMapDefaultsDTO`, `EventBbox` + `EventBboxQueryStringSchema`, `EventListQuery/Response`, `CreateEventRequest` (accepts canonical `venueId` ONLY; `.strict()` rejects client-supplied coordinates/labels/neighborhood/`sourceStateFingerprint`), `CreateEventResponse`, `EventParticipationResponse`.
- [`src/contracts/social.ts`](../src/contracts/social.ts) — `EventInvitationDTO`, `InvitationsListQuery/Response`, `RespondInvitationRequest/Response`, `ConnectionSummaryDTO`, `ConnectionsListResponse`, `RequestConnectionRequest/Response`, `RespondConnectionRequest/Response`, `DiscoverablePersonDTO`.
- [`src/contracts/planner.ts`](../src/contracts/planner.ts) — `OrganizeRequestDTO`, `UserSocialObjective`, `SocialDecisionPrinciples`, discriminated `EvidenceItemDTO` (14 `factCode`s), discriminated `CandidateOption` with typed `optionSignals`, `PlannerContextDTO` (outbound pseudonymized payload), `ServerPlanningEnvelope` & `ServerHydrationTarget` (server-only, with `venueId`, `timeWindowCode`, and `ParticipantRevalidationSnapshot` on neighbor drafts), `LLMDecisionDTO` (strict closed-world, zero `confidence`), `OrganizationPlanDTO` & `HydratedProposalDTO`, plus Stage 4 confirmation & persistence contracts (`ConfirmProposalBody`, `ConfirmProposalRequest`, `ConfirmProposalResponse`, `PersistableProposalTarget`, `PersistableProposalRecord`, and `PlannerProposalService`).
- [`src/contracts/examples.ts`](../src/contracts/examples.ts) — End-to-end synthetic Italian examples (Maria, Giuseppe, Anna, Carlo, Lucia), including confirmation & persistable proposal fixtures validated by Zod.

### Architectural & Product Invariants Preserved
- **Three Social Expansion Strategies Preserved:** Maintaining existing relationships, discovering new people through existing interests, and discovering compatible new hobbies/social opportunities. Direct group invitations remain restricted to `accepted` connections for P0, while public event discovery and independent connection requests remain available.
- **Single Runtime External LLM:** Vicini invokes **exactly one external runtime LLM** through **one server-side API key** (backed by deterministic fallback). **Gemini and Codex are development agents, not separate runtime LLMs.**
- **Confirmation Safety Guarantees:** Optional `stateFingerprint` compares the presented proposal version against the persisted proposal version; confirmation **always** revalidates live DB permissions, consent, availability, accessibility, canonical public `venueId`, event timing, and capacity inside `BEGIN IMMEDIATE`; repeated or concurrent confirmations return the exact same authoritative outcome (`idempotentReplay: true`) with zero duplicate records; invitees independently accept `pending` invitations; and the LLM has zero mutation authority.

---

## 5. Ownership Boundaries (Zero-Overlap Rule)

- **Developer 1 (Gemini — Single Owner of Foundation, Frontend & LLM Planner Integration):**
  - **Foundation & Global Configs:** `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.mts`, `eslint.config.mjs`, `postcss.config.mjs`, `.gitignore`, `.env.example`, `src/app/layout.tsx`, `src/app/globals.css`, `src/contracts/**`.
  - **Upcoming branches:** `prototype/llm-organizer` (`src/planner/**`, `tests/planner/**`), `feat/ui-p0-core` (`src/components/**`, `src/app/(app)/**`, `src/lib/api-client.ts`, `src/mocks/**`, `public/**`), `feat/llm-organizer` (`src/app/api/planner/organize/route.ts`, `src/app/api/planner/proposals/[proposalId]/confirm/route.ts`).
- **Developer 2 (OpenAI Codex — Backend, DB, System A APIs, Analytical Engine & Proposal Execution Service):**
  - **Upcoming branches (`feat/backend-engine-p0`, `test/p0-demo-smoke`):** `src/db/**` (11 P0 domain tables + `planner_proposals`), `drizzle.config.ts`, `src/domain/**`, `src/services/**` (including `PlannerProposalService` and server-side `venueId` resolution), `src/engine/**`, `src/app/api/{session,users,daily-question,events,invitations,connections}/**`, `scripts/seed.ts`, `scripts/demo-reset.ts`, `tests/{unit,engine,api,smoke}/**`.
  - **Dependency rule:** Do not edit `package.json`, `package-lock.json`, or `src/contracts/**` directly without coordinating with Developer 1 and obtaining human approval.

---

## 6. Post-Alignment Final Review Gate (`<B0>`)

1. Codex fetches `origin/feat/bootstrap-contracts`, inspects the IC-0 alignment diff, and confirms `npm ci && npm run typecheck && npm run lint && npm test && npm run build -- --webpack` pass locally.
2. Human developers perform final review and merge `feat/bootstrap-contracts` into `main` to establish baseline `<B0>`.
3. Feature implementation starts only after `<B0>` merge, strictly preserving [`../AGENTS.md`](../AGENTS.md), the Mandatory Prototype Review (`PR-1`), and the Mandatory Combined Integration Review (`IC-1`).
