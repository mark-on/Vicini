import { CreateEventRequestSchema, EventListQuerySchema } from "@/contracts/events";
import { createEvent, listEvents } from "@/services/events";
import { ApiError, checkOrigin, handle, json, parse, success } from "@/services/http";
import { requireSenior } from "@/services/session";

export const runtime = "nodejs";

export function GET(request: Request) {
  return handle(async () => {
    const actor = await requireSenior();
    const params = new URL(request.url).searchParams;
    const input: Record<string, unknown> = {};
    for (const [key, value] of params) {
      if (Object.hasOwn(input, key)) throw new ApiError("VALIDATION_ERROR", "Filtro ripetuto.");
      Object.defineProperty(input, key, {
        enumerable: true, value: (key === "limit" || key === "offset") && /^\d+$/.test(value) ? Number(value)
          : key === "hasSpotsOnly" && (value === "true" || value === "false") ? value === "true" : value,
      });
    }
    return success(listEvents(actor, parse(EventListQuerySchema, input)));
  });
}

export function POST(request: Request) {
  return handle(async () => {
    checkOrigin(request);
    const actor = await requireSenior();
    const body = await json(request);
    const result = CreateEventRequestSchema.safeParse(body);
    if (!result.success && result.error.issues.some((issue) => issue.path[0] === "venueId" && issue.code === "invalid_value")) {
      throw new ApiError("INVALID_VENUE", "Scegli una sede pubblica disponibile.");
    }
    if (!result.success) throw new ApiError("VALIDATION_ERROR", "Controlla i dati inseriti.");
    return success(createEvent(actor.userId, result.data), 201);
  });
}
