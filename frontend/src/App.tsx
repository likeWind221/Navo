import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { WorkspaceShell } from "./workspace/Shell";
import type { WorkspaceEntry } from "./workspace/Shell";
import { ChatWorkspace } from "./workspace/Chat";
import { ProjectCreate } from "./workspace/project/Create";
import { ProjectDetail } from "./workspace/project/Detail";
import { ProjectNotice } from "./workspace/project/Notice";
import { useProjects } from "./workspace/project/hook";
import { ProjectRuntime } from "./workspace/project/runtime.js";
import { useLocalPaths } from "./workspace/Paths.js";
import { createWorkspaceApi } from "./api/workspace.js";
import type { WorkspaceApi } from "./api/workspace.js";

const DesignSample = import.meta.env.DEV
  ? lazy(() => import("./preview/Sample"))
  : null;

const WorkspacePreview = import.meta.env.DEV ? lazy(() => import("./preview/Workspace")) : null;
const ProjectPreview = import.meta.env.DEV ? lazy(() => import("./preview/Project")) : null;
const ResourcePreview = import.meta.env.DEV ? lazy(() => import("./preview/Resource")) : null;

export function App(): React.JSX.Element {
  if (ProjectPreview !== null && new URLSearchParams(window.location.search).get("preview") === "project") {
    return <Suspense fallback={<p>正在加载项目原型……</p>}><ProjectPreview /></Suspense>;
  }
  if (ResourcePreview !== null && new URLSearchParams(window.location.search).get("preview") === "resource") {
    return <Suspense fallback={<p>正在加载资料库验收页……</p>}><ResourcePreview /></Suspense>;
  }
  if (WorkspacePreview !== null && new URLSearchParams(window.location.search).get("preview") === "workspace") {
    return <Suspense fallback={<p>正在加载工作区……</p>}><WorkspacePreview /></Suspense>;
  }
  if (DesignSample !== null && new URLSearchParams(window.location.search).get("preview") === "design") {
    return (
      <Suspense fallback={<p className="placeholder" role="status">正在加载视觉样板……</p>}>
        <DesignSample />
      </Suspense>
    );
  }
  return <LocalWorkspace />;
}

function LocalWorkspace(): React.JSX.Element {
  const { pick, dialog } = useLocalPaths();
  const api = useMemo(() => createWorkspaceApi(pick), [pick]);
  return <>
    <AgentWorkspace api={api} />
    {dialog}
  </>;
}

function AgentWorkspace({ api }: { api: WorkspaceApi }): React.JSX.Element {
  const { agent, project, resource, session } = api;
  const runtime = useMemo(() => new ProjectRuntime(project, session), [project, session]);
  useEffect(() => {
    runtime.connect();
    return () => runtime.disconnect();
  }, [runtime]);
  const projects = useProjects(project);
  const [creating, setCreating] = useState(false);
  const [initialRoute] = useState(() => new URLSearchParams(location.search));
  const [openRequest, setOpenRequest] = useState<{ readonly id: string } | null>(null);
  const initialProject = initialRoute.get("project");
  useEffect(() => {
    if (initialProject !== null && projects.state.projects.some(entry => entry.projectId === initialProject)) {
      setOpenRequest(current => current ?? { id: projectEntryId(initialProject) });
    }
  }, [initialProject, projects.state.projects]);
  const entries: WorkspaceEntry[] = [
    { id: "current", title: "当前会话", kind: "session", content: <ChatWorkspace api={agent} /> },
    ...projects.state.projects.map((entry): WorkspaceEntry => ({
      id: projectEntryId(entry.projectId),
      title: entry.name,
      kind: "project",
      content: <ProjectDetail api={project} runtime={runtime} resource={resource} projectId={entry.projectId} initialNodeId={entry.projectId === initialProject ? initialRoute.get("node") : null} />,
    })),
  ];

  function created(projectId: string): void {
    setCreating(false);
    setOpenRequest({ id: projectEntryId(projectId) });
  }

  return <>
    <WorkspaceShell
      entries={entries}
      create={{ project: () => setCreating(true) }}
      notice={{ project: <ProjectNotice state={projects.state} onRetry={() => void projects.reload()} /> }}
      openRequest={openRequest}
    />
    {creating && <ProjectCreate api={project} create={projects.create} onCreated={created} onClose={() => setCreating(false)} />}
  </>;
}

function projectEntryId(projectId: string): string {
  return `project:${projectId}`;
}
