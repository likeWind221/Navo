import { useCatalog } from "../chat/Catalog";
import { useEffect, useId, useRef, useState } from "react";
import { BrainCircuit, ExternalLink, Eye, EyeOff, Info, X } from "lucide-react";
import { Badge, Button, Dialog, DialogClose, DialogContent, Input, Select, useToast } from "@/ui";
import { requestFailure } from "../api/api";
import {
  clearModelSettings, readModelSettings, saveModelSettings, testModelSettings,
  type ModelId, type ModelSettings,
} from "../api/model";
import deepseekLogo from "../assets/deepseek.svg";
import styles from "./Settings.module.css";

const legacyStorageKey = "navo:model:deepseek:v1";
const defaultBaseUrl = "https://api.deepseek.com";

function legacyKey(): string {
  try {
    const raw = localStorage.getItem(legacyStorageKey);
    if (raw === null) return "";
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || !("apiKey" in value) || typeof value.apiKey !== "string") return "";
    if ("baseUrl" in value && value.baseUrl !== defaultBaseUrl) return "";
    return value.apiKey.trim();
  } catch {
    return "";
  }
}

export function Settings({ open, onOpenChange }: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}): React.JSX.Element {
  return <Dialog open={open} onOpenChange={onOpenChange}>
    {open && <ModelSettingsForm />}
  </Dialog>;
}

