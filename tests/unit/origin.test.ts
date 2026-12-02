import { afterEach, expect, it, vi } from "vitest";
import { checkOrigin } from "@/services/http";

afterEach(() => vi.unstubAllEnvs());

function request(origin: string, host = "127.0.0.1:3011", extra: Record<string, string> = {}) {
  return new Request("http://localhost:3011/api/session/switch", {
    method: "POST",
    headers: { origin, host, ...extra },
  });
}

it("supports direct loopback destinations on the actual application port", () => {
  vi.stubEnv("APP_ORIGIN", undefined);
  for (const host of ["127.0.0.1:3011", "localhost:3011", "[::1]:3011"]) {
    expect(() => checkOrigin(request("http://" + host, host))).not.toThrow();
  }
});

it("rejects mismatched hosts, ports, schemes, opaque and malformed origins", () => {
  vi.stubEnv("APP_ORIGIN", undefined);
  for (const origin of [
    "http://evil.example:3011", "http://127.0.0.1:3012", "https://127.0.0.1:3011",
    "null", "http://user:password@127.0.0.1:3011", "http://127.0.0.1:3011/path",
    "http://localhost:3011", "not-a-url",
  ]) {
    expect(() => checkOrigin(request(origin))).toThrow();
  }
  expect(() => checkOrigin(request("http://evil.example:3011", "evil.example:3011"))).toThrow();
  expect(() => checkOrigin(request("http://127.0.0.1:3012", "127.0.0.1:3012"))).toThrow();
});

it("keeps APP_ORIGIN authoritative and fails closed on invalid configuration", () => {
  vi.stubEnv("APP_ORIGIN", "https://vicini.example");
  expect(() => checkOrigin(request("https://vicini.example"))).not.toThrow();
  expect(() => checkOrigin(request("http://127.0.0.1:3011"))).toThrow();
  expect(() => checkOrigin(request("https://vicini.example:3011"))).toThrow();
  vi.stubEnv("APP_ORIGIN", "invalid");
  expect(() => checkOrigin(request("http://127.0.0.1:3011"))).toThrow();
});

it("rejects cross-site requests even with an otherwise matching origin", () => {
  vi.stubEnv("APP_ORIGIN", undefined);
  expect(() => checkOrigin(request("http://127.0.0.1:3011", undefined, { "sec-fetch-site": "cross-site" }))).toThrow();
  expect(() => checkOrigin(new Request("http://localhost:3011", { headers: { "sec-fetch-site": "cross-site" } }))).toThrow();
});

it("ignores spoofed forwarded headers", () => {
  vi.stubEnv("APP_ORIGIN", undefined);
  const spoofed = { "x-forwarded-host": "evil.example", "x-forwarded-proto": "https", forwarded: "host=evil.example;proto=https" };
  expect(() => checkOrigin(request("http://127.0.0.1:3011", undefined, spoofed))).not.toThrow();
  expect(() => checkOrigin(request("https://evil.example", undefined, spoofed))).toThrow();
});

it("preserves non-browser requests without Origin while rejecting explicit opaque origins", () => {
  vi.stubEnv("APP_ORIGIN", undefined);
  expect(() => checkOrigin(new Request("http://localhost:3011/api/events", { method: "POST" }))).not.toThrow();
  expect(() => checkOrigin(request("null"))).toThrow();
});


it("does not accept a public Host without configured APP_ORIGIN", () => {
  vi.stubEnv("APP_ORIGIN", undefined);
  expect(() => checkOrigin(new Request("http://evil.example:3011/api/events", {
    headers: { origin: "http://evil.example:3011", host: "evil.example:3011" },
  }))).toThrow();
});

it("does not trust an internally rewritten scheme from forwarded protocol", () => {
  vi.stubEnv("APP_ORIGIN", undefined);
  const headers = { host: "127.0.0.1:3011", "x-forwarded-proto": "https" };
  expect(() => checkOrigin(new Request("https://localhost:3011/api/events", {
    headers: { ...headers, origin: "http://127.0.0.1:3011" },
  }))).not.toThrow();
  expect(() => checkOrigin(new Request("https://localhost:3011/api/events", {
    headers: { ...headers, origin: "https://127.0.0.1:3011" },
  }))).toThrow();
});
