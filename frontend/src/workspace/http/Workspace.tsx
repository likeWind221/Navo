import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { ProjectDetailV1, ProjectSummaryV1 } from "../../../../rpc/project.js";
import type { HttpHostConnection } from "../../../shared/http.js";
import { WorkspaceShell } from "../Shell";
import { ProjectWorkspace } from "../project/Workspace";
import { HttpNodeApi, messageOf } from "./client.js";
import { HttpNodePanel } from "./Node.js";
import { nodeRouteParams, updateNodeRoute } from "./route.js";
import styles from "./style.module.css";

interface Props {
  readonly connect?: (() => Promise<HttpHostConnection>) | undefined;
  readonly chooseFiles?: (() => Promise<readonly string[]>) | undefined;
  readonly onBack?: () => void;
}

export function HttpWorkspace({ connect, chooseFiles, onBack }: Props): React.JSX.Element {
  const [connection, setConnection] = useState<HttpHostConnection | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (connect === undefined) return;
    let disposed = false;
    void connect().then(
      value => { if (!disposed) setConnection(value); },
      cause => { if (!disposed) setError(messageOf(cause)); },
    );
    return () => { disposed = true; };
  }, [connect, attempt]);

  const footer = onBack && <button className={styles.link} onClick={onBack}>返回工作区</button>;
  if (connect === undefined) return <HttpProjects connection={undefined} chooseFiles={chooseFiles} footer={footer} />;
  if (connection !== null) return <HttpProjects connection={connection} chooseFiles={chooseFiles} footer={footer} />;
  return <WorkspaceShell projectOnly entries={[]} footer={footer}>
    <section className={styles.connection}>
      <h1>连接 Navo Host</h1>
      {error ? <p role="alert">{error} <button onClick={() => {
        setError("");
        setAttempt(value => value + 1);
      }}>重试</button></p> : <p role="status">正在连接本机 Host…</p>}
    </section>
  </WorkspaceShell>;
}

function HttpProjects({ connection, chooseFiles, footer }: {
  readonly connection: HttpHostConnection | undefined;
  readonly chooseFiles: Props["chooseFiles"];
  readonly footer: ReactNode;
}) {
  const api = useMemo(() => new HttpNodeApi(connection), [connection]);
  const [projects, setProjects] = useState<readonly ProjectSummaryV1[] | null>(null);
  const [initialRoute] = useState(() => {
    const params = nodeRouteParams();
    return { project: params.get("project"), node: params.get("node") };
  });
  const activeProject = useRef(initialRoute.project);
  const selectedNodes = useRef(new Map<string, string | null>(
    initialRoute.project === null ? [] : [[initialRoute.project, initialRoute.node]],
  ));
  const [openRequest, setOpenRequest] = useState<{ id: string } | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void api.projects(controller.signal).then(
      result => {
        if (controller.signal.aborted) return;
        setProjects(result.projects);
        const projectId = initialRoute.project;
        if (projectId !== null && result.projects.some(project => project.projectId === projectId)) {
          setOpenRequest({ id: projectId });
        }
      },
      cause => { if (!controller.signal.aborted) setError(messageOf(cause)); },
    );
    return () => controller.abort();
  }, [api, attempt, initialRoute]);

  function selectProject(projectId: string | null): void {
    activeProject.current = projectId;
    updateNodeRoute(params => {
      if (projectId === null) params.delete("project");
      else params.set("project", projectId);
      const nodeId = projectId === null ? null : selectedNodes.current.get(projectId);
      if (nodeId == null) params.delete("node");
      else params.set("node", nodeId);
    });
  }

  const notice = error ? <div className={styles.notice} role="alert">{error} <button className={styles.link} onClick={() => {
    setError("");
    setAttempt(value => value + 1);
  }}>重新加载</button></div> : projects === null ? <p className={styles.notice} role="status">正在加载项目……</p>
    : projects.length === 0 ? <p className={styles.notice}>暂无可访问的项目</p> : null;
  return <WorkspaceShell projectOnly entries={(projects ?? []).map(project => ({
    id: project.projectId,
    title: project.name,
    kind: "project",
    content: <HttpProject api={api} projectId={project.projectId} chooseFiles={chooseFiles}
      initialNodeId={selectedNodes.current.get(project.projectId) ?? null}
      onSelect={nodeId => {
        selectedNodes.current.set(project.projectId, nodeId);
        if (activeProject.current === project.projectId) selectProject(project.projectId);
      }} />,
  }))} notice={{ project: notice }} openRequest={openRequest} onActiveChange={selectProject} footer={footer} />;
}

function HttpProject({ api, projectId, initialNodeId, chooseFiles, onSelect }: {
  readonly api: HttpNodeApi;
  readonly projectId: string;
  readonly initialNodeId: string | null;
  readonly chooseFiles: Props["chooseFiles"];
  readonly onSelect: (nodeId: string | null) => void;
}) {
  const [detail, setDetail] = useState<ProjectDetailV1 | null>(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion(value => value + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    void api.project(projectId, controller.signal).then(value => {
      if (controller.signal.aborted) return;
      setDetail(value);
      setError("");
    }, cause => {
      if (!controller.signal.aborted) setError(messageOf(cause));
    });
    return () => controller.abort();
  }, [api, projectId, version]);

  const retry = error && <div role="alert">{error} <button type="button" className={styles.link} onClick={refresh}>重试</button></div>;
  if (detail === null) return <div className={styles.notice}>{retry || <p role="status">正在读取项目……</p>}</div>;
  return <ProjectWorkspace detail={detail} previewControls={retry} nodePanels={{
    initialNodeId,
    onSelect,
    render: node => <HttpNodePanel api={api} projectId={projectId} nodeId={node.nodeId} chooseFiles={chooseFiles} onRunChange={refresh} />,
  }} />;
}
