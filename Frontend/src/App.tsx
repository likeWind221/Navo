import { lazy, Suspense } from "react";
import { Discover } from "./discover/Discover";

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
  return <Discover />;
}
