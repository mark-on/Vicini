import type { FallbackReasonCode, PlannerContextDTO } from "@/contracts";
import { buildPlannerPrompt } from "./promptBuilder";

export type LLMProviderCallResult =
  | {
      ok: true;
      rawDecision: unknown;
      model: string;
    }
  | {
      ok: false;
      reasonCode: Exclude<FallbackReasonCode, "VALIDATION_REJECTED">;
      detail: string;
      httpStatus?: number;
      rateLimited?: boolean;
      retryAfterMs?: number;
    };

/**
 * Narrow interface for the single external runtime LLM adapter.
 * Accepts ONLY the minimized, pseudonymized PlannerContextDTO.
 */
export interface LLMDecisionClient {
  decide(plannerContext: PlannerContextDTO): Promise<LLMProviderCallResult>;
}

export const GEMINI_THINKING_LEVELS = [
  "minimal",
  "low",
  "medium",
  "high",
] as const;
export type GeminiThinkingLevel = (typeof GEMINI_THINKING_LEVELS)[number];

export interface GeminiClientConfig {
  provider?: string;
  apiKey?: string;
  model?: string;
  thinkingLevel?: GeminiThinkingLevel;
  timeoutMs?: number;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  /** Maximum inline retries on HTTP 429 when Retry-After is tiny. Default: 1. */
  maxRateLimitRetries?: number;
  /** Upper bound (ms) for an inline 429 retry delay before activating cooldown fallback. Default: 500ms. */
  maxInlineRetryDelayMs?: number;
  /** Default cooldown (ms) when HTTP 429 omits Retry-After. Default: 15000ms. */
  defaultRateLimitCooldownMs?: number;
  /** Injectable clock for deterministic testing. */
  nowMs?: () => number;
  /** Injectable abort-aware sleep for deterministic testing. */
  sleepMs?: (ms: number, signal?: AbortSignal) => Promise<void>;
}

export interface GeminiModelSummary {
  /** Normalized model identifier without leading `models/` prefix (e.g. `gemini-...`). */
  id: string;
  /** Full API resource name returned by Gemini (e.g. `models/gemini-...`). */
  name: string;
  displayName?: string;
  description?: string;
  supportedGenerationMethods: string[];
  inputTokenLimit?: number;
  outputTokenLimit?: number;
}

export type ListGeminiModelsResult =
  | {
      ok: true;
      models: GeminiModelSummary[];
    }
  | {
      ok: false;
      reasonCode: Exclude<FallbackReasonCode, "VALIDATION_REJECTED">;
      detail: string;
      httpStatus?: number;
      rateLimited?: boolean;
    };

const DEFAULT_TIMEOUT_MS = 5000;
const DEFAULT_GEMINI_BASE_URL =
  "https://generativelanguage.googleapis.com/v1beta";
const DEFAULT_MAX_RATE_LIMIT_RETRIES = 1;
const DEFAULT_MAX_INLINE_RETRY_DELAY_MS = 500;
const DEFAULT_RATE_LIMIT_COOLDOWN_MS = 15_000;
const MIN_COOLDOWN_MS = 2_000;
const MAX_COOLDOWN_MS = 60_000;
const MAX_MODEL_LIST_PAGES = 5;
const SAFE_MODEL_ID_PATTERN = /^[a-zA-Z0-9._-]+$/;

/**
 * Strips an optional leading `models/` prefix returned by `models.list`.
 */
export function normalizeGeminiModelId(rawModel?: string): string | undefined {
  const trimmed = rawModel?.trim();
  if (!trimmed) return undefined;
  return trimmed.startsWith("models/") ? trimmed.slice("models/".length) : trimmed;
}

export function normalizeGeminiThinkingLevel(
  rawLevel?: string,
): GeminiThinkingLevel | undefined {
  const normalized = rawLevel?.trim().toLowerCase();
  if (
    normalized === "minimal" ||
    normalized === "low" ||
    normalized === "medium" ||
    normalized === "high"
  ) {
    return normalized;
  }
  return undefined;
}

/**
 * Reads runtime Google Gemini API configuration strictly from server-side
 * environment variables (`VICINI_LLM_PROVIDER`, `VICINI_LLM_MODEL` with
 * `LLM_MODEL` backward-compatible alias, optional `VICINI_LLM_THINKING_LEVEL`
 * with `LLM_THINKING_LEVEL` alias, and `GEMINI_API_KEY`).
 * Honors explicit provider disablement (e.g. `VICINI_LLM_PROVIDER=""` or non-gemini).
 */
