# 工程治理与迁移

[文档入口](../README.md) · [当前待办](../Plan.md)

- [纯 HTTP 与统一工作区迁移](#http-workspace-refactor)

- [模块分文件架构审核](#module-file-architecture-review)
- [20：开发文档整理（2026-10-15）](#devlog-docs-reorganization)
- [源码目录与命名整理方案（已实施）](#structure-plan)
- [源码目录与命名重构实施记录](#devlog-structure)
- [计划功能性描述重写与 F3.2 拆分](#devlog-plan-functional-rewrite)
- [Navo 品牌迁移记录](#devlog-navo-brand-migration)
- [60：CI 与 PR 流程接入](#devlog-ci-pr-flow)
- [Main 和 Node 文件系统工具](#devlog-project-file-tools)

<a name="http-workspace-refactor"></a>

## 纯 HTTP 与统一工作区迁移

浏览器和 Electron 加载同一 React 应用。Host 按会话、项目、运行及资料注册 `/api/v1` 路由。普通回合、命令和资料导入的 HTTP 流断开后结束对应工作。Node 使用可查询的运行 ID，观察断开与主动取消各有语义。

迁移时复用原有的领域服务、SQLite 数据和工作区路径。HTTP 数据契约与事件校验归入 `shared/http/`。资料的资产生命周期、目录、正文和索引各自归位，SQL 按资料、会话和项目分组。项目的会话、存储和审核实现紧邻各自入口。

两端共用绝对路径选择弹窗。项目创建、导入和替换需要经过本机同源入口，独立 Bearer API 保留受授权的查询和运行。Electron 启动的 Host 由该实例负责关闭，后打开的窗口可以附着已运行的本机工作区。

移除旧 RPC 注册与流帧、stdio 业务传输、preload 业务桥和引用这些入口的专项 QA。替代验证入口是 `pnpm -C frontend qa:http`。资料排序的走查从用户搜索或 Agent 搜索工具进入共用检索，参照检索测试。文件路径交互的走查从共用工作区进入路径选择弹窗，参照工作区客户端测试和构建后 QA。

本机用 Node 24 复验了 Chrome 普通会话和 Electron 共用界面中的普通会话、项目路径选择及资料导入与检索。Electron 的 Node 会话在刷新后接回同一运行并成功取消。用 `bba5dc9` 创建的 SQLite 及工作区夹具打开项目、节点、会话和已索引资料，验证新写入的会话及取消后的运行在重启后仍可读取。双启动验证使用独立用户目录，第二个启动器加载同一个地址，发起服务的进程继续执行。

D7 和 D8 恢复测试使用 2 MiB 的单段资料。正文分片改用有界的前向和后向扫描，保留 UTF-16 偏移和分片规则。与 `bba5dc9` 对照了 256 组 Markdown、纯文本和 Unicode 输入，分片输出一致。

Node 24 本机验证通过。后端常规测试 1,196 项，完整崩溃恢复测试 9 项，前端测试 156 项。根包与前端类型检查和构建通过。构建后的 `qa:http` 在 Electron 测试窗口通过页面发送普通会话并创建项目，通过同源 API 验证资料导入、读取和搜索。测试使用隔离的 Host 用户目录，运行流程使用 Mock 模型。

### F18 Playwright 双端验收

使用 Node 24，从仓库根目录执行以下命令。验收从独立 Chromium 和实际 Electron 应用入口运行同一套场景。两端分别使用临时 Host 用户目录、项目目录和回环端口，模型按固定脚本生成路线和提交作业。

```powershell
pnpm -C frontend exec playwright install chromium
pnpm -C frontend build
pnpm -C frontend qa:f18
```

本机 Web 与 Electron 各一项通过。两端都从界面发送普通会话、选择目录创建项目、用 Main 创建路线、让 Node 引用资料提交作业、人工确认并解锁后继节点。资料文件从界面导入，索引完成后用 HTTP 搜索校验关键词。刷新后原运行的部分输出可见，界面停止请求指向原运行编号。关闭 Host 时另一运行仍在执行，重启后可读回两次运行的取消终态、验收理由和资料状态。

报告写入 `frontend/qa-output/f18/results.json`，失败时保留 Playwright trace。资料搜索界面由 F7.4 承接，本次使用测试模型验证工作区行为。

PR #132 合并前在 Windows、Node 24.23.0 的隔离快照复验。前后端类型检查、前端构建、前端 156 项、Playwright 双端 2 项、后端常规 1,197 项和完整崩溃恢复 9 项均通过。Host 进程测试使用隔离的用户目录锁。

首轮 CI 的 Windows 临时目录使用短路径，Host 返回规范化长路径，项目创建测试因比较原始字符串而失败。断言改为比较 `realpath` 后的目录，使用临时目录别名按原测试入口复跑，两项通过。其余三个 CI 超时用例在现有单项重试中通过。

### 后端模块入口

15 个模块将主要服务或编排实现移到模块根部的 `index.ts`。资料向量构建移到 `resource/index/processor.ts`，资料入口集中保留资源发布、读取、更新、删除和启动恢复的协调逻辑。资产操作、正文、索引和检索已经由各自实现负责，本次迁移保留资料入口的完整职责。根目录 `pnpm dev` 指向实际启动的 HTTP Host。模块入口和按功能查找的路径见 [代码地图](../CodeMap.md#后端入口)。

<a name="module-file-architecture-review"></a>

## 模块分文件架构审核

> 历史快照：本审核写于源码目录重构前后，所述文件与粒度只反映当时状态；当前目录结构以 [23](Engineering.md#structure-plan)、[24](Engineering.md#devlog-structure) 及代码为准。

**审核基线：** 当前目录重构后的工作区。  
**范围：** src、rpc、frontend/src、frontend/shared、frontend/electron；不含第三方依赖与构建产物。

### 1. 当前结论

采用用户确认的“目录表达归属、单词文件名表达职责”。模块顶层契约或入口与同名子目录配合；现有领域、状态、安全边界不因行数机械合并。完整原路径映射见 [目录整理方案](Engineering.md#structure-plan)。

### 2. 模块分工

| 模块 | 当前结构与保留理由 |
|---|---|
| src/brand | ids.ts 内聚管理标识，不按 ID 类型拆分 |
| src/session | types.ts 负责事件协议，store.ts 负责事实提交与投影 |
| src/agent | runtime/inbox/request/response/result/limits 保留各自流程与状态职责 |
| src/llm | 公共 adapter/types/service 与 accumulator/collect 分离；adapters/qwen.ts 保留厂商配置与 HTTP 生命周期；protocols/completions 与 protocols/responses 各自转换请求与事件，共用 protocols/sse.ts 解帧；Responses item/replay 封装原生项状态与回传校验，通用聚合与 Session 保存不透明回传，Mock 独立 |
| src/host | main.ts 进程入口，config.ts 配置，stdio.ts 传输，turn.ts 处理业务，turn/mock.ts 提供测试场景 |
| src/node | model/events/projector/store/profile/tools/plugin 保持领域边界；session.ts 拥有 NodeSession 服务 |
| src/tools | schema.ts 与 service.ts 分别负责参数边界和注册执行，plugin.ts 为组合根；testing.ts 不进入默认生产装配 |
| search | 安全校验、执行和 Adapter 分层保留；Exa 响应读取归入 adapters/exa/response.ts |
| fetch | http.ts 组合 http/response.ts；output.ts 组合 output/html.ts；policy.ts 仍由 Core 校验与 HTTP 共用，network.ts 保留 DNS/NAT64/固定连接安全边界 |
| file | types.ts 管理文件 Schema、请求／结果与预算；errors.ts 管理局部可抛错误，尚未引入 IO 实现 |
| rpc/stream | stream.ts 为公共类型；client/server/router/queue/validation 各有所有者，Client 持有队列，Server 持有活动任务与取消器 |
| rpc/content | content.ts 定义事件，content/validation.ts 校验字段，content/stream.ts 管理事件顺序与身份 |
| rpc/failure | failure.ts 管理可展示错误类型和校验；与 errors.ts 可抛异常分开，Notification 不依赖助手模块 |
| frontend/shared | agent.ts 为浏览器安全公共类型，agent/validation、errors、channels 为契约支撑；三端直接引用，不依赖 Renderer 内部模块 |
| frontend/electron | main/preload 保留安全入口；preload/agent、ipc/agent/controller、host/process 各自拥有桥接／活动请求／子进程状态 |
| frontend/src/workspace | Shell/Chat 为入口；chat 下的 Composer/List 与 conversation reducer/Hook 分工明确，style.module.css 保留共用布局和断点 |

### 3. 文件粒度复核

rpc 原聚合文件已按独立生命周期拆分；新的 stream.ts、stream/validation.ts、shared/agent/errors.ts 即使较短也代表稳定协议或错误边界，不通过转发层凑目录。Fetch network.ts 与 Tools schema/service 仍接近 250–300 行，分别承担安全校验与注册执行职责，本轮不混入算法重构。没有新增只做 re-export 的目录 index.ts；仅维护既有 rpc/index.ts 包级出口。

### 4. 测试与后续边界

根 tests 按领域组织，RPC 采用模块内测试与独立集成测试，前端 shared 测试纳入 Vitest 和两套 TypeScript 配置。现有命令契约本次保持兼容；Notification 优先的功能收敛应另行记录，不能把删除方法混进纯结构修改。持久化、重连、通用订阅和新 UI 都未因目录重构提前实现。

验证结果与实际迁移细节见 [实施记录](Engineering.md#devlog-structure)。

<a name="devlog-docs-reorganization"></a>

## 20：开发文档整理（2026-10-15）

### 做了什么

Phase 10 收口后整理 `_docs/`，纯文档变更，不涉及代码。下文“整理前编号”指本次整理开始时的编号。

- **命名规范化**：

  | 原路径 | 新路径 |
  |---|---|
  | `01-deepseek-harness-单对话核心与最小-agent-闭环设计.md` | `01-harness-design.md` |
  | `02-阶段-0-工程骨架开发记录.md` | `02-devlog-phase-0-scaffold.md` |
  | `23-structure.md` | `23-structure-plan.md` |
  | `24-structure.md` | `24-devlog-structure.md` |
  | `codex-reviews/`（10 份报告） | `30-codex-reviews-archive.md` |

- **合并碎片文档**（保留一篇的编号，正文开头注明整理前编号）：
  - 30 命令调度设计 → 并入 31（F3.2.3）；
  - 58 F5.2 接入核对 → 并入 77（F5.2，现为 75）；
  - 69 F10 初始规划 → 并入 80 文末附录（F10.0，现为 78）；
  - 96 F10.2a 方案、97 F10.2a 实现 → 并入 95（F10.2，现为 93）。
- **新增**：19 收纳原 `backend-plan.md` 第 12 节“桌面工具可用性排查”；20 为本记录。两者与 30 号归档占用整理前已空出的 19、20 号和合并后空出的 30 号。
- **编号重排**：合并空出的 58、69、96、97 由后续文档依次前移补齐，整理后编号 00–99 连续；全部引用链接、以编号为文字的链接标签和文档标题中的编号同步改写。对照表见下文。
- **计划文档**：
  - `backend-plan.md`：已完成的 Phase 0–8、F9、F10、M1 压缩为“功能目标 + 记录链接”，保留用户免除真实验收的事实；Node 状态约定与“只有工作节点”并入核心契约；M1 提为正式一节；“当前下一步”只保留 F11.0 与未关闭 Bug；Resource 访问级别同步为 `public`。
  - `frontend-plan.md`：F10.1–F10.3 交接合并为一条，“当前下一步”只保留 F5.4 与待接入的后端交付，源码目录整理移入“工程维护记录”。
  - `bug-plan.md`：勾选列表与明细表按 ID 排序，日期段落移入“处理时间线”，修复 BUG-006 行内换行导致的表格断裂。
- **索引**：`index.md` 按“产品与计划 → 后端 Phase 0–8 → Phase 9 → Phase 10 → M1 → Bug → 前端 → 工程治理 → 调研与归档”重排，节内按编号正序。
- **治理规则**：AGENTS.md 文档编号规则明确为“删除或合并后后续编号前移、同步改写引用”；`.gitignore` 删除已失效的 `codex-reviews` 规则；16 号文档标注为历史快照。

### 编号对照

整理前编号未列出的文档编号不变。

| 整理前 | 整理后 | 当前文件 |
|---|---|---|
| `59` | `58` | `58-devlog-f9.3-roadmap.md` |
| `60` | `59` | `59-devlog-f9.4-agent-profile-binding.md` |
| `61` | `60` | `60-devlog-ci-pr-flow.md` |
| `62` | `61` | `61-devlog-f9.5-main-agent-planning.md` |
| `63` | `62` | `62-devlog-f9.6-workspace-resource-handoff.md` |
| `64` | `63` | `63-devlog-f9.7a-project-runtime-core.md` |
| `65` | `64` | `64-devlog-f9.7b-human-control.md` |
| `66` | `65` | `65-devlog-f9.7c-runtime-recovery.md` |
| `67` | `66` | `66-devlog-f9.8-longterm-acceptance.md` |
| `68` | `67` | `67-devlog-bug-tracking.md` |
| `70` | `68` | `68-bugfix-bug-001-004-longterm.md` |
| `71` | `69` | `69-interview-longterm-bugs.md` |
| `72` | `70` | `70-devlog-resource-access-rename.md` |
| `73` | `71` | `71-devlog-f9.9a-project-query.md` |
| `74` | `72` | `72-devlog-f9.9b-human-control.md` |
| `75` | `73` | `73-devlog-f9.9c-project-follow.md` |
| `76` | `74` | `74-devlog-f9.10-goal-confirm.md` |
| `77` | `75` | `75-devlog-f5-2-project-entry.md` |
| `78` | `76` | `76-bugfix-bug-005-unknown-tool.md` |
| `79` | `77` | `77-bugfix-bug-006-malformed-tool-name.md` |
| `80` | `78` | `78-devlog-f10-0-design.md` |
| `81` | `79` | `79-devlog-f10-1a-project-persist.md` |
| `82` | `80` | `80-bugfix-bug-008-shell-cancel.md` |
| `83` | `81` | `81-devlog-f10-1b-roadmap-persist.md` |
| `84` | `82` | `82-devlog-f10-1c-mailbox-resource-persist.md` |
| `85` | `83` | `83-devlog-chatgpt-provider-research.md` |
| `86` | `84` | `84-devlog-model-protocol-design.md` |
| `87` | `85` | `85-devlog-m1-1-protocols.md` |
| `88` | `86` | `86-devlog-m1-2-responses.md` |
| `89` | `87` | `87-devlog-f10-1d-recovery-isolation.md` |
| `90` | `88` | `88-devlog-f5-project-plan.md` |
| `91` | `89` | `89-devlog-m1-3-chatgpt-auth.md` |
| `92` | `90` | `90-devlog-f5-3-workspace.md` |
| `93` | `91` | `91-devlog-m1-4-openai.md` |
| `94` | `92` | `92-bugfix-bug-009-namespace.md` |
| `95` | `93` | `93-devlog-f10-2-session.md` |
| `98` | `94` | `94-devlog-f10-3-interruption.md` |
| `99` | `95` | `95-bugfix-bug-010-roadmap-schema.md` |
| `100` | `96` | `96-devlog-f10-4a-done-signal.md` |
| `101` | `97` | `97-devlog-f10-4b-main-review.md` |
| `102` | `98` | `98-devlog-f10-5-rework-loop.md` |
| `103` | `99` | `99-bugfix-bug-011-restart-order.md` |

### 关键决策

- **重排编号**：曾考虑“编号不变、空号复用”以避免大批改名，用户最终决定重排，保持编号连续并与原规则一致。代价是 Git 历史、PR 描述和对话中的旧编号与旧路径失效，需借助上方对照表查找。
- **已占用的 19、20、30 不再移动**：它们填补的是重排前已存在的空号，移动会让 21 号之后几乎所有文档再改一次编号。
- **合并文档中的“原 N”**：合并文档正文里的“原 30 / 58 / 69 / 96 / 97”是整理前编号，用于说明来源，不随重排改写。
- **只做组织调整**：合并文档逐段原样保留，只降级标题层级并把指向旧文件的链接改为“本文第 N 节”；计划压缩时删去的完成标准细节仍可在对应开发记录和 Git 历史中查到。

### 坑与发现

- 原 `index.md` 中 F10.2–F10.5、BUG-009/010/011 与 M1.3/M1.4 都错放在“研究与自动审查”一节，按阶段查找时会漏掉。
- `bug-plan.md` 的 BUG-006 行含真实换行符，Markdown 表格在该行断开。
- 正文里不带链接的编号引用无法自动改写；本次检出 57 号记录中的“62 号记录”已改为链接，其余数字核对为测试数量等非文档编号。

### 下一步

新文档按 AGENTS.md 取已有最大编号加一，当前下一个编号为 100。

<a name="structure-plan"></a>

## 源码目录与命名整理方案（已实施）

状态：源码目录与命名重构已实施，见 [实施记录](Engineering.md#devlog-structure)。下文保留审查时的原路径映射；Command 功能范围收敛仍为独立后续事项。

### 扫描结论

扫描 src、rpc、frontend/src、frontend/electron 共 117 个 TypeScript/TSX/CSS 文件（含源码旁测试及 rpc 测试配置），其中 31 个文件名包含连字符；另外检查根 tests、scripts、前端 QA 脚本、构建入口、测试发现规则与静态导入关系。

主要集中点是 Qwen、Host、RPC 内容事件与桌面桥接。Agent、Session、Tools 和 Node 的现有顶层模块多数已经使用清晰单词，无需整体重命名。rpc/stream-rpc.ts 为 325 行，内部有独立 Client、Server 和队列状态，可按所有者拆分；Fetch network.ts 为 291 行且涉及地址校验、DNS/NAT64 和固定连接，本次保留其安全边界，不因行数机械拆开。

### 命名规则

1. 手写源码、测试及脚本的业务文件名不使用连字符组合词；用目录说明所属模块，用文件名说明角色。
2. 普通 TypeScript 文件用小写单词，如 types、validation、stream、process、request；React 组件文件用单词 PascalCase，如 Chat、Shell、List、Composer。
3. 模块顶层入口／契约保留在父目录，同名小写目录收纳其内部实现，例如 content.ts + content/、qwen.ts + qwen/、Chat.tsx + chat/。
4. 只有一个实现文件的模块不强制创建子目录；已内聚的 types/service/store/plugin/errors 等保留现状。目录不是为了给每个函数建一层。
5. 文件与导出符号分别管理：本轮优先保持函数、类型、React 组件及 RPC 方法的导出名称，避免把路径重构扩大为 API 改名；例如 List.tsx 可以继续导出 MessageList。
6. .spec.ts、.module.css、.d.ts 是工具约定的后缀，不算多词业务名称；electron.vite.config.ts、tsconfig.node.json 等配置文件保持工具识别名称。
7. 不新建只做 re-export 的目录 index.ts。rpc/index.ts 是已有包级公共出口，继续维护；src/index.ts 是实际程序入口，继续保留。
8. 本次针对源码命名；既有编号 Markdown 文档、第三方项目、依赖、历史 QA 产物和锁文件不统一重命名。CLAUDE.md 中仍举 session-service.ts 等例子，实施时同步改为目录限定命名，保留“文件角色要明确”的原则。

### 后端目标结构

```text
src/
├─ app.ts
├─ index.ts
├─ agent/                    现有 types/runtime/inbox/request/response/result/limits 保留
├─ brand/ids.ts
├─ session/                  现有 types/store 保留
├─ node/                     现有领域边界保留
│  ├─ session.ts             NodeSessionService，替代 session-service.ts
│  └─ ...                    model/events/store/projector/profile/tools/plugin/errors
├─ host/
│  ├─ main.ts                真实 Host 进程入口
│  ├─ config.ts
│  ├─ stdio.ts               服务端标准输入输出传输
│  ├─ turn.ts                Turn Handler
│  └─ turn/mock.ts           Mock Handler 与场景配置
├─ llm/
│  ├─ adapter.ts             公共适配接口，虽短但边界独立
│  ├─ adapters/
│  │  ├─ mock.ts
│  │  ├─ qwen.ts             Qwen 适配器入口
│  │  └─ qwen/
│  │     ├─ request.ts       请求序列化
│  │     └─ sse.ts           SSE 解析与增量翻译
│  └─ ...                    types/service/errors/assembler/collect 保留
└─ tools/
   ├─ ...                    types/service/schema/plugin/errors/testing 保留
   └─ builtins/
      ├─ file/               当前 types/errors 保留，不预建未来能力
      ├─ search/
      │  ├─ ...              types/tool/execution/validation/errors 保留
      │  └─ adapters/
      │     ├─ mock.ts
      │     ├─ exa.ts
      │     └─ exa/response.ts
      └─ fetch/
         ├─ http.ts
         ├─ http/response.ts  只由 HTTP 实现消费的响应读取
         ├─ output.ts
         ├─ output/
         │  ├─ html.ts
         │  └─ gfm.d.ts
         └─ ...              core/types/tool/validation/errors/policy/network/mock 保留
```

Fetch policy.ts 同时被请求校验和 HTTP 重定向使用，不放入 http/；network.ts 保持独立边界。tools/testing.ts 现为独立测试插件且未进入默认生产装配，本轮不额外改变其使用约定。上述判断来自导入关系，不仅是相同文件名前缀。

#### 后端路径映射

| 当前路径 | 目标路径 |
|---|---|
| `src/host/kernel-host.ts` | `src/host/main.ts` |
| `src/host/agent-turn-handler.ts` | `src/host/turn.ts` |
| `src/host/mock-agent-turn.ts` | `src/host/turn/mock.ts` |
| `src/host/stdio-transport.ts` | `src/host/stdio.ts` |
| `src/llm/qwen-chat-adapter.ts` | `src/llm/adapters/qwen.ts` |
| `src/llm/qwen-sse.ts` | `src/llm/adapters/qwen/sse.ts` |
| `src/llm/qwen-wire.ts` | `src/llm/adapters/qwen/request.ts` |
| `src/llm/mock.ts` | `src/llm/adapters/mock.ts` |
| `src/node/session-service.ts` | `src/node/session.ts` |
| `src/tools/builtins/search/adapters/exa-response.ts` | `src/tools/builtins/search/adapters/exa/response.ts` |
| `src/tools/builtins/fetch/response.ts` | `src/tools/builtins/fetch/http/response.ts` |
| `src/tools/builtins/fetch/format.ts` | `src/tools/builtins/fetch/output.ts` |
| `src/tools/builtins/fetch/html.ts` | `src/tools/builtins/fetch/output/html.ts` |
| `src/tools/builtins/fetch/gfm.d.ts` | `src/tools/builtins/fetch/output/gfm.d.ts` |

### RPC 目标结构

```text
rpc/
├─ index.ts
├─ protocol.ts
├─ validation.ts
├─ errors.ts
├─ ndjson.ts
├─ stream.ts                 传输接口、流选项和 Handler 类型
├─ stream/
│  ├─ client.ts              Client 请求表与消费循环
│  ├─ server.ts              Server 活动任务与取消清理
│  ├─ router.ts              方法注册及查找
│  ├─ queue.ts               Client 内部队列对象边界
│  ├─ validation.ts          输出校验器创建
│  └─ tests/stream.spec.ts    传输生命周期测试
├─ agent.ts                  F2 兼容契约，暂不为目录对称拆分
├─ content.ts                助手事件类型与限制
├─ content/
│  ├─ validation.ts
│  ├─ stream.ts
│  └─ tests/content.spec.ts
├─ failure.ts                DisplayFailure 类型、限制及校验
├─ notification.ts           通知契约与当前校验，暂不机械拆开 43 行文件
├─ notification/
│  └─ tests/notification.spec.ts
└─ tests/
   ├─ protocol.spec.ts
   └─ integration.spec.ts    新旧业务方法接入 RPC 的测试
```

notification.ts 当前类型与校验紧密且很小，可以先保留为模块顶层实现文件；实际出现独立订阅状态机时，再在 notification/ 内增加相应文件。本次不预建 notification/stream.ts 或通知订阅功能。

#### RPC 路径与拆分映射

| 当前路径 | 目标路径 |
|---|---|
| `rpc/content-validation.ts` | `rpc/content/validation.ts` |
| `rpc/content-stream.ts` | `rpc/content/stream.ts` |
| `rpc/tests/content.spec.ts` | `rpc/content/tests/content.spec.ts` |

| 当前内容 | 目标位置 | 拆分原则 |
|---|---|---|
| stream-rpc.ts 的传输接口、选项、Handler 类型 | stream.ts | 顶层公共契约 |
| StreamRpcClient | stream/client.ts | Client 自己拥有活动流及消费循环 |
| StreamRpcServer | stream/server.ts | Server 自己拥有 AbortController 与任务清理 |
| StreamRpcRouter、RegisteredMethod | stream/router.ts | 注册项类型由注册表模块拥有 |
| AsyncQueue | stream/queue.ts | Client 私有消费队列；Server 不额外依赖它 |
| createOutputValidator | stream/validation.ts | Client/Server 共用的已校验输入绑定 |
| failure 辅助函数 | stream/server.ts | 单一消费者，就地保留 |
| stream-rpc.spec.ts 的通用流测试及 Channel/transport fixture | stream/tests/stream.spec.ts 与 tests/helpers/transport.ts | 共享 fixture 仅供测试，不进入生产 |
| stream-rpc.spec.ts 的业务集成测试 | tests/integration.spec.ts | 跨模块验证独立保留 |
| content.ts 的 DisplayFailure 及 content-validation.ts 的 parseDisplayFailure | failure.ts | 同一个安全展示错误契约，解除通知对助手内容模块的依赖 |
| notification.ts 的公共通知测试 | notification/tests/notification.spec.ts | 从现有 command.spec.ts 提取通知相关断言，保留覆盖 |

上表路径相对 rpc/。stream/queue.ts 只被 Client 使用，按独立队列生命周期保留，不伪装为全局工具层；stream.ts 不转发子模块，包级出口从具体文件导出。

Command 范围单独处理：当前 command.ts、tests/command.spec.ts 和包级导出仍真实存在，但用户已要求先只做 Notification。源码改名阶段先保留它们并维持全部现有测试；下一次明确的范围收敛再移除命令入口与命令状态机，将通知测试迁入 notification/，调整集成断言与 F3 计划。不能把删除业务方法伪装成纯路径重构，也不能在删除命令后继续声称通知已有实际传输出口。上面的目标树表示范围收敛后的主结构；过渡期间额外保留 command.ts 和 tests/command.spec.ts。

### 前端目标结构

```text
frontend/
├─ shared/
│  ├─ agent.ts                DesktopAgentApi/输入输出类型
│  └─ agent/
│     ├─ validation.ts
│     ├─ errors.ts            IPC 可抛出错误
│     ├─ channels.ts          固定 IPC 通道
│     └─ tests/validation.spec.ts
├─ electron/
│  ├─ main.ts
│  ├─ preload.ts
│  ├─ preload/
│  │  ├─ agent.ts
│  │  └─ tests/agent.spec.ts
│  ├─ host/
│  │  ├─ process.ts
│  │  ├─ process/
│  │  │  ├─ stderr.ts
│  │  │  ├─ stdio.ts
│  │  │  └─ tests/stderr.spec.ts
│  │  ├─ launch.ts
│  │  └─ tests/               process.spec.ts、launch.spec.ts
│  └─ ipc/
│     ├─ agent.ts
│     └─ agent/
│        ├─ controller.ts
│        └─ tests/controller.spec.ts
├─ src/
│  ├─ App.tsx
│  ├─ main.tsx
│  ├─ env.d.ts
│  ├─ styles.css
│  ├─ styles/tokens.css
│  ├─ ui/Icon.tsx
│  ├─ preview/                Sample.tsx、Sample.module.css
│  └─ workspace/
│     ├─ Shell.tsx
│     ├─ Chat.tsx
│     ├─ style.module.css     当前四个组件共享的 CSS，先保持原作用域
│     └─ chat/
│        ├─ Composer.tsx
│        ├─ List.tsx
│        ├─ conversation.ts   会话类型和纯 reducer
│        ├─ conversation/
│        │  ├─ hook.ts        React 订阅、互斥与清理
│        │  └─ tests/state.spec.ts
│        └─ tests/           Composer.spec.tsx、List.spec.tsx
└─ scripts/qa/                static.cjs、chat.ts
```

当前 Main、Preload 和 Renderer 都依赖 src/agent/desktop-agent-contract.ts，因此它是跨进程的桌面共享契约，应迁到 shared/，不继续伪装成 Renderer 内部模块。shared/ 仅依赖公共 rpc 和浏览器可用基础类型，禁止导入 Electron、Node 或后端私有实现。现有 DesktopAgentCommandError 表示 IPC 调用拒绝，不是斜杠命令实现；不能因为暂缓 Command 功能就把它删除。

将 contract 拆为 shared/agent.ts（公开类型）、shared/agent/validation.ts（字段校验）和 shared/agent/errors.ts（可抛出错误），是按跨进程契约与错误职责拆分；不是每个函数一个文件。Renderer env.d.ts 和 Main/Preload 的导入同步更新。

#### 前端路径映射

| 当前路径 | 目标路径 |
|---|---|
| `frontend/electron/preload-agent-api.ts` | `frontend/electron/preload/agent.ts` |
| `frontend/electron/preload-agent-api.spec.ts` | `frontend/electron/preload/tests/agent.spec.ts` |
| `frontend/electron/host/kernel-host-process.ts` | `frontend/electron/host/process.ts` |
| `frontend/electron/host/kernel-host-process.spec.ts` | `frontend/electron/host/tests/process.spec.ts` |
| `frontend/electron/host/host-stderr-monitor.ts` | `frontend/electron/host/process/stderr.ts` |
| `frontend/electron/host/host-stderr-monitor.spec.ts` | `frontend/electron/host/process/tests/stderr.spec.ts` |
| `frontend/electron/host/stdio-client-transport.ts` | `frontend/electron/host/process/stdio.ts` |
| `frontend/electron/host/launch-config.ts` | `frontend/electron/host/launch.ts` |
| `frontend/electron/host/launch-config.spec.ts` | `frontend/electron/host/tests/launch.spec.ts` |
| `frontend/electron/ipc/agent-turn-ipc.ts` | `frontend/electron/ipc/agent.ts` |
| `frontend/electron/ipc/agent-turn-controller.ts` | `frontend/electron/ipc/agent/controller.ts` |
| `frontend/electron/ipc/agent-turn-controller.spec.ts` | `frontend/electron/ipc/agent/tests/controller.spec.ts` |
| `frontend/electron/ipc/agent-turn-channels.ts` | `frontend/shared/agent/channels.ts` |
| `frontend/src/agent/desktop-agent-contract.spec.ts` | `frontend/shared/agent/tests/validation.spec.ts` |
| `frontend/src/workspace/WorkspaceShell.tsx` | `frontend/src/workspace/Shell.tsx` |
| `frontend/src/workspace/ChatWorkspace.tsx` | `frontend/src/workspace/Chat.tsx` |
| `frontend/src/workspace/Composer.tsx` | `frontend/src/workspace/chat/Composer.tsx` |
| `frontend/src/workspace/Composer.spec.tsx` | `frontend/src/workspace/chat/tests/Composer.spec.tsx` |
| `frontend/src/workspace/MessageList.tsx` | `frontend/src/workspace/chat/List.tsx` |
| `frontend/src/workspace/MessageList.spec.tsx` | `frontend/src/workspace/chat/tests/List.spec.tsx` |
| `frontend/src/workspace/conversation-state.ts` | `frontend/src/workspace/chat/conversation.ts` |
| `frontend/src/workspace/conversation-state.spec.ts` | `frontend/src/workspace/chat/conversation/tests/state.spec.ts` |
| `frontend/src/workspace/use-agent-conversation.ts` | `frontend/src/workspace/chat/conversation/hook.ts` |
| `frontend/src/workspace/Workspace.module.css` | `frontend/src/workspace/style.module.css` |
| `frontend/src/preview/DesignSample.tsx` | `frontend/src/preview/Sample.tsx` |
| `frontend/src/preview/DesignSample.module.css` | `frontend/src/preview/Sample.module.css` |

额外拆分：`frontend/src/agent/desktop-agent-contract.ts` → `frontend/shared/agent.ts`、`frontend/shared/agent/validation.ts`、`frontend/shared/agent/errors.ts`。原文件所有导出按职责迁移，函数行为和名称保留。原 src/agent/ 空目录在确认无其他文件后移除。

样式只改路径与引用：当前 Workspace.module.css 同时服务 Shell、Chat、Composer、MessageList，而且包含共用断点和动效，本轮不拆 CSS 规则、不改视觉。开发预览 App.tsx 的动态 import 也要更新，生产默认入口和预览隔离保持不变。

### 根测试与脚本

后端测试仍集中在根 tests/，目录镜像模块职责；不将当前生产编译面扩大为测试与 fixture 混放。前端保持源码旁测试，RPC 采用模块内测试加顶层跨模块集成测试。既有独立包测试命令保持不变，不要求跨工程统一物理根目录。

#### 后端测试映射

| 当前路径 | 目标路径 |
|---|---|
| `tests/cancellation.spec.ts` | `tests/agent/cancellation.spec.ts` |
| `tests/runtime.spec.ts` | `tests/agent/runtime.spec.ts` |
| `tests/resilience.spec.ts` | `tests/agent/resilience.spec.ts` |
| `tests/limits.spec.ts` | `tests/agent/limits.spec.ts` |
| `tests/collect.spec.ts` | `tests/llm/collect.spec.ts` |
| `tests/llm.spec.ts` | `tests/llm/service.spec.ts` |
| `tests/streaming.spec.ts` | `tests/llm/streaming.spec.ts` |
| `tests/errors.spec.ts` | `tests/llm/errors.spec.ts` |
| `tests/qwen-chat-adapter.spec.ts` | `tests/llm/adapters/qwen.spec.ts` |
| `tests/session.spec.ts` | `tests/session/store.spec.ts` |
| `tests/messages.spec.ts` | `tests/session/messages.spec.ts` |
| `tests/node.spec.ts` | `tests/node/session.spec.ts` |
| `tests/node-store.spec.ts` | `tests/node/store.spec.ts` |
| `tests/node-content.spec.ts` | `tests/node/content.spec.ts` |
| `tests/node-research-integration.spec.ts` | `tests/integration/research.spec.ts` |
| `tests/node-learning-integration.spec.ts` | `tests/integration/learning.spec.ts` |
| `tests/integration.spec.ts` | `tests/integration/app.spec.ts` |
| `tests/kernel-host.spec.ts` | `tests/host/turn.spec.ts` |
| `tests/host-process.spec.ts` | `tests/host/process.spec.ts` |
| `tests/tools.spec.ts` | `tests/tools/service.spec.ts` |
| `tests/search-tool.spec.ts` | `tests/tools/search/tool.spec.ts` |
| `tests/search-execution.spec.ts` | `tests/tools/search/execution.spec.ts` |
| `tests/search-exa.spec.ts` | `tests/tools/search/adapters/exa.spec.ts` |
| `tests/fetch-tool.spec.ts` | `tests/tools/fetch/tool.spec.ts` |
| `tests/fetch-network.spec.ts` | `tests/tools/fetch/network.spec.ts` |
| `tests/fetch-http.spec.ts` | `tests/tools/fetch/http.spec.ts` |
| `tests/fetch-core.spec.ts` | `tests/tools/fetch/core.spec.ts` |
| `tests/protocol.spec.ts` | `tests/protocol/core.spec.ts` |
| `tests/protocol.typecheck.ts` | `tests/protocol/core.typecheck.ts` |

`tests/helpers/{llm,runtime,tools}.ts` 是跨场景测试装配，路径保留，更新其生产依赖。上述表按当前导入归属整理，例如 errors.spec.ts 实际验证 LLM 错误，应归入 llm/；不是只根据文件名猜测模块。

#### 脚本映射

| 当前路径 | 目标路径 |
|---|---|
| `scripts/mock-kernel-host.ts` | `scripts/host/mock.ts` |
| `scripts/search-smoke.ts` | `scripts/search/smoke.ts` |
| `scripts/fetch-smoke.ts` | `scripts/fetch/smoke.ts` |
| `frontend/scripts/f1-2-3-qa.cjs` | `frontend/scripts/qa/static.cjs` |
| `frontend/scripts/f2-6-qa.ts` | `frontend/scripts/qa/chat.ts` |

`scripts/real.ts` 保留。前端 QA 构建入口名从 f2-6-qa 改为 chat，对应产物 out/main/chat.js；现有 npm script 键 qa:f2-6 可暂时保留作为调用入口，只更新目标路径，避免同时改变操作习惯。QA 历史输出文件和 qa-output 目录不迁移，脚本工作目录语义保持不变。

### 必须同步修改的引用与配置

- 所有静态／动态 import、type import、公共导出、vi.mock 路径和测试 fixture 引用。
- 根 package.json 的 host/host:mock 入口；scripts 内 CLI 使用提示、测试中 spawn 的 Host 路径。
- frontend/electron/host 的启动配置含仓库根推导和脚本路径，移动后重新验证，不能只做字符串替换。
- frontend/electron.vite.config.ts 的 QA 源入口和产物名；frontend/package.json 的 QA 目标；正常 main/preload 输出路径不变。
- rpc/vitest.config.ts 当前只发现 rpc/tests/**/*.spec.ts，需加 rpc/content/tests、rpc/stream/tests、rpc/notification/tests 等实际模块测试（或等价且排除依赖目录的规则）。
- frontend/vitest.config.ts 增加 shared/**/*.spec.ts；node/web tsconfig 均明确纳入 shared/**/*.ts，测试文件沿用当前类型检查策略；不能只靠被生产 import 间接纳入而漏掉独立测试。
- 根 vitest.config.ts 已包含 tests/**/*.spec.ts，无需为测试目录加深修改规则；rpc/tsconfig.json 与根 tsconfig 现有递归范围能够覆盖各自目录内迁移。
- 前后端计划、模块架构记录、开发进度和当前可执行示例同步更新；历史 devlog 的历史路径可注明迁移映射，避免把历史事实改成当前实现。
- 文件改名不需要改包依赖或更新 pnpm-lock.yaml，也不改变 wire method、IPC channel 字符串或类名。

### 实施顺序与验收

1. 先落实本命名约定到 CLAUDE.md；按当前未提交修改做清单，识别并保留其他会话工作。共享 rpc、索引及跨端改动由本次重构唯一执行者串行处理。
2. 后端纯路径迁移：Qwen、Host、NodeSession、Exa、Fetch 私有子模块；同步根脚本、测试路径与前端 Host 启动引用，确保每个批次可运行。
3. RPC 目录整理：content 迁移、共享 failure 解耦、stream 按状态所有者拆分；同步后端与前端消费者，维持 F2/F3.1 原方法行为。
4. 前端共享契约归位，再整理 Preload、IPC、Host 和工作区组件；同步动态导入、样式及 QA 入口。
5. 收拢测试和脚本，完成跨端检查；最后单独推进 Notification 优先的功能范围调整，新增通知实际出口仍须另一个明确步骤。

每批完成后扫描旧路径残留、目标文件名连字符、同名冲突与循环依赖。执行对应包类型检查和测试；跨端收口执行根 typecheck/test、RPC typecheck/test、前端 typecheck/test/build，并确认前后测试发现数量和断言覆盖未因迁移减少。Notification 功能收敛导致的测试删除必须单独说明，不能用数量下降掩盖漏跑。

涉及进程路径的批次做 Mock Host 启停、取消、stderr、窗口关闭检查；前端最后做 Electron 冒烟验证，包括正常入口与开发预览、发送／停止、滚动和窄屏。避免 Electron 开发进程运行时覆盖其 out 构建目录。

### 方案形成时的检查（历史记录）

只完成源码清单、静态依赖与入口配置检查，以及本方案。映射已检查源文件存在、目标不冲突、目标文件名无连字符，并确认扫描范围内全部 31 个含连字符文件已纳入移动或拆分方案。没有修改源码、运行测试、改变 F3.1 完成状态或把本方案标为已实施。

<a name="devlog-structure"></a>

## 源码目录与命名重构实施记录

### 做了什么

按用户确认的顺序完成后端 → RPC → 前端 → 测试与脚本重构，执行 77 条一对一路径映射，另拆分 RPC 传输实现和桌面共享契约；所有手写源码、测试与脚本文件名均不再含连字符。命名与目录偏好已记入 CLAUDE.md，原先建议连字符文件名的例子同步替换。

- 后端：Host、Qwen、NodeSession、Exa、Fetch 子模块目录归位，入口和所有消费者同步迁移。
- RPC：stream.ts 保留公共类型，stream/{client,server,router,queue,validation}.ts 分别管理客户端流、服务端任务、方法注册、队列和校验器创建；content 下收纳校验、状态机与测试；failure.ts 消除 Notification 对内容模块的依赖。
- 前端：shared/agent.ts 及其 validation/errors/channels 作为 Main、Preload、Renderer 共用契约；Host/IPC/Preload 子模块归位；Chat/Shell 及 chat 下的视图、reducer 与 Hook 使用简短文件名。
- 测试：根测试按 agent/llm/session/node/tools/host/integration/protocol 归类；RPC 通用流、业务集成和通知测试分目录但保留断言；前端 shared 测试显式纳入类型和测试发现。
- 脚本：scripts/host/mock.ts、search/smoke.ts、fetch/smoke.ts；前端 scripts/qa/{static.cjs,chat.ts}，构建 QA 产物改为 out/main/chat.js，qa:f2-6 命令键保持兼容。

### 关键决策

本次改变文件归属与依赖路径，不改变 RPC 方法、IPC 通道字符串、导出业务类／函数名称、模型行为和 CSS 规则。状态仍由原来的对象拥有，Client 队列和 Server 活动任务分别封装；共享校验器工厂只做输入绑定。短协议和错误文件保留独立边界，不增加目录级转发 index.ts。

现有 command.ts 和命令测试保持兼容，没有借文件重构删除功能，也没有新增命令实现或通知订阅。用户要求的 Notification 优先范围收敛应作为下一项独立修改，明确替换通知实际传输出口后再调整 F3 计划。

### 坑与发现

- 测试目录加深后，frontend/electron/host/tests/process.spec.ts 中基于 import.meta.url 的仓库根需同步上移一级；普通 import 替换不能覆盖它。
- QA 构建配置的 scripts 路径按 frontend 工作目录解析，而不是相对配置文件 import。首次生产构建暴露旧 QA 入口遗漏，修正为 scripts/qa/chat.ts 后构建通过。
- Mock Host readyMarker 是运行协议字符串，保留原内容；测试中的脚本路径正则必须迁到 scripts/host/mock.ts，二者不能一起机械替换。
- 实际 main 入口冒烟脚本最初在正文占位节点尚不存在时读取 p.textContent；改为可空等待后通过，未修改产品代码。

### 验证

| 检查 | 结果 |
|---|---|
| 根 pnpm typecheck / pnpm test | 通过，28 个测试文件、198 项 |
| RPC tsc / Vitest | 通过，6 个测试文件、42 项；拆分前后用例数一致 |
| 前端 typecheck / test | 通过，9 个测试文件、38 项 |
| 前端生产 build | 通过，main/preload/renderer 与 QA 入口成功输出 |
| pnpm --dir frontend qa:f2-6 | Electron Mock 全链路通过：中文输入法、流式、完成、停止、滚动保护、窄窗口及关闭清理 |
| 真实 Electron main 入口冒烟 | main → preload → production renderer → Mock Host 成功收到回复 |
| Electron 开发预览 | ?preview=design 动态加载 Sample.tsx 成功 |
| 路径与命名检查 | 77 个迁移源均移除，旧运行路径无残留；源码／测试／脚本无连字符文件名 |

合计 278 项测试通过。Mock QA 中流式阶段收到 160 字符，完成 2220 字符，取消保留 120 字符；向上阅读后 scrollTop 保持 0，560px 窄窗无横向溢出，并检查生成的窄窗截图。没有重新调用真实 Qwen 服务；本次以保留断言的测试、Mock Host 与桌面构建验证结构兼容。临时开发服务与验证窗口已经关闭。

QA 证据：frontend/qa-output/f2-6-results.json、f2-6-desktop.png、f2-6-narrow.png。临时迁移和入口冒烟脚本位于系统临时目录，不加入生产工程。

### 下一步

确认 Notification 优先的功能范围与独立出口，再推进后续 F3 接入。本次不自动开始后端事件出口或新的前端界面。历史开发记录保留当时的路径，当前计划、进度及架构审核更新为实际目录；完整旧新映射见 [目录整理方案](Engineering.md#structure-plan)。

<a name="devlog-plan-functional-rewrite"></a>

## 计划功能性描述重写与 F3.2 拆分

### 做了什么

- `CLAUDE.md` 新增「计划撰写原则」：计划中的步骤描述只写功能性目标（系统获得什么能力、用户能做什么、产生什么可验证结果），不写实现方式（扩展什么模块、加什么文件）；大 Step 按功能目标拆分子 Step；实现决策进开发记录不进计划。
- `_docs/frontend-plan.md` 重新规划：
  - 修正过期的「当前范围」（原文还停在 F1 时代）：F0–F2 已完成真实流式对话，F3.1 契约已冻结，当前进入 F3。
  - F0–F2、F3.1、F3.3–F3.6 的步骤简述全部从“扩展/修改什么”改写为功能性目标；F2 各步的完成标准同步改为用户/系统视角的可验证结果。
  - F3.2 由「后端事件出口」改名为「后端事件与 RPC 对齐」，描述改为“让后端 Agent 的实际输出与新增的 RPC 契约对齐，使 RPC 能够正常把相应事件结果传输给前端”。
  - F3.2 按功能目标拆为四个子步骤：F3.2.1 助手内容事件接通、F3.2.2 工具执行事件接通、F3.2.3 会话命令流与 /hello 命令、F3.2.4 Mock 场景与交接验收。
  - 同步更新「后端交接与实施边界」与「当前下一步」。

### 关键决策

- F3.2 的第一个命令确定为 `/hello` 占位命令：执行后只发布一条“你好”通知，不做其他真实行为（不进入模型上下文、不修改会话、无副作用）；`/clear`、`/model`、`/compact` 等真实命令后续按需加入。因此 F3.2 不再需要动 Session 核心的清空能力。
- F3.2 子步骤先登记在前端计划（沿用 F2 计划枚举后端所有步骤的先例）；`backend-plan.md` 的对应章节由后端 Agent 开始 F3.2.1 时自行补登，本次不改该文件。
- 拆分维度是功能目标（内容事件 → 工具事件 → 命令流 → Mock 交接），每个子步骤可独立审查与验证，不按文件/模块层次拆。

### 坑与发现

- 原 F2/F3 步骤描述把“做什么”和“怎么做”混在一起，“观察出口”“扩展 Runtime/Host”这类内部术语出现在计划里，用户无法从计划判断一个步骤让系统获得什么能力；计划与开发记录的分工需要靠撰写原则固定下来。

### 验证

- 纯文档变更，无代码修改；`frontend-plan.md`、`CLAUDE.md`、`index.md` 交叉检查：F3.2 子步骤编号、`/hello` 表述、F3.1 契约与 F2 先例引用一致，链接相对路径不变。

### 下一步

- 后端开始 F3.2.1（助手内容事件接通），并在 `backend-plan.md` 补登 F3.2 章节。
- 前端 F3.3 可基于 F3.1 冻结契约并行开发桌面桥接与会话状态，验收等待 F3.2.4 的 Mock 场景。

<a name="devlog-navo-brand-migration"></a>

## Navo 品牌迁移记录

### 做了什么

- 项目品牌从 SkillWorld 迁移为 Navo。
- 根包、前端包和 RPC scope 迁移为 `navo`、`navo-frontend`、`@navo/rpc`。
- 应用级标识 `SkillWorldApp` / `SkillWorldAppConfig` 迁移为 `NavoApp` / `NavoAppConfig`。
- Host 与 QA 的项目环境变量统一由 `SKILLWORLD_*` 迁移为 `NAVO_*`。
- Electron IPC channel 前缀由 `skillworld:` 迁移为 `navo:`。
- 桌面 title、wordmark、HTML metadata 迁移为 Navo。
- 新增 Navo 当前 PRD；原 SkillWorld PRD 归档为历史设计。

### 关键决策

品牌名称只进入项目身份边界，不污染通用技术抽象。`AgentRuntime`、`SessionStore`、`LLMService`、`ToolService`、RPC、Tool 等名称保持职责导向，不改成 `NavoRuntime` 一类品牌前缀。

当前 Learning 领域的 `Node`、`NodeSession`、Content 等模型也没有机械改名。它们属于 Phase 9 之前留下的领域实现，后续应根据 Adaptive Roadmap 的真实领域模型决定保留、适配或替换。

历史 Phase 0–8 开发记录保留 SkillWorld 名称，避免篡改项目演进事实。

### 坑与发现

首次品牌提交中误把 `frontend/package.json` 的 `micromark-util-symbol` 从 `2.0.0` 写成 `2.1.0`。后续提交立即恢复，品牌迁移不包含依赖升级。

GitHub 远端仓库名仍需从 `SkillWorld` 改为 `Navo`；该动作不属于源码树内容变更。

### 下一步

品牌迁移完成后进入 Navo Phase 9：Adaptive Roadmap Runtime。该阶段再处理 Roadmap Node、Relation、Scheduling、Replanning 与现有 Learning `Node` 模型之间的领域边界，不在本次 rename 中提前重构。

<a name="devlog-ci-pr-flow"></a>

## 60：CI 与 PR 流程接入

### 做了什么

- 新增 `.github/workflows/ci.yml`：在 PR 与 `master` push 时运行 `pnpm install --frozen-lockfile`、`pnpm typecheck`、`pnpm test`，runner 为 `windows-latest`。
- `AGENTS.md` 新增「Step 分支与合并」：一个 Step 一个分支、PR 触发 CI、绿灯后 `gh pr merge --squash --delete-branch`，本机与 CI 双重验证。
- 通过 PR #3 完成 CI 配置落地，并修复 CI 暴露的文件测试路径问题。

### 关键决策

- runner 选择 `windows-latest`：当前开发与支持平台是 Windows，测试套件带有 Windows 假设；Linux 可移植性不属于本轮目标。
- 合并统一走 squash，保持「一个 Step 一条 `master` 提交」，功能分支合并后自动删除。

### 坑与发现

- 首次在 `ubuntu-latest` 运行失败，与业务无关：`tests/tools/shell/execution.spec.ts` 默认 shell 假定 PowerShell 且 POSIX 单引号拼装脚本存在引号 bug；`tests/host/process.spec.ts` 的 SIGTERM 退出码语义在 Linux 下不同。
- 换到 `windows-latest` 后，`tests/tools/file/write.spec.ts` 与 `tests/tools/file/edit.spec.ts` 因 `tmpdir()` 返回 8.3 短名、工具输出规范长名而失败；已在两个测试中用 `realpath` 规范化临时目录。
- GitHub Actions 提示 `actions/checkout@v4`、`actions/setup-node@v4`、`pnpm/action-setup@v4` 目标 Node 20 已弃用，目前仅为告警。

### 下一步

- Linux 可移植性作为独立任务：修复 shell 测试的平台假设与 host 进程 SIGTERM 断言后，可扩展为双平台 matrix。
- 可选：升级 Actions 版本以消除 Node 20 弃用告警。

### 2026-10-21：CI 文档分流与重复运行简化

#### 做了什么

- 保留单个 Windows `verify` job、15 分钟预算、Node 24、pnpm 缓存和完整测试命令；不调整测试、worker 或单项超时。
- PR Checkout 使用两层历史，比较 GitHub 合并提交与第一父提交。只有所有变更都匹配 `_docs/**/*.md`、根目录 `README.md` 或 `AGENTS.md` 时，才跳过环境初始化、依赖安装、类型检查和测试，并明确报告未运行代码检查。
- 代码、配置、未知路径、空差异以及手动 `workflow_dispatch` 均运行完整检查。Git 比较出错直接失败；禁用重命名识别，避免代码改名为文档后遗漏旧代码路径。
- 移除 `master` push 触发，避免 PR 通过合并后重复执行；保留同一 PR 新提交取消旧运行。

#### 关键决策

- 在 job 内分流，保留稳定的 `verify` 检查结果；不使用顶层路径过滤，不因分支名决定跳过。
- 使用明确的文档路径白名单，不把所有 Markdown 都当作可跳过输入；大小写不匹配或其他文件均执行完整检查。
- 本轮为 CI 工程治理，不推进产品 Step；续写本记录，不占用正在审核的 F13.1b 文档编号。
- 取舍：文档正确性仍依赖 review；master 合并结果不再有第二次自动复验，需要时手动完整运行。现有 CI 仍只检查根工程，不新增前端或 RPC 套件。

#### 坑与发现

- 优化前 run `39441813594`：job 约 363 秒，测试约 327 秒，`tests/host/process.spec.ts` 约 323 秒；安装和类型检查各约 2 秒。该步骤减少无必要运行，不承诺缩短普通代码 PR 的六分钟关键路径。
- 文档分支预估执行 15–40 秒，不含 runner 排队；代码 PR 合并前后由两次完整运行变为一次，runner 占用预计约减半。以上是预估，不作为实测结果。

#### 验证与边界

- 本地从工作流提取实际 PowerShell 分类脚本，在真实两父提交、深度 2 的临时 Git clone 中验证：纯文档、中文文件名、根目录文档、混合改动、工作流、未知路径、代码改名为文档、删除文档和空差异，均符合预期。
- 手动入口强制完整检查、Git 比较失败返回非零，以及初始化/安装/类型检查/测试步骤的条件均已核对。
- 本地使用 Windows、bundled Node 24.19.0，System32 前置；独立 worktree 安装遇到 npm 下载超时，改用主目录现有依赖的 junction。本机 pnpm 包装器尝试自动安装并拒绝跨目录 modules，故直接执行 package scripts 对应的 `node node_modules/typescript/bin/tsc --noEmit`（通过）和 `node node_modules/vitest/vitest.mjs run --maxWorkers=4`；未修改依赖或锁文件。
- 本地完整验证通过：类型检查 exit 0；135 文件 / 856 项测试全部通过，耗时 271.17 秒。`git diff --check` 通过。
- GitHub 冻结安装、类型检查和完整测试结果保留在本次 PR 的 Checks；合并必须以当前 head 检查成功为前提。实际 GitHub 文档分支和手动入口尚未运行，本地分类验证不等同于这些入口的线上实测。

#### 下一步

- 按当前 PR head CI 门禁收口；慢进程测试优化不属于本轮范围。

### 2026-10-21：Other 路线分阶段与分级验收

#### 做了什么

- 保留单个 Windows `verify` job，Docs only 分类、Node 24、pnpm 缓存、冻结安装和类型检查不变；不新增 job、依赖或生产配置。
- 代码检查分为普通测试（4 worker）和崩溃恢复测试（1 worker）两个顺序阶段，避免真实 Host 子进程与其他文件/SQLite 测试竞争。
- PR 运行 848 项普通测试及 D6 / D8 两个真实中断场景，各一次正式 Host 恢复；手动 `workflow_dispatch` 运行普通测试及 D1–D8 完整矩阵，各两次正式恢复。
- 所有保留场景仍使用真实 SIGKILL、自然锁过期、同 operationId 重试以及原数据库、文件、RPC、其他资源保护断言；不调整锁时间、持久化强度或测试超时。
- 正式 Host 的恢复计时细分为 ready、assertions、dispose、exit；不把阶段计时总和与并行套件的墙钟耗时混淆。

#### 关键决策

- `NAVO_TEST_MODE` 只由测试入口读取：未设置或 `all` 保持本地完整套件；`normal` 不注册崩溃矩阵；`crash-pr` 选择 D6 / D8 及一次重启；`crash-full` 选择八项及两次重启。未知值在收集阶段报错。
- 没有删除 D1–D8：日常 PR 只覆盖事务提交前回滚（D6）与提交后清理恢复（D8）；其他真实中断点与第二次正式恢复的幂等性保留在完整验收。精简通过不等同于完整验收通过。
- 修改资产生命周期/恢复、SQLite 存储/事务/迁移、Host 生命周期/用户锁、崩溃测试/探针/夹具时，合并前必须手动运行当前分支 head 的完整 CI；发布前同样执行。核对 Actions `headSha` 与当前 PR head，不能仅凭精简 `verify` 成功自动合并。
- 此完整验收要求是开发流程门禁，本轮未新增路径自动判断或 branch protection。分支追加提交后必须重新核对 head；旧 head 的完整成功不能替代新 head。
- 保留 `process.spec.ts` 单文件串行所有权，避免默认本地完整运行的测试争用同一 OS 用户锁。该文件已超过 300 行，本次仅增加入口选择和既有 Host helper 的计时回调，不做历史场景重构；新增辅助配置与接口留在既有 `process/interruption.ts`。
- 本轮属于 CI 工程治理，不推进产品 Step；不修改 Agent 协议或生产生命周期，因此不引入 Harness 机制或额外生产测试开关。

#### 使用方式

```powershell
pnpm typecheck
pnpm test --maxWorkers=4

$env:NAVO_TEST_MODE = 'normal'
pnpm test --maxWorkers=4
$env:NAVO_TEST_MODE = 'crash-pr'
pnpm test tests/host/process.spec.ts --maxWorkers=1
$env:NAVO_TEST_MODE = $null

gh workflow run ci.yml --ref <当前PR分支>
```

前两行在未设置 `NAVO_TEST_MODE` 时运行本地完整套件；中间命令复现精简分阶段执行，完成后清除环境变量；手动工作流始终走完整模式。单独复现完整崩溃组时，将模式设为 `crash-full` 并限定 `tests/host/process.spec.ts`。

#### 验证与实际边界

- 优化前基线：PR #84 的 run `39534323704` 为 856 项通过，job 350 秒；D1–D8 约 277 秒。Docs only 的临时 PR #85 / run `39535240672` 已实测 job 18 秒、触发到完成约 23 秒，测试 PR 已关闭且分支已删除。
- 测试收集核对：`all` 856 项、`normal` 848 项、限定进程入口的 `crash-pr` 2 项及 `crash-full` 8 项；未知模式被拒绝。类型检查已通过。
- Windows / bundled Node 24.19.0，System32 前置；复用主目录现有依赖，不修改清单或锁文件。执行 `node node_modules/typescript/bin/tsc --noEmit` 通过；清除模式变量后执行 `node node_modules/vitest/vitest.mjs run --maxWorkers=4`，135 文件 / 856 项全部通过，279.72 秒，验证本地默认完整行为。`git diff --check` 通过。
- GitHub 精简/完整的当前 head 运行链接、结果和实测耗时统一登记于本次 PR 描述与 Actions，合并前逐项确认。普通 PR 目标为 job 三分钟以内，不包含 GitHub 排队，不宣称每次运行均有硬性耗时保证。

#### 下一步

- 以当前 head 的线上精简 CI 和手动完整 CI 共同作为本轮合并门禁；若仍超过三分钟，依据新阶段计时定位，不自动进一步削减覆盖。

<a name="devlog-project-file-tools"></a>

## Main 和 Node 文件系统工具

### 做了什么

按用户要求，Host 启用文件工具时，Main、Main 复盘和 Node 的工具列表开放 read、write、edit、shell；Host 未配置文件能力时不添加这些工具。更新压缩预检对能力字段的调用，不改变项目会话绑定。

### 关键决策

复用现有文件工具及项目工作目录解析：文件工具继续使用项目绑定与现有路径检查；shell 以项目目录为初始工作目录，但不是工作目录沙箱，命令具备当前系统用户的权限。读写工具的既有读取观察和覆盖条件不变。

### 验证与边界

Windows 本机 Node 22（工程声明 Node >=24）：`pnpm typecheck` 通过；定向测试 3 文件、7 项通过，包含 Mock LLM 分别驱动 Main 与 Node 在绑定项目目录写入文件。未进行真实模型的文件工具调用或用户桌面验收。

完整后端测试 188 文件中 186 通过、2 失败；1169 项中 1151 通过、18 失败。17 项来自 Host 进程测试，其中崩溃恢复明确报告 `host-already-running`，其余有 Host 未就绪；同时有一项资源处理测试超过 5 秒，具体原因未确认。测试后只读检查发现用户的 Electron 开发服务与 Navo Host 仍在运行，没有停止它们；不能据此断言所有失败均由占锁导致。当前 head CI、完整本机通过及 PR 均未完成。

### 下一步

用户结束正在使用的 Electron 后，可串行复验完整测试及 CI；真实模型工具调用和用户桌面验收另行记录。不在此记录中将 BUG-044 标记为关闭。
