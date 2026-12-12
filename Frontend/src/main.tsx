import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { CatalogProvider } from "./chat/Catalog";
import { App } from "./App";
import "./styles.css";

const root = document.querySelector<HTMLDivElement>("#root");
if (root === null) throw new Error("Missing #root element");

createRoot(root).render(
  <StrictMode>
    <CatalogProvider><App /></CatalogProvider>
  </StrictMode>,
);
