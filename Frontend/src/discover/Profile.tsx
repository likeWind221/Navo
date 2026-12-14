import { useSyncExternalStore, useEffect, useRef, useState, type FormEvent } from "react";
import { Check, Copy } from "lucide-react";
import { AccountError, editAccount, type Profile } from "../api/auth";
import { Button, Input } from "@/ui";
import { hostMessage, listenHost, syncHost } from "../api/hostIdentity";
import { accountChanged, useAuth } from "./Auth";
import styles from "./Profile.module.css";

export function Avatar({ preview }: { preview?: string | null }) {
  const { user, avatar } = useAuth();
  const image = preview === undefined ? user?.avatar : preview;
  return image ? <img className={styles.photo} alt="" src={"data:image/jpeg;base64," + image} /> : <>{avatar}</>;
}

async function crop(file: File) {
  if (file.size > 5 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new AccountError("请选择不超过 5 MB 的 JPG、PNG 或 WebP 图片。");
  }
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 192;
    const context = canvas.getContext("2d");
    if (!context) throw new Error();
    context.fillStyle = "white";
    context.fillRect(0, 0, 192, 192);
    const size = Math.min(image.width, image.height);
    context.drawImage(image, (image.width-size)/2, (image.height-size)/2, size, size, 0, 0, 192, 192);
    return canvas.toDataURL("image/jpeg", 0.92).split(",")[1] ?? "";
  } finally {
    image.close();
  }
}

type Mode = "profile" | "email" | "password";

