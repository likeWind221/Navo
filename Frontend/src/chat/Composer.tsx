import { useCatalog } from "./Catalog";
import { saveModelChoice, type CatalogModel } from "../api/model";
import { useEffect, useId, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  FileText,
  Layers3,
  Plus,
  Search,
  Send,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import { IconButton } from "@/ui";
import { chatMessageLimit, type SourceScope, type ChatModelChoice as ModelChoice } from "../api/chat";
import deepseekLogo from "../assets/deepseek.svg";
import styles from "./Composer.module.css";

export interface ChatSource {
  readonly id: string;
  readonly name: string;
  readonly logo?: string | undefined;
  readonly connected: boolean;
}

interface Attachment {
  readonly id: string;
  readonly file: File;
}

const choiceKey = "navo:chat:model:v1";

function readChoice(): Partial<ModelChoice> {
  try {
    return JSON.parse(localStorage.getItem(choiceKey) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

function resolveChoice(provider: string, model: CatalogModel, preferred?: string): ModelChoice {
  const level = model.thinking.find(item => item.value === preferred)
    ?? model.thinking.find(item => item.value === model.defaultThinking)
    ?? model.thinking[0];
  return { provider, model: model.id, thinking: level?.value ?? "" };
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function Composer({
  draft,
  onDraftChange,
  sending,
  reading,
  exhausted,
  sources,
  onSend,
  onStop,
}: {
  readonly draft: string;
  readonly onDraftChange: (value: string) => void;
  readonly sending: boolean;
  readonly reading: boolean;
  readonly exhausted: boolean;
  readonly sources: readonly ChatSource[];
  readonly onSend: (choice: ModelChoice, source: SourceScope) => void;
  readonly onStop: () => void;
}): React.JSX.Element {
  const sourceMenuId = useId();
  const modelMenuId = useId();
  const searchId = useId();
  const { catalog, failed, retry, ready } = useCatalog();
  const [local, setLocal] = useState(readChoice);
  const [editedCatalog, setEditedCatalog] = useState<typeof catalog>(null);
  const [unsaved, setUnsaved] = useState(false);
  const saving = useRef(Promise.resolve());
  const preferred = editedCatalog === catalog ? local : catalog?.choice ?? local;
  const [modelOpen, setModelOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [sourceOpen, setSourceOpen] = useState(false);
  const [selection, setSelection] = useState<"auto" | "all" | readonly string[]>("auto");
  const [attachments, setAttachments] = useState<readonly Attachment[]>([]);
  const sourceArea = useRef<HTMLDivElement>(null);
  const sourceTrigger = useRef<HTMLButtonElement>(null);
  const modelArea = useRef<HTMLDivElement>(null);
  const modelTrigger = useRef<HTMLButtonElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!sourceOpen) return;
    function onPointerDown(event: PointerEvent): void {
      if (event.target instanceof Node && sourceArea.current?.contains(event.target)) return;
      setSourceOpen(false);
    }
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key !== "Escape") return;
      setSourceOpen(false);
      sourceTrigger.current?.focus();
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [sourceOpen]);

  useEffect(() => {
    if (!modelOpen) return;
    function onPointerDown(event: PointerEvent): void {
      if (event.target instanceof Node && modelArea.current?.contains(event.target)) return;
      setModelOpen(false);
    }
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key !== "Escape") return;
      setModelOpen(false);
      modelTrigger.current?.focus();
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [modelOpen]);

  const connectedSources = sources.filter(source => source.connected);
  const pendingSources = sources.filter(source => !source.connected);
  const selectedSources = connectedSources.filter(source => selection === "all" ||
    (selection !== "auto" && selection.includes(source.id)));
  const allSelected = selection === "all" && selectedSources.length > 0;
  const sourceLogo = !allSelected && selectedSources.length === 1 ? selectedSources[0]?.logo : undefined;
  const sourceLabel = selection === "auto" ? "自动"
    : allSelected ? "全部"
    : selectedSources.length ? selectedSources.map(source => source.name).join("、")
    : "不指定来源";
  const providers = catalog?.providers.filter(item => item.models.length) ?? [];
  const provider = providers.find(item => item.id === catalog?.current.provider)
    ?? providers.find(item => item.id === preferred.provider) ?? providers[0];
  const models = provider?.models ?? [];
  const currentModel = models.find(item => item.id === preferred.model)
    ?? models.find(item => item.id === catalog?.current.model) ?? models[0];
  const choice = provider && currentModel ? resolveChoice(provider.id, currentModel, preferred.thinking) : undefined;
  const thinkingOptions = currentModel?.thinking ?? [];
  const index = thinkingOptions.findIndex(item => item.value === choice?.thinking);
  const thinking = thinkingOptions[index];
  const keyword = query.trim().toLowerCase();
  const filteredModels = keyword === ""
    ? models
    : models.filter(model => `${model.name} ${model.description}`.toLowerCase().includes(keyword));
  const canSend = ready && !!choice && draft.trim() !== "" && !reading && !exhausted;

  function select(next: ModelChoice): void {
    setEditedCatalog(catalog);
    setLocal(next);
    setUnsaved(false);
    const request = saving.current.then(() => saveModelChoice(next));
    saving.current = request.catch(() => {});
    const latest = saving.current;
    void request.catch(() => {
      if (saving.current === latest) setUnsaved(true);
    });
    try {
      localStorage.setItem(choiceKey, JSON.stringify(next));
    } catch {
      return;
    }
  }

  function toggleAll(): void {
    setSelection(allSelected ? [] : "all");
  }

  function toggleSource(id: string): void {
    const ids = selectedSources.map(source => source.id);
    setSelection(ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id]);
  }

  function addFiles(files: FileList | null): void {
    if (files === null || files.length === 0) return;
    const picked = Array.from(files, file => ({ id: crypto.randomUUID(), file }));
    setAttachments(current => [...current, ...picked]);
  }

  function submit(): void {
    if (!choice || !canSend || sending) return;
    const source = selection === "auto" ? "auto" : allSelected ? "all"
      : selectedSources.some(item => item.id === "xiaohongshu") ? "xiaohongshu" : "none";
    onSend(choice, source);
    setAttachments([]);
  }

  return <form className={styles.composer} onSubmit={event => {
    event.preventDefault();
    submit();
  }}>
    {attachments.length > 0 && <ul className={styles.attachments} aria-label="待发送附件">
      {attachments.map(({ id, file }) => <li key={id} className={styles.attachment}>
        <FileText aria-hidden="true" />
        <span className={styles.attachmentName} title={file.name}>{file.name}</span>
        <span className={styles.attachmentSize}>{formatSize(file.size)}</span>
        <button
          type="button"
          className={styles.attachmentRemove}
          aria-label={`移除附件 ${file.name}`}
          onClick={() => setAttachments(current => current.filter(item => item.id !== id))}
        ><X aria-hidden="true" /></button>
      </li>)}
    </ul>}

    <textarea
      className={styles.input}
      aria-label="消息"
      disabled={!ready}
      placeholder={ready ? "输入消息…" : failed ? "模型加载失败" : catalog ? "请先配置模型" : "正在加载模型…"}
      rows={2}
      maxLength={chatMessageLimit}
      value={draft}
      onChange={event => onDraftChange(event.target.value)}
      onKeyDown={event => {
        if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
        event.preventDefault();
        event.currentTarget.form?.requestSubmit();
      }}
    />

    <div className={styles.toolbar}>
      <div className={styles.tools}>
        <input
          ref={fileInput}
          type="file"
          multiple
          hidden
          onChange={event => {
            addFiles(event.target.files);
            event.target.value = "";
          }}
        />
        <IconButton
          label="添加附件"
          size="icon-sm"
          className={styles.add}
          icon={<Plus aria-hidden="true" />}
          disabled={sending || !ready}
          onClick={() => fileInput.current?.click()}
        />

        <div ref={sourceArea} className={styles.picker}>
          <button
            ref={sourceTrigger}
            disabled={!ready}
            type="button"
            className={styles.tool}
            data-open={sourceOpen || undefined}
            aria-label={`选择内容源，当前 ${sourceLabel}`}
            aria-haspopup="menu"
            aria-expanded={sourceOpen}
            aria-controls={sourceMenuId}
            onClick={() => setSourceOpen(open => !open)}
          >
            {selection === "auto" ? <Sparkles aria-hidden="true" />
              : sourceLogo ? <img src={sourceLogo} alt="" />
              : <Layers3 aria-hidden="true" />}
            <span className={styles.toolLabel} data-empty={selection !== "auto" && selectedSources.length === 0 || undefined}>{sourceLabel}</span>
            <ChevronDown aria-hidden="true" className={styles.chevron} />
          </button>
          {sourceOpen && <div id={sourceMenuId} className={styles.sourceMenu} role="menu" aria-label="内容源">
            <p className={styles.menuLabel}>内容源</p>
            <button
              type="button"
              role="menuitemcheckbox"
              aria-checked={selection === "auto"}
              className={styles.sourceOption}
              onClick={() => setSelection("auto")}
            >
              <Sparkles aria-hidden="true" className={styles.sourceIcon} />
              <span className={styles.sourceName}>自动</span>
              <span className={styles.sourceMeta}>按问题匹配内容源</span>
              <Check aria-hidden="true" className={styles.check} />
            </button>
            <button
              type="button"
              role="menuitemcheckbox"
              disabled={connectedSources.length === 0}
              aria-checked={allSelected}
              className={styles.sourceOption}
              onClick={toggleAll}
            >
              <Layers3 aria-hidden="true" className={styles.sourceIcon} />
              <span className={styles.sourceName}>全部内容源</span>
              <span className={styles.sourceMeta}>{connectedSources.length} 个已连接</span>
              <Check aria-hidden="true" className={styles.check} />
            </button>
            {connectedSources.map(source => <button
              key={source.id}
              type="button"
              role="menuitemcheckbox"
              aria-checked={selectedSources.includes(source)}
              className={styles.sourceOption}
              onClick={() => toggleSource(source.id)}
            >
              {source.logo
                ? <img className={styles.sourceLogo} src={source.logo} alt="" />
                : <Layers3 aria-hidden="true" className={styles.sourceIcon} />}
              <span className={styles.sourceName}>{source.name}</span>
              <Check aria-hidden="true" className={styles.check} />
            </button>)}
            {pendingSources.map(source => <div key={source.id} className={styles.sourceOption} aria-disabled="true">
              {source.logo
                ? <img className={styles.sourceLogo} src={source.logo} alt="" />
                : <Layers3 aria-hidden="true" className={styles.sourceIcon} />}
              <span className={styles.sourceName}>{source.name}</span>
              <span className={styles.sourceMeta}>待接入</span>
            </div>)}
            <p className={styles.menuHint}>Agent 只会检索所选内容源。</p>
          </div>}
        </div>
      </div>

      <div className={styles.actions}>
        {failed || !provider || !currentModel || !choice
          ? <button type="button" className={styles.modelTrigger} disabled={!failed} onClick={retry}>
            {failed ? "重试加载模型" : "加载模型…"}
          </button>
          : <div ref={modelArea} className={styles.picker}>
          <button
            ref={modelTrigger}
            disabled={!ready}
            type="button"
            className={styles.modelTrigger}
            data-open={modelOpen || undefined}
            aria-label={`选择模型，当前 ${currentModel.name}${thinking ? `，思考强度${thinking.label}` : ""}`}
            aria-haspopup="dialog"
            aria-expanded={modelOpen}
            aria-controls={modelMenuId}
            onClick={() => setModelOpen(open => !open)}
          >
            {provider.id === "deepseek" && <img className={styles.modelLogo} src={deepseekLogo} alt="" />}
            <span className={styles.modelValue}>{currentModel.name}</span>
            {thinking && <span className={styles.thinkTag}>{thinking.label}</span>}
            <ChevronDown aria-hidden="true" className={styles.chevron} />
          </button>
          {modelOpen && <div id={modelMenuId} className={styles.modelMenu} role="dialog" aria-label="模型设置">
            <label className={styles.search} htmlFor={searchId}>
              <Search aria-hidden="true" />
              <input
                id={searchId}
                type="search"
                className={styles.searchInput}
                placeholder="搜索模型…"
                value={query}
                onChange={event => setQuery(event.target.value)}
              />
            </label>

            <p className={styles.menuLabel}>提供商</p>
            {providers.map(item => <button
              key={item.id}
              type="button"
              className={styles.provider}
              disabled={item.id !== catalog?.current.provider}
              aria-pressed={item.id === provider.id}
              aria-label={item.id === provider.id ? `${item.name}，已选择` : item.name}
              onClick={() => {
                if (item.id !== provider.id && item.models[0]) select(resolveChoice(item.id, item.models[0]));
                setQuery("");
              }}
            >
              {item.id === "deepseek" ? <img className={styles.providerLogo} src={deepseekLogo} alt={item.name} /> : item.name}
              {item.id === provider.id && <Check aria-hidden="true" className={styles.check} />}
            </button>)}

            <p className={styles.menuLabel}>模型</p>
            <div className={styles.modelList} role="group" aria-label="模型">
              {filteredModels.length === 0
                ? <p className={styles.menuEmpty}>没有匹配的模型</p>
                : filteredModels.map(model => <button
                  key={model.id}
                  type="button"
                  className={styles.modelOption}
                  aria-pressed={model.id === choice.model}
                  onClick={() => select(resolveChoice(provider.id, model, choice.thinking))}
                >
                  <span className={styles.modelText}>
                    <span className={styles.modelName}>{model.name}</span>
                    <span className={styles.modelDesc}>{model.description}</span>
                  </span>
                  <Check aria-hidden="true" className={styles.check} />
                </button>)}
            </div>

            {unsaved && <p role="status" className={styles.menuEmpty}>选择仅保存在当前浏览器</p>}
            {thinking && <ThinkingSlider
              key={currentModel.id}
              levels={thinkingOptions}
              index={index}
              onChange={value => select({ ...choice, thinking: value })}
            />}
          </div>}
        </div>}

        {sending
          ? <IconButton
            variant="primary"
            size="icon"
            label="停止生成"
            className={styles.send}
            icon={<Square aria-hidden="true" />}
            onClick={onStop}
          />
          : <IconButton
            variant="primary"
            size="icon"
            label="发送消息"
            className={styles.send}
            icon={<Send aria-hidden="true" />}
            type="submit"
            disabled={!canSend}
          />}
      </div>
    </div>
  </form>;
}

function ThinkingSlider({ levels, index, onChange }: {
  levels: CatalogModel["thinking"];
  index: number;
  onChange: (value: string) => void;
}) {
  const labelId = useId();
  const rail = useRef<HTMLDivElement>(null);
  const last = levels.length - 1;
  const current = levels[index];

  function commit(value: number) {
    const level = levels[Math.max(0, Math.min(last, Math.round(value)))];
    if (level && level.value !== levels[index]?.value) onChange(level.value);
  }

  return <>
    <p className={styles.menuLabel} id={labelId}>思考强度</p>
    <div className={styles.thinkGroup}>
      <div className={styles.track}>
        <div ref={rail} className={styles.rail} aria-hidden="true"
          style={{ "--position": last ? `${index / last * 100}%` : "50%" } as React.CSSProperties}>
          {levels.map(level => <span key={level.value} />)}
        </div>
        <div
          className={styles.levelControl}
          role="slider"
          tabIndex={last ? 0 : -1}
          aria-disabled={!last}
          aria-valuemin={0}
          aria-valuemax={last}
          aria-valuenow={index}
          aria-labelledby={labelId}
          aria-valuetext={current?.label}
          onClick={event => {
            const bounds = rail.current?.getBoundingClientRect();
            if (bounds?.width && last) commit((event.clientX - bounds.left) / bounds.width * last);
          }}
          onKeyDown={event => {
            const keys: Record<string, number> = {
              ArrowLeft: index - 1, ArrowDown: index - 1, ArrowRight: index + 1, ArrowUp: index + 1,
              Home: 0, End: last, PageUp: last, PageDown: 0,
            };
            const target = keys[event.key];
            if (target === undefined) return;
            event.preventDefault();
            commit(target);
          }}
        />
      </div>
      <span className={styles.strength}>{current?.label}</span>
    </div>
  </>;
}
