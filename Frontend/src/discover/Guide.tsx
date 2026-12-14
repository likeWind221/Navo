import { useId, useRef, useState } from "react";
import { ArrowRight, CheckCircle2, X } from "lucide-react";
import { Button, Dialog, DialogClose, DialogContent } from "@/ui";
import { useCatalog } from "../chat/Catalog";
import sourceLogo from "../assets/xiaohongshu.png";
import { Account } from "./Account";
import { useAuth } from "./Auth";
import { ModelForm } from "./Settings";
import type { useSourceSession } from "./state";
import styles from "./Guide.module.css";

const key = "navo:guide:v1";
const titles = ["欢迎使用 Navo", "接入 AI 模型", "连接小红书", "查看配置状态"];

export function firstVisit() {
  if (import.meta.env.DEV && new URLSearchParams(location.search).get("guide") === "1") return true;
  try {
    return localStorage.getItem(key) !== "seen";
  } catch {
    return true;
  }
}

export function rememberVisit() {
  try {
    localStorage.setItem(key, "seen");
  } catch {
    return;
  }
}

export function Guide({ example, session, onLogin, onClose }: {
  example: boolean;
  session: ReturnType<typeof useSourceSession>;
  onLogin: () => void;
  onClose: () => void;
}) {
  const { user, offline } = useAuth();
  const title = useId();
  const [step, setStep] = useState(0);
  const [visited, setVisited] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const { ready, failed, catalog, retry } = useCatalog();
  const connected = session.source?.status === "authorized";
  const source = example ? "示例模式" : connected ? "已连接" : session.pending === "login" ? "等待扫码"
    : session.source?.status === "expired" ? "登录已过期" : session.source ? "未连接" : session.error ? "无法读取" : "检查中…";
  const model = failed ? "加载失败" : !catalog ? "检查中…" : ready ? "已配置" : "未配置";
  const last = step === titles.length - 1;

  function move(next: number) {
    if (next < 0 || next >= titles.length) return;
    if (next === 1) setVisited(true);
    setStep(next);
  }

  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent labelledBy={title}>
      <div className={styles.guide}>
        <header>
          <span>使用引导 {step + 1} / {titles.length}</span>
          <DialogClose aria-label="关闭引导"><X size={18} /></DialogClose>
        </header>
        <div className={styles.progress} aria-hidden="true">
          {titles.map((label, i) => <i key={label} data-active={i <= step} />)}
        </div>
        <h2 id={title} aria-live="polite">{titles[step]}</h2>
        <div className={styles.window}
          onTouchStart={event => {
            const point = event.touches[0];
            start.current = point && event.touches.length === 1 && !(event.target as Element).closest("input,button,a")
              ? { x: point.clientX, y: point.clientY } : null;
          }}
          onTouchEnd={event => {
            const point = event.changedTouches[0];
            const origin = start.current;
            start.current = null;
            if (!point || !origin) return;
            const dx = point.clientX - origin.x;
            if (Math.abs(dx) > Math.max(50, Math.abs(point.clientY - origin.y) * 1.5)) move(step - Math.sign(dx));
          }}>
          <div className={styles.track} style={{ transform: "translateX(-" + step * 100 + "%)" }}>
            <section inert={step !== 0} aria-hidden={step !== 0}>
              {step === 0 && (user ? <div className={styles.intro}><Account /></div> : <Account />)}
            </section>
            <section inert={step !== 1} aria-hidden={step !== 1}>
              {failed ? <div className={styles.intro}><p>无法加载模型列表。</p><Button onClick={retry}>重新加载</Button></div>
                : !catalog ? <p>正在读取模型配置…</p> : visited && <ModelForm compact />}
            </section>
            <section inert={step !== 2} aria-hidden={step !== 2}>
              <div className={styles.intro}>
                <img width="56" height="56" src={sourceLogo} alt="" />
                <strong>{source}</strong>
                <p>{example ? "当前可浏览示例帖子，无需扫码。" : connected ? "现在可以浏览推荐和搜索帖子了。"
                  : "用小红书 App 扫码即可浏览和搜索。此操作只连接内容源，不会登录 Navo。"}</p>
                {!example && !connected && <>
                  {session.error && <p role="alert">{session.error}</p>}
                  {session.pending === "login" ? <p role="status">请在打开的小红书窗口扫码。</p>
                    : session.source ? <Button onClick={onLogin}>扫码登录</Button>
                    : session.error && <Button onClick={session.retryStatus}>重试</Button>}
                </>}
              </div>
            </section>
            <section inert={step !== 3} aria-hidden={step !== 3}>
              <p>点击任一项返回对应步骤，稍后也可以从设置重新打开引导。</p>
              {["Navo 账号", "AI 模型", "小红书"].map((label, i) =>
                <button className={styles.row} key={label} onClick={() => move(i)}>
                  {label}<span>{[user ? "已登录" : offline ? "离线" : "访客", model, source][i]}</span>
                  {(i === 0 && user || i === 1 && ready || i === 2 && connected) ? <CheckCircle2 size={16} /> : <ArrowRight size={16} />}
                </button>)}
            </section>
          </div>
        </div>
        <footer>
          {step === 0 && !user && <span className={styles.guest}>可直接以访客身份继续</span>}
          {step > 0 && <Button variant="ghost" onClick={() => move(step - 1)}>上一步</Button>}
          {!last && <Button variant="ghost" onClick={onClose}>跳过</Button>}
          <Button onClick={() => last ? onClose() : move(step + 1)}>{last ? "完成" : "下一步"}</Button>
        </footer>
      </div>
    </DialogContent>
  </Dialog>;
}
