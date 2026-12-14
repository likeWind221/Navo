import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Input } from "@/ui";
import { AccountError, mailAction } from "../api/auth";
import { useAuth } from "./Auth";
import { ProfilePanel, Avatar } from "./Profile";
import styles from "./Account.module.css";

export function Account({ settings = false }: { settings?: boolean }) {
  const { user, busy, message: error, run } = useAuth();
  if (settings && user) return <ProfilePanel key={user.userId} user={user} />;

  if (user) return <div className={styles.form}>
    <div className={styles.identity}>
      <span aria-hidden="true"><Avatar /></span>
      <strong>{user.nickname}</strong>
      <p>{user.email}</p>
      <p>{user.emailVerified ? "邮箱已验证" : "邮箱未验证，可通过重置密码完成验证"}</p>
    </div>
    <p>退出后将返回访客空间，云端账号数据会保留。</p>
    {error && <p role="alert">{error}</p>}
    <Button variant="ghost" disabled={busy} onClick={() => void run("logout")}>退出登录</Button>
  </div>;
  return <AccountForm />;
}

function AccountForm() {
  const [mode, setMode] = useState<"login" | "register" | "reset">("login");
  const registrationPassword = useRef("");
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [visible, setVisible] = useState(false);
  const { busy, message: error, offline, ownerId, run, clearError } = useAuth();
  const disabled = busy || waiting;
  const login = mode === "login";
  const reset = mode === "reset";

  useEffect(() => {
    if (!seconds) return;
    const timer = window.setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);

  function change(next: typeof mode) {
    registrationPassword.current = "";
    setMode(next);
    setSent(false);
    setVisible(false);
    setNotice("");
    setMessage("");
    clearError();
  }

  async function mail(code?: string, password?: string) {
    if (mode === "login") return;
    setWaiting(true);
    setMessage("");
    clearError();
    try {
      if (code && password) {
        await mailAction("reset", { email, code, password });
        change("login");
        setNotice("密码已重置，请用新密码登录。");
      } else {
        await mailAction("code", { email, purpose: mode });
        setSeconds(60);
        setSent(true);
      }
    } catch (failure) {
      setMessage(failure instanceof AccountError ? failure.message : "暂时无法连接邮件服务，请稍后重试。");
    } finally {
      setWaiting(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    const fields = new FormData(event.currentTarget);
    const password = String(fields.get("password") ?? "");
    const code = String(fields.get("code") ?? "");
    if (fields.has("confirm")) {
      if (password !== fields.get("confirm")) return setMessage("两次输入的密码不一致，请重新确认。");
      if (password.length < 8 || !/[a-z]/i.test(password) || !/[0-9]/.test(password)) {
        return setMessage("密码至少 8 位，需包含字母和数字。");
      }
    }
    if (!login && !sent) {
      registrationPassword.current = password;
      void mail();
    }
    else if (reset) void mail(code, password);
    else void run(mode, { email, password: login ? password : registrationPassword.current, code });
  }

  return <form className={styles.form} onSubmit={submit} onInput={() => {
    setMessage("");
    setNotice("");
    if (error && !offline) clearError();
  }}>
    {!sent && !reset ? <div className={styles.switch} role="group" aria-label="账号操作">
      {(["login", "register"] as const).map(item => <button disabled={disabled} type="button" key={item}
        aria-pressed={mode === item} onClick={() => change(item)}>{item === "login" ? "登录" : "注册"}</button>)}
    </div> : <div className={styles.actions}>
      <strong>{reset ? "重置密码" : "验证邮箱"}</strong>
      <Button disabled={disabled} size="sm" variant="link" onClick={() => change(sent ? mode : "login")}>
        {sent ? "返回修改" : "返回登录"}
      </Button>
    </div>}
    {sent ? <>
      <p className={styles.destination}>验证码已发送至 {email}，10 分钟内有效。{reset && "仅已注册的邮箱可以重置密码。"}</p>
      <div className={styles.challenge}>邮箱验证码
        <div className={styles.code}>
          <Input name="code" aria-label="邮箱验证码" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required
            autoComplete="one-time-code" placeholder="6 位验证码" />
          <Button variant="secondary" disabled={disabled || seconds > 0} onClick={() => void mail()}>
            {seconds ? seconds + " 秒后重发" : "重新发送"}
          </Button>
        </div>
      </div>
    </> : <>
      <p>{login ? "登录不会自动上传访客记录。" : reset ? "输入注册邮箱，接收重置密码的验证码。" : "密码至少 8 位，需包含字母和数字。"}</p>
      <label>邮箱
        <Input name="email" type="email" required placeholder="name@example.com" autoComplete="username"
          readOnly={waiting} value={email} onChange={event => setEmail(event.target.value)} />
      </label>
    </>}
    {(login || (reset ? sent : !sent)) && <div key={mode} className={styles.passwords}>
      <label>{reset ? "新密码" : "密码"}
        <Input name="password" type={visible ? "text" : "password"} required
          autoComplete={login ? "current-password" : "new-password"}
          placeholder={login ? "输入密码" : "至少 8 位，包含字母和数字"} />
      </label>
      {!login && <label>确认密码
        <Input type={visible ? "text" : "password"} name="confirm" required autoComplete="new-password" placeholder="再次输入密码" />
      </label>}
      <div className={styles.actions}>
        <label className={styles.show}><input type="checkbox" checked={visible}
          onChange={event => setVisible(event.target.checked)} />显示密码</label>
        {login && <Button size="sm" variant="link" disabled={disabled} onClick={() => change("reset")}>忘记密码？</Button>}
      </div>
    </div>}
    {notice && <p role="status">{notice}</p>}
    {(message || error) && <p role="alert">{message || error}</p>}
    <Button type="submit" disabled={disabled}>{disabled ? "正在处理…" : login ? "登录 Navo" :
      !sent ? "发送验证码" : reset ? "确认重置密码" : "验证并创建账号"}</Button>
    {ownerId && <Button type="button" disabled={disabled} variant="ghost" onClick={() => void run("logout")}>退出并使用访客空间</Button>}
    {offline && <Button disabled={disabled} variant="ghost" onClick={() => void run("me")}>重新连接</Button>}
  </form>;
}
