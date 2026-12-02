# Vicini — Bootstrap & Shared Contracts Handoff (`T0.2`)

> **Status:** `READY FOR REVIEW & CODEX COORDINATION` — Contracts in `src/contracts/` are **candidate frozen contracts** and must be coordinated with Developer 2 (OpenAI Codex) and approved by the human developers before being merged into `main` as baseline `<B0>` (per [`../AGENTS.md`](../AGENTS.md) §5 & §6).

---

## 1. Git Reference

- **Branch:** `feat/bootstrap-contracts`
- **Base `main` SHA:** `e94737c` (`docs: import pre-event agent collaboration protocol`)
- **Migrated Planning Docs Commit SHA:** `d24950d` (`docs: add migrated planning documentation`)
- **Foundation & Contracts Commit SHA:** `f94047d` (`feat(bootstrap): initialize foundation and shared contracts`)

To inspect from Developer 2's machine without affecting active local branches:

```bash
git fetch origin
git log --oneline main..origin/feat/bootstrap-contracts
git diff main..origin/feat/bootstrap-contracts -- src/contracts/
```

To verify locally on Developer 2's machine (`IC-0` gate):

```bash
git checkout -b verify/bootstrap origin/feat/bootstrap-contracts
npm install
npm run typecheck
npm run lint
npm test
npm run build
```

---

## 2. Verified Runtime & Locked Stack

Verified on Developer 1 host (`Node v24.21.0`, `npm 12.2.3`, Linux):

| Package / Tool | Version Range in `package.json` | Verification Notes |
| --- | --- | --- |
| `next` | `^16.4.6` | App Router + Turbopack build verified; `serverExternalPackages: ["better-sqlite3"]` configured in `next.config.ts`. |
| `react` / `react-dom` | `^19.3.1` | Clean peer match with Next 16, `lucide-react`, and `react-leaflet@5`. |
| `typescript` | `^6.0.3` | Pinned to 6.x (TS 7.0 is not yet supported by `typescript-eslint` inside `eslint-config-next`). `strict: true`, `noUncheckedIndexedAccess: true`. |
| `tailwindcss` / `@tailwindcss/postcss` | `^4.3.5` | Configured via `postcss.config.mjs` and `src/app/globals.css`. |
| `zod` | `^4.6.7` | Strict schemas (`.strict()`, discriminated unions, `superRefine`) across all contracts; supports `z.toJSONSchema()` for LLM structured output. |
| `vitest` | `^5.1.2` | Configured via `vitest.config.mts` with `@/*` path alias (`src/*`). |
| `leaflet` / `@types/leaflet` / `react-leaflet` | `^1.9.4` / `^1.9.23` / `^5.0.0` | Clean React 19 peer match (`DEC-18`). Load map strictly client-side via `next/dynamic({ ssr: false })`. |
| `drizzle-orm` / `drizzle-kit` | `^0.45.4` / `^0.31.11` | Installed & locked for Developer 2 (`src/db/`). |
| `better-sqlite3` / `@types/better-sqlite3` | `^13.2.0` / `^9.6.0` | Verified natively (`:memory:` `SELECT 1`) on Node 24 Linux. **Fallback:** if native build fails on Dev 2's OS, coordinate with Dev 1 to swap to `@libsql/client`. |
| `tsx` | `^4.23.15` | Pre-installed for `npm run db:seed` and `npm run demo:reset`. |
| `eslint` / `eslint-config-next` | `^9.39.5` / `^16.4.6` | Zero peer-resolution warnings; flat config in `eslint.config.mjs`. |

---

## 3. Available Scripts (`package.json`)

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Next.js local dev server (`http://localhost:3000`). |
| `npm run build` | Production Next.js build (`next build`). |
| `npm run start` | Run built production server. |
| `npm run typecheck` | Strict TypeScript type checking (`tsc --noEmit`). |
| `npm run lint` | ESLint check across the repository. |
| `npm test` | Run Vitest suite once (`vitest run`). |
| `npm run test:watch` | Run Vitest in watch mode. |
| `npm run db:push` | Pre-wired for Developer 2 (`drizzle-kit push`). |
| `npm run db:seed` | Pre-wired for Developer 2 (`tsx scripts/seed.ts`). |
| `npm run demo:reset` | Pre-wired for Developer 2 (`tsx scripts/demo-reset.ts`). |

---

## 4. Shared Contracts & Synthetic Examples (`src/contracts/`)

All modules are re-exported from [`src/contracts/index.ts`](../src/contracts/index.ts) and verified by [`tests/contracts/contracts.test.ts`](../tests/contracts/contracts.test.ts):

