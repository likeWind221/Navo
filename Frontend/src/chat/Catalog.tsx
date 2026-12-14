import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { readModelCatalog, type ModelCatalog, type ModelSettings } from "../api/model";

const CatalogContext = createContext<{
  catalog: ModelCatalog | null;
  failed: boolean;
  retry: () => void;
  update: (current: ModelSettings) => void;
} | null>(null);

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [catalog, setCatalog] = useState<ModelCatalog | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    queueMicrotask(() => {
      if (signal.aborted) return;
      void readModelCatalog(signal).then(data => {
        if (!signal.aborted) setCatalog(data);
      }).catch(() => {
        if (!signal.aborted) setFailed(true);
      });
    });
    return () => controller.abort();
  }, [attempt]);

  function retry() {
    setFailed(false);
    setAttempt(value => value + 1);
  }

  function update(current: ModelSettings) {
    retry();
    setCatalog(previous => previous && { ...previous, current });
  }

  return <CatalogContext.Provider value={{ catalog, failed, retry, update }}>{children}</CatalogContext.Provider>;
}

export function useCatalog() {
  const value = useContext(CatalogContext);
  if (!value) throw new Error("Missing CatalogProvider");
  const { catalog, failed } = value;
  const ready = !failed && !!catalog?.current.hasApiKey &&
    catalog.providers.some(provider => provider.id === catalog.current.provider && provider.models.length > 0);
  return { ...value, ready };
}