export function ProfilePanel({ user }: { user: Profile }) {
  const host = useSyncExternalStore(listenHost, hostMessage);
  const { run, busy, message } = useAuth();
  const [mode, setMode] = useState<Mode | null>(null);
  const [preview, setPreview] = useState(user.avatar);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [seconds, setSeconds] = useState(0);
  const file = useRef<HTMLInputElement>(null);
  const email = useRef<HTMLInputElement>(null);
  const disabled = pending || busy;
  const userId = user.userId;

  useEffect(() => {
    if (!seconds) return;
    const timer = window.setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);

  function open(next: Mode | null) {
    setPreview(user.avatar);
    setMode(next);
    setNotice("");
    setError("");
  }

  async function perform(task: () => Promise<void>) {
    setPending(true);
    setError("");
    setNotice("");
    try {
      await task();
    } catch (failure) {
      setError(failure instanceof AccountError ? failure.message : "操作未完成，请稍后重试。");
    } finally {
      setPending(false);
    }
  }

  function send() {
    const field = email.current;
    if (!field?.reportValidity()) return;
    const address = field.value.trim();
    void perform(async () => {
      await editAccount("emailCode", { userId, email: address });
      setSeconds(60);
      setNotice("验证码已发送至 " + address + "，10 分钟内有效。");
    });
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mode || disabled) return;
    const fields = new FormData(event.currentTarget);
    const value = (key: string) => String(fields.get(key) ?? "");
    void perform(async () => {
      if (mode === "profile") {
        await editAccount(mode, { userId, nickname: value("nickname").trim(), avatar: preview });
        await accountChanged(userId, false);
        open(null);
        setNotice("个人资料已保存。");
        return;
      }
      const password = value("password");
      if (mode === "email") {
        await editAccount(mode, { userId, password, email: value("email").trim(), code: value("code") });
      } else {
        const newPassword = value("newPassword");
        if (newPassword !== value("confirm")) throw new AccountError("两次输入的新密码不一致。");
        await editAccount(mode, { userId, password, newPassword });
      }
      await accountChanged(userId, true);
    });
  }

  return <form className={styles.panel} onSubmit={save}>
    <div className={styles.row}>
      <span className={styles.avatar}><Avatar preview={mode === "profile" ? preview : user.avatar} /></span>
      {mode === "profile" ? <div className={styles.fields}>
        <label>昵称<Input required name="nickname" maxLength={32} defaultValue={user.nickname} /></label>
        <div className={styles.actions}>
          <input ref={file} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={event => {
            const image = event.target.files?.[0];
            event.target.value = "";
            if (image) void perform(async () => setPreview(await crop(image)));
          }} />
          <Button variant="secondary" size="sm" disabled={disabled} onClick={() => file.current?.click()}>上传头像</Button>
          {preview && <Button variant="ghost" size="sm" disabled={disabled} onClick={() => setPreview(null)}>恢复默认</Button>}
        </div>
      </div> : <>
        <div className={styles.fields}>
          <strong>{user.nickname}</strong>
          <div className={styles.id}>用户 ID <span>{userId}</span>
            <Button variant="ghost" size="sm" aria-label="复制用户 ID" onClick={() => void perform(async () => {
              await navigator.clipboard.writeText(userId);
              setNotice("用户 ID 已复制。");
            })}><Copy size={15} /></Button>
          </div>
        </div>
        {!mode && <Button variant="secondary" onClick={() => open("profile")}>编辑资料</Button>}
      </>}
    </div>
    {mode !== "profile" && <>
      <h4>账号安全</h4>
      {mode === null ? <>
        <div className={styles.row}>
          <div className={styles.fields}>登录邮箱
            <span className={styles.id}>{user.email} {user.emailVerified && <><Check size={14} />已验证</>}</span>
          </div>
          <Button variant="ghost" onClick={() => open("email")}>{user.emailVerified ? "更换邮箱" : "验证邮箱"}</Button>
        </div>
        <div className={styles.row}>
          <div className={styles.fields}>登录密码<span>修改后需在所有设备上重新登录</span></div>
          <Button variant="ghost" onClick={() => open("password")}>修改密码</Button>
        </div>
      </> : <div className={styles.fields}>
        <p>保存后，所有设备都需要重新登录。</p>
        <label>当前密码<Input required name="password" type="password" autoComplete="current-password" /></label>
        {mode === "email" ? <>
          <label>登录邮箱<Input ref={email} required name="email" type="email" autoComplete="email"
            defaultValue={user.emailVerified ? "" : user.email} placeholder="输入新邮箱" /></label>
          <div className={styles.actions}>
            <Input aria-label="邮箱验证码" name="code" required pattern="[0-9]{6}" maxLength={6} inputMode="numeric"
              autoComplete="one-time-code" placeholder="6 位邮箱验证码" />
            <Button variant="secondary" disabled={disabled || seconds > 0} onClick={send}>
              {seconds ? seconds + " 秒后重发" : "发送验证码"}
            </Button>
          </div>
        </> : <>
          <label>新密码<Input required name="newPassword" type="password" minLength={8} autoComplete="new-password" placeholder="至少 8 位，包含字母和数字" /></label>
          <label>确认新密码<Input required name="confirm" type="password" autoComplete="new-password" /></label>
        </>}
      </div>}
    </>}
    {!mode && host !== "idle" && <p role="status">
      {host === "linked" ? "本机身份已关联" : host === "conflict"
        ? "本机存在账号冲突，已暂停身份关联。" : "本机身份尚未关联，可重试。"}
      {host === "conflict" && <Button type="button" disabled={disabled} variant="ghost"
        onClick={() => void syncHost(true)}>切换本机到当前账号</Button>}
      {host === "unavailable" && <Button type="button" disabled={disabled} variant="ghost"
        onClick={() => void syncHost()}>重试关联</Button>}
    </p>}
    {(error || message) && <p role="alert">{error || message}</p>}
    {notice && <p role="status">{notice}</p>}
    <div className={styles.actions}>
      {mode ? <>
        <Button type="submit" disabled={disabled}>{pending ? "处理中…" : mode === "profile" ? "保存资料" : "保存并重新登录"}</Button>
        <Button variant="ghost" disabled={disabled} onClick={() => open(null)}>取消</Button>
      </> : <Button variant="outline" disabled={disabled} onClick={() => void run("logout")}>退出登录</Button>}
    </div>
  </form>;
}
