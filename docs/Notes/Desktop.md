# 桌面设计与实现

[文档入口](../README.md) · [当前待办](../Plan.md)

- [Step F0.1 桌面前端骨架开发记录](#devlog-step-f0-1-frontend-scaffold)
- [SkillWorld 前端信息架构](#frontend-information-architecture)
- [阶段 F1 前端信息架构与静态工作区收口](#devlog-phase-f1-frontend)
- [SkillWorld 视觉设计规范](#visual-design)
- [阶段 F2：Electron 接入 Agent 与真实流式对话](#devlog-phase-f2-agent-integration)
- [F3.1 公共事件契约](#devlog-step-f3-1-public-events)
- [F3.2.1：助手内容事件接通与链路收敛](#devlog-f3-2-1-assistant-content-events)
- [F3.2.1.2：工具能力归属收敛](#devlog-f3-2-tool-policy)
- [F3.2.1.3：统一回合观察事件](#devlog-unified-turn-events)
- [F3.2.2：工具执行事件接通](#devlog-tool-events)
- [31：F3.2.3 命令调度设计与会话命令流 `/hello`](#devlog-f3-2-3-command-framework)
- [F3.2.4 Mock Host 与端到端回归](#devlog-f3-2-4-mock-host-e2e)
- [F3.3 桌面桥接与会话状态](#devlog-f3-3-desktop-bridge-state)
- [F3.4 助手内容展示](#devlog-f3-4-assistant-content-display)
- [F3.5 命令入口与通知展示](#devlog-f3-5-command-notifications)
- [F3.6 完整链路验收](#devlog-f3-6-full-chain-acceptance)
- [F3.8 消息列对齐修正](#devlog-f3-8-message-alignment)
- [F3.9：滚动区与输入框布局](#devlog-f3-9-scroll-layout)
- [F3.10 Markdown 消息展示](#devlog-f3-10-markdown)
- [F3.11 数学公式展示](#devlog-f3-11-math)
- [F4 过程 UI 实施方案（以 LobeHub 为基准）](#process-ui-design)
- [F4.1 过程图标库开发记录](#devlog-f4-1-icons)
- [F4.2 回合过程折叠开发记录](#devlog-f4-2-process-fold)
- [F4.3 过程状态栏、顺序过程流与用时开发记录](#devlog-f4-3-process-flow)
- [F4 实现汇总：文本过程、活动行与消息演示](#devlog-f4-4-text-process)
- [Host 工具列表排查记录](#devlog-message-demo-tool-audit)
- [F4 验收与收尾](#devlog-tool-result-rows)
- [57：F5.1 工作区布局与导航](#devlog-f5-1-workspace)
- [75：F5.2 真实项目入口](#devlog-f5-2-project-entry)
- [88：F5 Project 前端闭环规划](#devlog-f5-project-plan)
- [90：F5.3 Project 工作区布局与交互设计](#devlog-f5-3-workspace)
- [164：前端暂缓能力排期与目标模式交接](#devlog-frontend-roadmap)
- [F7.1 项目资料库浏览与信息](#devlog-f7-1-library)
- [F7.2 资料导入与整理](#devlog-f7-2-operations)
- [F5.4 Main 对话与项目状态跟随（带缺口合并）](#devlog-f5-4-main)
- [F5.4 DeepSeek 验收与项目独立预算](#devlog-f5-4-deepseek)
- [F5.5 路线展示：原型确认与正式接入](#devlog-f5-5-prototype)
- [F5.6a Node 对话与执行](#devlog-f5-6a-node)

<a name="devlog-step-f0-1-frontend-scaffold"></a>

## Step F0.1 桌面前端骨架开发记录

### 做了什么

- 将内核计划迁移为 `_docs/backend-plan.md`，新增独立前端计划。
- 在 `frontend/` 建立 Electron main/preload、React renderer、严格 TypeScript 配置与基础界面。
- 为前端建立独立包清单和锁文件，避免与后端根包并发修改依赖文件。

### 关键决策

- 前后端采用目录级、计划级和依赖锁文件级隔离。
- Renderer 开启 `contextIsolation` 与 sandbox，关闭 `nodeIntegration`；只由 preload 暴露最小只读信息。
- Electron 与 React 源码统一采用 TypeScript + ESM；仅让构建工具把 sandboxed preload 输出为 CommonJS，以兼顾源码一致性与 Electron 沙箱兼容性。
- 当前不建立 IPC/RPC、状态管理和业务组件，待后端公开契约稳定后按功能切片接入。

### 坑与发现

- `_docs/index.md`、PRD 和 `CLAUDE.md` 仍是共享控制文件，不能由两个 Agent 并发写入，需串行协调。
- 前端不能直接导入根目录 `src/**`，否则会把进程、生命周期和领域实现耦合进 Renderer。
- Electron 二进制下载受当前网络镜像超时影响，未完成 GUI 启动验证；TypeScript 检查与三进程生产构建已经通过。

### 下一步

人工审查后进入 F1.1，先确定页面信息架构，再实现静态 Node 学习工作区。

<a name="frontend-information-architecture"></a>

## SkillWorld 前端信息架构

### 1. 目标与边界

本信息架构描述桌面端如何呈现“总体目标 → 学习路线 → 能力 Node → 教材/练习/对话”，作为后续静态界面和跨进程契约的依据。

当前只确定页面关系、职责和交互语义，不选择 Router、状态管理、组件库或 IPC/RPC 方案；尚未实现的 Main Agent、DAG、Grader 与 Verification 只保留入口位置，不伪装为可用功能。

### 2. 顶层结构

```text
AppShell（应用外壳）
├─ GoalHome（目标首页）
├─ GoalWorkspace（目标工作区，规划能力）
│  ├─ RoadmapView（学习路线视图）
│  └─ MainConversation（主协调对话）
├─ NodeWorkspace（节点学习工作区，首个可见功能）
│  ├─ MaterialPanel（教材面板）
│  ├─ PracticePanel（练习面板）
│  └─ NodeConversation（节点统一对话）
└─ Settings（设置）
```

`AppShell` 提供窗口级导航和当前上下文，不保存领域事实。领域内容与会话历史以后端快照为准，前端状态只负责展示、编辑草稿和请求状态。

### 3. 页面清单

页面路径是信息架构标识，不代表已经选定路由库。

| 页面 | 概念路径 | 当前可用性 | 页面职责 | 明确不做 |
|---|---|---|---|---|
| 目标首页 | `/` | 规划中 | 创建、恢复和浏览学习目标，显示最近访问入口 | 不在本地推断目标状态 |
| 目标工作区 | `/goals/:goalId` | 后续阶段 | 展示目标、DAG/Road Map、全局进展与 MainSession | 不读取完整 NodeSession，不替 Main Agent 修改图 |
| Node 学习工作区 | `/goals/:goalId/nodes/:nodeId` | 首个实现目标 | 围绕一个 Node 展示教材、练习和统一 NodeSession 对话 | 不展示隐藏参考答案，不允许跨 Node 写入 |
| 设置 | `/settings` | 规划中 | 管理外观、可访问性及未来 Provider/连接配置 | 不直接承载学习内容或 Agent 对话 |

在 Main Agent 与 DAG 尚未实现时，目标首页和目标工作区只能作为静态信息架构或明确标注“尚未接入”的入口；不能用前端假数据制造真实规划已完成的错觉。

### 4. 导航模型

#### 4.1 全局导航

左侧一级导航保持稳定，只包含：

1. `目标`：返回目标首页；
2. `当前学习`：有最近 Node 时恢复该 Node 工作区，无记录时回到目标首页；
3. `设置`：进入应用级配置。

一级导航不直接列出所有 Node，避免目标增多后无限膨胀。

#### 4.2 上下文导航

目标与 Node 的层级通过面包屑表达：

```text
目标名称 / 路线 / Node 名称
```

- 点击目标名称返回目标工作区；
- 点击路线返回目标工作区中的路线区域；
- 当前 Node 不可点击；
- 从一个 Node 切换到另一个 Node 时必须整体切换 Node 快照和 NodeSession，不保留上一个 Node 的草稿。

#### 4.3 返回与恢复

- 应用重启优先恢复最后一个合法页面；目标或 Node 已不存在时回退目标首页并说明原因；
- 浏览器式前进/后退只改变视图位置，不撤销领域事实；
- 进行中的 Turn 离开页面前应提示，取消只影响当前 Turn，不删除既有对话和内容。

### 5. Node 学习工作区

#### 5.1 桌面布局

```text
┌──────────────── AppHeader（应用标题栏）───────────────┐
├─ ContextHeader（Node 目标与上下文）──────────────────┤
│ ┌──────── ContentArea（内容区）──────┐ ┌─ ChatPanel（对话区）─┐ │
│ │ MaterialPanel（教材面板）          │ │ NodeConversation     │ │
│ │ PracticePanel（练习面板）          │ │ （统一 NodeSession）  │ │
│ └────────────────────────────────────┘ └──────────────────────┘ │
└───────────────────────────────────────────────────────────────┘
```

宽屏下内容区与对话区并列，教材和练习通过同一内容区内的分页或可调整分栏呈现；窄屏下降级为“教材 / 练习 / 对话”三个可切换区域。响应式变化不能创建额外 Session，也不能让用户误以为教材和练习属于两个 Agent。

#### 5.2 ContextHeader

展示 Node 名称、能力目标、所属目标和连接/运行状态。除非存在 Verification 事实，否则不显示“已掌握”；内容已生成、Turn 已完成也不能替代 mastery。

#### 5.3 MaterialPanel

展示最新教材 revision、正文和来源列表。空态引导用户通过统一对话生成教材；来源链接交给 Electron 安全打开，不允许页面直接获得系统权限。

#### 5.4 PracticePanel

展示最新题集 revision、题目和未来的作答入口。学习者视图永不展示隐藏参考答案；F1 静态阶段不实现提交、批改或 mastery 状态。

#### 5.5 NodeConversation

展示同一 NodeSession 的连续历史，承担生成、答疑以及修改教材或题目的自然语言入口。领域面板只接受后端结构化内容快照更新，不解析 assistant 文本来猜测教材或题集是否变化。

### 6. 状态与反馈

每个可加载区域统一区分：

- `loading`：首次读取且尚无可展示快照；
- `ready`：显示最后确认的快照；
- `empty`：读取成功但内容尚未生成；
- `refreshing`：保留旧快照并提示后台更新；
- `error`：保留可用旧内容，提供重试和可理解的错误信息；
- `offline`：桌面端无法连接后端能力，不把请求显示为成功。

对话额外区分 `queued`、`running`、`cancelled` 和 `failed`。取消或失败只终止当前 Turn；已提交的消息、教材和题集快照继续显示，前端不得乐观伪造领域提交成功。

### 7. 数据与权限边界

| 前端区域 | 允许读取 | 允许发起 | 禁止行为 |
|---|---|---|---|
| 目标工作区 | 目标摘要、图投影、MainSession 投影 | 全局协调请求 | 写 NodeSession、宣布 mastery |
| 教材面板 | 当前学习者教材快照、公开来源 | 请求 NodeAgent 修改 | 解析对话生成事实、跨 Node 写入 |
| 练习面板 | 学习者题集视图 | 请求生成/修改、未来提交答案 | 读取隐藏参考答案 |
| Node 对话 | 当前 NodeSession 投影 | start/send/stop | 读取其他 NodeSession |
| 设置 | 可公开配置和连接状态 | 更新允许的配置 | 获取密钥明文、直接访问 Provider SDK |

Renderer 不导入后端 `src/**`，也不持有 Cordis Service、Store 或文件系统能力。未来所有跨边界操作必须通过 preload 暴露的窄接口，并返回可运行时校验的数据。

### 8. 基础可访问性要求

- 一级导航、面包屑、内容区和对话区使用明确 landmark 与标题层级；
- 教材/练习切换可由键盘完成，并具备可见焦点；
- 状态不能只依赖颜色，运行、失败和取消都提供文字；
- 新消息和内容 revision 更新使用非打断式提示，不强制抢夺输入焦点；
- 窄屏切换区域后保留合理焦点位置和未发送草稿。

### 9. 后续实现顺序

F1.2 只实现 `NodeWorkspace` 的静态布局与上述状态样例。目标首页、目标工作区、真实导航、数据加载、消息发送和 IPC/RPC 均等待各自后续 Step，不在静态工作区中提前实现。

<a name="devlog-phase-f1-frontend"></a>

## 阶段 F1 前端信息架构与静态工作区收口

### 阶段目标与结果

F1 从页面信息架构出发，完成视觉方向选择、最小视觉样板、静态对话工作区以及 Electron Renderer 交互与响应式验收。最终界面按用户收敛后的范围只保留 SKILLWORLD 品牌顶部栏、消息历史和 Composer；目标、路线、Node 教材、练习及真实 Agent 对话仍由后续阶段实现。

长期规范分别保存在：

- `12-frontend-information-architecture.md`：页面层级、职责、状态与权限边界。
- `14-visual-design.md`：主题、色板、排版、组件、响应式与可访问性规范。

### F1.1 页面信息架构

#### 做了什么

- 定义目标首页、目标工作区、Node 学习工作区和设置页的层级与职责。
- 明确 Node 工作区中的教材、练习与统一对话布局，以及加载、失败、取消和恢复状态。
- 明确学习者视图、Session 隔离、隐藏参考答案和未来 Preload 接口的权限边界。

#### 关键决策

- Node 学习工作区是首个真实功能页面；Main Agent 与 DAG 只保留未来位置，不伪装成可用功能。
- 教材和练习属于同一 Node，统一对话使用单一 NodeSession；响应式布局不改变领域含义。
- 前端只保留草稿和请求状态，领域事实以后端确认的快照为准；内容生成或 Agent Turn 完成均不能代替 Verification。

### F1.2 视觉探索与方向收敛

#### 原型与选择

- 曾实现三版独立视觉原型供比较，用户最终选定 C“山丘远征站”。
- 选中方向保留亮白画布、暖砂色、克制的探索感和宽松留白；对比原型代码随后清理，不进入生产入口。
- 地图地块后续采用 3D 建模，本阶段不使用临时 SVG 地形替代；图标采用自绘 SVG，不引入图标库、组件库或动画库。

#### Miracle 只读调研

- 只读检查 Miracle 的设计 tokens、工作区布局、聊天滚动、Composer、消息渲染和加载状态，未安装其依赖或复制其实现。
- 采用可借鉴的职责：稳定消息 ID、靠近底部时滚动跟随、输入法组合态保护、纯文本安全渲染、明确加载与失败状态。
- 不采用 Tauri API、终端和文件工作台、Provider 授权 UI、通用 Gateway、复杂扩展界面及超出当前范围的依赖。

### F1.2.1 最小视觉样板

#### 做了什么

- 建立 CSS tokens、自绘操作图标和 CSS Modules 视觉样板，覆盖字体、色板、按钮、标签、卡片、输入框与静态消息。
- 开发模式通过 `?preview=design` 保留样板入口，生产默认入口不加载样板模块。
- 增加前端 TypeScript solution 配置，使编辑器与 `pnpm typecheck` 使用相同的 Web/Main/Preload 配置边界。

#### 关键决策

- 使用原生 button、label 和 textarea 保留键盘与语义能力。
- 样板只验证视觉基础，不伪造 Agent 行为，也不提前实现后端协议。

### F1.2.2 最小对话工作区

#### 做了什么

- 实现 `WorkspaceShell`、`ChatWorkspace` 与 `Composer`，默认入口改为本地对话工作区。
- WorkspaceShell 只显示文字品牌标志；navigation 保留可选插槽，没有内容时不产生空白导航栏。
- Composer 支持空白拦截、Enter 发送、Shift + Enter 换行、输入法组合态保护和 8,000 字符上限。
- 消息只保存在 React 内存中，不请求 Agent、不伪造回复，刷新后不会作为 Session 事实恢复。

#### 视觉与工程调整

- 按用户反馈将 textarea 从三行缩为两行，减小 Composer padding 与底部留白，并移除 Composer 的 focus-within 外环。
- 清理已安装依赖中的弃用用法：React `FormEvent` 改为 `SubmitEvent`，键盘判断使用 `key/isComposing`，electron-vite 改用 `build.externalizeDeps`。
- Electron、React Renderer 与开发预览分别保持独立配置；避免在 Electron 开发进程运行时并发执行生产构建覆盖 `out`。

#### Qwen 流式可行性核实

- 只读确认 `local-vllm/qwen3.8-27b` 使用 OpenAI Chat Completions SSE；关闭 thinking 后正文可以产生真实增量并正常结束。
- 确认当前后端已有 `LLMAdapter`、`StreamChunk` 与 `AgentRuntime`，但没有真实 Qwen Adapter、Kernel Host、对外实时 Turn 出口或 Preload 对话桥。
- 正式接入应由后端提供模型 Adapter 与公共流式出口，再由 Electron Main 和 Preload 桥接；不让 Renderer 或 Main 直接调用模型。

### F1.2.3 交互与响应式验收

#### 做了什么

- 新增可重复运行的 Electron Renderer 验收脚本，覆盖空白输入、Enter、原生 Shift + Enter、输入法组合态、消息气泡间距、焦点、长列表、长消息和 547px 窄屏。
- 删除消息段落额外的 6px 上边距，使气泡上下 padding 均为 12px、段落上下 margin 均为 0。
- 增加滚动偏好：距底部不超过 80px 时跟随新消息；用户滚离底部后保持当前位置。
- 按既有视觉决定不恢复 Composer 外环，只在聚焦 textarea 内显示细下划线。

#### 验收结果

- 原生 Shift + Enter 后草稿包含换行且消息数不变；组合态 Enter 不发送，普通 Enter 正常发送并清空草稿。
- 33 条消息和长文本没有横向溢出；靠近底部时准确跟随至底部，滚离后保持 `scrollTop = 0`。
- 1280px 与 547px 两种视口截图通过视觉核对；TypeScript 检查与 Electron 验收断言全部通过。
- 验收脚本和结果保存在 `frontend/scripts/f1-2-3-qa.cjs` 与 `frontend/qa-output/`。

### 坑与发现

- Electron 隐藏窗口不会进入真实 `:focus` 状态；焦点验收使用隔离测试窗口短暂获得焦点，完成后自动关闭。
- 开发与生产构建共用 `out` 时可能干扰正在运行的 Electron 页面，后续验收应避免二者并发。
- F1 最终实现范围比早期 Node 双栏原型更小；信息架构和视觉规范仍保留未来 Node 工作区设计，但当前产品入口只呈现最小对话。

### 下一步

阶段 F1 已完成。下一步由后端完成 F2.2 Kernel Host、真实 Qwen Adapter、`agent.turn` Handler 与可脚本化 Mock Host；共享契约通过取消和断流测试后，前端进入 F2.3 Electron Main Host 生命周期与传输。

<a name="visual-design"></a>

## SkillWorld 视觉设计规范

**版本：v1.1 · 山丘远征站（地图后续采用 3D 建模）**
**状态：视觉实施基线已确定，页面实现与视觉验收尚未完成。**

本文件是前端视觉单一事实源，不另建重复的 `design.md`。后续调整在此修订；信息架构仍以 `12-frontend-information-architecture.md` 为准。

### 1. 已选方向

用户选择原型 C：**山丘远征站**。亮白、暖砂、低饱和陶土色，结合六边形地形与战棋探索意象；这是学习工作区，不是战斗 HUD，也不是传统课程后台。

本规范保留已选视觉方向，替代已删除的三版原型代码。具体组件仍需在 F1.2 中实现与验收，不代表界面功能已完成。

### 2. 视觉原则

- 内容为主，游戏感来自地形、旗帜、地图坐标和空间层次，不来自金币、经验条或虚构成就。
- 白色卡片、轻描边、宽松留白；不用暗色控制台、霓虹、厚重金属框或大面积高饱和色。
- 教材与练习是同一个 Node 的内容，右侧向导是唯一 NodeSession 对话。
- 探索引导不是系统执行进度，生成教材不等于能力掌握；完成与 mastery 必须来自对应事实。
- 地形是节点身份，不自动映射难度、掌握状态或前置关系；这些语义需要后续产品确认。

### 3. 颜色 Token

以下为选中原型的视觉基线；浅色辅助文字须在落地时提高对比度，而不是机械照抄原型。

| 语义 | 基线值 | 用法 |
|---|---|---|
| canvas | `#fffefa` | 全局暖白画布 |
| surface | `#ffffff` | 教材、任务卡片 |
| surface-warm | `#fffdf9` | 对话面板 |
| surface-muted | `#faf3ea` | 选中任务、浅底提示 |
| text | `#554b40` | 标题与正文主色 |
| text-secondary | `#756958` | 可读辅助文字，替代原型过浅灰色 |
| text-decorative | `#a19788` | 仅非必要装饰，不用于重要标签 |
| accent | `#bb8663` | 旗帜、强调线、装饰图形 |
| accent-strong | `#805536` | 可交互文字、主要按钮背景，需验证对比度 |
| border | `#eee6db` | 卡片轻描边 |
| border-active | `#d9bfa6` | 选中轮廓，配合文字/图标，不只靠颜色 |
| terrain | `#eee8d7` | 普通六边形地块 |
| terrain-active | `#e3d9bd` | 当前地块 |
| terrain-edge | `#cabea2` | 地块厚度与阴影面 |
| mountain | `#b9b4a7` | 山体低饱和色 |

错误、成功、警告另设语义 token，与地形配色分离。普通文字目标 WCAG AA 4.5:1；大文字和必要非文字控件目标 3:1，正式实现时实际测量。

### 4. 字体与尺寸

- 页面主标题：中文宋体/衬线回退，桌面 32–36px，窄屏 24–28px，常规字重。
- 正文与交互：系统无衬线中文字体，正文 14–16px、行高 1.8–2；避免原型 11px 正文进入正式界面。
- 面板标题：16–20px；辅助标签 12–13px；装饰英文眉题可 10–11px，不能承担唯一信息。
- 代码独立使用等宽字体，例如 Consolas、ui-monospace；不把宋体当作 monospace。
- 正文阅读列约 60–75 个拉丁字符宽；长代码在块内横向滚动，不撑破布局。

### 5. 布局与节奏

**当前实施范围覆盖：** 用户最新要求 F1.2.2 只呈现 SKILLWORLD 品牌顶部栏与干净的 Agent 对话区，左侧导航预留可选插槽但不显示空栏。下列节点标题、探索卡、教材/练习双栏为未来参考，不在当前实现；对话仅本地添加用户消息，未连接时明确提示，不伪造回复。

```text
AppShell（应用外壳）
├─ NavigationRail（窄导航栏）
└─ NodeWorkspace（节点工作区）
   ├─ Breadcrumb（面包屑）
   ├─ NodeHero（节点目标与六边形地形）
   ├─ ExplorationGuide（横向探索引导卡片）
   └─ WorkspaceBody（内容主体）
      ├─ ContentPanel（教材/练习切换面板）
      └─ NodeConversation（统一对话面板）
```

- 导航栏约 72px，页面外边距 24–40px；基础间距刻度 4/8/12/16/24/32/40。
- Hero 使用约 24px 圆角、浅暖色渐变与右侧六边形插画；阅读时可收敛高度，不占满首屏。
- Hero 参考高度 220–260px；首次进入至少可见正文开头及对话入口。
- 三张探索卡横排：阅读地形、搭建营地、回顾发现。措辞是引导，不伪造阶段状态。
- 内容面板占剩余主宽度，对话宽度约 320–380px，栏间距 24px。
- 卡片圆角 16–20px，输入框 10–12px；阴影轻微，依赖层级而非浮空效果。
- 参考验收尺寸 1440×900、1280×800、960×640 和浏览器 390×844。
- 中等宽度缩小装饰与外边距；窄屏采用“教材/练习/对话”切换而非三个被挤窄的栏。
- 内容与对话独立滚动，输入区保持可见；面板切换不丢失草稿或上下文。

### 6. 六边形地形语言

- 地图地块后续采用用户规划的 3D 建模，不在当前样板中制作 SVG 地块或地图替代插画；3D 资源格式、渲染引擎与交互另行设计。
- 地形仍以低多边形/轻等距六边形、薄侧面、柔和阴影为美术方向，此处不锁定 3D 技术实现。
- 当前节点用一面陶土色小旗标识；选择态加清晰描边，不只改变填充色。
- Node 页面只显示当前地块的概念插画，邻接装饰必须明确非真实拓扑，不暗示不存在的节点依赖。
- 后续 DAG 地图可沿用形状、材质与配色，但边、选择、缩放、键盘操作和图版本属于未来单独设计。
- 正式图标全部自行设计为 SVG，暂不引入 Lucide、Phosphor 或其他图标库，不使用 Unicode/emoji 拼接导航。

#### 自绘图标规范

- 通用操作图标使用 24×24 viewBox、默认 1.75px 描边、圆角端点与连接，使用 currentColor；典型显示尺寸为 20/24px。
- 图标的光学重心与有效面积保持一致，使用简单几何；不为了六边形主题把所有操作图标都画成六边形。
- 图标按界面需要分批制作，不提前建立完整图标全集：第一批为营地、地图、手册、练习、向导、设置、返回、发送、展开/收起；F4 过程展示补充思考、工具、进行中、成功、失败与展开指示。
- 通用图标默认单色；地形插画允许主题内多色填充与侧面阴影，二者不混用同一尺寸/描边规则。
- 交互图标放入原生 button 并由按钮提供可访问名称；图标本身不重复朗读，装饰 SVG 不进入键盘焦点。
- 图标源文件与地形资产按职责分开组织，只共享必要尺寸/颜色约定，不建立无实际需求的图标注册框架。

### 7. 组件状态与交互

- 教材面板：标题、revision、正文、来源；来源可访问性与打开权限在桌面边界处理。
- 练习面板：题目与后续作答入口；隐藏参考答案不得进入学习者数据，不用 CSS 隐藏代替脱敏。
- 对话：简洁向导消息、浅暖用户消息；状态行独立于内容，工具和错误不假装成自然语言回答。
- Composer（输入区）：使用紧凑两行文本区、浅色边框（border token），点击时不显示包围整个容器的 focus-within 外环；按钮仍保留键盘焦点提示。Enter 提交、Shift+Enter 换行，中文输入法组合阶段不得误提交；真实发送尚未接入时，禁用真实发送或明确标注仅本地添加消息。
- 用户在底部时跟随新消息，向上阅读时不强制拉回；提供“返回最新”入口。
- loading 用骨架或不定进度；empty 提供真实可用下一步；error 保留旧内容并提供重试。
- cancelled 仅表示当前请求终止，不清空已确认内容；offline 与 empty 不混为一谈。
- 不通过模拟百分比暗示真实 Agent 任务进度；错误不能仅短暂闪现后消失。

### 8. 动效与可访问性

- 悬停、选中和面板切换参考 120–200ms，使用透明度和轻位移，不使用持续漂浮地形干扰阅读。
- 遵循 prefers-reduced-motion；焦点清晰、按钮有名称、状态有文字、触控目标建议至少 44px。
- 装饰 SVG 对读屏隐藏；若承载节点信息，则提供简短文本替代。
- 重新连接、加载内容与新消息不抢占焦点；主题 token 本身不能替代对比度检查。

### 9. 实施边界

#### 技术基线

- React + TypeScript；语义 CSS 变量集中管理色彩、字体、间距、圆角、阴影和动效时长。
- 全局样式只负责基础重置与 tokens，组件使用 CSS Modules 隔离；不引入 Tailwind。
- 操作图标自绘 SVG；地形后续通过 3D 建模实现，本阶段不制作地图资产。基础控件采用语义 HTML + 自定义视觉，暂不引入图标库或组件库。
- 简单交互仅用 CSS transition/animation；暂不引入 GSAP 或 Motion，并提供减少动态效果模式。
- 不为追求纯自定义而手写复杂焦点陷阱；当前不做复杂弹窗/选择器，未来确有需要时再单独评估原生能力或无样式交互库。
- 组件按职责拆分，每个手写代码文件不超过 300 行。

#### 当前阶段的实施顺序

1. **视觉基础与样板**：tokens、三个自绘操作图标、按钮/卡片/标签/输入框/消息样板，先确认整体一致性；不制作六边形地块。
2. **最小对话工作区**：品牌顶部栏、可选导航插槽与对话主体；仅本地输入、添加消息，不包含节点标题、教材/练习或预设 Agent 回复。
3. **状态与响应式验收**：内容切换、草稿保留、空态/加载/失败样例、窄屏切换、独立滚动、键盘焦点、减弱动效和截图核对。

每一步先审查再继续，不一次性实现整个后续阶段。样板不是对用户开放的产品路由；演示数据不进入生产默认组合。

当前不实现整体 DAG 地图、真实导航、发送、批改、流式数据、虚拟列表、Markdown 渲染器或 IPC。未来交互原则不等于本阶段已实现能力。

<a name="devlog-phase-f2-agent-integration"></a>

## 阶段 F2：Electron 接入 Agent 与真实流式对话

### 阶段结论与阅读入口

F2 已完成：桌面默认入口通过 Renderer → Preload → Electron Main → Kernel Host → Agent Runtime → Qwen SSE 实现单会话、纯文本、多轮流式对话，支持停止、失败、截断和 Host 异常收敛。

本文合并 F2 规划、F2.1 和 F2.3–F2.7 开发记录，保留实现决策、问题与历史验收证据。F2.2 属于后端交付，原记录保留在 [Backend Kernel Host 与真实模型](AgentCore.md#devlog-step-f2-2-kernel-host)。合并文档编号接续 24 号；其他阶段文档保留现有编号。

- 阶段状态与后续步骤以 [前端开发计划](PlanningHistory.md#frontend-plan) 为准。
- 当前能力与后续边界见 [前端开发计划](PlanningHistory.md#frontend-plan)。
- 下文测试数量和 QA 数据均为各步骤完成时的记录，本次文档合并未重新运行代码测试或桌面验收。

### F3 开发承接基线

- 保持跨进程链路及凭据边界；Renderer 不获得原始 RPC、Node API、模型地址或密钥。
- F2 的公共业务流为 `started → text-delta* → completed/cancelled/failed/truncated`；RPC id、requestId、sessionId 与 turnId 各自承担不同关联职责。
- 单活动 Turn、统一取消、首个终态优先、迟到事件隔离和部分正文保留，是后续扩展必须保留的行为。
- F2 桌面工具集合为空，reasoning 不混入正文；后端支持相关能力不代表前端已经展示。
- F3 已规划助手有序内容块、reasoning、工具卡片和独立会话级命令通知，尚未实现。下一步为 F3.1 公共事件契约，冻结后由后端交付事件出口，前端再扩展桥接、状态与界面。
- 多会话、持久化恢复、Markdown、通用 Gateway 和完整回放仍不自动纳入 F3；具体范围遵循前端计划。

### F2 规划与范围收敛

初始规划曾考虑 snapshot、sequence 和恢复语义，最终 F2.1 MVP 明确延期 snapshot、重连与回放；下面规划内容只作为历史决策背景，不能视为已实现契约。

#### 做了什么

- 将前端计划中的 F2 从方向占位拆为 F2.R–F2.7，覆盖共享契约、Backend Kernel Host、Electron Main、Preload、Renderer 状态、流式 UI 与桌面验收。
- 明确正式链路为 Renderer → Preload → Main → Kernel Host → Agent Runtime，不采用 Renderer 或 Main 长期直连 Qwen。
- 写明后端交接清单、最小产品范围、实施顺序与阻塞门槛；本次未实现代码，也未修改后端计划。

#### 关键决策

- 共享契约先于实现，必须版本化、运行时校验，并定义 snapshot、相关 ID、sequence、终止、错误、取消、兼容和尺寸边界。
- 流式 delta 只负责即时展示，持久事实由 Host 的 Session snapshot/完成事实确认；取消保留部分输出但忽略迟到 delta。
- F2 首版单会话、纯文本、单在途 Turn、工具默认禁用；真实 delta 优先于人为打字延迟。

#### 坑与发现

- 当前后端已有 LLM StreamChunk、Agent Runtime 与 Session Event 基础，但没有真实 Qwen Adapter、桌面对外 Host 或前端可消费的实时 Turn 出口。
- Harness 的 baseline-first、相关 ID、取消贯穿、正文/reasoning 分离和缺终止即断流值得采用；其通用 Gateway、Waterfall 和多 Carrier 超出当前范围。
- 跨端契约是共享控制面，必须指定唯一写入者并串行处理；后端 F2.2 应由后端 Agent 自行写入后端计划。

### F2.1 通用 Stream RPC MVP

#### 做了什么

- 新增共享 `rpc/` 包，提供版本 1 的 open/item/end/error/cancel 协议、严格运行时校验、StreamRpcClient、StreamRpcServer、StreamRpcRouter 与 NDJSON 增量分帧。
- 新增唯一业务契约 `agent.turn`：输入 sessionId/requestId/text，输出 started、text-delta 及 completed/cancelled/failed/truncated 终态。
- 新增共享 RPC 独立 TypeScript 配置和 8 个协议/生命周期测试；没有修改前后端包清单或锁文件。

#### 关键决策

- RPC 核心不依赖 Electron、React、Cordis 或模型；stdio 仅是后续第一个 Transport。
- 第一版只支持请求对应流式响应，不做 unary、snapshot、重连、工具或 reasoning；Agent 流要求 started 开头且恰好一个业务终态。
- 可序列化 RpcFailure 与可抛出 RpcError 分文件；双方校验精确字段、版本、JSON-safe 数据、尺寸与业务输出顺序。

#### 坑与发现

- NDJSON 不能假设一个 data chunk 对应一帧，因此覆盖半行、多行及 finish 残留；单帧上限 1,048,576 字符。
- Client 取消后立即结束本地迭代并忽略迟到帧，同时向 Server 发送 cancel；Server 将其转换为 Handler 的 AbortSignal。
- 根项目原有 19 个测试文件共 150 项通过；RPC 独立 2 个测试文件共 8 项通过；所有手写 RPC 文件低于 300 行。

### F2.2 Backend Kernel Host 交付摘要

详细决策、启动配置与验收保留在 [后端原始记录](AgentCore.md#devlog-step-f2-2-kernel-host)。

- Host 复用 `createApp()` 和 Agent Runtime，stdin/stdout 使用 NDJSON，诊断日志只走 stderr；桌面默认 `toolNames: []`。
- Qwen Adapter 解析 Chat Completions SSE；正文与 reasoning 分离，正文已发布后遇到断流不重试，避免重复前缀。
- Host 默认输出上限为 8192 token，默认关闭 thinking；模型凭据由 Host 环境提供。
- `max-tokens` 映射为 `truncated`，业务失败与 RPC 传输失败分开处理；stdin EOF 取消活动请求。
- 提供真实 Host 与 Mock Host；当时后端 169 项、共享 RPC 11 项测试及根构建通过。

### F2.3 Main Host 生命周期与传输

#### 做了什么

- Electron Main 现在只创建一个 `KernelHostProcess`，启动真实或 Mock Kernel Host，并在应用退出前关闭 RPC 与子进程。
- 新增客户端 stdio NDJSON Transport，直接复用共享 `StreamRpcClient`，向后续 Preload 提供通用流式请求入口。
- 新增 Host 启动配置、就绪检测、stderr 脱敏与大小上限，以及启动失败、崩溃、取消和强制退出保护。
- 增加 3 个测试文件共 9 个测试，并完成 Electron Mock Host 实机启动。

#### 关键决策

- Windows 下不直接执行 `pnpm.cmd`；Electron 以 `ELECTRON_RUN_AS_NODE=1` 启动根工程的 `tsx` 和 Host 入口，参数保持数组传递。
- Main 不解释 `AgentTurnEvent`，只按公共 `RpcMethod` 路由流；业务顺序继续由共享 RPC 输出校验器负责。
- 窗口关闭时先结束 Host stdin，让 Server 取消并排空活动请求；超过时限才发送终止信号。

#### 坑与发现

- Electron 44 在 Windows 使用 `shell:false` 直接 spawn `.cmd` 会返回 `EINVAL`，且同步 spawn 异常必须转换为 rejected Promise，调用方的 `.catch()` 才能统一处理。
- 命令不存在时 Windows 不保证触发 `exit`；清理等待必须把 `error`、`exit` 和 `close` 收敛成同一个退出事实。
- stderr 可能没有换行且无限增长，因此超限行直接丢弃，避免日志泄密和无界缓冲。
- 参考 `deepseek-harness/packages/core/agent-loop/src/{index,agent}.ts` 的单一 `AbortSignal` 和 dispose 取消语义；当前桌面 MVP 沿用共享 RPC 的 cancel/EOF 传播，未引入 Harness 的 Gateway、Waterfall、多 Carrier 或持久恢复。

### F2.4 Preload 最小安全桥

#### 做了什么

- 新增固定的 Agent Turn IPC start、cancel 和 update 通道，Main 不接受 Renderer 自定义 method 或 channel。
- 新增 Main 侧 `AgentTurnController`，管理唯一活动 Turn、Renderer 所有权、取消、迟到更新和安全错误映射。
- Preload 仅向 `window.desktop.agent` 暴露 `startTurn`、`cancelTurn` 和 `onTurnUpdate`，订阅返回 cleanup。
- 新增 Renderer 可见类型与更新解析器，Preload 在投递前再次校验 Agent 事件和桥接错误。

#### 关键决策

- Renderer 提供业务 `requestId`，RPC 自己生成并管理协议 `id`，两者不混用。
- Client 取消会立即结束本地 RPC 流，因此 Main 将该控制结果收敛成公开 `cancelled` 业务事件。
- 业务终态一旦发布便优先成立，即使 Host 在随后的 RPC `end` 前退出，也不追加第二个桥接错误。
- 未知异常只暴露固定 `host-unavailable` 信息，避免进程路径、堆栈或凭据进入 Renderer。

#### 坑与发现

- IPC 调用者必须和活动 Turn 的 `ownerId` 一致才能取消，窗口销毁也会取消其请求。
- 订阅必须移除注册时的同一个函数引用，否则 React 卸载后会继续收到事件。
- 参考 `deepseek-harness/packages/core/agent-loop/src/{index,agent}.ts` 的单一取消信号、首个终态收敛和迟到输出隔离；当前桥接只支持一个固定 `agent.turn`，未采用 Gateway、Waterfall、多 Carrier、重连或回放。

### F2.5 Renderer 对话状态内核

#### 做了什么

- 新增纯函数 `conversationReducer`，管理用户消息、助手占位、活动 Turn、正文 delta 和所有业务终态。
- 新增 `useAgentConversation`，负责固定本地会话、请求 ID、Bridge 订阅、开始、取消和卸载清理。
- 按当前 `requestId` 过滤迟到更新，同时只允许一个活动 Turn。
- 增加状态机测试，当前前端共 7 个测试文件、27 项测试通过。

#### 关键决策

- 一次提交原子加入用户消息与空助手消息，避免首个 delta 到达前没有稳定渲染目标。
- `started` 记录 Host `turnId`，首个 `text-delta` 将助手状态切为 `streaming`。
- `completed`、`cancelled`、`failed` 和 `truncated` 都清除活动 Turn，并保留已经生成的正文。
- Bridge 或 start/cancel 命令失败只影响当前请求；聊天状态仅保留稳定 `code/message`，不保存扩展 details。

#### 坑与发现

- React render 尚未提交时也可能连续触发发送，因此 Hook 使用同步 ref 执行互斥，reducer 再维护可渲染的活动状态。
- 取消命令可能和自然终态竞争；只有 ref 仍指向同一请求时才允许命令失败覆盖状态。
- 参考 `deepseek-harness/packages/core/agent-loop/src/{index,agent}.ts` 的单活动执行、统一取消、流式前缀保留和迟到输出隔离；当前 Renderer 内核只管理本地单会话文本，不采用队列、回放、持久化或多会话调度。

### F2.6 流式对话界面

#### 做了什么

- `ChatWorkspace` 已接入 `useAgentConversation`，真实消息、活动状态、发送和取消替代 F1 本地消息数组。
- 新增 `MessageList`，展示用户气泡、助手正文、等待、流式光标、取消、失败和截断状态。
- `Composer` 在生成期间切换为停止按钮，同时保留草稿编辑、Enter 发送、Shift+Enter 换行和输入法组合态保护。
- 新增完整 Electron QA 入口，覆盖 Main、Preload、Renderer、RPC、Mock Host 和真实 Qwen Host。

#### 关键决策

- 正文直接显示真实 delta，不增加人为逐字定时器；React 只合并同一绘制帧内的更新，不延迟完成语义。
- 用户位于底部 80px 范围内才自动跟随；主动滚离后，长回复不会强制改变阅读位置。
- 助手正文继续使用 React 文本节点和 `white-space: pre-wrap`，不解析 Markdown 或 HTML。
- 流式光标和等待点遵循 `prefers-reduced-motion`，终态立即移除动效。

#### 坑与发现

- Vitest 原配置只发现 `.spec.ts`，必须显式加入 `.spec.tsx` 才会执行组件渲染测试。
- 隐藏 Electron 窗口会节流绘制并产生过期截图，QA 改为可见窗口后再捕获桌面与窄屏画面。
- QA 入口从 `out/main` 直接启动时需要显式设置仓库根目录，避免 Host 的 `tsx` 路径多偏一层。
- 参考 `deepseek-harness/packages/core/agent-loop/src/{index,agent}.ts` 的流式前缀保留、取消收敛和终态优先；UI 没有引入人工打字队列、Markdown、工具调用展示或多会话。

#### 验证结果

- 9 个测试文件、32 项测试通过，TypeScript 与 Electron build 通过。
- Mock 全链路在 140ms 时显示 200/2220 字符、停止保留 160 字符，完成正文完整；桌面和 560px 窄屏无横向溢出。
- 滚到顶部后，后续 2220 字符回复保持 `scrollTop=0`；真实 Qwen 全链路成功返回 8 字正文并正常完成。

### F2.7 错误与桌面验收

#### 做了什么

- Main 的 start IPC 改为返回受校验的 `accepted/rejected` 结果，Preload 转为 `DesktopAgentCommandError`，Renderer 不再把所有拒绝压成“无法启动 Agent 请求”。
- 区分 `turn-in-progress`、`bridge-closed`、`invalid-input`、`host-unavailable`、`connection-closed` 和 `turn-timeout`。
- `AgentTurnController` 增加 120 秒活动 Turn 超时，超时优先于取消收敛为明确的桥接错误。
- 扩展 Electron QA，覆盖 failed、truncated、crash、hang→timeout、Host 启动失败、中文 IME、长回答、停止、滚动保护和真实 Qwen。

#### 关键决策

- IPC 命令拒绝是正常业务结果，不通过 Electron reject 传递未结构化 Error；Main、Preload 和 Renderer 都校验同一个稳定结果对象。
- 超时只由 Main 的活动 Turn 计时器产生，触发后 Abort 同一请求信号，避免 Renderer 另起不一致的计时器。
- 已经发布业务终态后，后续 transport 错误或 delta 都被忽略，保留首个终态与可见正文。

#### 坑与发现

- “无法启动 Agent 请求”表示 IPC invoke 被拒绝，发生在 Qwen 前；真实模型链路应显示 Host/transport 失败或业务失败。
- 真实 Qwen 验收在新回执格式下仍返回 8 字正文；Model 与 Host 已经接通。
- 窗口关闭会取消同一 owner 的 Turn；Host 进程清理由 F2.3 生命周期管理器负责。
- 参考 `deepseek-harness/packages/core/agent-loop/src/{index,agent}.ts` 的统一取消、超时优先、流式前缀保留和终态收敛；本阶段没有实现断线恢复、重放、队列或多会话调度。

#### 验证结果

- 前端 9 个测试文件、38 项测试通过，TypeScript 与 Electron build 通过。
- Electron Mock QA 验证 Host 启动失败、业务失败、截断、断流、超时、取消、终态后 delta、窗口关闭取消、中文 IME、长回答和滚动保护。
- 真实 Qwen 经 SSE→RPC→IPC→React 成功完成，结果写入 `frontend/qa-output/f2-6-real-results.json`。

<a name="devlog-step-f3-1-public-events"></a>

## F3.1 公共事件契约

> 路径说明：本文记录 F3.1 完成时的实现。后续文件目录已重构，当前路径见 [实施记录](Engineering.md#devlog-structure)；其中原 stream-rpc.ts 的保留说明已被本次按状态所有权拆分取代。

### 做了什么

完成 `agent.turn.v2` 的有序助手内容事件、`session.command.v1` 的独立命令响应流，以及两端的输入身份绑定、字段与生命周期校验。F2 的 `agent.turn` 和 RPC v1 帧保持兼容。本步骤的共享 `rpc/**` 与文档更新由本会话串行写入；没有注册真实 Host Handler，也没有修改 Electron/Renderer 生产代码。

#### 模块与依赖

```text
StreamRpcClient / StreamRpcServer（流式客户端／服务端）
  → RpcMethod（方法契约，校验器接收本次已校验输入）
    ├─ content-stream（助手流状态机）
    │   → content-validation（助手字段校验） → content（事件类型与限制）
    └─ command（命令契约与状态机）
        → notification（会话通知校验） → content-validation（安全错误校验）
```

- `rpc/content.ts`：Turn/Step/Content/Tool 联合类型、身份作用域、可展示错误和尺寸常量。
- `rpc/content/validation.ts`：单个助手事件与安全错误的精确字段校验。
- `rpc/content/stream.ts`：公开方法、每次调用独立的助手状态机和有界 ID 集合。
- `rpc/notification.ts`：独立会话通知词汇及字段校验；普通通知可无 commandId。
- `rpc/command.ts`：命令输入、命令专属通知与有限响应流状态机。
- `rpc/protocol.ts`、`rpc/stream-rpc.ts`：Client/Server 向输出校验器传入已校验输入；旧的无参数工厂继续可用。
- `rpc/index.ts`：包级公共出口；内部实现直接依赖所有者文件，没有循环运行时依赖。

#### 方法与兼容

| 方法 | 输入 | 输出 | 兼容策略 |
|---|---|---|---|
| `agent.turn` | 原 sessionId/requestId/text | 原 started/text-delta/终态 | 原样保留，F2 默认入口继续使用 |
| `agent.turn.v2` | 同 F2 输入与上限 | TurnEvent | 新方法显式选择，不向旧流注入新字段 |
| `session.command.v1` | sessionId/commandId/name/args | CommandNotification | 不要求 requestId 或 turnId |

所有方法继续使用 RPC `version: 1` 的 open/item/end/error/cancel 帧。旧 Host 未注册新方法时返回 `method-not-found`，桌面应明确显示不支持；不能自动把命令发成聊天或无声丢弃工具/reasoning。方法版本是业务词汇版本，独立于传输帧版本。

#### ID 归属

| ID | 所有者与唯一性 | 关联规则 |
|---|---|---|
| RPC id | Client 生成，每条活动逻辑流唯一 | 仅关联传输、取消及响应；不当作业务 ID |
| sessionId | 已解析的 Host 会话，调用者引用 | 每个助手事件／通知必带，必须匹配输入 |
| requestId | 桌面生成，一次 Turn 调用唯一 | 助手事件必带，不代表模型内部的多次请求 |
| turnId | Host 在接受调用后确定 | turn-started 首次固定，后续事件完全一致 |
| stepId | Host 为每次可见模型请求确定，Turn 内不复用 | Step 顺序执行；已发布增量后不能用同一 Step 重试并追加重复前缀 |
| messageId | Host 为该 Step 的助手消息分配，Turn 内不复用 | 与 stepId 一对一；未提交时只是观察标识，提交时沿用该 ID 或由 Host 保持稳定映射 |
| contentIndex | Model Adapter 分配，每个 Step 内唯一 | content-started 的到达顺序决定显示顺序；可在下一个 Step 从 0 重新使用 |
| toolCallId | Host 规范化的工具调用标识，Turn 内不复用 | 与工具 contentIndex 固定配对；Provider 重复 ID 须由 Host 映射并保留后端关联 |
| commandId | 桌面为一次命令调用生成，不当作命令名 | 命令流必带，匹配输入；重试必须新建，不承诺幂等或 exactly-once |
| notification.id | Host 分配，Session 内唯一 | 一次命令始终使用同一 id，在时间线上原位更新 |

跨 Turn 的渲染键至少包含 sessionId/requestId/turnId；本校验器检查单条流内的唯一性，不承担全局会话注册表。通知没有 turnId/stepId/messageId 字段；一般通知可省略 commandId，但本次公开命令方法只接受有 commandId 的通知。

#### 助手事件与顺序

- `turn-started` 固定本次 Turn；`turn-completed/cancelled/failed/truncated` 恰好一个终态。failed 携带安全 failure。
- `step-started` 固定 stepId/messageId；`step-completed` 要求本 Step 所有内容已结束、所有工具已有结果。正常 Turn 至少完成一个 Step，不能在活动 Step 中直接 completed。
- `content-started` 指定 kind 为 text/reasoning/tool-call；工具内容另带 toolCallId/toolName。所有内容支持 `content-delta { delta }` 和 `content-completed`。
- text/reasoning 的 delta 为正文／模型可展示思考；工具 delta 为原始参数文本片段，可为尚未完整的 JSON。校验器不解析参数、不执行工具；无参数调用可以没有 delta。
- 允许多个内容同时打开、按 contentIndex 交错追加；展示顺序取 content-started 顺序，不按 delta 到达时间重排。已结束内容不能再追加，正文—工具—正文需要新的 contentIndex 或新的 Step。
- `tool-started` 只允许工具参数块结束后发生，表示实际进入执行，不是参数生成。不同工具可同时执行。
- `tool-result` 关联原 Step/message/content/toolCallId；成功必须先 tool-started，失败或取消可以直接结束待执行调用，以表达参数错误、策略拒绝或执行前取消。结果允许交错到达，不能重复或关联未知调用。
- 工具结果为 status、纯文本 summary/detail；failed/cancelled 另带 failure。detail 可为空、按需展开，不向 Renderer 传递任意对象或私有堆栈。
- failed/cancelled/truncated 可从活动 Step／未完成内容／未结算工具中断，保留现有部分内容。后续 Renderer 应把未完成项标为中断或结果未知，不能伪造工具成功、完整结果或业务回滚。
- 任意解析失败后该校验器永久拒绝后续事件；无业务终态的正常 EOF 和终态后的事件均报错。

可执行顺序样例见 `rpc/content/tests/content.spec.ts`：reasoning → text → 两个交错参数工具内容 → 工具启动／结果 → 下一次模型请求正文 → Turn 完成。

#### 命令通知与生命周期

输入 name 使用不带斜杠的小写名称，匹配 `[a-z][a-z0-9-]*`；args 是原样文本，可为空，具体语法由 Host Handler 校验。UI 在 F3.5 识别斜杠命令；未知但语法合法的名称送 Host 判定，不进入模型上下文。

输出都是 `type: notification`，含 id/sessionId/commandId/status/message。正常顺序为一次 running → 一次 succeeded/failed/cancelled → RPC end；准入前拒绝或取消可以直接 failed/cancelled。running 表示已进入处理，不保证产生副作用；succeeded 必须由真实 Handler 完成操作后发布。禁止重复 running、提前 succeeded、更换通知 id 或终态后继续更新。

每次命令使用独立的有限响应流；不增加底层无关联通知帧，不创建常驻订阅。当前普通会话通知只冻结类型，不声明已有全局推送通道。Client 的正常结束、异常、迭代器关闭、Abort 或 dispose 继续清理活动流和监听器；窗口所有者与 Preload 订阅 cleanup 由 F3.3 接入。

RPC cancel 延用现有语义：Client 立即停止等待、发送 cancel 并隔离迟到帧，Server 将其转为 Handler 的 AbortSignal。Host 只有确认尚未提交或已经协作中止时才能发布业务 cancelled；若已提交则以真实结果为准。本地 RpcError(cancelled) 不是业务撤销证明，后续 UI 应表达“已停止等待，执行结果未确认”，不能把它伪造成 Host 确认的 cancelled；断流、超时同样不能推断副作用不存在。本阶段没有恢复查询和自动重试。

F3 的默认业务准入策略冻结为同一 Session 的 Turn 与命令互斥：Host 在任何 await 前占用共同活动槽，成功、失败或取消清理完毕后释放。已有 Turn／命令时新命令返回 failed、code=`session-busy`，不发布 running、不执行；新 Turn 通过 turn-started → turn-failed(session-busy) 收敛。Main 可提前拒绝，但 Host 必须兜底；准入锁在 F3.2 实现，公共 RPC Router 本身不限制不同流并发。被拒绝的通知可与活动 Turn 的观察事件交错，UI 以本地首次接收顺序插入，不承诺跨流全局序号。

命令业务错误约定：`unknown-command`、`invalid-arguments`、`session-busy`、`command-failed`、`command-cancelled`；错误 code 保持可扩展，UI 不解析 message 驱动状态。传输、协议和不支持方法仍走 RPC error，不伪装成命令业务成功／失败事实。

#### 校验与尺寸

| 内容 | 上限（JavaScript UTF-16 code unit） |
|---|---:|
| 各类 ID、工具名称、安全错误 code | 128 |
| Turn 输入文本、命令 args | 32,768 |
| 命令 name | 64 |
| 单 delta | 16,384 |
| 单内容累计 delta | 262,144 |
| 工具 detail | 65,536 |
| summary、通知 message、安全错误 message | 4,096 |
| Turn 累计 delta + 工具 summary/detail | 1,048,576 |
| 每 Turn Content / 全部业务事件数 | 1,024 / 65,536 |
| 原 RPC 编码后的单帧 | 1,048,576 |

Step 数不设置第二个业务上限，由 `AgentRuntime.maxSteps` 作为唯一事实源；RPC 的 65,536 总事件预算是独立的传输资源保护，统计 Turn、Step、Content 和 Tool 全部业务事件，使空 Step 与身份集合也有内存上界。Host 在发送前为已打开 Content、当前 Step 和 Turn 终态预留闭合事件；正文超过内容、Turn 或单帧预算时只截断展示数据，只有无法安全开始下一个 Step 时才停止 Runtime 并输出 `resource-limit-exceeded`。模型以 max-tokens 结束仍输出 turn-truncated。工具的大结果在 Host 转为有界展示摘要／详情，完整业务结果仍以后端事实为准；本步骤不实现 spill 或详情读取 API。DisplayFailure 只允许 code/message，不接受 RpcFailure 的任意 details；Host 仍负责确保这两项本身已经脱敏。

状态机不累计正文，只保存字符计数和由事件总数约束的身份集合；普通事件平均 O(1)，Step 完成检查 O(本 Step 内容数)，总存储 O(步骤数 + 内容数)。

### 关键决策与 Harness 对照

- 核对 `deepseek-harness/packages/core/agent-loop/src/agent.ts`：保留正文/reasoning 分离、多次模型请求和中断前缀。这里用显式 Turn/Step/Content 观察事件，不照搬内部 chunk 日志。
- 核对 `deepseek-harness/packages/core/agent-loop/src/tool-calls.ts`：参数准备、实际调度和结果归属分开，失败或取消可能发生在调度前。这里允许不同工具结果按发布顺序到达；不新增 Harness 并行池或调度器。
- 核对 `deepseek-harness/packages/core/session/src/index.ts` 的 post-commit session/event：已提交的工具结果／命令操作只在成功提交后发布事实观察；增量可先于提交，不能凭观察完成推断持久化。
- 核对 `deepseek-harness/packages/interaction/commands/src/types.ts` 的 command/run、command/done 与 commandId，以及 `packages/api/session-controller/src/commands.ts` 的 Host 命令所有权：命令反馈不进入模型上下文。这里采用独立命令响应流和明确 cancelled，不冒充 Harness 的现成 UI 线协议。
- 未引入持久化 chunk、Session 回放、Gateway、Waterfall、多 Carrier、通用命令注册系统或长期订阅。

### 坑与发现

旧输出校验工厂没有输入参数，单靠输出流内部 ID 一致不能拒绝第一帧串请求；现在 Client 和 Server 都绑定已解析输入并快照身份。工具参数可交错生成，因此不能把“同一时刻只有一个打开的内容”当作约束。取消与提交可能竞争，前端停止等待和后端取消事实必须区分。

### 验证

- `pnpm exec tsc --noEmit -p rpc/tsconfig.json` 通过。
- `pnpm exec vitest run --config rpc/vitest.config.ts`：4 个文件、42 项通过。
- `pnpm typecheck` 与 `pnpm --dir frontend typecheck` 通过。
- `pnpm --dir frontend test`：9 个文件、38 项通过。
- 测试覆盖新旧方法共存、输入身份两端绑定、多 Step／交错参数与结果、错误关联、缺失／重复终态、异常后关闭、尺寸累计上限、无 Turn 命令、取消透传和迟到成功隔离。
- 本次没有运行 Electron 视觉／真实模型验收，新方法尚未接入 Host 与 Renderer，不宣称桌面已获得 F3 功能。

### 下一步

F3.2 由后端所有者登记并交付新方法 Handler、稳定 ID 映射、受控工具列表、Session 准入互斥、至少一个真实命令以及确定性 Mock 场景。F3.3 可基于本契约和 Mock 开发桌面桥接与状态，必须遵守取消未知结果与首终态规则；最终实机验收仍等待真实 Host 交接。

<a name="devlog-f3-2-1-assistant-content-events"></a>

## F3.2.1：助手内容事件接通与链路收敛

### 做了什么

- 将 Adapter 的实时输出统一为 `ModelEvent`：正文、reasoning 与工具调用共用 `content-started/content-delta/content-completed` 生命周期，并以 Step 内 `contentIndex` 关联交错片段。
- 新增唯一 `StepAccumulator`，由 `collectStream` 在一处把同一 `ModelEvent` 分给实时回调和完整内容聚合；删除旧 `BlockAssembler` 及 Agent/Host 的重复内容组装状态。
- 将 `AgentTurnObserver` 的多方法回调替换为单一 `onEvent(TurnEvent)`。`AgentRuntime` 负责 Turn/Step 开始与结束，模型内容事件只补充 `turnId/stepId/messageId` 后实时转发。
- `agent.turn` v1 继续只投影正文 delta 与原终态；`agent.turn.v2` 直接消费 `TurnEvent`，补充 RPC scope、字符预算和传输队列，不重建完整消息。
- 将公共 RPC 的 `AssistantEvent`、`BlockEvent`、`block-*`、`blockId` 统一为 `TurnEvent`、`ContentEvent`、`content-*`、`contentIndex`；`contentIndex` 可在不同 Step 复用。RPC 不再定义独立 Step 上限。
- v2 暂不发布 tool-call 内容；工具线上生命周期仍由 F3.2.2 实现。stdio 坏 JSON、非法 RPC 外层帧和超长行可在换行后恢复，非法 UTF-8 仍关闭连接。
- 将 Host v2 字符预算测试拆到 `tests/host/turn/v2/limits.spec.ts`，使主生命周期测试保持单一职责并覆盖工具 Step 后 `contentIndex` 从 0 复用。

### 关键决策

- 实时与完整内容只在 `collectStream` 分叉一次：`StepAccumulator` 先校验并累积事件，再调用实时消费者，避免无效模型事件先泄漏到线上；Session 仍只持久化完整 `Message`，不新增片段日志。
- `ContentBlock` 只表示模型可生成的 text/reasoning/tool-call；`MessageContent` 才额外包含 `tool-result`，从类型上阻止模型流生成工具结果。
- `messageId` 在 Step 开始时生成，实时事件与最终持久化消息使用同一 ID。每个 Step 在进入下一 Step 前发布 `step-completed`，因此下一个 Step 可安全重用 provider 的 `contentIndex`。
- 模型失败只有在实时消费者尚未公开内容时才能在同一 Step 内重试；`onEvent` 返回 `false` 可声明事件被有意保留在进程内，因此 v1 隐藏的 reasoning 不阻止重试。公开任何内容生命周期后，失败收敛为 `stream-output-interrupted`，避免同一 Step 重复 `contentIndex` 而线上无法区分 attempt。
- 展示预算不伪造业务终态：Host 在 Unicode 安全位置截断超限 delta，单内容满额后仍允许后续内容。RPC 的 65,536 总事件预算统计 Turn、Step、Content、Tool 全部业务事件，Host 为已打开 Content、当前 Step 和 Turn 终态预留闭合槽位；若下一个 Step 已无法完整表达，`onEvent` 在模型请求前中止该 Step，最终输出 `resource-limit-exceeded`。`turn-truncated` 仍只对应 Runtime 的 `max-tokens` 结果，业务 `maxSteps` 只由 `AgentRuntime` 所有。
- Session 先提交 `turn-ended`，再发布实时 `turn-finished`；收到公共终态的消费者随后读取 Session 时不会观察到未闭合 Turn。

### Harness 对照

- 参考 `deepseek-harness/packages/core/agent-loop/src/agent.ts:339-435`：采用“一个 Step 内消费模型流、由单一 assembler 生成完整 assistant message、模型请求可在 Step 内重试”的职责划分。
- 参考 `deepseek-harness/packages/llm/llm/src/assembler.ts:37-178`：采用按 index 聚合交错片段、截断时不保留不安全工具调用的机制。
- 本项目没有照搬 Harness 的 `assistant/chunk` 持久化、回放 metadata、delta-only 容错和 interrupted message；当前 PRD 只要求完整 Message 持久化，因此 `StepAccumulator` 对缺少 started、类型变化、重复完成等错误严格失败。

### 坑与发现

- Qwen 请求序列化读取的是 `MessageContent[]`，不能把文本提取 helper 限定成 `ContentBlock[]`；tool-result 消息也需要被正常筛选其中的 text 内容。
- tool-call 的名称可能随 delta 增量产生，不能由 `content-started` 假设完整名称。F3.2.1 在 Host 输出前整体过滤 tool-call，避免发出无法满足现有 RPC 工具字段的半条生命周期。
- Qwen 极少数首片段缺少 tool-call ID 的情况不能等待后续 ID，否则多个调用会重排并形成无界缓冲；Adapter 首次出现即生成全局唯一 fallback ID，后续真实 ID 只校验自身稳定性，不改写已发布 ID。
- `contentIndex` 只在 Step 内唯一；RPC 校验器必须在 `step-completed` 后清空活动内容映射，但 Turn 级内容总数和 `toolCallId` 唯一性继续累计。
- 超时原先在 `publishedContent` 判断前直接返回可重试 `TIMEOUT`，会让同一 Step 再次发布从 0 开始的 `contentIndex`；现在超时、Provider error 和断流共用失败收敛，公开后统一变成不可重试的 `stream-output-interrupted`，外部取消仍优先。
- `error/cancelled` 终态原先会强行组装未完成 tool-call，使“缺少名称”的 `TypeError` 覆盖真实错误；现在这些终态丢弃所有工具半成品，只保留安全的 text/reasoning 前缀和原始 finish reason。
- 只统计 Content/Tool 事件会让恶意空 Step 无限扩张身份集合；总事件预算现覆盖全部业务事件，但不重新引入与 Runtime 冲突的 Step 数上限。
- `StreamEventQueue` 仍未实现生产者背压，但总事件与字符预算限制了单 Turn 产出；队列消费由数组 `shift()` 改为游标，避免上限规模下的 O(n²) 搬移。

### 验证

- `pnpm typecheck` 通过。
- `pnpm test`：32 个文件、229 项通过。
- `pnpm exec tsc --noEmit -p rpc/tsconfig.json` 通过；`pnpm exec vitest run --config rpc/vitest.config.ts`：6 个文件、42 项通过。
- `frontend` 下 `pnpm typecheck && pnpm test`：9 个文件、38 项通过；未修改 `frontend/**`。
- `git diff --check` 无空白错误，仅报告仓库现有的 LF/CRLF 转换提示。
- 未运行真实 Qwen API 或 Electron 实机；桌面尚未接入 v2，tool-call/tool-result 线上展示也尚未实现。

### 下一步

- F3.2.2：接通工具开始与结果事件，并确定模型增量工具名到公共 `content-started` 完整工具名之间的映射时机。
- F3.2.3：实现会话命令流与 `/hello` 命令。
- F3.2.4：补齐 Mock 场景与跨端交接验收。

<a name="devlog-f3-2-tool-policy"></a>

## F3.2.1.2：工具能力归属收敛

### 做了什么

- `AgentRuntime` 将缺省工具选择统一解析为冻结的空集合；模型请求和工具执行共用这份已解析白名单。
- v1/v2 RPC Handler 不再传递或硬编码 `toolNames`，RPC 请求继续只包含会话、请求和用户文本。
- NodeAgent 等受信任领域入口保留显式能力集合；真实闭环脚本也显式声明测试工具。
- 新增回归场景，证明未授权回合不暴露 Tool Schema，模型即使伪造已注册工具调用也只能得到 `tool-not-allowed`。

### 关键决策

- 缺省语义从“全部已注册工具”改为“无工具”，避免新入口漏传策略时静默扩大权限。
- `ToolService.schemas()` 的通用查询能力保持不变；安全缺省由拥有 Turn 生命周期的 `AgentRuntime` 负责收敛。
- 参考 `deepseek-harness/packages/core/session/src/types.ts:93-98` 的 Agent preset 归属：工具与 prompt 属于会话使用的 Agent 组合，而不是传输请求。当前项目尚未持久化 preset，因此 NodeAgent 继续在执行时生成可信 Profile，普通桌面 Agent 使用内核缺省空能力。

### 坑与发现

- 旧的 `RunTurnInput.toolNames === undefined` 会一路传给 `ToolService`，其通用语义是“不过滤”，所以只删除 Host 的空数组会意外开放全部工具；必须先在 Runtime 内 fail-closed（安全关闭）解析。
- 仅限制发给模型的 Schema 不足以形成权限边界，执行阶段仍需使用同一白名单拒绝模型伪造调用。

### 下一步

- F3.2.2 在不改变工具权限所有权的前提下，将内核已经允许并实际发生的 tool-call、tool-started 和 tool-result 投影到 `agent.turn.v2`。

<a name="devlog-unified-turn-events"></a>

## F3.2.1.3：统一回合观察事件

### 做了什么

- 唯一的 `TurnEvent` 定义位于 `shared/content.ts`，连同身份、展示错误和观察输出上限组成无运行时依赖的共享契约。`rpc/content.ts` 保留包级公共出口，`rpc/failure.ts` 复用展示错误类型；内核不导入 RPC 模块。
- 删除 Host 的 `V2Output` 和 `terminal.ts`，将 Unicode 切片辅助函数移到 `src/agent/output/split.ts`。新增内核 `TurnOutput` 直接接收 ModelEvent 与 start/startStep/endStep/finish 生命周期调用，不再定义中间 TurnEvent。
- Runtime 在 Turn 开始时创建输出状态，requestModel 将同一模型事件交给输出层；完整消息仍由 StepAccumulator 聚合。Session 提交 turn-ended 后，Runtime 才调用 finish 发出终态。
- v2 Host 只创建队列、转交同一个事件对象、传播异常并清理取消；v1 保留正文过滤和旧终态兼容。
- AGENTS.md 加入流程化、模块与实现最简化、改动代码不写解释性注释的规则。设计原因留在文档，必要校验和取消清理继续保留。

```text
Adapter -> ModelEvent -> collectStream
                            |
                            +-> StepAccumulator -> Message -> Session / Tools
                            |
                            +-> TurnOutput <- Runtime lifecycle / TurnResult
                                    |
                                    v
                         TurnEvent (shared/content.ts)
                                    |
                              Host queue
                                    |
                         RPC validator -> item frame
```

### 关键决策

- shared/content.ts 是可供任意观察者消费的业务契约，不含 RPC method、帧、异常类或后端私有依赖。RPC 保持 agent.turn.v2、传输 version 1、字段和校验器不变；公开工具事件变体继续保留，但实际工具观察输出仍待 F3.2.2。
- requestId 保留用于现有调用关联；Host 传入业务 requestId，其他内核入口缺省使用 userMessage.id。Step 开始时生成的 messageId 同时用于事件和 Session 消息。
- TurnOutput 使用逐次等待的回调，返回值保留 false 表示未发布的语义。requestModel 记录是否实际发布内容；仅未发布的失败尝试可以重试，beginAttempt 清理上一未发布尝试的内容索引。
- 内容生命周期、字符上限、事件预留槽和终态分类只有内核一个所有者。正文截断保留 Unicode 边界；单块展示预算耗尽不伪造模型 max-tokens 终态。所有实时观察者现在使用统一输出预算，包括旧 v1；内部完整消息不受展示预算影响。
- 当前工具参数生成和执行事件尚未公开；不为合并事件类型额外引入工具名分片缓冲。旧内部 tool-call 观察事件不再对外发布，工具执行和 Session 事实支路保持原有行为。
- 公共失败信息限制 code/message 长度，内部 TurnResult 保留原始失败；这只是字段选择与长度约束，不等同于对任意错误文本完成敏感信息脱敏。
- Host 队列在排空已接收事件后传播 Runtime 异常，RPC 按现有规则报告传输错误；Host 不伪造业务终态。消费者提前关闭 v2 流时 abort 内核操作后等待执行清理。
- 短文件 shared/content.ts 和 output/split.ts 分别拥有公共契约与 Unicode 切片边界；rpc/content.ts 是既有包级兼容出口。未创建额外事件总线、通用映射器或运行时策略注册框架。
- 参考 `deepseek-harness/packages/core/agent-loop/src/agent.ts:339-435`：模型流在 Step 内处理，完整消息由单个 assembler 形成，失败和重试由内核控制。本项目继续采用实时观察与完整消息双支路，不引入 Harness 的逐 chunk 持久化和回放元数据。

### 坑与发现

- 不能只把原 V2Output 移到内核并继续消费另一套 TurnEvent，否则只是移动第二次转换；因此改成模型事件和生命周期方法直接生成最终事件。
- 取消竞争测试原来用未命名 tool-call 触发内部观察回调。统一公开边界后改用正文开始触发，仍验证已发布内容后的外部取消优先于到期 deadline；残缺工具仍有独立不执行测试。
- 协议中 content-delta 不重复带 kind，旧版正文适配按 content-started 记录文本索引，Step 切换时清理，避免 reasoning 混入正文。

### 验证与交接

- 当前步骤 F3.2.1.3；授权范围为统一事件链路、必要共享契约与 AGENTS.md 规则更新。保留上一轮工具权限重构及用户已有工作区改动。
- 改动范围：shared/content.ts；rpc/content.ts、failure.ts；src/agent/types.ts、runtime.ts、request.ts、output.ts、output/split.ts；src/host/turn.ts、turn/v2.ts、turn/queue.ts；相关内核和 Host 测试；后端计划、索引和本记录；AGENTS.md。
- 根工程和 RPC 类型检查通过；后端 34 文件 236 项、RPC 6 文件 42 项、桌面 9 文件 38 项测试通过；桌面类型检查通过。
- 新测试直接用公共校验器消费 Runtime 输出，检查请求/消息身份、失败长度和取消闭合；Host 测试检查对象身份不变、异常传播及提前关闭取消。
- 尚未验收真实 Qwen 或 Electron 实机；没有实现工具生命周期、命令通道或前端 v2 UI。代码导读在本次最终回复交付。

### 下一步

- F3.2.2 在内核生成工具调用和执行观察事件，Host 继续原样传递；工具名称分片和参数完成时序在该步骤处理。
- 27 号记录是重构前历史，当前事件架构以本记录为准。前端计划的历史“下一步 F3.2.1”描述由前端计划所有者后续同步。

<a name="devlog-tool-events"></a>

## F3.2.2：工具执行事件接通

### 做了什么

- `TurnOutput` 缓冲模型分片产生的工具名称与原始参数，在模型结束原因允许接收调用时输出完整工具内容，再输出实际执行和结果事件。
- `ToolService` 在白名单、工具存在性与参数校验通过后，通过 `onStarted` 报告即将进入工具函数；执行前失败不会伪造开始事件。
- `acceptResponse` 在工具结果写入 Session 后发布公开结果；max-token 下已完成但禁止执行的调用也会得到明确失败结果。
- `agent.turn.v2` 的 Host 与 RPC 没有新增工具转换，继续原样转发并使用既有状态机校验。
- `AGENTS.md` 要求每个 Step 开始时用纯 ASCII 流程图展示完整主流程，并明确标出本次修改区段。

```text
ModelEvent tool fragments
          |
          v
+---------------- F3.2.2 ----------------+
| TurnOutput: assemble name + arguments   |
|      |                                  |
|      v                                  |
| content-started/delta/completed         |
|      |                                  |
|      v                                  |
| ToolService validation                  |
|      | accepted          | rejected     |
|      v                   v              |
| tool-started        tool-result failed  |
|      |                                  |
|      v                                  |
| tool-result success/failure/cancelled   |
+-----------------------------------------+
          |
          v
Host pass-through -> RPC validation -> frame
```

### 关键决策

- `ModelEvent` 没有独立的工具名称结束信号；工具名称可能跨多个 delta，因此公开 `content-started` 延迟到模型 finish 后，避免发布不完整或猜测的 `toolName`。参数仍保持原始字符串，不在观察链路解析 JSON。
- content-filter、模型错误、取消和不完整流不会公开尚未被内核接受的工具调用。已公开调用必须在 Step 完成前结算；执行前拒绝可以直接失败，执行成功必须先出现 `tool-started`。
- 工具结果的完整文本继续保存在 Session；公开 `summary`、`detail` 和 `DisplayFailure` 只使用模型可见文本并按共享契约截断，不暴露工具异常的私有堆栈。
- 工具权限仍由 `AgentRuntime` 输入的已解析白名单负责。普通 RPC 回合默认空集合，F3.2.2 没有重新引入 RPC 工具清单。
- 工具仍按现有顺序串行执行。没有采用 Harness 的并行/独占调度池、prepare/finalize 扩展与结果元数据；这些不属于当前最小闭环。
- `output.ts` 保留为 303 行的单一输出状态机，因为正文与工具共同拥有 Turn 字符预算、事件预留、Step 关闭和回调发布状态；拆开会引入跨模块共享可变状态或第二套预算协调。Unicode 切片仍留在独立无状态 helper 中。
- 参考 `deepseek-harness/packages/core/agent-loop/src/tool-calls.ts`：采用准备失败与真实 dispatch 分离、调用与结果稳定关联、取消后为调用收敛结果；本项目通过现有 `ToolService.execute` 的单一开始回调实现最小边界。

### 坑与发现

- 工具参数内容一旦公开，RPC 状态机就要求它在 Step 完成前结算；max-token 和执行前取消不能只写 Session 而不发布结果。
- `summary` 与 `detail` 都计入 Turn 展示预算。输出器为每个已公开但未结算的工具预留事件槽和最少一个结果字符，避免正文或前序工具耗尽后续闭合空间。
- 重复 `toolCallId` 不会产生第二条公开调用链，防止 RPC 关联状态被污染；内核原有 Session 与执行行为未在本步骤扩大处理范围。

### 验证与交接

- 当前步骤 F3.2.2；授权范围为工具观察事件、必要工具执行边界、测试、后端计划、索引和 `AGENTS.md` 规则。
- 根工程构建以及根工程、RPC、前端类型检查通过；后端 34 个文件 242 项、RPC 6 个文件 42 项、前端 9 个文件 38 项测试通过。新增覆盖分片名称/参数、真实成功、白名单拒绝、执行中取消、max-token 未执行、长结果截断、Session 完整结果保留和私有异常隔离。
- 尚未运行真实 Qwen 或 Electron 实机；工具事件的前端卡片展示属于 F3.3-F3.4。
- 当前下一步为 F3.2.3 会话命令流与 `/hello` 命令；F3.2.4 Mock 场景与跨端交接仍未完成。

<a name="devlog-f3-2-3-command-framework"></a>

## 31：F3.2.3 命令调度设计与会话命令流 `/hello`

本记录合并整理前编号为 30（命令调度设计）与 31（实现）的两篇记录，按时间顺序保留两阶段内容。

### 一、命令调度设计（原 30）

#### 做了什么

- 记录将 `/compact` 表达为 Agent Loop 工作队列中的 Command 项，而不是额外引入独立同步模块。
- 约定工作队列可承载用户消息和 Command；Agent Loop 统一消费，并根据项的 `kind` 分派到 Turn 或 Command Handler。
- 暂不实现 Command Queue、阻塞策略或 `/compact` 行为，当前只冻结设计方向。

#### 关键决策

- 队列中的 Command 不伪装成 `UserMessage`，避免进入模型上下文或被写入普通用户消息历史。
- `/compact` 作为排在后续消息之前的维护 Command；当前 Turn 继续完成，空闲后消费该 Command，再处理后续消息。
- `steer()` 不承担维护屏障语义；它只用于把内容加入当前 Turn 的下一步骤。
- `AgentLoop` 持有工作队列、Command 状态和消息准入行为，不额外拆出独立同步层所有者。
- `AgentInbox` 不立即改名。Inbox 是业界常用的输入队列称呼，dsh 也使用 `Agent.inbox` 表示待处理用户输入；本项目可保留该名称，在需要承载 Command 时通过队列项联合类型表达范围。

#### 坑与发现

- dsh 的 `CommandRuntime` 本身不提供通用 Command Queue；它负责注册、解析和直接调用 Handler。dsh 的 Agent Loop 只拥有用户消息 Inbox、Turn phase 和 `runMaintenance()`。
- dsh 的 `/compact` 通过 `compactNow()` 调用 `runMaintenance()`，Agent 忙时返回 busy，并不会等待当前 Turn；等待型维护 Command 是本项目的扩展语义。
- 如果同时支持 sidecar Command（例如 Turn 运行期间立即返回 `/hello`），单纯把所有 Command 放在队列头部会使其等待当前 Turn，需要在工作项中区分 `queued` 与 `sidecar`。

#### 下一步

- F3.2.3 实现前先确定后续消息在维护 Command 等待期间采用“暂存后继续”还是“立即返回 session-busy”。
- 确定消息队列与 Command FIFO 的插入顺序后，再实现 Agent Loop 的统一工作项消费。

### 二、会话命令流与 `/hello` 实现

#### 做了什么

- 新增内核 `CommandService`，提供命令注册、参数校验、旁路执行和会话排队执行。
- 实现 `/hello` 旁路命令：不调用模型，不进入 AgentLoop，直接输出 `CommandEvent`。
- 为命令事件增加 `command-started`、`command-completed`、`command-failed`、`command-cancelled` 四种统一事件，并复用 RPC 帧封装。
- 为命令记录活动回合、最近回合或空会话锚点，前端可将旁路反馈放置在对应回合下。
- Host 注册 `session.command.v1`，接收命令输入并流式返回命令事件；`agent.turn.v2` 明确只接受回合事件。
- AgentInbox 支持同一会话的排队命令优先于后续 Turn，队列中的命令可在执行前取消。

```text
Frontend command input
        |
        v
session.command.v1 RPC input
        |
        v
Kernel Host command handler
        |
        v
CommandService -- resolve anchor --> active turn / last turn / session
        |
        +---------------------- sidecar: hello ----------------------+
        |                                                             |
        |                                                             v
        |                                                  CommandEvent stream
        |
        +---------------------- queued command -----------------------+
                                      |
                                      v
                         AgentInbox per-session work queue
                                      |
                                      v
                             Command handler execution
                                      |
                                      v
                            CommandEvent terminal result
```

#### 关键决策

- `CommandEvent` 是共享 `TurnEvent` 联合类型的一部分，因此仍使用同一套 JSON/RPC 帧解析；命令流的方法输出类型单独限制为 CommandEvent，避免命令事件混入 `agent.turn.v2` 的回合状态机。
- `session.command.v1` 已切换为 CommandEvent 输出；旧的通用通知解析器仅保留兼容导出，不再参与命令 Host 路径。
- `commandId` 表示一次命令调用，`requestId` 仍表示外部回合请求；命令事件不复制 `requestId`，而通过 `anchor` 关联 UI 展示位置。
- 命令锚点在命令接纳时确定：活动回合优先，其次是最近已结束回合，没有历史时使用会话锚点，不创建虚构的空回合。
- `/hello` 采用 sidecar 路径；未来需要改变会话或等待 AgentLoop 的命令再使用 queued 路径，当前不实现压缩等业务命令。
- 参考 DeepSeek Harness 的 `packages/interaction/commands/src/index.ts` 注册与直接执行职责，以及 `packages/compaction/command-compact/src/index.ts` 由命令处理器调用领域 Service 的方式；本项目暂不引入 scoped registry、持久化 command/run 事件和图片参数，保持 F3.2.3 的最小范围。

#### 坑与发现

- 排队测试最初在首个 Turn 真正取到模型脚本前就取消，导致第二个 Turn 复用了首个挂起脚本；等待首个模型请求被记录后再取消，才能稳定验证命令优先级。
- 旁路命令与回合流是两个独立 RPC 请求，`anchor` 只提供 UI 归属，不承诺跨流的全局到达顺序。
- 命令输出终态由 RPC Validator 约束为一次；失败或取消可以在 started 之前发生，成功必须先有 started。

#### 下一步

- F3.2.4 补齐 Mock Host 与端到端脚本，验证命令流在独立进程、stdio 和前端消费路径中的完整生命周期。
- 后续再实现 `compact` 等 queued 命令，由命令处理器调用 AgentRuntime 暴露的状态接口；本步不改变会话压缩策略。

<a name="devlog-f3-2-4-mock-host-e2e"></a>

## F3.2.4 Mock Host 与端到端回归

### 做了什么

- Mock Host 现在装配真实 `createApp()`、`MockLLMAdapter`、`agent.turn.v2` 和 `session.command.v1`，旧版 `agent.turn` 场景继续保留。
- Host 进程测试通过子进程 stdin/stdout 接入 `StreamRpcClient`，验证回合事件、命令事件、身份关联和终态。
- 增加确定性的模型完成、挂起和失败场景；覆盖回合取消、stdin EOF、SIGTERM 和崩溃回归。
- `/hello` 通过真实 `CommandService` 在独立进程完成，未触发模型流。

```text
StreamRpcClient
      |
child stdin --> StdioRpcServerTransport --> StreamRpcRouter
                                             |
                         +-------------------+-------------------+
                         |                                       |
                  agent.turn.v2                         session.command.v1
                         |                                       |
                  AgentRuntime + MockLLM                    CommandService
                         |                                       |
child stdout <-- NDJSON item/end/error frames <---------------+
      |
      +--> identity/order/terminal/cancel assertions
```

### 关键决策

- 复用现有 `scripts/host/mock.ts` 与 `tests/host/process.spec.ts`，让进程边界回归与既有 Host 生命周期测试保持在同一职责内。
- Mock LLM 只提供本 Step 所需的完成、挂起和失败脚本，不引入真实网络或新的 RPC 契约。
- 客户端测试直接使用 `StreamRpcClient`，因此同时覆盖请求取消、服务端 cancel 帧和 stdout 帧解析。

### 坑与发现

- 旧 Mock Host 只注册 `agent.turn`，即使内存级 RPC 测试通过，也无法证明新命令流已经进入真实 stdio 进程。
- 进程退出前必须先关闭 RPC 输入并等待服务端 drain，否则取消测试可能留下未完成的子进程。
- DeepSeek Harness 的 `packages/sdk/protocol/src/transport.ts` 采用换行 JSON 流并跳过坏行，`packages/client/connection/src/rpc.ts` 在客户端取消时立即释放待处理请求；本项目保留自己的 `open/item/end/error/cancel` 流协议，并由 `StreamRpcClient` 实现同样的本地取消语义。

### 下一步

- F3.2 已完成，前端可进入 F3.3，基于冻结的回合与命令协议接入消费状态。
- `/compact`、命令持久化、命令发现和跨会话排序仍需独立规划。

<a name="devlog-f3-3-desktop-bridge-state"></a>

## F3.3 桌面桥接与会话状态

### 做了什么

- Electron Main 改用 `agent.turn.v2`，新增 `session.command.v1` 的独立控制器与 IPC 入口。
- Preload 暴露统一事件订阅、回合取消和命令启动/取消接口，并对 turn/command 事件做运行时校验。
- Renderer 会话 reducer 保存正文、reasoning、tool-call/tool-result 内容块，以及按 `commandId` 原位更新的系统命令状态。
- 增加桥接、校验、控制器和 reducer 测试，覆盖并发拒绝、取消、迟到事件和命令终态。

### 关键决策

- turn 与 command 采用独立控制器和取消生命周期，共用一个经过校验的桌面事件通道；命令不占用活动回合。
- v2 内容块以 `requestId + stepId + contentIndex` 定位，避免跨 Step 复用 contentIndex 时覆盖旧内容。
- `conversation.ts` 暂保持单一 reducer，因为旧版 F2 回合与 F3 v2 回合需要同一状态入口兼容；后续若展示状态继续增长再按状态机拆分。

### 坑与发现

- Host 取消可能早于终止事件到达，桥接在已有 turnId 时补发带完整作用域的 `turn-cancelled`。
- 命令事件与回合事件可能交错到达，命令状态按 commandId 更新并忽略终态后的迟到事件。

### 下一步

- F3.4 完成正文、reasoning 和工具卡片的桌面展示。
- F3.5 接入斜杠命令输入与命令系统提示行。

<a name="devlog-f3-4-assistant-content-display"></a>

## F3.4 助手内容展示

### 做了什么

- Renderer 的助手消息改为按 `blocks` 顺序展示 `text`、`reasoning` 和 `tool-call`。
- reasoning 使用默认折叠的 `details`，工具卡片展示工具名、参数、结果摘要/详情及执行状态。
- 保留 v1 聚合文本渲染兼容路径，并增加三类内容顺序、工具失败与取消状态的展示测试。

### 关键决策

- `tool-result` 更新对应的 `tool-call` 卡片，不另建兄弟卡片，保持调用与结果的关联。
- 参数和结果默认折叠，长文本使用换行与内部滚动，避免撑破窄窗口。
- React 负责纯文本转义，不引入 Markdown 或 HTML 解释器。

### 坑与发现

- 旧版 v1 消息没有 `blocks`，必须继续从 `message.text` 渲染；v2 即使没有正文也要保留空的 block 容器以呈现等待或终态。
- `reasoning -> tool-call -> text` 的顺序由数组顺序保留，不能重新使用聚合正文替代内容块。

### 下一步

- F3.5 接入斜杠命令输入与会话系统提示行展示。

<a name="devlog-f3-5-command-notifications"></a>

## F3.5 命令入口与通知展示

### 做了什么

- 输入框候选先识别斜杠命令；合法命令通过桌面命令桥接提交，普通文本继续走 Agent 回合。
- 会话状态新增命令消息与时间线，命令事件按 `commandId` 原位更新为执行中、成功、失败或取消，并在命令错误时生成系统提示行。
- 对命令通知增加独立样式和状态可访问名称；保留没有时间线数据时的旧消息列表兼容路径。

### 关键决策

- 只允许小写字母开头、由小写字母/数字/连字符组成的命令名；格式错误在 Renderer 本地反馈，不发送到后端。
- 命令和活动回合使用独立活动标识与取消入口；命令通知只在首次见到 `commandId` 时加入时间线，后续事件更新同一条记录。

### 坑与发现

- 命令桥接可能先返回接受结果、再异步发送 `command-started`；Reducer 必须去重，避免重复系统提示行。
- 旧版消息仍只有聚合 `text`，列表组件需要同时支持旧消息与新的内容块/时间线状态。

### 下一步

- F3.6 做真实 Electron 全链路验收，覆盖模型、工具、命令、取消、迟到事件和并发冲突。

### 验证与交接

- 当前 Step 为 F3.5；交付范围是斜杠命令输入、命令通知状态和 Renderer 会话状态，修改集中在 `frontend/src/workspace/**`、对应测试、样式及本记录，计划与索引已同步。
- `frontend` 的 `pnpm test`（12 个文件、55 个测试）、`pnpm typecheck` 和 `pnpm build` 均通过。
- 本步只接入 Renderer 命令入口与既有桌面命令桥接消费，不新增 RPC 或后端处理器；真实模型与人工桌面验收留给 F3.6。

<a name="devlog-f3-6-full-chain-acceptance"></a>

## F3.6 完整链路验收

### 做了什么

- 新增 `frontend/scripts/qa/f36.ts` 与 `qa:f3-6` 入口，在隐藏 BrowserWindow 中装配真实 Electron Preload、v2 Turn bridge、Command bridge 和 Mock Host。
- 验证 `/hello` 成功、未知命令、参数错误、命令与活动回合并行、回合取消、通知数量和状态收敛。
- 修正构建后 `out/main/index.js` 的 Host 根目录解析，使默认启动可以找到仓库级 `tsx` 和 Host 入口。

### 关键决策

- F3.6 先以 Mock Host 固定验证跨进程链路和 UI 状态，不伪造真实模型结果；真实模型和人工桌面观察单独保留为未完成边界。
- 构建输出位于 `frontend/out/main` 时，Host 根目录向上解析到仓库根；显式 `SKILLWORLD_REPO_ROOT` 仍优先使用。

### 坑与发现

- 直接启动构建后的主入口曾把根目录解析为 `frontend/out`，导致 `tsx` 缺失；回归测试覆盖该目录层级。
- 截图检查发现 JSX 中的 Unicode 转义曾被当作字面量显示，修正后系统提示标题恢复为中文，并加入脚本断言。
- 当前环境未提供 `LLM_API_KEY`，无法完成真实 Qwen/模型服务和人工视觉验收。

### 下一步

- 设置真实模型 Host 所需环境后，执行真实 Electron 回合、工具和命令验收；由用户确认视觉、滚动、输入法和取消体验后将 F3.6 更新为完成。

### 追加验收

- `SKILLWORLD_QA_REAL=true pnpm qa:f2-6` 已通过：真实 Host 返回助手内容，界面回到“发送消息”，无横向溢出。
- 已人工查看 `frontend/qa-output/f3-6-mock.png`：系统提示行、失败/成功颜色、挂起回合的部分正文和停止按钮均可见；截图可能早于最后一次 React 绘制，最终取消状态以结果快照为准。
- 本轮 Computer Use 会话只提供浏览器表面，没有可操作的原生 Electron 窗口；因此人工点击验收仍未完成，F3.6 保持 `🔄`。

### 收口确认

- 用户已确认 F3.6 当前体验没有问题，F3.6 标记为完成。
- F3 之后暂无已冻结的前端实施 Step，后续方向需根据产品优先级重新规划。

<a name="devlog-f3-8-message-alignment"></a>

## F3.8 消息列对齐修正

### 做了什么

- 滚动区改为在左右两侧对称预留稳定滚动条槽位，使消息列与下方输入框使用相同水平中心。
- F3.6 Electron QA 增加 Assistant 与 Composer 左边界几何断言，并重新生成验收结果与截图。

### 关键决策

- 修正滚动容器的布局坐标系，不给单个 Assistant 消息添加补偿边距；用户消息和系统提示因此继续共享同一消息列。
- 保留稳定滚动条槽位，避免内容高度跨过滚动阈值时发生水平跳动。

### 坑与发现

- `scrollbar-gutter: stable` 只在右侧预留槽位，消息列在缩窄后的滚动区域中居中，输入框却在完整区域中居中，因此两者相差半个滚动条宽度。
- 修正后 Electron 实测 Assistant 与 Composer 左边界均为 257.5px。

### 下一步

- 当前无后续实现依赖；用户可在常用窗口尺寸下继续进行视觉复验。

<a name="devlog-f3-9-scroll-layout"></a>

## F3.9：滚动区与输入框布局

### 做了什么

- 将消息历史区改为覆盖顶部栏以下完整聊天视口的独立滚动层，使右侧滚动条延伸至窗口底部。
- 将输入框区域改为贴近底部的覆盖层，移除顶部间距，保留左右和底部间距。
- 为整个输入区域设置不透明画布背景，使滚入输入框及其 padding 区域的消息不再透出。
- 将助手消息的横向占位扩展至消息列全宽，使左右边界与输入框一致；用户消息仍按内容宽度靠右显示。
- 在消息列统一增加左右内边距，输入框尺寸不变；助手消息相对输入框等量缩进，用户消息右边界使用同一缩进。
- 为消息列预留输入框高度，保证末条消息能够滚动到输入框上方，不被覆盖。
- 扩展 Electron 桌面 QA，检查助手消息相对输入框的左右缩进对称、用户消息采用相同右侧缩进，以及滚动区和输入区域边界。

### 关键决策

- 滚动所有权继续属于消息历史区；输入框仅改变布局层级，不改变提交、停止或会话状态逻辑。
- 保留对称滚动条槽位，避免 F3.8 已修复的消息列水平偏移再次出现。
- 桌面与窄窗口分别设置底部预留空间，以匹配各自输入框高度和底部间距。

### 坑与发现

- 原布局中消息历史区与输入框是纵向 Flex 兄弟节点，因此滚动容器物理上只能延伸到输入框顶部。
- 输入框区域原有顶部 padding，造成消息区和输入框之间仍存在额外间距。

### 下一步

F3 暂无已冻结的后续 Step；后续根据产品优先级继续规划。

<a name="devlog-f3-10-markdown"></a>

## F3.10 Markdown 消息展示

### 做了什么

- 按用户授权连续完成 F3.10.1 格式化消息和 F3.10.2 流式阅读；F3.10.3 自动检查通过，人工验收待确认。
- `chat/Markdown.tsx` 将累计文本解析为 GFM mdast；`chat/markdown/render.tsx` 直接生成 React 元素，支持标题、强调、引用、列表、任务列表、表格、代码、引用链接和脚注。
- `chat/List.tsx` 接入旧版正文、新版正文和折叠思考；用户输入、工具内容、命令提示保留纯文本。
- `chat/markdown/style.module.css` 管理 Markdown 排版与代码/表格内部滚动；原消息布局只收窄纯文本段落样式作用域，保留用户当前的桌面 48px、窄屏 28px 消息 padding。
- `shared/link.ts` 为 Renderer/Main 共用链接校验边界，限定绝对 HTTP(S)/mailto URL；Main 拦截页面导航，外链走已有系统打开入口。
- `scripts/qa/markdown.ts` 和专用 preload 在真实 Electron 中注入确定性事件，使用正常 Chat 状态与组件；测试入口不进入正常应用组合。

### 关键决策

- 子 Agent 只读对照 `deepseek-harness/packages/client/ui-primitives/src/markdown/parse.ts`、`render.tsx`、`MarkdownText.tsx`、`incremental.ts` 与 `CodeBlock.tsx`，采用 mdast → React、GFM 和安全链接机制；依赖版本沿用本地 DSH 锁定版本。
- 每个内容块按累计字符串完整解析，React memo/useMemo 复用未变化内容。没有移植 DSH 冻结最后两个块的缓存，避免引用链接/脚注跨冻结边界导致中间态不一致；未进行超长回答性能基准。
- DSH 正文接 Markdown、思考单独展示；本项目让正文与思考共用 Markdown 是本地需求扩展。
- 首版标准 GFM，不移植 DSH 特殊 CJK 强调扩展、数学双 grammar、KaTeX、Shiki、文件按钮或远程图片。图片只显示 alt，raw HTML 只作转义文本，不使用 HTML 注入。
- `Markdown.tsx` 是 React 缓存与实例 ID 所有者；短文件 `shared/link.ts` 是两进程共用的 URL 安全边界；QA preload 是独立执行环境入口，均保留独立文件。
- 本轮无新增后端/RPC 契约，无后端改动；主 Agent 串行维护本记录、前端计划与索引。

### 坑与发现

- 原 `.message p` 的 pre-wrap 与零段落间距会干扰 Markdown 排版，已限定到用户/命令纯文本；工具段落单独保留原换行规则。
- Electron 原 `setWindowOpenHandler` 对 URL 无协议限制，现与 Renderer 使用同一校验函数；外部应用实际打开行为留给人工验收，不在自动测试中拉起系统浏览器。
- 自动检查：`pnpm --dir frontend typecheck`、`build`、定向 Markdown/List 测试（13 项）和 `qa:markdown` 均通过。
- Electron 验证跨 delta 粗体与未闭合围栏、默认折叠思考、停止保留内容、底部自动跟随、回看不拉扯、输入区 padding 遮挡。547px 窗口下 history 可视/滚动宽均 518px，代码与表格仅内部溢出；Renderer 无错误。已查看宽屏/窄屏截图。
- 产物：`frontend/qa-output/markdown-desktop.png`、`markdown-narrow.png`、`markdown-results.json`。

### 下一步

- 已执行 `pnpm --dir frontend dev` 启动正常 Electron，日志确认 `[kernel-host] ready`；用户用真实模型人工验收，确认后将 F3.10.3 标为完成。
- 人工建议输入：请用 Markdown 展示标题、粗体、引用、有序列表、任务列表、8 列表格、带长行的 TypeScript 代码块和 HTTPS 链接，不要把整个回答包进代码块。

<a name="devlog-f3-11-math"></a>

## F3.11 数学公式展示

### 做了什么

- 正文与折叠思考中的公式现在按 KaTeX 排版：`$...$`、`\(...\)` 为行内公式，`$$...$$`、`\[...\]` 为块级公式。
- `markdown/parse.ts` 用两套语法解析同一段累计文本：生成中只启用 GFM，内容结束后才加入数学扩展，因此生成过程中不会出现半截公式排版错误。
- `markdown/Math.tsx` 是唯一接触 KaTeX 的组件，把公式值渲染为带 `data-math` 标记的容器；`markdown/render.tsx` 只把 mdast 的 `math` / `inlineMath` 分派给它。
- 无效公式保留可读原文（KaTeX 错误样式），`\href` 等命令不产生链接；宽公式在消息列内横向滚动。
- `scripts/qa/markdown.ts` 在真实 Electron 中注入公式样本，并新增结构化产物字段（公式总数、行内与块级 KaTeX 数、错误数、不可执行元素数、窄窗滚动宽度）。
- `chat/tests/Math.spec.tsx` 扩充到 25 项：分隔符配对与相邻、转义、嵌套、生成中与结束后的语法切换、旧版正文与用户输入的区别。

### 关键决策

- 只读对照 DSH 客户端 Markdown 实现：`fromMarkdown` + GFM/math 扩展直接产出 mdast，再手写 mdast → React 分派；不引入 unified/remark/rehype，也不使用 HTML 注入。
- 采用 DSH 的“生成中用轻语法、结束后用完整语法”机制：本项目在生成中完全关闭数学扩展，结束后同时启用 `micromark-extension-math` 与自带的 `$$...$$` / `\[...\]` 流式构造，保证只有闭合分隔符才进入 KaTeX。
- 与 DSH 的两点有意差异：DSH 只支持 `\(...\)` 行内公式，本项目额外支持 `$...$`；DSH 把 KaTeX HTML 字符串经 DOMParser 转成 React 元素，本项目直接 `katex.render` 到容器节点，配合 `trust: false`、`throwOnError: false` 达到同样的“无 HTML 注入、无危险命令执行”结果。
- 未移植 DSH 的冻结尾部缓存与 ```` ```math ```` 围栏延迟渲染；本项目每次增量都整段重新解析，代价由 `memo` 与公式值不变时跳过 KaTeX 重排控制。
- 本轮无新增后端/RPC 契约，无后端改动；主 Agent 串行维护本记录、前端计划与索引。

### 坑与发现

- 无效公式 `$\frac{$` 也会生成 `[data-math]` 容器（内容为 `.katex-error`），因此公式容器总数包含错误项：样本中 8 个容器 = 7 个成功排版 + 1 个错误；早期按“仅成功项”计数会误判。
- `\href{javascript:...}` 在 `trust: false` 下不进入 KaTeX 的 `.katex-error` 分支，而是把命令名渲染成红色普通文本，所以它既不产生链接也不计入错误数；QA 用“公式容器内无 `<a>`/`<img>`/`<script>`”断言这一边界。
- 未闭合的 `$$` 会作为普通段落文本保留（`literalFence` 断言），不会吞掉后续内容。
- 自动检查：`pnpm --dir frontend typecheck`、`build`、86 项测试（其中 Math 25 项）和 `pnpm --dir frontend qa:markdown` 全部通过；QA 记录 `settled.{formulas:8,inline:3,display:4,errors:1}`、`wideMath.{untrusted:0,scrolled:1,scrolledWidth:2013,scrolledClient:462}`、控制台错误为空。
- 产物：`frontend/qa-output/math-desktop.png`、`math-narrow.png`、`markdown-desktop.png`、`markdown-narrow.png`、`markdown-results.json`；已查看宽屏与 547px 窄屏截图，公式排版、矩阵、积分、横向滚动条与错误原文显示均正常。

### 下一步

- F3.11 已收口：真实模型桌面人工验收通过，F3.10.3 与 F3.11.3 已标为完成。
- F3 阶段无待办步骤；后续若要语法高亮、Mermaid、公式缓存或冻结尾部优化，再单独规划。

<a name="process-ui-design"></a>

## F4 过程 UI 实施方案（以 LobeHub 为基准）

### 1. 目标行为

一次 Agent 回合分为“处理状态”“过程”和“结果”三层。顶部状态行只表达本回合是否仍在处理以及累计用时，不再根据当前思考或工具活动动态改标题；思考、工具调用与中间说明按真实发生顺序展示在过程区；最终回答始终位于过程区之后并独立可见。

展开状态下的目标布局固定为：

```text
处理中 4s                    ← 回合结束后变为“已处理 12s”
────────────────────
思考中 / 思考摘要
执行 Shell
思考中 / 思考摘要
执行 Shell
────────────────────         ← 折叠 / 展开上方处理过程
最终回答
```

回合结束并自动折叠后：

```text
已处理 12s
────────────────────         ← 可再次展开处理过程
最终回答
```

三条验收行为：

1. **顶部状态稳定。** 生成中始终显示“处理中 {已用时间}”，不随 reasoning、Shell 或其他工具切换而跳动；进入终态后固定为“已处理 {总用时}”。
2. **过程按真实顺序累积。** reasoning 与工具活动分别形成独立过程行，例如“思考中 / 思考摘要 → 执行 Shell → 思考中 / 思考摘要 → 执行 Shell”，历史步骤不会被当前活动标题覆盖。
3. **折叠边界位于最终回答之前。** 回合结束后，上方思考与执行过程整体可折叠，最终回答永远不进入折叠区域；顶部“已处理 {总用时}”仍可见。

### 2. 分层设计

原方案把“当前活动动态标题”放在过程头部。F4.3 现改为稳定状态栏 + 顺序过程流，因此按当前项目规模收敛为以下层次：

| 层 | 职责 | 输入 → 输出 | 位置 |
|---|---|---|---|
| 回合分组 | 判断哪些内容块属于过程、哪一块是最终回答；判断本次回合是否满足折叠条件 | `AssistantContentBlock[]` + 回合状态 → `{ process, final, foldable }` | `frontend/src/workspace/chat/process.ts` |
| 状态与用时 | 只生成“处理中 Ns / 已处理 Ns”；不读取当前工具或 reasoning 内容生成动态标题 | 回合状态 + `startedAt/endedAt` + 当前时间 → 状态文案 | `frontend/src/workspace/chat/process/status.ts` |
| 过程行容器 | 负责顶部状态、过程区展开状态、结束后的自动折叠与最终回答前的折叠边界 | 过程内容块 + 回合状态 → 界面 | `frontend/src/workspace/chat/process/Row.tsx` |
| 内容块呈现 | 按真实顺序渲染 reasoning、工具和中间说明；reasoning 在活动时显示“思考中”，阶段稳定后显示可读摘要 | 单个内容块 → 过程条目 | `frontend/src/workspace/chat/process/Block.tsx` |
| 行级呈现 | 工具行与通知行后续共用“图标 + 描述 + 状态 + 用时”结构 | 单个工具或命令 → 界面 | `frontend/src/workspace/chat/process/Tool.tsx`、`process/Notice.tsx` |
| 图标库 | 自绘状态图标，不引入图标依赖 | 图标名 → SVG | `frontend/src/ui/Icon.tsx`、`frontend/src/ui/icon/**` |

依赖方向保持单向：`List.tsx` → `process/Row.tsx` → `process/Block.tsx` / `process/Tool.tsx` / 图标库；状态文案和 reasoning 摘要推导应保持纯函数，可单独测试。

### 3. 状态与生命周期

#### 3.1 顶部状态行

顶部只承担回合级状态，不承担当前活动说明：

- 等待或生成中：`处理中 {elapsed}`，例如 `处理中 4s`。
- completed / cancelled / failed / truncated 等终态：`已处理 {duration}`，例如 `已处理 12s`。
- 已用时间从 `startedAt` 起实时更新；终态后使用 `endedAt - startedAt` 固定，不继续跳动。
- 失败、取消、截断的具体语义继续由对应过程条目或错误提示表达，不通过不断改变顶部标题承载。

因此 F4.3 **取消原“当前活动动态标题”要求**：顶部不再显示“正在分析……”“正在执行 Shell……”等随流变化的标题，也不需要从 reasoning 首句或 Markdown 标题推导回合标题。

#### 3.2 顺序过程流

过程区忠实保留 Agent 的执行轨迹：

```text
Reasoning A → Tool A → Reasoning B → Tool B → ... → Final Answer
```

展示规则：

- 正在流式产生的 reasoning 行显示 `思考中`；当这一段 reasoning 已不再是当前活动时，可显示其稳定摘要。
- reasoning 摘要只用于概括**该段思考本身**，不替代顶部状态。摘要优先取可读标题，其次取首句并按语法边界截断；没有稳定内容时保留通用“思考过程”。
- 工具活动直接显示动作，例如 `执行 Shell`；后续其他工具按统一显示名映射为 `执行 {工具名}`。
- 同一回合出现多段 reasoning / 多次工具调用时，每段都保留自己的位置，不合并成一个不断变化的“当前状态标题”。
- 中间说明仍按事件顺序进入过程区，不进入最终回答。

#### 3.3 折叠生命周期

沿用 F4.2 已确认的自动折叠语义，但调整折叠控件的位置：

- 回合处于等待或生成中：过程保持展开，不允许折叠，便于观察实时执行轨迹。
- 回合结束且存在最终回答：若用户未手动接管展开状态，过程区自动折叠。
- 回合结束后用户可以通过**最终回答上方的折叠边界**重新展开 / 折叠上方过程。
- 顶部“已处理 {总用时}”不随过程区隐藏，折叠后仍可见。
- 用户手动展开过的已结束回合保持展开，不再被自动折叠。
- 回合只有过程、没有最终回答（例如纯工具回合）：不折叠，避免只剩状态栏和孤立分隔线。

折叠判定仍同时满足“回合已进入终态”“存在可展示的最终回答”“过程段非空”。最终回答永远在折叠区域之外。

### 4. 图标库

延续 F1.2.1 确定的“视觉自定义、不引入图标库”基线，把现有三枚图标扩展成自绘图标库：

- 入口保持 `frontend/src/ui/Icon.tsx`，对外只暴露 `Icon` 组件与图标名联合类型；使用方只写 `<Icon name="..." />`，不直接引用单图标文件。
- 每个图标一个 PascalCase 组件文件，放在 `frontend/src/ui/icon/`；现有 `arrow`、`book`、`guide` 一并迁入，图标名不变。
- 统一视觉参数：`viewBox="0 0 24 24"`、`fill="none"`、`stroke="currentColor"`、`stroke-width="1.75"`、圆头圆角连接、`aria-hidden`，颜色一律继承文字颜色。
- 本阶段新增：`brain`（思考）、`tool`（工具）、`loader`（进行中，配合旋转动画）、`check`（成功）、`close`（失败或取消）、`chevron`（展开折叠指示）。
- 图标不承载语义逻辑：状态到图标的映射写在呈现层，图标文件只负责画形状。

### 5. 与参考实现的差异

受当前阶段范围与新的消息布局影响，以下能力明确不采用，需要时后续单独规划：

- 不引入 LobeHub 依赖的 `motion`、`antd-style`、`i18next`、`zustand`；动画与样式使用现有 CSS Module 与 `tokens.css`。
- 不做工具授权干预、中止确认、多 Agent 议会、消息分支与虚拟滚动。
- 不再复刻 LobeHub 的“当前活动驱动顶部 headline”机制。Navo 的顶部保持稳定的回合级“处理中 / 已处理 + 用时”，当前活动由下方逐条过程记录承担。
- reasoning 摘要仍可从内容中提取，但它属于对应 reasoning 行，不会上升为整个回合的标题。
- LobeHub 把过程折叠做成独立的 `ProcessFold` 与 `WorkflowCollapse` 两级结构；本项目保持单个过程容器，并把折叠交互放在最终回答之前的过程边界。
- 用时来自回合开始与结束的时间戳，由调用方注入时间后写入会话状态，保证 reducer 可测试；不引入后端耗时字段，协议保持不变。

### 6. 明确不做

- 不修改 `agent.turn.v2`、`session.command.v1` 等公共契约，不改后端与 `frontend/shared/`。
- 不引入组件库、图标库、动画库。
- 不改动消息滚动区、输入区遮挡与水平对齐等 F3.8/F3.9 已验收布局。
- 不做多会话、持久化与历史回放。
- F4.3 不负责把工具卡片和通知行彻底统一；这一部分仍由 F4.4 承接。

### 7. 验证方式

- 纯函数测试覆盖：进行中 / 已结束用时格式、reasoning 摘要、空 reasoning、多段 reasoning 与多工具顺序。
- 组件测试覆盖：顶部状态在工具切换时不跳标题；elapsed time 生成中更新、终态冻结；生成中过程展开；结束后过程自动折叠；通过最终回答前边界重新展开；纯工具回合不折叠。
- Electron 桌面验收：真实模型回合至少覆盖“思考 → Shell → 思考 → Shell → 最终回答”，确认过程条目顺序稳定、顶部仅显示“处理中 Ns / 已处理 Ns”、折叠后最终回答始终可见，窄窗口下长内容不溢出。

<a name="devlog-f4-1-icons"></a>

## F4.1 过程图标库开发记录

### 做了什么

- 把 `frontend/src/ui/Icon.tsx` 从三枚内联图标的条件渲染，改成自绘图标库的入口：对外只暴露 `Icon` 组件与 `IconName` 联合类型。
- 新增 `frontend/src/ui/icon/` 单图标目录：原有 `Arrow`、`Book`、`Guide` 迁入且图标名不变，新增 `Brain`、`Tool`、`Loader`、`Check`、`Close`、`Chevron`。
- 预览页 `frontend/src/preview/Sample.tsx` 展示全部九枚图标，并演示 `loader` 的旋转状态。
- 新增桌面 QA `frontend/scripts/qa/icons.cjs` 与 `frontend/package.json` 的 `qa:icons` 命令：在 Electron 中加载视觉样板页，断言九枚图标按顺序出现、都渲染出非空图形、尺寸统一为 20×20、只有“进行中”处于旋转态，并检查窄窗口无横向溢出。

### 关键决策

- **入口持有视觉参数，单图标文件只画形状。** `<svg>` 外框、`viewBox`、`stroke-width`、圆头圆角与 `aria-hidden` 留在 `Icon.tsx`，图标文件只返回形状元素，避免九份重复的描边配置漂移。
- **用类型做穷尽检查。** `shapes` 声明为 `Record<IconName, () => React.JSX.Element>`，新增图标名却忘了实现时 typecheck 直接失败，不需要额外测试。
- **图标不承载语义。** 状态到图标的映射留给呈现层，图标文件既不知道“思考完成”也不知道“工具失败”，只画形状。
- **不引入图标依赖，颜色一律 `currentColor`。** 延续 F1.2.1 确定的视觉基线，图标随所在文字颜色变化。
- **不扩展尺寸 API。** 仍是固定 20×20；本步没有需要其他尺寸的使用方，需要时由所在模块的 CSS 控制，不为假设中的用法提前加 `size`/`className`。

### 坑与发现

- **手写 path 必须实机确认。** 第一版工具图标横放，20px 下读起来像钥匙；改为 `transform="rotate(-45 12 12)"` 后成为斜置扳手。思考图标两个椭圆重叠过多时像一颗豆子，把 `rx` 从 3.2 收到 2.9、收窄重叠后两瓣关系才清楚。两处都是靠渲染截图发现，单看坐标判断不出来。
- **QA 脚本的固定等待不可靠。** 第一次运行成功、第二次直接报 `Script failed to execute`：`vite` 首次编译比 300ms 固定等待更慢，样板节点还没挂上。改成轮询等待节点出现并在开头清理上次的 `error.txt`。
- **该样板页只在 DEV 下存在**（`import.meta.env.DEV`），所以脚本默认加载 `dev:web` 的 5173 端口，不同于 `static.cjs` 使用的 4173 预览端口；运行 `qa:icons` 前需要先起 `pnpm --dir frontend dev:web`。

### 下一步

F4.2 回合过程折叠：按回合切分过程与最终回答，生成中展开、结束后折叠，手动展开过的回合不再自动折叠。本步交付的图标将在 F4.2–F4.4 接入过程行、工具行与通知行。

<a name="devlog-f4-2-process-fold"></a>

## F4.2 回合过程折叠开发记录

### 做了什么

- 新增纯函数模块 `frontend/src/workspace/chat/process.ts`：切分过程段与最终回答、判定是否折叠、生成折叠行文案与时长格式。
- 新增 `frontend/src/workspace/chat/process/Row.tsx`（过程行，持有展开状态）与 `process/Block.tsx`（内容块呈现，从 `List.tsx` 迁出）。
- 改造 `frontend/src/workspace/chat/List.tsx`：助手消息从“内容块平铺”改为“过程行 + 最终回答”。
- `conversation.ts` 给助手消息加上 `startedAt` / `endedAt`，reducer 增加由调用方注入的 `now` 参数；`conversation/hook.ts` 在唯一 dispatch 处注入 `Date.now()`。
- `style.module.css` 增加过程行、标题按钮、折叠体与箭头旋转样式。
- 测试从 86 项增至 98 项：新增 `chat/tests/process.spec.ts`，并在 `List.spec.tsx` 增加折叠、生成中不折叠、纯工具回合不折叠三个用例。
- 新增桌面验收 `frontend/scripts/qa/process.cjs` 与 `qa:process` 命令：用真实 preload 与 IPC 通道推送一段“思考 → 工具 → 回答”的回合，断言生成中展开、生成中点击不折叠、结束后折叠成“已处理 Ns”、最终回答可见、再次点击可展开。

### 关键决策

- **折叠判据**：最后一块是有内容的正文档才是最终回答；过程段非空、回合已进入终态（完成/取消/失败/截断）才折叠。缺少任一条就保持展开，避免纯工具回合只剩一个孤立标题。
- **折叠行文案统一为“已处理 {用时}”**。设计稿原先区分“已思考/已处理”，用户明确要求统一成“已处理 xx s”，实现按此收敛；工具数量不再出现在折叠行，展开后仍可见。
- **生成中不可折叠**：`expanded = !folded || userExpanded`，所以等待与生成阶段点击标题不会收起内容，只有回合结束后用户才能折叠与展开，并且用户展开后不再被自动收起。
- **时间戳放在消息而不是活动回合**：回合结束后活动回合已被清空，而“已处理 Ns”要在之后一直显示，所以 `startedAt` / `endedAt` 归助手消息所有。reducer 通过新增的 `now` 参数接收时间，保持纯函数与可测性，而不是在内部读时钟。
- **内容块呈现独立成 `process/Block.tsx`**：`List.tsx` 渲染最终回答、`Row.tsx` 渲染过程段，两者都需要块级呈现；留在 `List.tsx` 会形成 `List → Row → List` 的循环依赖。工具卡片的外观本步未动，仍留给 F4.4。
- **折叠后内容保留在 DOM**，用 `hidden` 属性加 `.processBody[hidden]{display:none}` 隐藏而非卸载：既保证既有“折叠思考仍渲染 Markdown”的行为，也让展开不重新挂载内容。

### 坑与发现

- **请求 ID 必须来自真实入参**。`useAgentConversation` 自己用 `crypto.randomUUID()` 生成 requestId 并忽略不匹配的事件，验收脚本第一次用固定 ID 推送，事件被静默丢弃、界面停在“正在等待 Agent”。改为在 `startTurn` 的入参里取真实 requestId 后才通。
- **箭头有 160ms 过渡**。折叠后立即断言 `transform === "none"` 会拿到动画中间值（实测 `matrix(0.29, 0.956, …)`），断言与截图都要等过渡结束。
- **mock host 造不出这种回合**。`scripts/host/mock.ts` 只有 `completed`/`hang`/`failed` 三种模式，且它属于后端所有权目录，不能为前端验收扩建；因此桌面验收改为在 Electron 主进程直接注册 `agent-turn:start` 并用真实 `agent-turn:update` 通道推事件，链路仍经过真实 preload 校验与 Renderer 状态机。

### 下一步

F4.3 流式过程标题与用时：把折叠行上的“处理中”替换为按当前活动推导的标题，并区分思考、工具与中间说明。

<a name="devlog-f4-3-process-flow"></a>

## F4.3 过程状态栏、顺序过程流与用时开发记录

### 做了什么

- 把 F4.2 的过程折叠头拆成三层信息结构：顶部固定状态行、中间按真实事件顺序保留的过程段、最终回答前的折叠边界。顶部不再承担折叠操作。
- `ProcessRow` 在回合进行中每秒刷新一次显示时间，固定显示“处理中 Ns”；回合进入终态后使用消息已有 `endedAt` 计算“已处理 Ns”，不再继续读取当前时钟，因此完成、停止、失败与截断后的总用时会冻结。
- reasoning 流式阶段显示“思考中”；该段完成后，从 reasoning 的首个完整句子提取摘要，最长 36 个字符，缺少内容时回退“思考过程”。摘要只描述该段过程，不再改写顶部状态标题。
- 工具过程标题统一成“执行 {工具名}”；Shell 大小写归一为“执行 Shell”。参数、结果、失败信息继续沿用 F3/F4.2 的工具详情，不在本 Step 提前做 F4.4 的统一行样式。
- 展开状态下在状态行与过程之间增加上分隔线；最终回答前保留可操作的下分隔线。回合生成中下分隔线禁用，过程强制展开；有最终回答且回合结束后过程自动折叠，下分隔线恢复为展开/折叠入口。
- v2 直接回答即使没有 reasoning 或工具过程，也显示“处理中 / 已处理”状态与用时；没有过程时不渲染无意义的折叠边界。
- Electron `qa:process` 场景更新为“思考 → Shell → 思考 → Shell → 最终回答”，增加实时计时变化、终态计时冻结、生成中不可折叠、结束后自动折叠、重新展开、最终回答持续可见和横向溢出断言。

### 模块职责

```text
AssistantMessage
    |
    v
splitTurnContent
    |
    +--> process blocks -----------------------------+
    |                                                |
    |                                                v
    |                                         ProcessRow
    |                                      +-- 状态与总用时
    |                                      +-- 上分隔线
    |                                      +-- 顺序过程块
    |                                      +-- 折叠边界
    |
    +--> final answer ------------------------------> Markdown
```

- `chat/process.ts`：只负责过程/最终回答切分、折叠判据、用时文案、reasoning 摘要和工具过程标题等纯展示规则。
- `chat/process/Row.tsx`：持有展开状态和显示层计时器；终态时间仍以会话消息的 `endedAt` 为事实来源。
- `chat/process/Block.tsx`：把 reasoning / tool 的单块内容映射成过程条目；工具参数和结果详情保持既有结构。
- `chat/List.tsx`：仍负责一次助手消息的“过程 + 最终回答”组合，不把最终回答移入折叠体。
- `workspace/style.module.css`：只定义状态行、上下边界及现有过程块布局，不改变 F3.8/F3.9 的滚动区、输入框覆盖和消息列几何。

### 关键决策

#### 顶部状态不再追踪“当前正在做什么”

原 F4.3 方案计划让顶部标题在 reasoning、工具和中间说明之间跳变。用户确认改为稳定的信息层级：顶部只回答“这一回合是否还在处理、已经多久”，具体做了什么由下面的过程条目表达。这样多次 reasoning / tool 不会覆盖前一阶段的可读历史。

#### 显示计时器不是新的业务时间事实

`startedAt / endedAt` 继续由会话 reducer 在回合提交和终态事件处写入。React 定时器只在 `endedAt === null` 时触发重渲染；一旦终态到达，显示直接使用 `endedAt - startedAt`。因此 UI 刷新频率不会改变最终耗时，也不需要扩展 `agent.turn.v2`。

#### 折叠边界位于结果之前

生成中：

```text
处理中 4s
--------------------
思考摘要
执行 Shell
--------------------  disabled
最终回答（如已开始生成）
```

结束后默认：

```text
已处理 9s
--------------------  可点击展开
最终回答
```

重新展开后恢复上下两条边界和完整过程。只有过程、没有最终回答的回合继续保持展开，沿用 F4.2 的避免“孤立折叠标题”规则。

### 验证与当前边界

已完成：

- 仓库静态引用核对：旧 `processHeader` 选择器与组件入口已移除，QA 改为 `processStatus / processBoundary`。
- 使用当前运行环境自带 TypeScript 编译器对本次核心 `process.ts`、`Row.tsx`、`Block.tsx` 做独立语法转译检查，三者均无语法诊断。
- 更新单元测试覆盖实时/终态用时、reasoning 摘要、Shell 标签、生成中禁折叠、终态折叠和无最终回答边界。
- 更新 Electron QA 场景与断言，但尚未在当前环境实际启动 Electron 执行。

尚未完成：当前执行环境无法解析 GitHub / npm 网络，无法取得仓库依赖，因此没有实际运行 `pnpm --dir frontend typecheck`、`pnpm --dir frontend test`、`pnpm --dir frontend build` 和 `pnpm --dir frontend qa:process`。在这些命令于完整本地仓库通过前，F4.3 在 `frontend-plan.md` 保持“进行中（代码完成、待自动验收）”，不提前标记为最终完成。

### 下一步

在有完整前端依赖的本地仓库执行：

```text
pnpm --dir frontend typecheck
pnpm --dir frontend test
pnpm --dir frontend build
pnpm --dir frontend qa:process
```

四项通过并完成桌面视觉确认后，把 F4.3 标记为完成，再进入 F4.4 工具行与通知行统一。

<a name="devlog-f4-4-text-process"></a>

## F4 实现汇总：文本过程、活动行与消息演示

### 做了什么

用户授权完成 F4.4，同时要求灰色文本过程、思考流式可见、活动摘要流动高亮、顶部折叠按钮及平滑展开。本次只修改前端代码、前端测试与验收脚本，串行同步前端计划及索引；已有后端改动保持原状。

- `frontend/src/workspace/chat/process/Activity.tsx` 新增工具与通知共用的活动行，展示图标、描述、状态和用时；运行时定时刷新，终态停止。
- `process/Block.tsx` 将思考从默认关闭的卡片改成直接可见的灰色正文，沿用 Markdown 与真实 delta，不缓冲或模拟吐字；工具结果采用摘要栏按钮控制，最终规则见下文。
- `process/Row.tsx` 把按钮移到状态文字右侧，只保留顶部单条分割线；过程始终挂载，CSS Grid 从 0fr 到 1fr 并配合透明度、箭头旋转完成 320ms 过渡。收起时 aria-hidden 与 inert 排除隐藏内容的阅读和键盘操作。
- `List.tsx` 将命令反馈接入 Activity，最终回答仍位于过程折叠体之外。
- `style.module.css` 移除过程和通知卡片边框、底色，统一灰色文本行；活动文字使用裁切到字形的渐变移动产生流光，终态停止；尊重系统减少动态效果设置。
- `conversation.ts` 增加工具与命令本地展示起止时间；补齐回合异常终止时尚未结束的工具展示终态。
- 前端 Host 测试修正迁移遗漏的 NAVO_MOCK 环境变量；`qa/f36.ts` 更新通知选择器；`qa/process.cjs` 验证新布局、动画和流式正文，并修复失败时错误退出码。

### 关键决策

- 工具在 tool-started 时记录 startedAt，参数生成 pending 不计执行时间；tool-result 记录 endedAt。命令在第一次 started 记录起点，重复 started 不重置，成功、失败、取消或传输失败冻结终点；缺少起始事件时不虚构耗时。
- 回合失败时仍活动的工具显示失败，其他终态下仍活动的工具显示已取消并冻结计时；已有工具结果不被覆盖。这是前端观察状态，不声称后端产生了额外工具结果。
- 起止时间均为 Renderer 接收事件的本地时间，不是后端精确执行指标；沿用秒级用时格式。没有新增 RPC、取消协议或后端工具，也没有仅定义未落实的契约。
- 原 F4.3 上下两条分割线、底部按钮和折叠思考卡片布局由本记录替代；历史设计文档保留当时决策。
- 新增 Activity 有工具和通知两个消费者，拥有显示计时器与清理；没有新增转发模块。既有 conversation.ts 超过 300 行，本次保留会话状态统一所有者，仅就地增加起止时间与终态收尾，避免为展示改动拆分整套 reducer；其既有测试文件同样保留场景组织。

### 坑与发现

- 全量测试发现前端 Host 测试仍传 SKILLWORLD_MOCK_*，导致模拟回复与崩溃配置未生效。已在前端测试范围内修正为 NAVO_MOCK_*。
- 原过程 QA 以元素是否存在判断隐藏，无法覆盖挂载式动画，改用实际高度；增加展开中间高度断言。原固定等待可能落在秒级显示同一档位，改为等待标签实际变化。
- 键盘 QA 显式聚焦测试窗口及 WebContents，再向 summary 发送 Space，验证原生详情展开。

### 验证与下一步

- typecheck、build 通过；前端 15 个测试文件、103 项测试通过。
- qa:process 通过：思考增量立即可见、摘要动画启用、两轮 reasoning/Shell 顺序、回合计时变化与终态冻结、自动折叠、展开中间帧、按钮位于状态右侧、分割线间距 2px 且仅一条、420px 窄屏无横向溢出、键盘详情展开。
- qa:f3-6 通过：hello 成功、未知命令与参数错误、命令和回合并发、回合取消、消息及输入框对齐。已检查过程宽屏/窄屏和通知截图。
- QA 产物位于 frontend/qa-output/f4-4-*.png/json 和 f3-6-mock.png/json。上述自动场景为可控事件或 Mock Host；真实模型桌面体验已由用户于 2026-09-14 确认验收成功。
- F4.1–F4.4 已完成并通过用户验收，阶段正式收尾；不推进新的功能步骤。


### 工具语义图标与结果摘要行

### 做了什么

用户授权为思考和工具增加专属图标、将工具结果折叠按钮移到活动摘要栏、隐藏参数、在 Shell 摘要显示可截断命令，并正式启用增强高亮。本次继续完善 F4.4，不新增后端能力。

- `frontend/src/ui/Icon.tsx` 注册 Globe、Terminal、Pen；新增三个对应 SVG 文件，Brain 改为有脑回轮廓的线条图形，Book 复用翻书图标。`preview/Sample.tsx` 与图标 QA 增加三枚图标。
- `frontend/src/workspace/chat/process/tool.ts` 负责工具展示映射：web_search/web_fetch→地球，shell→终端，read→翻书，edit/write→笔，其他工具保持通用图标；生成命令摘要和可展示结果。
- `process/Activity.tsx` 接收语义图标与可选结果开关，保持状态及用时；工具语义图标不旋转，通知的运行图标继续旋转。摘要单行省略，title 保留完整文本。
- `process/Block.tsx` 的思考标题增加大脑图标；ToolBlock 持有展开状态，结果按钮在有结果时出现，展开区域沿用高度和透明度过渡。read/edit/write 始终无结果开关，失败原因直接显示。
- `workspace/style.module.css` 实现紧凑摘要、结果面板及默认增强渐变；Shell 面板包含标题、可双向滚动的等宽输出和可用的退出码，参数区已删除。
- `preview/Messages.tsx` 补齐所有工具样例、长命令和多行输出，取消增强高亮的试用开关；重建单 HTML 与 QA 截图。

### 关键决策

```text
Existing content blocks
          |
          v
toolPresentation --> Activity: icon / label / status / toggle
          |                              |
          +------------------------------+
                         |
                    ToolBlock
                         |
               Result-only animated panel
```

- Shell 参数本来就是流式 JSON。shellCommand 仅在 JSON 完整且 command 为非空字符串时展示该字段；不完整时只显示“执行Shell”，不把半截 JSON 当命令，也不展示 timeoutMs 等其他参数。完整命令不在数据层截断，仅由 CSS 按可用宽度省略，悬停可查完整文本。
- 结果使用 detail，缺失时使用 summary，避免把同一输出的摘要和正文重复展示。read/edit/write 按用户要求只展示执行状态，不展开返回内容；错误原因保留。其他工具有 summary/detail/failure 才提供结果按钮。
- Shell 输出是当前后端格式化后的纯文本，参照 `src/tools/builtins/shell/tool.ts` 的 formatShellResult：只将末尾已有的 `[exit code: N]` 移到面板底部，不推断缺失的退出码为 0。工具调用完成与命令退出成功是不同信息，保持后端 status 原义。
- 输出通过 React 文本节点呈现，不执行 HTML。结果折叠后设置 aria-hidden/inert；展开按钮支持键盘，长输出可聚焦滚动。
- 增强高亮使用原演示对照的 #948a7e / #33291f 渐变，在思考、处理状态和工具活动文字上统一启用，终态停止，减少动态效果偏好仍受尊重。
- 每个 SVG 虽小于 40 行，但沿用既有图标目录和统一公共出口，独立维护其图形；tool.ts 负责纯展示规则，有独立场景测试。没有扩展 RPC，没有新增待落实的契约，也未改动已有后端工作。

### 坑与发现

- 旧 QA 依赖“参数”详情节点，已改为定位摘要栏的结果按钮并通过 Space 展开。
- 图标样板只在开发模式可用；生产 file URL 不提供该页面。最终用 dev:web 运行图标验收，不把样板页开放进生产入口。

### 验证与下一步

- typecheck、桌面 build、单 HTML 构建通过。
- List/process/tool 三个相关测试文件共 31 项通过，覆盖语义图标、结果开关规则、不完整命令 JSON、输出优先级与退出码呈现。
- qa:process 通过，覆盖过程流、折叠动画、结果按钮键盘展开与窄屏。
- 单 HTML demo QA 通过，覆盖五种语义图标、文件工具无开关、运行中无结果不提供按钮、命令实际省略、终端双向滚动、退出码 1、参数不展示、增强动画、完整重播和最终回答。检查产物为 frontend/qa-output/demo-*.png/json。
- qa:icons 在开发样板页通过，12 枚图标均有实际绘制、统一尺寸，桌面和窄屏无溢出；已检查演示截图。
- 前端计划与索引同步；最终回复提供简短代码导读。用户已确认验收成功，F4 正式收尾。


### 后续微调：完整命令置顶与图标主题色

用户追加要求 Shell 结果面板顶部显示完整命令、下方展示输出，并调整图标色调。toolPresentation 的结果增加 command，复用已解析的完整命令；ToolBlock 在输出 pre 之前放置独立命令区，自动换行，不作截断。只有返回内容区域滚动，因此命令保持在顶部，其他参数仍不展示。

activityIcon 统一使用主题的 --text-secondary（暖灰），删除成功绿色和失败图标红色覆盖；失败状态文字与错误内容仍保留红色，增强高亮保持开启。没有修改后端或创建新协议。

本次更新 tool/Block/style、对应测试和单 HTML 演示产物。typecheck、10 项工具展示测试、桌面和单 HTML 构建通过；演示 QA 已通过，确认完整命令与摘要一致、滚动输出不移动命令区、图标与主题文字色一致。当前仍为 F4.4 用户体验微调，最终回复提供简要原理与演示入口。


### 后续微调：图标流动高亮

用户要求图标支持与文本相同的高亮。Icon 增加可选 active，默认静态；通过 useId 为各实例生成独立 SVG 遮罩和渐变 ID，用图标线条作遮罩，移动同色渐变矩形实现 2.2 秒流光。Activity 把 pending/running 状态传给图标，ReasoningBlock 传入思考流式状态；终态卸载高亮层，恢复主题暖灰。减少动态效果时隐藏高亮层，保留原图形。

本次只修改 Icon、对应样式、Activity/Block 接入和演示 QA，未改后端或协议。图标样式虽小于 40 行，但归属于公共 Icon，负责其动画与减少动态效果规则，不耦合到工作区样式。typecheck、桌面构建与单 HTML 构建通过；演示 QA 验证图标渐变位移、活动工具/通知及思考图标的高亮、终态移除高亮。最终回复提供简要机制和更新后的演示入口。


### 单 HTML 消息演示

- `preview/Messages.tsx` 的 Mock 时钟生成会话数据，复用生产 MessageList、ProcessRow、Activity 和 Markdown；play/hold/complete 分别用于完整重播、持续展示运行态和完成态。每 60ms 更新一次模拟增量，34 秒后完成并清理计时器；重播重建会话以重置折叠状态。
- `scripts/demo/build.mjs` 将脚本、样式与字体内联为 `qa-output/messages.html`，无需模型、网络或 Electron 桥接。增强高亮是生产默认样式，不再提供试用开关。结果展开仅显示结果，Shell 另显示完整命令；不显示其余参数。
- `scripts/qa/demo.cjs` 验证文字和图标动画、流式思考、完整重播、折叠、工具结果、固定命令区、通知与窄屏；工具配置原因单独保留在 [工具列表排查](Desktop.md#devlog-message-demo-tool-audit)。

### 合并与交接

本记录合并原 52 的文本过程、原 54 的工具结果与图标微调，以及原 53 的演示实现内容，以最终行为为准。F4.1–F4.3 的历史记录保留设计沿革；最终验收结论统一见 [F4 验收收尾](Desktop.md#devlog-tool-result-rows)。实现代码导读已在各次交付中提供。本阶段没有新增或待落实的公共契约，后续功能另行规划。

<a name="devlog-message-demo-tool-audit"></a>

## Host 工具列表排查记录

### 做了什么

用户发现 Agent 只自述 web_search/web_fetch。只读检查 Host 配置、插件注册、模型请求白名单和前端启动器，未修改后端或启用工具权限。原单 HTML 演示内容已合并至 [F4 实现汇总](Desktop.md#devlog-f4-4-text-process)。

### 关键决策

前端 launch.ts 透传环境 → Host resolveKernelHostConfig 生成 toolNames → main.ts 按配置注册工具 → request.ts 用 schemas(input.toolNames) 构造模型请求。

当时启动环境未设置 NAVO_FILE_CWD，实际配置解析得到 web_search、web_fetch；对照配置指定项目目录后得到 web_search、web_fetch、read、shell、edit、write。工具列表由 Host 的启动配置与白名单决定，不是前端消息组件过滤。Node 领域工具不会仅因注册就自动暴露给 Host 回合。

### 坑与发现

配置在 Host 启动时读取，启用文件工具需指定 NAVO_FILE_CWD 并重启 Host，刷新界面不等于重载配置。该结论来自配置对照，并未读取运行进程内存；不能仅凭模型自述判定真实注册表，也不代表后续后端配置永远不变。

### 验证与下一步

当时现有 tests/host/tools.spec.ts 的四组 Mock 模型请求测试通过，覆盖搜索与文件配置组合的工具 schema，未真实执行搜索、文件写入或 Shell。本次前端收尾不改变后端配置。F4 已由用户确认验收成功，整体结论见 [F4 验收收尾](Desktop.md#devlog-tool-result-rows)。

<a name="devlog-tool-result-rows"></a>

## F4 验收与收尾

### 做了什么

2026-09-14，用户明确确认“已经验收成功”，并授权修改文档、合并相关记录和提交 Git。F4.1–F4.4 的实现、自动检查与用户 Electron 体验验收全部完成，F4 正式收尾。

重复的文本过程、工具结果、图标高亮与单 HTML 演示实现已统一收纳至 [F4 实现汇总](Desktop.md#devlog-f4-4-text-process)；[工具列表排查](Desktop.md#devlog-message-demo-tool-audit) 保留独立的配置诊断结论。本文件保留编号并承担阶段最终验收记录，避免改动后续后端文档编号。

### 关键决策

验收覆盖过程顺序、流式思考、统一工具与通知行、结果展开、Shell 完整命令置顶、主题图标、文字与图标增强高亮、平滑折叠和最终回答独立可见。自动检查和用户验收分开记录，不把 Mock 场景等同于真实模型运行。

提交范围为 frontend/**、frontend-plan.md、前端开发记录及索引中的前端条目；已有后端源码、测试、计划和后端索引变更留给后端提交。本次仅整理文档及提交已验收成果，没有新功能或新增公共契约。

### 坑与发现

早期记录中的原生参数详情、增强高亮试用开关及“等待用户验收”描述已被最终实现取代。历史 F4.1–F4.3 记录保留当时决策，最终行为以实现汇总和当前前端计划为准。

### 验证与下一步

- 既有验证：前端 typecheck、桌面构建、单 HTML 构建；初版全量 103 项测试；后续工具展示相关 31 项测试；process、f3-6、icons 与 demo QA。最新图标微调后通过 typecheck、两种构建与完整 demo QA。
- 人工验收：用户在本次对话明确确认成功。此项是用户验收结论，不伪称本次额外执行了真实模型测试。
- 收尾检查：核对文档引用、Git 差异和暂存范围；不重复已通过且代码未变化的测试。
- 当前没有未完成的 F4 功能或待落实的契约；代码导读已随此前实现交付。下一阶段等待新的需求，不自动开始。

<a name="devlog-f5-1-workspace"></a>

## 57：F5.1 工作区布局与导航

### 做了什么

用户授权完成侧栏项目/会话双视图、顶部项目/会话标签、侧栏滑动过渡。本次仅修改 frontend、前端计划和索引，未修改后端。

Shell.tsx 拥有 opened、active、section、expanded 四个状态。open 按 ID 去重并激活，窄屏选中后收起侧栏；close 移除标签，关闭当前标签后选右邻或左邻，全部关闭显示空态。列表视图切换不改变活动标签。正式入口使用当前 Chat，预览入口 App 的 preview=workspace 延迟加载 Mock Workspace。

### 关键决策

所有内容面板保持挂载，用 visibility 和 inert 控制可见性及键盘访问，切换或关闭标签不销毁草稿与展开状态，也不取消正在执行的当前会话。当前不支持无限数量会话，后续真实会话接入需要另行确定装载生命周期。

navigation/style.module.css 将侧栏宽度和内层位移同时过渡 300ms。宽屏内容区跟随宽度变化，600px 以下采用覆盖式侧栏、首次加载默认关闭；系统减少动画时停用过渡。长标签截断，标签栏内部横向滚动。

项目和会话图形直接由 Shell 的 EntryIcon 绘制，归属导航展示。导航状态与布局在一个所有者中，无额外转发层。预览仅演示导航和草稿保留，正式 Chat 沿用 F4。没有新增协议；项目、真实多会话和持久恢复未在本步实现。

### 坑与发现

Messages.tsx 是独立演示入口，不是可导入组件；工作区预览采用独立轻量 Mock 面板，避免重复挂载演示根节点。隐藏面板不使用卸载或 display:none，保持 DOM 布局与局部状态。

### 验证与下一步

typecheck、桌面 build 通过；scripts/qa/workspace.cjs 在 Electron 验证标签去重、切换、关闭相邻激活、草稿保留、侧栏动画中间宽度与 420px 窄屏无页面横向溢出。已检查宽屏截图，产物为 qa-output/workspace.png 和 workspace-narrow.png。本次没有重新执行真实模型回合验收。

当前 F5.1 实现及自动验收完成，等待用户视觉验收；代码导读随本次交付提供。不推进 F5.2，不提交后端改动。


### 侧栏交互微调

用户追加要求：底部固定设置，Logo 合并折叠按钮并变化图标，项目/会话切换动画，对应新增入口，关闭按钮圆形红色悬停，以及去掉输入框焦点长线。

Shell 将 Logo 与侧栏图形合成一个按钮；箭头根据 expanded 翻转。视图切换使用位移滑块，列表与新增文字淡入。底部设置不参与列表滚动。新增和设置当前为明确禁用的布局入口，真实功能未接入，不创建假项目或会话。

导航样式为关闭按钮提供圆形命中区域和红色 hover；workspace 样式移除 textarea 的 inset box-shadow，键盘焦点通过外层 composer 边框表达。未更改输入提交、取消或后端行为。

typecheck 和 Electron 工作区 QA 通过；追加检查设置与新增文案及真实 Composer 聚焦后的 boxShadow 为 none。用户视觉验收仍待确认。


标签微调：悬停底色移到整个 tab 容器，覆盖标题及关闭区域；关闭按钮复用已有 Icon close SVG 并用 Grid 居中，避免字体 × 的基线偏差。新增入口取消边框。复查 reicon 官方仓库 https://github.com/dqev/reicon 及 46 号选型记录，本次无需增加依赖。


### reicon 全量替换可行性核对

2026-09-15 只读下载 npm 官方 reicon-react 1.2.5 tarball 并检查图标模块清单及 createIcon，未安装依赖或修改生产代码。当前统一入口有 12 个图标，导航另有侧栏、文件夹、会话、加号、设置，停止按钮是 CSS 方块。ArrowRight、BookOpen、Compass、Loader、Check、ChevronRight、Globe、TerminalSquare、Pen、Folder、Chat、Plus、Gear、SidebarLeft/Right、Stop 可作为对应候选；Brain/Wrench 无同名模块，不能宣称所有语义都一比一覆盖。图标高亮需适配库的填充/描边与 SVG 根节点，不能直接替换当前 Shape。官方来源：https://github.com/dqev/reicon 和 https://registry.npmjs.org/reicon-react/1.2.5 。
补充纠正旧记录：本次包中有 X（可对应关闭），createIcon 实际支持 strokeWidth，并分别调整描边路径与填充轮廓；46 号记录关于不支持 strokeWidth 及关闭图标缺失的判断不能继续用于当前选型。尚未进行替换后的渲染验收。


### reicon 接入

用户授权常规图标统一使用 reicon-react 1.2.5，保留 Brain/Tool。Icon 统一映射库组件，以 24 坐标 SVG 容器承载库的嵌套 SVG；高亮遮罩同时继承白色 color 与 stroke，兼容填充与描边图形。导航项目、会话、新增、设置、侧栏及停止均复用入口，原十枚自绘常规图标删除。侧栏镜像动画保留。依赖只写前端清单与锁文件。

类型检查、单 HTML 构建和完整消息高亮 QA 通过。导航 QA 的固定等待在加载图库时过早，改为有界等待预览输入框挂载。
最终按图标深路径导入，避免开发时加载整个图库；重启开发服务更新依赖预构建后，导航 QA 通过（等待挂载与首帧布局稳定再测动画），桌面 build 通过。消息演示已重建。


发送图标修复：reicon 接入后 SVG 有外层尺寸容器和内层图形。原发送按钮的后代 svg 选择器把两层都旋转，内层围绕 SVG 坐标原点转动后被裁切。改为仅旋转按钮直接子 SVG；同时将过程展开与活动图标尺寸规则限定到外层，避免同类嵌套影响。


2026-09-15 用户明确确认本 Step 完成验收，F5.1 正式完成。下一步 F5.2 已授权，接口核对与交接见 [75](Desktop.md#devlog-f5-2-project-entry) 第一节。

<a name="devlog-f5-2-project-entry"></a>

## 75：F5.2 真实项目入口

本记录合并整理前编号为 58（接入核对与后端交接）与 77（实现与验收）的两篇记录。

### 一、接入核对与后端交接（原 58，2026-10-06）

#### 做了什么

用户已确认开始 F5.2：创建、列出和打开真实项目，标签页展示基本信息。只读核对 PRD、backend-plan、src/project/model.ts 以及 Host/RPC/桌面共享接口，未修改后端或公共契约。同步记录 F5.1 用户验收完成。

#### 关键决策

后端 F9.1 已完成领域模型，但 F9.9 Public Project / Roadmap Contract Handoff 延期。当前 RPC 只有 agent.turn、agent.turn.v2 和 session.command.v1，没有公开项目管理接口。ProjectSnapshot 仅含 id、goal、mainSessionId、status、revision，没有名称和工作目录。不能把 goal 自动当作项目名称，也不能把 Host 全局文件目录视为每个项目独立目录。

```text
Sidebar / Create
       |
       v
[Pending: desktop project API]
       |
       v
Existing Project domain
       |
       v
Project list / Active tab
```

需后端交付的功能目标：桌面可创建项目、查询项目列表与详情；明确名称、目标和工作目录的含义；明确创建后及重启后的可见性。版本、运行时校验、错误、取消、兼容及列表边界须在唯一写入者负责的公共契约交接中确定。此为待协商需求，不是已冻结 Schema。后端实施交由 backend-plan.md，不在前端计划复制后端具体实施步骤。

#### 坑与发现

前序建议中把名称、工作目录和重启恢复作为可接入能力过于提前，现有领域快照和桌面协议并未交付这些能力。遵循 AGENTS.md 前后端所有权边界，停止依赖这些接口的实现并提出交接，不直连私有 Store，也不新增伪持久化项目。

#### 验证与下一步

本次仅只读接口核对与文档修改，未运行测试或声称项目链路验收通过。F5.2 等待后端接口交付，未创建前端生产模块、未新增契约。交付后由前端实施项目视图和桥接；不包含真实多会话、历史恢复或研究面板。本次无新增代码导读，最终回复交付阻塞原因与范围。

#### 后续（2026-10-07）

上述后端交付已由 F9.9a–F9.9c 完成并合入 master：项目查询与创建见 [71](ProjectRuntime.md#devlog-f9.9a-project-query)，Human 操作入口见 [72](ProjectRuntime.md#devlog-f9.9b-human-control)，变化跟随见 [73](ProjectRuntime.md#devlog-f9.9c-project-follow)。F5.2 不再阻塞，可开始前端接入。

### 二、实现与验收

#### 做了什么

- 桌面可创建真实项目：名称必填，目标可选，工作目录经系统对话框选择；侧栏展示真实项目列表；打开后在标签页查看名称、目标、工作目录、状态和创建时间。数据全部来自 Host 的 `project.list.v1` / `project.create.v1` / `project.get.v1`，正式入口不使用 Mock，也不伪造持久化。
- 桥接三层：`frontend/shared/project.ts`（`DesktopProjectApi` 与结果联合、失败码）+ `shared/project/{channels,validation}.ts`；Main `electron/ipc/project.ts`（ipcMain 注册与目录对话框）+ `ipc/project/handler.ts`（输入校验 → `KernelHostProcess.stream` → 错误映射，可脱离 Electron 单测）；Preload `electron/preload/project.ts` 挂到 `desktop.project`。
- Renderer：`src/workspace/project/` 下 `hook.ts`（useProjects 列表状态与创建后刷新）、`draft.ts`（表单预检）、`failure.ts`（失败码转中文）、`Create.tsx`（模态创建对话框）、`Detail.tsx`（打开时读取一次详情）、`Notice.tsx`（侧栏加载、失败、空态提示）；`App.tsx` 组合正式入口，`Shell.tsx` 新增 `create`、`notice`、`openRequest` 三个 prop。
- 阶段 ③ 目标可选：留空或仅空白时提交 `goal: null`，表单标签为“项目目标（可选）”并提示“可留空，之后在对话中与 Main 确认”；详情页 `goal=null` 显示“目标待确定”。
- 追加修复：标签栏隐藏原生滚动条但保留横向滚动，激活标签自动滚入可见区；两端按实际遮挡方向显示 28px 淡出（`data-overflow-start` / `data-overflow-end` + `mask-image`）。
- 新增 Electron 验收 `scripts/qa/project.ts`（`pnpm --dir frontend qa:project`，`NAVO_HOST_MODE=mock|real`）。

#### 关键决策

- **结果联合而非异常**：四个方法均返回 `{type:"ok"} | {type:"failed"}`，失败需在表单和详情中可读展示，异常穿过 contextBridge 会丢失类型。选目录也统一为 `Result<string | null>`，`null` 表示取消。
- **Main 透传失败码，Renderer 统一转中文**：Host 的 11 个 `ProjectFailureCode` 原样透传；未知远端码归 `internal`；输出校验失败归 `invalid-output`；连接、启动等失败归 `host-unavailable`；Main 输入校验失败为 `invalid-input`，不调用 Host；Preload invoke 被拒为 `bridge-closed`。中文文案只在 `failure.ts` 穷尽 switch 中生成。
- **单结果读完整个流**：Main 读完流再取唯一结果，不在首项提前返回，避免触发 cancel 帧或跳过输出校验器的结束检查。
- **短请求不做取消**：list / create / get 为一次请求一次结果；窗口销毁后的回复由 Electron 丢弃，before-quit 注销 handler。
- **create 非幂等**：提交中禁用表单控件，并以 ref 防止渲染前的重复提交；提交中按 Esc 不关闭对话框。创建成功先把新项目插入列表再刷新，刷新失败也不影响打开；generation 计数丢弃过期的 list 结果。
- **项目面板仅在打开时挂载**：会话面板保持 F5.1 的常驻挂载以保留对话状态；项目详情只在标签打开期间挂载，因此只为打开的项目请求 get，重新打开会重新读取。不做实时跟随。
- **Shell 新增 prop**：`create` 按区段启用“新增”按钮，`notice` 按区段替代默认空态，`openRequest` 每次传入新对象即打开对应条目（创建成功后自动打开）。
- **标签栏渐变**：纯 CSS 无法判断遮挡方向，由 Shell 在 scroll / ResizeObserver 回调中直接写 DOM 属性（不触发重渲染），依赖 `[active, opened]` 重新注册并在清理时移除监听、断开观察。`scroll-padding-inline: 32px` 让激活标签及其关闭按钮落在 28px 渐变之外。

#### 坑与发现

- 与后端 F9.10 并行开发：先按旧契约（goal 必填）完成阶段 ①，F9.10 PR 获批后 rebase 到 `phase9-f9.10-goal-confirm` 完成目标可选；F9.10 squash 合入 master 后再以 `git rebase --onto origin/master d7c95ed` 迁移。几次 rebase 均无冲突，前端经共享 `rpc/` 自动跟随类型与 parser。
- worktree 中 Electron 二进制下载失败，验收通过 `ELECTRON_OVERRIDE_DIST_PATH` 指向主仓库已安装的 Electron 44.2.0；根依赖缺失时 Host 进程测试会失败，需在根目录 `pnpm install --frozen-lockfile`。
- 真实 Host 启动和项目接口不需要模型配置；创建、列表、详情均不调用 LLM。
- 同一目录重复绑定返回 `workspace-conflict`；嵌套子目录可被另一项目绑定。

#### 验证

- 自动检查：`pnpm --dir frontend typecheck` 通过；`pnpm --dir frontend test` 21 文件 / 134 项通过；`pnpm --dir frontend build` 通过。
- Electron 自动验收（Mock 与真实 Host 均通过）：空态提示；空表单提示“请填写项目名称”；取消选目录保留原选择；填写目标创建 → 列表 → 自动打开详情；同目录重复创建提示冲突；390px 关闭标签后从侧栏重开无横向溢出；不填目标创建显示“目标待确定”；3 标签窄屏无滚动条占位，激活最后一个时仅左端淡出，滚到最左时仅右端淡出；桌面宽度单标签两端无淡出。截图与结果见 `frontend/qa-output/f5-2-*`。
- 用户人工验收（2026-10-08，真实 Host，A–G 共 15 步）全部通过，包含原生目录对话框。

#### 未覆盖边界

- 前端无组件交互测试库，Shell / Create 的交互逻辑由 Electron 验收覆盖，单测只覆盖纯逻辑与静态标记。
- 详情打开时读取一次，无实时跟随；不含项目内 Main 对话、Roadmap、Mailbox、Resource 与节点复核；无归档、删除、改名与持久化，Host 重启后项目清空。

#### 下一步

- 下一前端 Step 待用户确认，候选为项目内 Main 对话接入；接入后才能在桌面体验 F9.10 的目标确认流程。

<a name="devlog-f5-project-plan"></a>

## 88：F5 Project 前端闭环规划

原记录日期：2026-10-13。以下原文保留当时的规划状态；当前审查与后续顺序见文末 2026-10-26 补充，当前计划以 [frontend-plan.md](PlanningHistory.md#frontend-plan) 为准。两轮均只处理规划，不实现前后端代码，不进行模型调用或桌面功能验收。

### 做了什么

- 核对 F5.2 已交付的创建、列表与详情，以及 F9.9/F9.10 已提供的项目回合、节点复核、状态跟随、消息与资源元数据查询。
- 按用户确认，将下一阶段目标确定为当前运行期间的完整 Project 执行闭环，并写入 `frontend-plan.md` 的 F5.3–F5.8、阶段边界和当前下一步。
- 本次修改范围为前端计划、本规划记录和文档索引；保留工作区原有 Agent 规则修改、模型协议调研文档及索引条目。

### 关键决策

#### 阶段目标与顺序

```text
复用：创建 Project / 项目侧栏 / 顶部标签 / 对话内容展示
                           ↓
新增：Main 对话与目标确认 → Roadmap → Node 对话与人工控制
              ↑                              ↓
              └──── 协调 / 调整路线 ← 消息 / 资源查看
```

| 步骤 | 用户获得的能力 | 主要验收结果 |
|---|---|---|
| F5.3 | 工作区布局与交互设计 | Main、Roadmap、Node、消息与资源的入口和导航明确，宽屏/窄屏预览经用户确认，运行中离开与关闭的行为明确 |
| F5.4 | Main 对话、目标确认与项目状态跟随 | 项目内多轮流式对话、取消和目标确认可用，不同项目隔离，目标与状态实时展示 |
| F5.5 | Roadmap 展示与实时变化 | 节点、依赖、状态和允许操作以后端快照展示，路线变化可见并可打开节点 |
| F5.6 | Node 对话与人工控制 | 用户显式执行、继续、取消、完成或跳过；节点间会话隔离，版本冲突可辨识，控制节点不创建 Agent 对话 |
| F5.7 | 消息记录与资源元数据查看 | 消息分页与参与者可见，资源来源、版本和访问范围可见，变化后刷新 |
| F5.8 | 当前运行期间的完整 Project 闭环验收 | Electron 中完成规划、节点执行、资源/消息交接、人工确认、Main 协调与继续推进，包含真实 Host 和真实模型人工验收 |

功能目标和完整验收标准统一维护在 [前端计划](PlanningHistory.md#frontend-plan)，本记录解释阶段划分和边界。

#### 当前运行期间先形成可用闭环

后端仍在 F10 开发，不把完整持久化接入作为本阶段完成条件。当前运行期间切换项目或节点后保留草稿和对话，是界面与状态管理要求；历史查询、应用重启后续接原上下文和中断恢复另行规划，依赖后端 F10.2/F10.3及相应公共契约，交由 `backend-plan.md` 实施。

后端已经提供的持久化继续正常使用，前端展示接口实际返回的数据，不关闭持久化、不另建前端持久化事实源。归档/重新打开等需新增操作接口的项目管理、资源正文预览、文件管理、权限编辑、Verification、RAG 和独立多会话管理也不属于 F5.8 收尾条件。

#### 复用现有协议与人工操作边界

- Main/Node 执行使用现有 `project.turn.v1`，复用 v2 内容事件和当前思考/工具/Markdown/公式展示；取消沿用对应请求的 cancel 帧，只作用于该回合。
- 项目状态使用 `project.follow.v1` 的完整基线和整份替换帧；前端不解析助手文字推断目标、节点状态或路线变化。
- Node 完成/跳过使用 `project.node.review.v1` 和当前节点版本；操作入口依据公共快照中的允许操作，后端仍是状态权威。
- 消息和资源使用现有查询接口，资源只展示元数据；`public` 表示本 Project 内共享。
- 每次 Agent 回合都必须由用户明确启动。节点解锁、消息或资源到达、回合结束不会自动启动其他 Agent；切换界面也不能隐式触发执行。
- Renderer 只通过 `frontend/shared/` 和桌面桥接访问公共协议，不依赖后端私有 Store 或内部事件。新增共享契约按项目规则另行串行交接。

协议依据为既有交付记录 [F9.9b](ProjectRuntime.md#devlog-f9.9b-human-control)、[F9.9c](ProjectRuntime.md#devlog-f9.9c-project-follow) 与 [F9.10](ProjectRuntime.md#devlog-f9.10-goal-confirm)；本次不设计新的 Agent 协议或取消机制。实施涉及这些机制时仍须按项目规则核对对应 Harness 源码。

### 坑与发现

- 旧前端信息架构保留 Learning 的教材/练习语义，不能直接作为通用 Project 的工作区结构；F5.3 需以当前 Navo PRD 和本轮范围重新设计。
- F5.2 交付时记录的“Host 重启后项目清空”是历史边界，后端 F10.1a 起已有项目持久保存；在 F5.4 接入时校正相关旧文案，不据此宣称会话历史已恢复。
- 后端数据持久保存不等于前端具备历史查询、重启续接或中断处理；后端能力交付也不代表前端桌面已通过验收。
- 本工作区仍在 F10.1c 分支，且存在原有未提交文档改动。另两处工作树已使用文档编号 87–89，本记录采用下一编号 90；仅记录文档，不在此旧步骤分支实现前端功能。

### 验证与边界

本次仅核对规划范围、Step 状态、当前下一步、文档引用与实际 diff；不运行与纯文档改动无关的类型检查、单测、构建或模型实验。后续功能与视觉验收结果分别写入所属 Step 开发记录，不能将本规划记录作为已实现证明。

### 下一步

当前下一步为 F5.3 Project 工作区布局与交互设计，尚未开始。用户本次授权记录已确认的计划，不自动授权开始 F5.3 或连续实现全部步骤；各 Step 按项目启动、审查、分支和验收规则推进。真实模型验收前先说明预计耗时与影响范围并取得授权。

### 2026-10-26：后端能力审查与前端后续规划

#### 做了什么

- 根据用户“审查后端能力、识别前端缺口、规划后续步骤”的要求，核对 PRD、两端计划、Bug 表、当前源码与公共契约。
- 以当前 checkout `3368638` 为审查基线；所在分支为 `phase13-f13.6-openrouter-acceptance`，后端验收脚本和记录已有未提交修改。审查期间共享 Bug 表、索引及后端记录继续变化，因此只更新本记录与 `frontend-plan.md`，不改共享索引、不分配新文档编号、不提交或推送其他会话的修改。
- 保持 F5.4 为下一步，补入 submitted / 返工 / Main 复盘的明确验收目标，将 F5.6 拆成 F5.6a 节点执行和 F5.6b 验收复盘；规划前端 F6 历史与上下文、F7 资料库、F8 自动推进，全部保持未开始。
- 校正“后端下一步 F13.1”“F10 尚未交付”“`/compact` 仍无真实能力”等过时描述。F5.1–F5.3 的历史交付不被重新验收，浮空岛视觉继续复用。

#### 已证实的能力与缺口

| 审查位置 | 当前代码事实 | 对后续开发的影响 |
|---|---|---|
| `frontend/src/App.tsx`、`workspace/Chat.tsx`、`workspace/chat/conversation/hook.ts` | 普通会话使用真实流式链路，但 Session 固定为 local-session；项目与普通会话分别渲染 | 不能把普通会话发送函数直接作为项目执行入口，项目需要真实 target 与请求归属 |
| `frontend/src/workspace/project/Detail.tsx`、`Workspace.tsx` | 详情读取一次快照，地图可显示该快照；正式 Main / Node 只留草稿、发送禁用，消息 / 资源按钮禁用；demo 的固定回复不属于正式能力 | F5.4 的关键是接通执行和 follow；F5.5 接真实状态，无需重做地图视觉 |
| `rpc/project.ts`、`src/host/project.ts`、`src/host/project/turn.ts` | Main / Node / Review 回合、人工 complete / skip / rework、Mailbox 与 Resource 查询均注册；项目回合转发既有 v2 内容事件 | 核心执行无须重新设计后端，先补桌面桥；复盘也是 Main 回合，不新增第二个 Review Agent |
| `frontend/shared/project.ts`、`electron/ipc/project/handler.ts` | 桌面只提供 list / create / get、目录选择和四项 AutoRun 方法；没有 project turn / follow / node review / mailbox / resources 方法 | “后端已有 RPC”不等于 Renderer 已能调用，F5.4、F5.6、F5.7 分别接入对应桌面能力 |
| `rpc/project.ts`、`src/host/project/view.ts` | Main 有 sessionId，Node 只有 hasSession；Node 包含作业、自查、返工意见、复盘结果和 actions | 会话在本轮 turn 事件中可取得 ID，但重启后不能只靠 Node 快照定位旧会话；需后端公共交接后再做完整恢复 |
| `rpc/session.ts`、`src/host/session/history.ts`、`frontend/shared/session.ts` | context / follow / history 桌面 API 已有；历史是有效 surface 的消息和摘要检查点，游标绑定 surfaceGeneration，没有完整 Turn 终态条目 | 已知 Session 可先做历史阅读；完整原始档案、中断原因与 Node 身份定位不能冒称已有。压缩后必须识别 history-changed |
| `src/command/compact.ts`、`src/app.ts`、前端命令解析与对话 Hook | `/compact` 已注册，前端通用斜杠命令能发送到 Host；当前正式 Hook 绑定普通 local-session | 正式缺口是上下文 UI、项目 Session 路由与验收，不是从零实现压缩命令 |
| `rpc/resource.ts`、`frontend/shared/resource.ts`、`electron/ipc/resource.ts` | 已有目录、资料管理、文件与目录选择、流式导入和状态跟随；公开状态只含正文处理结果 | 可先做基础资料页面；ready 表示正文提取就绪，不能因此显示“语义 / 图谱可检索” |
| 同上，及 `src/resource/graph.ts` | 未发现用户搜索、正文重处理、获得查看副本的公共资料方法；桌面没有拖拽文件解析与默认应用打开能力 | 搜索、重处理和打开需要明确补齐依赖，不能用库内私有路径或 Agent 工具替代 |
| `src/resource/retrieval.ts`、`src/tools/builtins/resource/{list,search,fetch}.ts` | 权限内目录、混合检索与原文读取工具已实现，实际结果可通过现有内容事件显示 | Agent 工具是任务能力，不是用户搜索的公共接口；前端仍需独立搜索与分页交接 |
| `src/host/main.ts`、`src/app.ts`、`src/resource/graph.ts` | 正式 Host 只传 embedding，没有传 graph；graph 未配置时不创建 extractor、不启动新抽取 | 验收脚本的显式图谱配置不能证明正式桌面导入后会建图。交由后端确认正式 Host 的启用与状态交付，不在前端静默增加模型调用 |
| `src/host/project/follow.ts`、`rpc/project.ts` | 项目 follow 含 detail、mailboxSequence、resourceRevision，不含 AutoRun 快照或自动回合内容 | 可消费项目状态变化，不能据此承诺自动运行状态或内容实时可见 |
| `src/project/autorun.ts`、`frontend/shared/project.ts` | AutoRun 控制与查询已有；运行记录在进程内 Map 中，暂停可等待当前回合收敛，没有公共持续观察出口 | 基础控件可先提供显式查询；实时过程需交接。重启后无旧 run 时重新 start，不将项目持久化解释为 AutoRun 可恢复 |
| `frontend/src/workspace/Shell.tsx`、`project/Notice.tsx` | 设置与新增普通会话未开放；空项目仍提示“仅内存、重启清空” | F5.4 校正过时提示；登录 / 模型选择、多会话与归档等独立产品能力后置 |

以上为源码事实与交付边界，不把“尚未提供的规划能力”登记成已确认生产 Bug。现有 Bug 的关闭仍以 Bug 表中的条件为准。

#### 关键决策与顺序

```text
[REUSE: Project entry + chat content + island map]
                         |
                         v
[ADD F5.4: Main turn + project follow]
                         |
                         v
[ADD F5.5: live map] -> [ADD F5.6a: Node turn]
                         |
                         v
[ADD F5.6b: submission + Human/Main review]
                         |
                         v
[ADD F5.7: messages + Resource info] -> [ADD F5.8: manual desktop loop]
                         |
                         v
[ADD F6: history + restart + context]
                         |
                         v
[ADD F7: library + search + assisted task]
                         |
                         v
[ADD F8: AutoRun control + observation + takeover]
```

REUSE 表示复用已有能力，ADD 表示待交付；图表示建议顺序，不表示所有步骤存在硬依赖。F7.1–F7.2 的基础资料页面可在 F5.7 后提前；后端公共交接可以先准备，缺少搜索契约不阻止人工执行闭环。

- F5.4 对项目回合、请求取消和项目观察作最小桌面接入，复用消息内容展示；不同项目与 Node 的运行状态按实际归属管理。现有普通会话控制器只有一个 active，不把它原样扩作全局项目并发调度器。
- 视图切换、节点面板关闭、整个项目标签关闭和窗口销毁属于不同生命周期。实施前固定各自保留草稿、观察订阅和活动回合的规则；保留现有 F5.3 交互决定，不让 React 卸载意外决定业务取消。
- F5.5 只接活数据与状态语义，沿用目前岛屿、航线、取景和窄屏布局。Node 只包含工作节点，submitted 与完成明确区分。
- F5.6b 同时呈现人工验收与 Main 复盘；前者基于 reviewedRevision，后者用既有 review target，最终状态仍以后端为准。产物先关联到 F5.7 的元数据入口，默认应用打开等能力由 F7 承接。
- F6.1 先消费已知会话的有效历史；F6.2 所缺 Node 身份与中断事实交由 `backend-plan.md` 实施。F6.3 展示真实测量依据，不把估算写成精确用量或用一个固定窗口虚构百分比。
- F7 分开可直接消费的资料浏览 / 管理、仍有依赖的文件交互 / 搜索、最后的任务验收。公开索引状态、搜索分页、查看副本、重处理及正式 Host 图谱能力交由 `backend-plan.md` 实施，前端计划只记录目标和验收边界。
- F8.1 基础控制先用既有 API；F8.2 的持续状态和自动回合内容需后端公共交付。暂停请求与已暂停分开，恢复同一运行与重启后开启新运行分开；不以无限轮询填补契约缺口。
- 仅规划后端依赖，不给后端分配未经确认的新 Step，也不修改其计划、生产代码、模型配置或验收脚本。独立多会话、模型设置、归档、正文预览、图谱可视化与已取消的专用引用体系均不在本轮。

#### 文件职责与验收安排

本轮实际只改 `frontend-plan.md`（功能目标、前置条件、状态和下一步）与本记录（源码依据、模块职责及取舍）。共享索引已有本记录入口，本轮不并发改写，也没有完成新的实施 Step。

审查期间，另一会话提交 `2b3b823`，其中已包含本轮前端计划的大部分修改；本会话没有执行 Git 提交或推送，也没有重写该提交。后端最新失败已推进到来源声明一致性验收，F13.6 仍进行中，以其实时记录为准。本记录及计划中的最终措辞调整仍需提交、推送，后续收口时只处理明确归属本任务的文档。

后续实施职责供单步启动说明核对，不提前创建文件：

- `frontend/shared/project*` 与 `frontend/electron/{ipc,preload}/project*`：桌面项目公共入口、运行时校验、按窗口隔离的请求 / 取消 / 观察；根 `rpc/**` 已有方法优先复用，新增跨端契约须另行串行交接。
- `frontend/src/workspace/project/**`：项目快照、地图和节点视图；由项目 / 会话状态的拥有者管理在途请求与订阅，不让展示组件拥有另一份权威节点状态。
- `frontend/src/workspace/chat/**`：继续负责正文、思考、工具、命令和滚动等展示与交互；项目身份和任务路由不靠解析助手文本推断。
- `frontend/shared/session*`、既有 session IPC / preload 与前端会话视图：有效历史、上下文和压缩事件的消费；未知公共事实必须交接，不能引入后端 Store 依赖。
- `frontend/shared/resource*`、既有 resource IPC / preload 与前端资料视图：复用目录、管理和导入能力，补齐正式页面；搜索等新能力先有公共交付再接入。
- 前端测试与 Electron QA：每步只覆盖本次功能与真实风险；分别验证公共调用链、正式页面交互和用户验收。实施阶段按仓库要求完成本地与 PR head CI 门禁，不能只用 build 或 Bridge 验收证明产品可用。

#### 验证结果与实际边界

本轮为静态审查与纯文档规划，未调用真实模型、未运行 GPU 作业、未启动桌面、未改代码，也不重新执行已有测试。只检查本轮文档差异、相对 Markdown 引用、步骤状态与源码依据；后端真实验收在另一会话继续更新，基线见 [156](ResourceRetrieval.md#devlog-f13-6-backend-acceptance)，后续现场见独立的 [PR #105](https://github.com/likeWind221/Navo/pull/105)，关闭状态以 [Bug 表](../Bugs.md) 为准。本记录不冻结另一会话的运行结果，也不关闭 BUG-010 或 F13.6。

#### 下一步与交接

当前 Step：F5.4，未开始。用户授权范围：能力审查和后续规划；已修改文件为本记录与前端计划，无实施代码。未落实的公共能力包括 Node 会话定位 / 中断事实、用户搜索 / 分页 / 索引状态、查看副本 / 重处理、正式 Host 图谱启用与自动过程观察，均交由后端计划实施。没有新代码需要代码导读，本轮交付文档变化、审查结论与依赖边界；后续实施仍须逐 Step 启动，不自动连续推进。

#### 规划确认与 PR 收口

2026-10-26 用户确认按上述计划推进，并授权推送、合并本次规划 PR；本次收口不开始 F5.4 实施。以最新 `origin/master` 的 `7e84f59` 创建独立 worktree 与 `codex/frontend-development-plan` 分支，只迁入本记录和前端计划；后端 PR #105 继续独立保留，不携带其脚本或未合入的验收文档。对于该 PR 才有的记录改用远程 PR 链接，保证本次文档在 master 上可独立阅读。

本地验证为两份文档的相对引用、实际变更文件范围与 `git diff --check`；纯文档不运行代码测试或模型验收。提交后执行仓库 CI 的文档分流门禁，确认本 PR head 的检查成功后 squash 合并，并清理本次专用分支和 worktree。

<a name="devlog-f5-3-workspace"></a>

## 90：F5.3 Project 工作区布局与交互设计

日期：2026-10-13。状态：✅ F5.3 实现与验收完成，PR #53 已 squash 合入 master（e271d5b）。原型已获用户确认，正式 Electron 入口已接入，本地检查与 CI 通过。

### 做了什么

- 在最新 master 的独立工作树 `D:/Program/Navo-f5.3`、分支 `phase5-f5.3-project-preview` 完成 F5.3。原工作区既有改动保持原样。
- 原型经用户确认后，提取 `frontend/src/workspace/project/Workspace.tsx` 与 `workspace.module.css`，由正式 `ProjectDetailView` 的 ready 状态接入。开发预览 `?preview=project` 复用同一组件，示例节点由预览入口传入。
- 打开项目首先看到 Roadmap 主画布与默认 Main 悬浮面板；普通展开、完全展开与收起都不挤压地图。项目信息可展开查看真实名称、目标、目录、状态与创建时间；消息和资源预留禁用入口。
- 设计预览支持 Node 打开、切回固定 Main、关闭 Node、独立草稿和示例消息。正式入口不传示例节点，不提供示例路线生成或模拟回复，草稿保留但发送禁用。
- 原工作区已经确认的 F5.3–F5.8 规划和记录 90 随本 Step 提交。其他工作树已使用文档编号 91，本记录改为 92，避免冲突。

```mermaid
flowchart LR
  A[复用：项目列表与标签] --> B[复用：公共详情查询]
  B --> C[修改：ProjectDetailView]
  C --> D[新增：ProjectWorkspace]
  D --> E[Roadmap 主画布]
  D --> F[覆盖式 Main 面板]
  G[开发预览示例节点] --> D
  E --> H[左键拖拽与复位]
  F --> I[展开、收起、项目信息与草稿]
```

### 关键决策

#### 用户确认的交互

- Main 固定存在且不可关闭；点击 Agent 节点打开 Node 入口。切回 Main 清除节点选择；关闭当前 Node 回到 Main 并清除选择，但不清除该 Node 草稿与当前运行期间的预览对话。
- 收起保留会话、面板尺寸与地图位置。完全展开只覆盖地图，不改变地图几何或底层视角；未覆盖区域仍可操作。
- Roadmap 没有滚动条。按住左键移动超过 5px 后进入平移、捕获指针并显示抓取状态；节点与网格同步移动；拖动结束不误触发节点点击，普通点击仍可打开 Node。
- “回到工作节点”立即居中示例中进行中的节点：面板普通展开时使用未被覆盖的区域，收起时使用整个地图。复位不切换会话、不改变选择。示例标记移到左下角，避免与右上角会话恢复按钮重叠。
- 草稿归工作区组件，以 Main/Node ID 分开保存。全局项目切换时组件保持挂载，草稿不丢失；关闭全局项目标签会卸载组件，项目关闭后的状态保留留给 F5.4 实施。

#### 当前生产边界

本 Step 是布局与交互设计，不提前实施 F5.4–F5.7：正式入口消费现有项目详情，但不发送 Main/Node 回合、不订阅状态、不绘制真实路线、不确认或跳过节点、不查询消息资源。已有 Roadmap 返回时明确显示“路线已创建”，不把它伪装成空路线或示例进度。复位按钮在没有展示节点时禁用。

真实 Main 对话、目标确认与状态跟随交由 F5.4；真实 Roadmap 的节点、依赖与最新工作节点定位交由 F5.5；Node 执行、控制节点详情和人工控制交由 F5.6；消息资源查询交由 F5.7。运行中离开不取消回合，运行中关闭仅关闭视图，显式停止独立操作；本 Step 只确认交互原则，真实回合与取消机制接入时仍须核对 Harness 和公共协议。

#### 模块与函数导读

- `Detail.tsx`：保留异步详情读取、加载/失败和陈旧响应丢弃；`ProjectDetailView` 就绪后按 projectId 挂载 `ProjectWorkspace`，不同项目不会共用草稿状态。
- `Workspace.tsx`：输入为公共 `ProjectDetailV1` 和仅预览使用的可选节点数据；管理活动会话、打开的 Node、浮层尺寸/可见性、草稿与地图位移。`openNode` 打开或激活入口；`closeNode` 关闭入口并在必要时回 Main；模拟发送只在预览入口启用，正式入口发送禁用。
- `startDrag` 记录按下位置和原始地图位移；`moveDrag` 超过阈值后捕获指针并更新位移；`endDrag` 在释放、取消或捕获丢失时清理手势。点击捕获阶段阻止拖拽产生的点击。`resetView` 依据视口和覆盖区域计算当前位置，不做模型调用或后端状态修改。
- `Shell.tsx`：新增可选初始分类，预览以项目分类启动；正式入口继续保留原默认会话分类。复用侧栏和标签管理，无新公共协议。
- `preview/Project.tsx`：负责示例项目与节点输入，开发模式懒加载；正式项目入口没有示例数据。
- `View.spec.tsx`：在原项目事实与失败场景上补充正式布局、发送禁用、无示例生成，以及已有路线/活动回合不被伪装的断言。

### 坑与发现

- 初次前端测试发生在根依赖安装前，Host 测试缺少 tsx；补齐冻结锁文件依赖后全量通过，未修改锁文件。
- 临时 Electron 验收脚本先写错相对路径，后误用 `.cjs` 扩展名加载 ESM，产生两次用户看到的弹窗。已修正为存在的 `out/main/f53.mjs`，重新验收通过；正式主进程未改动，临时脚本不提交。
- 最初真实 Host 验收没有隔离默认存储，并且只产生部分截图，不能算完整通过。最终使用独立 `NAVO_HOME` 重新验收，完整 JSON 结果确认通过；首次测试可能在默认存储留下 QA 项目，未删除用户数据库。
- QA 使用的新截图和结果保存在会话可视化目录，不覆盖历史 F5.2 验收文件。未提供地图缩放、手动调整浮层宽度、历史恢复或重启续接。

### 验证与边界

环境：Windows；Node 24.19.0；Electron 44.2.0；pnpm 10.33.0。

- `pnpm typecheck` 通过；`pnpm test`：95 个文件、576 项通过（更新到 M1.3 合入后的最新 master 后重新验证）。
- `pnpm --dir frontend typecheck` 通过；`pnpm --dir frontend test`：21 个文件、135 项通过；`pnpm --dir frontend build` 通过。
- 生产构建 Electron Mock Host 验收：创建、列表、打开、目标留空、目录冲突、390px 窄屏与标签回归通过；正式浮层完全展开前后地图几何不变、收起/恢复与项目切换草稿保留通过。
- 生产构建 Electron 真实 Host 验收：隔离 `NAVO_HOME`，创建、列表、打开、目标留空、目录冲突、390px 窄屏与标签回归通过。无真实模型调用。
- 共享布局的浏览器预览检查：无地图滚动条、拖拽位移、拖动不误开 Node、普通点击、复位避开浮层/收起后居中、重叠标记移除及窄屏通过。
- 用户已确认原型布局，并授权接入正式 Electron 入口及收尾；未将这一确认当作 F5.4 或真实模型验收授权。
- `git diff --check` 与改动范围检查通过。PR：[#53](https://github.com/likeWind221/Navo/pull/53)。代码提交 `7199519` 的 [CI](https://github.com/likeWind221/Navo/actions/runs/38371665794) 通过，verify 用时 1m22s；后续收尾文档提交仍须保持 PR 当前 head 的 CI 通过。研究库「想法」已新增布局决策 rBBIVo 并回读确认，未覆盖项目目标。

### 下一步

PR 最新 head d0c100f 的 CI 已通过（verify 1m11s），用户已授权合并，PR #53 于 2026-10-13 squash 合入 master，提交 e271d5b。下一前端步骤为 F5.4 Main 对话、目标确认与项目状态跟随，需要单独启动确认。研究库登记本次确认的布局决策，不覆盖 Navo 的后端持久化目标。

### 2026-10-26：视觉维护与三维沙盘

#### 做了什么

- 用户授权以「微缩群岛」基调重塑前端视觉，并补充真正可旋转的三维模型与《旷野之息 / 王国之泪》自然卡通方向。本轮是已有界面的视觉维护，不推进 F5.4–F5.8 或接入新后端功能。
- 统一暖白画布、深青文字、鼠尾草绿操作、珊瑚色当前节点；无衬线中文字体、14px 对话正文、16–20px 常规图标、36px 对话发送按钮、间距、圆角、焦点和短过渡。减少动态效果时停用动效。
- 导航、对话、Markdown、代码与工具结果、项目弹窗、工作区和开发样板同步换肤；窄窗口自动收起侧栏。地图与会话宽屏并排、窄屏覆盖，保留 Main/Node 切换、草稿与展开/收起。
- 地形、河面、波纹、桥梁、岩石、圆冠树、松林、草丛、圈点和有向路线均为真实三维几何。支持左键旋转、滚轮/按钮缩放、右键/方向键平移与复位。
- 新增单文件交互预览构建入口，直接使用生产组件与既有示例，不联网或调用模型。

#### 关键决策与实现

- `styles/tokens.css` 统一视觉变量，各模块 CSS 负责布局；会话、RPC 与 Electron 业务逻辑保持原边界。
- `Shell.tsx` 复用原导航与标签状态，增加窄屏变化监听并在卸载时释放。`Workspace.tsx` 继续拥有会话选择、面板与独立草稿，稳定空节点数组避免编辑草稿时重建地图。
- `Map.tsx` 懒加载三维引擎并管理挂载/卸载；导入完成前卸载不会创建场景。选择变化只更新圈点，WebGL 初始化失败显示错误。
- `map/scene.ts` 拥有 Renderer、正交相机、OrbitControls 与尺寸观察；仅视角/尺寸/选择变化时渲染，无空闲动画循环，像素比上限 1.75。把世界坐标投影为 HTML 标签位置，并检测山体遮挡。卸载释放监听、观察器、实例缓冲、几何、材质、阴影与 WebGL context。
- `terrain.ts` 以统一高度函数生成山脊、海岸与河道；`vegetation.ts` 批量绘制树木与草丛；`route.ts` 复用高度函数，把原示例坐标转换为世界坐标，生成圈点、有向曲线与选择状态。
- 窄地图只常显当前节点标签，其他标签悬停/聚焦显示，避免重叠。
- 只在前端锁定 `three@0.186.1` 和 `@types/three@0.186.0`；场景独立分块，普通聊天不加载三维引擎。
- 主目录同时处理 F13.6，本轮使用独立 worktree 和分支，续写记录 90，不占用并行文档编号。下方 2026-10-13 二维拖拽与覆盖布局说明保留为历史事实，当前实现以本节为准。

```text
Existing project facts / preview nodes
  -> Workspace: selection / drafts / panel
  -> Map: lazy scene lifetime
  -> Scene: camera / controls / projection
  -> Terrain + Vegetation + Route
  -> WebGL image + clickable Node labels
  -> Existing Node conversation
```

#### 验证与实际边界

环境为 Windows / PowerShell、Node 24.22.1、Electron 44.2.0。默认 pnpm 版本切换入口失效；隔离的 pnpm 11.25.0 安装前端依赖，未修改全局配置。检查直接运行包脚本对应的本地 tsc、vitest、electron-vite，System32 置于 PATH 前部。

- 前端两份 tsconfig 检查、生产构建通过；27 个测试文件、159 项通过。
- 根工程类型检查通过；normal 模式 158 个文件、1023 项通过；crash-pr 模式 Host 进程恢复 3 项通过。
- 新 Electron QA 在真实 WebGL2 下验证旋转、缩放、平移、节点投影变化、复位、节点会话、面板展开/收起、窄屏和普通聊天；同样流程在离线 HTML 上通过，控制台错误为空。
- 原工作区 QA 通过标签去重/切换/关闭、草稿保留、侧栏过渡和窄屏；只为脚本增加可选地址参数。原消息过程 QA 在真实 Renderer + Mock IPC 下通过高亮、详情、折叠、动画中间态、计时冻结和窄屏。该 Mock 仅注册对话 IPC，存在 project.list 未注册提示，不作为项目桥接验收。
- 人工查看宽屏、旋转、聊天、全展开和窄屏截图，修正侧栏遮挡、标签重叠及恢复按钮覆盖标题。
- 首轮开发服务器检查曾白屏超时，保留截图；同代码后续复验与离线检查通过，未确认首次超时根因，未增加运行时重试或平面 fallback。
- 正式项目仍保留原详情/草稿与禁用发送边界；五节点和拓扑仅在开发/离线预览中使用，尚非真实 Roadmap 布局算法。未接入 Main/Node 新回合、目标确认、状态跟随、资料库或其他新功能，没有真实模型调用。
- 当前为程序生成的卡通沙盘。用户尚未对本轮实现作出新的人工视觉验收，自动检查不等同于用户确认。

#### 下一步

F5.4 仍需单独授权。本轮 PR 为 [#101](https://github.com/likeWind221/Navo/pull/101)，代码提交为 8a4cbbb；完整代码 CI [40292498130](https://github.com/likeWind221/Navo/actions/runs/40292498130) 已成功。其后的收尾提交只补记本文档，最终 head 的状态以 PR 检查记录为准；代码导读随本轮最终回复交付。交互预览与截图保存在本会话可视化目录，开发 worktree 清理不会删除它们。

### 2026-10-26：六边形浮空岛与自适应生成

#### 做了什么

用户在三维沙盘基础上进一步授权：参照浮空岛图片，让一个节点对应一座岛，每座岛由六边形块拼成，岛屿随 Roadmap 增删自适应变化。本轮只修改地图、现有快照的显示和开发预览；保留前一节全局视觉样式，不新增后端接口、订阅、Node 执行或人工操作。

- 替换整块大陆为独立浮空岛：六边形草地/池塘/岩石台面、分层岩柱、树木、草丛和云团都是真实三维几何。
- 岛形由节点 ID 的稳定种子生成；当前运行期间按 ID 保留原岛位置与地形，新增节点优先放到已有依赖岛附近的空槽，移除节点只移除对应岛屿和航线。没有布局持久化协议，重开项目会重新生成初始布局；同 ID 的地形仍保持一致。
- 连线读取实际输入的 from/to 边，替换写死的五节点连接；以空中曲线和箭头表达方向。新增/删除岛屿时适配取景，保留当前旋转方向；另提供「适应全部岛屿」。
- 正式项目只读取已返回的公共 Roadmap 快照绘制节点/边，不再伪造空图或示例进度；不新增实时 follow，因此后端后续变化仍需要未来正式接入才能送达组件。预览提供新增、移除控件，全部只改本地示例数据。
- 当前节点删除后回 Main、关闭失效入口，保留已有草稿。清空地图后显示空态，重新添加即可恢复岛屿。

#### 关键决策与代码导读

1. `map/model.ts` 只处理图数据和生成规则，不依赖 Three.js。MapGraph 区分节点与有向边；IslandModel 记录所属节点、种子、轴向槽位、六边形地块与世界位置。layoutIslands 先保留仍在图中的 ID，再给新 ID 分配空槽；不做全图重排。岛内始终保留连通的中心地块，外圈按种子变化；节点改名或状态变化不会重生成地形。
2. `map/island.ts` 创建一座岛的几何、云团与中心圈点。每个地块使用六边形柱体和台面，通过实例化绘制；每座岛独立拥有资源，删除时能够单独释放。setState 只更新圈点材质与选中效果。
3. `map/vegetation.ts` 按地块和同一节点种子布置树/草，避开中心圈点。删除旧 `terrain.ts` 以及旧的全大陆高度函数，所有生产引用已迁移。
4. `map/route.ts` 根据输入依赖和当前岛中心创建有向航线。文件虽仅 26 行，保留独立职责：航线随边整体更新，岛屿则按 ID 长期保留；两者生命周期不同，避免混入 Renderer/相机状态。
5. `map/scene.ts` 在 update 中差量增删岛屿，已有实例继续复用；移除时释放实例缓冲、几何和材质。fit 根据实际模型边界及当前视角计算取景，光照范围随群岛扩展；标签投影、遮挡、缩放、平移和相机仍归同一所有者。无空闲渲染循环。
6. `Map.tsx` 挂载时只创建一次 Renderer；数据更新调用 update，选择更新调用 select。latest ref 保证异步加载后使用最新输入，卸载释放场景。增删和清空后恢复都不会重建 Canvas。
7. `Workspace.tsx` 把公共 NodeV1 状态映射为显示状态，completing 对应已完成，submitted 对应待验收；只读取现有事实，不推断执行结果。删去活动节点后回 Main，草稿不丢弃。类型只约束编译期，公共数据的运行时校验仍由已有 RPC 边界负责。
8. `preview/Project.tsx` 默认直接展示群岛，并提供新增/移除。开发预览与离线 HTML 共用生产组件，没有模型或后端调用。

```text
Existing Roadmap snapshot / preview graph
  -> Workspace: display mapping / selection / drafts
  -> Model: stable seeded hex islands + free slots
  -> Scene.update: retain / add / remove islands
  -> Island geometry + directed dependency routes
  -> Existing camera controls + clickable Node labels
```

#### 验证与实际边界

- Node 24.22.1 / Electron 44.2.0 / Windows PowerShell；按既有前端锁文件冻结安装，没有依赖或全局配置变更。D 盘默认离线缓存缺 Three.js，明确改用上一轮 C 盘缓存后离线安装完成。
- 前端两份 tsconfig 与生产构建通过；28 个测试文件、165 项通过。其中新增 5 项生成/布局回归，覆盖连通六边形岛、可重复生成、增删不移动旧岛、元数据更新与 36 次增量无重叠；另验证现有真实快照会显示节点，且不启用示例控制或发送。
- Electron WebGL2 与离线单文件检查通过：旋转、缩放、平移、节点会话、宽/窄屏，以及 5→6→5→0→1 的岛屿变化。增删、清空和恢复全过程保持同一 Canvas，删除当前节点正确回 Main，控制台错误为空。36 节点仅为生成逻辑测试，不等同于 36 岛整机渲染验收。
- 分支已跟进上游 BUG-031 的 21fec9a 基线；根工程类型检查通过，normal 模式完整 159 个文件 / 1028 项及 crash-pr 模式 3 项通过。Host all 模式文件的 26 项也全部通过，完整输出单独保存。
- 最新基线首轮完整检查曾在既有 write.spec.ts 第二次覆盖写入时遇到 Windows rename EPERM：1027 通过、1 失败。文件工具及其测试与基线无 diff；分支定向 9 项、同基线对照 9 项与完整复验 1028 项均通过。保留原日志，未确认首次失败根因，未修改文件工具或新增重试。
- 既有暖白/青绿视觉沿用；实际实时订阅、Main/Node 回合、任务完成/跳过操作、权限控件与后端功能适配均未实施。F5.4 仍是下一正式功能步骤，不能将本轮视为 F5.5 完整验收。
- 沿用记录 90 与既有索引入口，不占用正在并行使用的后端文档编号或修改共享索引。此前大陆与固定示例路线说明是上一轮历史事实，当前地图以本节为准。

#### 下一步

本轮 PR 为 [#103](https://github.com/likeWind221/Navo/pull/103)，代码提交 e373325、本地完整验证记录提交 c495ff2；后续提交只补记本段 PR 信息。核对最终 head CI 后按仓库约定合并，CI 结果以 PR 检查记录为准。代码导读随最终回复交付；交互 HTML 与截图保存在本会话可视化目录。

<a name="devlog-frontend-roadmap"></a>

## 164：前端暂缓能力排期与目标模式交接

日期：2026-10-26。状态：完成规划文档；F5.4 与新增 F9–F11 的实施均未开始。功能目标与完成标准的单一事实源为 [前端计划](PlanningHistory.md#frontend-plan)，本记录保存基线、范围、取舍和验证边界。

### 做了什么

- 用户要求同步已合入的 PR #105 / #106，并为之前暂缓的前端内容排期。核对 GitHub 合并状态、本地分支与工作区后，在 master 执行 `git pull --ff-only`，结果为 Already up to date；基线 `0014096` 已含 #106 的 `73099d1` 和 #105 的 `9f3514e`，工作区初始干净。
- 复用 #106 的 F5–F8，不重新编号或重做规划；按用户最新要求保留前端 F9–F11，涵盖多会话与原始历史、设置 / 登录 / 模型选择、归档 / 重开。初稿原计划的正文预览、图谱浏览与独立引用管理已明确取消，删除其步骤、依赖及验收要求，新增排期由 27 项收敛为 14 项。
- 更新当前下一步及旧暂缓表述，保留 F5.4 为首个实施步骤。#105 已证明后端真实任务通过，F13.6 父项仍待 Renderer，不把合并解释为正式页面完成。
- 本轮唯一写入范围为 `frontend-plan.md`、本记录及 `_docs/index.md`，不改后端计划、PRD、Bug 表、生产代码、配置或既有 PR；不启动模型调用、GPU 作业或开发目标。

### 关键决策

#### 分期及依赖

```text
[REUSE PLAN: F5 manual loop -> F6 history/context -> F7 library -> F8 AutoRun]
                                  |
                                  v
[ADD PLAN: F9 sessions/archive] -> [ADD PLAN: F10 settings/models]
                                  |
                                  v
[ADD PLAN: F11 project lifecycle]
```

REUSE PLAN 表示沿用已有规划，ADD PLAN 表示本轮新增规划；所有图中产品能力都不能据此视为已实现。图表达默认排期，硬依赖以计划中的前置条件为准：F10 不依赖 F9 的全部能力，只有普通会话 `/clear` 需要新会话管理；F11 不依赖模型设置。

不按日历承诺未知后端工作的完成时间；按用户可见结果分批排期，并在每步完成后才进入下一次实际验收。目标模式获得连续开发授权后可在指定范围内推进，不通过规划本身扩大授权。

#### 文件职责与边界

本轮只新增 / 修改规划文档。后续具体文件清单在各 Step 启动时依据真实源码确定，不提前创建模块；大致职责为：

- `frontend/src/workspace/**`：会话、项目、设置等页面及其展示状态；已有聊天内容和浮空岛地图继续复用。
- `frontend/shared/**` 与 `frontend/electron/{ipc,preload}/**`：受校验的桌面入口、请求身份、取消及窗口生命周期；不能让 Renderer 获得任意 IPC、后端 Store 或原始文件访问。
- `frontend/electron/host/**`：仅在已确认的设置应用与 Host 生命周期确有需要时调整；不为模型切换静默中断运行或复制后端模型装配。
- 前端测试和 Electron QA：证明本次功能的页面行为和公共链路，真实模型、人工验收分别留证。
- 新的领域能力、持久事实和公共 RPC 交由 `backend-plan.md` 实施；本轮只记录交接目标，不写后端文件或替后端分配未经确认的 Step。

#### 现有能力与新增契约

| 已核对的现有基础 | 后续仍需交付的能力 |
|---|---|
| SessionStore 保留事件并维护有效 surface；现有 history API 是有效历史 | 普通会话目录 / 管理、完整可公开原始历史、回合终态与查询范围；不能前端读库完成 |
| M1 已有可信账号登录 / 登出 / 模型目录，正式 Host 从可信配置装配 Provider | 桌面账号入口、可公开配置、保存 / 生效与忙时互斥；登录成功不证明真实推理可用 |
| ProjectStore 有 archive / reopen，Project RPC 输出 active / archived | 带版本与运行冲突处理的用户操作、归档只读和恢复语义；不能仅改列表标签 |

原始历史只承诺已持久保存的公开记录，不恢复缺失的 token 增量；有效历史继续服务模型上下文。初版多会话不扩入并发调度，归档不物理删除文件。

模型设置先做应用级默认和明确生效范围。令牌继续由可信服务持有，不自动切换账号或 Provider；首版不新增 Renderer 密钥编辑。`/clear` 对普通会话表示新开并保留旧档案，不能清空项目状态；`/model` 必须与设置的真实生效语义一致。

用户已取消正文预览、图谱浏览与独立引用管理，不保留后续实施安排。资料继续通过 F7 的信息、搜索与系统默认应用入口使用；已有后端正文提取、GraphRAG 和工具轨迹不因取消桌面功能而删除，后端 F13.5 的取消决定不变。

### 坑与发现

- 同一工作目录前一轮位于后端验收分支，读取的是移出并行前端规划后的旧文件；本轮以同步后的 master 为准，避免重复设计 #106 已完成的规划。
- #105 的 PR 描述仍保留第三轮失败现场，不能只读描述判断最终结果；最新本地验收记录与合入收尾确认第四轮完整任务通过，BUG-031 / 033 / 034 / 035 已关闭，BUG-032 原端点仍搁置。
- 前端 F9–F11 与后端阶段同号，文档必须明确所属端；本次取消的是原前端 F12–F14，不是后端同号阶段或既有 Roadmap 地图。
- 本轮对旧暂缓项的规划授权，不等于授权恢复后端 F13.5、进行真实模型实验或连续开发全部步骤。

### 验证结果与边界

- 同步检查：GitHub #105 / #106 均已合并，本地 master `0014096` 与 origin/master 一致，`git pull --ff-only` 无新增提交。
- 文档检查：本轮三份文档的相对文件引用、14 个步骤的唯一性与未开始状态、取消项清理及差异空白检查通过；实际改动仅限本记录、前端计划及索引。
- 本轮为纯文档规划，未运行代码 typecheck / test / build，未启动 Electron、真实模型或 GPU 作业；没有新增运行时行为可据此宣称通过。
- 文档尚未提交或推送，不将本轮规划写成已合入 PR；没有新代码需要代码导读。

### 下一步

当前 Step 仍为 F5.4，尚未开始。用户本轮授权为同步与排期，修改文件为前端计划、本记录和索引；规划已交付，生产实现与桌面验收均未开始。

后续目标模式需以最新 master 和用户明确授权的实施范围为起点。缺少后端公共交付的步骤保持待交接，未获跨端授权时不越界实施；阶段验证、人工验收与真实模型额度均按项目规则保留，不用 Mock 通过替代真实完成。

### 目标模式授权补充

2026-10-26 用户明确授权连续完成 F5.4 至前端 F11，主编排 Agent 负责计划、审查、验收与合并，具体代码由子 Agent 开发，允许真实验收；三项取消能力保持取消。后端缺失公共接口的独立实施授权另行确认。规划基线随目标启动提交，后续逐 Step 记录实际结果。

用户随后选择“纳入必要后端交接，独立实施与验收”。会话恢复、用户资料搜索与文件操作、自动过程观察、会话档案管理、可信账号 / 模型设置和项目归档所需公共能力纳入目标；前后端子 Agent 分工，主编排 Agent 作为共享控制面唯一写入者。真实验收各批次开始前公布预算、时限及停止条件，不触碰用户现有业务库或远程持久服务。

<a name="devlog-f7-1-library"></a>

## F7.1 项目资料库浏览与信息

### 做了什么

- 正式 Project 工作区增加资料库入口，用户可浏览根目录及子目录、返回上级、通过路径导航定位，并选择资料查看名称、描述、创建者、版本和正文处理状态。
- 每个已打开项目持有自己的目录与选中状态；资料变化后跟随更新，所选资料被删除时清空信息。关闭资料库释放观察；隐藏项目保留自身状态，Escape 只关闭当前可见项目的资料库。
- 保持现有配色、卡片、边框与字体；宽屏资料和信息并排，窄屏改为纵向滚动。未接入导入、编辑、搜索、正文预览或图谱浏览。

### 关键决策

- App 显式传入 Resource API，Workspace 只管理入口与开关；`resource/hook.ts` 拥有目录、选中项、订阅及清理，`Library.tsx` 负责界面，`model.ts` 与 `failure.ts` 负责公开状态文案。
- 先监听再请求 follow，确认返回订阅身份后只重放该身份的最新快照和终态错误；目录/项目变化与卸载后，迟到确认也会被取消。失败保留到用户显式重试，不增加轮询或自动重试。
- 正文 ready 仅显示“正文就绪”，不宣称检索就绪；正文为空显示“尚未处理”，仅 metadata_only 显示“仅元数据”。

### 坑与发现

- 窗口切换不等于卸载隐藏项目；关闭键监听必须跳过 inert 的隐藏区域，避免误关闭另一个项目。
- 正式 QA 首轮使用带点的 requestId 被接口拒绝；后续曾等待已经发出的页面加载事件，以及在打开 B 项目前等待其页面。这些均为 QA 代码错误，按原因修正，保留各轮失败现场，未增加生产重试或放宽验收。
- QA 调用真实 IPC 取消并记录结果，不要求 follow 发出只有 import 才提供的完成事件；主进程关闭仍走正常 Host 清理。

### 验证与边界

- Windows / Node 24.22.1：前端两份 TypeScript 配置通过，29 个测试文件 / 170 项通过，生产构建与 `git diff --check` 通过。
- 受控 Electron 原生鼠标/键盘验收：宽屏与实际 547px 内容宽度、A/B 状态隔离、快照更新/删除、空目录、各正文状态、早到错误/迟到确认/StrictMode 和关闭后监听清理通过。截图见本轮外部证据 `evidence/f71-final/`。
- 正式 Electron + preload/IPC + 正式 Host，隔离项目/数据库、0 模型与 Embedding 调用：目录进入、资料信息、A/B 切换保留、真实更新/删除、空目录、失败原因、8 次真实取消确认通过。现场 `evidence/f71-real/run-1793041104881/result.json`，Renderer errors 为空；之前失败目录全部保留。
- 正式窗口内容尺寸为 1264×735；547px 响应式证据来自受控 Electron，未修改生产窗口最小宽度。真实取消确认不等于直接测量 Host 内部全局订阅数量，受控监听清理由专门场景验证。
- 根完整检查、PR 与最终 head CI 另在收口记录补齐；未因此放行 F5.4 的真实 AUTH403 门禁。

### 下一步

本步骤经独立 PR 当前 head CI 后收口，再实施 F7.2 导入与整理。后端搜索及图谱状态是后续 F7.4 的依赖，不在此页面提前消费。

### 合入前复验

更新到master `3803d84`（含F14.3c）后，前端两份类型检查及构建通过；根完整178文件1112项通过，266.29秒。随后再次执行正式Electron/Host集成：`evidence/f71-real/run-1793041650782/result.json`，8次取消确认、errors为空，进程正常退出，0模型/Embedding调用。当前等待PR的最终head CI。

### PR 收口

[PR #116](https://github.com/likeWind221/Navo/pull/116) head `45177a3c8bc5a0589915a9e9c193515686c7afc5` 的 CI `40384020305` verify成功（3分47秒），2026-10-27已squash合入 `d8b70c4`。专用Git worktree和分支已清理；外部验收现场保留。F7.1完成，后续F7.2单独实施，F5.4仍未通过真实认证门禁。

清理边界：Git分支/worktree已移除，但 `D:/Program/Navo-f7.1` 的忽略依赖/构建目录仍在；自动审批审查以 blocked by policy 拒绝递归删除，因此保留并报告，未改用其他方式删除。

<a name="devlog-f7-2-operations"></a>

## F7.2 资料导入与整理

### 做了什么

- 资料库新增项目级操作状态所有者：导入流、文件夹创建 / 移动 / 删除、资料编辑 / 移动 / 替换 / 删除共享同一操作进度模型。
- 导入支持多文件与目录选择，逐项展示已保存 / 失败 / 取消及正文状态；流错误、完成、取消都有明确终态，操作中的项目关闭会取消活动订阅并清理。
- 文件夹支持新建、移动、非空目录先检查再递归确认删除；资料支持编辑名称 / 描述、移动位置、替换和删除，版本冲突保留当前草稿并展示最新事实。
- 编辑、移动、删除和确认改用原生 `showModal()` 页面弹窗；背景不可点击、Tab 留在当前层、Escape 只关闭最上层并恢复触发按钮焦点。
- 明确导入落点：文件进入资料库根目录，目录按内部相对路径导入，导入后可移动；不把“直接导入当前文件夹”写成已有能力。
- 操作列表限制最近四项，逐项结果与取消入口可读；资料和文件夹选择互斥，导航后清除旧目录选择。

### 关键决策

- 操作状态提升到 `ProjectWorkspace`，资料库关闭不丢失进行中的导入或整理；项目切换或关闭时统一取消并清理，不把生命周期交给单个面板。
- 早到事件按 subscription 暂存，导入回执到达后只取回属于本订阅的事件；并发导入不会互相清空待处理队列。
- 终态不可被后续迟到事件复活；部分成功由逐项失败 / 取消推导，不把部分成功写成整体失败。
- 编辑表单保存打开时的 `resourceId + expectedRevision + 原始字段`，外部更新后提交得到版本冲突，草稿保留；不自动覆盖外部修改。
- 操作按钮的可见性与可用性按操作类型区分；不能取消的短操作不展示取消入口，避免制造无效控制。

### 坑与发现

- F7.1 的资料库订阅监听数从 1 变为 2：操作事件监听是新增的独立生命周期，回归脚本已同步并重新通过。
- 文件夹与资料同时选中会让移动 / 删除弹窗指向错误目标；现在选择资料会清除文件夹选择，选择文件夹会清除资料选择，路径变化也会清除旧选择。
- 并发导入若在首个回执时清空全部 pending 事件，会丢掉另一导入的逐项结果；改为按 subscription 删除。
- 操作列表只在最新操作身份或状态变化时滚动，新增逐项结果不会触发；已把 items 数量加入滚动依赖。

### 验证

- 前端 `pnpm typecheck` 通过。
- 前端 30 个测试文件 / 173 项通过。
- `pnpm build` 通过。
- 受控 Electron QA（`pnpm qa:f72`）通过：真实鼠标点击导入文件 / 目录、取消、进度、文件夹移动、编辑冲突、移动、替换、删除、递归删除、项目隔离和窄屏。
- 正式 Electron + 正式 Host 零推理 QA（`pnpm qa:f72-real`）通过：IPC 选择器受控返回真实文件路径，Host 导入、文件夹创建 / 移动、编辑冲突、资料移动和递归删除均走真实 Bridge；未调用模型。
- F7.1 受控与真实 Electron QA 回归通过。
- 真实模型与 F7.3 / F7.4 不在本步骤范围。
- 受控现场 `%TEMP%/navo-f72-qa`；真实 Host 现场 `%TEMP%/navo-f72-real/run-1793071389347`。
- PR [#119](https://github.com/likeWind221/Navo/pull/119) head `9d0d17d` 的 CI `40444803829` 前两次在既有资源 / 持久化测试上出现 5 秒超时，第三次重跑 verify 通过；最终 head `18d5030`（仅文档）的 docs-only CI 通过，已 squash 合入 `730b253`。未修改测试超时、测试内容或生产代码来绕过。

### 下一步

F7.3 查看副本、拖拽与失败重处理；F5.4 的真实 Main 认证仍受 BUG-036 阻断，资料库能力不替代 Main 规划验收。

<a name="devlog-f5-4-main"></a>

## F5.4 Main 对话与项目状态跟随（带缺口合并）

### 做了什么

- 接通项目 Main 回合与 `project.follow` 的 Electron Bridge：ProjectController、preload 校验、项目事件转发和取消清理。
- ProjectRuntime 作为当前运行期间的项目状态所有者，处理早到事件、晚到回执、follow 失败重连、StrictMode 重入订阅和项目切换隔离。
- ProjectConversation 使用受控 Composer 和单一 history，项目标题 / 目标与消息共用滚动区；关闭项目只释放观察，重开可重新附着。
- 合并 master 时保留 F7.1 / F7.2 的资料库入口与项目级资料操作：`ProjectWorkspace` 同时接收 `api / resource / runtime`，`App` 与 `Detail` 透传两者。
- 受控 QA 覆盖双项目、预填 / 空目标、明确确认后两节点规划、切换 / 关闭重开、恢复、停止和 547px 窄屏。

### 关键决策

- Main 对话状态由 `ProjectRuntime` 持有，不复制聊天 reducer；Resource 操作仍由 F7.2 的项目级 owner 持有，两者生命周期分开。
- 项目事件与资源事件按各自 subscription 隔离；关闭面板只取消对应观察，不取消另一类操作。
- 合并 master 时以现有 F5.4 会话面板为主，叠加 F7.1 / F7.2 的资源按钮、资料库弹窗和操作 owner；不删除任一侧能力。

### 授权与边界

2026-10-27 用户明确允许在 BUG-036 未修复、真实 Main 未验收的情况下直接合并 PR #111。授权范围仅限本次合并：

- F5.4 在计划中保持 🔄，不标记完成。
- BUG-036 保持未勾选、未关闭。
- 后续仍须在新的隔离库完成预填与空目标两条真实 Main 路径；本次授权不构成后续豁免。
- 用户要求直接合并，因此未等待合并后 PR 当前 head CI 完成；合并前本地完整前端检查与受控 QA 已通过，真实模型未调用。

### 验证

- 合并 master 后前端 `pnpm typecheck` 通过。
- 前端 32 个测试文件 / 184 项通过。
- `pnpm build` 通过。
- 受控 Electron QA `status=passed`：5 个用户回合，547px 下 `scrollWidth=547`，无横向溢出。
- `git diff --check` 通过。
- 真实 Main 两回合未运行；真实模型和真实 Host 认证结果仍未验收。

### 后续

在干净出口与真实模型预算确认后，按 F5.4 完成标准跑预填 / 空目标两条路径；通过后把 F5.4 改为 ✅ 并关闭 BUG-036，再开始 F5.5。

### 2026-11-17 验收收口

用户选择 DeepSeek 完成统一 F5.4 验收，预填与空目标两条正式 Electron 路径均通过，本机完整检查及 PR #125 代码 head CI 通过。F5.4 已收口，下一步 F5.5 尚未开始。原 BUG-036 仅涉及订阅认证，继续未关闭；不再将该路径恢复作为本次 DeepSeek 收口的必要条件。预算改动、实际命令、失败与成功证据见 [190](Desktop.md#devlog-f5-4-deepseek)。

<a name="devlog-f5-4-deepseek"></a>

## F5.4 DeepSeek 验收与项目独立预算

日期：2026-11-17。

### 做了什么

- F5.4 验收按 Project ID 分别累计用户回合与模型步骤，两类额度均为每项目 100；第 100 步可继续，收到第 101 步开始事件后请求取消。
- 用户回合发送前按对应项目检查额度，停止场景计入第一个项目；受控失败场景也读取对应项目的计数。
- 证据中的 budget 改为项目 ID 到计数及上限的映射；按用户要求不新增模型身份记录。
- 真实验收只在子进程清空旧 LLM_* 配置，显式设置 DeepSeek 官方地址、Flash、thinking=true 和 8192 输出预算。密钥从用户明确指定的 Magpie 本地登记读取，不输出、不提交；没有修改 Magpie 或用户全局环境。

### 关键决策

- 模型步骤按 turn-event 中可信 projectId 归属，跨项目切换和关闭重开不清零；不同项目不共享额度。
- 用户回合与模型步骤分别计数，避免工具续接被误算为额外用户回合。
- 本次复用同一桌面验收流程与判据。单回合 120 秒、总时限 15 分钟保持既有设置。
- main.ts 原本超过 300 行，本次保留同一文件：它是单一 Electron 验收入口，预算直接观察其窗口事件，没有新增独立生产状态机；不为本次预算调整拆分无关 UI 驱动。

### 坑与发现

- 默认 shell Node 为 22；后端完整检查使用应用内 Node 24.22.1，PATH 首项为 Windows System32。桌面 Host 由 Electron 自带 Node 执行。
- DeepSeek 路径不依赖订阅刷新，验收通过不代表 BUG-036 的 ChatGPT 认证故障恢复。

### 验证结果与边界

- 前端 typecheck、build、32 文件 / 184 项测试通过。
- 受控 Electron 场景 passed：预填 / 空目标、规划、切换草稿、关闭重开、停止和窄屏通过；两项目计数分别为 3/3 和 2/2，额度各 100，viewport=scrollWidth=547。
- 后端 Node 24.22.1 typecheck 与 NAVO_TEST_MODE=all 完整 188 文件 / 1166 项测试通过，359.49 秒；日志 `%TEMP%/navo-f54-full.log`。
- 真实 DeepSeek Electron 首轮在 Host 启动 10 秒处失败，未到模型回合；同期独立探针返回 host-already-running。完整测试结束后串行复验通过，未修改生产启动时限，BUG-038 保持未关闭，见 [笔记](BugInvestigations.md#bugfix-bug-038-host-startup)。
- 串行真实验收证据 `%TEMP%/navo-f54-deepseek-20261117-serial-evidence/f5-4-real.json`：status=passed；预填与空目标均在明确确认前无路线，确认后各生成恰好两节点；草稿隔离、关闭重开、停止、547px 窄屏通过。项目一用户回合 3 / 模型步骤 3，项目二 2 / 4；宽屏截图已目视检查，显示真实 Main 回复及两座节点岛屿。
- 实际入口：前端目录 `NAVO_HOST_MODE=real pnpm qa:main`，隔离 NAVO_HOME；受控入口 `NAVO_HOST_MODE=controlled pnpm qa:main`。用户真实模型验收授权已明确；本次不重复要求订阅路径通过，不关闭 BUG-036。
- [PR #125](https://github.com/likeWind221/Navo/pull/125) 代码 head `72a9bca` 的 [CI 44009549265](https://github.com/likeWind221/Navo/actions/runs/44009549265) 通过（verify 3m51s，包含类型、常规与崩溃恢复检查）；F5.4 状态更新为完成。随后仅文档收口，合并仍等待最终 head CI。

### 下一步

按当前 PR head CI 门禁收口；后续下一步为 F5.5，本次不开始实施。

<a name="devlog-f5-5-prototype"></a>

## F5.5 路线展示：原型确认与正式接入

### 做了什么

- 仅新增 `frontend/f55.html`、`frontend/src/preview/f55/{main.tsx,model.ts,style.css}` 与 `frontend/scripts/demo/f55.mjs`。复用既有 Shell、Icon 和三维地图场景；未改正式入口、生产组件、后端或共享协议。
- 网页展示六种状态、必选/可选、节点目标、完成标准、前后依赖与可用操作信息；依赖列表可跳转节点。执行操作仅显示，不执行。
- 预览场景支持状态推进、增删节点、修改依赖、连接中断/恢复、清空和恢复；均为本地示例数据，不调用模型。

### 关键决策

先确认网页原型再正式接入。桌面并排展示地图与详情，窄屏详情置于地图下方；保留原浮空岛视觉。原型文件待正式实现提取复用内容后删除，既有预览文件不属于本次清理范围。

### 验证与发现

前端 typecheck 通过。浏览器实际检查：汇合节点显示三个前置；调整依赖后变为两个；状态推进、增加/移除选中节点、空态与恢复、断线提示与重新连接通过。547px 下 document.scrollWidth=innerWidth=547，canvasCount=1；1280px 桌面与547px窄屏均已目视检查。该证据只证明原型交互，不代表正式后端跟随或 F5.5 完成。

### 下一步与清理

用户于 2026-11-17 明确确认“可以的就这样吧”，按已授权范围接入正式项目。本节以上为原型阶段事实；以下为正式交付。原型入口和启动方式已删除失效。


### 正式接入做了什么

- `Workspace.tsx` 复用现有 ProjectRuntime 跟随快照，将 requirement 传入地图、NodeV1 原样交给节点详情，显示路线版本与完成/跳过数量；同时读取 followFailure，在地图上提示观察中断。
- `Node.tsx` 与 `node/style.module.css` 展示只读节点事实。前后依赖从当前 Roadmap edges 计算，点击关系使用原 openNode 导航。可用操作逐项读取 actions，不能从 idle 状态推断 run 权限；submitted 只显示待验收。
- `Map.tsx`、map/model、island 与样式统一六种状态文字/符号/颜色；optional 标签可见；scene 的工作节点定位兼容当前执行中与原预览进行中文字。沿用既有增删、航线、布局和资源释放机制。
- 主面板继续提供 Main 对话及资料库，正式 Node 面板用详情替换占位草稿。窄屏 Node 详情位于地图下方，Main 保留既有覆盖式对话，完整展开仍可用。
- 持久回归放在 `scripts/qa/roadmap.ts` 与 `roadmap/`，受控公开快照驱动正式 ProjectWorkspace 与 ProjectRuntime，不挂载生产默认入口；electron-vite 增加 QA 入口，Vite / React 插件保留外部依赖；两个 tsconfig 纳入新验收文件。

### 关键函数与边界

NodeDetails 从 node / roadmap 计算前后节点 ID 及 actions 中为真的操作，输出只读信息；Relations 将相关 ID 解析为当前节点标题/状态并调用 onOpen。没有运行、确认或复盘的后端请求。Map 的重新连接按钮只调用已有 Runtime.reconnect，不启动模型。状态标签在 map/model 中统一转换，公共协议/后端未修改。

Node.tsx 是独立只读节点视图边界（少于40行但拥有其样式与测试）；没有为了行数合并到工作区。既有 scene.ts 及 runtime.ts 的原状态所有权不变，本次不扩展其生命周期。

### 正式验证

- 前端 typecheck、build 与 33 文件 / 187 项测试通过。新增测试覆盖 idle 但 run=false、submitted 不等于完成、当前依赖标题及 follow 整份替换不自动发起回合。
- 正式组件 Electron QA 通过：六状态、必选/可选、3→2 前置变化、标题与状态变化、6→7 节点、删除选中回 Main、观察中断与重新连接、清空/恢复、同一 Canvas、无隐式 Agent Turn、547px 无横向溢出、窄屏详情排列于地图下方。证据 `%TEMP%/navo-f55-qa/{result.json,wide.png,narrow.png}`，截图已目视检查。
- F5.4 受控 Electron 原流程回归 passed，证据 `%TEMP%/navo-f55-f54-regression/f5-4-controlled.json`；Main 两项目确认/规划、隔离、关闭重开、停止与窄屏通过。
- 后端 Node 24.22.1 typecheck 与 NAVO_TEST_MODE=all 完整 188 文件 / 1166 项通过（355.17秒，日志 `%TEMP%/navo-f55-full.log`）；本次不重新调用付费模型，不把受控状态变化称为真实模型行为验证。F5.4 原 DeepSeek 真实验收仍为此前证据。

### 清理与下一步

已删除本次独立原型五个文件：`frontend/f55.html`、`frontend/scripts/demo/f55.mjs`、`frontend/src/preview/f55/{main.tsx,model.ts,style.css}`，生产构建没有原型引用；既有 preview/Project 保留。仅保留可复跑正式组件的 QA 夹具，不保留原型控制器/重复样式。下一步为 F5.6a 节点执行，未开始。本机完整检查已通过；[PR #126](https://github.com/likeWind221/Navo/pull/126) 代码 head `f076683` 的 [CI 44037466017](https://github.com/likeWind221/Navo/actions/runs/44037466017) 复跑通过，verify 3m50s（类型、常规与崩溃恢复）。首轮CI两项后端测试超时保留为 [BUG-040/041](BugInvestigations.md#bugfix-bug-040-041-ci-timeouts)，仅排查、未修复。F5.5已登记完成，最终仅文档提交仍等待当前head CI后合并。

#### 前次阻塞状态（历史）

代码head的成功不覆盖后续文档head失败：452477c的CI两轮未通过，最新7项后端测试超时（BUG-042）。当前F5.5恢复进行中，PR #126未合并；前端实现、本机187/1166与Electron结果仍有效。停止自动复跑，下一动作是后端测试/CI排查，不开始F5.6a；详见[192](BugInvestigations.md#bugfix-bug-040-041-ci-timeouts)。

### 2026-11-17 新版 CI 下收口

- 做了什么：保留工作区已有的 BUG-040 排查与用户搁置记录，同步 master 的 PR #127（89fb3fa），复用完整测试后对失败用例独立重试一次的 CI 策略；本轮只更新收口文档，不修改 F5.5 生产代码、后端或测试预算。
- 验证：Windows、Node 24.22.1、System32 优先；`pnpm typecheck` 与 `NAVO_TEST_MODE=all pnpm test --maxWorkers=4` 通过，188 文件 / 1166 项，366.46 秒，日志 `%TEMP%/navo-f55-close-full.log`。前端 typecheck / build / 33 文件 187 项通过；`pnpm exec electron out/main/roadmap.js` 与 `NAVO_HOST_MODE=controlled pnpm qa:main` 通过，证据 `%TEMP%/navo-f55-qa/result.json` 和 `%TEMP%/navo-f55-close-f54/f5-4-controlled.json`。
- CI：同步后的 head e8ba924 在 [44055348623](https://github.com/likeWind221/Navo/actions/runs/44055348623) 通过。常规首次 1156 通过 / 1 项 5 秒超时：`tests/integration/library/failure.spec.ts` 的 `keeps private and cross-project evidence out of a Node report while Main can review private project artifacts`；该项独立重试一次通过，崩溃恢复 3 项通过。首次失败与重试日志均在该运行保留。最终文档 head 同样须通过 CI 后才合并。
- 关键决策与边界：沿用用户已选择的新版 CI 门禁，BUG-040/041/042 保持未关闭；本轮没有定位或修复间歇超时，没有重复真实模型验收。已有公开快照和 Electron 交互验收仍是 F5.5 的证据，执行、确认、返工入口归 F5.6。
- 最终交接：F5.5 实现与验证完成，按 PR #126 串行收口；当前下一步 F5.6a，未开始。原代码导读已交付，本轮为 CI / 文档收尾；不新增公共契约。

<a name="devlog-f5-6a-node"></a>

## F5.6a Node 对话与执行

### 做了什么

- 项目运行时现在按 `main` 与 `node:<id>` 分别保存对话、草稿、活动请求和取消状态。切换 Main / Node、关闭后重新打开节点不会把内容串到其他目标，也不会因界面切换取消正在执行的节点回合。
- Node 工作页接入正式节点详情和对话区。输入与发送只在该节点快照的 `actions.run` 为真时开放；锁定、已交作业、执行中等状态显示对应说明，忙碌回合仍可停止。
- 节点回合通过既有 `project.turn.v1` 的 `{ kind: "node", nodeId }` 目标发送；`project.follow.v1` 继续由项目运行时统一持有，节点状态变化直接刷新地图与详情。
- 新增受控 Electron QA，覆盖 Main 规划生成两个节点、Main / Node 草稿隔离、节点执行状态变化、切换不取消、只停止节点、锁定输入、无隐式回合和 547px 无横向溢出。

### 关键决策

- 项目级详情与 follow 留在 `ProjectRuntime`，目标级回合状态拆到 `runtime/turns.ts`。这样 follow 仍只有一份项目订阅，而回合路由、草稿和取消按目标所有权管理。
- `project.turn.v1` 启动确认前可能先到达事件或错误。事件按 `requestId` 归属；错误在确认前按项目内唯一待确认目标绑定，多个待确认目标时暂存到操作号，确认后只应用到对应目标。
- 节点界面只消费后端快照的 `actions.run`，不根据 `idle` 或前端状态推导执行权限。跟随事件、节点解锁和切换都不会触发回合。
- 本次未修改后端、RPC、共享契约、Electron IPC 或 preload；受控 Host 只用于前端验收，不调用真实模型。

### 坑与发现

- 原先的 `ProjectRuntime` 把 Main 对话和项目详情放在同一个状态容器里，无法安全承载多个 Node 的独立回合；拆出 `ProjectTurns` 后，迟到事件、确认前错误和切目标取消都有独立归属。
- 首次 QA 在窄屏等待条件上耗尽了测试窗口时间；改为记录实际 renderer 宽度并同时断言 `innerWidth <= 547` 与 `scrollWidth <= viewport`，最终实测为 547 / 547。产品代码未因此修改。
- `frontend/scripts/qa/node.ts` 保持单条线性验收流程，包含本地选择器、等待和截图 helper。它只服务本次证据，未抽成通用 QA 框架；单文件超过通常阈值是因为流程、断言与证据必须按执行顺序集中审查。

### 验证结果与边界

- 前端：`pnpm --dir frontend typecheck`、`pnpm --dir frontend test`（33 文件 / 192 项）、`pnpm --dir frontend build` 通过。
- 受控 Electron：`pnpm --dir frontend qa:node` 通过，证据为 `%TEMP%/navo-f56a-qa/f5-6a-node.json`、`f5-6a-node-wide.png`、`f5-6a-node-narrow.png`；记录 4 个受控回合、0 次模型调用。
- 回归：`NAVO_HOST_MODE=controlled pnpm --dir frontend qa:main` 通过，证据为 `%TEMP%/navo-f54-evidence-1794915664289/f5-4-controlled.json`。
- 后端：Node 24.22.1、System32 优先，`pnpm typecheck` 与 `NAVO_TEST_MODE=all pnpm test --maxWorkers=4` 通过，188 文件 / 1166 项，328.30 秒；日志 `%TEMP%/navo-f56a-full.log`。
- 未验证真实模型节点行为，也未执行节点作业提交、人工确认、返工、跳过或 Main 复盘；这些属于 F5.6b。当前运行期间的界面保留不等于跨重启历史恢复。

### 下一步

- F5.6b：展示作业摘要、产物、逐条自查、未完成事项和返工意见，接入确认 / 返工 / 跳过 / Main 复盘操作，并保持版本冲突与待复盘状态的公开事实。
