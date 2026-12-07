import { useEffect, useId, useRef, useState } from "react";
import type { NodeV1 } from "../../../../rpc/project.js";
import { isActiveRun, RUN_OUTPUT_MAX_CHARS } from "../../../../rpc/http.js";
import type { NodeRunSnapshot } from "../../../../rpc/http.js";
import { HttpNodeApiError, messageOf } from "./client.js";
import type { HttpNodeApi } from "./client.js";
import { Icon } from "../../ui/Icon";
import { Composer } from "../chat/Composer";
import { Markdown } from "../chat/Markdown";
import { nodeExecutionHint } from "../project/Node";
import { NodeReview } from "../project/node/Review";
import chatStyles from "../style.module.css";
import projectStyles from "../project/workspace.module.css";
import styles from "./style.module.css";

const statuses = {
  running: "执行中", cancelling: "正在取消", completed: "执行结束", cancelled: "已取消",
  failed: "执行失败", interrupted: "Host 中断",
};

interface Props {
  readonly api: HttpNodeApi;
  readonly projectId: string;
  readonly nodeId: string;
  readonly chooseFiles: (() => Promise<readonly string[]>) | undefined;
  readonly onRunChange: () => void;
}

export function HttpNodePanel({ api, projectId, nodeId, chooseFiles, onRunChange }: Props) {
  const inputId = useId();
  const [node, setNode] = useState<NodeV1 | null>(null);
  const [runId, setRunId] = useState<string | null>(null);
  const [run, setRun] = useState<NodeRunSnapshot | null>(null);
  const [settledRunId, setSettledRunId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState("");
  const [reconnecting, setReconnecting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const receipt = useRef<{ text: string; id: string } | null>(null);
  const sendInFlight = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    void api.node(projectId, nodeId, controller.signal).then(value => {
      if (controller.signal.aborted) return;
      setNode(value.node);
      setRunId(value.runId);
    }, cause => {
      if (!controller.signal.aborted) setError(messageOf(cause));
    });
    return () => controller.abort();
  }, [api, projectId, nodeId, retry]);

  useEffect(() => {
    if (runId === null) return;
    const id = runId;
    const controller = new AbortController();
    const { signal } = controller;
    async function watch() {
      while (!signal.aborted) {
        try {
          const snapshot = await api.run(id, signal);
          if (signal.aborted) return;
          setRun(snapshot);
          setReconnecting(false);
          if (!isActiveRun(snapshot.status)) {
            const result = await api.node(projectId, nodeId, signal);
            if (!signal.aborted) {
              setNode(result.node);
              setSettledRunId(id);
              if (result.runId !== id) setRunId(result.runId);
              onRunChange();
            }
            return;
          }
          if (await api.follow(id, snapshot.sequence, signal, event => {
            if (signal.aborted) return;
            setRun(current => {
              if (current?.runId !== id || current.sequence >= event.sequence) return current;
              return event.type === "text"
                ? { ...current, sequence: event.sequence, output: (current.output + event.text).slice(-RUN_OUTPUT_MAX_CHARS) }
                : { ...current, sequence: event.sequence, status: event.status };
            });
          }) === "resync") continue;
        } catch (cause: unknown) {
          if (signal.aborted) return;
          if (cause instanceof HttpNodeApiError && cause.status >= 400 && cause.status < 500) {
            setError(messageOf(cause));
            return;
          }
          setReconnecting(true);
        }
        if (!signal.aborted) await new Promise(resolve => setTimeout(resolve, 750));
      }
    }
    void watch();
    return () => controller.abort();
  }, [api, projectId, nodeId, runId, retry, onRunChange]);

  async function submit(text: string) {
    if (sendInFlight.current) return;
    sendInFlight.current = true;
    setPending(true);
    setError("");
    const request = receipt.current?.text === text ? receipt.current : { text, id: crypto.randomUUID() };
    receipt.current = request;
    try {
      const result = await api.submit(projectId, nodeId, request.id, request.text);
      setRunId(result.runId);
      receipt.current = null;
      setText(value => value.trim() === text ? "" : value);
      onRunChange();
    } catch (cause: unknown) {
      setError(messageOf(cause));
    } finally {
      sendInFlight.current = false;
      setPending(false);
    }
  }

  async function cancel(id: string) {
    setCancelling(true);
    try {
      const snapshot = await api.cancel(id);
      setRun(current => current?.runId === id && current.sequence <= snapshot.sequence ? snapshot : current);
    } catch (cause: unknown) {
      setError(messageOf(cause));
    } finally {
      setCancelling(false);
    }
  }

  async function insertFiles(choose: () => Promise<readonly string[]>) {
    try {
      const paths = await choose();
      if (paths.length > 0) setText(value => [value, ...paths].filter(Boolean).join("\n"));
    } catch (cause: unknown) {
      setError(messageOf(cause));
    }
  }

  const current = run?.runId === runId ? run : null;
  const loading = runId !== null && current === null;
  const active = current !== null && isActiveRun(current.status);
  const settling = current !== null && !active && settledRunId !== current.runId;
  return <section className={`${chatStyles.chat} ${styles.nodeChat}`} aria-label="Node 项目对话">
    <div className={`${chatStyles.history} ${styles.history}`}>
      <div className={projectStyles.nodeHeading}>
        <span className={projectStyles.nodeBadge} data-node="true"><Icon name="map" /></span>
        <div><small>NODE WORKSPACE</small><h2>{node?.title ?? "正在读取节点…"}</h2></div>
      </div>
      {node && <div className={projectStyles.context}>
        <span>当前节点</span>
        <p>{node.description}</p>
        {node.acceptanceCriteria.length > 0 && <ul aria-label="验收条件">
          {node.acceptanceCriteria.map((criterion, index) => <li key={index}>{criterion}</li>)}
        </ul>}
      </div>}
      {error && <p role="alert">{error} <button type="button" className={styles.link} onClick={() => {
        setError("");
        setRetry(value => value + 1);
      }}>刷新状态</button></p>}
      {loading && <p role="status">正在接回原运行…</p>}
      {current && <section className={styles.output} aria-label="运行结果">
        <p className={styles.runStatus} role="status">{reconnecting ? "正在重连运行…" : statuses[current.status]} <code title="运行编号">{current.runId}</code></p>
        {current.failure && <p role="alert">{current.failure}</p>}
        {current.output !== "" && <Markdown text={current.output} streaming={active} />}
      </section>}
      {node && (node.reviewPending || node.submission !== null || node.review !== null) && <NodeReview node={node} />}
    </div>
    <div className={`${chatStyles.inputArea} ${styles.input}`}>
      <Composer inputId={inputId} value={text} onChange={setText} busy={active}
        placeholder="继续这个节点的工作…"
        disabled={!node?.actions.run || loading || settling || pending}
        disabledHint={pending ? "正在提交任务…" : loading ? "正在接回原运行…" : settling ? "正在更新节点状态…" : node ? nodeExecutionHint(node) : "正在读取节点…"}
        onSubmit={value => { void submit(value); return false; }}
        cancelDisabled={cancelling || current?.status !== "running"}
        onCancel={() => {
          if (current?.status !== "running" || cancelling) return false;
          void cancel(current.runId);
          return true;
        }}
        actions={chooseFiles && <button className={styles.attach} type="button" disabled={pending} aria-label="插入本机文件路径"
          title="插入本机文件路径" onClick={() => void insertFiles(chooseFiles)}><Icon name="folder" /></button>} />
    </div>
  </section>;
}
