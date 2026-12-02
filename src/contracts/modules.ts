export type ModuleOwner =
  | "frozen_baseline_dev1"
  | "developer_1_gemini"
  | "developer_2_codex";

export interface ModuleResponsibility {
  layer: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  name: string;
  owner: ModuleOwner;
  ownedPaths: readonly string[];
  responsibilities: readonly string[];
  allowedDependencies: readonly string[];
  forbiddenFrom: readonly string[];
}

/**
 * Canonical module ownership & layer responsibility map.
 * Reflects docs/ARCHITECTURE.md (§2) and docs/TEAM_RESPONSIBILITIES.md (§3).
 *
 * package.json, package-lock.json, global configs, and src/contracts/** are
 * owned by Developer 1 as the shared baseline; any contract or dependency
 * change requires cross-developer coordination and human approval per AGENTS.md.
 */
export const MODULE_RESPONSIBILITIES: readonly ModuleResponsibility[] = [
  {
    layer: 0,
    name: "Shared Foundation & Frozen Contracts",
    owner: "frozen_baseline_dev1",
    ownedPaths: [
      "package.json",
      "package-lock.json",
      "tsconfig.json",
      "next.config.ts",
      "vitest.config.mts",
      "eslint.config.mjs",
      "postcss.config.mjs",
      ".gitignore",
      ".env.example",
      "src/app/layout.tsx",
      "src/app/globals.css",
      "src/contracts/**",
    ],
    responsibilities: [
      "Single source of truth for TypeScript/Zod DTOs, taxonomies, public venue presets, API error envelopes, and synthetic examples.",
      "Single owner for dependency versions, lockfile, and global build/test/lint configuration.",
    ],
    allowedDependencies: ["zod"],
    forbiddenFrom: [
      "Unilateral breaking contract edits without Codex coordination and human approval.",
      "Embedding database drivers, ORM tables, or LLM HTTP calls.",
    ],
  },
  {
    layer: 1,
    name: "Presentation Layer (Accessible Senior UI & Interactive Event Map)",
    owner: "developer_1_gemini",
    ownedPaths: [
      "src/components/**",
      "src/app/(app)/**",
      "src/lib/api-client.ts",
      "src/mocks/**",
      "public/**",
    ],
    responsibilities: [
      "Mode A accessible Italian UI (Home, Daily Question, Interactive Event Map + Accessible List fallback, Event Detail/Create, Invitations, Connections, Profile/Consent).",
      "Mode B UI (Unified Conversational Vic Assistant, Event-Centered Social Discovery, Neighbor Activity Drafts & explicit Confirmation Gates).",
      "Client-only Leaflet map loaded via next/dynamic({ ssr: false }) with accessible category icons, OSM attribution, opt-in geolocation, and automatic Accessible List View fallback.",
    ],
    allowedDependencies: ["src/contracts/**", "HTTP /api/*"],
    forbiddenFrom: [
      "Direct DB queries or direct LLM calls.",
      "Bypassing explicit confirmation gates.",
      "Exposing private residential addresses or live user GPS.",
    ],
  },
  {
    layer: 2,
    name: "API & Application Services (System A + Auth + Transactions)",
    owner: "developer_2_codex",
    ownedPaths: [
      "src/domain/**",
      "src/services/**",
      "src/app/api/session/**",
      "src/app/api/users/**",
      "src/app/api/daily-question/**",
      "src/app/api/events/**",
      "src/app/api/invitations/**",
      "src/app/api/connections/**",
      "tests/unit/**",
      "tests/api/**",
    ],
    responsibilities: [
      "Server-validated HTTP-only vicini_session cookie auth and role/ownership guards.",
      "Transactional System A services (Profile, Overrides, Daily Question lifecycle, Events & Map filters with server-side venueId resolution, Join/Leave, Invitations, Connections).",
      "PlannerProposalService implementation: non-binding proposal snapshot persistence and atomic transactional/idempotent execution-time revalidation inside BEGIN IMMEDIATE transactions.",
    ],
    allowedDependencies: ["src/contracts/**", "src/db/**", "src/domain/**"],
    forbiddenFrom: [
      "Trusting acting userId from client request body.",
      "Mutating DB during GET or read-only planning endpoints.",
      "Modifying src/planner/** or UI files.",
    ],
  },
  {
    layer: 3,
    name: "LLM Social Organizer",
    owner: "developer_1_gemini",
    ownedPaths: [
      "src/planner/llmClient.ts",
      "src/planner/promptBuilder.ts",
      "src/app/api/planner/organize/route.ts",
      "src/app/api/planner/proposals/[proposalId]/confirm/route.ts",
    ],
    responsibilities: [
      "Receive strictly minimized, pseudonymized PlannerContextDTO (zero PII, zero DB IDs, zero GPS coordinates) and invoke the single configured server-side runtime LLM API.",
      "Compare Engine-verified feasible alternatives against UserSocialObjective and SocialDecisionPrinciples and return closed-world LLMDecisionDTO.",
      "Wire POST /api/planner/organize (calling Developer 2's read-only buildPlanningEnvelope and non-binding savePendingProposals) and POST /api/planner/proposals/:proposalId/confirm (thin auth + Zod wrapper delegating to Developer 2's transactional confirmProposal).",
    ],
    allowedDependencies: [
      "src/contracts/**",
      "src/planner/**",
      "src/engine/** (read-only)",
      "PlannerProposalService (from Layer 2)",
    ],
    forbiddenFrom: [
      "Direct DB access or any direct domain writes (LLM has zero mutation authority).",
      "Overriding hard constraints or emitting free-form factual prose or self-assessed confidence.",
    ],
  },
  {
    layer: 4,
    name: "Deterministic Plan Validator, Fallback & Hydrator",
    owner: "developer_1_gemini",
    ownedPaths: [
      "src/planner/validator.ts",
      "src/planner/coherenceMatrix.ts",
      "src/planner/fallback.ts",
      "src/planner/hydrator.ts",
      "src/planner/templates.ts",
      "src/planner/organizer.ts",
      "tests/planner/**",
    ],
    responsibilities: [
      "Validate both LLMDecisionDTO and deterministicFallbackOrganizer output through the exact same closed-world & Rationale-to-Evidence Coherence Matrix checks.",
      "Hydrate opaque option tokens via server-only ServerPlanningEnvelope.pseudonymMap into OrganizationPlanDTO with audited Italian templates, proposalExpiresAt, stateFingerprint, and truthful decisionSource.",
    ],
    allowedDependencies: ["src/contracts/**", "ServerPlanningEnvelope (from Layer 5)"],
    forbiddenFrom: [
      "Performing DB writes.",
      "Disguising deterministic_fallback as llm_organizer.",
    ],
  },
  {
    layer: 5,
    name: "Social Intelligence Engine (Read-Only Analytical & Constraint Core)",
    owner: "developer_2_codex",
    ownedPaths: ["src/engine/**", "tests/engine/**"],
    responsibilities: [
      "Six deterministic read-only modules: Social Graph, Interest, Availability, Discovery, Planning, Constraint.",
      "Enforce hard constraints (privacy, granular consent, capacity, timing, step-free accessibility) and produce meaningfully distinct feasible alternatives with typed EvidenceItemDTO[] and ServerPlanningEnvelope.",
    ],
    allowedDependencies: ["src/contracts/**", "src/db/** (read-only)", "src/domain/**"],
    forbiddenFrom: [
      "Mutating DB state.",
      "Equating event co-attendance with accepted friendship.",
      "Assuming an accepted connection grants group-planning interest or availability consent.",
    ],
  },
  {
    layer: 6,
    name: "Persistence Layer & Synthetic Seed",
    owner: "developer_2_codex",
    ownedPaths: ["src/db/**", "drizzle.config.ts", "scripts/seed.ts", "scripts/demo-reset.ts", "tests/smoke/**"],
    responsibilities: [
      "SQLite + Drizzle schema (11 P0 domain tables + planner_proposals non-binding snapshot/idempotency ledger, with canonical public venueId and server-resolved coordinates), repositories, BEGIN IMMEDIATE transactions, and uniqueness constraints (pairKey, (userId, scheduledDate)).",
      "Deterministic Italian synthetic seed and demo reset scripts.",
    ],
    allowedDependencies: ["src/contracts/**", "drizzle-orm", "better-sqlite3"],
    forbiddenFrom: [
      "Embedding LLM prompts, ranking heuristics, or UI logic.",
      "Storing private residential addresses or user live GPS coordinates.",
    ],
  },
] as const;