export function readGeminiConfigFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): GeminiClientConfig {
  const hasExplicitProvider = Object.prototype.hasOwnProperty.call(
    env,
    "VICINI_LLM_PROVIDER",
  );
  const rawProvider = hasExplicitProvider
    ? (env.VICINI_LLM_PROVIDER?.trim().toLowerCase() ?? "")
    : undefined;

  return {
    provider: rawProvider,
    apiKey: env.GEMINI_API_KEY?.trim() || undefined,
    model:
      normalizeGeminiModelId(env.VICINI_LLM_MODEL) ??
      normalizeGeminiModelId(env.LLM_MODEL),
    thinkingLevel:
      normalizeGeminiThinkingLevel(env.VICINI_LLM_THINKING_LEVEL) ??
      normalizeGeminiThinkingLevel(env.LLM_THINKING_LEVEL),
    timeoutMs: DEFAULT_TIMEOUT_MS,
  };
}

interface GeminiGenerateContentResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
        thought?: boolean;
      }>;
    };
  }>;
}

interface GeminiListModelsResponse {
  models?: Array<{
    name?: string;
    displayName?: string;
    description?: string;
    supportedGenerationMethods?: string[];
    inputTokenLimit?: number;
    outputTokenLimit?: number;
  }>;
  nextPageToken?: string;
}

function parseRetryAfterMs(
  retryAfterHeader: string | null,
  nowMs: number,
): number | undefined {
  if (!retryAfterHeader) return undefined;
  const trimmed = retryAfterHeader.trim();
  if (!trimmed) return undefined;

  const numericSeconds = Number(trimmed);
  if (Number.isFinite(numericSeconds) && numericSeconds >= 0) {
    return Math.round(numericSeconds * 1000);
  }

  const parsedDateMs = Date.parse(trimmed);
  if (Number.isFinite(parsedDateMs)) {
    return Math.max(0, parsedDateMs - nowMs);
  }

  return undefined;
}

function clampCooldownMs(ms: number): number {
  return Math.min(MAX_COOLDOWN_MS, Math.max(MIN_COOLDOWN_MS, ms));
}

function defaultAbortableSleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      const err = new Error("Aborted");
      err.name = "AbortError";
      reject(err);
      return;
    }

    const onAbort = () => {
      clearTimeout(timer);
      const err = new Error("Aborted");
      err.name = "AbortError";
      reject(err);
    };

    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);

    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Lists models currently accessible through the configured `GEMINI_API_KEY`
 * via native `fetch` against `GET /v1beta/models`.
 */
export async function listAvailableGeminiModels(options: {
  apiKey?: string;
  baseUrl?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}): Promise<ListGeminiModelsResult> {
  const apiKey = options.apiKey?.trim();
  if (!apiKey) {
    return {
      ok: false,
      reasonCode: "PROVIDER_UNCONFIGURED",
      detail: "GEMINI_API_KEY is not configured.",
    };
  }

  const baseUrl = (options.baseUrl ?? DEFAULT_GEMINI_BASE_URL).replace(
    /\/+$/,
    "",
  );
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const fetchImpl = options.fetchImpl ?? fetch;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const models: GeminiModelSummary[] = [];
    let pageToken: string | undefined;

    for (let page = 0; page < MAX_MODEL_LIST_PAGES; page += 1) {
      const params = new URLSearchParams({ pageSize: "100" });
      if (pageToken) {
        params.set("pageToken", pageToken);
      }

      const response = await fetchImpl(`${baseUrl}/models?${params.toString()}`, {
        method: "GET",
        headers: {
          "x-goog-api-key": apiKey,
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        const rateLimited = response.status === 429;
        return {
          ok: false,
          reasonCode: "PROVIDER_ERROR",
          httpStatus: response.status,
          rateLimited,
          detail:
            response.status === 401 || response.status === 403
              ? `Gemini API authentication failed (HTTP ${response.status}).`
              : rateLimited
                ? "Gemini API rate limit exceeded while listing models (HTTP 429)."
                : `Gemini API models.list responded with HTTP ${response.status}.`,
        };
      }

      const payload = (await response.json()) as GeminiListModelsResponse;
      for (const raw of payload.models ?? []) {
        const name = raw.name?.trim();
        const id = normalizeGeminiModelId(name);
        if (!name || !id) continue;
        models.push({
          id,
          name,
          displayName: raw.displayName,
          description: raw.description,
          supportedGenerationMethods: raw.supportedGenerationMethods ?? [],
          inputTokenLimit: raw.inputTokenLimit,
          outputTokenLimit: raw.outputTokenLimit,
        });
      }

      if (!payload.nextPageToken) {
        break;
      }
      pageToken = payload.nextPageToken;
    }

    return { ok: true, models };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return {
        ok: false,
        reasonCode: "PROVIDER_TIMEOUT",
        detail: `Gemini API models.list exceeded ${timeoutMs}ms timeout.`,
      };
    }
    return {
      ok: false,
      reasonCode: "PROVIDER_ERROR",
      detail: "Gemini API models.list failed due to a network or runtime error.",
    };
  } finally {
    clearTimeout(timer);
  }
}

