import {
  ServerPlanningEnvelopeSchema,
  type FallbackReasonCode,
  type OrganizationPlanDTO,
  type PersistableProposalRecord,
  type ServerPlanningEnvelope,
} from "@/contracts";
import { deterministicFallbackOrganizer } from "./fallback";
import {
  buildEmptyOrganizationPlan,
  hydrateOrganizationPlan,
} from "./hydrator";
import {
  GeminiOrganizerClient,
  readGeminiConfigFromEnv,
  type LLMDecisionClient,
} from "./llmClient";
import { OpenRouterOrganizerClient } from "./openRouterClient";
import {
  pruneInvalidOptionsForFallback,
  validateDecision,
  type ValidationFailure,
} from "./validator";

const sharedDefaultClients = new Map<string, GeminiOrganizerClient>();

function getDefaultOrganizerClient(): LLMDecisionClient {
  const cfg = readGeminiConfigFromEnv();
  if (cfg.provider === "openrouter") {
    return new OpenRouterOrganizerClient(process.env.OPENROUTER_API_KEY?.trim(), cfg.model);
  }
  const cacheKey = `${cfg.provider ?? "unset"}|${cfg.model ?? ""}|${cfg.thinkingLevel ?? ""}|${cfg.apiKey ?? ""}`;
  let client = sharedDefaultClients.get(cacheKey);
  if (!client) {
    client = new GeminiOrganizerClient(cfg);
    sharedDefaultClients.set(cacheKey, client);
  }
  return client;
}

export interface OrganizerDiagnostics {
  llmAttempted: boolean;
  llmModel?: string;
  validationFailures: ValidationFailure[];
  providerDetail?: string;
  rateLimited?: boolean;
  retryAfterMs?: number;
}

export interface OrganizeExecutionResult {
  plan: OrganizationPlanDTO;
  persistableRecords: PersistableProposalRecord[];
  diagnostics: OrganizerDiagnostics;
}

export interface OrganizerDeps {
  llmClient?: LLMDecisionClient;
  nowIso?: string;
  proposalIdFactory?: (index: number) => string;
}

/**
 * Bounded LLM Social Organizer Coordinator (Layers 3 + 4).
 *
 * Strictly zero database access and zero mutation authority:
 * - Short-circuits before calling the LLM when feasibleOptions is empty.
 * - Sends ONLY `envelope.plannerContext` to the single external runtime LLM.
 * - Validates BOTH LLM decisions and deterministic fallback decisions through
 *   the exact same Layer 4 Validator + Rationale-to-Evidence Coherence Matrix.
 * - Hydrates authoritative proposals server-side with audited Italian templates.
 */
export async function organizeFromEnvelope(
  rawEnvelope: ServerPlanningEnvelope,
  deps: OrganizerDeps = {},
): Promise<OrganizeExecutionResult> {
  const envelope = ServerPlanningEnvelopeSchema.parse(rawEnvelope);
  const nowIso = deps.nowIso ?? envelope.createdAt;

  // Step 1: Empty feasible pool short-circuit (zero LLM API call)
  if (envelope.plannerContext.feasibleOptions.length === 0) {
    const emptyBundle = buildEmptyOrganizationPlan(envelope);
    return {
      ...emptyBundle,
      diagnostics: {
        llmAttempted: false,
        validationFailures: [],
      },
    };
  }

  const llmClient = deps.llmClient ?? getDefaultOrganizerClient();

  // Step 2: Invoke single runtime LLM with ONLY pseudonymized PlannerContextDTO
  const providerResult = await llmClient.decide(envelope.plannerContext);

  let fallbackReasonCode: FallbackReasonCode;
  let validationFailures: ValidationFailure[] = [];
  let providerDetail: string | undefined;
  let llmModel: string | undefined;
  let rateLimited: boolean | undefined;
  let retryAfterMs: number | undefined;

  if (providerResult.ok) {
    llmModel = providerResult.model;
    const validated = validateDecision(
      providerResult.rawDecision,
      envelope,
      nowIso,
    );
    if (validated.valid) {
      const hydrated = hydrateOrganizationPlan({
        envelope,
        validated,
        decisionSource: "llm_organizer",
        proposalIdFactory: deps.proposalIdFactory,
      });
      return {
        ...hydrated,
        diagnostics: {
          llmAttempted: true,
          llmModel,
          validationFailures: [],
        },
      };
    }

    fallbackReasonCode = "VALIDATION_REJECTED";
    validationFailures = validated.failures;
  } else {
    fallbackReasonCode = providerResult.reasonCode;
    providerDetail = providerResult.detail;
    rateLimited = providerResult.rateLimited;
    retryAfterMs = providerResult.retryAfterMs;
  }

  // Step 3: Prune live-invalid targets, then run deterministic fallback through the exact same Layer 4 Validator
  const prunedContext = pruneInvalidOptionsForFallback(envelope, nowIso);
  if (prunedContext.feasibleOptions.length === 0) {
    const safeEmpty = buildEmptyOrganizationPlan(
      envelope,
      "CONSTRAINTS_TOO_NARROW",
    );
    return {
      ...safeEmpty,
      diagnostics: {
        llmAttempted:
          providerResult.ok || fallbackReasonCode !== "PROVIDER_UNCONFIGURED",
        llmModel,
        validationFailures,
        providerDetail,
        rateLimited,
        retryAfterMs,
      },
    };
  }

  const fallbackDecision = deterministicFallbackOrganizer(prunedContext);
  const validatedFallback = validateDecision(
    fallbackDecision,
    envelope,
    nowIso,
  );

  if (!validatedFallback.valid) {
    const safeEmpty = buildEmptyOrganizationPlan(
      envelope,
      "CONSTRAINTS_TOO_NARROW",
    );
    return {
      ...safeEmpty,
      diagnostics: {
        llmAttempted: providerResult.ok || fallbackReasonCode !== "PROVIDER_UNCONFIGURED",
        llmModel,
        validationFailures: [
          ...validationFailures,
          ...validatedFallback.failures,
        ],
        providerDetail,
        rateLimited,
        retryAfterMs,
      },
    };
  }

  const hydratedFallback = hydrateOrganizationPlan({
    envelope,
    validated: validatedFallback,
    decisionSource: "deterministic_fallback",
    fallbackReasonCode,
    proposalIdFactory: deps.proposalIdFactory,
  });

  return {
    ...hydratedFallback,
    diagnostics: {
      llmAttempted: fallbackReasonCode !== "PROVIDER_UNCONFIGURED",
      llmModel,
      validationFailures,
      providerDetail,
      rateLimited,
      retryAfterMs,
    },
  };
}
