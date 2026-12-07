import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { NodeV1, ProjectDetailV1 } from "../../../../rpc/project.js";
import type { DesktopProjectApi } from "../../../shared/project.js";
import type { DesktopResourceApi } from "../../../shared/resource.js";
import { Icon } from "../../ui/Icon";
import { RoadmapMap } from "./Map";
import { statusLabels } from "./map/model";
import type { MapGraph } from "./map/model";
import styles from "./workspace.module.css";
import { ProjectConversation } from "./Conversation";
import { ProjectRuntime } from "./runtime.js";
import type { ProjectChatTarget } from "./runtime/turns.js";
import { nodeExecutionHint, nodeHasSubmission } from "./Node";
import { NodeReview } from "./node/Review";
import type { NodeReviewAction } from "./node/Review";
import nodeStyles from "./node/style.module.css";
import { ResourceLibrary } from "./resource/Library";
import { useResourceOperations } from "./resource/operations";

type Message = { role: "user" | "assistant"; text: string };

interface NodePanels {
  readonly initialNodeId: string | null;
  readonly onSelect: (nodeId: string | null) => void;
  readonly render: (node: NodeV1) => ReactNode;
}

export function ProjectWorkspace({ detail: initialDetail, api, resource, runtime, demo, previewControls, nodePanels }: {
  readonly detail: ProjectDetailV1;
  readonly api?: DesktopProjectApi | undefined;
  readonly resource?: DesktopResourceApi | undefined;
  readonly runtime?: ProjectRuntime | undefined;
  readonly demo?: MapGraph;
  readonly previewControls?: ReactNode;
  readonly nodePanels?: NodePanels;
}): React.JSX.Element {
  const projectRuntime = useMemo(() => runtime ?? new ProjectRuntime(api), [runtime, api]);
  const [snapshot, setSnapshot] = useState(() => projectRuntime.snapshot(initialDetail.project.projectId, initialDetail));
  const usesDesktopRuntime = nodePanels === undefined;
  const detail = usesDesktopRuntime ? snapshot.detail ?? initialDetail : initialDetail;
  useEffect(() => runtime === undefined ? () => projectRuntime.disconnect() : undefined, [projectRuntime, runtime]);
  useEffect(() => {
    if (!usesDesktopRuntime) return;
    return projectRuntime.subscribe(initialDetail.project.projectId, initialDetail, () => {
      setSnapshot(projectRuntime.snapshot(initialDetail.project.projectId, initialDetail));
    });
  }, [projectRuntime, initialDetail, usesDesktopRuntime]);
  const graph = useMemo<MapGraph>(() => demo ?? {
    nodes: detail.roadmap?.nodes.map(node => ({ id: node.nodeId, title: node.title, note: node.description, status: statusLabels[node.status], requirement: node.requirement })) ?? [],
    edges: detail.roadmap?.edges ?? [],
  }, [demo, detail.roadmap]);
  const nodes = graph.nodes;
  const project = detail.project;
  const resourceOperations = useResourceOperations(resource, project.projectId);
  const [showDemo, setShowDemo] = useState(Boolean(demo));
  const planned = nodes.length > 0 && (demo ? showDemo : true);
  const initialNode = nodes.find(item => item.id === nodePanels?.initialNodeId);
  const [active, setActive] = useState(() => initialNode?.id ?? "main");
  const [opened, setOpened] = useState<string[]>(() => initialNode === undefined ? [] : [initialNode.id]);
  const [visible, setVisible] = useState(() => nodePanels === undefined || initialNode !== undefined ||
    (typeof window !== "undefined" && !window.matchMedia("(max-width: 820px)").matches));
  const [full, setFull] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const resourceButton = useRef<HTMLButtonElement>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [messages, setMessages] = useState<Record<string, Message[]>>({});
  const node = nodes.find(item => item.id === active);
  const selectedNode = !demo ? detail.roadmap?.nodes.find(item => item.nodeId === active) : undefined;
  const target = useMemo<ProjectChatTarget>(() => selectedNode === undefined
    ? { kind: "main" }
    : { kind: "node", nodeId: selectedNode.nodeId }, [selectedNode?.nodeId]);
  const reviewTarget = useMemo<ProjectChatTarget | null>(() => selectedNode === undefined
    ? null
    : { kind: "review", nodeId: selectedNode.nodeId }, [selectedNode?.nodeId]);
  const reviewSnapshot = selectedNode === undefined ? null : projectRuntime.reviewSnapshot(project.projectId, selectedNode.nodeId);
  const reviewTurn = reviewTarget === null ? null : projectRuntime.targetSnapshot(project.projectId, reviewTarget);
  const showNodeReview = selectedNode !== undefined && nodeHasSubmission(selectedNode);
  const title = node?.title ?? "Main";
  const nodeNumber = String(nodes.findIndex(item => item.id === active) + 1).padStart(2, "0");

  useEffect(() => {
    const ids = new Set(nodes.map(item => item.id));
    setOpened(previous => previous.filter(id => ids.has(id)));
    setActive(previous => previous === "main" || ids.has(previous) ? previous : "main");
  }, [nodes]);

  function openNode(id: string): void {
    setOpened(previous => previous.includes(id) ? previous : [...previous, id]);
    select(id);
    setVisible(true);
  }

  function select(id: string): void {
    setActive(id);
    nodePanels?.onSelect(id === "main" ? null : id);
  }

  function closeNode(id: string): void {
    setOpened(previous => previous.filter(value => value !== id));
    if (active === id) select("main");
  }

  function openReview(current: NodeV1): void {
    if (!current.actions.review) return;
    const nextTarget = { kind: "review" as const, nodeId: current.nodeId };
    const snapshot = projectRuntime.targetSnapshot(project.projectId, nextTarget);
    if (snapshot.busy) return;
    if (snapshot.draft.trim() === "") {
      projectRuntime.setDraft(project.projectId, nextTarget, "请复盘这个节点的提交成果和完成标准。");
    }
    projectRuntime.send(project.projectId, nextTarget);
  }

  async function reviewNode(current: NodeV1, action: NodeReviewAction, reason: string): Promise<boolean> {
    const result = await projectRuntime.review(project.projectId, current.nodeId, action, reason, current.revision);
    return result.type === "ok";
  }

  function send(): void {
    const value = drafts[active]?.trim();
    if (!value) return;
    setMessages(previous => ({ ...previous, [active]: [...(previous[active] ?? []),
      { role: "user", text: value },
      { role: "assistant", text: active === "main" ? "我会围绕研究目标继续调整路线。你可以点击中间的节点，查看该任务的工作会话。" : "已记录这条要求。这里将承载该节点的执行对话、工具过程与结果。" },
    ] }));
    setDrafts(previous => ({ ...previous, [active]: "" }));
  }

  function closeLibrary(): void {
    setLibraryOpen(false);
    requestAnimationFrame(() => resourceButton.current?.focus());
  }

  return <article className={styles.project} data-panel={visible} data-full={full} data-node={selectedNode !== undefined} aria-label={`项目 ${project.name}`}>
    <header className={styles.mapHeader}>
      <div className={styles.eyebrow}>RESEARCH WORKSPACE</div>
      <h1>{project.name}</h1>
      <p>{project.goal ?? "目标待确定"}</p>
      <div className={styles.mapTools}><span><Icon name="map" />Roadmap <small>执行路线</small>{detail.roadmap && <small>v{detail.roadmap.revision}</small>}</span>
        <span>{planned ? `${nodes.length} 座岛屿 · ${nodes.filter(item => item.status === "已完成").length} 个已完成 · ${nodes.filter(item => item.status === "已跳过").length} 个跳过` : detail.roadmap === null ? "尚未规划" : "路线已创建"}</span></div>
      {previewControls && <div className={styles.previewTools}>{previewControls}</div>}
    </header>
    <RoadmapMap graph={graph} active={active} planned={planned} onOpen={openNode} failure={snapshot.followFailure} onReconnect={() => projectRuntime.reconnect(project.projectId, detail)}>
      <div className={styles.empty}>
        <span className={styles.emptyIcon}><Icon name="guide" /></span>
        <span className={styles.eyebrow}>YOUR NEXT EXPLORATION</span>
        <h2>{demo && nodes.length === 0 ? "还没有节点岛屿" : detail.roadmap === null ? "从一个目标，走向一条路线" : "项目路线已创建"}</h2>
        <p>{demo && nodes.length === 0 ? "点击上方「新增岛屿」，看看路线如何生长。" : detail.roadmap === null ? "规划完成后，你的任务、依赖与进度会在这里展开。" : "当前路线没有工作节点，可以与 Main 讨论并补充任务。"}</p>
        {demo && nodes.length > 0 && <button onClick={() => setShowDemo(true)}>查看示例路线 <Icon name="arrow" /></button>}
      </div>
    </RoadmapMap>
    <footer className={styles.mapFoot}>
      <span><i />{demo ? "示例数据" : project.status === "active" ? "进行中" : "已归档"}</span>
      {demo && <button onClick={() => setShowDemo(value => !value)}>{planned ? "查看规划前空态" : "显示示例路线"}</button>}
      <span className={styles.dragHint}>左键旋转 · 滚轮缩放 · 右键平移</span>
    </footer>
    {!visible && <button className={styles.restore} aria-label="展开会话面板" onClick={() => setVisible(true)}><Icon name="chat" /><span>{title}</span><Icon name="chevron" /></button>}
    {(visible || nodePanels !== undefined) && <aside className={styles.panel} hidden={!visible} data-full={full} aria-label="项目会话面板">
      <nav className={styles.rail} aria-label="项目内会话">
        <button className={styles.mainButton} aria-label="切换到 Main" aria-pressed={active === "main"} onClick={() => select("main")}>Main</button>
        {opened.map(id => <div key={id} className={styles.railNode} data-active={active === id}>
          <button title={nodes.find(item => item.id === id)?.title} aria-label={`切换到 ${nodes.find(item => item.id === id)?.title}`} onClick={() => select(id)}>Node {String(nodes.findIndex(item => item.id === id) + 1).padStart(2, "0")}</button>
          <button className={styles.closeNode} aria-label={`关闭 ${nodes.find(item => item.id === id)?.title}`} onClick={() => closeNode(id)}><Icon name="close" /></button>
        </div>)}
        <div className={styles.railTools}>
          <button ref={resourceButton} disabled={resource === undefined} aria-label={resource === undefined ? "资料库仅在桌面应用中可用" : "打开资料库"} aria-haspopup="dialog" aria-expanded={libraryOpen} title={resource === undefined ? "资料库仅在桌面应用中可用" : "打开资料库"} onClick={() => setLibraryOpen(true)}><Icon name="folder" /></button>
          <button aria-label={full ? "恢复普通宽度" : "完全展开会话面板"} title={full ? "恢复普通宽度" : "完全展开"} onClick={() => setFull(value => !value)}><Icon name={full ? "minimize" : "maximize"} /></button>
          <button aria-label="收起会话面板" title="收起会话面板" onClick={() => setVisible(false)}><Icon name="chevron" /></button>
        </div>
      </nav>
      <div className={styles.conversation}>
        {demo && <div className={styles.messages}>
          <div className={styles.nodeHeading}><span className={styles.nodeBadge} data-node={Boolean(node)}>{node ? nodeNumber : <Icon name="guide" />}</span><div><small>{node ? "NODE WORKSPACE" : "MAIN AGENT"}</small><h2>{node ? title : "一起探索下一步"}</h2></div></div>
          <div className={styles.context}><span>{node ? "当前节点" : "项目目标"}</span><p>{node?.note ?? project.goal ?? "目标待确定"}</p>{node && demo && <small>验收条件：提供可检查的结果与来源证据。</small>}</div>
          {demo ? <div className={styles.assistant}><div className={styles.author}><span>N</span><strong>{node ? "Node" : "Main"}</strong><small>工作会话</small></div><div>
            <p>{node ? `我们将围绕「${node.title}」展开工作。你可以补充要求，或明确发起这一步的执行。` : "我们先确认这项研究的目标与边界，再把它拆成可以逐步执行和验证的路线。"}</p>
            <p>{node ? "切回 Main 可以讨论整体路线。关闭这个会话入口后，草稿与内容仍会保留。" : "规划完成后，点击路线上的任意节点，就能在这里切换到它的工作会话。"}</p>
          </div></div> : node ? <div className={styles.assistant}><p>节点工作会话将在 F5.6 接入。</p></div> : null}
          {(messages[active] ?? []).map((message, index) => <div key={index} className={message.role === "user" ? styles.user : styles.reply}>{message.text}</div>)}
          {demo && nodes.length > 0 && !node && !planned && <button className={styles.planButton} onClick={() => setShowDemo(true)}>生成示例路线 <Icon name="arrow" /></button>}
          {node && <div className={styles.nodeHint}>原型仅展示交互，不启动 Agent 或修改节点状态。</div>}
        </div>}
        {nodePanels !== undefined && detail.roadmap?.nodes.filter(item => opened.includes(item.nodeId)).map(item =>
          <div key={item.nodeId} className={styles.nodeWorkspace} hidden={active !== item.nodeId}>{nodePanels.render(item)}</div>
        )}
        {nodePanels === undefined && !demo && selectedNode && detail.roadmap && <div className={styles.nodeWorkspace}>
          <div className={styles.nodeChat}>
            <div className={styles.nodeConversation}>
              <ProjectConversation key={`node-${selectedNode.nodeId}`} runtime={projectRuntime} projectId={project.projectId} detail={detail} target={target} reviewTarget={reviewTarget}
                disabled={!selectedNode.actions.run} disabledHint={nodeExecutionHint(selectedNode)} placeholder="继续这个节点的工作，或说明验收前要补充什么…"
                afterMessages={showNodeReview && <div className={`${nodeStyles.details} ${nodeStyles.reviewCard}`}><NodeReview node={selectedNode} controls={{
                  busy: reviewSnapshot?.busy ?? false,
                  failure: reviewSnapshot?.failure ?? null,
                  mainReviewBusy: reviewTurn?.busy ?? false,
                  onReview: (action, reason) => reviewNode(selectedNode, action, reason),
                  onAskMain: () => openReview(selectedNode),
                  onDismissFailure: () => projectRuntime.dismissReviewFailure(project.projectId, selectedNode.nodeId),
                }} /></div>} />
            </div>
          </div>
        </div>}
        {!demo && !selectedNode && (nodePanels === undefined
          ? <div className={styles.liveConversation}><ProjectConversation key="main" runtime={projectRuntime} projectId={project.projectId} detail={detail} target={target} /></div>
          : <div className={styles.messages}><p>从路线图打开节点并开始执行。Main 对话可在桌面工作区使用。</p></div>)}
        {!demo ? null : <div className={styles.composer}>
          <textarea aria-label={`${title} 草稿`} placeholder={node ? "补充这个节点的要求…" : "与 Main 讨论目标与路线…"} value={drafts[active] ?? ""} onChange={event => setDrafts(previous => ({ ...previous, [active]: event.target.value }))} />
          <div><span>{demo ? "原型演示 · 不调用模型" : "草稿 · 对话发送即将开放"}</span><button aria-label={demo ? "发送示例消息" : "发送消息"} disabled={!demo || !drafts[active]?.trim()} onClick={send}><Icon name="arrow" /></button></div>
        </div>}
      </div>
    </aside>}
    {libraryOpen && resource !== undefined && <ResourceLibrary api={resource} projectId={project.projectId} operations={resourceOperations} onClose={closeLibrary} />}
  </article>;
}
