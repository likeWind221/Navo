import { Context } from "../../../src/lifecycle.js";
import { afterEach, describe, expect, it } from "vitest";

import { createSessionId } from "../../../src/brand/index.js";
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

const initialProposal = {
  reason: "Initial execution plan",
  nodes: [
    {
      key: "research",
      title: "Research architecture",
      goal: "Understand the existing architecture and constraints.",
      done_when: ["Architecture constraints are documented"],
      required: true,
      depends_on: [],
    },
    {
      key: "review",
      title: "Review architecture",
      goal: "Agree on the architecture before building.",
      done_when: ["Architecture is approved"],
      required: true,
      depends_on: ["research"],
    },
    {
      key: "build",
      title: "Build prototype",
      goal: "Implement the first working prototype.",
      done_when: ["Prototype runs", "Integration path is documented"],
      required: false,
      depends_on: ["review"],
    },
  ],
} as const;

describe("create_roadmap", () => {
  it("creates the initial Roadmap and its Nodes atomically with Navo-generated identities", async () => {
    const ctx = await createContext();
    const project = ctx.projects.create({ name: "Project", goal: "Ship a backend" });

    const result = await ctx.tools.execute(
      toolCall("create-roadmap", CREATE_ROADMAP_TOOL_NAME, initialProposal),
      signal,
      { sessionId: project.mainSessionId, allowedTools: [CREATE_ROADMAP_TOOL_NAME] },
    );

    if (result.kind !== "success") throw new Error("create_roadmap unexpectedly failed");
    const roadmap = ctx.roadmaps.get(project.id);
    const nodes = ctx.nodes.getByProject(project.id);
    expect(roadmap?.revision).toBe(1);
    expect(nodes).toHaveLength(3);
    expect(roadmap?.graph.definition.nodes).toEqual(nodes.map((node) => node.node.id));
    expect(nodes.map((node) => node.status)).toEqual(["idle", "locked", "locked"]);
    expect(nodes.map((node) => String(node.node.id))).not.toContain("research");
    expect(ctx.roadmaps.getEvents(project.id)[0]?.reason).toBe("Initial execution plan");

    expect(result.artifact).toMatchObject({
      state: "ready",
      version: 1,
      nodes: [
        {
          title: "Research architecture",
          goal: "Understand the existing architecture and constraints.",
          done_when: ["Architecture constraints are documented"],
          required: true,
          status: "idle",
          depends_on: [],
        },
        {
          title: "Review architecture",
          goal: "Agree on the architecture before building.",
          done_when: ["Architecture is approved"],
          required: true,
          status: "locked",
        },
        {
          title: "Build prototype",
          goal: "Implement the first working prototype.",
          done_when: ["Prototype runs", "Integration path is documented"],
          required: false,
          status: "locked",
        },
      ],
    });
    expect(JSON.stringify(result.artifact)).not.toContain("sessionId");
    expect(JSON.stringify(result.artifact)).not.toContain("confirmation");
  });

  it("publishes one flat Node shape and rejects legacy kind or control fields", async () => {
    const ctx = await createContext();
    const project = ctx.projects.create({ name: "Project", goal: "Flat plan" });
    const schema = ctx.tools.schemas([CREATE_ROADMAP_TOOL_NAME])[0]!.parameters as {
      properties: { nodes: { items: { required: string[]; properties: Record<string, unknown>; additionalProperties: boolean } } };
    };
    const item = schema.properties.nodes.items;
    expect(item.required).toEqual(["key", "title", "goal", "done_when", "required", "depends_on"]);
    expect(Object.keys(item.properties).sort()).toEqual(item.required.slice().sort());
    expect(item.additionalProperties).toBe(false);

    const [first] = initialProposal.nodes;
    for (const extra of [{ kind: "work" }, { control: "checkpoint" }]) {
      const result = await ctx.tools.execute(
        toolCall("legacy-roadmap", CREATE_ROADMAP_TOOL_NAME, { reason: "Legacy shape", nodes: [{ ...first, ...extra }] }),
        signal,
        { sessionId: project.mainSessionId, allowedTools: [CREATE_ROADMAP_TOOL_NAME] },
      );
      expect(result.kind).toBe("failure");
    }
    expect(ctx.roadmaps.get(project.id)).toBeUndefined();
    expect(ctx.nodes.getByProject(project.id)).toEqual([]);
  });

  it("rejects cyclic dependencies without leaving orphan Nodes or a partial Roadmap", async () => {
    const ctx = await createContext();
    const project = ctx.projects.create({ name: "Project", goal: "Protected plan" });

    const result = await ctx.tools.execute(
      toolCall("cyclic-roadmap", CREATE_ROADMAP_TOOL_NAME, {
        reason: "Bad cycle",
        nodes: [
          {
            key: "a", title: "A", goal: "Do A", done_when: ["A done"],
            required: true, depends_on: ["b"],
          },
          {
            key: "b", title: "B", goal: "Do B", done_when: ["B done"],
            required: true, depends_on: ["a"],
          },
        ],
      }),
      signal,
      { sessionId: project.mainSessionId, allowedTools: [CREATE_ROADMAP_TOOL_NAME] },
    );

    if (result.kind !== "failure") throw new Error("cyclic create_roadmap unexpectedly succeeded");
    expect(JSON.stringify(result.block.content)).toContain("dependencies contain a cycle");
    expect(ctx.roadmaps.get(project.id)).toBeUndefined();
    expect(ctx.nodes.getByProject(project.id)).toEqual([]);
  });

  it("does not replace an existing Roadmap", async () => {
    const ctx = await createContext();
    const project = ctx.projects.create({ name: "Project", goal: "Stable plan" });

    const first = await ctx.tools.execute(
      toolCall("first-roadmap", CREATE_ROADMAP_TOOL_NAME, initialProposal),
      signal,
      { sessionId: project.mainSessionId, allowedTools: [CREATE_ROADMAP_TOOL_NAME] },
    );
    if (first.kind !== "success") throw new Error("initial create_roadmap unexpectedly failed");
    const before = ctx.roadmaps.get(project.id)!;
    const nodeIds = ctx.nodes.getByProject(project.id).map((node) => node.node.id);

    const second = await ctx.tools.execute(
      toolCall("replace-roadmap", CREATE_ROADMAP_TOOL_NAME, {
        reason: "Replace it",
        nodes: [{
          key: "replacement", title: "Replacement", goal: "Replace plan",
          done_when: ["Replacement done"], required: true, depends_on: [],
        }],
      }),
      signal,
      { sessionId: project.mainSessionId, allowedTools: [CREATE_ROADMAP_TOOL_NAME] },
    );

    if (second.kind !== "failure") throw new Error("create_roadmap unexpectedly replaced an existing Roadmap");
    expect(JSON.stringify(second.block.content)).toContain("already exists");
    expect(ctx.roadmaps.get(project.id)).toBe(before);
    expect(ctx.nodes.getByProject(project.id).map((node) => node.node.id)).toEqual(nodeIds);
  });

  it("refuses to plan before the Project goal is confirmed, even through the store", async () => {
    const ctx = await createContext();
    const project = ctx.projects.create({ name: "Project", goal: null });

    const result = await ctx.tools.execute(
      toolCall("early-roadmap", CREATE_ROADMAP_TOOL_NAME, initialProposal),
      signal,
      { sessionId: project.mainSessionId, allowedTools: [CREATE_ROADMAP_TOOL_NAME] },
    );

    if (result.kind !== "failure") throw new Error("create_roadmap unexpectedly planned without a goal");
    expect(JSON.stringify(result.block.content)).toContain("goal is not confirmed yet");
    expect(ctx.roadmaps.get(project.id)).toBeUndefined();
    expect(ctx.nodes.getByProject(project.id)).toEqual([]);
    expect(() => ctx.roadmaps.create({ definition: { projectId: project.id, nodes: [], edges: [] }, reason: "Bypass" }))
      .toThrow(expect.objectContaining({ code: "goal-required" }));
  });

  it("rejects a Node Session even if create_roadmap is dispatched directly", async () => {
    const ctx = await createContext();
    const project = ctx.projects.create({ name: "Project", goal: "Protected Project" });
    const node = ctx.nodes.create({
      projectId: project.id,
      objective: {
        title: "Worker",
        description: "Execute assigned work.",
        acceptanceCriteria: ["Work reported"],
      },
    });
    ctx.nodes.unlock(node.node.id, "Ready");
    const nodeSession = createSessionId("node-create-roadmap");
    ctx.nodes.bindSession(node.node.id, nodeSession);

    const result = await ctx.tools.execute(
      toolCall("node-create-roadmap", CREATE_ROADMAP_TOOL_NAME, initialProposal),
      signal,
      { sessionId: nodeSession, allowedTools: [CREATE_ROADMAP_TOOL_NAME] },
    );

    if (result.kind !== "failure") throw new Error("Node Session unexpectedly used create_roadmap");
    expect(JSON.stringify(result.block.content)).toContain("available only to the Main Agent");
    expect(ctx.roadmaps.get(project.id)).toBeUndefined();
  });
});