function ModelSettingsForm(): React.JSX.Element {
  const { catalog, update } = useCatalog();
  const [providerId, setProviderId] = useState(catalog?.current.provider ?? "");
  const provider = catalog?.providers.find(item => item.id === providerId);
  const modelOptions = provider?.models
    .map(item => ({ value: item.id, label: item.name })) ?? [];
  const titleId = useId();
  const formId = useId();
  const { toast } = useToast();
  const [config, setConfig] = useState<ModelSettings | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState<ModelId>(catalog?.current.model ?? "");
  const [revealed, setRevealed] = useState(false);
  const [pending, setPending] = useState<"save" | "clear" | "test" | null>(null);
  const [readError, setReadError] = useState<string | null>(null);
  const lifecycle = useRef<AbortController | null>(null);
  const active = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    lifecycle.current = controller;
    void readModelSettings(signal).then(next => {
      if (signal.aborted) return;
      setConfig(next);
      setProviderId(next.provider);
      setModel(next.model);
      if (next.provider === "deepseek" && !next.hasApiKey) setApiKey(legacyKey());
    }).catch(error => {
      if (!signal.aborted) setReadError(requestFailure(error).message);
    });
    return () => controller.abort();
  }, []);

  async function submit(action: "save" | "clear" | "test"): Promise<void> {
    const signal = lifecycle.current?.signal;
    if (!config || !signal || signal.aborted || active.current) return;
    const key = apiKey.trim();
    const input = { provider: providerId, model: selectedModel, ...(key && { apiKey: key }) };
    active.current = true;
    setPending(action);
    try {
      if (action === "test") {
        await testModelSettings(input, signal);
        if (!signal.aborted) toast(`${provider?.name ?? providerId} 连接测试通过。`, { tone: "success" });
        return;
      }
      const next = action === "save" ? await saveModelSettings(input, signal) : await clearModelSettings(signal);
      if (signal.aborted) return;
      setConfig(next);
      setApiKey("");
      setProviderId(next.provider);
      setModel(next.model);
      update(next);
      setRevealed(false);
      try {
        localStorage.removeItem(legacyStorageKey);
      } catch {
        toast("无法清除旧版浏览器配置。", { tone: "danger" });
      }
      toast(action === "save" ? `${provider?.name ?? providerId} 模型配置已保存。` : "已清除模型配置。", { tone: "success" });
    } catch (error) {
      if (!signal.aborted) toast(requestFailure(error).message, { tone: "danger" });
    } finally {
      active.current = false;
      if (!signal.aborted) setPending(null);
    }
  }

  const disabled = config === null || pending !== null;
  const configured = config?.provider === providerId && config.hasApiKey;
  const selectedModel = modelOptions.some(item => item.value === model) ? model : modelOptions[0]?.value ?? "";
  const canUseKey = selectedModel && (configured || apiKey.trim() !== "");
  return <DialogContent size="lg" className={styles.settingsDialog} labelledBy={titleId}>
      <div className={styles.frame}>
        <header className={styles.header}>
          <h2 id={titleId}>设置</h2>
          <DialogClose className={styles.close} aria-label="关闭设置">
            <X aria-hidden="true" />
          </DialogClose>
        </header>
        <div className={styles.body}>
          <nav className={styles.nav} aria-label="设置分类">
            <button type="button" className={styles.navItem} aria-current="page">
              <BrainCircuit aria-hidden="true" />
              <span>模型接入</span>
            </button>
          </nav>
          <section className={styles.content} aria-labelledby={`${formId}-heading`}>
            <div className={styles.contentInner}>
              <div className={styles.heading}>
                <span className={styles.eyebrow}>设置 / 模型接入</span>
                <h3 id={`${formId}-heading`}>模型接入</h3>
                <p className={styles.lead}>配置 Agent 聊天使用的模型服务。</p>
              </div>

              <div className={styles.provider}>
                <div className={styles.providerHead}>
                  {catalog && catalog.providers.length > 1
                    ? <Select
                        label="提供商"
                        size="md"
                        options={catalog.providers.map(item => ({ value: item.id, label: item.name }))}
                        value={providerId}
                        disabled={disabled}
                        onValueChange={id => {
                          setProviderId(id);
                          setApiKey("");
                          setRevealed(false);
                          setModel(id === config?.provider ? config.model : "");
                        }}
                      />
                    : providerId === "deepseek" ? <img className={styles.logo} src={deepseekLogo} alt="DeepSeek" /> : provider?.name}
                  <Badge variant={configured ? "success" : "outline"}>
                    {config ? (configured ? "已配置" : "未配置") : (readError ? "无法读取" : "读取中")}
                  </Badge>
                </div>
                <p className={styles.providerDesc}>通过 {provider?.name ?? providerId} 官方 API 为 Agent 提供推理能力。</p>

                <div className={styles.fields}>
                  <div className={styles.field}>
                    <label className={styles.label} htmlFor={`${formId}-key`}>API Key</label>
                    <div className={styles.secret}>
                      <Input
                        id={`${formId}-key`}
                        className={styles.keyInput}
                        type={revealed ? "text" : "password"}
                        value={apiKey}
                        placeholder={configured ? "••••••••" : "sk-…"}
                        disabled={disabled}
                        autoComplete="off"
                        spellCheck={false}
                        aria-describedby={`${formId}-key-hint`}
                        onChange={event => setApiKey(event.target.value)}
                      />
                      <button
                        type="button"
                        className={styles.reveal}
                        aria-label={revealed ? "隐藏 API Key" : "显示 API Key"}
                        aria-pressed={revealed}
                        disabled={disabled || apiKey === ""}
                        onClick={() => setRevealed(value => !value)}
                      >{revealed ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}</button>
                    </div>
                    <p className={styles.hint} id={`${formId}-key-hint`}>
                      {providerId === "deepseek" && <>在
                      <a href="https://platform.deepseek.com/api_keys" target="_blank" rel="noreferrer">
                        DeepSeek 开放平台
                        <ExternalLink aria-hidden="true" />
                      </a>
                      创建。</>}密钥由本机 Host 加密保存。{configured ? "留空会保留已保存的 Key。" : ""}
                    </p>
                  </div>

                  <div className={styles.fieldRow}>
                    <div className={styles.field}>
                      <label className={styles.label} htmlFor={`${formId}-base`}>API 地址</label>
                      <Input
                        id={`${formId}-base`}
                        value={provider?.baseUrl ?? (config?.provider === providerId ? config.baseUrl : "")}
                        readOnly
                      />
                    </div>
                    <div className={styles.field}>
                      <span className={styles.label}>模型</span>
                      <Select
                        label="模型"
                        size="md"
                        className={styles.modelSelect}
                        value={selectedModel}
                        options={modelOptions}
                        disabled={disabled}
                        onValueChange={setModel}
                      />
                    </div>
                  </div>
                </div>

                <p className={styles.note}>
                  <Info aria-hidden="true" />
                  <span>{readError ?? "保存后从下一条聊天消息起生效。测试连接会发送一次短请求。"}</span>
                </p>

                <div className={styles.actions}>
                  <Button variant="ghost" disabled={disabled} onClick={() => void submit("clear")}>
                    {pending === "clear" ? "清除中…" : "清除配置"}
                  </Button>
                  <Button variant="ghost" disabled={disabled || !canUseKey} onClick={() => void submit("test")}>
                    {pending === "test" ? "测试中…" : "测试连接"}
                  </Button>
                  <Button disabled={disabled || !canUseKey} onClick={() => void submit("save")}>
                    {pending === "save" ? "保存中…" : "保存配置"}
                  </Button>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
  </DialogContent>;
}
