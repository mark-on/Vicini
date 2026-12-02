import { NextResponse } from "next/server";
import { API_ERROR_HTTP_STATUS, errorEnvelope, okEnvelope } from "../contracts/errors";
import type { ApiErrorCode } from "../contracts/errors";
import type { ZodType } from "zod";

export class ApiError extends Error {
  constructor(public readonly code: ApiErrorCode, message: string) {
    super(message);
  }
}

export function success<T>(data: T, status = 200) {
  return NextResponse.json(okEnvelope(data), { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function handle(action: () => Response | Promise<Response>) {
  try {
    return await action();
  } catch (error) {
    const failure = error instanceof ApiError
      ? error
      : new ApiError("INTERNAL_ERROR", "Errore temporaneo. Riprova.");
    if (!(error instanceof ApiError)) console.error("Vicini API error:", error instanceof Error ? error.name : "unknown");
    return NextResponse.json(errorEnvelope(failure.code, failure.message), {
      status: API_ERROR_HTTP_STATUS[failure.code], headers: { "Cache-Control": "private, no-store" },
    });
  }
}

export function parse<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new ApiError("VALIDATION_ERROR", "Controlla i dati inseriti.");
  return result.data;
}

export async function json(request: Request) {
  try {
    return await request.json() as unknown;
  } catch {
    throw new ApiError("VALIDATION_ERROR", "Il contenuto della richiesta non è valido.");
  }
}

export function checkOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (request.headers.get("sec-fetch-site") === "cross-site" ||
      (origin && origin !== (process.env.APP_ORIGIN || new URL(request.url).origin))) {
    throw new ApiError("FORBIDDEN_OWNERSHIP", "Richiesta da un'origine non consentita.");
  }
}
