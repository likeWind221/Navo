import { useState } from "react";
import { ArrowRight, Check, Copy, Layers, Sparkles, X } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Dialog,
  DialogClose,
  DialogContent,
  DialogTrigger,
  IconButton,
  Input,
  Select,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Tooltip,
  useToast,
} from "../ui";
import styles from "./Sample.module.css";

const swatches = [
  { name: "画布", token: "--bg-canvas" },
  { name: "面板", token: "--bg-surface" },
  { name: "卡片", token: "--bg-raised" },
  { name: "发丝线", token: "--line-strong" },
  { name: "主文字", token: "--fg" },
  { name: "次级文字", token: "--fg-muted" },
  { name: "陶土点缀", token: "--accent" },
  { name: "成功", token: "--success" },
  { name: "危险", token: "--danger" },
] as const;

const motionScale = [
  { name: "快速反馈", token: "--dur-1", value: "110ms" },
  { name: "常规过渡", token: "--dur-2", value: "180ms" },
  { name: "入场与弹层", token: "--dur-3", value: "280ms" },
  { name: "列表错峰", token: "--dur-4", value: "440ms" },
  { name: "曲线", token: "--ease-out", value: "cubic-bezier(.22,1,.36,1)" },
] as const;

const typeScale = [
  { name: "Display", token: "--text-4xl", sample: "晨雾纸感" },
  { name: "Title", token: "--text-2xl", sample: "内容源的层级" },
  { name: "Body", token: "--text-md", sample: "正文用 14px，长段落靠 1.8 行高换气。" },
  { name: "Caption", token: "--text-xs", sample: "12px 用于元信息与计数" },
] as const;

