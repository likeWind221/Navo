import { lazy, Suspense } from "react";
import { ToastProvider } from "./ui";
import { Discover } from "./discover/Discover";

const DesignSample = import.meta.env.DEV
  ? lazy(() => import("./preview/Sample"))
  : null;

const WorkspacePreview = import.meta.env.DEV ? lazy(() => import("./preview/Workspace")) : null;
const ProjectPreview = import.meta.env.DEV ? lazy(() => import("./preview/Project")) : null;
const ResourcePreview = import.meta.env.DEV ? lazy(() => import("./preview/Resource")) : null;

const preview = new URLSearchParams(window.location.search).get("preview");

function Pending({ label }: { readonly label: string }): React.JSX.Element {
  return <p role="status" style={{ padding: 32, color: "var(--fg-muted)" }}>{label}</p>;
}

function previewPage(): React.JSX.Element | null {
  if (ProjectPreview !== null && preview === "project") {
    return <Suspense fallback={<Pending label="正在加载项目原型……" />}><ProjectPreview /></Suspense>;
  }
  if (ResourcePreview !== null && preview === "resource") {
    return <Suspense fallback={<Pending label="正在加载资料库验收页……" />}><ResourcePreview /></Suspense>;
  }
  if (WorkspacePreview !== null && preview === "workspace") {
    return <Suspense fallback={<Pending label="正在加载工作区……" />}><WorkspacePreview /></Suspense>;
  }
  if (DesignSample !== null && preview === "design") {
    return <Suspense fallback={<Pending label="正在加载视觉样板……" />}><DesignSample /></Suspense>;
  }
  return null;
}

export function App(): React.JSX.Element {
  const page = previewPage();
  return <ToastProvider>{page ?? <Discover />}</ToastProvider>;
}
