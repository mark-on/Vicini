import { NextResponse } from "next/server";
import { API_ERROR_HTTP_STATUS, errorEnvelope, okEnvelope } from "../contracts/errors";
import type { ZodType } from "zod";

import { ApiError } from "../domain/errors";
export { ApiError } from "../domain/errors";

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

function parseOrigin(value: string): URL | undefined {
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
        url.pathname !== "/" || url.search || url.hash) return;
    return url;
  } catch {
    return;
  }
}

function expectedOrigin(request: Request): string | undefined {
  // A configured public origin is authoritative, including behind a proxy.
  // Forwarded headers never participate in this decision.
  if (process.env.APP_ORIGIN !== undefined) {
    return parseOrigin(process.env.APP_ORIGIN)?.origin;
  }

  const internal = new URL(request.url);
  const host = request.headers.get("host");
  const loopback = new Set(["localhost", "127.0.0.1", "[::1]"]);
  const localBind = loopback.has(internal.hostname) || ["0.0.0.0", "[::]"].includes(internal.hostname);
  if (!localBind) return;
  // Unconfigured mode is the direct HTTP demo only. Next derives the URL
  // scheme from X-Forwarded-Proto, so it cannot establish transport trust.
  // HTTPS and proxy deployments must set APP_ORIGIN explicitly.
  const protocol = "http:";
  const actualPort = internal.port || (internal.protocol === "https:" ? "443" : "80");
  if (!host) return;
  const destination = parseOrigin(`${protocol}//${host}`);
  if (!destination) return;

  // Next can rewrite a direct loopback request URL to localhost. Accept the
  // actual Host only within this fixed loopback allowlist and on the port and
  // HTTP protocol of the unconfigured local demo. Never learn a public origin
  // from Host; deployments behind a proxy must configure APP_ORIGIN.
  if (loopback.has(destination.hostname) &&
      (destination.port || "80") === actualPort) {
    return destination.origin;
  }
}

export function checkOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const supplied = origin === null ? undefined : parseOrigin(origin);
  if (request.headers.get("sec-fetch-site") === "cross-site" ||
      (origin !== null && (!supplied || supplied.origin !== expectedOrigin(request)))) {
    throw new ApiError("FORBIDDEN_OWNERSHIP", "Richiesta da un'origine non consentita.");
  }
}
