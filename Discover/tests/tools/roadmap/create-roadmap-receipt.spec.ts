import { Context } from "../../../src/lifecycle.js";
import { afterEach, describe, expect, it } from "vitest";

import { NodeStore } from "../../../src/node/index.js";
import { ProjectStore } from "../../../src/project/store.js";
import { RoadmapStore } from "../../../src/roadmap/index.js";
import { RoadmapToolsPlugin } from "../../../src/tools/builtins/roadmap/plugin.js";
import { CREATE_ROADMAP_TOOL_NAME } from "../../../src/tools/builtins/roadmap/create-roadmap.js";
import { ToolService } from "../../../src/tools/index.js";
import { toolCall } from "../../helpers/tools.js";
import { memoryStorage } from "../../helpers/storage.js";

const contexts = new Set<Context>();
const signal = new AbortController().signal;

afterEach(async () => {
  await Promise.all([...contexts].map((ctx) => ctx.close()));
  contexts.clear();
});

async function createContext(): Promise<Context> {
  const ctx = new Context();
  contexts.add(ctx);
  await memoryStorage(ctx);
  ctx.projects = new ProjectStore(ctx);
  ctx.nodes = new NodeStore(ctx);
  ctx.tools = new ToolService(ctx);
  ctx.roadmaps = new RoadmapStore(ctx);
  RoadmapToolsPlugin(ctx);
  return ctx;
}

describe("create_roadmap creation receipt", () => {
  it("maps proposal-local keys to persistent Node IDs without persisting the keys", async () => {
    const ctx = await createContext();
    const project = ctx.projects.create({ name: "Project", goal: "Ship a backend" });

    const result = await ctx.tools.execute(
      toolCall("create-roadmap-receipt", CREATE_ROADMAP_TOOL_NAME, {
        reason: "Initial plan",
        nodes: [
          {
            key: "design",
            title: "Design backend",
            goal: "Define the backend architecture.",
            done_when: ["Architecture is documented"],
            required: true,
            depends_on: [],
          },
          {
            key: "build",
            title: "Build backend",
            goal: "Implement the backend.",
            done_when: ["Backend runs"],
            required: true,
            depends_on: ["design"],
          },
        ],
      }),
      signal,
      { sessionId: project.mainSessionId, allowedTools: [CREATE_ROADMAP_TOOL_NAME] },
    );

    if (result.kind !== "success") throw new Error("create_roadmap unexpectedly failed");
    const roadmap = ctx.roadmaps.get(project.id)!;
    const [designId, buildId] = roadmap.graph.definition.nodes.map(String);

    expect(result.artifact).toMatchObject({
      state: "ready",
      version: 1,
      created_nodes: {
        design: designId,
        build: buildId,
      },
    });
    const text = result.block.content[0]?.type === "text" ? result.block.content[0].text : "";
    expect(text).toContain("Created Node mapping:");
    expect(text).toContain(`- design -> ${designId}`);
    expect(text).toContain(`- build -> ${buildId}`);
    expect(text).toContain("Execution handoff: tell the Human the plan is recorded");
    expect(text).toContain("Each Node runs as a separate Node Agent");

    expect(ctx.nodes.getByProject(project.id).map((node) => JSON.stringify(node.node)))
      .not.toEqual(expect.arrayContaining([expect.stringContaining("design"), expect.stringContaining("build")]));
  });
});
