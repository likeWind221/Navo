import { useId } from "react";
import { LogOut } from "lucide-react";
import { Button, Dialog, DialogClose, DialogContent, DialogTrigger } from "@/ui";
import douyinLogo from "../assets/douyin.ico";
import googleScholarLogo from "../assets/google-scholar.svg";
import sourceLogo from "../assets/xiaohongshu.png";
import youtubeLogo from "../assets/youtube.svg";
import styles from "./style.module.css";

export const upcomingSources = [
  { id: "douyin", name: "抖音", logo: douyinLogo },
  { id: "youtube", name: "YouTube", logo: youtubeLogo },
  { id: "google-scholar", name: "Google 学术", logo: googleScholarLogo },
] as const;

function StatusBubble({ online }: { readonly online: boolean }): React.JSX.Element {
  return <span className={`${styles.statusBubble} ${online ? styles.statusOnline : styles.statusOffline}`} aria-hidden="true" />;
}

export function Sources({ name, example, connected, account, loggingOut, logoutError, onSelect, onLogout }: {
  readonly name: string;
  readonly example: boolean;
  readonly connected: boolean;
  readonly account?: string | undefined;
  readonly loggingOut: boolean;
  readonly logoutError?: string | undefined;
  readonly onSelect: () => void;
  readonly onLogout: () => void;
}): React.JSX.Element {
  const logoutTitle = useId();
  const logoutDescription = useId();
  return <>
    <nav aria-label="内容源列表">
      <div className={styles.sourceWrap}>
        <button type="button" className={styles.source} aria-current="page" onClick={onSelect}>
          <span className={styles.markWrap}>
            <img className={styles.sourceMark} src={sourceLogo} alt="" />
            <StatusBubble online={connected} />
          </span>
          <span className={styles.sourceText}>
            <span className={styles.sourceName}>{name}</span>
            {(example || connected || account) && <span className={styles.sourceMeta} aria-hidden="true">{example ? "示例数据" : account ?? "已连接"}</span>}
          </span>
        </button>
        {!example && connected && <Dialog>
          <DialogTrigger className={styles.logout} aria-label="退出" disabled={loggingOut}>
            <LogOut size={16} aria-hidden="true" />
          </DialogTrigger>
          <DialogContent size="sm" labelledBy={logoutTitle} describedBy={logoutDescription}>
            <div className={styles.logoutDialog}>
              <h2 id={logoutTitle}>退出小红书？</h2>
              <p id={logoutDescription}>退出后，下次连接此内容源需要重新扫码。</p>
              {logoutError && <p className={styles.alert} role="alert">{logoutError}</p>}
              <div className={styles.logoutActions}>
                <DialogClose className={styles.logoutCancel} disabled={loggingOut}>取消</DialogClose>
                <Button variant="danger" loading={loggingOut} onClick={onLogout}>确认退出</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>}
      </div>
      {upcomingSources.map(({ id, name, logo }) => (
        <div key={id} className={`${styles.source} ${styles.sourcePending}`} aria-disabled="true">
          <span className={styles.markWrap}>
            <img className={styles.sourceMark} src={logo} alt="" />
            <StatusBubble online={false} />
          </span>
          <span className={styles.sourceText}>
            <span className={styles.sourceName}>{name}</span>
            <span className={styles.sourceMeta}>待接入</span>
          </span>
        </div>
      ))}
    </nav>
    {example && <p className={styles.panelHint}>按关键词检索公开笔记，或翻看已经落在本地的缓存。</p>}
  </>;
}
