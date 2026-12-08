import { describe, expect, it } from "vitest";
import { acceptsLocalApiRequest } from "../../scripts/web/request.js";

const port = 5173;
const host = `127.0.0.1:${port}`;
const origin = `http://${host}`;

describe("local Web request", () => {
  it("accepts local reads and same-origin writes on the actual port", () => {
    expect(acceptsLocalApiRequest({ method: "GET", headers: { host } }, port)).toBe(true);
    expect(acceptsLocalApiRequest({ method: "POST", headers: { host, origin, "sec-fetch-site": "same-origin" } }, port)).toBe(true);
  });

  it.each([
    { method: "GET", headers: { host: "example.invalid:5173" } },
    { method: "GET", headers: { host, "sec-fetch-site": "cross-site" } },
    { method: "GET", headers: { host, "sec-fetch-site": "same-site" } },
    { method: "POST", headers: { host, origin: "http://127.0.0.1:5174" } },
    { method: "POST", headers: { host } },
    { method: "OPTIONS", headers: { host, origin } },
  ])("rejects requests outside the local Web origin %#", request => {
    expect(acceptsLocalApiRequest(request, port)).toBe(false);
  });
});
