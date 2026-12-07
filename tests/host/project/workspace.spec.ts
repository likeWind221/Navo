import Fastify from "fastify";
import { expect, it, vi } from "vitest";
import { projectListMethod } from "../../../rpc/project.js";
import { StreamRpcRouter } from "../../../rpc/stream/router.js";
import { registerWorkspaceRpc } from "../../../src/http/workspace.js";

const url = "/api/v1/local/workspace";
const frame = { version: 1, type: "open", id: "list-1", method: projectListMethod.name, params: {} };
const headers = { authorization: "Bearer owner" };

it("authenticates and delegates a workspace request to the existing RPC router", async () => {
  const server = Fastify();
  const router = new StreamRpcRouter();
  const calls = vi.fn();
  router.register(projectListMethod, async function* (input) {
    calls(input);
    yield { projects: [] };
  });
  registerWorkspaceRpc(server, router, request => {
    if (request.headers.authorization !== headers.authorization) {
      throw Object.assign(new Error("Unauthorized"), { statusCode: 401 });
    }
    return "owner";
  });

  try {
    expect((await server.inject({ method: "POST", url, payload: frame })).statusCode).toBe(401);
    expect((await server.inject({ method: "POST", url, headers, payload: { ...frame, version: 2 } })).statusCode).toBe(400);
    expect(calls).not.toHaveBeenCalled();
    const response = await server.inject({ method: "POST", url, headers, payload: frame });
    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toContain("application/x-ndjson");
    expect(response.body.trim().split("\n").map(line => JSON.parse(line))).toEqual([
      { version: 1, type: "item", id: "list-1", value: { projects: [] } },
      { version: 1, type: "end", id: "list-1" },
    ]);
    expect(calls).toHaveBeenCalledOnce();
  } finally {
    await server.close();
  }
});
