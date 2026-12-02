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
    };

/**
 * Narrow interface for the single external runtime LLM adapter.
 * Accepts ONLY the minimized, pseudonymized PlannerContextDTO.
 */
export interface LLMDecisionClient {
  decide(plannerContext: PlannerContextDTO): Promise<LLMProviderCallResult>;
}

export interface GeminiClientConfig {
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}

const DEFAULT_TIMEOUT_MS = 5000;
const DEFAULT_GEMINI_BASE_URL =
  "https://generativelanguage.googleapis.com/v1beta";
const SAFE_MODEL_ID_PATTERN = /^[a-zA-Z0-9._-]+$/;

/**
 * Reads runtime Gemini API configuration strictly from server-side environment
 * variables. Does NOT hardcode an unverified model identifier; both
 * `GEMINI_API_KEY` and `VICINI_LLM_MODEL` must be explicitly configured.
 */
export function readGeminiConfigFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): GeminiClientConfig {
  const provider = env.VICINI_LLM_PROVIDER?.trim().toLowerCase();
  if (provider && provider !== "gemini") {
    return {
      apiKey: undefined,
      model: undefined,
      timeoutMs: DEFAULT_TIMEOUT_MS,
    };
  }

  return {
    apiKey: env.GEMINI_API_KEY?.trim() || undefined,
    model: env.VICINI_LLM_MODEL?.trim() || undefined,
    timeoutMs: DEFAULT_TIMEOUT_MS,
  };
}

interface GeminiGenerateContentResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
}

/**
 * Single external runtime LLM adapter targeting the Google Gemini REST API
 * (`models/{model}:generateContent`) with strict JSON Schema structured
 * output, server-side API key header (`x-goog-api-key`), and hard timeout.
 */
export class GeminiOrganizerClient implements LLMDecisionClient {
  private readonly apiKey?: string;
  private readonly model?: string;
  private readonly timeoutMs: number;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(config: GeminiClientConfig = readGeminiConfigFromEnv()) {
    this.apiKey = config.apiKey?.trim() || undefined;
    this.model = config.model?.trim() || undefined;
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.baseUrl = (config.baseUrl ?? DEFAULT_GEMINI_BASE_URL).replace(
      /\/+$/,
      "",
    );
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  async decide(
    plannerContext: PlannerContextDTO,
  ): Promise<LLMProviderCallResult> {
    if (!this.apiKey || !this.model) {
      return {
        ok: false,
        reasonCode: "PROVIDER_UNCONFIGURED",
        detail:
          "Runtime Gemini API credentials or model identifier are not configured.",
      };
    }

    if (!SAFE_MODEL_ID_PATTERN.test(this.model)) {
      return {
        ok: false,
        reasonCode: "PROVIDER_UNCONFIGURED",
        detail: "Configured VICINI_LLM_MODEL has an invalid format.",
      };
    }

    const prompt = buildPlannerPrompt(plannerContext);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const endpoint = `${this.baseUrl}/models/${encodeURIComponent(this.model)}:generateContent`;
      const response = await this.fetchImpl(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": this.apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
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
          },
        }),
      });

      if (!response.ok) {
        return {
          ok: false,
          reasonCode: "PROVIDER_ERROR",
          detail: `Gemini API responded with HTTP ${response.status}.`,
        };
      }

      const payload = (await response.json()) as GeminiGenerateContentResponse;
      const rawText = payload.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? "")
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