const EXCLUDED_FLASH_TOKENS = [
  "tts",
  "image",
  "audio",
  "live",
  "embedding",
  "robotics",
  "computer-use",
  "customtools",
  "vision",
  "aqa",
  "tuning",
  "thinking-exp",
  "exp",
  "omni",
];

function scoreFlashCandidate(model: GeminiModelSummary): number {
  const id = model.id.toLowerCase();
  let score = 0;

  // Prefer higher Gemini major.minor version numbers (e.g. 2.5 > 2.0, 3.x > 2.5)
  const versionMatch = id.match(/^gemini-(\d+)(?:\.(\d+))?/);
  if (versionMatch) {
    const major = Number(versionMatch[1] ?? 0);
    const minor = Number(versionMatch[2] ?? 0);
    score += major * 100 + minor * 10;
  }

  // Prefer standard Flash over Flash-Lite for reliable structured JSON instruction following
  if (id.includes("flash-lite")) {
    score -= 25;
  } else {
    score += 25;
  }

  // Prefer stable release aliases over preview or dated snapshots
  if (id.includes("preview")) {
    score -= 15;
  } else {
    score += 15;
  }

  if (/-\d{3}$/.test(id) || /-\d{2}-\d{4}/.test(id)) {
    score -= 5;
  } else {
    score += 5;
  }

  if (id.endsWith("-latest")) {
    score -= 3;
  }

  return score;
}

/**
 * Selects the strongest general-purpose Flash-class text model from models
 * actually returned by the user's API key (never invents unverified IDs).
 */
export function selectRecommendedFlashModel(
  models: readonly GeminiModelSummary[],
): GeminiModelSummary | null {
  const candidates = models.filter((model) => {
    const id = model.id.toLowerCase();
    if (!id.startsWith("gemini-")) return false;
    if (!id.includes("flash")) return false;
    if (!model.supportedGenerationMethods.includes("generateContent")) {
      return false;
    }
    return !EXCLUDED_FLASH_TOKENS.some((token) => id.includes(token));
  });

  if (candidates.length === 0) {
    return null;
  }

  const ranked = [...candidates].sort((a, b) => {
    const diff = scoreFlashCandidate(b) - scoreFlashCandidate(a);
    if (diff !== 0) return diff;
    return a.id.localeCompare(b.id);
  });

  return ranked[0] ?? null;
}

/**
 * Single external runtime LLM adapter targeting the Google Gemini REST API
 * (`models/{model}:generateContent`) via native `fetch`, with strict JSON
 * Schema structured output, server-side `x-goog-api-key` header, hard timeout,
 * HTTP 429 rate-limit handling with cooldown guard, and thought-part filtering.
 */
export class GeminiOrganizerClient implements LLMDecisionClient {
  private readonly provider?: string;
  private readonly apiKey?: string;
  private readonly model?: string;
  private readonly thinkingLevel?: GeminiThinkingLevel;
  private readonly timeoutMs: number;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly maxRateLimitRetries: number;
  private readonly maxInlineRetryDelayMs: number;
  private readonly defaultRateLimitCooldownMs: number;
  private readonly nowMs: () => number;
  private readonly sleepMs: (ms: number, signal?: AbortSignal) => Promise<void>;
  private rateLimitedUntilMs = 0;

  constructor(config: GeminiClientConfig = readGeminiConfigFromEnv()) {
    this.provider = config.provider?.trim().toLowerCase();
    this.apiKey = config.apiKey?.trim() || undefined;
    this.model = normalizeGeminiModelId(config.model);
    this.thinkingLevel = normalizeGeminiThinkingLevel(config.thinkingLevel);
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.baseUrl = (config.baseUrl ?? DEFAULT_GEMINI_BASE_URL).replace(
      /\/+$/,
      "",
    );
    this.fetchImpl =
      config.fetchImpl ?? ((input, init) => globalThis.fetch(input, init));
    this.maxRateLimitRetries =
      config.maxRateLimitRetries ?? DEFAULT_MAX_RATE_LIMIT_RETRIES;
    this.maxInlineRetryDelayMs =
      config.maxInlineRetryDelayMs ?? DEFAULT_MAX_INLINE_RETRY_DELAY_MS;
    this.defaultRateLimitCooldownMs =
      config.defaultRateLimitCooldownMs ?? DEFAULT_RATE_LIMIT_COOLDOWN_MS;
    this.nowMs = config.nowMs ?? (() => Date.now());
    this.sleepMs = config.sleepMs ?? defaultAbortableSleep;
  }

