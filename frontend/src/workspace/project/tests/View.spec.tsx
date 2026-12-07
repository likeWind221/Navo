import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { ProjectCreate } from "../Create.js";
import { ProjectDetailView } from "../Detail.js";
import { ProjectNotice } from "../Notice.js";
import { ProjectWorkspace } from "../Workspace.js";
import type { ProjectDetailV1 } from "../../../../../rpc/project.js";

const project = {
  projectId: "project-1",
  name: "调研",
  goal: "整理资料",
  workspaceRoot: null,
  status: "active" as const,
  revision: 1,
  createdAt: "2026-10-08T00:00:00.000Z",
};

const plannedDetail: ProjectDetailV1 = { project, main: { sessionId: "s-1", turnActive: false }, roadmap: {
  revision: 1, edges: [], nodes: [{
    nodeId: "real-node", revision: 1, requirement: "required", status: "idle", title: "真实任务", description: "现有快照中的节点",
    acceptanceCriteria: [], hasSession: false, turnActive: false,
    actions: { run: true, complete: false, skip: false, rework: false, review: false },
    confirmation: null, submission: null, pendingFeedback: null, review: null, reworkCount: 0, reviewPending: false,
  }],
} };

describe("ProjectDetailView", () => {
  it("renders islands from the existing roadmap snapshot without enabling demo controls", () => {
    const markup = renderToStaticMarkup(<ProjectDetailView onRetry={vi.fn()} state={{
      status: "ready",
      detail: plannedDetail,
    }} />);
    expect(markup).toContain('data-node-id="real-node"');
    expect(markup).toContain("真实任务");
    expect(markup).toContain("1 座岛屿");
    expect(markup).not.toContain("新增岛屿");
    expect(markup).not.toContain("生成示例路线");
    expect(markup).toContain("输入你想探索的问题");
  });

  it("keeps the conversation panel without the former project summary chrome", () => {
    const markup = renderToStaticMarkup(<ProjectDetailView onRetry={vi.fn()} state={{
      status: "ready",
      detail: { project, main: { sessionId: "s-1", turnActive: false }, roadmap: null },
    }} />);

    expect(markup).toContain("调研");
    expect(markup).toContain("整理资料");
    expect(markup).toContain("项目会话面板");
    expect(markup).toContain("回到工作节点");
    expect(markup).toContain("输入你想探索的问题");
    expect(markup).not.toContain("Main <span>/</span> 项目会话");
    expect(markup).not.toContain("项目信息");
    expect(markup).not.toContain("一起探索下一步");
    expect(markup).not.toContain("MAIN AGENT");
    expect(markup).not.toContain("绑定中");
    expect(markup).not.toContain("dateTime=\"2026-10-08T00:00:00.000Z\"");
    expect(markup).not.toContain("生成示例路线");
    expect(markup).not.toContain("检索与整理文献");
  });

  it("shows a pending goal when the goal is not confirmed", () => {
    const markup = renderToStaticMarkup(<ProjectDetailView onRetry={vi.fn()} state={{
      status: "ready",
      detail: { project: { ...project, goal: null }, main: { sessionId: "s-1", turnActive: false }, roadmap: null },
    }} />);

    expect(markup).toContain("目标待确定");
  });

  it("shows a readable failure with retry", () => {
    const markup = renderToStaticMarkup(<ProjectDetailView onRetry={vi.fn()} state={{
      status: "failed", failure: { code: "project-not-found", message: "missing" },
    }} />);

    expect(markup).toContain("项目不存在或当前不可用");
    expect(markup).toContain("重试");
  });

  it("acknowledges an existing roadmap without inventing its display or progress", () => {
    const markup = renderToStaticMarkup(<ProjectDetailView onRetry={vi.fn()} state={{
      status: "ready",
      detail: { project, main: { sessionId: "s-1", turnActive: true }, roadmap: { revision: 1, nodes: [], edges: [] } },
    }} />);

    expect(markup).toContain("项目路线已创建");
    expect(markup).not.toContain("尚未规划");
    expect(markup).not.toContain("5 个节点");
    expect(markup).toContain("输入你想探索的问题");
  });
});

describe("ProjectWorkspace with HTTP node panels", () => {
  it("opens a linked node in the shared map and panel", () => {
    const render = vi.fn(node => <span>HTTP run panel for {node.nodeId}</span>);
    const markup = renderToStaticMarkup(<ProjectWorkspace detail={plannedDetail} nodePanels={{
      initialNodeId: "real-node", onSelect: vi.fn(), render,
    }} />);

    expect(markup).toMatch(/data-node-id="real-node"[^>]*data-selected="true"/);
    expect(markup).toContain('aria-label="切换到 真实任务"');
    expect(markup).toContain("HTTP run panel for real-node");
    expect(markup).not.toContain("输入你想探索的问题");
  });

  it("keeps the roadmap available for a stale node link", () => {
    const render = vi.fn();
    const markup = renderToStaticMarkup(<ProjectWorkspace detail={plannedDetail} nodePanels={{
      initialNodeId: "removed-node", onSelect: vi.fn(), render,
    }} />);

    expect(markup).toContain('data-node-id="real-node"');
    expect(markup).toContain('data-panel="false"');
    expect(render).not.toHaveBeenCalled();
  });
});

describe("ProjectNotice", () => {
  it("explains the empty in-memory list and hides itself once projects exist", () => {
    expect(renderToStaticMarkup(<ProjectNotice onRetry={vi.fn()} state={{ status: "ready", projects: [], failure: null }} />))
      .toContain("Host 重启后恢复");
    expect(renderToStaticMarkup(<ProjectNotice onRetry={vi.fn()} state={{ status: "ready", projects: [project], failure: null }} />))
      .toBe("");
    expect(renderToStaticMarkup(<ProjectNotice onRetry={vi.fn()} state={{
      status: "failed", projects: [project], failure: { code: "host-unavailable", message: "down" },
    }} />)).toContain("后端未连接");
  });
});

describe("ProjectCreate", () => {
  it("renders the required fields with contract limits", () => {
    const markup = renderToStaticMarkup(<ProjectCreate api={undefined} create={vi.fn()} onCreated={vi.fn()} onClose={vi.fn()} />);

    expect(markup).toContain("新建项目");
    expect(markup).toContain("maxLength=\"80\"");
    expect(markup).toContain("maxLength=\"8000\"");
    expect(markup).toContain("项目目标（可选）");
    expect(markup).toContain("可留空，之后在对话中与 Main 确认");
    expect(markup).toContain("尚未选择");
    expect(markup).toContain("创建项目");
  });
});
