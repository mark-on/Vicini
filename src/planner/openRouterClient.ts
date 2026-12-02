import type { PlannerContextDTO } from "@/contracts";
import type { LLMDecisionClient, LLMProviderCallResult } from "./llmClient";
import { buildPlannerPrompt } from "./promptBuilder";

export class OpenRouterOrganizerClient implements LLMDecisionClient {
  constructor(private readonly apiKey?: string, private readonly model?: string) {}

  async decide(context: PlannerContextDTO): Promise<LLMProviderCallResult> {
    if (!this.apiKey || !this.model) {
      return { ok: false, reasonCode: "PROVIDER_UNCONFIGURED", detail: "OpenRouter credentials or model are missing." };
    }

    const prompt = buildPlannerPrompt(context);
    const signal = AbortSignal.timeout(5000);
    try {
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
        signal,
        body: JSON.stringify({
          model: this.model,
          messages: [
            { role: "system", content: prompt.systemInstruction },
            { role: "user", content: prompt.userPrompt },
          ],
          response_format: {
            type: "json_schema",
            json_schema: { name: "vicini_organizer", strict: true, schema: prompt.responseJsonSchema },
          },
          provider: { require_parameters: true },
          reasoning: { enabled: false },
        }),
      });
      if (!response.ok) {
        return {
          ok: false, reasonCode: "PROVIDER_ERROR", httpStatus: response.status,
          detail: `OpenRouter responded with HTTP ${response.status}.`,
        };
      }
      const payload = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = payload.choices?.[0]?.message?.content;
      if (!content) {
        return { ok: false, reasonCode: "PROVIDER_ERROR", detail: "OpenRouter returned no decision." };
      }
      return { ok: true, rawDecision: JSON.parse(content) as unknown, model: this.model };
    } catch {
      return signal.aborted
        ? { ok: false, reasonCode: "PROVIDER_TIMEOUT", detail: "OpenRouter request timed out." }
        : { ok: false, reasonCode: "PROVIDER_ERROR", detail: "OpenRouter did not return valid JSON." };
    }
  }
}