  async decide(
    plannerContext: PlannerContextDTO,
  ): Promise<LLMProviderCallResult> {
    if (this.provider !== undefined && this.provider !== "gemini") {
      return {
        ok: false,
        reasonCode: "PROVIDER_UNCONFIGURED",
        detail:
          this.provider === ""
            ? "Runtime LLM provider is explicitly disabled via VICINI_LLM_PROVIDER."
            : `Configured VICINI_LLM_PROVIDER '${this.provider}' is not enabled for Gemini runtime.`,
      };
    }

    if (!this.apiKey || !this.model) {
      return {
        ok: false,
        reasonCode: "PROVIDER_UNCONFIGURED",
        detail:
          "Runtime Gemini API credentials (GEMINI_API_KEY) or model identifier (VICINI_LLM_MODEL / LLM_MODEL) are not configured.",
      };
    }

    if (!SAFE_MODEL_ID_PATTERN.test(this.model)) {
      return {
        ok: false,
        reasonCode: "PROVIDER_UNCONFIGURED",
        detail: "Configured LLM_MODEL has an invalid format.",
      };
    }

    const startedAt = this.nowMs();
    if (startedAt < this.rateLimitedUntilMs) {
      const remainingMs = this.rateLimitedUntilMs - startedAt;
      return {
        ok: false,
        reasonCode: "PROVIDER_ERROR",
        httpStatus: 429,
        rateLimited: true,
        retryAfterMs: remainingMs,
        detail:
          "Gemini API rate-limit cooldown active. Activating deterministic fallback.",
      };
    }

    const prompt = buildPlannerPrompt(plannerContext);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const endpoint = `${this.baseUrl}/models/${encodeURIComponent(this.model)}:generateContent`;
    const requestBody = JSON.stringify({
      systemInstruction: {
        parts: [{ text: prompt.systemInstruction }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: prompt.userPrompt }],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        responseJsonSchema: prompt.responseJsonSchema,
        ...(this.thinkingLevel
          ? { thinkingConfig: { thinkingLevel: this.thinkingLevel } }
          : {}),
      },
    });

    try {
      let attempt = 0;

      while (true) {
        const response = await this.fetchImpl(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": this.apiKey,
          },
          signal: controller.signal,
          body: requestBody,
        });

        if (response.status === 429) {
          const currentNow = this.nowMs();
          const parsedRetryAfter = parseRetryAfterMs(
            response.headers.get("retry-after"),
            currentNow,
          );
          const elapsedMs = currentNow - startedAt;
          const remainingBudgetMs = this.timeoutMs - elapsedMs;

          if (
            attempt < this.maxRateLimitRetries &&
            parsedRetryAfter !== undefined &&
            parsedRetryAfter <= this.maxInlineRetryDelayMs &&
            remainingBudgetMs > parsedRetryAfter + 500
          ) {
            attempt += 1;
            await this.sleepMs(parsedRetryAfter, controller.signal);
            continue;
          }

          const cooldownMs = clampCooldownMs(
            parsedRetryAfter ?? this.defaultRateLimitCooldownMs,
          );
          this.rateLimitedUntilMs = currentNow + cooldownMs;

          return {
            ok: false,
            reasonCode: "PROVIDER_ERROR",
            httpStatus: 429,
            rateLimited: true,
            retryAfterMs: cooldownMs,
            detail:
              "Gemini API rate limit exceeded (HTTP 429). Activating deterministic fallback.",
          };
        }

        if (!response.ok) {
          return {
            ok: false,
            reasonCode: "PROVIDER_ERROR",
            httpStatus: response.status,
            detail:
              response.status === 401 || response.status === 403
                ? `Gemini API authentication failed (HTTP ${response.status}).`
                : `Gemini API responded with HTTP ${response.status}.`,
          };
        }

        const payload = (await response.json()) as GeminiGenerateContentResponse;
        const parts = payload.candidates?.[0]?.content?.parts ?? [];
        const rawText = parts
          .filter((p) => !p.thought && typeof p.text === "string")
          .map((p) => p.text ?? "")
          .join("")
          .trim();

        if (!rawText) {
          return {
            ok: false,
            reasonCode: "PROVIDER_ERROR",
            detail: "Gemini API returned an empty candidate payload.",
          };
        }

        try {
          const parsed = JSON.parse(rawText) as unknown;
          this.rateLimitedUntilMs = 0;
          return {
            ok: true,
            rawDecision: parsed,
            model: this.model,
          };
        } catch {
          return {
            ok: false,
            reasonCode: "PROVIDER_ERROR",
            detail: "Gemini API returned non-JSON candidate content.",
          };
        }
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        return {
          ok: false,
          reasonCode: "PROVIDER_TIMEOUT",
          detail: `Gemini API request exceeded ${this.timeoutMs}ms timeout.`,
        };
      }
      return {
        ok: false,
        reasonCode: "PROVIDER_ERROR",
        detail: "Gemini API request failed due to a network or runtime error.",
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
