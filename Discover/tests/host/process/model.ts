import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

export async function startModelFixture(provider: "deepseek" | "qwen") {
  const requests: Array<{ path: string | undefined; authorization: string | undefined; body: unknown }> = [];
  const server = createServer(async (request, reply) => {
    try {
      let raw = "";
      request.setEncoding("utf8");
      for await (const chunk of request) raw += chunk;
      requests.push({ path: request.url, authorization: request.headers.authorization, body: JSON.parse(raw) });
      const first = requests.length === 1;
      const reasoningField = provider === "deepseek" ? "reasoning_content" : "reasoning";
      const delta = first ? {
        [reasoningField]: "I will read the fixture.",
        tool_calls: [{ index: 0, id: "read-fixture", type: "function",
          function: { name: "read", arguments: '{"path":"fixture.txt"}' } }],
      } : { content: "Read complete." };
      const choice = { delta, finish_reason: first ? "tool_calls" : "stop" };
      reply.writeHead(200, { "content-type": "text/event-stream" });
      reply.end("data: " + JSON.stringify({ choices: [choice] }) + "\n\ndata: [DONE]\n\n");
    } catch {
      reply.writeHead(400).end();
    }
  });
  const ready = Promise.withResolvers<void>();
  server.once("error", ready.reject);
  server.listen(0, "127.0.0.1", ready.resolve);
  await ready.promise;
  const { port } = server.address() as AddressInfo;
  return {
    baseUrl: "http://127.0.0.1:" + port + "/v1",
    port,
    requests,
    async close(): Promise<void> {
      const closed = Promise.withResolvers<void>();
      server.close(error => error === undefined ? closed.resolve() : closed.reject(error));
      server.closeAllConnections();
      await closed.promise;
    },
  };
}