- [`src/contracts/taxonomy.ts`](../src/contracts/taxonomy.ts) — `InterestTag` (12), `Neighborhood` (6) + adjacency + default map centers, `PUBLIC_VENUE_PRESETS` (13 public civic/park venues, zero private addresses), `AccessibilityTag` (6), `DayGroup`, `TimeSlot`, `TimeWindowCode` (6), `AgeRange`, `NoveltyPreference`, `SocialActivityPace`, `UserRole`, `ZoneProximity`, ISO date/timestamp and WGS84 schemas.
- [`src/contracts/errors.ts`](../src/contracts/errors.ts) — All 18 canonical `ApiErrorCode`s, HTTP status mapping (`API_ERROR_HTTP_STATUS`), uniform `ApiSuccessEnvelope` / `ApiErrorEnvelope` schemas, and `okEnvelope` / `errorEnvelope` helpers.
- [`src/contracts/modules.ts`](../src/contracts/modules.ts) — `MODULE_RESPONSIBILITIES` registry documenting Layers `0..6`, exact path ownership, allowed dependencies, and hard boundaries.
- [`src/contracts/session.ts`](../src/contracts/session.ts) — `SessionUserDTO`, `DemoPersonaSummaryDTO`, `GetSessionResponse`, `SwitchSessionRequest/Response`.
- [`src/contracts/profile.ts`](../src/contracts/profile.ts) — `UserProfileDTO` (with granular consent flags), `AvailabilitySlotDTO`, `InferredInterestDTO`, `EffectiveWeightDTO`, `GetProfileResponse`, `UpdateProfileRequest`, `InterestOverrideRequest/Response`.
- [`src/contracts/daily-question.ts`](../src/contracts/daily-question.ts) — `DailyQuestionDTO`, `DailyQuestionOptionDTO`, `DailyQuestionTodayQuery/Response`, `DailyQuestionAnswerRequest/Response` (enforcing `answered` requires `selectedOptionId` and `skipped` forbids it).
- [`src/contracts/events.ts`](../src/contracts/events.ts) — `EventSummaryDTO`, `EventDetailDTO`, `EventMapDefaultsDTO`, `EventBbox` + `EventBboxQueryStringSchema`, `EventListQuery/Response` (shared by Map and List views), `CreateEventRequest/Response`, `EventParticipationResponse`.
- [`src/contracts/social.ts`](../src/contracts/social.ts) — `EventInvitationDTO`, `InvitationsListQuery/Response`, `RespondInvitationRequest/Response`, `ConnectionSummaryDTO`, `ConnectionsListResponse`, `RequestConnectionRequest/Response`, `RespondConnectionRequest/Response`, `DiscoverablePersonDTO`.
- [`src/contracts/planner.ts`](../src/contracts/planner.ts) — `OrganizeRequestDTO`, `UserSocialObjective`, `SocialDecisionPrinciples`, discriminated `EvidenceItemDTO` (14 `factCode`s, zero open dicts), discriminated `CandidateOption` with typed `optionSignals`, `PlannerContextDTO` (outbound pseudonymized payload), `ServerPlanningEnvelope` (server-only, never sent to LLM), `LLMDecisionDTO` (strict closed-world, zero `confidence` field), `OrganizationPlanDTO` & `HydratedProposalDTO`.
- [`src/contracts/examples.ts`](../src/contracts/examples.ts) — End-to-end synthetic Italian examples (Maria, Giuseppe, Anna, Carlo, Lucia) validated at test time by Zod.

---

## 5. Ownership Boundaries (Zero-Overlap Rule)

- **Developer 1 (Gemini — Single Owner of Foundation & Frontend/LLM):**
  - **Foundation & Global Configs:** `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.mts`, `eslint.config.mjs`, `postcss.config.mjs`, `.gitignore`, `.env.example`, `src/app/layout.tsx`, `src/app/globals.css`, `src/contracts/**`.
  - **Upcoming branches:** `prototype/llm-organizer` (`src/planner/**`, `tests/planner/**`), `feat/ui-p0-core` (`src/components/**`, `src/app/(app)/**`, `src/lib/api-client.ts`, `src/mocks/**`, `public/**`), `feat/llm-organizer` (`src/app/api/planner/organize/route.ts`).
- **Developer 2 (OpenAI Codex — Backend, DB, System A APIs & Analytical Engine):**
  - **Upcoming branches (`feat/backend-engine-p0`, `test/p0-demo-smoke`):** `src/db/**`, `drizzle.config.ts`, `src/domain/**`, `src/services/**`, `src/engine/**`, `src/app/api/{session,users,daily-question,events,invitations,connections}/**`, `scripts/seed.ts`, `scripts/demo-reset.ts`, `tests/{unit,engine,api,smoke}/**`.
  - **Dependency rule:** Do not edit `package.json`, `package-lock.json`, or `src/contracts/**` directly without coordinating with Developer 1 and obtaining human approval.

---

## 6. Codex Coordination Checklist Before Freezing `<B0>`

1. Confirm `npm install && npm run typecheck && npm run lint && npm test && npm run build` passes on Developer 2's machine (and verify `better-sqlite3` native binding loads cleanly).
2. Review `src/contracts/*.ts` (especially `ServerPlanningEnvelope`, `EventListQuerySchema`, `DailyQuestionAnswerRequestSchema`, and `CreateEventRequestSchema`) and flag any field or constraint adjustments needed for Drizzle/SQLite services or the 6-module Analytical & Constraint Engine.
3. Once both developers confirm alignment and humans approve pending decisions in [`docs/DECISIONS.md`](./DECISIONS.md), humans merge `feat/bootstrap-contracts` into `main` to establish baseline `<B0>`.