export default function DesignSample(): React.JSX.Element {
  const [draft, setDraft] = useState("");
  const [sort, setSort] = useState("newest");
  const [view, setView] = useState("buttons");
  const { toast } = useToast();

  return <main className={styles.page}>
    <header className={styles.topbar}>
      <span className={styles.wordmark}>NAVO<span>/ DESIGN SYSTEM</span></span>
      <Badge variant="warning">晨雾纸感 · 亮色</Badge>
    </header>

    <section className={styles.hero} aria-labelledby="sample-title">
      <p className={styles.eyebrow}><span className={styles.rule} aria-hidden="true" />白天阅读 · 纸与墨</p>
      <h1 id="sample-title" className={styles.heroTitle}>让纸面留住<br />一点晨光。</h1>
      <p className={styles.heroLede}>暖象牙纸底替掉刺眼的纯白，层级靠发丝描边与多层柔光落影叠出来；
        陶土红只落在操作与焦点上，字体、间距、动效全部来自同一组 token。</p>
      <div className={styles.heroMeta}>
        <span>OPPO Sans 自托管</span><span>CSS Variables</span><span>零动画库</span><span>对比度 ≥ 4.5:1</span>
      </div>
    </section>

    <div className={styles.columns}>
      <div className={styles.column}>
      <Card className={styles.section} as="section">
        <div className={styles.sectionHead}><span>01 / TOKENS</span><h2>颜色</h2></div>
        <div className={styles.swatches}>
          {swatches.map(swatch => <div key={swatch.token} className={styles.swatch}>
            <span className={styles.paint} style={{ background: `var(${swatch.token})` }} aria-hidden="true" />
            <strong>{swatch.name}</strong>
            <small>{swatch.token}</small>
          </div>)}
        </div>
        <div className={styles.sectionHead}><span>02 / TYPE</span><h2>字体阶梯</h2></div>
        <div className={styles.typeScale}>
          {typeScale.map(item => <div key={item.token} className={styles.typeRow}>
            <span className={styles.typeMeta}>{item.name} · {item.token}</span>
            <p style={{ fontSize: `var(${item.token})` }}>{item.sample}</p>
          </div>)}
        </div>
      </Card>
      </div>

      <div className={styles.column}>

      <Card className={styles.section} as="section">
        <div className={styles.sectionHead}><span>03 / CONTROLS</span><h2>控件</h2></div>
        <Tabs value={view} onValueChange={setView}>
          <TabsList label="控件分类">
            <TabsTrigger value="buttons">按钮</TabsTrigger>
            <TabsTrigger value="fields">输入</TabsTrigger>
            <TabsTrigger value="feedback">反馈</TabsTrigger>
          </TabsList>
          <TabsContent value="buttons" className={styles.stack}>
            <div className={styles.row}>
              <Button icon={<Sparkles aria-hidden="true" />}>主操作</Button>
              <Button variant="secondary">次级</Button>
              <Button variant="outline">描边</Button>
              <Button variant="ghost">幽灵</Button>
              <Button variant="danger">危险</Button>
              <Button variant="link">文字链接</Button>
            </div>
            <div className={styles.row}>
              <Button size="xs">XS</Button>
              <Button size="sm">S</Button>
              <Button size="md">M</Button>
              <Button size="lg" icon={<ArrowRight aria-hidden="true" />}>L</Button>
              <Button loading>处理中</Button>
              <Button disabled>不可用</Button>
            </div>
            <div className={styles.row}>
              <Tooltip label="关闭预览"><IconButton label="关闭预览" icon={<X aria-hidden="true" />} /></Tooltip>
              <Tooltip label="确认"><IconButton label="确认" icon={<Check aria-hidden="true" />} variant="secondary" /></Tooltip>
              <Tooltip label="复制"><IconButton label="复制" icon={<Copy aria-hidden="true" />} variant="outline" size="icon" /></Tooltip>
              <Tooltip label="内容源"><IconButton label="内容源" icon={<Layers aria-hidden="true" />} variant="ghost" size="icon-lg" /></Tooltip>
            </div>
          </TabsContent>
          <TabsContent value="fields" className={styles.stack}>
            <Input placeholder="默认输入框" aria-label="默认输入框" value={draft} onChange={event => setDraft(event.target.value)} />
            <div className={styles.row}>
              <Input size="sm" placeholder="小尺寸" aria-label="小尺寸" />
              <Input size="md" placeholder="中尺寸" aria-label="中尺寸" />
              <Input size="lg" placeholder="大尺寸" aria-label="大尺寸" />
            </div>
            <div className={styles.row}>
              <Select label="排序" value={sort} onValueChange={setSort} size="md" options={[
                { value: "newest", label: "最新优先" },
                { value: "oldest", label: "最早优先" },
                { value: "author", label: "按作者" },
              ]} />
              <Badge>强调</Badge>
              <Badge variant="secondary">次级</Badge>
              <Badge variant="outline">描边</Badge>
              <Badge variant="success">成功</Badge>
              <Badge variant="warning">提示</Badge>
              <Badge variant="danger">失败</Badge>
            </div>
          </TabsContent>
          <TabsContent value="feedback" className={styles.stack}>
            <div className={styles.row}>
              <Dialog>
                <DialogTrigger className={styles.plainButton}>打开弹层</DialogTrigger>
                <DialogContent size="sm">
                  <div className={styles.dialogInner}>
                    <h3>弹层也遵守同一套动效</h3>
                    <p>入场 280ms 弹簧曲线，关闭 180ms 缓出；系统要求减少动态效果时会瞬时完成。</p>
                    <div className={styles.row}>
                      <Button onClick={() => toast("已确认一次弹层操作", { tone: "success" })}>确认并提示</Button>
                      <DialogClose className={styles.plainButton}>关闭</DialogClose>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
              <Button variant="outline" onClick={() => toast("这是一个轻提示")}>触发轻提示</Button>
              <Button variant="outline" onClick={() => toast("保存失败，请重试", { tone: "danger" })}>错误提示</Button>
            </div>
            <div className={styles.skeletons}>
              <div className={styles.skeletonLines}>
                <Skeleton shape="text" lines={2} />
                <Skeleton width="40%" height={9} />
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </Card>

      <Card className={styles.section} as="section">
        <div className={styles.sectionHead}><span>04 / MOTION</span><h2>动效</h2></div>
        <div className={styles.motionGrid}>
          {motionScale.map(item => <div key={item.token} className={styles.motionRow}>
            <span className={styles.typeMeta}>{item.name}</span>
            <strong>{item.value}</strong>
            <small>{item.token}</small>
          </div>)}
        </div>
        <div className={styles.motionDemo}>
          <span className={styles.motionTile}>悬停试试</span>
          <span className={styles.motionHint}>位移动效 10px · 关闭系统动效后瞬时完成</span>
        </div>
        <div className={styles.row}>
          <Skeleton shape="circle" width={36} height={36} />
          <Skeleton width={120} height={10} />
          <Skeleton width={72} height={10} />
        </div>
      </Card>
      </div>
    </div>

    <footer className={styles.footer}>
      <span>开发预览 · 只展示组件与 token，不连接 Host。</span>
      <span>sizes / variants / motion 全部来自 src/styles/tokens.css</span>
    </footer>
  </main>;
}
