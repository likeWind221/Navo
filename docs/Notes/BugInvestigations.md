# Bug 排查与复验

[文档入口](../README.md) · [当前待办](../Plan.md)

当前缺陷状态和逐项关闭条件见 [Bug 跟踪](../Bugs.md)。

- [BUG-064 Windows 历史测试清理失败](#bugfix-bug-064)

- [BUG-063 刷新后历史回复重复显示](#bugfix-bug-063)

- [BUG-062 回答正文出现内部帖子别名](#bugfix-bug-062)

- [BUG-061 推荐卡片前后出现未渲染的星号](#bugfix-bug-061)

- [BUG-060 视频仅显示封面](#bugfix-bug-060-video)

- [BUG-059 小红书评论头像](#bugfix-bug-059-avatar)

- [BUG-058 输入框来源图标](#bugfix-bug-058-logo)

- [BUG-057 联调首页白屏](#bugfix-bug-057-composer)

- [BUG-056 侧栏切换后提示气泡仍停留](#bugfix-bug-056-tooltip-dismissal)
- [BUG-055 小红书退出与重新扫码](#bugfix-bug-055-source-logout)
- [BUG-054 Discover 顶栏字标出现两行](#bugfix-bug-054-discover-wordmark)
- [BUG-053 小红书首页推荐封面无法显示](#bugfix-bug-053-discover-cover)
- [BUG-052：小红书风控页被误判为登录失效](#bugfix-bug-052-risk-page)
- [BUG-051：小红书检索发布时间恒缺失](#bugfix-bug-051-publish-time)
- [BUG-050：本机 Web 工作区连接](#bugfix-bug-050-web-workspace-fetch)

- [67：Bug 跟踪机制与 F9.8 已知问题交接](#devlog-bug-tracking)
- [68：BUG-001 至 BUG-004 长程真实验收排查与修复](#bugfix-bug-001-004-longterm)
- [69：Navo 长程验收四个 Bug 复盘（面试版）](#interview-longterm-bugs)
- [76：BUG-005 未知工具名报错被误读为权限拦截](#bugfix-bug-005-unknown-tool)
- [77：BUG-006 残缺工具名根因定位](#bugfix-bug-006-malformed-tool-name)
- [80：BUG-008 shell 取消后进程树漏杀](#bugfix-bug-008-shell-cancel)
- [BUG-009 Responses namespace 缺少 description](#bugfix-bug-009-namespace)
- [95：BUG-010 Roadmap 工具参数与运行时约束不一致](#bugfix-bug-010-roadmap-schema)
- [BUG-011 重启后节点与资源列表顺序改变](#bugfix-bug-011-restart-order)
- [BUG-012：AutoRun 真实验收入口与输入不完整](#bugfix-bug-012-autorun-acceptance)
- [BUG-013：AutoRun 桌面验收阻塞](#bugfix-bug-013-autorun-desktop)
- [BUG-014：长程压缩验收要求 Node 使用未开放的 write](#bugfix-bug-014-compaction-acceptance)
- [BUG-015：压缩验收观察器漏掉 Node 提交后的暂停时机](#bugfix-bug-015-compaction-pause)
- [BUG-016：Main 将合法提交的自检结构当作不可核验而反复返工](#bugfix-bug-016-review-submission)
- [BUG-017：Node B 审查缺少可直接读取的原始材料证据](#bugfix-bug-017-review-evidence)
- [BUG-018：验收脚本混淆被审查回合与审查回合](#bugfix-bug-018-review-turn)
- [BUG-019：模型连接失败缺少可持久化的底层诊断](#bugfix-bug-019-transport-diagnostics)
- [BUG-020：文件版本分页测试前提](#bugfix-bug-020-file-version-fixture)
- [BUG-021 / BUG-022：CI 完整套件两项超时](#bugfix-bug-021-022-ci-timeouts)
- [BUG-023：已完成操作的重试返回后续 Resource 状态](#bugfix-bug-023-replayed-operation-result)
- [BUG-024：索引版本兼容性判断](#bugfix-bug-024-index-compatibility)
- [BUG-025：固定地址 HTTP 测试偶发超时](#bugfix-bug-025-fetch-timeout)
- [BUG-026：双路检索精简与 Chunk Top-K](#bugfix-bug-026-retrieval)
- [BUG-027–029：检索事务、实体名称与融合分数](#bugfix-bug-027-029-retrieval)
- [BUG-030：Embedding 与实际部署模型对齐](#bugfix-bug-030-embedding-deployment)
- [157：BUG-031 图谱抽取与订阅模型参数不兼容](#bugfix-bug-031-graph-subscription)
- [158：BUG-032 真实验收 Embedding 端点连接失败](#bugfix-bug-032-embedding-connectivity)
- [161：BUG-033 OpenRouter Embedding 真实验收请求超时](#bugfix-bug-033-openrouter-timeout)
- [162：BUG-034 完整验收脚本缺少 Main 目标确认回合](#bugfix-bug-034-acceptance-confirmation)
- [163：BUG-035 第二 Node 的来源声明与实际原文读取不一致](#bugfix-bug-035-node-source-evidence)
- [168：BUG-036 ChatGPT 凭据刷新被 HTTP 403 拒绝](#bugfix-bug-036-auth)
- [169：BUG-037 窄屏项目会话面板极窄](#bugfix-bug-037-panel)
- [170：BUG-038 前端 Mock Host 首次启动超时](#bugfix-bug-038-host-startup)
- [BUG-039 流式 usage 为 null 导致生成中断](#bugfix-bug-039-stream-usage)
- [BUG-040 / BUG-041：F5.5 CI 后端测试超时](#bugfix-bug-040-041-ci-timeouts)
- [BUG-043：Electron 开发版把 Host 当作 Node 启动](#bugfix-bug-043-electron-host)
- [BUG-044～046：Main 文件读取、规划交接与 Node 顶部信息](#bugfix-bug-044-046-main-read-node-ui)
- [BUG-047：Main 对话刷新后不显示](#bugfix-bug-047-main-history)
- [BUG-048：Node 未提交时错误展示验收卡片](#bugfix-bug-048-node-review)
- [BUG-049：Node 对话记录不显示](#bugfix-bug-049-node-history)

<a name="devlog-bug-tracking"></a>

## 67：Bug 跟踪机制与 F9.8 已知问题交接

### 做了什么

- 按用户要求新增 [bug-plan.md](../Bugs.md)，登记 BUG-001 至 BUG-004：续接资源发现、文件注册失败、状态报告不一致、失败证据留存不足。全部未勾选，本次仅登记与整理诊断事实，未实施修复。
- 在 [AGENTS.md](../../AGENTS.md) 增加 Bug 文档职责、稳定 ID、原生任务勾选框、独立修复笔记、索引登记、关闭与复发规则，以及修复分支和验证要求；共享文档由本任务串行维护。
- 后续笔记采用 `NN-bugfix-bug-NNN-<短名>.md`，与 Bug 表和索引互相链接；排查尚未解决时也需写清未修复，不允许先勾选再补验证。

### 关键决策

- Bug 表记录现象与关闭条件，具体原因以实际证据为准。修正前文过强的归因：文件来源不可用不必然是模型猜错路径，realpath/stat 的 I/O 失败也会生成该错误；现有输出没有失败 path 或底层原因，故保持待定位。
- 不把共享 Workspace 重新发布行为直接视为 ACL 缺陷，不预先决定用文件枚举或白名单修复。先取得完整调用证据。
- 用户在知晓真实模型失败后明确要求“先把这个阶段进行 master 合并”。本次合并验收脚本与阶段文档，不把真实验收标为通过；F9.8 保留进行中说明，未修复项交由 Bug 表持续跟踪。该授权仅适用于本次已知问题，不豁免后续 CI 或本地检查。

```text
Observed failure -> bug-plan.md [ ] -> bugfix note
                                      |
                                      v
                                Fix + verification
                                      |
                                      v
                           bug-plan.md [x] + index

F9.8 delivery -> PR #30 -> master
                   |
                   +-> BUG-001..004 remain [ ]
```

### 坑与发现

- 现有 [F9.8 记录](ProjectRuntime.md#devlog-f9.8-longterm-acceptance) 保留两次真实尝试的失败；本地 78 文件、457 项离线测试及 TypeScript 检查通过，提交 `73380c7` 的 CI 已通过。此次仅改文档，不重跑已通过且未变化的代码检查；文档引用与 diff 另行核对，合并前等待最新提交 CI。
- 当前没有生产代码改动、Bug 修复完成或真实模型新增成功样本。F9.9 共享契约与前端交接仍未开始。

### 下一步

- 完成本次授权的 PR #30 squash 合并；合并结果以 GitHub PR 记录为准。
- 按 Bug 表先补齐失败证据，再逐项定位、修复和复验。最终交付说明提供文档入口和合并结果，不将本次治理记录冒充修复笔记。

<a name="bugfix-bug-001-004-longterm"></a>

## 68：BUG-001 至 BUG-004 长程真实验收排查与修复

关联：[Bug 跟踪表](../Bugs.md)、[66：F9.8 长程验收](ProjectRuntime.md#devlog-f9.8-longterm-acceptance)、[67：Bug 跟踪机制](BugInvestigations.md#devlog-bug-tracking)。分支 `fix/bug-001-004-longterm`，[PR #33](https://github.com/likeWind221/Navo/pull/33)（已 squash 合并）。

### 现象与复现

- 复现命令：`pnpm exec tsx scripts/longterm.ts`，`NAVO_EVIDENCE_DIR` 指向仓库外目录；模型 `qwen3.8-27b`（局域网 Qwen，thinking 开启，maxTokens 8192），每回合上限 16 步，关闭模型自动重试。运行环境 Windows 11、Node v24.14.0。
- 各运行证据目录保留在本机 `%TEMP%\navo-evidence-<n>`（不入库），每个人工回合写 `NN-<label>.json`，失败时写 `failure.json`。下文按目录与文件名引用。
- BUG-001：synthesis 续接回合未读取新共享的 validation，无法给出最终推荐。
- BUG-002：validation 注册 `validation.txt` 时出现 `Resource source file is unavailable`。
- BUG-003：Main 在 synthesis 实际已变化时仍报告旧状态。
- BUG-004：失败输出只有工具名与错误摘要，应用释放后无法还原现场。

### 已证实事实与根因假设

#### 云端离线排查（无真实模型）

- BUG-001：离线测试证明续接 Turn 的系统提示包含新共享 Resource 的 ID 与元数据，且保留完整历史（`system,user,assistant,user`），排除“上下文传递遗漏”。
- BUG-002：旧错误把 realpath/stat 失败统一包装为 `Resource source file is unavailable.`，丢失失败 path 与 errno，无法区分模型路径错误与 I/O 故障。
- BUG-003：人工确认在 Main 对话之外发生；Main 提示中没有“陈述状态前先读取”的规则，模型只能依赖历史中的旧值。
- BUG-004：脚本仅打印摘要，未持久化请求、工具参数、结果与领域状态。

#### 本机真实运行证据

| 运行 | 代码版本 | 结果 | 关键证据 |
|---|---|---|---|
| run 1 | 云端补丁 | 第 1 回合 TRANSPORT（模型服务当时不可用），非 Bug 结论 | `navo-evidence-1/01-1-plan.json`、`failure.json` |
| run 2 | 云端补丁 | 第 8 回合失败 | `navo-evidence-2/08-8-resume.json`、`failure.json` |
| run 3 | + Resource ID 提示 | 8 回合全部通过 | `navo-evidence-3/08-8-resume.json` |
| run 4 | + 状态探针回合 | 9 回合全部通过 | `navo-evidence-4/05-5-replan.json`、`08-8-status.json`、`09-9-resume.json` |
| run 5 | + Main 可运行性规则 | 第 9 回合失败 | `navo-evidence-5/09-9-resume.json`、`failure.json` |
| run 6 | + 续接资源变化通知（最终代码） | 9 回合全部通过，0 个工具错误 | `navo-evidence-6/03-3-handoff.json`、`08-8-status.json`、`09-9-resume.json` |
| run 7 | 同 run 6 | 9 回合全部通过，1 个已恢复工具错误 | `navo-evidence-7/01-1-plan.json`、`08-8-status.json`、`09-9-resume.json` |
| run 8 | + 名称解析与 resource_id 枚举 | 续接回合以名称 `validation.txt` 读到 validation 并给出正确结论；旧断言只比对参数中的 ID，判为失败（误报） | `navo-evidence-8/09-9-resume.json`、`failure.json` |
| run 9 | 同 run 8 | 9 回合全部通过，1 个已恢复工具错误 | `navo-evidence-9/09-9-resume.json` |
| run 10 | + 断言改为核对返回的 Resource（最终代码） | 9 回合全部通过，0 个工具错误 | `navo-evidence-10/09-9-resume.json` |
| run 11 | 同 run 10 | 9 回合全部通过，0 个工具错误 | `navo-evidence-11/09-9-resume.json` |
| run 12 | + system-reminder 重构与 Main 节点状态通知（最终代码） | 9 回合全部通过，0 个工具错误 | `navo-evidence-12/03-3-handoff.json`、`07-7-handoff.json`、`08-8-status.json`、`09-9-resume.json` |
| run 13 | 最终代码 | 9 回合全部通过，0 个工具错误 | `navo-evidence-13/08-8-status.json`、`09-9-resume.json` |

- BUG-001 根因（已证实为模型选择问题，而非上下文缺失）：
  - run 2 `08-8-resume.json` 首个请求的系统提示 `<available-resources>` 同时列出 evidence 与 validation（`f197ae94…`，name `supplied-validation`），并包含“Turn 起点快照优先于早先陈述”的规则；模型仍声称快照中只有一个 Resource，并把名称 `independent-validation`、`supplied-validation`、`validation` 当作 `resource_id` 调用 `fetch_resource`，三次均失败。
  - run 5 `09-9-resume.json` 同样在系统提示中列出 validation（`9b343b12…`），模型未尝试读取，直接声称“只有 evidence 可见”并向 Main 索要 ID。
  - 结论：新 Resource 已送达，但位于对话最前端的系统提示被后续历史中“validation 缺失”的结论压过；另有把名称当 ID 的参数误用。只改系统提示规则时，续接回合成功率为 2/4（run 2、5 失败，run 3、4 通过）。
- BUG-002：run 2 至 run 5 中 validation 的 `register_resource` 均以 `validation.txt` 成功注册，未复现原错误；原失败的真实 path 与 errno 仍未取得，不能断言是模型路径错误还是 I/O 故障。
- BUG-003：
  - run 2、run 3 的第 3/7 回合 Main 未陈述节点状态；但 run 3 `07-7-handoff` 回答称 synthesis“可以启动”，实际仍为 locked 且本回合未读取，属于未经核实的可运行性陈述。
  - run 4 `03-3-handoff` 明确写出“本回合未重新核实节点状态”；run 4/5 的 `08-8-status` 均在本回合调用 `read_node` 后回答 `idle`，run 4 还说明之前的 locked 已过时。
- 最终代码复验：run 6、run 7 的 `09-9-resume.json` 中最后一条 user 消息均含两个文本块（人工指令 + 资源变化提醒，列出 validation 的 id 与 name），synthesis 首次调用即以该 ID 成功 `fetch_resource`，以 125 ms / 93.5% 等数值推荐 A，并保留“小样本合成数据、生产负载未测”的限制；Session 与 Human Gate 断言全部通过。run 6 `03-3-handoff` 中 Main 先 `read_roadmap` 再陈述状态；run 7 两次交接回答未陈述节点状态。
- Resource 引用加固复验（run 8-11）：
  - 所有回合中带 `resource_id` 的调用均成功，无一失败。
  - run 8 的名称最终解析到 validation（`97cf43e5…`），回答引用 125 / 93.5。
  - run 9-11 的续接回合均直接使用 ID。
- 可恢复工具错误样本：run 4 `05-5-replan.json` 中 `edit_node` 传入 `depends_on` 被拒绝，模型改用 `connect` 成功；run 5 `01-1-plan.json` 的第一次 `write_roadmap` 失败后第二次成功。

### 修复内容

#### DeepSeek Harness 参考

- `deepseek-harness/packages/fs/tool-fs/src/error.ts`：在模型边界为可恢复错误附加唯一正确的补救动作，保留机器错误码并以 `cause` 链接原始错误。采用于 BUG-002 的 path/errno 消息与 BUG-001 的“名称不是 ID”提示；未采用其 FsError 码体系，Navo 继续使用 `ResourceError` 与 `ToolExecutionError`。
- `deepseek-harness/packages/plan/plan-mode/src/index.ts`（`agent/pre-step` 中追加 narration）：模式在回合之间变化时，既更新提示分区，又在本步消息末尾追加一条说明变化的消息。采用为 Node 与 Main 续接回合的 `<system-reminder>` 通知；未采用其事件日志折叠与 pending intent 机制，Navo 只在 Human 启动 Turn 时生成一次。
- 同文件第 65 行说明 Harness 刻意保持请求工具目录稳定，以避免模式切换改变工具定义。Navo 的 `resource_id` 枚举会随可见 Resource 变化，与此不同。取舍依据：Navo 的系统提示本来每个 Turn 都会重建，提示前缀缓存在 Turn 边界已经失效；枚举只在 Turn 内可见集合变化（如注册或删除 Resource）时才额外变化，成本有限。

#### 代码改动

- BUG-004（证据留存）：`scripts/longterm/evidence.ts` 按回合写出请求消息（剔除 reasoning）、工具调用参数与结果、错误、节点/资源/Mailbox 状态；脚本失败时写 `failure.json`。证据目录由 `NAVO_EVIDENCE_DIR` 指定，默认系统临时目录，不写入仓库，不包含凭据。
- BUG-002（错误可诊断）：`src/resource/path.ts` 发布来源失败时按 errno 生成含 Workspace 相对 path 的消息（不含绝对路径）；`src/tools/builtins/resource/common.ts` 将其传给模型；`src/tools/service.ts` 在工具失败 `details.causes` 中记录 cause 链的 name/code。
- BUG-001（续接读取新资源）：
  - `src/node/profile.ts` 系统提示声明 Turn 起点快照优先于早先陈述；新增 `formatResourceChanges`。
  - 续接变化通知（system-reminder 机制）：
    - `src/session/types.ts` 新增仅记日志、不进入模型历史的 `context-observed` 事件，记录每个 Turn 开始时告知 Agent 的外部事实（kind、id、label、state）。
    - `src/session/reminder.ts` 负责从 Session 日志读取上一条快照（`lastObservedFacts`），按 kind+id 求出新增与状态变化（`changedFacts`），并统一渲染、转义 `<system-reminder>` 块（`formatSystemReminder`）。
    - `src/node/context.ts` 的 Context Builder 保持无状态：输入当前领域状态和上次快照，输出完整快照、facts 以及新增可见 Resource。Node 自己拥有的 Resource 不计入 facts，不会被当作“新增”。
    - `src/node/session.ts` 只做编排：读取上次快照 → 构建上下文 → 追加 `context-observed` → 把 `formatResourceChanges` 生成的提醒块附在人工消息后。首个 Turn 或没有变化时不附加。
    - 第一版曾用 NodeSessionService 内的 Map 记录上次可见资源，现已删除。状态归 Session 事件日志所有，F10 持久化事件时会自动带上；该事件写在 `turn-started` 之前。
  - 名称解析（`src/tools/builtins/resource/common.ts` 的 `resolveResourceRef`）：四个 Resource 工具的 `resource_id` 同时接受 ID 和唯一名称。
    - 解析只在调用方可见的 Resource 中进行：先按 ID 精确匹配，再按名称匹配（忽略首尾空白与大小写）。
    - 名称唯一时解析为对应 ID；重名时返回错误，并列出候选 ID；没有匹配时按 ID 交给领域层，报告不可用。
    - 私有、不可见的 Resource 永不参与匹配，ACL 边界不变。
    - 这一做法取代了上一版“名称当 ID 时在错误中给出 ID”的提示：名称误用这一类错误直接被消除。
  - 逐步 `resource_id` 枚举：
    - `ToolDefinition` 新增可选的 `parametersFor(sessionId)`；`ToolService.schemas` 在每次模型请求时用它生成该 Session 的参数 schema，`src/agent/request.ts` 传入 sessionId。
    - 当时四个 Resource 工具借助 `withVisibleResourceRefs`，把可见 Resource 的 ID 与唯一名称写入 `resource_id` 的 `enum`。该过渡机制已由 [F13.4c](ResourceRetrieval.md#devlog-f13-4c-resource-discovery) 的按需目录 / 搜索替代，执行阶段的名称解析、ACL 与所有权检查保留。
    - 没有可见 Resource、Session 未绑定或生成失败时，回退为静态 schema。
    - 执行期仍按静态 schema 校验，引用解析统一由 `resolveResourceRef` 负责，避免两处规则不一致。
- BUG-003（状态陈述）：
  - `src/project/profile.ts` 规定 Main 陈述节点状态或“能否运行”前必须在本回合调用 `read_roadmap` / `read_node`，否则说明状态未核实。
  - `src/project/session.ts` 每个 Turn 记录 work 节点的 id、标题和状态，并与上次快照比较；新增节点或状态变化通过 `formatNodeChanges` 以 `<system-reminder>` 附在人工消息后，声明其优先于先前陈述。system prompt 仍不放节点细节，原有测试约束不变。
- 验收口径（`scripts/longterm.ts`）：
  - 由“回合内不得有任何错误”改为“不得有未恢复错误”：工具错误之后同回合同名工具成功视为已恢复；LLM、运行时错误及未恢复的工具错误仍判失败。原始 `errors` 全量写入证据，不被隐藏。
  - 续接回合必须成功 `fetch_resource` 到 validation：按工具结果中返回的 Resource 身份判断，ID 或唯一名称都可以。
  - 新增 `8-status` 探针回合：人工确认 validation 后询问 Main，要求本回合读取状态并回答 `idle`，且不改变 Roadmap。

### 验证结果与边界

- 本机 Node v24.14.0：`pnpm typecheck` 通过；`scripts/**` 额外纳入 tsc 检查通过；`pnpm test` 78 个文件、461 项全部通过（云端曾有 5 个仅与环境相关的 shell/process 失败，本机未出现）。
- 枚举约束探针：直接向 Qwen 服务发请求，要求模型传入不在 enum 中的值。
  - `tool_choice: required` 时，参数被限制在 enum 内；
  - `tool_choice: auto`（Navo 当前的默认）时，模型同样选择了 enum 内的值；
  - 单次探针无法区分是服务端强制约束还是模型主动遵循，因此枚举视为强引导，硬约束取决于推理后端。
- 新增/扩展离线测试：
  - 缺失来源返回 path 与 ENOENT，不泄露绝对路径，随后以正确路径恢复；
  - 唯一名称可以读取，重名时报错并列出候选 ID，私有名称不会匹配；
  - 每个 Session 的 enum 只包含其可见的 ID 与唯一名称，不带 sessionId 或 Session 未绑定时没有 enum；
  - 续接 Turn 仅在新增可见 Resource 时附加 `<system-reminder>`；
  - Main 首个 Turn 不附加提醒，节点状态变化后的下一个 Turn 附加一次（含 previousStatus 与 status），状态不变时不再附加；
  - Main / Node 提示包含新规则。
- 真实运行：
  - 续接回合在只有系统提示规则时为 2/4（run 2-5）；
  - 加入续接资源变化通知后，续接回合全部读到 validation，共 8/8（run 6-13，其中 run 8 为断言误报，行为正确）；
  - 状态探针 10/10（run 4-13）均在本回合读取后回答 `idle`；
  - run 12、13 中 Main 在第 3、7、8 回合收到节点状态提醒，synthesis 在第 9 回合收到资源提醒，两次运行均为 0 个工具错误。
- 各项结果：
  - BUG-001：已修复。证据确认上下文已送达，失败来自模型被历史中“缺失”的结论压过及把名称当 ID；变化通知后续接 6/6 真实成功，名称解析与枚举加固后 Resource 工具调用零失败。
  - BUG-002：可诊断性与验收口径已落地；原错误在 run 2-13 中未复现，真实 path/errno 未取得，用户决定保持未关闭，等待复现。
  - BUG-003：已修复。探针 4/4 正确，交接回答不再给出与事实不符的状态。残余观察：run 6 `07-7-handoff` 称“validation 确认前 synthesis 保持 locked”，属于依赖推理，与事实一致但未在该回合读取。
  - BUG-004：已修复。run 2、run 5 的 `failure.json` 与回合文件足以区分上下文缺失、模型选择与 I/O 错误；证据中无 reasoning 与凭据。
- 边界：模型具有随机性，少量运行只能证明修复后出现失败的概率下降，不能证明不再发生；BUG-002 原错误未复现，真实 path/errno 未取得；未覆盖进程重启后的续接通知、桌面 UI 与数据库持久化。

### 后续

- BUG-002：若再次出现来源不可用，直接读取对应回合 `register_resource` 的 path 参数与 `details.causes` 中的 errno 定性；用户已决定在复现前保持未勾选。
- `context-observed` 随 Session 事件日志持久化；F10 落地后，进程重启也能正确求差。
- 待办：提供 `list_resources` 工具，让模型在怀疑时可以现查（用户决定延后）。
- 可扩展：Mailbox 新消息等其他“对话外变化”，可以作为新的 fact kind 接入同一个 reminder 机制。
- 真实验收仍为手动脚本，不进入 CI；后续可扩充为多次复跑并统计成功率。
- 2026-10-07 用户确认 F9.8 据此收口为 ✅。

### 面试复盘

完整的面试可背版本（问题 → 根因 → 修复 → 结果）见 [69：长程验收四个 Bug 复盘（面试版）](BugInvestigations.md#interview-longterm-bugs)。

PR：[#33](https://github.com/likeWind221/Navo/pull/33)（已 squash 合并为 31664f3）

<a name="interview-longterm-bugs"></a>

## 69：Navo 长程验收四个 Bug 复盘（面试版）

2026-10-07 · 技术细节与证据见 [68：修复笔记](BugInvestigations.md#bugfix-bug-001-004-longterm)，状态以 [Bug 跟踪表](../Bugs.md) 为准，代码见 [PR #33](https://github.com/likeWind221/Navo/pull/33)。

### 背景：问题是怎么被发现的

- Navo 是从零实现的长程任务 Agent 编排框架。Main Agent 负责规划和协调；多个 Node Agent 各自执行一个工作节点；节点之间只能通过 Resource（带 ACL 的共享文件）和 Mailbox（发给 Main 的消息）协作；每个回合的启动和每次完成确认都由人控制。
- 验收场景共 8 个人工回合（加入状态探针后为 9 个）：
  1. Main 规划 evidence → synthesis 两个节点；
  2. evidence 发布测量数据；
  3. synthesis 发现缺少独立验证，上报阻塞；
  4. Main 重规划，新增 validation 节点；
  5. validation 发布复测数据；
  6. Main 把资源共享给 synthesis；
  7. 人工确认后，synthesis 在原 Session 中继续，给出最终推荐。
- 离线 Mock 测试 457 项全部通过，但换成真实 Qwen（qwen3.8-27b，thinking 开启）跑完整链路时，两次都没跑完。四个 Bug 都来自这里。

### 总览

共 13 次真实运行：
- run 1：模型服务不可达，不计；
- run 2：失败，用证据定位出 BUG-001；
- run 3、run 4：通过；
- run 5：BUG-001 再次出现；
- run 6、run 7：加入变化通知后，9 个回合全部通过；
- run 8–11：再加名称解析与 resource_id 枚举。四次续接都读到 validation：run 8 用名称读取，行为正确，被旧断言误判为失败；run 9–11 全部通过。
- run 12、13：把提醒机制重构为通用的 system-reminder，并给 Main 加上节点状态变化提醒，两次都是 9 个回合全部通过、零工具错误。

| ID | 现象 | 根因 | 影响 | 当前状态 |
|---|---|---|---|---|
| BUG-004 | 失败后只剩工具名和一句错误摘要 | 验收脚本不持久化模型输入、工具参数和状态，应用释放后现场丢失 | 其他三个 Bug 无法定位 | 已关闭：真实运行中已用于定位 |
| BUG-001 | 续接的 synthesis 声称看不到新的验证资源 | 长对话中的陈旧结论压过新快照，模型还把资源名称当成 resource_id | 长程链路在最后一步断开，得不到最终推荐 | 已关闭：变化通知后续接 8/8 成功 |
| BUG-003 | Main 在 synthesis 已是 idle 时还说 locked | 人工确认发生在 Main 对话之外，Main 沿用历史中的旧状态 | 误导用户下一步操作 | 已关闭：状态探针 10/10 通过 |
| BUG-002 | 发布文件时报 `Resource source file is unavailable` | 未确定：当时没留下路径和 errno | 严格验收在第 6 回合停止 | 未关闭：诊断缺口已补，run 2–13 未复现 |

处理顺序是刻意安排的：先修 BUG-004 补齐证据，再用证据定位其他三个。

### 面试可背版本

#### 开场（约 60 秒）

> 我做的 Navo 是一个人在回路的长程 Agent 编排框架：Main Agent 规划，多个 Node Agent 执行，节点之间通过带 ACL 的资源和邮箱交接。F9.8 阶段，离线 Mock 测试 457 项全绿，但接上真实模型跑完整的 8 回合长程链路，两次都在后半段断掉了，暴露出四个问题。
>
> 我的处理思路分四步。第一步，先补可观测性：把每个回合的模型输入、工具参数和结果、领域状态全部落盘。第二步，用离线测试排除工程层原因。第三步，用真实证据把问题分成三类：“系统没给”“模型没用”“I/O 失败”。第四步，优先用结构性手段修复，提示词只作补充。
>
> 最核心的问题是：节点续接时读不到新共享的资源。证据显示，资源其实已经在上下文里，是模型被自己历史里“验证缺失”的结论压住了。我参考 DeepSeek Harness，把“自上回合以来新增的资源”直接放到最新消息旁边，续接成功率从 2/4 提到 8/8。之后又从结构上消除了“名称当 ID”这类错误：工具同时接受 ID 和唯一名称，并且每次请求都把可见资源写进参数枚举。加固后四次真实运行中，Resource 工具调用零失败。

#### BUG-004：失败现场留存不足（已修复）

- **问题**：真实验收失败时，脚本只打印工具名称和一句错误摘要。脚本结束还会释放应用、删除临时 Workspace，模型当时看到了什么、传了什么参数、工具返回了什么，全都没法还原。
- **根因**：两层原因。
  - 验收脚本最初只为“断言是否通过”设计，没把可观测性当作交付物。
  - 工具层为了不向模型泄露内部细节，只保留错误消息，把底层 cause（比如 ENOENT）丢掉了。
- **影响**：后面几个 Bug 都只能猜。比如“看不到新资源”，可能是上下文没传、模型漏读或旧历史干扰，没有证据就分不清；我们甚至一度把 BUG-002 错误归因为“模型猜错文件名”。
- **修复**：
  - 每个人工回合结束后写一个 JSON，包含：每次模型请求的完整消息（去掉推理内容）、工具列表、每次工具调用的参数和结果、错误事件，以及节点状态、资源 ACL、Mailbox、路线版本；失败时另写 `failure.json`。
  - 先落盘再断言，保证断言失败时证据已经存在；证据目录在仓库外，不随 Workspace 删除。
  - 工具失败事件保留 cause 链的 name 和 code（最多 8 层），不保留 cause 的 message，避免写进绝对路径或连接串。
  - 请求快照不含 adapter 配置，因此不含 API Key。
- **结果**：连模型服务挂掉的那次运行也留下了证据；run 2 的 `08-8-resume.json` 直接定位出 BUG-001 的真实原因。
- **一句话**：没有证据就没有根因，所以我先把可观测性当成交付物来做。

#### BUG-001：续接节点读不到新资源（已修复，核心问题）

- **问题**：第 8 回合，人工确认 validation 后，让 synthesis 在原 Session 中继续。它又去读旧的 evidence，声称看不到新的验证资源，没能给出要求的 125 ms / 93.5% 结论，整条长程链路在最后一步断开。
- **排查**：有三个候选原因，逐个用证据排除。
  1. 上下文漏传？我写了离线测试：第一回合结束后再授权资源，第二回合的 system prompt 确实列出了新资源的 ID 和元数据，历史也完整。排除。
  2. 在 system prompt 里加一条“回合起点的资源快照优先于更早的结论”，够不够？真实运行续接成功率只有 2/4，不够。
  3. 看真实证据，发现两种失败形态：
     - run 2：模型看到了资源，却把名称 `supplied-validation` 当成 resource_id，连续三次失败后得出“只看得到一个资源”；
     - run 5：模型根本没去读，直接沿用历史里自己说过的“验证缺失”，转头向 Main 要 ID。
- **根因**：不是工程上漏传，而是长对话里的“陈旧结论惯性”。新事实只出现在对话最前面的 system prompt 里，被后面历史中模型自己的结论压住了；同时，工具参数没讲清 ID 和名称的区别，错误信息也没告诉模型该怎么改。
- **修复**（参考 DeepSeek Harness 的两个机制）：
  - **把变化放到最新输入旁**：参考 Harness plan-mode 在回合之间状态变化时追加说明的做法，做成一个通用的 system-reminder 机制。
    - 每个 Turn 开始时，把告知 Agent 的外部事实写进 Session 事件日志（`context-observed`）。
    - 下一个 Turn 从日志里取出上一条，求出新增和变化，渲染成 `<system-reminder>` 块，附在人工消息后面，紧挨模型注意力最集中的位置。
    - Context Builder 保持无状态，只负责“当前状态 + 上次快照 → 快照 + 变化”；状态归事件日志所有，持久化时自动带上。
  - **从结构上消除传参错误**：第一版参考 Harness `tool-fs/src/error.ts`，在错误里告诉模型正确的 ID。之后改成从根上消除这类错误：
    - 四个 Resource 工具的 `resource_id` 同时接受 ID 和唯一名称，由服务端解析；重名时报错并列出候选 ID；只在调用方可见的资源里匹配，不泄露无权访问的资源。
    - 每次模型请求时，框架把该 Session 可见资源的 ID 和唯一名称动态写进 `resource_id` 的 enum，让模型在生成参数时就只能从合法值里选。
  - **验收断言**：续接回合必须成功读到 validation，按工具返回的资源身份判断。
  - 提示规则保留，但只作补充。
- **结果**：
  - 只有提示规则时，续接成功率 2/4（run 2、run 5 失败，run 3、run 4 通过）。
  - 加入变化通知后为 8/8（run 6–13），每次都推荐 A 并引用 125 ms / 93.5%，原 Session 和人工 Gate 保持不变。
  - 名称解析与枚举上线后（run 8–11），所有回合的 Resource 工具调用零失败。run 8 中模型用名称 `validation.txt` 读取，被正确解析。
- **取舍**：Harness 刻意保持请求的工具目录稳定，以便缓存提示前缀。动态 enum 会让工具定义随之变化，但 Navo 的 system 本来每个 Turn 都会重建，缓存在 Turn 边界已经失效；enum 只在 Turn 内注册或删除资源时才额外变化，代价有限。另外用探针验证过：`tool_choice: required` 时值被限定在 enum 内；`auto` 模式下模型也遵循了 enum，但是否属于硬约束取决于推理后端。
- **一句话**：先区分“系统没给”和“模型没用”。证据证明上下文没问题之后，我没有继续堆提示词：先调整信息的位置，再从工具接口上消除这一类错误。

#### BUG-003：Main 报告的状态与事实不符（已修复）

- **问题**：人工确认 evidence 后，synthesis 已经从 locked 变成 idle，但 Main 在交接回复里仍说它是 locked，会误导用户的下一步操作。
- **根因**：从代码确认。人工确认发生在 Main 的对话之外，不会写进 Main 的 Session。节点状态要调用 `read_roadmap` 才能拿到，Main 没读，就沿用了早先回合历史里的旧值；提示里也没有规定“先查再报”。
- **取舍**：可以把节点状态直接注入 Main 的 system prompt。但项目原有设计是 Main 通过工具读取权威路线图、提示里不放节点细节，而且有测试断言这一点。所以保持设计，改为约束行为。
- **修复**：
  - Main 规则：人工操作发生在对话之外，之前回合的节点状态、资源访问和 Mailbox 可能已经过期。陈述节点状态或“能否运行”之前，必须在本回合调用 `read_roadmap` 或 `read_node`；没读就明确说“未核实”。
  - run 3 中发现 Main 没读就说 synthesis“可以启动了”（实际还是 locked），因此把规则从“状态”扩展到“能否运行”。
  - 验收加一个探针回合：人工确认 validation 后（synthesis 由 locked 变为 idle），问 Main 当前状态，要求它本回合调用了读取工具，并回答 idle。
  - 只靠提示规则仍依赖模型自觉，所以再复用 BUG-001 的 system-reminder 机制：Main 每个 Turn 开始时，框架把自上回合以来的节点变化（如 synthesis: locked → idle）附在人工消息后。只推送变化，不在 system prompt 里放全量节点状态，与原有设计不冲突。
- **结果**：run 4 到 run 13 的探针 10/10 都先调用 `read_node` 再回答 idle；run 12、13 中 Main 在交接和探针回合都收到了节点状态提醒。run 4 还主动说明之前的 locked 已过时，交接回答里也写了“本回合未重新核实节点状态”。
- **一句话**：多参与方系统里 Agent 的记忆天然会过期，权威状态在 Store 而不在对话里，这和分布式系统“读最新版本、不信缓存”是同一个思路。

#### BUG-002：发布文件时报“来源不可用”（诊断已修，原错误未复现）

- **问题**：第二次真实运行的第 6 回合，validation 节点把 validation.txt 发布成资源时，工具返回 `Resource source file is unavailable`。模型随后自己恢复了，但严格验收规定“任何工具错误都判失败”，直接停止。
- **根因**：能确认的是诊断缺陷。旧代码把 realpath 和 stat 的各种失败合成同一句话，丢了路径和 errno，模型传错路径（ENOENT）和磁盘 I/O 问题在输出上完全一样。最初归因为“模型猜错文件名”是没有证据的猜测，已经更正。真正的触发原因至今未能证实。
- **修复**：
  - 错误按 errno 分类并带上 Workspace 相对路径，例如 `Resource source file 'supplied/validation.txt' was not found in the Workspace (ENOENT)`，不暴露绝对路径；模型可见的错误也带上这句，模型可以据此改正。
  - 工具失败事件记录 cause 链（ResourceError → ENOENT）。
  - 离线测试：用不存在的路径注册，确认错误带相对路径和 ENOENT、不含绝对路径，再用正确路径重试能成功。
  - 重新定义验收口径：从“回合内不得有任何工具错误”改为“不得有未恢复的工具错误”。工具报错后，同一回合内同名工具调用成功就算恢复；模型错误、运行时错误仍判失败；所有原始错误照样落盘。run 4 中 `edit_node` 参数错误后改用 `connect` 成功，就是一个可恢复错误的真实样本。
- **结果**：run 2 到 run 7 都没再复现，注册全部用对了路径，因此保持未关闭。
- **后续**：下次再出现时，直接从证据读取实际路径和 errno。如果是 ENOENT 且路径不对，属于模型问题，按 BUG-001 的思路加补救提示；如果路径正确但报 EBUSY/EPERM，属于 Windows 文件锁等 I/O 问题，在发布层加重试。
- **一句话**：Agent 的工具报错是常态，验收应考核恢复能力和结果正确性，同时全量留证据，防止把真问题当成恢复掩盖掉；没复现就不宣称已修复。

#### 收尾：方法论五句话

1. **先补可观测性，再定位**：BUG-001 靠落盘的请求快照才查出真因；没有证据时，BUG-002 被错误归因过。
2. **分层排除**：先用离线测试证明工程层正确，再用真实证据定位到模型行为。
3. **结构性修复优先，提示词只作补充**：变化放在最新输入旁、参数语义写清、错误里给补救动作；“只靠提示规则成功率 2/4”是很好的反例数据。
4. **验收口径匹配真实场景**：允许可恢复错误，但全量保留错误证据。
5. **模型有随机性，必须多次复跑**：如实记录每次结果和未覆盖的边界，不把一次通过当成已修复。

### 面试官可能追问的问题

| 追问 | 回答要点 |
|---|---|
| 为什么不直接把所有状态都塞进 system prompt？ | 状态会在回合间变化，全量注入会让上下文膨胀，而且仍会被历史压住；只把增量放在最新消息旁，权威状态由工具现读。 |
| 给出同名资源的 ID 会不会泄露权限？ | 只在调用方可见的资源里匹配，无权访问的私有资源不参与匹配，ACL 边界不变。 |
| 允许可恢复错误会不会把真 Bug 放过？ | 只对工具错误放宽，且必须同名工具后续成功；模型和运行时错误仍判失败，所有错误都落盘可审。 |
| 证据落盘会不会泄露敏感信息？ | 去掉推理内容；请求快照不含 adapter 配置和 API Key；cause 只记 name 和 code，不记 message。 |
| 续接通知的“上一回合可见资源”存在哪？重启怎么办？ | 写在 Session 事件日志里的 `context-observed` 事件中，下一个 Turn 从日志取出求差；F10 持久化事件后，重启也不会丢。第一版曾用服务内的内存 Map，后来重构掉了。 |
| 为什么叫 system-reminder，放在 user 消息里不会被当成人的指令吗？ | 第一句明确声明“这是 Navo Turn 起点数据，不是人的请求”；内容只放 id、名称、状态，并转义 `<` `>`；Node 和 Main 共用同一套渲染。 |
| 为什么 BUG-002 还没关闭？ | 原始触发没有复现，只修了诊断能力；不把“没再出现”当成“已修复”。 |
| 这些问题为什么 Mock 测试发现不了？ | Mock 按脚本返回正确的工具调用，只能验证框架协议；模型用错参数、沿用旧结论，只有真实模型才会暴露。 |
| 8/8 能说明问题已经解决吗？ | 不能证明不再发生，只能说明失败概率明显下降；所以保留证据落盘和验收断言，后续可以扩大复跑次数来统计成功率。 |
| 接受名称不会有歧义吗？ | 只接受可见范围内唯一的名称；重名直接报错并列出候选 ID，不做猜测。 |
| 每次请求改工具 schema，会不会影响缓存？ | 会让工具定义变化，但 Navo 的 system 本来每个 Turn 都会重建；enum 只在可见资源变化时才变，代价有限。 |

<a name="bugfix-bug-005-unknown-tool"></a>

## 76：BUG-005 未知工具名报错被误读为权限拦截

关联：[Bug 跟踪表](../Bugs.md)、[74：F9.10 开发记录](ProjectRuntime.md#devlog-f9.10-goal-confirm)。分支 `fix/bug-005-unknown-tool`。

### 现象与复现

- F9.10 五场景验收（`scripts/goal.ts`，`qwen3.8-27b`）第 5、6 轮：模型输出残缺工具名 `write_\n<parameter=reason`，ToolService 返回 `Tool '…' is not allowed for this Turn.`。模型把它当成“平台拦截规划”，于是重新请用户确认，Roadmap 没有落盘。
- 当时只靠 Main 提示词规则 2（同意在本回合内有效，失败调用修正后重试）规避，未改内核。

### 已证实事实与根因

- `ToolService.execute` 先检查本回合 `allowedTools`，后查注册表。残缺或不存在的名字必然不在白名单内，所以一律走 `tool-not-allowed` 分支。已有的 `unknown-tool` 分支（文案 `Unknown tool '…'.`）在有白名单的回合里永远走不到。
- 根因是检查顺序：未知名字被归类成权限拒绝，并非仅仅文案措辞的问题。

### 修复内容

- `src/tools/service.ts`：先查注册表，再判断白名单。
  - 未注册 → `unknown-tool`：`Unknown tool "<name>": no tool with this name exists. Callable tools: …. Correct the tool name and call it again.`
  - 已注册但本回合未选 → `tool-not-allowed`：`Tool "<name>" is not allowed for this Turn. Callable tools: ….`
  - 本回合没有可调用工具时，列表处改为 `No tools are callable in this Turn.`，不提示重试。
- 名字用 `JSON.stringify` 输出，换行显示为 `\n`，残缺名能直接看出来。
- 可调用列表取本回合 `allowedTools`；未传白名单时取全部已注册工具。不暴露本回合之外的工具名。
- DeepSeek Harness 对照：`packages/core/tools/src/index.ts` 的 `ToolNotFoundError` 把“不在本 Agent 视野内”与“未注册”统一报为 `unknown tool "<name>"`（见 `tests/scoped.spec.ts`）。本项目不照搬：Node 调用 Main 专属工具（如 `modify_roadmap`）是真实的权限拒绝，长程测试要求模型看到拒绝语义后改用 `send_to_main`。BUG-005 只需让未注册名字不再冒充权限拒绝。
- 测试：`tests/tools/service.spec.ts` 新增残缺名 / 已注册未授权 / 空白名单三种报错断言。`tests/integration/research.spec.ts` 的 `confirm_completion` 和 `tests/host/turn/v2/lifecycle.spec.ts` 的 `read` 均未注册，原断言 `not allowed` 记录的正是本 Bug 行为，改为 `unknown-tool`。长程测试中真实权限拒绝 `forbidden-replan` 的断言不变。
- Main 提示词规则 2 保留未改：它同时覆盖提案校验失败后的重试，且真实样本只有 3 次，作为冗余防线保留。

### 验证结果与边界

- 本机：Windows 11，Node v24.14.0。`pnpm typecheck` 通过；`pnpm test` 84 个文件、485 个用例全部通过。
- 真实模型：`qwen3.8-27b`，局域网默认端点，thinking 开启。本地临时删除 Main 提示词规则 2（未提交，复验后已恢复），连续跑 5 轮 `npx tsx scripts/goal.ts`，证据目录为本机 scratchpad 下 `ev1`–`ev5`（不入库）。

| 轮次 | 结果 | 残缺工具名 | 说明 |
|---|---|---|---|
| 1 | 8/8 回合通过 | 0 | `write_roadmap` 提案校验失败 1 次，同回合重试成功 |
| 2 | 8/8 回合通过 | 0 | `write_roadmap` 提案校验失败 1 次，同回合重试成功 |
| 3 | 8/8 回合通过 | 1：`extract-goal` 第 2 回合 `write_\n<parameter=roadmap` | 收到 `Unknown tool` 后同回合调用 `write_roadmap` 成功 |
| 4 | 8/8 回合通过 | 2：`prefilled-conflict` 第 2 回合 `write_\noadmap`；`extract-goal` 第 2 回合 `write_\n<parameter=roadmap` | 都在同回合恢复；随后另有一次提案校验失败也重试成功 |
| 5 | 8/8 回合通过 | 0 | — |

- 5 轮 40 个回合中，没有任何工具结果出现 `not allowed for this Turn`；3 次残缺名全部得到 `Unknown tool` 报错，模型都没有停下来重新征求同意。
- 搜索报错 `No search provider is available.` 来自 `createApp` 未注册搜索 adapter，与本 Bug 无关。
- 边界：只验证了 `qwen3.8-27b`，3 次触发属于抽样，不是确定性保证；其他模型是否同样能自行恢复未验证。

### 后续

- BUG-006：本次复验出现了新的残缺形态 `write_\noadmap`。它与 `write_\n<parameter=roadmap` 都在 `write_` 后断开，可作为定位产生环节的线索，仍需保留原始流片段。

<a name="bugfix-bug-006-malformed-tool-name"></a>

## 77：BUG-006 残缺工具名根因定位

关联：[Bug 跟踪表](../Bugs.md)、[74：F9.10 开发记录](ProjectRuntime.md#devlog-f9.10-goal-confirm)、[76：BUG-005 修复笔记](BugInvestigations.md#bugfix-bug-005-unknown-tool)。

**状态：** 2026-10-09 完成根因定位；同日按方案 B 将工具改名为 `create_roadmap`，以 BUG-005 的 `unknown-tool` 反馈作为恢复策略，达到关闭条件。分支 `fix/bug-006-roadmap-rename`。

### 现象与复现

- 真实模型 `qwen3.8-27b`（thinking 开启）在规划回合调用 `write_roadmap` 时，多次产生 `write_\n<parameter=roadmap`、`write_\n<parameter=reason`、`write_\n<parameter=action`、`write_\noadmap`、`write_` 等残缺工具名。
- 运行时由 BUG-005 修复后的 `unknown-tool` 报错引导模型在同回合重试，不阻断规划，但每次多耗一步、且残缺调用的参数会丢失。
- 稳定复现：抓取一次出错时的完整请求体（Main，`prefilled-conflict` 第 2 回合，`set_project_goal` + `read_roadmap` 之后的那一步），原样非流式重放 6 次，6 次都出现残缺名。

### 排查方法

- 在本机 scratchpad 下用 `node --import` 预加载一个 fetch 包装：只 tee `/chat/completions` 的响应，原始 SSE 落盘；流中出现非法工具名时另存完整请求体。项目代码未改动。
- 对抓到的请求做三类重放：
  - 流式 + `logprobs`；
  - 非流式 + `logprobs`：流式下 vLLM 会丢弃被 tool parser 暂存 token 的 logprobs，非流式能拿到全部生成 token；
  - assistant 预填 `<tool_call>\n<function=write_`，配合 `continue_final_message`、`max_tokens: 1`，读下一个 token 的分布。
- 后端识别：chunk 带 `prompt_token_ids` / `token_ids` 字段，tool call id 形如 `chatcmpl-tool-<16hex>`，判断为 vLLM OpenAI 兼容服务（前面有一层网关，未开放 `/tokenize`）。

### 已证实事实

1. **适配层没有参与**：vLLM 在单个 delta 中一次性下发完整工具名。正常调用如 `{"name":"web_search"}`，残缺调用如 `{"name":"write_\n<parameter=reason"}`，都只有一个 name delta。`translateQwenSse` 的名字拼接只处理这一段，不产生或改写内容。
2. **服务端 parser 没有篡改，但也没有校验**：残缺调用的参数里，`nodes` 是转义后的 JSON 字符串；同回合正确调用里，`nodes` 是数组。说明服务端按函数名查 schema 做类型转换，查不到时全部当字符串处理。也就是说，vLLM 的 Qwen XML parser 把 `<function=` 到第一个 `>` 之间的文本原样当成函数名，不检查它是否在请求声明的工具列表里。
3. **残缺内容来自模型原始输出**：非流式 logprobs 还原出的原始 token 依次为 `<tool_call>` `\n` `<` `function` `=` `write` `_` `\n` `<` `parameter` `=` `reason` `>` …。`write_` 之后的 `\n` 是模型自己生成的：

| 样本 | `write_` 后生成的 token | 该 token 概率 | `road` 概率 |
|---|---|---|---|
| ns1 | `\n` | 0.65 | 0.35 |
| ns2 | `\n` | ≈1.00 | <0.001 |
| ns6 | `\n` | ≈1.00 | 不在 top5 |

4. **不是采样随机性**：同一请求在 `temperature: 0`（贪心）下 3/3 出错，`temperature: 0.3` 下 3/3 出错。在这个上下文里，`\n` 就是模型的最高概率选择，降温只会让错误更确定。
5. **与工具名强相关**：把请求中所有 `write_roadmap` 替换为 `create_roadmap`（工具定义、提示词、历史一并替换），同样在温度 0 下 3/3 正常调用 `create_roadmap`。
6. **与上下文有关**：预填实验中，去掉工具定义或去掉 system + 首条 user 之后的历史，P(`\n`) 在所有组合下都为 0。只有工具定义和完整历史同时存在，才会诱发。
7. **Token 切分不是原因**：推理文本和函数名中，`write_roadmap` 都切分为 `write` `_` `road` `map`。

### 被否定的假设

- “并行工具调用诱发”：预填实验中，把消息 4 的并行调用拆成串行后，P(`\n`) 从 0.94 降到 0。但用完整生成验证，拆成串行后仍 4/6 出错（原版 6/6），预填结果有偏差，此假设不成立。
- “适配层流式拼接错误”：见事实 1。

### 根因结论

- 产生环节：**模型输出**。`qwen3.8-27b` 在特定上下文中，用 Qwen XML 工具调用格式写 `<function=write_roadmap>` 时，于 `write_` 之后高概率生成换行，随后写成 `<parameter=…` 或 `oadmap`。
- 放大环节：**推理服务端 tool parser 不校验函数名**，把残缺文本作为合法 `tool_calls[].function.name` 返回，并丢失被吞入名字区段的参数（如 `reason`）。
- Navo 适配层与 ToolService 如实传递；BUG-005 修复后，模型能收到“名字不存在”的提示并重试。
- 未证实：模型为何对 `write_` 前缀格外敏感。一个可能的诱因是常见编码 Agent 工具命名（`write` / `write_file` 一类）留下的先验，Navo 自身也有名为 `write` 的文件工具（不在 Main 工具集中）。这只是假设，未做验证。

### 可选处置（待用户决定，未实施）

| 方案 | 作用 | 代价 / 风险 |
|---|---|---|
| A. 维持现状：靠 BUG-005 的 `unknown-tool` 报错重试 | 零改动，真实验收中均能恢复 | 每次多一步；残缺调用的参数丢失，需要整段重写 |
| B. 重命名工具（如 `write_roadmap` → `create_roadmap`） | 对照实验中温度 0 下 3/3 消除 | 只验证了一个上下文；工具名、提示词、测试、前端展示都要同步改；不保证其他名字不受影响 |
| C. 推理服务侧：tool parser 校验函数名，或开启约束解码 | 从格式层面杜绝 | 不在本仓库控制范围内，需要协调部署方 |
| D. 适配层“修复”残缺名（如前缀匹配） | 少一步重试 | 属于猜测性修改，参数也已丢失，不建议 |

建议先 B 后 A 兜底：扩大样本，确认重命名后多个场景都能消除问题后再改名；A 作为长期兜底保留。

### 验证边界

- 只测了 `qwen3.8-27b` 和单一部署；对照实验基于一个抓取的请求，结论的普适性还需要在多个场景中复验。
- 原始 SSE、请求体和重放结果保存在本机 scratchpad 的 `probe/keep/`，不入库。
- 后台抓包在 `extract-goal` / `prefilled-conflict` 各跑约 2 轮后提前停止，期间抓到 2 次残缺名；遗留的 tsx 子进程已手动清理。


### 修复内容（方案 B + A）

- 工具 `write_roadmap` 改名为 `create_roadmap`，与描述 "Create the initial Roadmap" 一致：
  - 导出符号和文件一并改名：`CREATE_ROADMAP_TOOL_NAME`、`CreateRoadmapTool`、`createCreateRoadmapTool`、`src/tools/builtins/roadmap/create-roadmap.ts`；
  - Main 提示词、`modify_roadmap` 的引导文案、demo / longterm 脚本、测试、README 和 `backend-plan.md` 同步更新；
  - 历史开发记录保持原名不改；前端没有引用这个工具名；运行时没有持久化的旧会话，不需要迁移。
- 工厂函数沿用 `create` + 工具名的约定（同目录有 `createModifyRoadmapTool`、`createReadRoadmapTool`），所以名为 `createCreateRoadmapTool`。
- 恢复策略：模型仍可能产生残缺名，此时由 BUG-005 修复后的 `unknown-tool` 报错（附可调用列表与重试提示）引导模型在同一回合重试。验收口径：残缺名允许出现，但必须在同回合恢复，不得出现未恢复错误。
- 未采用：适配层猜测修复名字（方案 D）。推理服务侧校验函数名或约束解码（方案 C）不在本仓库控制范围内，作为上游改进建议保留。

### 修复后验证

- 本机：`pnpm typecheck` 通过；`pnpm test` 84 个文件、485 个用例全部通过；`rg` 确认 `src`、`tests`、`scripts`、README 中没有旧名残留。
- 受控对照（使用同一个稳定复现的请求，只替换工具名）：

| 条件 | `write_roadmap` | `create_roadmap` |
|---|---|---|
| 默认温度，各 6 次 | 6/6 残缺 | 0/6 |
| 温度 0，各 3 次 | 3/3 残缺 | 0/3 |

- 全流程真实验收（`qwen3.8-27b`，thinking 开启，Main 提示词规则 2 保留，抓包钩子检查全部工具名，共 119 次模型请求）：

| 运行 | 结果 | 残缺名 |
|---|---|---|
| goal 第 1、3、4、5 轮 | 8/8 回合通过 | 第 4 轮 `extract-goal` 第 2 回合出现 1 次 `create_
<parameter=reason`，同回合恢复 |
| goal 第 2 轮 | 7/8；`extract-goal` 第 2 回合 blocked | 0；失败原因是推理耗尽 8192 输出 token（max-tokens），与本 Bug 无关，另登记为 BUG-007 |
| longterm | 10/10 回合通过，0 个未恢复错误 | 0 |

- 对比：改名前同口径 5 轮共 15 个规划回合，出现 3 次残缺名；改名后 14 个进入规划的回合中出现 1 次。样本量不足以给出精确比率；降幅的主要证据是受控对照。
- 结论：改名大幅降低了触发率，但没有根治。同样的形态以 `create_` 前缀出现了一次，说明模型在“动词 + 下划线”之后插入换行的倾向仍然存在。残缺名出现时，已由 `unknown-tool` 反馈在同一回合内恢复。

### 剩余边界

- 只验证了 `qwen3.8-27b` 和单一部署；换模型后可能对其他名字敏感。
- 如需根治，需要推理服务侧对函数名做校验或约束解码。

<a name="bugfix-bug-008-shell-cancel"></a>

## 80：BUG-008 shell 取消后进程树漏杀

> 状态：**已修复**（2026-10-12，分支 `fix/bug-008-shell-cancel`）。2026-10-11 首次登记时仅排查；2026-10-12 采到失败现场、证实根因，用 Windows Job Object 修复。跟踪见 [Bug 跟踪表](../Bugs.md)。

### 现象与复现

- PR [#43](https://github.com/likeWind221/Navo/pull/43)（F10.1a）CI 的第 1、2 次运行中，`tests/tools/shell/execution.spec.ts` 的 “kills the process tree on cancellation and marks the result” 等满 vitest 默认 5 秒超时后失败；第 3 次运行通过。环境为 GitHub Actions `windows-2025-vs2026`，Node 24.21.0，shell 为 PowerShell。
- 该测试启动 `node -e "setTimeout(() => {}, 60000)"`，200ms 后取消；生产路径在 Windows 上同步执行 `taskkill /PID <shell> /T /F`，再等待子进程的 `close` 事件。
- 2026-10-11 在 CI 上做了 3 轮带诊断取证（PR #44、#45：取消时机扫描、完整套件重复运行，约 6 遍完整套件加 21 次专项取消），均未复现；诊断本身会改变时序。
- 2026-10-12 在本机复现：全量测试每轮先删 `node_modules/.vite` 冷启动，15 轮中 1 次挂起；热启动 15 轮 0 次。

### 已证实事实与根因

#### 2026-10-11 已证实

1. 正常取消约 0.3 秒；taskkill 返回 0，耗时 96–220ms，列出 PowerShell 及其 `node`、`conhost` 子进程均已终止；`exit` 与 `close` 相差不到 10ms。失败时等满 5 秒仍没有 `close`，是**挂起**而非变慢。
2. 两个 shell 测试文件并发不是触发条件，不采用“改成先后跑”。
3. 旁证：CI 和本机满载时，其他依赖 5 秒默认超时的进程类测试也会偶发超时。

#### 2026-10-12 采到的失败现场与根因（证实原假设 A）

- 挂起现场：taskkill 返回 0，shell 已 `exit`，但测试启动的 `node -e "setTimeout(() => {}, 60000)"` 仍存活，其父进程已死，并继承着 stdout/stderr 管道，因此 `close` 永不触发。
- **根因：** `taskkill /T` 先枚举进程树再逐个结束。若枚举时 pwsh 正在创建子进程，新进程不在列表中，成为孤儿存活。
- 漏杀率测量（启动后 200ms 结束）：本机 shell 解析为 Scoop 垫片 `C:\Users\likeW\scoop\shims\pwsh.exe` 时 9/10 漏杀；直接用真 pwsh 7/10；Windows PowerShell 5.1 为 0/10；启动 500ms 后再结束为 0/10。问题出在 pwsh 7 启动子进程的时机，与 Scoop 垫片无关。
- 两个生产后果，同一根因：
  1. 孤儿占着输出管道时，回合卡住到孤儿自行退出（BUG-008 的现象）；
  2. 不论是否占管道，被取消或超时的命令都会在后台继续运行。
- 排除：假设 B（taskkill 阻塞事件循环）与 C（管道关闭事件延迟）与现场不符：子进程实际存活。

### 修复内容

两层修复，前者兜底“卡住”，后者根除“继续运行”。

#### 1. 排空等待（WIP 提交 `ea209ba`）

- `src/tools/builtins/shell/execution.ts`：子进程 `exit` 后最多等 `SHELL_LIMITS.drainMs`（1 秒）让管道关闭，超时则销毁 stdout/stderr 并返回结果。
- 对照 DeepSeek Harness `D:\Program\Miracle\kernel\packages\subprocess\subprocess-local\src\spawn.ts` 中 `exit` 后的 pipeDrainTimer；差异：Harness 复用 `graceMs`（3 秒），这里单列 1 秒的 `drainMs`，因为测试默认上限只有 5 秒，且排空只是兜底。
- 只解决“卡住”，不解决漏杀进程继续运行。

#### 2. shell 自己进入 Job Object（本次）

- `src/tools/builtins/shell/job.ts` 生成 PowerShell 前置脚本，拼在每条命令之前（仅 Windows + PowerShell）：
  - 内嵌 C# 辅助类 `NavoShellJobV1`：`CreateJobObjectW` 建作业 → `SetInformationJobObject`（类别 9 `JobObjectExtendedLimitInformation`，`LimitFlags = 0x2000` 即 `JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE`，长度用 `Marshal.SizeOf`）→ `AssignProcessToJobObject(GetCurrentProcess())`。作业句柄存在静态字段里，只由 shell 进程持有（不可继承）。
  - 此后用户命令启动的所有子孙进程都自动在作业内。shell 一结束（被 taskkill，或正常退出），内核关闭最后一个作业句柄并结束作业内全部进程，不依赖枚举时机。
- **dll 缓存：** 首次编译后缓存为 `<jobDir>/navo-job-v1-<PSEdition>.dll`。`PSEdition` 为 `Core`（pwsh 7）或 `Desktop`（Windows PowerShell 5.1），两种 .NET 各一份，由脚本自行区分，Node 侧无需判断 shell 版本。
  - `jobDir`：Host 传入 `<NAVO_HOME>/cache/shell`（`NAVO_HOME` 默认 `~/.navo`），见 `src/host/config.ts` 的 `file.shellJobDir`；不经过 Host 创建工具时（测试、其他嵌入方）默认 `<os.tmpdir()>/navo/shell`。
  - 并发编译：先 `Add-Type -OutputAssembly` 写到 `*.<guid>.tmp`，再 `[IO.File]::Move` 改名（目标已存在会失败，同目录改名为原子操作）；失败说明别的命令已写好，删掉自己的临时文件，加载已有 dll。6 条命令并发冷启动实测：全部进入作业，目录只留一份 dll。
- **常驻路径只用 .NET 调用：** `[IO.File]::Exists` + `[Reflection.Assembly]::LoadFrom(...).GetType(...).GetMethod('Enter').Invoke(...)`。最初版用 `Test-Path` / `Join-Path` / `Add-Type -LiteralPath`，cmdlet 会触发模块自动加载，pwsh 7 上单条命令额外约 275ms，满载时被放大到约 1.5 秒；改为 .NET 调用后降到约 120ms。`Add-Type` 只在首次编译时使用。
- **失败退回：** 整段前置脚本包在 `& { try { ... } catch {} }` 中，作用域隔离、不输出、不改退出码。编译失败、目录不可写、环境禁止嵌套作业等情况下，命令照常执行，与修复前行为一致。taskkill `/T /F` 与排空等待不变，作为最后防线。
- 非 Windows、bash 路径不变（`ResolvedShellProfile.jobDir` 只在 win32 + powershell 时有值）。

#### 与 Harness 的差异

Harness（`subprocess-local/src/spawn.ts` 的 `taskkillProcessTree`）在 Windows 上只用 `taskkill /PID <pid> /T /F`，没有 Job Object。本方案超出 Harness，理由：已证实 taskkill 枚举存在竞态，pwsh 7 在启动后 200ms 结束时 7–9 成漏杀；Job Object 由内核保证整树结束，是 Windows 上唯一不依赖枚举时机的手段。选择“shell 自己进入作业”而非由 Node 创建作业，是因为 Node 没有原生 Job Object API，引入原生插件代价更大。

#### 需要知情的行为变化

命令结束时（正常退出、取消或超时），它在后台启动的进程也会一起被结束，例如 `Start-Process` 启动的服务、`detached` 子进程。需要长期运行的服务不能再通过一次 shell 调用留在后台。回归测试 “ends background processes together with the command” 固定了这一行为。

#### 测试

`tests/tools/shell/execution.spec.ts`：

- “leaves no descendant alive after cancellation or timeout”：200ms 取消与 500ms 超时，各用唯一标记 `navo-bug008-<uuid>` 启动 node，结束后用 `Get-CimInstance Win32_Process` 查残留，断言为 0。变异校验：同一测试去掉作业后 3/3 失败。
- “ends background processes together with the command”：`Start-Process` 启动的 node 随命令结束。
- “runs the command without a job when the helper cannot be prepared”：`jobDir` 指向一个文件，编译失败走退回路径；命令输出正常、stderr 为空，且辅助类型未加载。
- 保留排空回归测试，并显式关闭作业（`jobDir: undefined`）。否则作业会在 shell 退出时结束孤儿，排空路径测不到。
- `shellInvocation` 断言前置脚本位于用户命令之前，且路径中的单引号被转义；`tests/host/file-config.spec.ts` 覆盖 `shellJobDir` 跟随 `NAVO_HOME`。
- shell 两个测试套件显式设 30 秒超时（`SHELL_TEST_TIMEOUT_MS`）。修复前满载全量测试中，简单 shell 命令已需 2–2.8 秒；本修复后，每个文件的第一条命令还要在满载下承担一次性编译。冷启动 15 轮实测 shell 用例 p50 1.4 秒、p95 6.7 秒、最大 10.4 秒（首条用例，含编译），已超过 5 秒默认值。30 秒仍能识别真正的挂起（挂起是永不返回）。做法与 F10.1a 给 Host 进程测试设显式超时相同。

### 验证结果与边界

本机：Windows 11 Pro 10.0.26200，Node 22.23.1，pwsh 7（Scoop）与 Windows PowerShell 5.1。

- `pnpm typecheck` 通过；`pnpm test` 全量 505 项通过。
- 漏杀对照（启动后 200ms 取消，各 10 次）：pwsh 7 有作业 0/10、无作业 8–10/10；5.1 有作业 0/10、无作业 0/10。冷编译那一次（首次运行）同样进入作业。
- 单条命令增加的耗时（空闲，dll 已缓存，各 6 次中位数）：pwsh 7 约 +120ms（261 → 383ms）；5.1 约 +50ms。首次编译一次性开销：pwsh 7 约 1–3 秒，5.1 约 0.7 秒。满载全量测试中按 CPU 争用放大。
- 冷启动多轮全量测试：每轮先删 `node_modules/.vite` 和作业 dll 缓存（比 CI 更冷），共 40 轮。前 15 轮在 shell 套件超时为 15 秒时运行，后 25 轮为 30 秒，每轮结束 2 秒后按命令行特征查残留 node。结果：0 挂起、0 残留；39 轮 505/505 通过，1 轮（30 秒设置下的一次 `pnpm test`）报 1 项失败。那次未保存失败用例名称，随后热启动重跑通过，之后的 24 轮冷启动均未再现，归因未知，不能排除与 shell 无关的满载超时（见上文旁证 3）。对比修复前：冷启动 15 轮中 1 次挂起。
- CI：PR [#46](https://github.com/likeWind221/Navo/pull/46)。提交 `f08d84f` 的 CI 运行 [38253112720](https://github.com/likeWind221/Navo/actions/runs/38253112720) 跑了 3 次（原始 1 次 + 重跑 2 次，windows runner），均为 505/505 通过；本笔记提交后，最终提交的 CI 结果以 PR 为准。

未覆盖与边界：

- 命令在首次编译期间被结束，会在缓存目录留下空的 `*.tmp` 文件（本机观察到 1 个）。不影响正确性（dll 只经原子改名产生），目前不做清理。
- 5.1 的 `Add-Type` 编译会启动 `csc.exe`。编译发生在进入作业之前，若此时被取消，仍只靠 taskkill `/T` 清理。仅首次编译可能遇到。
- 宿主进程本身所在的作业若禁止嵌套或子作业，`AssignProcessToJobObject` 会失败并走退回路径，此时仍可能漏杀。本机与 CI 均未遇到。
- 非 Windows 路径未改动，未在本次重新验证 POSIX 进程组行为。

### 后续

- 无必须跟进项。若出现嵌套作业失败或长期运行服务的需求，再评估“退回路径时补杀残留”或为后台服务提供独立工具。

<a name="bugfix-bug-009-namespace"></a>

## BUG-009 Responses namespace 缺少 description

### 现象与复现

2026-10-13、Windows、Node 24.19.0、gpt-6-luna。M1.4 stdio Host 文本请求携带现有工具 Schema，公共 Responses 返回 HTTP 400 missing_required_parameter：Missing required parameter: 'tools[0].description'。

### 事实与假设

确认 src/llm/protocols/responses/request.ts 的 namespace 只有 type/name/tools。服务端明确指出缺失字段，补齐后同一装配文本和 read 续接成功，根因置信度高。M1.2 离线 fixture 未核对该必填规则。

### 修复

namespace 增加 description: Tools executed locally by Navo.，协议回归断言该字段。工具名、namespace、call_id 和 replay 不变。HTTP 失败保留机器码与受限诊断。作为 M1.4 集成必需的最小协议补齐随 Step 串行交付。

### 验证与边界

真实文本、read package.json -> 工具回传 -> 回答通过；取消、重启凭据复用、主动刷新后推理通过。本机 pnpm typecheck 和完整 96 文件/585 测试通过。未验证其他账号/模型。

关闭条件为不再因 description 拒绝、真实文本/read 续接通过、协议回归与本机/当前 head CI 通过。全部关闭条件已满足，PR #54 的 head fb9b179 经必需 verify CI 38375378364 通过并 squash 合入 master 849a126；状态见 [Bug 表](../Bugs.md)。

### 后续

2026-10-13 17:20:52（北京时间），[PR #54](https://github.com/likeWind221/Navo/pull/54) 已合入，BUG-009 关闭；不扩大协议范围。

<a name="bugfix-bug-010-roadmap-schema"></a>

## 95：BUG-010 Roadmap 工具参数与运行时约束不一致

日期：2026-10-14 排查，2026-10-15 尝试修复后回退；同日删除控制节点完成修复实现。状态：离线验证通过，待真实模型验收，未勾选。

### 现象与复现

F5.4 真实 Electron 验收使用 `gpt-6-luna`，分别创建预填目标和目标留空的 Project。两条路径都完成了 Main 多轮对话与目标确认，目标留空路径成功执行 `set_project_goal`；随后两条路径的 `create_roadmap` 都连续失败，Roadmap 保持为空。

界面文本记录的 8 次失败全部落在 `nodes[0]`：6 次为 control 节点携带 `goal` / `done_when`，2 次为 work 节点携带 `control`。F5.4 只保留了界面文本（f5.4 worktree 的 `frontend/qa-output/f5-4-real-results.json`），没有原始工具参数。

### 已证实事实与根因

- 根因已确认：工具向模型公布的 Schema 是单个扁平对象，`goal`、`done_when`、`control` 对任何 `kind` 都合法，“仅属于某类节点”只写在字段描述里；运行时解析器按互斥联合拒绝跨分支字段。模型的参数符合公布的 Schema，却违反了模型看不见的约束。
- `ToolService` 已用同一份 Schema 做结构校验（`src/tools/schema.ts`），支持 `type / enum / properties / required / additionalProperties / items`，不支持 `anyOf`。
- 控制节点不是纯展示：必填前驱未完成或跳过时，后继不会解锁（`src/roadmap/graph.ts` 的 `requiredBefore`），控制节点又不能执行，只能由 Human 确认或跳过。因此 required 控制节点等于人工关卡，optional 控制节点不阻塞。
- 推测（未证实）：模型把扁平 Schema 理解为“每个字段都填”。gpt-6-luna 的原始参数仍未取得。

DeepSeek Harness 对照（本机 `D:\Program\Miracle\kernel`，commit `277c141`）：`packages/core/tools/src/schema.ts` 的 `validateArgs` 用同一份声明生成模型 Schema 并校验参数，Navo 已是同一机制；Harness 的工具输入基本为扁平参数，`oneOf` 主要用于输出 Schema。`packages/goal/tool-goal/src/index.ts` 的 `update_goal` 同样用“valid only with action edit”式条件字段，Harness 没有可直接采用的更优形状，本次在其基础上把条件字段从结构上去掉。

### 修复内容

2026-10-15 在分支 `fix/bug-010-roadmap-schema` 上尝试过一版修复，经 Qwen 对照后按用户决定**整体回退，未合入任何生产代码**。尝试内容：

- `create_roadmap` 参数改为 `reason`、`work_nodes`、`checkpoints`，两类条目都是全部字段必填、`additionalProperties: false` 的扁平对象，去掉 `kind` 和条件字段；跨分支字段改由 `ToolService` 的结构校验直接拒绝。
- Navo 自动生成 optional 的 start / end 控制节点，展示顺序按依赖做稳定拓扑排序；工具描述附带最小正确示例，未知依赖的报错列出已知 key。
- 未做 strict 开关：Qwen 端点接受 `strict` 字段，但对照看不出服务端是否强制约束；gpt-6-luna 额度用尽，无法探针。

### 验证结果与边界

环境：本机 Windows，`qwen3.8-27b`（`http://192.168.99.2:8090/v1`，thinking 开启），`scripts/goal.ts` 的 5 个场景，其中 3 个会创建 Roadmap；改前、改后各 5 轮，改前在 master 快照上跑，统计每个 Turn 第一次 `create_roadmap` 是否通过。

| | 首调合法 | 调用总数 | 最终建成 Roadmap |
|---|---|---|---|
| 改前（`nodes` 单数组） | 14/15 | 17 | 15/15 |
| 改后（`work_nodes` + `checkpoints`） | 12/15 | 19 | 15/15 |

- 改前唯一失败：漏填 `required` / `key`，第 3 次调用成功。
- 改后 3 次首调失败：2 次 `work_nodes` 被序列化为字符串，且字符串本身是坏的 JSON（一次把 checkpoints 内容写进了 `work_nodes`，`checkpoints` 参数缺失），服务端只能原样当字符串传过来；1 次 `goal` 为空，同回合修正。另有一轮在两次失败后把计划缩成 1 个节点。推测 Qwen 按参数逐个输出时，在两个大数组参数的交界处容易写乱；单数组时未出现。
- 改后本地 `pnpm typecheck` 通过，Roadmap / Host / 集成测试通过；auth 与 standalone Session 用例在 master 快照上同样失败，属于本机沙箱环境问题。
- 未验证：gpt-6-luna（额度用尽），所以没有证据表明这版能修复 BUG-010 本身。
- 额外发现：控制节点不是纯展示。required 控制节点不能执行，只能由 Human 确认或跳过，它未完成时后继不会解锁，等于人工关卡（`src/roadmap/graph.ts` 的 `requiredBefore`）。


### 2026-10-15 复现：gpt-6-sol（F10.5 真实验收）

- 环境：`scripts/rework.ts`，ChatGPT 订阅，`gpt-6-sol`，`maxSteps: 16`，`maxModelRetries: 0`；本机 Node 22.23.1。
- 第 1 回合 Main 复述目标并请求同意，未规划，符合预期。第 2 回合用户同意后，Main 先 `read_roadmap`，之后 15 次 `create_roadmap` 全部被拒，回合在 16 步上限处 `blocked`，没有创建 Roadmap。
- 15 次失败的原始参数形态相同：`kind: "work"` 的 evidence 节点同时带 `"control": "checkpoint"`，错误均为 `nodes[0].control is valid only for control Nodes.`。收到这条报错后，模型 15 次都没有删掉该字段，只是改写了 `reason`。
- 结论：BUG-010 的直接失败点（扁平 Schema 允许跨分支字段，约束只写在描述里）在 gpt-6-sol 上同样成立；而且这次只出现了 work 节点误带 `control` 这一种形态。同一字段被连续拒绝 15 次，说明仅靠报错文案无法让该模型自行恢复。
- 证据：本机 scratchpad `rework-run1/02-01-plan.json`、`failure.json`（未入库）。

### 后续

- BUG-010 保持未修复。再次修复时须同时满足：gpt-6-luna 不再出现跨分支字段，且 Qwen 首调合法率不低于 14/15 基线。
- 已评估、待选的方向：单个 `work_nodes` 数组加必填的 `review_after`，由 Navo 插入 checkpoint；或单数组加 `type`，让 checkpoint 也带目标与验收标准（需要改 Node 领域模型）。
- 订阅额度恢复后，先取得 gpt-6-luna 失败调用的原始参数，再定方案。
- 修复验收需同时覆盖 gpt-6-sol：F10.5 真实验收在它上面被本 Bug 阻断。

### 2026-10-15 修复：删除控制节点

#### 修复内容

- 用户决定不再在 Schema 上拆分 work / control 分支，而是整体删除控制节点（start / end / checkpoint）。理由：start / end 只起展示作用；required checkpoint 是人工关卡，但 F10.4 起每个 Node 都要由 Human 或 Main 确认后才解锁后继，已经覆盖该关卡。设计记录见 [78](ProjectRuntime.md#devlog-f10-0-design) D12。
- `create_roadmap` 的 `nodes[]` 条目为 `key / title / goal / done_when / required / depends_on`，全部必填、`additionalProperties: false`；`modify_roadmap` 的 `add_node` / `edit_node` 去掉 `kind` / `control`。Schema 中不再存在只对某类节点合法的字段，公布的 Schema 与运行时约束一致，多余的 `kind` / `control` 由 `ToolService` 结构校验拒绝。
- Node 模型、创建输入与新事件只有工作节点；公共契约 `NodeV1` 在 v1 内去掉 `kind` / `controlPurpose`（前端未消费这两个字段，`frontend-plan.md` 已登记）。
- 旧数据（方案 A）：不改写已存事件。恢复计划丢弃首个事件为 `control-created` 的 Node 历史（`src/storage/recovery.ts`），Roadmap 重放把 `前驱 -> 控制节点 -> 后继` 旁路为 `前驱 -> 后继`（`src/roadmap/legacy.ts`、`projector.ts`）；引用过旧控制节点的活跃 Project 在启动时解锁依赖已满足的 Node。已知边界见 [78](ProjectRuntime.md#devlog-f10-0-design) D12。
- 分工：RPC 契约、后端、前端计划分别由三个子 Agent 修改，编排者统一验收并维护本笔记、Bug 表与索引。
- 文件规模：`src/storage/recovery.ts`（350 行）与 `src/tools/builtins/roadmap/modify-roadmap.ts`（373 行）本次之前已超过 300 行，本次前者 +15、后者 -37。前者只负责构建恢复计划，后者是一个工具的 Schema、解析与失败文案，均为单一变化原因，本次不拆分。
- DeepSeek Harness 源码不在本次运行环境中，未重新对照；沿用上文结论（Harness 工具输入同为扁平参数，无更优形状）。

#### 验证结果与边界

- 环境：云端容器，Node v22.22.0。
- 后端：`pnpm typecheck` 通过；`pnpm test` 656 通过、6 失败、3 跳过。6 项失败位于 `tests/host/process.spec.ts` 与 `tests/tools/shell/execution.spec.ts`，在同一容器的 master 上同样失败（shell / 进程信号环境问题），与本次无关。
- RPC：`pnpm vitest run --config rpc/vitest.config.ts` 46/46 通过，含携带 `kind` / `controlPurpose` 的 Node 被拒绝。
- 前端：`frontend/` 下 `pnpm typecheck` 通过，`pnpm test` 135/135 通过。
- 新增回归：`tests/roadmap/legacy.spec.ts` 覆盖旧数据库（start -> A -> required checkpoint -> B，后续变更加入 end，以及旧控制节点上的确认、改定义和 Roadmap 更新事件）恢复为 [A, B]、边 A -> B，B 解锁，已存记录不变，恢复后的新变更在再次重启后重放一致；`create_roadmap` / `modify_roadmap` 测试覆盖新形状与多余字段拒绝。
- 未验证：真实模型。关闭本 Bug 仍需在本机完成：Qwen `scripts/goal.ts` 5 轮首调合法率不低于 14/15；gpt-6-luna 与 gpt-6-sol 能创建 Roadmap；随后重跑 `scripts/rework.ts` 完成 F10.5 真实验收，以及 F5.4 预填 / 空目标 Electron 真实验收。

### 2026-10-15 真实模型复验（云端容器）

- 环境：Claude Code 云端容器，Node v22.22.0，ChatGPT 订阅（容器内登录），命令均带 `NODE_USE_ENV_PROXY=1`（Node 内置 `fetch` 默认不走容器代理）。
- gpt-6-luna，`scripts/goal.ts` 5 个场景：全部通过（`{"failed":[]}`）。3 个规划场景各 1 次 `create_roadmap`，首调全部合法（3/3，0 次被拒），分别创建 3–4 个工作节点（链式或菱形依赖，每节点 2–3 条完成标准）；闲聊与模糊意图场景未提前规划。修复前 F5.4 中 luna 的 8 次调用全部被拒。
- gpt-6-sol，`scripts/rework.ts`：确认与规划回合通过，首次 `create_roadmap` 即创建 evidence -> synthesis 两个必选工作节点，0 次被拒（修复前 15 次全部被拒）。
- 第 3 回合起 F10.5 场景未通过，与本 Bug 无关：evidence 节点读到 draft.txt 中 “Source: not recorded” 后判断完成标准未满足，按 `submit_completion` 说明（“认为目标完成时提交”）拒绝提交，改用 `send_to_main` 报告缺少来源；场景期望它提交后由 Main 返工。需另行决定场景或 Node 提交语义。
- 复验中发现 #63 漏改：`scripts/rework.ts` 仍按 `node.kind === "work"` 查找节点，导致规划成功后报 `Missing node evidence`；该脚本不在根 tsconfig 的 include 中，typecheck 未覆盖。已删除这两处判断并把脚本加入 include（用包含全部 `scripts/**` 的临时 tsconfig 检查，修复前恰好报这 2 处错误，修复后无错误）。
- 基础设施噪声：多次运行的首个请求收到 HTTP 520（Cloudflare），模型未执行，不计入结论；探测请求同期均为 200，原因未查明。最后一次运行在 Navo 外层包装 `fetch`，对 520 透明重试至多 3 次，实际未触发。
- 证据（未入库）：容器 scratchpad 的 `goal-luna2/`、`rework-sol5/` 与各 `*-520/` 目录。
- 仍未验证：Qwen 本机 5 轮首调合法率对照、F5.4 预填 / 空目标 Electron 真实验收（需本机），因此 BUG-010 保持未勾选。

### 2026-10-15 修复：拆分 Roadmap 修改工具（同一根因）

#### 现象与根因

- F10.5 场景调整后（第 2 回合由 Human 明确要求 Node 先提交未标来源的草稿），gpt-6-sol 走到第 6 回合：Main 判完成后想用 `modify_roadmap` 的 `edit_node` 改写 synthesis，连续 13 次被拒，回合在 16 步上限处 blocked。
- 根因与本 Bug 相同：`modify_roadmap` 用 `action` 区分 6 个动作，公布一个扁平 Schema，非当前动作的字段只在运行时由 `assertOnly` 拒绝。sol 每次为所有字段填占位值（`key: ""`、`depends_on: []`、`index: 0`、`from_node_id: ""` 等），报错后只改写 `reason`。该拒绝规则在删除控制节点前已存在，不是回归。

#### 修复内容

- 按行业惯例（参数互不重叠的动作拆为单一职责工具；严格 Schema 下字段全部必填，可选值用可为 null 表达）把 `modify_roadmap` 拆为：`add_node`（`index` 为 `["integer","null"]`，null 追加到末尾）、`edit_node`、`remove_node`、`set_dependency`（`connected` 为 true 连接、false 断开）、`reorder_nodes`。每个工具只公布自己的参数，全部必填、`additionalProperties: false`，多余或缺失字段由 `ToolService` 结构校验拒绝。
- 代码：共用部分（Main 身份校验、`base_version` / `reason`、错误提示、结果渲染）在 `src/tools/builtins/roadmap/modify.ts`；`modify/node.ts`、`modify/graph.ts` 各放三个、两个工具；原 373 行的 `modify-roadmap.ts` 删除。`src/tools/schema.ts` 新增 `[string|number|integer|boolean, "null"]` 类型支持。Main 工具从 13 个变为 17 个。
- 未采用：把空字符串 / 空数组视为未填（Schema 与运行时再次分叉，且 `index: 0` 无法区分）；`anyOf` 联合（`ToolService` 不支持，且 Qwen 在复杂结构上易写坏）。
- 复验中另发现 Node 提交规则缺口：Node 提示写“Do not submit clearly unfinished work”，sol 在 Human 明确要求提交复核时仍拒绝（两次运行中一次照做、一次拒绝）。经用户同意，Node 提示与 `submit_completion` 说明补充：Human 明确要求时提交，并把未满足的标准标为未满足、写明缺什么；Node 仍不会主动提交未完成作业。
- 场景调整（`scripts/rework.ts`，经用户选择方案 A）：draft 保持未标来源，第 2 回合由 Human 要求先提交复核；节点标题匹配改为不区分大小写（sol 曾把标题写成 `Evidence`）。

#### 验证结果与边界

- 离线：`pnpm typecheck` 通过（另用覆盖 `src`、`tests`、全部 `scripts/**` 的临时 tsconfig 检查无错误）；`pnpm test` 662 通过、6 失败、3 跳过，6 项为容器环境已知失败；rpc 46/46。新增测试覆盖五个工具的行为、原样回放 sol 的占位字段被拒、`index: null` / `index: 0`、缺少 `connected` 被拒、可为 null 类型的校验与非法组合，以及 Node 提示中的新规则。
- gpt-6-sol F10.5（`scripts/rework.ts`）：前 6 个回合通过——首次 `create_roadmap` 成功；Node 按要求提交草稿；Main 判返工；重启前后状态一致；Node 补交；Main 判完成并首次 `edit_node` 即成功（拆分前 13 次被拒）。第 6 回合 Main 选择把 synthesis 改为“暂定推荐并说明需独立验证”，而非新增验证节点，未满足场景断言，第 7–11 回合未执行；经用户决定暂不继续调整场景。
- gpt-6-luna 回归（`scripts/goal.ts`，拆分与提交规则修改后）：5 个场景全部通过，3 次 `create_roadmap` 首调均合法。
- 基础设施噪声：多次运行中 `/v1/responses` 间歇返回 HTTP 520，外层 `fetch` 包装透明重试后均为 200，不影响模型行为；原因未查明。
- 仍未验证：Qwen 本机首调合法率（工具形状变化，需重测基线）、F5.4 预填 / 空目标 Electron 真实验收、F10.5 第 7–11 回合。BUG-010 保持未勾选。

<a name="bugfix-bug-011-restart-order"></a>

## BUG-011 重启后节点与资源列表顺序改变

2026-10-15 已在 `fix/bug-011-restart-order` 修复，见文末“修复记录”。

### 现象与复现

F10.5 离线长程场景（`tests/integration/rework.spec.ts`）在第一次重启前后比较 `nodes.getByProject` 时失败：重启前顺序为 evidence、synthesis（创建顺序），重启后 synthesis 排在前面。两个节点的内容逐字段相同，只有顺序不同。资源列表 `resources.listByProject` 的顺序同样会变。

复现：创建同一 Project 下的多个节点或资源，关闭 App 后用同一个数据库文件重新打开，再比较列表顺序。是否改变取决于随机 UUID 的大小，因此并非每次都出现。

### 已证实事实与根因假设

- 已证实：恢复时以 `ORDER BY owner_id, seq` 读取事件（`src/storage/recovery.ts`、`src/storage/database.ts`），owner 即节点或资源的 UUID。各 Store 按读取顺序插入 `Map`，而列表按 `Map` 的插入顺序返回（如 `src/node/store.ts` 的 `getByProject`）。所以重启前列表是创建顺序，重启后变成 UUID 顺序。
- 已证实不受影响：Project 列表 RPC 按 `createdAt` 排序；Mailbox 只有一个 owner，序号连续。
- 影响面（根据代码推断，未在 UI 上观察）：`project.resources` RPC 返回的资源顺序、Main 系统提示中的项目事实（`src/project/session.ts`）、节点上下文里的可见资源、复盘清单里的资源顺序都会在重启后改变。数据本身不受影响；可能的后果是前端列表跳动、模型提示前后不一致。

### 修复内容

无。F10.5 测试暂时按 ID 排序后再比较，并引用本笔记。

### 验证结果与边界

- 在本机 F10.5 场景中观察到节点顺序改变。资源顺序是否改变取决于 UUID，本次未单独构造用例。
- 尚未判断各列表应采用哪种顺序：创建顺序（例如按全局 rowid 或首个事件的时间）还是由调用方显式排序。

### 后续

- 关闭条件：重启前后 `getByProject`、`listByProject` 及依赖它们的 RPC 和模型上下文保持同一顺序；补充重启顺序回归测试；之后把 F10.5 测试中的排序比较改回严格比较。
- 修复从最新 master 新建 `fix/bug-011-restart-order` 分支。

### 修复记录（2026-10-15）

#### 现象与复现

同上。修复前把读取顺序临时改回 `ORDER BY owner_id, seq`，新增的两条回归测试与改回严格比较的 F10.5 场景三项全部失败，确认测试能捕获该问题。

#### 已证实事实与根因

- 根因已确认：`events` 表按 `owner_id` 排序读取，所有以 owner 为键的 `Map`（Node、Session 等）在重启后都变成 ID 顺序；重启前是 append 顺序。
- 资源列表实际不受影响：资源事件的 owner 是 Project，同一 Project 内按 `seq` 回放，`ResourceStore` 的 `orders` 本来就是创建顺序。排查笔记中“资源顺序同样会变”是推断，未成立。F10.5 中资源排序比较一并改回严格比较。
- 依赖链：`project.resources` RPC（`src/host/project.ts`）、复盘清单（`src/project/checklist.ts`）读 `listByProject`；Main 项目事实（`src/project/session.ts`）、Roadmap 工具视图、Mailbox 读 `getByProject`。它们都直接取 Store 列表，不再各自排序，所以修好 Store 恢复顺序即可。

#### 修复内容

- `src/storage/schema.ts` 新增唯一的历史读取语句 `EVENT_HISTORY_QUERY`：`ORDER BY min(rowid) OVER (PARTITION BY owner_id), seq`，即按每个 owner 第一条事件的 rowid（全局写入顺序）排列 owner，owner 内仍按 `seq`。
- `src/storage/database.ts`（`loadEvents`）、`src/storage/recovery.ts`（`readHistories`）、`src/storage/session.ts`（`recoverSessions`）三处原本各写一份 `ORDER BY owner_id, seq`，改为共用该语句，读取顺序只在一处定义。
- 取舍：不新增 `created_at` 列或排序字段，也不改 schema 版本。`events` 是普通 rowid 表，事件只追加不删除，rowid 单调，可直接作为创建顺序。不在各调用方显式排序：调用方很多，且创建顺序正是重启前的既有行为。

#### 验证结果与边界

- 本机 Windows，Node v22.23.1（仓库要求 ≥ 24，CI 使用自身版本）：`pnpm typecheck` 通过；`pnpm test` 107 个文件 667 项通过。
- 回归测试：`tests/storage/database.spec.ts`“reopens owners in the order of their first stored event”（交错写入 c、a、c、b、a，重启后顺序为 c、a、b 且与重启前一致）；`tests/node/store.spec.ts`“keeps Project Nodes in creation order after reopening storage”（8 个随机 UUID 节点，重启前后 `getByProject` 完全相等）。`tests/integration/rework.spec.ts` 和 `scripts/rework.ts` 的 `state()` 去掉按 ID 排序，恢复严格比较。
- 边界：schema v1 升级到 v2 时用无 `ORDER BY` 的 `INSERT ... SELECT` 复制，旧库的原始写入顺序可能已丢失，无法恢复，只保证此后重启顺序稳定。若将来对数据库执行 `VACUUM`，rowid 可能被重新编号；当前代码不执行 `VACUUM`。UI 上的列表跳动没有在 Electron 中实际观察。

#### 后续

- 关闭条件已满足：重启前后列表与依赖它们的 RPC、模型上下文顺序一致，有回归测试，F10.5 改回严格比较。PR 当前 head 的 CI 结果以 PR 为准，失败则取消勾选。

<a name="bugfix-bug-012-autorun-acceptance"></a>

## BUG-012：AutoRun 真实验收入口与输入不完整

### 现象与复现

2026-10-16 本机验收 PR #70 时发现 `scripts/autorun.ts` 定义 `main()` 后未调用，直接执行只加载声明而不运行验收。补齐入口后，原场景没有提供输入文件或共享 Resource：首个 Node 提交“没有材料”，第二个 Node 请求上游材料后反复等待，不能作为有效的完成证据。

跟踪入口：[Bug 跟踪表](../Bugs.md)。本问题属于 F11.4 尚未合入的验收脚本，随同一 Step 修正，不修改已合入的 AutoRun 生产实现。

### 已证实事实与根因假设

- 缺少 `main()` 调用由源码确认；此前 CI 通过不能证明真实入口执行过。
- 原场景的 Workspace 为空、Resource 列表为空；第二个 Node 的目标要求读取未交接的上游内容。模型输出与 SQLite 现场确认该阻塞。
- 本次不据此判断生产调度的等待策略正确与否，也不扩展生产修复范围。

### 修复内容

- 调用 `main()`，顶层失败设置非零退出码。
- 准备标为虚构的 `2 + 3 = 5` 输入文件，将其注册为 Main 所有、Project 内公开的 Resource；两个 Node 明确读取同一份材料，依赖关系仍要求先完成上游复盘。
- 两个 Node 的验收标准都要求计算结果及来源；最终断言两个 Node 均经 Main 判定 complete。
- 成功和失败均保存每个 Main / Node Turn 的模型请求、工具参数与结果、错误及 Project 状态；复用现有 `captureTurn` 去除 reasoning，不保存凭据。

### 验证结果与边界

- 初始连接失败保留于 `%TEMP%/navo-f114-acceptance-20261016/failure.json`；仅设置 `NODE_USE_ENV_PROXY` 或经 tsx CLI 传递选项的尝试仍失败。
- 使用 Node 24.19.0 直接执行 `node --use-env-proxy --import tsx scripts/autorun.ts` 后，真实请求正常发出。
- 原空输入场景由操作方停止；SQLite 事件现场保留于 `%TEMP%/navo-f114-acceptance-direct-20261016/fixture-blocked.json`。不得算为通过。
- 修正后的本机检查和真实结果见 [105：F11.4 验收记录](Automation.md#devlog-f11-4-autorun-acceptance)。
- 修正后类型检查与 695 项完整测试通过；`gpt-6-sol` 在 2 个 Node Turn、2 个 Main Review 后以 `roadmap-complete` 结束，两个节点均被判 complete。4 份 Turn evidence、11 次模型请求、0 个记录错误。
- 代码提交 `17ee6e3` 的 [CI 38904406198](https://github.com/likeWind221/Navo/actions/runs/38904406198) 已通过，BUG-012 达到关闭条件；收口文档提交继续经过当前 head CI 后才合并。

### 后续

随 PR #70 收口；F11.3 Electron 与 BUG-010 的既有关闭条件不在本次范围。

<a name="bugfix-bug-013-autorun-desktop"></a>

## BUG-013：AutoRun 桌面验收阻塞

### 现象与复现

2026-10-16，基线 master `e1afdcf`。Frontend web typecheck 在 `projectFailureMessage` 报 TS2366；默认前端测试 21 文件、135 项通过，但不包含 AutoRun handler 测试。

跟踪：[bug-plan.md](../Bugs.md)。本次由当前 Agent 串行维护共享计划与索引，只修改前端能力和验收记录，不修改后端生产实现。

### 已证实事实与根因假设

- 公共错误联合已加入四个 AutoRun code，但 Renderer 的穷尽 switch 没有对应分支，类型检查失败。
- AutoRun 测试使用 `handler.test.ts`，而 `frontend/vitest.config.ts` 只发现 `.spec.ts`，因此默认检查漏跑四个已有场景。
- `frontend/src` 尚无 AutoRun 控件；F11.3 的实际交付范围是公共 API 与 Electron bridge，不能据此声称正式页面按钮已验收。

### 修复内容

补齐四个错误提示，将已有测试移为 `autorun.spec.ts`。新增独立 Electron 验收入口，通过正式 preload / IPC 和 Mock Kernel Host 的真实领域服务验证公共契约；不修改后端或新增正式页面功能。

### 验证结果与边界

修正后前端 node/web typecheck、22 文件 139 项测试、生产构建通过；根目录 typecheck、112 文件 695 项测试通过。Electron 44.2.0 实际 preload/IPC/Host 调用断言全部通过，退出码 0，详见 [108](Automation.md#devlog-f11-3-desktop-acceptance)。修复前结果与验收夹具失败现场均保留，不能计为通过。

正式页面尚无 AutoRun 控件；这次不证明视觉交互。未调用真实模型，完成状态由 Human skip 夹具产生；真实模型自动完成证据沿用 F11.4。

### 后续

代码 head `a6859a8` 的 [CI verify](https://github.com/likeWind221/Navo/actions/runs/38907912137) 已成功，93 秒；[PR #71](https://github.com/likeWind221/Navo/pull/71)。本机与 CI 达到本项关闭条件，BUG-013 关闭；收口文档提交仍执行当前 head CI 门禁。F12 未开始。

<a name="bugfix-bug-014-compaction-acceptance"></a>

## BUG-014：长程压缩验收要求 Node 使用未开放的 write

> 日期：2026-10-18
> 状态：真实 JSON 交接、暂停 / 重启及两 Node / Main 完整验收通过，关闭
> 跟踪：[bug-plan.md](../Bugs.md)；阶段记录：[117](SessionContext.md#devlog-f12-7-acceptance)

### 现象与复现

F12.7 真实验收使用 `gpt-6-sol`、本地自动压缩阈值 32768，要求 Node A 读取十批虚构材料后写 `out/summary.json`、注册 Resource 并提交完成，Node B 读取结果核对。Node A 完成三次 pressure 压缩，暂停与重启比较通过，但始终无法生成文件，反复报告缺少 write；48 次模型调用预算耗尽后 AutoRun 暂停，脚本非零退出。

- 环境：Windows / bundled Node 24.19.0；代理使用 Node `--use-env-proxy`。
- 命令：`NAVO_EVIDENCE_DIR=<evidence> node --use-env-proxy --import tsx scripts/compaction.ts`。
- 耗时 358262ms，48 次实际模型请求（3 次摘要）；第 49 次尝试在本地拒绝，不调用 provider。
- 证据：`C:/Users/likeW/AppData/Local/Temp/navo-f127-real-20261018/`，含 `preflight.json`、`before-restart.json`、`restart.json`、`failure.json`、`capability-diagnostic.json`。
- 日志：`C:/Users/likeW/AppData/Local/Temp/navo-f127-real-20261018-run.log`。
- 保留数据库：`C:/Users/likeW/AppData/Local/Temp/navo-f127-storage-emScrA/navo.db`。
- 保留 Workspace：`C:/Users/likeW/AppData/Local/Temp/navo-f127-workspace-XY4qLY`。

### 已证实事实与根因假设

- 根因置信度高：`src/node/profile.ts` 的 `NODE_AGENT_TOOL_NAMES` 没有 write，`allowFileRead` 只增加 read；注册了全局文件工具不等于将写工具授权给 Node。
- 实际第一个任务请求公开的工具为 web_search、read、web_fetch、register_resource、fetch_resource、update_resource、delete_resource、send_to_main、submit_completion，确实没有 write。
- 脚本 `scripts/compaction/protocol.ts` 的任务要求却依赖 write；`preflight.ts` 检查固定开销、数据量和读取预算，没有核对任务依赖能力是否公开。
- 三次 register_resource 失败均为源文件 `out/summary.json` 不存在（ENOENT）；文件到退出仍不存在。模型明确表示无法写文件，不是把未完成虚报为完成。
- 压缩及恢复证据：39242→18301、39964→18401、32837→11249；重启前后实际请求数均为 14，显式 start 后才继续。
- 当前证据不能把任务未完成归因于摘要遗忘、压缩算法或 Node 本身应当拥有文件写权限；这是验收协议与已开放能力的错配。

### 修复内容

未修改生产权限或验收协议，未重跑真实模型。Codex 的方案和审核遗漏了 Node 的工具白名单限制；本记录保留失败，不通过扩权或伪造文件使本次结果通过。

拟采用下列最小修订，待确认：

1. Node A 继续真实读取十批材料，在 `submit_completion.summary` 中提交严格 JSON 结果；不要求 write 或注册不存在的文件。
2. 第一次 AutoRun 在两次以上压缩后的回合边界暂停时，要求 Node A 已 submitted，脚本提取其真实 JSON，使用现有严格数值校验器核对后，将原始模型结果落盘为下游输入。证据明确 `writer=acceptance-harness`，不把脚本落盘说成 Agent 文件能力。
3. 脚本用现有 Main Resource API 发布并公开这份真实结果；不将标准答案写成模型输出。Node B 读取共享结果和三批原始材料，重新核对后在自己的 completion summary 提交严格 JSON。
4. Main 沿现有复盘流程分别判断两个 Node；脚本独立校验两个提交的数值、实际读取路径、至少两次 pressure 压缩、重启一致性及最终 roadmap-complete。
5. 预检查增加任务所需公开工具的核对；保持生产工具白名单、数据量、32768 压缩阈值、20 分钟与 48 请求上限。失败现场独立保存，不覆盖本次记录。

这项修订只改变验收材料交接与输出载体，不新增 Node 写文件权限。若用户选择新增 Node 写入能力，应单独设计权限与工具边界，不属于 F12.7 默认范围。

### 验证结果与边界

- 现有离线 3 文件、8 项通过；完整类型检查通过，完整后端 125 文件、779 项通过。它们证明离线压缩/AutoRun/恢复共同工作，不证明错误的真实验收任务可完成。
- 本次真实运行失败，F12.7 保持进行中；不合并阶段 PR、不开始 Phase 13。
- 实现与排查已推送至草稿 [PR #79](https://github.com/likeWind221/Navo/pull/79)，实现提交 `03e07e2` 的 CI `verify` 通过（run 39107985567）；CI 不能替代本项真实关闭条件，收口文档提交仍核对当前 head CI。
- 关闭条件：修订后的验收不依赖未开放工具，预检查可提前发现能力错配；本机完整检查与新 PR head CI 通过；在明确授权的预算内真实完成两个 Node / Main Review、多次压力压缩及重启后的显式续接，并保存结果。

### 后续

用户确认输出载体修订与一次新的真实运行预算后再实施；当前只提交排查与原实现供草稿 PR 审查。修复时遵守独立 Bug 分支要求，不能把本次失败改写为成功。

### 2026-10-18 修订授权与实施

- 用户明确要求“真实模型改用 gpt6-luna，做”，按项目路由采用 `gpt-6-luna`，授权上述 JSON 输出 / 验收脚本交接修订，以及一次新的 20 分钟、48 请求（含摘要）真实复验。
- 从最新 origin/master 建立 `fix/bug-014-compaction-acceptance`，串行接入尚未合并的 F12.7 草稿成果后修复；完成后更新原 PR #79，不混入其他 Step。
- Claude Code 负责脚本和相关离线验证实现，Codex 负责审核、共享文档、真实运行授权与 PR 门禁；不修改生产工具白名单、RPC、前端或依赖。
- 新复验使用独立证据目录；原 gpt-6-sol 失败现场不覆盖。未完成复验前不关闭本 Bug，也不将 F12.7 标为完成。

#### 已实施修订

- Node A / B 只依赖 read 与 submit_completion，分别在 completion.summary 提交严格、紧凑的原始 JSON；resource_ids 与 remaining 均为空，不要求 Agent 创建文件或 Resource。
- 新增 `scripts/compaction/handoff.ts`：校验 Node A 原始提交后才落盘，使用 Main 身份发布为 public Resource，证据保存 writer=acceptance-harness、来源 Node / Session / Turn、原始文本和发布结果。Node 的提交本身不被修改；校验失败不写文件、不发布。
- 暂停观察器只有在同一 Node Session 至少两次成功 pressure 压缩且 Node A 已 submitted 后才请求暂停；回合结束后交接材料，再捕获重启比较基线。
- 完成检查直接校验 Node B 原始提交，并可将其原样写成验收脚本产物；不虚构 Node 写入或 Node-owned Resource。仍要求两次实际 Main complete 审查、精确读取顺序及最终 roadmap-complete。
- 预检查对照实际注册 Schema 和各 Profile 工具列表，记录 required / declared / available / missing；能力缺失在调用模型前失败，不做静默补权或 fallback。

#### 本机验证

- Windows / bundled Node 24.19.0；System32 与 bundled Node 前置 PATH。
- `node node_modules/typescript/bin/tsc --noEmit`：通过。
- `node node_modules/vitest/vitest.mjs run tests/integration/compaction`：4 文件、13 项通过，包含新增 5 项交接 / 错误 JSON / 工具能力场景。
- `node node_modules/vitest/vitest.mjs run --maxWorkers=4`：126 文件、784 项全部通过，45.99 秒。
- 零模型预检查通过：gpt-6-luna，阈值 32768、retain 6553，数据 62905 估算 Token；Node / Main 固定开销 3110 / 5403，三个角色能力 missing 均为空。证据：`C:/Users/likeW/AppData/Local/Temp/navo-f127-bug014-preflight-final-20261018/preflight.json`。
- 已只读查询当前账号模型列表，包含 slug=gpt-6-luna。新的单次真实复验已派发，结果待填写。

#### Luna 单次真实结果

本轮 gpt-6-luna 真实运行在 128684ms、16 次请求后失败停止，未重跑。两次 pressure 压缩成功（36767→17267、37475→17267），Node A 已通过 submit_completion 提交全部正确 JSON，独立校验 ok=true。原 write 能力错配已不再阻断模型提交，但观察器遗漏 endWork 后的 submitted，未能先暂停交接，Main 在交接前开始审查并因证据节选不足 escalate。新问题单独登记 [BUG-015](BugInvestigations.md#bugfix-bug-015-compaction-pause)。完整真实验收关闭条件未满足，BUG-014 暂不勾选；保留这次与原 sol 的两份独立现场。

#### 暂停修复后的授权复验

BUG-015 已通过旧代码失败、新代码通过的回归，完整类型检查与 127 文件 / 785 项测试通过。用户授权再复验一次后，独立运行在第 10 次 started 请求后进程中断，没有 final / failure 报告，退出原因未知。只读现场确认两次压力压缩成功，但 Node A 尚未提交，因此没有执行交接或重启；详见 [119](BugInvestigations.md#bugfix-bug-015-compaction-pause)。未自动追加运行，真实完成条件仍未满足，本 Bug 保持未勾选。

#### 16:23 独立进程完整复验结果

用户再次授权“复验”后由 Codex 直接执行。228077ms、25 请求后明确失败退出；Node A 正确 JSON 已原样交接、Main-owned public Resource 发布成功，同库重启严格状态比较通过且请求 13→13。Main 因无法从截断日志核验合法提交的 criteria 两次返工后升级，Node B 未启动，见 [BUG-016](BugInvestigations.md#bugfix-bug-016-review-submission)。协议修复目标已经得到真实部分证据，原关闭条件中的完整完成仍未满足，保持未勾选；不修改历史失败记录。

### 2026-10-18 17:15 复验

gpt-6-luna、代码 head 85d8fd6，177685ms / 24 请求（含 2 摘要），两次压缩、JSON 交接、审查前暂停、重启严格比较与 13→13 零自动请求均通过。Main 一次通过 Node A，Node B 正确执行并提交；随后因缺少可直接读取的原始审查证据 escalate，完整失败。原始材料 Resource 交接与 Main 注册证据的验收禁令冲突已登记 BUG-017；详见 [121](BugInvestigations.md#bugfix-bug-017-review-evidence)。本项自身目标行为通过，保留原完整完成关闭条件，未勾选。现场保留，未重跑。
### 18:24 完整真实验收收口

代码 61bee29，gpt-6-luna，228699ms / 28 请求（25 任务 + 3 摘要），runner exitCode=0。三次 pressure 压缩 37074→17687、39383→18593、33072→11481，均被后续任务复用。审查前暂停、原始 JSON 交接、同库重启严格比较通过，模型请求数 14→14，无自动恢复请求。A / B JSON 独立校验均正确，80 条 / 总和 3958 / 20 异常；两 Node 均经 Main complete、零返工，AutoRun roadmap-complete，最终断言全部通过。

证据：C:/Users/likeW/AppData/Local/Temp/navo-f127-luna-20261018-182432/；按需审查 A 1596 字符、B 2507 字符，均未注册新资源或重读原始大文件。当前记录覆盖原关闭条件，不覆盖通用 TRANSPORT 底层诊断修复。完整范围见 [117](SessionContext.md#devlog-f12-7-acceptance) 与 [121](BugInvestigations.md#bugfix-bug-017-review-evidence)。本机 793 项、类型检查及代码 head CI 已通过；最终文档 head CI、PR #79 合并结果在收口记录补记。

### 合并与收尾

PR #79 已在当前 head 59ccd86 的全部 CI 成功后 squash 合入 master，合并提交 272916b695c57ad3f8f4d4470288d627386dcd0d。CI run 39119616113 第一次 4 项既有测试超时（Host process / Roadmap）；未修改代码或测试门槛，本机对应 3 文件 / 24 项原样通过（45.07s），同一 head CI 第二次全部通过（verify 1m32s）后才合并。真实验收证据与历史失败证据保留；合并不修复 BUG-019。

本次阶段及 BUG-014～017 的本地开发分支已清理；没有为本次新增专用 worktree，主仓库及其他任务工作树保留。后续仅提交此治理记录，不重新运行模型或开始下一 Step。

<a name="bugfix-bug-015-compaction-pause"></a>

## BUG-015：压缩验收观察器漏掉 Node 提交后的暂停时机

> 日期：2026-10-18
> 状态：观察器回归、真实审查前暂停 / 重启及两 Node / Main 完整验收通过，关闭
> 跟踪：[bug-plan.md](../Bugs.md)；阶段：[117](SessionContext.md#devlog-f12-7-acceptance)；前置修订：[118](BugInvestigations.md#bugfix-bug-014-compaction-acceptance)

### 现象与复现

用户授权 BUG-014 JSON 交接修订后，使用 gpt-6-luna 运行一次真实验收。128684ms、16 次请求后第一阶段以 review-escalated 停止，期望的 human-paused 没有发生；脚本失败退出，未重跑。

- Node A 已读取十批材料，并通过 submit_completion 提交 JSON。用现有 validateSummary 和独立生成的 expected 只读核对，结果 ok=true，包含 80 条记录、总和 3958、20 个异常及全部逐批数值与异常 ID。
- 同一 Node Session 两次 pressure 压缩成功：36767→17267、37475→17267。
- 尚未执行材料交接和重启；Main 已先行审查，因工作日志节选截断、尚无可读取 Resource 而明确 escalate。下游 Node B 保持 locked。
- 证据：`C:/Users/likeW/AppData/Local/Temp/navo-f127-luna-20261018-1546/`，含 failure.json、preflight.json、submission-diagnostic.json。
- 日志：`C:/Users/likeW/AppData/Local/Temp/navo-f127-luna-20261018-1546-run.log`。
- 数据库：`C:/Users/likeW/AppData/Local/Temp/navo-f127-storage-LDpWUG/navo.db`。
- Workspace：`C:/Users/likeW/AppData/Local/Temp/navo-f127-workspace-cnWg0A`。

### 已证实事实与根因假设

- 根因置信度高：`scripts/compaction/watch.ts` 仅监听 session/event，但新增条件要求 Node status=submitted。
- `src/node/session.ts` 先等待 AgentRuntime.runTurn 返回，再在 finally 中调用 nodes.endWork；因此 Session 的 turn-ended 已发布时，Node 仍是 working，completion-signaled 尚未转为最终 submitted。
- `src/node/store.ts` 的 endWork 提交 work-ended 后通过 node/event 通知；原观察器未监听这个真实生命周期边界，之后没有目标 Session 事件唤醒它。
- Main 的升级不是模型无故失败，而是在验收脚本尚未提供下游材料时被提前启动。不能手动改成 complete，也不能将本轮当作整个 F12.7 已通过。

### 修复内容

原验收观察器现已同时监听目标 Node 的 node/event 与 Session 事件，两者都只唤醒对已提交事实的扫描；保留 compactionId 去重与“至少两次成功 pressure + submitted”条件，释放时同时取消订阅。不改生产生命周期，不加轮询或延时猜测。

添加真实 App / AutoRun 的离线回归：先发生两次压力压缩，再由真实 completion 工具提交；断言 AutoRun 在 Main Review 前返回 human-paused、Node 为 submitted、回合已结束，交接材料与重启后显式 start 才继续。回归必须能让旧观察器失败，避免只测试手动 pause。

### 验证结果与边界

- BUG-014 修订的类型检查、专项 13 项及完整 784 项通过；本轮实际 Node JSON 提交与压缩也有效。
- `tests/integration/compaction/watch.spec.ts` 使用真实 App / AutoRun：旧观察器实际返回 roadmap-complete、mainTurns=1，未按期暂停，因此断言失败；修复后返回 human-paused、mainTurns=0，Node 已 submitted，无活跃回合。随后原样交接、重开同一 SQLite，确认零新增请求与完整状态一致；显式 start 后真实离线 Main Review 完成。
- Windows / bundled Node 24.19.0，System32 与 bundled Node 前置 PATH：类型检查通过；完整测试 127 文件、785 项全部通过，52.03 秒。
- 用户明确回复“授权再复验一次”，授权修复后再使用 gpt-6-luna 运行一次，仍为最多 20 分钟、48 请求（含摘要）；无自动重跑。新证据目录为 `C:/Users/likeW/AppData/Local/Temp/navo-f127-luna-20261018-rerun-1555/`。
- 这次执行由 Claude Code background task `b5oebdy3o` 启动，日志停在第 10 次请求 started（含两次摘要请求）；核对时 CLI 与验收 Node 进程均已不存在，证据目录仅有 preflight.json，没有 final / failure / handoff / restart 报告，未获得退出码或可确认的退出原因。不能把 started 请求计成成功响应，不能把缺失报告计为模型或观察器失败，更不能标为通过。
- 只读保留现场：数据库 `C:/Users/likeW/AppData/Local/Temp/navo-f127-storage-fGYuhZ/navo.db`，Workspace `C:/Users/likeW/AppData/Local/Temp/navo-f127-workspace-foXuAY`，日志为上述证据目录同名 `-run.log`。本轮未重新启动、未运行恢复逻辑写入现场。
- Claude Code 随后通过 `node:sqlite DatabaseSync({ readOnly: true })` 提取持久事实，Codex 核对原始查询输出并将诊断存为 `interruption-diagnostic.json`（不是验收成功报告）。两次 pressure 均 completed：38342→18345、32806→11090；Node A 仅有 work-started、无 completion-signaled / work-ended，Node B locked，Main 无 Session 事件。目标 Session 最高序号 53 为 llm-requested，Turn 未结束，最后请求无持久响应；10 次 started 包含 8 次任务与 2 次摘要。中断时尚未触及观察器的 submitted 条件，所以本轮不能验证或否定暂停修复。

### 后续

更新原草稿 PR #79，保留未完成状态；不合并、不关闭本 Bug 或 F12.7。下一次真实执行须另获授权，并保持执行进程存活直到收集退出结果；不能自动重跑来补足本轮缺失证据。

### 16:23 独立进程复验

用户随后授权“复验”并要求不用 worker，Codex 直接通过独立 PowerShell 进程执行，成功收集 exitCode=1 与完整 failure 报告。Node A 已提交且无活跃回合时正确暂停，Main 未提前启动；原始 JSON 交接成功，同库重启请求 13→13、完整状态比较通过。这些事实验证了本观察器修复。后续 Main 两次返工并升级属于新 [BUG-016](BugInvestigations.md#bugfix-bug-016-review-submission)，不是再次漏暂停；本 Bug 因原关闭条件还要求完整真实 Project 完成而继续未勾选。下一步先处理审查信任语义，不重跑现协议。

### CI 超时修订

提交 b7820a5 的 [CI run 39110497143](https://github.com/likeWind221/Navo/actions/runs/39110497143) 类型检查通过，测试 783 / 785 通过；pressure.spec.ts 的 Main 压缩审查场景和 watch.spec.ts 因默认 5000ms 超时失败，watch 实际耗时 8625ms。只将这两项长集成测试的独立等待上限改为 15000ms，不改全局配置、业务预算、断言或模型请求。修订后专项 5 文件 / 14 项通过（4.07 秒）、类型检查通过、完整 127 文件 / 785 项通过（49.04 秒）；未发真实模型请求。代码 head a478b76 的 [CI run 39110793453](https://github.com/likeWind221/Navo/actions/runs/39110793453) 已通过；当前收口文档 head 继续按 PR 检查核对。

### 2026-10-18 17:15 复验

gpt-6-luna、代码 head 85d8fd6，177685ms / 24 请求（含 2 摘要），两次压缩、JSON 交接、审查前暂停、重启严格比较与 13→13 零自动请求均通过。Main 一次通过 Node A，Node B 正确执行并提交；随后因缺少可直接读取的原始审查证据 escalate，完整失败。原始材料 Resource 交接与 Main 注册证据的验收禁令冲突已登记 BUG-017；详见 [121](BugInvestigations.md#bugfix-bug-017-review-evidence)。本项自身目标行为通过，保留原完整完成关闭条件，未勾选。现场保留，未重跑。
### 18:24 完整真实验收收口

代码 61bee29，gpt-6-luna，228699ms / 28 请求（25 任务 + 3 摘要），runner exitCode=0。三次 pressure 压缩 37074→17687、39383→18593、33072→11481，均被后续任务复用。审查前暂停、原始 JSON 交接、同库重启严格比较通过，模型请求数 14→14，无自动恢复请求。A / B JSON 独立校验均正确，80 条 / 总和 3958 / 20 异常；两 Node 均经 Main complete、零返工，AutoRun roadmap-complete，最终断言全部通过。

证据：C:/Users/likeW/AppData/Local/Temp/navo-f127-luna-20261018-182432/；按需审查 A 1596 字符、B 2507 字符，均未注册新资源或重读原始大文件。当前记录覆盖原关闭条件，不覆盖通用 TRANSPORT 底层诊断修复。完整范围见 [117](SessionContext.md#devlog-f12-7-acceptance) 与 [121](BugInvestigations.md#bugfix-bug-017-review-evidence)。本机 793 项、类型检查及代码 head CI 已通过；最终文档 head CI、PR #79 合并结果在收口记录补记。

### 合并与收尾

PR #79 已在当前 head 59ccd86 的全部 CI 成功后 squash 合入 master，合并提交 272916b695c57ad3f8f4d4470288d627386dcd0d。CI run 39119616113 第一次 4 项既有测试超时（Host process / Roadmap）；未修改代码或测试门槛，本机对应 3 文件 / 24 项原样通过（45.07s），同一 head CI 第二次全部通过（verify 1m32s）后才合并。真实验收证据与历史失败证据保留；合并不修复 BUG-019。

本次阶段及 BUG-014～017 的本地开发分支已清理；没有为本次新增专用 worktree，主仓库及其他任务工作树保留。后续仅提交此治理记录，不重新运行模型或开始下一 Step。

<a name="bugfix-bug-016-review-submission"></a>

## BUG-016：Main 将合法提交的自检结构当作不可核验而反复返工

> 日期：2026-10-18
> 状态：来源区分与结构自检修复通过完整真实验收；两 Node 零返工获 Main complete，关闭
> 跟踪：[bug-plan.md](../Bugs.md)；阶段：[117](SessionContext.md#devlog-f12-7-acceptance)

### 现象与复现

用户明确要求“复验”，随后要求“不用 claude-worker”；本次由 Codex 直接运行，未调用 worker。使用已审查的独立 PowerShell 启动器，记录进程与退出码，仍为 gpt-6-luna、20 分钟 / 48 请求（含摘要）、32768 自动压缩阈值、原始十批材料，不改变生产权限或验收标准。

运行 228077ms、25 次请求（22 次任务、3 次摘要）后 stage2 失败，AutoRun 暂停而非 roadmap-complete。Main 对 Node A 两次 rework，随后 escalate；Node B 始终 locked。启动器收集 exitCode=1，App 正常释放，无清理错误；未自动重跑。

- 证据：`C:/Users/likeW/AppData/Local/Temp/navo-f127-luna-20261018-162301/`，含 preflight、handoff、before-restart、restart、failure、runner-start、runner-exit 及只读 review-diagnostic。
- 日志：`C:/Users/likeW/AppData/Local/Temp/navo-f127-luna-20261018-162301-run.log`。
- 数据库：`C:/Users/likeW/AppData/Local/Temp/navo-f127-storage-02i3jH/navo.db`。
- Workspace：`C:/Users/likeW/AppData/Local/Temp/navo-f127-workspace-wNPSth`。

### 已证实事实与根因假设

- Node A 首次 JSON 独立校验全部正确：80 条记录、总和 3958、20 个异常、逐批统计与异常 ID 正确。脚本在 Main 审查前成功暂停，将原始提交原样落盘并发布为 Main-owned public Resource；不将脚本写文件冒称 Node 能力。
- 同一 Node Session 三次 pressure 压缩成功：36767→17192、38933→18274、34093→12430。前两次发生在首次暂停前，第三次发生在返工续接；每个检查点都有后续任务请求。
- 首次 Node 已 submitted、没有活跃回合时暂停；交接后重启同一 SQLite，Project / Workspace / 领域状态 / Session 事件与有效历史严格相等，请求数 13→13，旧 AutoRun 不自动恢复，显式 start 后才进入审查。BUG-015 的目标暂停行为本轮实际通过，整个 Project 完成条件仍未满足。
- 只读 `node:sqlite DatabaseSync({ readOnly: true })` 提取三次 submit_completion 原始参数：长度分别 1176 / 1222 / 1267 字符，全部包含且仅包含索引 1、2，均 satisfied=true，resource_ids 与 remaining 为空；每次的前 300 字符均不包含 criterion_index。
- `src/tools/builtins/project/turnlog.ts` 将单次调用参数裁到 300 字符；翻页只切工具调用，不提供同一参数的后续片段。Main 确实无法在这个日志出口读取完整原始 criteria。
- 不能据此声称 Main 完全没有自检数据：实际三份审查提示均含 `criteria[].index`、`nodeSelfCheck=claims-satisfied` 和对应说明。`src/project/checklist.ts` 从当前 submission 映射这些字段；`src/tools/builtins/node/submit.ts` 的 checks 已校验索引范围、唯一性、完整覆盖与布尔类型，`src/node/projector.ts` 还校验与目标条件顺序一致。
- Main 已确认首轮日志的十次成功有序读取和 JSON 结构，却要求 Node 让截断日志暴露完整参数；后两次合法重新提交仍被同一理由拒绝，最终明确因无法核验 criterion_index / satisfied 升级。
- 归因置信度：现象与截断行为已确认；根因更接近审查信任语义歧义与模型误读的交互，尚不能定性为纯字段缺失或压缩遗忘。当前提示把全部清单内容笼统称为 Node 自述，模型未区分“系统已验证提交结构”与“Node 自称任务完成”。
- 次要现象：返工后 read_node_turn 只显示当前回合，Main 一度要求当前日志再次包含十次读取；最终审查仍承认首轮读日志有效，因此它不是最终升级的直接理由，也不应要求 Node 违反“只读一次”来补日志。

### 首次排查结论（修订前）

仅排查，未修改生产代码、任务提示、验收条件或测试。不能手工把 Main 的 escalate 改为 complete，不能删除结构断言让本轮通过。

建议下一次先收口审查契约：明确区分已持久化且经过运行时校验的提交结构事实，与仍需 Main 独立核验的任务成果；以现有归一化自检字段表达索引与布尔值，不要求从截断日志反推原始 wire 参数。若需改动，优先修正清单与审查提示的来源说明，避免重复状态、放大全部工具日志或扩大 Node 权限。此处是待审方案，不是已采用或已实现的设计。

### 验证结果与边界

- 当前代码 head a478b76 的本机类型检查、专项 14 项、完整 785 项及 [CI run 39110793453](https://github.com/likeWind221/Navo/actions/runs/39110793453) 均通过；本轮没有代码改动，不重复这些检查。
- 本次真实暂停、JSON 交接与重启已通过，完整 Main / Node B / roadmap-complete 未通过。BUG-014 / BUG-015 原关闭条件包含完整真实完成，继续保持未勾选，并单独记录已验证部分。
- 不宣称真实服务端容量、真实超窗、硬崩溃或 Renderer UI 验收通过。失败现场保留，未重新打开 App 执行恢复写入，诊断零新增模型请求。

### 首次排查后的安排（历史）

更新草稿 PR #79 与阶段状态；确认上述审查契约修订后再修复，并先用原始现场构造定向回归。新的真实复验须单独授权，不盲目再跑当前协议。

### 2026-10-18 进一步根因定位

本次仅只读查询同一失败数据库与核对源码，未打开 App、未新增模型请求、未修改生产代码。结论是审查接口的来源与可信范围表达不完整，叠加验收条件把提交协议本身列为任务成果；原始日志截断成为触发点。模型对这些提示的具体因果敏感性仍需受控修订验证。

#### 从实际请求排除传输与压缩丢失

- Main 的 9 次 `llm-requested` 快照均包含 review checklist 与自检字段，不只是数据库中存在 user-message。三个审查回合分别携带 2 / 4 / 6 个 `claims-satisfied`，对应当前与历史清单。
- Main Session 没有任何 compaction 事件；第一次审查从 2 条消息开始，已经作出同类错误返工。因此本现场不支持“Main 被压缩后忘记自检字段”或“摘要漏传字段”。Node 侧压缩也未丢掉最终提交：三次原始提交的完整字段均在。
- 三轮审查实际均调用 `read_node` 与 `read_node_turn(page=1)` 后决策，没有调用 `fetch_resource`。这不是说已充分核验任务数值；脚本独立校验正确，不等于 Main 已独立核验全部内容。

#### 已定位的因果链

1. `scripts/compaction/protocol.ts:49` / `:77` 将“每条 criterion 标 satisfied、空数组、JSON summary”列为验收条件。这是对提交动作的检查，容易让 Main 要求提交参数的独立证据；它不是总和等业务结论。
2. `submit.ts:100` 的 `checks` 已校验索引范围、唯一、覆盖与布尔类型，并按目标条件顺序归一化；`projector.ts:158` 再校验持久化结构。它们证明“确实提交了哪些自检值”，不证明“这些自检宣称的业务成果是真的”。合法提交也允许 satisfied=false，不能把 submitted 等同于任务完成。
3. `checklist.ts:61` 把实际保存的布尔值转成 `claims-satisfied`，但没有明确告诉 Main“这条自检确实由本次提交保存、已完成结构校验”。`completionSignal` 本身不含 criteria，而自检在同级 `criteria` 中。清单引言与更高优先级的 `profile.ts:49` 又笼统声明全部清单未核实，掩盖了系统事实与 Node 成果自述的区别。
4. Main 因而明确声称 criteria flags 未暴露，转而依赖原始日志。实际三次 JSON 的 summary 均为 727 字符，序列化转义后 `"criteria"` 均从零基偏移 889 开始；日志只给前 300 字符。调整短 note 不会改变这一位置。分页切调用条目，不切参数正文。
5. `read_node` 的 `createAgentNodeView` 只返回定义、状态与版本，也不提供提交自检，因此不能补足 Main 所要求的原始参数证据。Main 要求 Node 保证完整参数在日志中可见，Node 两次按原结构重新提交，截断照旧，最终在两个返工额度用尽后 escalate。运行时没有把合法提交拒掉；失败决定来自 Main 的审查。

Node 理论上可以调整 JSON 键顺序，使部分目标字段落进日志前缀，但这只是绕过展示限制，不能作为稳定的审查契约；增加截断上限也不能解决字段来源语义。当前没有证据证明必须扩大 Node 权限或禁用压缩。

#### 置信度与建议边界

- 已确认：三次合法提交、实际模型输入包含归一化自检、日志可见性限制、错误返工理由、Main 无压缩、两次返工后的升级。
- 高置信设计缺口：系统没有向审查方准确表达“自检值存在且已校验”与“业务完成声明仍需证据”的边界；验收条件与这个接口缺口共同触发问题。
- 尚未证明：只改哪一句提示就一定让 Luna 正确完成，以及同协议对其他模型的发生率。本次不把交互假设升级为已通过修复验证的根因。
- 后续最小修订方向：沿用唯一 submission 数据源，在审查清单与系统规则中明确来源、字段对应关系和结构校验范围；业务成果继续独立核验。对截断日志缺少字段不应要求 Node 反复提交相同内容。先做定向回归再完整检查，真实模型复验另行授权。

### 2026-10-18 审查来源契约修订

#### 做了什么

用户明确授权修复，不调用 worker。从最新 `origin/master` 创建 `fix/bug-016-review-submission`，串行 fast-forward 纳入未合并的 F12.7 现场与脚本，再实施本次后端修订；最终仍经 F12.7 草稿 PR #79 集成，不绕过真实验收门禁。

- `src/project/checklist.ts`：`buildChecklist` 继续只读取当前 Node snapshot。外层 `criteria` 只保留条件索引与文本；实际自检统一放在 `completionSignal.criteria`，包含 1-based `index`、原始布尔 `satisfied` 与裁剪后的 `note`，不再把同一事实转成另一组 `claims-satisfied` 字符串。`completionSignal.source=validated-node-submission` 标记结构经过校验的当前提交；无提交时仍为 null。summary / note 既有裁剪限额不变，完整自检布尔值不裁剪。
- `src/project/profile.ts`：Main 系统规则明确区分提交事实与任务声明；按清单确认提交值，按产物与执行记录核验任务。禁止仅因截断日志省略字段而要求重新提交；保留证据不足或矛盾时 rework / escalate 的职责，合法提交本身不能推出 complete。summary、note 等仍是数据，不能成为批准指令。
- `tests/project/runtime/provenance.spec.ts`：新增真实 Runtime + 脚本模型的四项回归，覆盖长参数截断下 true / false 自检、未完成项与缺失 / 重复条目拒绝。旧代码两项失败，新代码全部通过；验证实际模型请求与状态，未将脚本决策冒称 Luna 行为。新增时曾与既有 submission.spec.ts 重名，检查时已恢复原文件并独立命名，原有三项测试全部保留。
- `tests/project/runtime/mainreview.spec.ts`：更新清单来源断言；既有完成、返工、升级与权限校验继续运行。没有修改提交 Schema、Node 状态机、日志截断规则、生产权限、前端或验收标准。

#### 关键决策与验证边界

不新增第二份 submission 状态，不扩大日志上限，不依靠模型调整参数键顺序；索引和值直接来自已校验、持久化的单一数据源。当前改动只有清单生成和提示内容，无新增生命周期、取消或错误分支。运行时仍允许合法 satisfied=false，业务真实性由 Main 审查，未新增自动批准。

本机历史文档所指的 `deepseek-harness/packages/core/session/src/request-header.ts` 与 `surface.ts` 快照目前不存在；本修复未改 Session / Agent 协议、请求投影或取消机制，不声称完成了本次 Harness 源码对照，也不引入其机制。

新增回归修订前为 2 失败 / 2 通过，修订后 4 项通过。定向审查、返工与压缩检查通过。恢复原测试后，Windows / bundled Node 24.19.0 / System32 与 Node bin 前置 PATH，`node node_modules/typescript/bin/tsc --noEmit` 通过，`node node_modules/vitest/vitest.mjs run --maxWorkers=4` 共 128 文件 / 789 项通过（45.41s）。当前 PR head CI 单独核对，不用旧 head 结果代替。

真实 gpt-6-luna 复验本轮未运行；BUG-016 与 F12.7 保持未关闭。下一步在离线与当前 head CI 通过后，单独授权一次真实复验，验证 Main 能独立审查并使两 Node 完整完成；不能仅以字段或提示断言通过宣称模型问题已经解决。代码导读随本轮最终回复交付。

#### CI 超时修订

代码提交 `092fda4` 的 [CI run 39114145817](https://github.com/likeWind221/Navo/actions/runs/39114145817) 类型检查通过，测试为 788 通过 / 1 失败；失败是既有 `tests/integration/compaction/overflow.spec.ts` 的正常超窗恢复用例实际耗时 8115ms，超过默认 5000ms，并非新增审查断言失败。仅该用例增加 15000ms 上限，与此前两个压缩集成用例一致；未增加重试、全局超时或删除任何断言。后续完整本机与新 head CI 仍须通过，不复用旧结果。

超时修订后，同一 Windows / Node 环境的类型检查再次通过，完整 128 文件 / 789 项通过（46.39s）；提交后继续核对当前 PR head CI。

### 2026-10-18 17:15 授权真实复验

代码 head `85d8fd6` 的 [CI](https://github.com/likeWind221/Navo/actions/runs/39114369085) 已通过后，用户明确授权一次复验。gpt-6-luna 177685ms / 24 请求（含 2 摘要），Node A 一次 complete，Node B 执行并提交正确 final JSON；Main 两次审查均正确接受已记录自检结构，不再要求从截断参数重建 criteria，零返工。两次压缩、交接、暂停、13→13 重启均通过。

完整验收仍失败：Main 在 Node B 审查中无法从截断工具结果独立核验原始数值，而原始批次尚未作为可直接读取的 Resource 交接；另有 Main 注册证据与最终验收禁令的协议冲突，登记 [BUG-017](BugInvestigations.md#bugfix-bug-017-review-evidence)。本轮不是 BUG-016 原误判复发，但原关闭条件含完整完成，继续保持未勾选。详细证据与边界见 121；未自动重跑。

### 18:24 完整真实验收收口

代码 61bee29，gpt-6-luna，228699ms / 28 请求（25 任务 + 3 摘要），runner exitCode=0。三次 pressure 压缩 37074→17687、39383→18593、33072→11481，均被后续任务复用。审查前暂停、原始 JSON 交接、同库重启严格比较通过，模型请求数 14→14，无自动恢复请求。A / B JSON 独立校验均正确，80 条 / 总和 3958 / 20 异常；两 Node 均经 Main complete、零返工，AutoRun roadmap-complete，最终断言全部通过。

证据：C:/Users/likeW/AppData/Local/Temp/navo-f127-luna-20261018-182432/；按需审查 A 1596 字符、B 2507 字符，均未注册新资源或重读原始大文件。当前记录覆盖原关闭条件，不覆盖通用 TRANSPORT 底层诊断修复。完整范围见 [117](SessionContext.md#devlog-f12-7-acceptance) 与 [121](BugInvestigations.md#bugfix-bug-017-review-evidence)。本机 793 项、类型检查及代码 head CI 已通过；最终文档 head CI、PR #79 合并结果在收口记录补记。

### 合并与收尾

PR #79 已在当前 head 59ccd86 的全部 CI 成功后 squash 合入 master，合并提交 272916b695c57ad3f8f4d4470288d627386dcd0d。CI run 39119616113 第一次 4 项既有测试超时（Host process / Roadmap）；未修改代码或测试门槛，本机对应 3 文件 / 24 项原样通过（45.07s），同一 head CI 第二次全部通过（verify 1m32s）后才合并。真实验收证据与历史失败证据保留；合并不修复 BUG-019。

本次阶段及 BUG-014～017 的本地开发分支已清理；没有为本次新增专用 worktree，主仓库及其他任务工作树保留。后续仅提交此治理记录，不重新运行模型或开始下一 Step。

<a name="bugfix-bug-017-review-evidence"></a>

## BUG-017：Node B 审查缺少可直接读取的原始材料证据

> 日期：2026-10-18
> 状态：无资源及按需取证规则已实现；真实两 Node / Main 完整验收通过，关闭
> 跟踪：[bug-plan.md](../Bugs.md)；阶段：[117](SessionContext.md#devlog-f12-7-acceptance)；前置修订：[120](BugInvestigations.md#bugfix-bug-016-review-submission)

### 现象与复现

用户授权启动一次真实复验，由 Codex 直接执行，无 worker、无自动重跑。代码 head `85d8fd6` 的类型检查、128 文件 / 789 测试与 [CI run 39114369085](https://github.com/likeWind221/Navo/actions/runs/39114369085) 均已通过。沿用 gpt-6-luna、32768 压缩阈值、20 分钟 / 48 请求（含摘要）的原协议。

2026-10-18 17:15:25–17:18:23（北京时间），177685ms、24 请求（22 任务 / 2 摘要），runner exitCode=1。Node A 一次审查 complete、零返工；Node B 执行并提交正确结果，但 Main 因无法从截断工作日志独立核验原始数值而 escalate，AutoRun 暂停。

- 证据：`C:/Users/likeW/AppData/Local/Temp/navo-f127-luna-20261018-171524/`，含 preflight、handoff、before-restart、restart、failure、runner-start、runner-exit、只读 review-diagnostic。
- 日志：同路径后缀 `-run.log`。
- 数据库：`C:/Users/likeW/AppData/Local/Temp/navo-f127-storage-sQ48fL/navo.db`。
- Workspace：`C:/Users/likeW/AppData/Local/Temp/navo-f127-workspace-K7Z7yr`。

### 已证实事实与根因假设

- Node A 原始 JSON 和 Node B 原始 final JSON 均由 `validateSummary` / `validateFinal` 与确定性 fixture 独立校验通过：80 条、3958 总和、20 异常，批次与抽查数值正确。这是脚本侧核验，不冒称 Main 已独立核验数值。
- Node A 十次顺序读取、Node B 读取 summary 后顺序读取批次 1 / 5 / 10 均成功；两个 Node 均零返工。两次 pressure 压缩 39416→18285、39969→18255 均完成并有后续任务请求。
- 审查前暂停、原始 JSON 原样交接、同库重启的完整状态严格比较通过，请求数 13→13→13，无自动恢复请求。
- Main 两次审查均只调用 read_node、read_node_turn、submit_review。六次实际模型请求均含新的 validated-node-submission 来源；Main 无压缩。它明确接受自检结构与空数组，未再要求从日志重建 criteria，BUG-016 的目标误判本轮未复发。
- 对 Node B，Main 区分了自检声明与业务真实性：认可读文件顺序、提交结构，但指出工具结果片段不足以复核抽查计数、总和及异常数。此处不能把拒绝仅凭 Node 自述批准任务定为 Main 审查错误。
- `src/tools/builtins/project/turnlog.ts` 将每次工具结果限制为 300 字符；原始文件有大量 filler，片段不含全部 RECORD。唯一已发布 Resource 是 Main-owned public 的 summary.json；原始批次没有预先发布为可直接 fetch 的 Resource。`scripts/compaction/handoff.ts` 只交接 summary，尚无原始材料审查交接。
- 不能声称 Main 绝对无能力访问原文件：实际工具包含 register_resource 和 fetch_resource，`src/tools/builtins/resource/register.ts` 允许 Main 发布 Workspace 现有文件，随后可读取；本轮 Main 未选择该路径。但 `scripts/compaction/checks.ts` 的最终校验又禁止所有 Turn 使用 register_resource，包含 Main。即使模型自行走这条已有生产能力，仍会违反当前验收协议。Main 没有直接文件 read 工具。
- 已确认的设计缺口是：要求 Main 独立核验原始数值，却未准备直接可读原始证据，并在验收中禁止它自行注册这些证据。实际停止原因与限制已确认；补齐材料入口是否足以使真实模型完成仍待设计与验证。不是 Node 计算错误，也没有证据支持压缩失败。

### 修复内容

仅排查，未修改生产代码、验收条件、工具权限或任务提示；未新开 App 写入失败数据库。诊断使用只读 SQLite，零新增模型请求。

### 验证结果与边界

BUG-016 的目标行为已通过真实复验：Main 正确使用提交记录、Node A 一次通过、Node B 未因自检结构被拒。但 BUG-014 / 015 / 016 原关闭条件含完整两 Node / Main 完成，本轮仍未满足，保持未勾选。F12.7 保持进行中，PR #79 保持草稿、不合并。

### 后续

先明确 Main 独立审查的原始材料入口与允许动作，再给出最小修订方案。候选是由验收夹具预先发布不可改写的原始批次证据并提供定位信息，沿用现有 fetch_resource 分段核验；不得把脚本已知正确结果当作 Main 核验，也不能只删拒绝或强制 complete。此候选尚未采用或实施，新一次付费复验须重新授权。

### 修复设计提案：摘要导航、按标准取证

2026-10-18 用户要求完整设计；以下为待确认方案，尚未实施。工作区检查干净。本地未找到 DeepSeek Harness 源码，本提案不修改 Session、压缩、取消或存储协议，不声称重新完成 Harness 源码对照。

#### 目标与边界

Main 检查交付完整性、成果与验收标准是否一致、标准要求的关键动作是否发生。结构事实直接使用系统提交记录；成果检查按标准读取；有疑点才扩大证据范围。保留日志每段 300 字符的截断，不自动注入全部日志，不新增一次模型摘要请求，不新增通用审查框架或完成提交字段。

摘要、自检 note 是 Node 的声明和导航，不是正确性证明。现有 summary / criteria.note / resource_ids / remaining 足以表达完成报告。通用提交提示要求 note 简短说明结论及证据位置；F12.7 的 summary 仍保持原始严格 JSON，定位信息放在任务说明及 note，不向 JSON 加键。Node 没有可见 Resource 时不虚构资源 ID。

```text
[reuse] Node reads original inputs -> submit summary + checks + remaining
                                                    |
[change] Harness publishes source resources + compact evidence directory
                                                    |
                                                    v
[change] Main checks recorded fields -> selects evidence by criterion
                                                    |
                                                    v
[reuse] fetch_resource small ranges / read_node_turn for required actions
                                                    |
                                                    v
[change] enough: decide; contradiction: targeted rework; inaccessible: escalate
```

#### 通用审查策略

- 先对照标准形成简短的检查目的，不要求额外文本回合或新增规划工具。
- 提交字段完整性和自检布尔值直接依据 completionSignal，不为每个结构字段再找日志佐证；satisfied=true 仍不证明业务正确。
- 成果内容优先读取已有产物，同一证据可以覆盖多个标准，不重复读取。
- 只有标准要求执行过程或结果存在疑点时才读取工作日志；工具调用成功仅证明执行，不证明计算正确。
- 每次资源读取指定小范围 start_line / max_lines；不自动从头分页到尾。只在缺失、矛盾或高影响结论尚无支撑时扩大对应范围，反馈指出具体标准与证据缺口。
- 数值正确、引用存在等实质结论需要证据；摘要不能单独支撑。抽查通过不宣称全量重算通过，完整验证由明确约定的确定性校验或专门验证工作承担。
- 不设置通用硬性两次调用或固定 token 上限，避免把复杂工作逼成盲目批准；本次夹具通过精简证据范围实现可测量的节省。

#### F12.7 原始证据交接

由夹具在第一次 Node 执行之前，发布十个原始批次的 Main-owned private Resource，并生成一个同样仅 Main 可见的精简审查 Resource。Node A/B 的工具范围和原始读路径、顺序、次数保持不变，不提供可绕过长程读取的 Node 可见捷径。

精简证据文件按批次分组：短目录记录批次、原文件 Resource ID、对应精简文件行段；每组逐字保留原文件所有以 RECORD 开头的行，同时附原始行号。提取通过扫描实际文件内容完成，不使用 expected 数值生成证据；不添加计数、总和、异常总数、verified 或通过结论。目录和提取内容来自夹具，Node summary 另保留其来源。

这不是 Node 自写摘要：夹具依据任务中明确的 RECORD 规则提取全部相关原行、去掉 filler；Main 自己核对数值。原文件 Resource 仍可按原始行号读取，遇到疑点可对照；不新增生产权限或“不可修改资源”能力，本轮夹具不更新证据，验收限制禁止 Agent 改写这些资源。

定位入口在创建 Node 定义时写入简短的审查材料说明，提供精简 Resource 名称/ID与目录行段；read_node 可取得，不新增 checklist 的跨模块查询或第二份资源目录状态。夹具资源不伪装成 Node 提交的成果。

Node A：检查严格 JSON、十批条目与合计内部一致性；通过工作日志核对十次有序读取；从精简证据选一个批次核对实际 RECORD。该抽查不是全十批原文重算，全量正确性继续由夹具独立 validator 判断。

Node B：对照 summary 的十批条目复核合计；读取精简证据的批次 1 / 5 / 10（每批八条原始 RECORD），独立复算其计数、总和和异常数，并对照 final JSON；工作日志只用于确认 summary 与三批文件的规定读取。这里读取三批全部相关记录，因为该 Node 的任务本身就是验证这三批，不扩展到十批全部原文。

#### 模块职责与变更范围

- src/project/profile.ts：修改审查提示，分开结构核对、成果核验和过程核对；按标准覆盖证据而非每字段另读一次，明确停止与扩读条件。
- src/tools/builtins/node/submit.ts：仅细化现有 summary / note 的描述，鼓励结论与证据定位；不改 Schema 字段、运行时校验、状态变化。
- scripts/compaction/handoff.ts：复用现有 Resource 发布路径，补齐执行前原始材料与精简证据的发布、来源记录；保留现有 Node A JSON 原样交接。若该文件超过职责/行数阈值，再按证据发布边界放入同目录 evidence.ts，不为对称新增文件。
- scripts/compaction/setup.ts、protocol.ts、入口 scripts/compaction.ts：安排先发布审查材料、后创建带定位说明的 Node；不修改数据难度与严格 JSON 输出，不向 Main 暴露 expected。
- scripts/compaction/checks.ts：保留禁用 register_resource；增加精简证据可读取、关键审查范围确实被读取、证据未被改写的检查。原始材料疑点复查合法，不把任意额外读取一律判失败。读取行为只证明取证发生，不证明模型推理正确。
- tests/project/runtime 下相关审查回归、tests/integration/compaction 下现有验收测试：只补本缺口对应的回归，不新增通用测试框架。
- 本笔记、bug-plan.md、backend-plan.md、117 与 index.md：同步设计、实际结果及关闭边界；无 frontend 改动。

错误和取消沿用现有 fetch_resource / Runtime：资源不可用、读取失败不能转换为通过；证据矛盾提出具体返工，无法取得关键证据再升级。目录随 Resource 持久化，重启状态比较包含新增资源；不新增恢复动作、重试或自动模型请求。

#### 验证与完成标准

1. 离线验证逐字提取全部 RECORD、原始行号和资源映射，排除 filler 与 expected 答案泄漏；资源只对 Main 可见，Node 仍读取原始大文件。
2. 定向真实 App + 脚本 adapter 回归验证 Main 能分段 fetch 精简证据、跨重启仍可读取；结构字段不依赖日志重建。伪造摘要与原始证据矛盾时不会由系统自动批准。脚本 adapter 回归不冒称真实模型判断力证明。
3. 保留 Node JSON 严格校验、两次 pressure 压缩、暂停、原样交接、同库重启零自动请求、两 Node 正确完成及 Main 审查等原门禁；补充 Main 实际读取范围与成功/失败情况。
4. 汇总审查阶段实际资源返回字符数、模型 usage 可用值与调用数。夹具目标是 Node B 原始证据约 24 条 RECORD，而非三份 310 行文件；这是输入范围目标，不预先承诺精确 token 或节省百分比。usage 缺失不补造。
5. 代码落地后完成本机类型检查、完整测试、当前 head CI。真实 gpt-6-luna 复验另行授权，沿用最多 20 分钟、48 请求含摘要，单次运行，无自动重跑；本轮设计不启动。
6. 只有完整真实流程及本地 / CI 门禁全部通过才关闭 BUG-017 和收口 F12.7；不能用 mock 或夹具已知答案替代 Main 实际取证。

确认实施前不修改上述代码；下一步为用户审阅并确认本设计。

### 2026-10-18 已授权实施

用户补充“并非每次会话都有资源”，确认后授权修复。以上提案保留为历史；实际实现将依据分为系统提交事实、提交答案本身、可观察操作/当前状态、Resource 内容四类。无资源不是缺陷，不要求为审查创建文件。summary / note / submit_review.reason 描述及 Main 系统规则一并明确这一点；业务事实仍需要适当依据，摘要不自动等于正确性证明。

#### 实际模块与取舍

- src/project/profile.ts：按标准选择依据，同一证据可复用；小范围读取、疑点才扩读、充分即停止。规则由模型执行，不新增强制审查规划回合或硬性两次读取上限。
- src/tools/builtins/node/submit.ts、project/review.ts：细化现有字段说明，支持直接答案、操作/状态及资源范围；不修改 Schema、状态机、权限或提交校验。
- scripts/compaction/evidence.ts：执行前读取实际原文件，逐字提取所有 RECORD 行并保留原行号，发布十个私有原始资源与一个私有精简资源；目录提供批次对应行段和原资源 ID。只删 filler，不算答案，不使用 expected。
- setup.ts 给两个 Node 的原定义追加简短 Main 审查定位，Node 仍只能按原协议读原文件。材料不冒充 Node 成果；提交 resource_ids 仍为空。Main 可读目录后按目的读取，必要时展开原始行段。
- evidence.ts 的 assertReviewEvidence 检查实际成功 fetch 返回的行，而非只看请求参数：A 至少一个完整批次相关记录，B 为 1 / 5 / 10 三批；允许精简及原始资源的对应行组合覆盖，不强制走单一读取路径。检查资源仍存在、版本 1、private，记录成功读取次数、实际返回字符数与可用的模型 usage。usage 仅覆盖 reportedSteps，不伪造缺失计量。
- scripts/compaction.ts 串行接入发布、证据落盘与最终审计。入口恰好 300 行，保留单一生命周期编排，证据发布与审计独立在 evidence.ts，没有新增第二个状态机。
- 重启继续复用既有完整 domain 状态比较，无新恢复请求；日志截断不变，未新增模型摘要调用、通用证据协议、前端改动或压缩算法修改。
- 修复来自 App 回归发现的既有审查关联错误，另记 [BUG-018](BugInvestigations.md#bugfix-bug-018-review-turn)，不冒称 BUG-017 的原始根因。

#### 当前验证

- Windows + Node 24.19.0，System32 在 PATH 最前。定向 3 文件 / 7 项通过，随后补充无资源实际 Mailbox 操作场景进入全量验证。
- 零模型请求 preflight 通过，原始数据仍 62905 估算 token；Node 基线 3414，Main 基线初版 5965、精简后 5714，均在现有 6000 门槛内。证据：C:/Users/likeW/AppData/Local/Temp/navo-f127-evidence-1792316758590/。
- App 回归验证资源只对 Main 可见、80 行逐字提取与原始行号、同库重启零请求、Main 按指定范围 fetch、缺行拒绝；Node B 三次读取返回合计少于 3000 字符。mock 只证明接线和校验，不证明真实模型判断效果或线上 token 节省比例。
- 无资源回归覆盖直接答案通过、空泛自述返工，以及实际发送 Mailbox 通知后查询当前记录。决定由 scripted adapter 指定，不把它称为真实模型自动选择的结果。
- 本机完整检查、当前代码 head CI 与推送结果在下方追加。真实 gpt-6-luna 复验未启动，BUG-017 保持未勾选，PR #79 不合并。

#### 下一步

完成本机与 CI 后单独授权真实复验。用户本轮仅授权修复，不自动消耗模型请求；未落实的验收仍是完整真实两 Node / Main 完成及实际 token 用量观察。

#### 本机完整检查收口

修复分支 fix/bug-017-review-evidence 从最新 origin/master 建立，再串行快进纳入尚未合入的 F12.7 分支，避免把修复建立在缺失验收代码的基线上；完成后串行整合回阶段草稿 PR #79。

命令：node node_modules/typescript/bin/tsc --noEmit；node node_modules/vitest/vitest.mjs run --maxWorkers=4。最终类型检查通过，130 文件 / 793 项通过，49.46s。首次全量 792 通过 / 1 失败，证据为小窗口 Main 第二次审查 context-compaction-no-progress；将新增审查规则和重复的来源说明压缩后，原压力测试恢复，通过完整复跑，未调整阈值、fixture 或取消压缩门禁。最终 preflight Main 基线降至 5714，原始数据仍为 62905，模型请求为 0。

差异检查通过；工作日志截断、严格 JSON、Node 读取次数及全部原阶段断言保留。代码与文档将推送至草稿 PR #79，当前 head CI 结果另行核对。完成交付需附模块导读；真实复验仍待用户另行授权。

#### 推送与 CI

修复提交 dd74d0c 已串行快进整合并推送 phase12-f12.7-compaction-acceptance，工作区干净，master 与 origin/master 一致。该代码 head 的 [CI run 39116730431](https://github.com/likeWind221/Navo/actions/runs/39116730431) 成功（typecheck / test）。PR #79 描述已更新，保持草稿、不合并；BUG-017 待授权真实复验，BUG-018 待阶段合入，均保持未勾选。本段是检查已通过代码的记录，后续仅文档收口提交仍核对其自身 CI。

### 2026-10-18 17:55 授权真实复验：A 按精简证据通过，B 遇传输失败

用户明确授权一次真实复验，Codex 直接启动，无 worker、无自动重跑。head 9f3532f 的 [CI 39117064298](https://github.com/likeWind221/Navo/actions/runs/39117064298) 已通过；沿用 gpt-6-luna、32768 阈值、20 分钟 / 48 请求含摘要、maxModelRetries=0。

- 本地时间约 17:55:40–17:58:43；182862ms，24 次请求（21 任务 / 3 摘要），第 24 次失败，runner exitCode=1。没有达到时间或次数上限。
- 证据目录：C:/Users/likeW/AppData/Local/Temp/navo-f127-luna-20261018-175539/，含失败记录与只读 review-diagnostic.json；日志为同路径后缀 -run.log。
- 保留数据库：C:/Users/likeW/AppData/Local/Temp/navo-f127-storage-OYq2aE/navo.db；Workspace：C:/Users/likeW/AppData/Local/Temp/navo-f127-workspace-zbIpCP。
- Project 39782c4f-5d5a-4416-b924-7506681d7393；Main Session c74ee6cf-229e-4156-9193-c7943fda48fa；A Session bd790b10-1e62-4fc1-a944-0805e88999ea；B Session 02f381db-872d-43e6-855a-5bb519cd50d1。

#### 实际通过的部分

Node A 顺序读取十个原文件一次，提交原始严格 JSON，通过独立 validateSummary；80 条、3958 总和、20 异常。三次 pressure 压缩完成并被后续任务复用：37070→17586、39258→18730、33181→11395。审查前暂停、原样 JSON 交接、同库重启完整状态严格比较通过；请求数 14→14，无自动恢复请求。

Main 实际用六次请求完成 A 审查，调用 read_node、fetch_resource 目录（start_line=1/max_lines=12）、fetch_resource 批次 1（13/8）、read_node_turn 第 1 页及 submit_review complete；无 rework、无注册新资源。资源两次读取返回 1041+555=1596 字符；批次八条 RECORD 全部返回，Main 在理由中独立核对 434 与两个异常 ID。日志返回 4604 字符，用于核对十次读取；没有读取原始大文件或完整执行历史。

Main 的六次 assistant-message 均含供应方 usage，累计报告 inputTokens=48481、outputTokens=523；这是多次请求的累计报告，不能当作唯一证据大小、实际账单或与旧版匹配对照的节省比例。精简证据按目的读取已在 A 上真实出现，B 尚未覆盖。

#### 停止原因与边界

Node B 成功读取 out/summary.json、data/batch-01.txt、data/batch-05.txt 后，第四次模型请求（全局第 24 次）失败。Session error.source=llm，failure.code=TRANSPORT，message="OpenAI Responses request could not be reached."；未调用读取 batch-10，也未提交 final JSON，更未进入 Main 对 B 的审查。B 回到 idle，A 保持 completing；Host dispose 成功，无错误。

确认是适配器报告的传输失败，现有持久化证据无法进一步区分本机网络、代理或上游链路原因；不归因为 Node 算错、压缩失败或 Main 再次拒绝证据。不因此登记一个未经定位的产品缺陷，也不新增重试绕过协议。

本轮 BUG-017 只有 A 审查路径取得真实正向证据，原 B 审查缺口的完整复验仍未完成；BUG-014 / 015 / 016 / 017 保持未勾选，BUG-018 的最终成功检查亦未走到。F12.7 仍为进行中，PR #79 保持草稿、不合并。诊断仅用只读 SQLite，未重开 App、未修复或继续运行现场，未增加模型请求。

后续若排查请求链路或重新运行，需按用户新的授权执行；本轮不自动重试。此次仅补充真实证据与状态文档，未修改代码，不重复运行已经通过的本机完整测试。

### 2026-10-18 18:07 授权重跑：A 执行中再次 TRANSPORT

用户判断可能为网络波动，并明确授权再重跑一次。沿用原模型、阈值、20 分钟 / 48 请求及零模型重试协议，以 head ecadc6e 启动全新 Workspace / 数据库；前一现场未恢复或覆盖。

- 约 18:07:24–18:08:48，84225ms；11 次请求（9 任务 / 2 摘要）。第 11 次任务请求失败，runner exitCode=1；未耗尽上限，无自动重跑。
- A 顺序成功读取批次 1–8，两次 pressure 压缩完成：37070→17579、37787→17664；之后模型任务请求报 source=llm、code=TRANSPORT、message="OpenAI Responses request could not be reached."。
- A 未提交，未进入审查前暂停 / JSON 交接 / 重启。Main Session 事件数为 0，B 未解锁；本轮未增加 BUG-017 审查路径的验收证据，也不能据此判定修复复发。
- Host 正常 dispose；诊断仅以只读 SQLite 核对批次与错误，零新增模型请求。原始现场、failure.json、runner-exit.json 与 transport-diagnostic.json 已保留。
- 证据目录 C:/Users/likeW/AppData/Local/Temp/navo-f127-luna-20261018-180723/；日志为该路径后缀 -run.log。
- 数据库 C:/Users/likeW/AppData/Local/Temp/navo-f127-storage-aWNxi7/navo.db；Workspace C:/Users/likeW/AppData/Local/Temp/navo-f127-workspace-fFLQSU。
- A Session 4ae81d10-135e-4e07-ac86-a6a7aa2e9590；Main Session 561de2d3-e00b-4197-a780-e759e2b18909。

连续两轮复验在不同执行位置遇同类传输错误。现有记录只证明请求链路失败，仍不足以定位本机网络、代理或上游；不将“网络波动”写成已确认根因，不擅自增加重试、修改网络配置或继续付费尝试。建议下一步先在新的授权范围内排查请求链路，再考虑完整复验。

前轮 A 的精简证据审查成功仍保留；B 审查与完整两 Node / Main 验收均未完成，BUG-017 及 F12.7 保持进行中，PR #79 不合并。本轮仅更新结果文档，不改代码、不重复本机完整测试。

### TRANSPORT 只读排查结果

用户后续授权排查。Mihomo 日志将 17:58:43 的请求失败对应到 AI网站分组 / 美国圣何塞04 的代理服务器 TCP 连接超时；18:08 的同类失败尚无对应底层原因。当前相同 Node / 环境代理路径六次无认证 POST 均返回预期 401，不等于持续稳定。Navo 在错误归一化时未持久化 cause，另记 [BUG-019](BugInvestigations.md#bugfix-bug-019-transport-diagnostics)。未改网络、代码或重试，零新增模型调用，BUG-017 验收状态不变。

### 18:24 完整真实验收收口

代码 61bee29，gpt-6-luna，228699ms / 28 请求（25 任务 + 3 摘要），runner exitCode=0。三次 pressure 压缩 37074→17687、39383→18593、33072→11481，均被后续任务复用。审查前暂停、原始 JSON 交接、同库重启严格比较通过，模型请求数 14→14，无自动恢复请求。A / B JSON 独立校验均正确，80 条 / 总和 3958 / 20 异常；两 Node 均经 Main complete、零返工，AutoRun roadmap-complete，最终断言全部通过。

证据：C:/Users/likeW/AppData/Local/Temp/navo-f127-luna-20261018-182432/；按需审查 A 1596 字符、B 2507 字符，均未注册新资源或重读原始大文件。当前记录覆盖原关闭条件，不覆盖通用 TRANSPORT 底层诊断修复。完整范围见 [117](SessionContext.md#devlog-f12-7-acceptance) 与 [121](BugInvestigations.md#bugfix-bug-017-review-evidence)。本机 793 项、类型检查及代码 head CI 已通过；最终文档 head CI、PR #79 合并结果在收口记录补记。

### 合并与收尾

PR #79 已在当前 head 59ccd86 的全部 CI 成功后 squash 合入 master，合并提交 272916b695c57ad3f8f4d4470288d627386dcd0d。CI run 39119616113 第一次 4 项既有测试超时（Host process / Roadmap）；未修改代码或测试门槛，本机对应 3 文件 / 24 项原样通过（45.07s），同一 head CI 第二次全部通过（verify 1m32s）后才合并。真实验收证据与历史失败证据保留；合并不修复 BUG-019。

本次阶段及 BUG-014～017 的本地开发分支已清理；没有为本次新增专用 worktree，主仓库及其他任务工作树保留。后续仅提交此治理记录，不重新运行模型或开始下一 Step。

<a name="bugfix-bug-018-review-turn"></a>

## BUG-018：验收脚本混淆被审查回合与审查回合

> 日期：2026-10-18；跟踪：[bug-plan.md](../Bugs.md)；关联：[121](BugInvestigations.md#bugfix-bug-017-review-evidence)
> 状态：修复、本机完整验证、真实最终断言与当前 PR head CI 通过；PR #79 已合入，关闭

### 现象与复现

BUG-017 新增真实 App + scripted adapter 回归时，Main 成功 fetch 目标证据并提交 complete，但审查证据检查找不到该 Main Turn。此前 F12.7 从未走到完整成功断言，该错误没有被最终检查暴露。

### 已证实事实与根因

src/project/review.ts 的 ReviewService.submit 将 review.turn.turnId 写入 Node.lastReview.turnId；该 ID 表示被审查的 Node 回合，用于 isPending 去重，语义正确。scripts/compaction/checks.ts 却据此在 Main Session 中找同 ID 的 Turn，必然不匹配。BUG-017 初版新审计也沿用了该错误，定向测试明确失败；不修改生产 ReviewService 的正确语义。

### 修复内容

scripts/compaction/turns.ts 的 reviewTurnId 在每个 Main Turn 的首个 llm-requested 中读取系统注入的 review checklist，同时匹配 Node ID、被审查 Node Turn ID、reviewedRevision，返回实际 Main Turn ID。checks.ts 与 evidence.ts 共用该关联，避免凭时间或完成顺序猜测。

### 验证结果与边界

tests/integration/compaction/evidence.spec.ts 验证两个 Node 的 Main 审查 Turn 均与 Node Turn 不同、彼此不同；各自正确关联实际 fetch 结果，缺少记录时拒绝。这里验证运行时关联与读取事实，不声称 mock 证明模型计算正确。

该修复属于本次证据审计必需的验收关联修订，随 F12.7 草稿 PR #79 串行整合；不独立合并尚未通过真实验收的阶段代码。

### 后续

补齐本机完整验证和当前 head CI；阶段完整真实验收通过后随 PR 合入。

本机收口：System32 在 PATH 最前，Node 24.19.0；tsc --noEmit 通过，vitest run --maxWorkers=4 完整 130 文件 / 793 项通过（49.46s）。定向测试同时验证对应实际成功 fetch 返回行和缺行拒绝；当前 head CI 与合入待完成，保持未勾选。

代码提交 dd74d0c 已推送至阶段 [PR #79](https://github.com/likeWind221/Navo/pull/79)，[CI 39116730431](https://github.com/likeWind221/Navo/actions/runs/39116730431) 成功。该项本机和代码 CI 验证通过，阶段尚未合入，保持未勾选；文档收口 head CI 另行核对。

### 18:24 完整真实验收收口

代码 61bee29，gpt-6-luna，228699ms / 28 请求（25 任务 + 3 摘要），runner exitCode=0。三次 pressure 压缩 37074→17687、39383→18593、33072→11481，均被后续任务复用。审查前暂停、原始 JSON 交接、同库重启严格比较通过，模型请求数 14→14，无自动恢复请求。A / B JSON 独立校验均正确，80 条 / 总和 3958 / 20 异常；两 Node 均经 Main complete、零返工，AutoRun roadmap-complete，最终断言全部通过。

证据：C:/Users/likeW/AppData/Local/Temp/navo-f127-luna-20261018-182432/；按需审查 A 1596 字符、B 2507 字符，均未注册新资源或重读原始大文件。当前记录覆盖原关闭条件，不覆盖通用 TRANSPORT 底层诊断修复。完整范围见 [117](SessionContext.md#devlog-f12-7-acceptance) 与 [121](BugInvestigations.md#bugfix-bug-017-review-evidence)。本机 793 项、类型检查及代码 head CI 已通过；最终文档 head CI、PR #79 合并结果在收口记录补记。

### 合并与收尾

PR #79 已在当前 head 59ccd86 的全部 CI 成功后 squash 合入 master，合并提交 272916b695c57ad3f8f4d4470288d627386dcd0d。CI run 39119616113 第一次 4 项既有测试超时（Host process / Roadmap）；未修改代码或测试门槛，本机对应 3 文件 / 24 项原样通过（45.07s），同一 head CI 第二次全部通过（verify 1m32s）后才合并。真实验收证据与历史失败证据保留；合并不修复 BUG-019。

本次阶段及 BUG-014～017 的本地开发分支已清理；没有为本次新增专用 worktree，主仓库及其他任务工作树保留。后续仅提交此治理记录，不重新运行模型或开始下一 Step。

<a name="bugfix-bug-019-transport-diagnostics"></a>

## BUG-019：模型连接失败缺少可持久化的底层诊断

> 日期：2026-10-18；状态：仅排查，未修复；跟踪：[bug-plan.md](../Bugs.md)
> 关联：[121：F12.7 两轮真实失败](BugInvestigations.md#bugfix-bug-017-review-evidence)

### 现象与复现

用户授权排查连续两轮 TRANSPORT，不授权新增模型复验或网络配置变更。两轮分别在 17:58:43（Node B，全局第 24 次请求）及 18:08:48（Node A，第 11 次请求）失败。Session 仅保留 TRANSPORT / OpenAI Responses request could not be reached，无法从数据库区分 TCP 超时、TLS、连接重置等情况。

### 已证实事实与根因边界

#### Navo 错误路径

src/llm/adapters/openai.ts 的 fetch 异常分支在尚未取得 HTTP Response 时抛出该固定消息，并保留 Error.cause；signal 已取消时会走不同路径。HTTP 非成功状态由 httpFailure 处理，SSE 错误另有消息。因此这两轮不是已收到的 429 / 401，也不是报告为 Responses SSE 的事件解析或流中断。

src/llm/service.ts 的 normalizeFailure 对 LLMProviderError 只复制 code、message、status、retryAfterMs，没有传递底层 cause。scripts/compaction/request.ts 的失败记录也只保存 error.message。诊断信息在对象内存在，但没有进入持久化现场；旧数据库不能恢复已经丢失的异常对象。这是 BUG-019 已确认的排障缺口，与 BUG-017 的审查材料入口不同。

#### 第一轮：代理服务器连接超时已找到对应证据

实际路径为 Node 24.19.0 --use-env-proxy → HTTP(S)_PROXY=http://127.0.0.1:7897 → Mihomo → AI网站分组 / 美国圣何塞04 → api.openai.com:443。NO_PROXY 只含本机地址，未绕过该目标；7897 由 Mihomo PID 25092 监听。

C:/Users/likeW/AppData/Roaming/mihomo-party/logs/core-2026-10-18.log 在 17:58:43.041183100+08:00 记录：node.exe 请求 api.openai.com:443，经 AI网站分组连接 pq.us04.yydjc.top:443，dial tcp 142.202.241.186:443 与 142.202.241.178:443 均 i/o timeout。验收适配器在 UTC 09:58:43.044Z（本地 17:58:43.044）记录请求失败。两者时刻相差约 3ms，提供了直接的同目标、同进程、同时间关联。

可确认该次请求失败点是本机 Mihomo 到代理服务器的 TCP 连接阶段；不是 Node 计算或压缩算法失败，也不能归因于 OpenAI 返回业务错误。此证据不能进一步证明是代理服务器、到服务器的网络还是中间设备导致超时。

#### 第二轮：同一代理路径，底层原因仍未证实

18:08:47.214 与 18:08:48.115 的日志均记录 node.exe → api.openai.com 经同一分组和节点，但附近没有相同的节点连接超时告警。不能用第一轮的 timeout 直接替代第二轮根因；连接重置、TLS 或短时链路异常仍只是候选，旧 cause 已丢失。

#### 当前路径及无模型探测

18:18–18:19，用与验收相同的 Node 和 --use-env-proxy，连续六次向同一 /v1/responses 端点发无认证空对象 POST，均返回预期 401；耗时 346–1905ms，Undici request:error 订阅未记录错误。没有发送 Token、未生成内容、未产生模型推理请求。原始结果：C:/Users/likeW/AppData/Local/Temp/navo-transport-probe-1792318739573.json。

curl 绕过 HTTP 代理与显式经 7897 两条路径均收到 401，约 1.26s / 1.05s。TUN 开启且 api.openai.com 解析为 198.19.0.88，Find-NetRoute 命中 Mihomo；core 日志证明前者仍经 TUN 命中同一 AI 分组。因此这不是“直连对比代理”的独立出口试验，不能据此建议关闭环境代理或认定 fake-IP 冲突。

当前 fake-IP 范围为 198.19.0.1/16、TUN 开启、rule 模式；aTrust 进程存在，但未发现其接管这两次 API 请求的证据，不因两个程序同时运行而判定 VPN 冲突。

代理关联摘要：C:/Users/likeW/AppData/Local/Temp/navo-transport-path-1792318796869.json。当前成功只证明探测时可达，不证明较长、有认证的大请求持续可靠或完整模型验收成功。

### 修复内容

仅排查，未修改代码、代理选择、DNS、TUN、VPN、证书校验、重试或 Agent 配置。未进行新模型调用，未重新打开失败 App / 数据库写入状态，旧两轮证据均保留。

### 验证与实际边界

代码检查与配置/日志对照、六次无认证 Node 探测、两条 curl 路径对照均已完成。没有验证其他代理节点，没有证明第二轮 TCP/TLS 的具体错误，也没有复验 F12.7。本次只更新文档，不重复运行本机完整测试。

参考 [OpenAI 连接错误说明](https://developers.openai.com/api/docs/guides/error-codes)：连接错误与返回 HTTP 状态的 API 错误应区分；本次具体代理超时归因来自本地日志，不由官方通用说明推定。

### 后续建议（未实施）

1. 经用户授权后，仅为当前 AI 分组选择经验证的更稳定代理节点，再做不生成内容的连通检查；不默认全局切换、关闭 TUN 或绕过证书验证。
2. 给连接失败保留有限、安全的底层分类，例如允许列表内的 code / errno / syscall / 错误阶段；分别处理内层 cause 或 AggregateError。不直接序列化完整 Error、Headers、请求体、Token 或代理 URL 凭据，也不把内部诊断注入模型上下文。具体契约需先形成修复设计，再实施。
3. 以上不自动授权再跑模型、改网络或增加重试。BUG-019 保持未勾选；后续用户授权的 18:24 运行已完成 BUG-017 的两 Node / Main 验收，见 [121](BugInvestigations.md#bugfix-bug-017-review-evidence)。该次成功未补齐本项底层诊断能力。

<a name="bugfix-bug-020-file-version-fixture"></a>

## BUG-020：文件版本分页测试前提

### 现象与复现

2026-10-19，分支 `feature/f13-1a-step-c`，Step D head `9ea789d` 的 [CI 39267061717](https://github.com/likeWind221/Navo/actions/runs/39267061717) 为 850 通过 / 1 失败。失败位于 `tests/tools/file/concurrency.spec.ts:93`：预期拒绝覆盖，实际写入成功。这是断言失败，不能归为超时。D1–D8 在同轮 CI 均通过。跟踪入口：[BUG-020](../Bugs.md)。

### 已证实事实与根因假设

- 两份测试内容长度相同，连续 `writeFile` 复用同一文件对象，没有确保 mtime 不同。
- 既有 [Phase 8 契约](AgentCore.md#devlog-phase-8-file-tools-plan) 明确使用 `dev:ino:size:mtimeNs`，非内容摘要；生产实现完全遵循这一契约。若这些字段相同，分页观察被视为同一版本。
- 原 CI 未输出两次 stat，不能追认原始 mtime 相同为现场测得事实；时间碰撞符合实现和失败表现。可以确认测试缺少“不同 token”的必要前提。本次不扩展为识别相同元数据的任意外部内容变更，也不增加内容哈希。

### 修复内容

仅修改原分页回归：两次实际写入后分别 `utimes` 为相差 2 秒的固定时间，并通过 `probeFile` 断言 token 确实不同，再执行第二页读取。保留原覆盖拒绝和文件内容不变断言，没有跳过、重试、随机等待或放宽超时。这里操作的是测试临时文件，与 Step D 用户锁时间完全无关；真实中断矩阵仍等待锁自然过期。

### 验证结果与边界

Windows，bundled Node 24.19.0，System32 与 bundled Node bin 前置 PATH。

- `node node_modules/vitest/vitest.mjs run tests/tools/file/concurrency.spec.ts`：5 通过 / 0 失败，621 ms（随后把前提断言收紧为直接比较 token）。
- 最终 `pnpm typecheck`：通过，无 TypeScript 错误。
- 最终 `pnpm test --maxWorkers=4`：851 通过 / 0 失败，134 文件，365.15 秒，含收紧后的 token 前提断言及全部 D1–D8。
- 修正代码 head `c345950` 的 [GitHub CI](https://github.com/likeWind221/Navo/actions/runs/39269224586)：typecheck 与完整 851 项均通过，0 失败，D1–D8 均通过。

### 后续

修正随用户指定的原功能分支独立提交，不另开或合并 master；PR #80 保持 Draft。本机完整及修正代码 head CI 均通过，BUG-020 关闭；PR 仍待人工审核。本记录不把 stat freshness 升级为跨进程原子内容 CAS，也不宣称硬件故障或断电已验收。

<a name="bugfix-bug-021-022-ci-timeouts"></a>

## BUG-021 / BUG-022：CI 完整套件两项超时

### 现象与复现

2026-10-19，分支 `feature/f13-1a-step-c`。代码 head `c345950` 的 [CI 39269224586](https://github.com/likeWind221/Navo/actions/runs/39269224586) 为 851 通过 / 0 失败；仅追加文档的 `333f094` 的 [CI 39270330070](https://github.com/likeWind221/Navo/actions/runs/39270330070) 为 849 通过 / 2 失败，两项均无断言错误，只有超时：

- BUG-021：`tests/host/process.spec.ts:263` 跨进程续接测试，`Test timed out in 20000ms`，实际 20012 ms。
- BUG-022：`tests/integration/compaction/evidence.spec.ts:29` 证据集成测试，`Test timed out in 5000ms`，实际 5266 ms。

同轮 D1–D8 与 BUG-020 均通过；本轮两项超时与 BUG-020 无关，不归入其修复记录。

### 已证实事实与根因假设

#### BUG-021：mock 脚本耗尽触发重试退避

- 成功 run 中该测试 17.969 秒，失败 run 20012 ms；同文件相邻的 standalone 续接测试分别为 18.484 / 19.573 秒，均贴近 20 秒上限。
- 本机修复前阶段计时：第一次 Host 全部完成约 0.58 秒；第二次 Host 中 `continue-main` 28 ms，`continue-node` 14.956 秒。
- 第二次 Host 未传 `NAVO_MOCK_LLM_MODE`，默认 `completed` 只排队 1 个响应；测试却发送 2 个 Turn。第二个请求使 mock 报 `script-exhausted`，经 LLM service 归一为可重试的 `stream-failed`，按 500 ms / 1 s / 2 s / 4 s / 8 s 加抖动重试约 15 秒后失败。
- 原测试未断言续接 Turn 的状态，失败 Turn 仍被判定通过。根因已确认，属于测试夹具与断言缺口，不是 Host 或生命周期内核挂起。

#### BUG-022：默认预算过紧

- 成功 run 3.205 秒，失败 run 5.266 秒。
- 本机阶段计时合计约 0.91 秒；耗时集中在 11 个资源发布（约 0.56 秒）、两个 Node 与 Review（约 0.22 秒）；重启约 30 ms。
- `createWorld` 使用 `maxModelRetries: 0`，脚本耗尽会立即抛错，不会产生 BUG-021 的退避；未发现固定等待或锁等待。根因是重的进程内集成测试沿用默认 5 秒预算，与 CI 4 worker 下的波动过近。

### 修复内容

- `scripts/host/mock.ts`：`completed` 模式排队 16 个 completion handler，允许单个 Host 进程服务多个 Turn。
- `tests/host/process.spec.ts`：两个续接测试断言所有续接 Turn 以 `turn-completed` 结束，夹具耗尽不再静默通过。
- `tests/integration/compaction/evidence.spec.ts`：该项显式设置 15 秒单项预算，与同类 compaction 集成测试一致。
- 未修改生产代码；未调整全局超时、未跳过测试、未增加无依据重试。

### 验证结果与边界

Windows / bundled Node 24.19.0；System32 与 bundled Node bin 前置 PATH。

- `pnpm typecheck`：exit 0。
- `pnpm test --maxWorkers=4`：851 通过 / 0 失败，134 文件，282.90 秒。
- `tests/host/process.spec.ts`：25 通过 / 0 失败，260.33 秒。
- `tests/host/process.spec.ts -t "asset crash recovery"`：8 通过 / 0 失败，242.88 秒。
- 两个超时场景定向回归：Host 续接 1 通过，测试 1.13 秒；evidence 1 通过，测试 864 ms。standalone 续接 1 通过，测试 1.02 秒。
- 当前 head `5858f28` 的 [CI 39274751429](https://github.com/likeWind221/Navo/actions/runs/39274751429)：typecheck 通过；851 通过 / 0 失败，134 文件，310.98 秒。原两项超时分别降为 Host 续接 3.623 秒、evidence 2.591 秒，standalone 续接 2.493 秒；D1–D8 全通过。BUG-021 / BUG-022 关闭。

本记录不宣称已覆盖操作系统断电、文件系统硬件故障或其他共享 runner 的整体稳定性；15 秒单项预算只约束该长流程集成测试。

### 后续

修复随原功能分支独立提交并推送，PR #80 保持 Draft，不合并 master。当前 head CI 已通过，本记录与跟踪表已关闭两项；F13.1a 整体仍进行中。

<a name="bugfix-bug-023-replayed-operation-result"></a>

## BUG-023：已完成操作的重试返回后续 Resource 状态

日期：2026-10-20；分支：`fix/bug-023-replayed-operation-result`；基线：`35fd7ab`。

### 现象与复现

同一个 `operationId` 重试已成功的创建/替换操作时，`ResourceLifecycle.write()` 只按 `resource_id` 读取当前投影并直接返回。只要该 Resource 在首次提交后继续变化，调用方就会拿到后续状态：

- 创建后替换，再重试创建：返回代次 2 与 revision 2 的 Resource，冒充原创建结果。
- 创建后修改元数据，再重试创建：返回 revision 2，冒充原创建结果。
- 创建后删除，再重试创建：删除投影仍保留 Resource 主体，重试返回已删除对象，语义上等于复活。
- 删除操作重试虽返回成功，但未显式核对原删除事件；`business_result` 只是操作记录字段，不是提交事实的独立证明。

修复前回归测试中，前三项分别得到上述错误结果；第 5 项（删除重试）已具备幂等行为，但没有提交事件核对。

### 已证实事实与根因假设

- 已证实：`src/resource/lifecycle.ts` 的已完成操作分支只调用 `store.getState(resource_id)`；没有核对操作记录对应的提交事件、提交 revision 与目标代次。
- 已证实：`projector` 在删除后保留 `status: "deleted"` 的 Resource 主体，因此“state 存在”不等于“Resource 仍有效”。
- 已证实：操作记录的 `business_result` 与 Resource 事件在同一 SQLite 事务中提交，但快速返回路径未使用事件校验，无法发现 Resource 后续变化。
- 根因已确认，不是并发时序问题：同一 `operationId` 的并发请求由内存 `running` 表合并；问题出现在跨请求的已完成重试路径。

### 修复内容

| 文件 | 改动 |
|---|---|
| `src/resource/commit.ts` | 新增操作与提交事件的共享核对：按 `operationId` 查找事件，校验事件类型、`resourceId`、`baseRevision` 与 `revision = baseRevision + 1`，并核对目标代次与准备文件位置。 |
| `src/resource/lifecycle.ts` | 已完成创建/替换重试先核对提交事件，再要求 Resource 仍为 active 且 `revision`、`assetGeneration` 与提交事件一致；否则返回 `operation-result-stale`，已删除则返回 `resource-unavailable`。已完成删除重试同样核对原删除事件后才返回成功并重试清理。 |
| `src/resource/errors.ts` | 新增 `operation-result-stale`。 |
| `src/resource/recovery.ts` | 清理恢复复用同一核对，删除重复的事件一致性判断。 |
| `tests/resource/assets/retry.spec.ts` | 新增五组回归：立即重试、替换后重试、删除后重试、改元数据后重试、删除重试。 |

不新增数据库表、不保存不可变响应快照，也不改变 `business_result`；原操作仍保持 `succeeded`。删除接口仍返回 `void`，重试不重复写事件或删除文件。

### 验证结果与边界

环境：Windows 11；可用 Node **22.23.1**（项目声明 ≥24，本机未安装 Node 24，未使用项目验收基线）；命令前将 `C:\Windows\System32` 置于 PATH 最前。

| 命令 | 结果 |
|---|---|
| `pnpm typecheck` | 通过，exit 0 |
| `node node_modules/vitest/vitest.mjs run tests/resource/assets/retry.spec.ts tests/resource/assets/flow.spec.ts tests/resource/assets/recovery.spec.ts tests/resource/lifecycle.spec.ts` | 4 文件、28 项通过 |
| `pnpm test --maxWorkers=4` | 135 文件、856 项通过（基线 851 项 + 新增 5 项） |

回归同时断言返回值、Resource 事件数量、操作终态与磁盘文件存在性。PR #81 head `bb43dcb0f4bcae1464faff229e79ae248c7a72ff` 的 GitHub Actions CI 已通过，PR 已于 2026-10-20 合并（merge commit `cb32c9a1d0ad4b7bed446e240a6063502c90eeab`）。本机完整测试使用 Node 22.23.1，未达到项目声明的 Node ≥24 基线；远端 CI 通过不等于本机 Node 24 已单独验收。不包含完整不可变操作结果快照模型。

### 后续

已完成：PR #81 已合并且 GitHub Actions CI 通过。若未来确实需要返回原操作的完整响应快照，应单独设计操作结果模型，不在本次范围内。

<a name="bugfix-bug-024-index-compatibility"></a>

## BUG-024：索引版本兼容性判断

日期：2026-10-23
基线：当前 master `1b61b68`；分支：`fix/bug-024-index-compatibility`。

### 现象与复现

旧 Chunker 或向量编码版本的活动索引可能阻止重建；旧 Chunker 的 building 可能恢复发布。使用磁盘 SQLite 预置旧版本索引后重启复现。

### 已证实事实与根因假设

`needsBuild()` 手写条件遗漏 `chunker_version`、`vector_encoding_version`；`recoverable()` 仅调用 `compatibleProvider()`，遗漏 Chunker，并仅过滤不兼容记录，未将其废弃。根因已由源码确认。

### 修复内容

- `needsBuild()` 调用现有 `compatible()`，统一检查正文代次、Chunker、Embedding provider/model/revision/dimension、文档与查询模板和向量编码版本。
- `recoverable()` 在原事务内读取当前正文并调用同一函数；正文不存在或不兼容的 building 直接 superseded，不进入恢复发布，后续调度按当前版本构建。
- 参数化回归覆盖两种旧版本各自的 active / building 状态；断言实际重新 Embedding 当前正文、旧 build 被废弃、新 build 使用当前版本，并检查 building 在新 Embedding 前已经废弃。
- 不修改数据库结构，不新增表或字段，不扩展其他 F13 功能。

### 验证结果与边界

Windows PowerShell，Node `v24.19.0`：

- `pnpm exec vitest run tests/resource/index tests/storage/indexing.spec.ts`：3 文件、14 项通过，包含新增 4 项版本回归和既有兼容 building 恢复。
- `pnpm typecheck`：通过。
- `git diff --check`：通过。

使用 mock Embedding，不调用真实模型 API。2026-10-23 首轮仅进行本地相关检查；2026-10-24 用户授权并入 F13.3c 的 [PR #92](https://github.com/likeWind221/Navo/pull/92)，本次组合验证见下。

### 后续

修复已通过独立提交并入 `phase13-f13.3c-graph`，随 PR #92 推送；2026-10-24 用户明确授权合并，PR #92 已合入 master（de2bb17）。

### 2026-10-24 组合验证

- `pnpm exec vitest run tests/resource/index tests/resource/graph tests/storage/indexing.spec.ts --maxWorkers=4`：7 文件、39 项通过。
- `pnpm typecheck`：通过。
- `pnpm test --maxWorkers=4`：150 文件、963 项全部通过，用时 352.98 秒。
- `git diff --check`：通过。PR #92 head `bc5bd11` 的 CI run `40060389161` 成功；已按用户授权 squash 合入 master（`de2bb17`），BUG-024 关闭。

<a name="bugfix-bug-025-fetch-timeout"></a>

## BUG-025：固定地址 HTTP 测试偶发超时

### 现象与复现

2026-10-24，F13.3d 分支首轮 `pnpm test --maxWorkers=4` 在 Windows PowerShell / Node v24.19.0 下运行 325.75 秒，152 文件 / 980 项中 979 项通过。`tests/tools/fetch/network.spec.ts` 的 `connects to a pinned address without resolving the URL hostname` 超过默认 5000 ms，报告该场景 6911 ms。该测试使用本机临时 HTTP Server 与固定回环地址，不访问真实外部网站。

### 已证实事实与根因假设

- 本轮没有修改该测试、Fetch 网络代码或其直接依赖；与 origin/master 的对应路径 diff 为空。
- 同分支随后运行 `pnpm exec vitest run tests/tools/fetch/network.spec.ts --maxWorkers=1`，1 文件 / 7 项通过，测试 103 ms、总用时 579 ms。
- 单次完整套件超时与单项成功不能确定原因，也不能证明不存在偶发问题。并发负载或本机调度是待验证假设，不作为已确认根因。

### 修复内容

仅排查，未修复。没有修改网络实现、测试断言、超时、并发预算或全局测试配置；不为通过门禁隐藏首轮失败。

### 验证结果与边界

`origin/master` 的干净 detached worktree（ccb081f）使用同一 Node 24 与依赖运行相同定向命令，7 项通过，测试 106 ms、总用时 473 ms。分支与 master 的定向都未复现超时，因此对照不能建立首轮超时的因果归属。同分支完整复验结果见下文。F13.3d 自身专项与 typecheck 已通过，阶段记录见 [147](ResourceRetrieval.md#devlog-f13-3d-retrieval)。本项仍未关闭，不以定向成功代替完整套件。

第二轮同分支相同完整命令 `pnpm test --maxWorkers=4`：152 文件 / 980 项全部通过，用时 279.98 秒。该结果满足本次本机完整检查，但没有修复或定位本项偶发超时；BUG-025 继续保持未勾选。PR #93 代码 head 6898b88 的 CI run 40102211673 成功，包含 normal / crash recovery tests；已合入 master（0c86f7e）。此结果不定位偶发超时，不关闭本项。

### 后续

若复发，补充连接、响应与关闭阶段的现场耗时，再决定是否需要独立修复；不凭一次超时调整预算。关闭需定位原因、实施必要修复，并完成相关回归、本机完整验证与当前 PR head CI。

跟踪入口：[bug-plan.md](../Bugs.md)。

<a name="bugfix-bug-026-retrieval"></a>

## BUG-026：双路检索精简与 Chunk Top-K

日期：2026-10-24
状态：✅ 本机完整验证与当前代码 head CI 通过，PR #94 已合入 master（408a83c）。

### 现象与复现

PR #93 实现向量、独立 FTS5/BM25、图谱三路召回；默认 topK=10 表示 10 组 Resource，每组最多 5 个 Chunk。用户要求恢复向量与图谱两路，最终按 Chunk 计数。本轮是 F13.3d 既有能力修复，不是新 Step，当前 Agent 串行维护共享文档。

### 已证实事实与根因假设

已核实 retrieval.ts 在分组后按 topK 截断，lexical.ts 是独立文本通道；实体名称匹配由 graph.ts 独立负责，不依赖 FTS5。属于已确认设计偏差。原交付记录 [147](ResourceRetrieval.md#devlog-f13-3d-retrieval) 保留历史事实，当前检索语义以本记录为准。

### 修复内容

```text
Query + Project + Viewer
          |
[reuse] Resource ACL / folder scope
          |
[modify] Vector Top-30 --------> [modify] Graph seeds
          |                     exact names + <=10 semantic entities
          |                              |
          |                     [modify] <=2 hops / <=40 chunks
          |                              |
          +---------------+--------------+
                          |
              [reuse] RRF + current source checks
                          |
              [modify] Global Chunk Top-K / <=3 per Resource
                          |
              [modify] Resource groups + global rank
```

- `src/resource/retrieval.ts` 的 `search()` 保留 hybrid（默认）和 vector；移除 keyword 模式，运行时拒绝旧模式。`vectorTopK` 默认 30、范围 1–100，独立于最终 `topK`（默认 10、范围 1–100）。`maxHops` 默认 2、范围 0–2。先调用现有向量入口，返回后重读 `scope()`（权限、ID、文件夹后代的交集），再读取范围内图谱；空范围不调用 Provider。原有 4096 字符、取消、错误透传、当前 Chunk 和资产代次校验保留。
- `search()` 按两路 RRF 的全局排名逐个查找有效 Chunk。无效或某 Resource 已有 3 个时跳过，继续补选后续候选，直到 topK 或候选耗尽。仅在接纳时产生连续 `rank`，从 1 开始；然后按首次命中顺序组成 Resource 组，组内保留排名顺序，资料分数仍为最佳 Chunk 分数。分组并不构成全局顺序，消费方按 Chunk.rank 排序恢复；不会先选 10 组再输出最多 50 个。候选不足、有效性过滤或每资料上限都可能使数量小于 topK。
- `retrieval/types.ts` 增加内部请求 vectorTopK 和 Chunk.rank，移除 keyword 模式 / 来源类型；不新增公共 RPC 或 UI 协议。`IndexSearch` 自身的 topK 和余弦分数语义不变。
- `retrieval/graph.ts` 的 `graphSearch()` 保留 `mentions()` 的 NFKC、大小写归一、非汉字完整名称边界和汉字名称子串匹配；精确名称种子最多 16。按向量 Chunk 排名收集对应实体，排除已直接命中的实体，语义派生实体最多 10，再合并为种子。沿用 `node()`、按种子/实体去重的双向 BFS、每来源最多 8 份、64 个访问状态及 100 条路径边界；统一入口把跳数限定为两跳。图谱候选按首次出现顺序最多保留 40 个不同 Chunk，同一个已保留 Chunk 的其他路径仍保留。实体命中和关系扩展共属图谱一路，不额外增加 RRF 权重。
- `retrieval/fusion.ts` 复用等权 `1/(60+rank)` RRF、单路重复 Chunk 只计一次分、来源与路径合并、Chunk ID 稳定平分排序，不改算法。
- 删除 `retrieval/lexical.ts`，移除入口专用 `chunks()` 全量扫描和 `src/storage/retrieval.ts` 的 `scanSearchChunks` / `SearchChunkQuery`。存储模块只保留输出前实际使用的 `getSearchChunk()`，职责仍为当前 active build、ready 正文代次与 Chunker 版本校验。没有依赖或 Schema 变化；已有向量索引的分批扫描不受影响。

例如融合后 A1、B1、A2、A3、A4、C1，topK=5：选 A1(rank1)、B1(rank2)、A2(rank3)、A3(rank4)，A4 因同资料上限跳过，补 C1(rank5)。返回 A/B/C 三组，不能直接把各组拼接当作全局排名。

#### Harness 对照与取舍

实施前只读检查固定提交 `687f282e8625c6b8d11ff58211a90524be2e4317` 的 [packages/llm/llm-deepseek/src/adapter.ts](https://github.com/deepseek-ai/deepseek-harness/blob/687f282e8625c6b8d11ff58211a90524be2e4317/packages/llm/llm-deepseek/src/adapter.ts)：`generate()` / `request()` 使用调用方取消信号并清理传输。本次保持 Navo 既有 Provider 的 AbortSignal 与异步返回后取消检查，不修改传输或新增 Runtime、重试和静默降级。Harness 此文件不提供 GraphRAG 候选算法；30/10/40 是本项目按用户建议采用的首版预算，不是行业标准或效果最优结论。

短文件复核：存储检索是事务能力边界，内部 types 是请求/结果协议，fusion 有独立算法回归，均保留原职责文件；本次无超过 300 行的新增或修改手写文件。

### 验证结果与边界

- Node v24.19.0，临时 PATH 将 Windows System32 与 bundled Node 置前，不改全局环境。
- 初次专项测试新写的 Provider 夹具多了一个右花括号，导致 search.spec.ts 解析失败；修正后检索专项 2 文件 / 21 项与 typecheck 通过。随后增加图候选恰好 40 个的回归；最终 `pnpm typecheck` 通过，完整 `pnpm test --maxWorkers=4` 为 152 文件 / 985 项全部通过（280.13 秒），检索部分 22 项；`git diff --check` 通过。
- 回归覆盖：无向量命中的中英文实体名称、两跳/反向/环路/私有桥梁、最多 10 个语义实体和 40 个图候选、两路 RRF、全局 Top-K 与每资料 3 个、跨组 rank、候选预算独立传参、目录与 ID 范围、撤权/替换/删除/取消、重开持久库与未配置 Provider。
- 不运行真实模型 / API / GPU 任务；不声称实际召回质量、规模性能或双路优于三路已由实验证明。同步图快照仍可能读取整个可见图，候选 40 个不等于图读取内存上限。没有配置 Provider 时两种模式均明确报错，不降级为文本搜索。
- 不修改 Fetch / BUG-025，也不因此关闭已有未修复问题。

### 后续

跟踪入口见 [Bug 计划](../Bugs.md)。[PR #94](https://github.com/likeWind221/Navo/pull/94) 代码 head `57c9121` 的 [CI run 40104826929](https://github.com/likeWind221/Navo/actions/runs/40104826929) 全部成功（typecheck、normal tests、crash recovery tests），已 squash 合入 master（`408a83c`）。本地与远端修复分支已删除，保留主仓库和既有其他 worktree；无本次专用开发目录。最终回复交付模块地图、代码导读和实际边界。只修复既有 F13.3d，不启动 F13.4、公共 RPC / Bridge、前端、重排模型或社区检索。当前请求/输出为已接入 ctx.retrieval.search 的内部能力。最终交付需附代码导读。

<a name="bugfix-bug-027-029-retrieval"></a>

## BUG-027–029：检索事务、实体名称与融合分数

日期：2026-10-24
状态：✅ 三项修复、本机完整验证和当前代码 head CI 通过；PR #95 已合入 master（83c54fa）。

### 现象与复现

- BUG-027：融合候选循环逐个调用 `storage.atomic(tx => tx.getSearchChunk(...))`。无外层事务时每次执行事务提交，存在结构上的不必要开销；不将它描述为已证实的线上性能故障。
- BUG-028：汉字名称通过 `includes` 命中，再按图读取顺序截取 16 个种子。查询“图谱检索”可能同时选中“图”“图谱”“检索”等嵌套名称。
- BUG-029：`RetrievalChunk extends IndexSearchResult` 却将继承的余弦 score 填为 RRF 分数，给后续消费造成语义歧义。

本轮由用户明确授权修复三项问题，当前 Agent 串行维护共享控制面；均属于已有 F13.3d 修复，不分配新 Step。跟踪入口：[Bug 计划](../Bugs.md)。

### 已证实事实与根因假设

`src/storage/database.ts` 的 atomic 在无 pending 时调用 commit，有 pending 才复用事务。现有候选循环没有外层事务。中文 includes 和类型继承均已由源码确认；没有真实服务并发或线上延迟证据。当前双路候选由向量默认 30 / 可配置最多 100 与图谱最多 40 个不同 Chunk 组成，RRF 按 Chunk ID 去重；不会因重复图路径无限增加待校验候选。

### 修复内容

```text
Query + scope
      |
[reuse] Visible vector retrieval
      |
[modify] Exact name spans + longest overlap selection
      |
[reuse] Graph traversal + RRF
      |
[modify] One atomic: source checks + global Chunk selection
      |
[modify] Resource groups + rank + fusionScore
```

#### 单次候选事务

`src/resource/retrieval.ts` 的 search 在事务外完成异步向量调用、权限复查、图谱与 RRF，再用一次同步 atomic 执行原候选循环。循环内直接调用 tx.getSearchChunk，保留 active build、ready 正文、Chunker 版本、Resource 资产代次检查与每资料最多 3 个、全局 Top-K 和 rank 规则。不增加存储 API、不修改 SQL 或 StorageService；不在事务中 await、请求 Provider 或做图遍历。资料整理与权限范围仍由 scope 确定，读取后的异常继续交给现有事务边界处理。单次事务减少提交次数，不声称已测得写入等待下降。

#### 完整名称匹配

`src/resource/retrieval/graph.ts` 新增同文件 helper `matchEntities(query, entities)`：

1. 将查询及名称做 NFKC 与小写归一；用 Node 24 内置 Intl.Segmenter（zh，word 粒度）收集查询词边界。不增加分词依赖或模型。
2. 只接受名称整体的精确字符出现，开始与结束均须在边界上；不用编辑距离或向量相似度替代名称匹配。单汉字只在查询整体（trim 后）等于该字时直接命中，避免分词器把“图谱”切为“图 / 谱”时重新引入单字噪声。
3. 枚举出现位置，先按名称跨度长到短、查询位置、实体 ID 排序；重叠区间保留最长名称，另一个非重叠位置明确出现的短名称可保留。相同跨度的不同类型同名实体保留，因为仅凭名称不能消歧。
4. 最多选择 16 个不同直接实体；同一名称多次出现不重复种子。图谱实体先按 ID 排序，使直接匹配与同一语义 Chunk 内的实体选择不依赖读取顺序；语义实体仍按向量 Chunk 排名派生，最多 10 个。BFS、两跳、证据与候选上限不变。

例如图中有“图”“图谱”“检索”“图谱检索”：查询“如何使用图谱检索？”只直接选择“图谱检索”；查询“图谱检索与图谱”选择完整名称及后一个独立位置的“图谱”；“地图”不会直接命中单字“图”。短实体仍可能作为语义证据关联实体或真实关系邻居出现，不声称检索结果会完全排除它们。

这是基于完整词边界和最长跨度的词典匹配，不是实体识别/消歧模型。中文词边界依赖 Node/ICU 词典，可能漏掉未收录词或产生不符合领域习惯的边界；拼写错误、别名、指代不做近似匹配，后续应以真实语料评估。不能将规则称为“已经解决中文实体准确识别”。

#### 独立融合结果

`src/resource/retrieval/types.ts` 的 RetrievalChunk 独立声明来源、正文、偏移、标题路径、页码、rank、代次、matches 和 paths，不再继承 IndexSearchResult。Chunk 与 Resource 组均将 score 改名 fusionScore；资料组 fusionScore 仍等于其最佳 Chunk 的融合分数。生产入口同步赋值；内部 fuseRanks 保留其局部 score 运算，不改变 RRF 算法。原 IndexSearchResult.score 继续是向量余弦相似度，没有旧字段别名或兼容 fallback。本轮契约是已有内部服务实际使用的结果，不是新公共 RPC。

#### 对照来源与不采用项

- [Neo4j RAG 官方说明](https://neo4j.com/docs/neo4j-graphrag-python/current/user_guide_rag.html)：VectorCypherRetriever 在向量命中后执行自定义图查询，不规定统一的中文名称匹配算法。
- [Neo4j Knowledge Graph Builder](https://neo4j.com/docs/neo4j-graphrag-python/current/user_guide_kg_builder.html)：同 label / name 的精确合并及可选语义/模糊 resolver 属于建图后的实体去重，不等同查询阶段实体链接。本次不照搬去重器，也不引入全文召回或 Neo4j 数据库。
- [Cypher 字符串操作](https://neo4j.com/docs/cypher-manual/current/expressions/predicates/string-operators/)：CONTAINS 是子串语义，不能把它描述为完整名称相等。
- 复用已检查的 DeepSeek Harness 固定提交 `687f282e8625c6b8d11ff58211a90524be2e4317`，`packages/llm/llm-deepseek/src/adapter.ts` 的请求取消生命周期；本轮没有改变 Provider/AbortSignal 边界或新增 Runtime、重试、降级。该源码不提供中文实体匹配或本地 SQLite 算法。

### 验证结果与边界

Node v24.19.0，Windows System32 与 bundled Node 临时置于 PATH 前，不改全局配置。

- `pnpm exec vitest run tests/resource/retrieval --maxWorkers=4`：2 文件 / 24 项通过。新增中文完整名称、重叠/独立出现位置、单字、反序图快照、归一化与稳定截断；原全局预算场景补断言仅一次 atomic、结果只包含 fusionScore，保留旧来源/权限/取消/持久化回归。
- `pnpm typecheck` 通过；完整 `pnpm test --maxWorkers=4` 为 152 文件 / 987 项全部通过（267.96 秒）；`git diff --check` 通过。未调用真实 Embedding / LLM API 或 GPU，不改变 BUG-025 的未修复状态。

#### 本地耗时对比

`scripts/retrieval/benchmark.ts` 是显式运行的本地对比脚本，不进入生产默认组合或测试默认运行。复用测试用 createApp / 临时持久库与 mock Embedding，创建 12 份资料，每份 12 段。调用实际旧/新 search，vector 模式、vectorTopK=100、topK=10，先核对返回 Chunk ID 与 rank 顺序相同，再统计 atomic 调用，预热 20 对、交替顺序测量 200 对，用 performance.now 统计中位数与 P95，finally 清理本次临时资料库。`ids()` 仅用于对比所选片段顺序；`measure()` 包含完整 search 耗时；`stats()` 排序后取固定样本分位点，没有统计显著性声明。

首次同进程对比：

| 指标 | 修复前 | 修复后 |
|---|---:|---:|
| search 中位数 | 13.4535 ms | 11.9618 ms |
| search P95 | 16.5086 ms | 13.8271 ms |
| 每次 search 的 atomic 次数 | 38 | 2 |
| 其中候选读取事务数 | 37 | 1 |

中位数约减少 11.1%，P95 约减少 16.2%。仍保留的 1 次事务来自向量扫描；实际 SQL 查询条数未因本修复减少。该场景同一资料多个候选被每资料上限跳过，候选阶段检查 37 条才选满 10 个。没有外部网络延迟，不代表默认候选规模、hybrid 名称处理成本或生产并发性能，也不证明所有检索都更快。测量时未同时运行完整套件。中文匹配改动未混入此 vector 模式对比。

复现命令（仓库根目录，Node 24）：

```powershell
git show 4655a58:src/resource/retrieval.ts | Set-Content -Encoding utf8 src/resource/baseline.ts
pnpm exec tsx scripts/retrieval/benchmark.ts src/resource/baseline.ts
Remove-Item -LiteralPath src/resource/baseline.ts
```

baseline.ts 是保持原相对导入的临时旧源码，脚本只通过旧类 prototype.search 调用当前服务实例，不重复注册 Cordis 服务；完成后删除再运行 typecheck。整理后的最终脚本已按上述命令实际运行成功：中位数 13.8381→12.3286 ms，P95 16.7267→15.4687 ms，事务调用仍为 38→2；所选 Chunk ID / rank 顺序相同。中位数约减少 10.9%，P95 约减少 7.5%，与首次变化幅度不同，保留两轮原始统计，不择优替换。两轮测量均没有与完整测试并发，临时 baseline.ts 已删除。代码 head `cdcf0c4` 的 [CI run 40105911443](https://github.com/likeWind221/Navo/actions/runs/40105911443) 已通过 typecheck、normal tests 与 crash recovery tests。

### 后续

当前修改文件为 retrieval.ts、retrieval/graph.ts、retrieval/types.ts、两个检索 spec、本地对比脚本及本修复记录/计划/索引。没有修改 StorageService、存储 SQL、数据库 Schema、依赖或前端代码。未交付公共 RPC/Bridge 或 F13.4。[PR #95](https://github.com/likeWind221/Navo/pull/95) 已 squash 合入 master（`83c54fa`）。BUG-027、BUG-028、BUG-029 分别满足关闭条件；BUG-025 未修复。开发分支本地与远端均删除，无本次专用 worktree 或开发文件夹，保留主仓库与其他既有 worktree；临时 baseline 已清理。最终回复交付模块地图、代码导读与实际边界。

<a name="bugfix-bug-030-embedding-deployment"></a>

## BUG-030：Embedding 与实际部署模型对齐

日期：2026-10-25
状态：✅ 本地完整验证、真实 smoke test 与代码 head CI 通过，PR #96 已 squash 合入 master（c6b6ef9）。

### 现象与复现

F13.3 真实验收准备期间发现客户端默认使用 Qwen3-Embedding-0.6B 和 1024 维，与 server:8081 部署记录中的 4B / 2560 维不一致。2026-10-25 只读访问 `/v1/models` 确认实际服务名为 `Qwen3-Embedding-4B`。用户明确要求按部署模型适配，并授权最多 10 次 Embedding 请求的小规模 smoke test。跟踪入口：[Bug 计划](../Bugs.md)。

### 已证实事实与根因假设

`src/embedding/openai.ts` 固定校验 1024 维，`src/host/config.ts` 同样默认旧模型名。旧配置无法接收 2560 维响应；实际旧配置请求失败尚未运行，不把静态不兼容说成已发生的线上故障。

### 修复内容

- Provider 默认模型名改为部署服务名，固定维度改为 2560。保留文档/查询模板、完整响应校验与既有错误/取消行为；不发送降维参数。
- Host 默认模型名同步更新；仍须显式设置 `EMBEDDING_BASE_URL` 才启用向量服务，保留自定义模型名设置。
- 更新已有 Provider / Host 回归，包含拒绝旧 1024 维响应。
- `scripts/retrieval/smoke.ts` 使用独立临时目录与 SQLite，导入三篇中文短资料，通过真实 Provider 构建索引，执行 vector / hybrid 查询、原文偏移校验、Node 私有资料隔离和同库重开。实际 HTTP 请求限 10 次，单次 15 秒、整轮 180 秒、最多一次尝试；失败即抛出并保存结果，不自动重跑。混合入口未配置生成模型，因此只有向量证据，不伪造图谱。
- 索引现有兼容性判断已包含模型名与维度；旧索引不能冒充新模型索引，无需修改 Schema 或截断/补齐旧向量。

不改前端、公共 RPC、生成模型、图谱抽取算法、数据库结构或 server 服务配置。历史设计 [143](ResourceRetrieval.md#devlog-f13-3b-chunk-embedding-design) 与首次实施 [144](ResourceRetrieval.md#devlog-f13-3b-chunk-embedding) 的 0.6B / 1024 维描述保留为历史事实，当前配置由本记录替代。

### 验证结果与边界

环境：Windows PowerShell，bundled Node v24.22.1；仅当前命令 PATH 将 Windows System32 与 Node 放在前面，不修改系统环境。

- `pnpm exec vitest run tests/embedding tests/host/config.spec.ts tests/resource/index tests/resource/retrieval --maxWorkers=4`：6 文件 / 52 项通过。
- `pnpm typecheck` 通过。smoke 脚本额外以 `pnpm exec tsc --ignoreConfig --noEmit --target ES2024 --module ESNext --moduleResolution Bundler --strict --noUncheckedIndexedAccess --exactOptionalPropertyTypes --skipLibCheck scripts/retrieval/smoke.ts src/tools/builtins/fetch/output/gfm.d.ts` 通过类型检查。首次命令缺少 TS7 要求的 `--ignoreConfig`，第二次发现脚本数组需显式类型并需加载已有 gfm 声明；修正后检查通过，这两次均未发模型请求。
- `pnpm exec tsx scripts/retrieval/smoke.ts`：一次执行通过，模型 `Qwen3-Embedding-4B`、2560 维，9 次 HTTP 请求全部 200。3 篇资料均产生 active 索引；两次 vector 与两次 hybrid 查询 Top-1 全部符合预期，包含英文问题召回中文正文。Node 不返回私有资料及其预算内容；返回 Chunk 的 UTF-16 偏移精确对应正文；重开后 active build ID 保持一致且不重新调用文档 Embedding，重开后的查询仍通过。
- 原始 JSON 与临时数据库保留在 `C:\Users\likeW\AppData\Local\Temp\navo-retrieval-smoke-G3b35A\`，结果文件为 `result.json`。流程耗时 2054 ms，4 个带排名断言的查询端到端耗时 166–209 ms；HTTP 工具计时为收到响应头的时间，不当作完整响应读取耗时。样本极小、无并发，不代表吞吐或质量评测。Top-K 会包含不相关的低排名资料，本轮不验证无答案拒答或相似度阈值。
- 完整 `pnpm test --maxWorkers=4`：152 文件 / 988 项全部通过，288.28 秒；未设置 NAVO_TEST_MODE，保留完整进程恢复测试。`git diff --check` 通过。
- [PR #96](https://github.com/likeWind221/Navo/pull/96) 代码 head `3bbcfa0` 的 [CI run 40171318164](https://github.com/likeWind221/Navo/actions/runs/40171318164) 成功，类型检查、普通测试与进程恢复测试全部通过，已 squash 合入 master（`c6b6ef9`）。

真实测试仅覆盖 Embedding、索引与检索；未调用生成模型，未验证真实实体关系抽取或多跳图谱效果。未改动 server 配置或业务库，不启动后续 Step。

### 后续

BUG-030 按关闭条件完成并关闭。开发分支本地与远端已删除，本轮未创建专用 worktree，保留主仓库及其他既有 worktree。原始结果和临时 smoke 数据库保留，未落实真实生成模型的图谱验收；不启动后续 Step。最终回复交付模块地图、实现机制与实际边界。

<a name="bugfix-bug-031-graph-subscription"></a>

## 157：BUG-031 图谱抽取与订阅模型参数不兼容

日期：2026-10-26。所属：后端；优先级 P1（阻断所选模型路径）。当前状态：**参数组装修复已合入 PR #102，完整真实任务通过，关闭**。跟踪项见 [Bug 表](../Bugs.md)。首次失败与当时未修复的事实保留如下，本次修复追加在后文。

### 现象与复现

用户授权 F13.6 后端真实验收一次：生成请求最多 48（含图谱 / 摘要）、Embedding 最多 20、总时限 20 分钟，只使用已有服务，失败不自动重跑。

Node v24.22.1 下执行 `pnpm exec tsx scripts/library.ts --real`。三份用户资料保存、正文处理与向量构建成功，但三份图谱构建均 `failed / model-failed / next_ordinal=0`，入口断言 graph active 失败；Main 规划、Node 执行及 Review 尚未开始。没有重跑。

原始现场保留：

- `C:\Users\likeW\AppData\Local\Temp\navo-f136-real-ERHQta\navo.db`
- 同目录 `intake\`、`workspace\`、`evidence\intake.json`、`failure.json`、`requests.json`
- 标准输出日志 `C:\Users\likeW\AppData\Local\Temp\navo-f136-20261026\real.log`

入口记录耗时 821ms。3 次 Embedding HTTP 请求返回 200，耗时分别 141 / 171 / 114ms，每次一个输入。模型账本记录 3 次图谱适配器调用失败，消息均为：

```text
ChatGPT subscription requests do not support maxTokens or temperature.
```

这 3 次是本地适配器尝试，不能写成 3 次已发送的生成 API 请求或成功模型推理；拒绝位置在取 token 与 fetch 之前，因此此路径实际发送的生成 HTTP 请求为 0，不产生该路径的生成 token 消耗。未读取账号余额，也未声称测得准确订阅余额变化。Embedding 已实际调用已有 GPU 服务。

### 已证实事实与根因假设

根因置信度：**已确认当前模块配对不兼容**。

1. `src/resource/graph/extraction.ts` 的 `GraphExtractor.request()` 固定发送 `maxTokens: this.outputLimit` 与 `temperature: 0`，同时附上 `extract_graph` 工具。
2. `src/llm/adapters/openai.ts` 的 `OpenAIAdapter.stream()` 在任何鉴权和 HTTP 调用前检查这两个字段；任一存在即抛 `UNSUPPORTED_PARAMETER`。
3. 本次入口为 GraphConfig 显式选择 `openai / gpt-6-luna`，并按现有验收入口注册该订阅适配器。3 份资料持久化的 graph pipeline 均为 `["graph-v1-nfc-exact","openai","gpt-6-luna",8192,4096]`，状态均为 failed，账本错误与源码一致。

该证据不支持“网络失败”“额度不足”“模型不会抽图谱”或“Embedding 服务故障”的结论；本次尚未到达这些生成环节。也不能推断所有模型 Provider 都不支持图谱，问题范围为当前 GraphExtractor 与订阅适配器的组合。

### 修复内容

**无生产代码修复。** 没有删除参数、绕过适配器校验、改用其他模型、重试原数据库或重新跑任务；没有改动真实失败状态。新建验收资产和离线通过事实见 [156](ResourceRetrieval.md#devlog-f13-6-backend-acceptance)。

### 验证结果与边界

- 一次授权的真实入口运行复现失败；失败现场、最终调用账本和 SQLite 保留。
- 只读检查 SQLite graph_builds 与相关源码；没有触发额外推理请求。
- 离线完整后端 161 文件 / 1041 项通过，新增 9 项组合测试通过；它们使用固定图谱模型响应，不覆盖这个真实 Provider 配对，因此不构成 BUG-031 修复证据。
- 正式 Host 尚未接入 graph 配置是另一个已记录的交付边界，不是本次适配器拒绝的原因；不将两者合并归因。
- 验收资产见 [Draft PR #100](https://github.com/likeWind221/Navo/pull/100)，代码提交 `c386ab7244f2b507e04f90ad39910c0baa9ba281`；此提交只增加验收脚本 / 测试与记录，没有修复 BUG-031。
- 上述代码 head 的 [CI run 40287820719](https://github.com/likeWind221/Navo/actions/runs/40287820719) 成功；普通与中断恢复测试通过不改变本项真实失败或关闭状态。

### 后续与关闭条件

首次排查时等待用户确认修复范围。用户随后授权最简单的图谱专用参数修复；本次实现见下节。修复明确区分 Provider 的请求能力与图谱预算的执行边界，没有在验收脚本偷偷剥离参数。

关闭需：必要的参数兼容修复与离线回归、完整本地检查、当前 PR head CI，并在重新报告预算和获授权后完成所选订阅 Provider 的真实图谱构建与跨资料 Main / Node / Review 验收。未完成前 BUG-031 保持未勾选，F13.6 真实后端链路不能记通过。

### 2026-10-26：图谱专用参数修复

基线：最新 master `ae5445b`；独立分支 `fix/bug-031-graph-parameters`。只修改图谱配置 / 请求组装、相关测试及记录；不改订阅适配器、不改前端、不调用真实模型 / Embedding。前次资料、SQLite 和失败状态未触碰。

#### 修复流程与代码职责

```text
GraphConfig.model: provider / model / optional maxTokens / temperature
                               |
                               v
GraphExtractor.request: send exactly the graph configuration
                               |
                               v
existing LLMService -> existing adapter -> validateGraph -> persistence
                               |
                               v
existing stream size / timeout / cancellation controls
```

- `src/resource/graph/extraction.ts`：GraphConfig.model 复用 GenerateRequest 对应的四个字段类型，图谱模型和生成参数独立于 Main / Node 配置。request 只展开图谱配置，不再硬编码 maxTokens 或 temperature；默认省略两项，显式配置则按原值传递。maxTokens 只校验正安全整数，temperature 只校验有限数，不额外施加通用的模型参数范围；具体接口仍可以拒绝它不支持的字段。
- `outputTokenLimit` 保留现有配置名与本地语义：默认 4096，对应累计可见输出 4096 * 16 = 65536 字节的接收限制；它不再隐式变成服务端 maxTokens。60 秒超时、取消、结构校验与已有有限格式重试 / 拆批继续复用；支持的接口需要服务端 token 上限时，显式配置 model.maxTokens。
- 图谱 pipeline 升为 `graph-v2-explicit-parameters`，版本标识额外包含实际配置的 maxTokens / temperature。省略字段以 null 规范化；对象字段顺序不影响版本。参数或默认请求形态变化后，旧图谱沿用 GraphStore 的 superseded / 重建规则，不能复用为新配置结果。未来在启用真实 graph 的应用中打开旧库可能安排重建；本轮仅测试临时库，没有打开原失败库。
- `tests/resource/graph/extraction.spec.ts`：覆盖默认不注入参数、显式值不被本地预算覆盖、无效数值拒绝、参数变化使 pipeline 不同；复用原有超限、取消、拆批与失败测试。
- `tests/resource/graph/subscription.spec.ts`：组合真实 Graph 服务、订阅适配器、模拟 Responses SSE 和 SQLite；校验发出的 JSON 没有未配置的字段，响应可被抽取和持久化，graph 达到 active 并能读取来源证据。没有真实鉴权或 HTTP 推理。

配置示例：

```ts
graph: {
  model: { provider: "openai", model: "gpt-6-luna" },
  inputTokenBudget: 8192,
  outputTokenLimit: 4096,
}
```

对于接受相应参数的接口，可在图谱自己的 model 中显式配置 `maxTokens: 4096, temperature: 0`；不从其他 Agent 的设置继承，也不在适配器中静默删除用户设置。

#### 验证与交付边界

- Node v24.22.1、Windows PowerShell、System32 在 PATH 前；没有修改持久环境或安装依赖。
- `pnpm typecheck`：通过。
- `pnpm test tests/resource/graph tests/llm/adapters/openai.spec.ts --maxWorkers=4`：6 文件 / 37 项通过，4.49 秒。
- 初轮新测试有 TypeScript exactOptionalPropertyTypes 用法错误和模拟响应输入格式错误，均只修正测试；没有改生产协议来迁就测试。
- 完整 `NAVO_TEST_MODE=all pnpm test --maxWorkers=4`：159 文件 / 1037 项全部通过，343.61 秒，包含完整 D1–D8 和正文中断恢复。日志目录 `C:\Users\likeW\AppData\Local\Temp\navo-bug031-20261026`。
- [PR #102](https://github.com/likeWind221/Navo/pull/102) 代码 head `ce3fa89d1bc8826ec9697b7b078929760a72b0bb` 的 [CI run 40296557374](https://github.com/likeWind221/Navo/actions/runs/40296557374) 第二次执行成功，typecheck、normal tests 与 crash-pr 组全部通过；于 2026-10-26 squash 合入 master（`289f4cecc60b4a0aa0661b72a58bbab929401e62`）。本地 / 远端修复分支已删除，无本 Step 专用 worktree，主目录及 PR #100 分支保留。
- CI 首轮普通组 4 文件 / 5 项超时，另有一次 SQLite 清理 EBUSY；日志保留为 `ci-failed.log`，没有改超时或相邻模块。对应 4 文件 / 23 项在同代码修复分支和基线 master `ae5445b` 上分别通过，5.59 / 4.54 秒，日志为 `ci-cases-branch.log` / `ci-cases-master.log`。仅对同一代码 head 重跑失败 CI 一次后通过；原因未确认，不把复跑通过写成已定位或修复了 CI 环境。
- 真实模型 / Embedding / GPU 调用为 0；本地组合验证不能替代真实服务器兼容验证，BUG-031 暂不关闭，F13.6 保持进行中。
- 本修复从 master 独立开发，未引入 Draft PR #100 的验收脚本 / 测试。为保留已发生的验收证据和连续编号，将该 PR 中 155–157 三份历史记录一并登记；156 所述验收代码仍在 PR #100，不能视为本修复已合入这些代码。

下一步：代码修复已按本地 / 当前 head CI 门禁合入并完成分支清理；需要真实复验时重新报告预算并获得授权，不复用此前一次性运行授权。BUG-031 的真实关闭条件不因代码合入而免除。本次代码导读随交付回复提供。

#### 修复后首次真实复验

2026-10-26 用户重新授权的一次复验已执行，未重跑。类型检查、相关 46 项专项及零推理预检通过；真实运行在 Embedding 连接阶段失败，图谱和所有生成调用尚未开始。详情见 [158：BUG-032](BugInvestigations.md#bugfix-bug-032-embedding-connectivity)。此次没有观察到旧参数错误，但也未执行到该路径，BUG-031 保持待真实复验，不勾选关闭。

#### 使用 OpenRouter 的后续真实复验

2026-10-26 用户授权切换 OpenRouter Embedding 完整验收，详见 [160](ResourceRetrieval.md#devlog-f13-6-openrouter-acceptance)。三份资料中，两份向量索引与对应真实图谱均 active，图谱 next_ordinal=1，pipeline 中 maxTokens / temperature 均 null，旧参数错误未复现。第三份 Embedding 触及 15 秒超时，完整任务在 Main 规划前停止，登记 [BUG-033](BugInvestigations.md#bugfix-bug-033-openrouter-timeout)。因此现已获得真实图谱成功证据，但完整两 Node / Main Review 关闭条件仍未满足，本项保持未勾选。原始现场 `%TEMP%/navo-f136-real-1c6qU9`；没有重跑。

用户之后分别授权调整单次时限为 60 秒复验，以及修正确认流程后再次复验。最新第三轮三份原文及 comparison.md 的索引与真实图谱全部 active，Node A 搜索返回真实图谱来源路径，Main 首次 Review 与同库重开通过；原参数错误未复现。完整任务停在 Node B 来源声明校验，属于独立 [BUG-035](BugInvestigations.md#bugfix-bug-035-node-source-evidence)，最终 Main Review 未执行。BUG-031 的具体参数修复已获得真实成功证据，既有完整任务关闭条件仍未全部满足。

#### 完整任务真实通过，关闭

2026-10-26 第四轮在来源契约修复后执行，预算仍为 48 生成 / 20 Embedding / 20 分钟。真实运行 `%TEMP%/navo-f136-real-R8uzdx` 完成两 Node、Main Review、同库重开与最终 Review，`outcome=passed`；生成 22 次（图谱 5 次），Embedding 7 次全部 HTTP 200。三份源资料、comparison.md 与 recommendation.md 的索引和图谱均 active，旧固定参数错误未复现。因此“真实图谱 / 多 Node / Main Review”关闭条件满足，BUG-031 关闭；本轮不覆盖 Bridge / Renderer 或图谱质量评测。

<a name="bugfix-bug-032-embedding-connectivity"></a>

## 158：BUG-032 真实验收 Embedding 端点连接失败

日期：2026-10-26。所属：后端验收 / 外部服务依赖。优先级 P1（阻断原服务路径）。状态：**用户决定搁置，未修复**。跟踪项见 [Bug 表](../Bugs.md)。

### 现象与复现

用户在 BUG-031 修复后另行授权一次真实复验：生成调用最多 48 次、Embedding 最多 20 次、20 分钟，图谱成功后继续两 Node / Main Review，失败停止、不自动重跑。验收分支以 merge 提交 `2835a23` 同步 master `21fec9a`；没有改生产逻辑、前端或服务配置。

Node v24.22.1 / Windows PowerShell 下运行 `pnpm typecheck`、`pnpm test tests/integration/library tests/resource/graph tests/llm/adapters/openai.spec.ts --maxWorkers=4`、`pnpm exec tsx scripts/library.ts --preflight` 均通过；专项 9 文件 / 46 项、15.71 秒，preflight 为零推理。

随后唯一一次 `pnpm exec tsx scripts/library.ts --real` 在 intake 阶段失败，耗时 32420ms。没有重跑。

### 已证实事实与根因假设

- 三份用户资料保存成功，正文全部 `ready`。
- 使用现有默认端点 `http://192.168.99.2:8081/v1`、Qwen3-Embedding-4B；本进程没有 EMBEDDING_BASE_URL 覆盖。
- 3 次单输入 Embedding fetch 尝试的 status 均为 0，未收到 HTTP 响应；耗时分别 10725 / 10739 / 10718ms。maxAttempts=1。不能写成成功 HTTP 或 GPU 推理，也没有足够证据确认远端是否执行过推理。
- 三份 `resource_index_builds` 均为 `failed / request-failed`，消息 `Embedding request failed after the configured attempts.`。
- `graph_builds`、生成账本和 graphRequestIndexes 均为空。生成调用 / 生成 HTTP 请求为 0，Main / Node / Review 未运行；这次不能用于关闭 BUG-031。
- 随后仅做一次不执行推理的 3 秒 TCP 检查，`192.168.99.2:8081` 返回 timeout。

根因置信度：仅确认客户端未收到 Embedding HTTP 响应，以及当前端口 TCP 检查超时。网络路径、主机或服务监听的具体原因未定位；不能断言服务停止、模型故障或代码回归。

### 修复内容

**无修复。** 没有重试推理、启动 / 重启服务、调整模型 / 地址 / 参数、修改代理或远端配置；没有动原始失败库。记录后停止。

### 验证结果与边界

- 新现场：`C:\Users\likeW\AppData\Local\Temp\navo-f136-real-Quk7AE\navo.db`；同目录保留 `intake\`、`workspace\`、`evidence\failure.json`、`requests.json`、`intake.json`。
- 日志：`C:\Users\likeW\AppData\Local\Temp\navo-f136-retest-20261026` 下的 `typecheck.log`、`precheck-tests.log`、`preflight.log`、`real.log`。
- 零推理预检独立目录：`C:\Users\likeW\AppData\Local\Temp\navo-f136-real-sa8Dbg`。
- 旧 BUG-031 失败库 `navo-f136-real-ERHQta` 保留，未在旧库重处理。

离线成功不证明真实图谱、生成模型工具选择、Main Review 或真实重启续接已通过；本次尚未执行到这些步骤。F13.6 保持进行中，Draft PR #100 不合并。

### 后续与关闭条件

先单独定位端点连接失败。涉及启动服务、修改远端持久配置等操作时，按远程规则列出完整命令与影响并取得授权。恢复后重新报预算、取得新的真实运行授权，再验证实际 Embedding 和完整任务；仅 TCP 连通或离线 CI 通过不能关闭本项。

### 2026-10-26：用户决定搁置

用户明确表示“bug32不管了，现在用OpenRouter了”，随后授权 OpenRouter 完整验收。后续不再以恢复原 Qwen 端点作为当前任务前置条件；保留本项未修复和原始失败证据，不勾选关闭。OpenRouter 的新运行及独立超时阻塞见 [160](ResourceRetrieval.md#devlog-f13-6-openrouter-acceptance) / [BUG-033](BugInvestigations.md#bugfix-bug-033-openrouter-timeout)，不能将新路径成功或失败解释成原端点状态变化。

<a name="bugfix-bug-033-openrouter-timeout"></a>

## 161：BUG-033 OpenRouter Embedding 真实验收请求超时

日期：2026-10-26。所属：后端验收 / 外部服务依赖。优先级 P1，状态：**已调整验收时限，完整真实任务通过，关闭**。跟踪项见 [Bug 表](../Bugs.md)，本轮范围和记录见 [160](ResourceRetrieval.md#devlog-f13-6-openrouter-acceptance)。

### 现象与复现

用户授权使用 OpenRouter 完整验收一次：48 次生成、20 次 Embedding、20 分钟，失败停止。显式 `EMBEDDING_PROVIDER=openrouter` 后执行 `node node_modules/tsx/dist/cli.mjs scripts/library.ts --real`；在 intake 阶段用时 48757ms 后因向量索引未 active 停止，未重跑。

### 已证实事实与根因假设

- 使用 `nvidia/nemotron-3.5-embed-1b:free` / 2048 维；3 份正文全部 ready。
- 3 次单输入 Embedding 请求状态依次为 200 / 0 / 200，耗时 1021 / 15016 / 8232ms；`maxAttempts=1` / `timeoutMs=15000`。
- 第二份资源 `87aff0ed-7827-4c79-9970-49146bd4f5fa` 的索引 failed / request-failed，其余两份 active；status=0 表示客户端没有收到 HTTP 响应，不是服务端返回了 HTTP 0。
- 另外两份图谱均 active，说明本次并未被 BUG-031 的参数拒绝阻断；Main / Node / Review 尚未开始。
- 已确认请求触及本地 15 秒预算；具体外部延迟或网络原因未定位，不能断言模型错误、限流或服务停止。现有证据不足以证明增加超时必定解决。

### 修复内容

**无修复。** 本轮只将验收入口接到已交付的统一 Provider，未修改 Embedding 超时、重试、生产逻辑或远端配置，未自动补跑失败资料，旧失败现场保留。

### 验证结果与边界

- 类型检查与零推理预检通过，完整本地测试结果见 [160](ResourceRetrieval.md#devlog-f13-6-openrouter-acceptance)。离线通过不能代替完整真实任务。
- 现场 `C:/Users/likeW/AppData/Local/Temp/navo-f136-real-1c6qU9/`；原始证据为 `evidence/failure.json`、`requests.json`、`intake.json` 与 `navo.db`，日志 `%TEMP%/navo-f136-openrouter-20261026/real.log`。
- 两次图谱调用在账本中仍为 started，图谱成功以 SQLite active 状态为证；未把不完整账本写成两项完成请求记录。

### 后续

先确定是否调整验收单次请求预算，再按授权执行新一次真实验收。关闭需实际 Embedding 成功且完整图谱 / 两 Node / Main Review 任务通过；不得仅因部分请求 200 或离线 CI 通过勾选。

### 用户授权调整至 60 秒后的结果

用户明确同意将验收单次超时从 15 秒改为 60 秒，仍 maxAttempts=1。第二轮 3 次、第三轮 6 次 Embedding 均 HTTP 200；第三轮已运行到 Node B，完整任务因独立 BUG-035 停止。说明本项在这两轮未再阻断；不据此确认前次超时根因，也不把完整任务记为通过。新现场和证据见 [160](ResourceRetrieval.md#devlog-f13-6-openrouter-acceptance)。

#### 完整任务真实通过，关闭

2026-10-26 第四轮在来源契约修复后执行，单项 Embedding 仍为 60 秒、单次尝试。7 次 Embedding 全部 HTTP 200（3161 / 664 / 909 / 1971 / 1739 / 2458 / 1750ms），完整图谱、两 Node、Main Review、同库重开与最终 Review 全部通过，`outcome=passed`。本项在 60 秒预算下未再阻断，关闭条件满足，BUG-033 关闭；前次 15 秒超时的外部延迟根因仍未定位，不据此声称已定位根因。

<a name="bugfix-bug-034-acceptance-confirmation"></a>

## 162：BUG-034 完整验收脚本缺少 Main 目标确认回合

日期：2026-10-26。所属：后端验收脚本，优先级 P1。状态：**脚本已修正，真实复验通过，关闭**。跟踪项见 [Bug 表](../Bugs.md)，运行记录见 [160](ResourceRetrieval.md#devlog-f13-6-openrouter-acceptance)。

### 现象与复现

用户授权将 Embedding 单次超时改为 60 秒后执行一次完整验收，现场 `%TEMP%/navo-f136-real-SDBHo0`。三次 Embedding 全部 HTTP 200，三份向量索引与图谱全部 active，Main 首回合 completed，但没有创建 Node；验收入口因 `0 !== 2` 在 41993ms 后停止。

### 已证实事实与根因假设

根因已确认是验收脚本与现有 Main 目标确认规则不一致，不是模型拒绝合法工具或生产规划回归。

- Main 固定规则要求先复述目标并等待 Human 明确同意，直接要求规划不替代第二回合确认。
- 原 `scripts/library.ts` 只发一次“Create exactly two ...”后立即断言两个 Node 存在。
- 模型实际回复完整复述目标并询问是否创建 Compare / Recommend；没有工具调用、工具错误或 Node。证据在 `evidence/1-plan.json` 与 `failure.json` 的 assistant-message 中。
- 既有 `scripts/longterm.ts` 已使用“请求规划→断言无计划→明确确认→断言两个节点”的真实验收流程；本次复用相同语义，不修改 Main 规则。

### 修复内容

`scripts/library.ts` 将请求保存为 planRequest：先运行 confirm 回合，断言 Roadmap 不存在、Node 数为 0、项目目标不变；再由可信 Human 验收驱动明确同意刚复述的已记录目标，运行 plan 回合，继续既有两个 Node、依赖和实际执行断言，并再次检查目标未改变。模型没有绕过确认，脚本没有代替模型直接创建 Node。

### 验证结果与边界

- 验收入口严格类型检查、差异检查及零推理预检通过；预检现场 `%TEMP%/navo-f136-real-oVoqF6`，0 请求。
- 用户随后明确授权“做，用修正脚本再验收一次”，使用独立临时库，仍为 48 次生成 / 20 次 Embedding / 20 分钟、单项 Embedding 60 秒、失败即停。真实结果待完成后追加。
- 完整本地测试、当前 PR head CI 与真实流程均通过前保持未勾选；不把这一失败登记成生产规划缺陷。

### 后续

以修正后的真实两回合流程及后续任务验证是否满足关闭条件；原失败现场与输出保留。

### 修正后的真实复验

第三轮在 `%TEMP%/navo-f136-real-3yfalI` 实际通过 confirm / plan 两回合，目标未改变，创建两个依赖 Node，并完成 Node A、Main Review、定向共享、同库重开及 Node B 提交。本项脚本错误没有复现；完整任务被独立 [BUG-035](BugInvestigations.md#bugfix-bug-035-node-source-evidence) 阻断。类型检查与本地完整 1054 项通过，最终 head CI 待核对；未在原失败库续跑。

#### 完整任务真实通过，关闭

2026-10-26 第四轮再次实际通过 confirm / plan 两回合：确认前 Roadmap 不存在、Node 数为 0、项目目标不变；确认后创建两个依赖 Node，并完成 Node A、Review A、同库重开、Node B、最终 Review B，`outcome=passed`。完整本地 1056 项与代码 / 记录 head `a3fb032` 的 CI run `40335277583` 均通过。真实目标确认与后续任务、本地完整检查、当前 head CI 三项关闭条件满足，BUG-034 关闭。

<a name="bugfix-bug-035-node-source-evidence"></a>

## 163：BUG-035 第二 Node 的来源声明与实际原文读取不一致

日期：2026-10-26。所属：后端验收脚本 / 来源契约，优先级 P1。状态：**已修复，真实复验通过**。跟踪项见 [Bug 表](../Bugs.md)，完整运行记录见 [160](ResourceRetrieval.md#devlog-f13-6-openrouter-acceptance)。

### 现象与复现

用户明确授权在补齐 Main 目标确认回合后，再执行一次完整真实验收。运行在 node-b 阶段因 `Source IDs must identify actually fetched Resources` 停止，耗时 175790ms；未重跑。

### 已证实事实与根因假设

- 真实导入、3 份源资料索引与图谱、Main 确认与规划、Node A 搜索及读取全部三份原文、Main 审查实际成果并定向共享、同库重开状态和请求数不变均通过。
- Node B 实际成功调用 fetch_resource 两次，读取 comparison.md `2110e4bc-18c0-4c9c-99f2-0b23500990e8` 和 constraints.md `e332281a-a896-46b9-8f99-ad5e4cf4ad71`，并执行一次 search_resources。
- Node B 的 source_ids 除这两个 ID 外，另列 measurements.md `37479cdf-910e-4bab-9ff5-5b3fc0577678` 和 conflict.md `3ba91738-6286-4695-b73a-f94503e85db7`；它本回合没有 fetch 这两份原文。其 criteria.note 自述“Constraints and comparison were fetched; searched snippets verified supporting score/conflict evidence.”，与当时检查器要求的“source_ids 仅列实际 fetch”不一致；该要求在判据或任务文本中并未明确，见下方修正。
- 数值、预算、未解决冲突、未知部署成本和所需两个 fetch 的断言已通过；失败不是数值错误或没有读取交接成果。上游答案中的来源和搜索片段可以提供信息，但不能代替本轮约定的直接原文读取记录。
- 首次排查时认为输出违反验收要求；进一步核对确认失败来自检查器未声明的额外约束，不是数值错误、ACL 泄漏、检索丢失或生产状态机错误。

### 首次排查时的处理

**当时无修复。** 未替模型修改答案、未补造 fetch、未放宽来源校验，未将上游来源自动视为 Node B 直接读取，未重跑。Node B 已提交，但最终 Main Review、最终成果物化和整体 passed 尚未执行到。

### 验证结果与边界

- 本次生成适配器调用计数 18（4 次图谱），Embedding 6 次全部 HTTP 200；comparison.md 的索引和图谱亦 active。账本完成状态缺口仍按 [160](ResourceRetrieval.md#devlog-f13-6-openrouter-acceptance) 披露，不据此虚构 HTTP 完成统计。
- 现场 `C:/Users/likeW/AppData/Local/Temp/navo-f136-real-3yfalI/`，证据 `evidence/5-node-b.json`、`failure.json`、`restart.json` 与 `navo.db`；日志 `%TEMP%/navo-f136-openrouter-20261026/real-confirm.log`。
- 完整本地与 CI 结果见 [160](ResourceRetrieval.md#devlog-f13-6-openrouter-acceptance)；离线通过不能关闭这个真实输出问题。

### 后续

先决定来源声明与实际原文读取的处理范围，保留失败证据；若要真实复验，另行授权调用预算。关闭需来源声明与成功工具轨迹一致，并完成最终 Main Review 和完整任务。

### 2026-10-26：进一步定位与修复方案（仅排查，未修复）

#### 定位结论

直接触发原因已确认：模型将直接读取、上游引用和搜索片段中的来源混入同一 source_ids 列表；验收要求该列表每项都对应当前 Node 本回合成功的 fetch_resource，因此列表 4 项与实际 fetch 2 项不一致。

两份额外原文确实出现在 Node B 的 search_resources 结果中，comparison.md 也包含上游来源。因此不是凭空捏造 Resource ID，也不能笼统写成“没有看到这些资料的任何内容”；只能确认没有在本回合直接 fetch 这两份原文。为什么模型忽略字段限制，尚不能从一次输出确定其内部原因。

代码边界：

- `scripts/library.ts:74` 仅在示例 JSON 的 source_ids 中用 “actually fetched Resource IDs” 表达限制，没有单独说明搜索片段、上游答案内的引用和本回合直接读取之间的边界；Node B 另被要求读取交接和约束两份，实际已经做到。加强任务说明是针对现有失败的改进，不代表单靠提示即可保证不再发生。
- `scripts/longterm/evidence.ts:25` 按 turnId 筛事件；`scripts/library/checks.ts:19–24` 从成功 fetch 生成集合，并拒绝 source_ids 中任何不在该集合内的值。失败由独立验收判据触发，判据没有漏算本回合已有的 fetch。
- `src/tools/builtins/node/submit.ts` 的 summary 是通用字符串；工具校验提交结构、交付 Resource 可见性与逐项标准，不解析这个验收特有 JSON 内的 source_ids。resource_ids 指交付成果，不是阅读来源。Node 保持 submitted 等待审查，提交成功不代表系统已认可来源声明。
- `scripts/library.ts:116` 在最终 Review 前调用 validateAnswer，失败后不会执行后面的 review-b。因此本次不能用于判断 Main 是否会发现来源声明问题并要求返工，也没有证据证明 Main 错误批准了 Node B。
- `tests/integration/library/report.spec.ts` 已覆盖只列目录、不读原文却声称读过的拒绝场景，但未覆盖“已读要求的两份，又额外列出两份未 fetch 来源”。离线主流程用固定模型脚本，不能证明真实模型会按该字段约定作答。

#### 当时推荐的最小修复范围（已被下方方案 A 取代）

> 下方第 2 条“保持现有严格判据”在进一步核对后修正：判据只要求“至少两份真实 fetch”，检查却要求 source_ids 全部对应当回合 fetch，二者不同义。最终改为由工具轨迹证明直读，source_ids 只校验可追溯性。

1. 只在本验收入口明确 source_ids 的含义：仅列本回合成功 fetch_resource 的 Resource；搜索片段和上游成果内的引用不等于亲自读取。Node B 可以只列 comparison.md 与 constraints.md；若要将其他原文列入，必须实际读取。允许利用上游成果推理，不要求下游为形式重复读取所有原文。
2. 保持现有严格判据，不自动删除错误来源或替模型补造读取；补充“读两份 / 列两份通过”和“读两份 / 额外列未 fetch 来源拒绝”的离线回归，确保准确区分内容正确与来源声明正确。
3. 不在通用 submit_completion 中硬编码 Atlas JSON，不新增独立引用追踪、数据库结构、RPC 或状态缓存；F13.5 仍维持取消状态。若今后要让系统强制校验通用结构化来源，应作为独立产品需求设计，而非借此 Bug 偷渡。
4. 本地相关检查及合并要求通过后，另行报告预算并获授权，再做真实完整验收；验收需来源声明正确并实际执行最终 Main Review。提示改进和离线通过都不能单独关闭 BUG-035。

本次仅核对原始证据和源码、更新定位记录与跟踪表；没有修改代码、运行推理或重跑测试。

### 2026-10-26：按方案 A 修复（已实施）

#### 结论修正

进一步核对确认：直接失败点是验收脚本的来源字段契约，不是产品内核缺陷。产品链路到 Node B 提交为止通过；`submit_completion` 只做通用结构校验；Node B 的最终 Main Review 未执行。原先“保留严格判据、只加强提示词”的方案会让判据（至少两份真实 fetch）与检查（source_ids 只能列 fetch）继续不同义，因此改为：**直读由成功 fetch 轨迹证明，source_ids 只要求可追溯的支持来源**。

#### 修复内容

1. [scripts/library/checks.ts](https://github.com/likeWind221/Navo/blob/dd16e282bd455f0c851878cfaddd6f2f5cb0d168/Discover/scripts/library/checks.ts)：保留 `fetched.size >= 2` 与必读来源全部实际 fetch；删除 `source_ids` 必须全部等于 fetched 集合的断言。新增 source_ids 非空、去重、至少两项、包含必读来源；每个 ID 必须出现在本回合成功 `fetch_resource` / `search_resources` 的结果文本中，拒绝本回合从未出现过的 ID。
2. [scripts/library.ts](https://github.com/likeWind221/Navo/blob/dd16e282bd455f0c851878cfaddd6f2f5cb0d168/Discover/scripts/library.ts)：schema 的 source_ids 改为 “supporting Resource IDs”，并明确必须包含本回合完整读取的来源；搜索片段或上游成果中的引用可以列入，但不得声称亲自 fetch。
3. [tests/integration/library/report.spec.ts](https://github.com/likeWind221/Navo/blob/dd16e282bd455f0c851878cfaddd6f2f5cb0d168/Discover/tests/integration/library/report.spec.ts)：保留“只列目录、不读原文”的拒绝回归；新增“读两份 + 搜索到第三份 + 列三份通过”的 BUG-035 原样回归；新增“列本回合未出现 ID 拒绝”的回归。

#### 验证结果与边界

- `pnpm typecheck` 通过（本机 Node v22.23.1；仓库基线为 Node ≥24，完整测试改用 bundled Node v24.21.0）；bundled Node 24 下另行执行 `tsc --noEmit` 亦通过。
- `tests/integration/library`：3 文件 / 11 项通过，包含新增 3 项。
- 完整本地：165 文件 / 1056 项全部通过，366.95 秒（bundled Node v24.21.0，`NAVO_TEST_MODE=all`，`--maxWorkers=4`）；日志 `%TEMP%/navo-bug035-full.log`。
- 本地提交 `35042b6` 已推送；CI run `40334741718` 通过（2m49s，含 typecheck、normal tests、crash recovery tests）。
- 未执行真实推理、未重跑真实验收、未修改产品代码。此时 BUG-035 保持未勾选；后续真实复验见下节。

### 2026-10-26：真实复验通过

用户授权一次真实复验，预算 48 生成 / 20 Embedding / 20 分钟，单项 Embedding 60 秒；生成使用 `openai / gpt-6-luna` 订阅路径，Embedding 使用 OpenRouter `nvidia/nemotron-3.5-embed-1b:free` / 2048 维。零推理预检通过（`%TEMP%/navo-f136-real-cGL8qS`，0 请求）。

- 一次运行，现场 `%TEMP%/navo-f136-real-R8uzdx`，282093ms，`outcome=passed`；生成 22 次（其中图谱 5 次），Embedding 7 次全部 HTTP 200（3161 / 664 / 909 / 1971 / 1739 / 2458 / 1750ms）。
- 三份源资料与 comparison.md、recommendation.md 的索引 / 图谱 active；Main 确认与规划、Node A 读取三份原文、Review A 定向共享、同库重开、Node B、最终 Review B 全部通过；两 Node 均为 `completing`，`lastReview=complete`。
- Node B 实际 fetch comparison `7c32c164-0b89-4d11-84b0-60c14b51df8e` 与 constraints `d35c8c52-cacc-41d5-ada0-4c8b792ab6c9`，提交的 `source_ids` 恰好是这两项；`criteria.note` 与工具轨迹一致。最终 Review B 实际 fetch 物化成果 `2ddcd94c-fc5f-4a5d-b7bd-77b43ed0867d`，确认两份原文与答案数值；`unrecovered=0`。
- 本轮真实输出没有再次列入搜索 / 上游来源，因此未触发“额外支持来源”分支；该分支由新增离线回归覆盖。真实输出满足判据，不能替代离线回归对另一分支的证明。
- 关闭条件满足：必读来源实际 fetch、来源声明可追溯、最终 Main Review 与完整任务通过。BUG-035 关闭；PR #105 已 squash 合入 master（`9f3514e`），最终 head `9bb94a4` 的 CI run `40337394723` 通过（4m6s）。不把 Bridge / Renderer、原 Qwen 端点或规模质量评测视为已验证。

<a name="bugfix-bug-036-auth"></a>

## 168：BUG-036 ChatGPT 凭据刷新被 HTTP 403 拒绝

日期：2026-10-27。状态：仅排查，未修复；根因未证实。该项登记外部认证链失败事实，不把它断言为模型、Renderer 或本地账号记录损坏。

### 现象与复现

F5.4 的正式 Electron + Kernel Host 真实验收采用隔离 NAVO_HOME 与已有凭据副本、openai / gpt-6-luna。前两个 Main Turn 均以 AUTH 失败，消息为 `ChatGPT authentication failed (token-request-failed). Run pnpm chatgpt login.`。没有模型正文、工具执行或路线创建，F5.4 真实门禁未通过。

现场 `%TEMP%/navo-f54-real-3427f895` 保留；会话可视化目录 `f54/real/auth-failure.json` / `auth-diagnostic.json` 保存脱敏证据。没有输出或上传凭据内容，没有登录、退出或修改默认账号。

### 已证实事实与根因假设

- 隔离库存在 2 个 llm-requested、2 个失败 Turn、2 个 AUTH 错误；失败发生在 OpenAIAdapter 取得 token 之前，未发出模型生成请求，不把 2 次持久调用尝试说成 2 次成功生成。
- 隔离账号记录仍为 connected 且有凭据，只代表本地记录状态，不证明服务端仍允许刷新。
- 另一次零生成诊断调用现有 ChatGPTAuth.accessToken，并只记录端点响应状态及内容类型：HTTP 403，application/json，cf-mitigated 为空；没有拿到更具体的服务端拒绝原因。未将 403 直接解释成凭据过期、权限撤销、网络或账号封禁。
- 真实 QA 首版仅等回合终止，未拒绝失败终态，导致第一回合失败后仍发出确认，再等待路线。该未合并脚本缺陷已退回 F5.4 子 Agent 修正；不是后端已经创建路线却漏刷页面。

### 修复内容

仅排查，未修复。已停止这一次 QA 的已确认进程树，保留失败数据库和日志，不复用失败库补跑。没有修改生产认证、代理、远程服务或账户配置。

### 验证结果与边界

已确认正式 Host 的失败事实与认证 HTTP 状态；尚未确认拒绝原因、重新授权是否有效，未完成真实 Main 复述 / 确认 / 规划。受控 Renderer 与离线检查只能证明界面链路，不能关闭本项或替代真实验收。

### 2026-10-27 补充诊断：网络出口

- 当前网络直连 `https://auth.openai.com/.well-known/openid-configuration` 返回 HTTP 403；本地账号仍为 connected，未登录、退出或修改凭据。
- 通过临时干净出口节点访问同一端点返回 HTTP 200；使用该出口执行 `pnpm chatgpt models`，凭据刷新成功并返回模型目录（包括 gpt-6-luna），未发起任何模型生成。
- 因此 403 与当前出口路由 / IP 相关，而不是本地账号记录或凭据文件损坏；服务端具体拒绝原因仍未确认，不能把“换出口可用”断言为服务端策略。
- 临时代理配置和凭据只在本次诊断期间存在，已停止并删除；没有修改默认账号、生产代理或代码。
- 真实 Main 两回合仍未运行；#111 保持 Draft，等待用户授权真实模型预算和可用的干净出口后再验收。

### 后续

用户已收到异步选项：隔离账户重新授权、指定其他可用服务、或暂保留此真实门禁并继续其他已授权开发。恢复方式明确且实际可用后，再使用新隔离库按预算验收；成功需覆盖预填与空目标的 Main 复述、Human 明确确认、规划与状态跟随。若涉及代码修复，按独立 Bug 分支、相关与完整检查、当前 head CI 及实际复验交付。

跟踪入口：[Bug 计划](../Bugs.md)。

<a name="bugfix-bug-037-panel"></a>

## 169：BUG-037 窄屏项目会话面板极窄

日期：2026-10-27。状态：已在独立 master 分支复现并修复，本机、实际 Renderer 与当前 head CI 验证通过，PR #112 已合入，关闭。

### 现象与复现

F5.4 实际 Electron 几何验收发现，547px 窗口的项目会话面板宽度约 2px（left=533/right=535），输入框宽度约 4px，原先仅检查 DOM 存在和页面无横向溢出的脚本误判可用。修正分支中的媒体查询列定位后，面板恢复为 350px（left=185/right=535），输入与实际鼠标操作可用。

### 已证实事实与根因假设

分支已实测窄屏绝对定位 aside 仍指定 grid-column:2，而父布局已变为单列。当前 master 保留同一定位规则，独立 master 运行对照现已复现，具体数据见下节；初始登记时尚未完成的证据边界保留在本次推进事实中。DOM 提交与绘制命中树的短暂不同步另属 QA 观察时机，不通过增加生产 z-index 或 pointer-events 补丁掩盖。

### 修复内容

独立分支 `fix/bug-037-panel` 从最新 master 建立，首先在未修改 CSS 的原布局实际复现。唯一生产改动为 `frontend/src/workspace/project/workspace.module.css` 的 <=820px 媒体查询：将 panel 的 grid-column 设为 1，保留 grid-row:1/4。单列布局下绝对定位面板改以实际第一列作为包含块，不再定位到不存在的第二列。宽屏仍保持原第二列并排布局；未改 z-index、pointer-events、isolation 或 F5.4 功能。

新增 `frontend/scripts/qa/bug037.cjs` 管理单个 Electron QA 窗口，等待两帧绘制稳定后测量 geometry / hit-test，再用 sendInputEvent 实际鼠标操作验证收起、恢复、完全展开、Node 选择及草稿保持。before 模式只采集基线失败，after 模式验证实际交互；不把 DOM 存在或页面无横溢出当成控件可用。

### 验证结果与边界

Node24.22.1 / Windows PowerShell。主线独立对照中窗口外宽547px、Renderer viewport531px：修复前 panel x517/width2、textarea width4，gridColumn=2；修复后 panel x169/width350、textarea width294，gridColumn=1，scrollWidth=531。完全展开宽495px，宽屏viewport1304px下 panel宽400px。Node选择、原生收起 / 恢复及跨收起重开的草稿保持通过，主编排已查看截图和结果 JSON。

前端 node/web 类型检查、生产构建、28 文件 / 165 项测试通过。首次缺根 tsx 依赖造成3项失败，按冻结锁补齐依赖后使用明确 Node24 完整复验通过，未修改清单或锁文件。主编排根包类型检查、完整 all 模式171文件 / 1080项通过（255.71秒），含进程恢复。`git diff --check` 通过。

证据在本会话 `bug037/before` / `after`（含 narrow / expanded / restored / wide PNG及results.json），根完整日志为 `bug037/root-full.log`。[PR #112](https://github.com/likeWind221/Navo/pull/112) 最终 head `72da17c` 的 CI run `40367528661` 成功（verify 3m29s），已 squash 合入 master（`ec14333`）。rebase 只合并两段独立交接记录，前端生产与 QA 内容未变。F5.4 的真实认证门禁仍由 BUG-036 跟踪，不能用本项修复替代。

### 后续

确认工作树干净、PR 已合并后清理专用工作树及本地分支。继续 F14.3a 独立后端交接；F5.4 保留 Draft 和未通过的真实认证门禁。跟踪入口：[Bug 计划](../Bugs.md)。

<a name="bugfix-bug-038-host-startup"></a>

## 170：BUG-038 前端 Mock Host 首次启动超时

日期：2026-10-27。状态：仅排查，未修复；后续对照通过，原因未确认，等待复现。

### 现象与复现

F5.4 独立工作树在明确 Node24 / System32 PATH 下执行完整前端测试，`KernelHostProcess > starts one Mock Host and routes a complete stream` 触及 5 秒启动预算，报 `Kernel Host did not become ready before the startup timeout`。其余 175 项通过，首次结果不能算完整通过。

### 已证实事实与根因假设

KernelHostProcess、该项测试和根 Mock Host 入口不在 F5.4 实际 diff 中。随后同一 master 的单文件对照 4 项通过，分支相同单文件 4 项通过，分支完整复验 30 文件 / 176 项通过（3.50 秒）。这些结果证明当前未持续复现，不证明根因已经是环境、冷启动或负载，也不证明启动时间永远稳定。

### 修复内容

仅排查，未修复。未改生产启动逻辑、启动预算、测试超时或新增重试。

### 验证结果与边界

证据在本会话 `f54/checks/frontend.log`（首次失败）、`master-process.log`、`branch-process.log`、`frontend-final.log`；Node24 两份前端类型检查及复验后的生产构建通过。后续通过不能覆盖首轮失败事实；本项不因 F5.4 离线或 CI 通过自动关闭。

### 后续

再次出现时保留启动进程 stderr、退出码、ready 标记与时间，确认是实际业务故障还是环境竞争后按 Bug 分支修复；修复应使同一场景稳定通过并保留当前 head CI。本项与 BUG-036 认证 HTTP 403 分开跟踪。入口：[Bug 计划](../Bugs.md)。

### 2026-11-17 F5.4 真实验收启动失败

首次真实 DeepSeek 桌面验收在既有 10 秒 Host 启动预算处失败，尚未进入 UI 任务。证据 `%TEMP%/navo-f54-deepseek-20261117-evidence/f5-4-real.json`，同目录保留失败截图。当时后端完整测试同时执行。随后独立零生成启动探针在约 0.7 秒收到 `host-already-running`，源码 `src/host/lock.ts` 证实 Host 锁以 OS 用户为边界，隔离 NAVO_HOME 不隔离 Host 锁。由此确认当前存在同用户 Host 竞争，但不能据此断定首次 10 秒超时同因；保持未修复，先等待完整测试退出后串行复验，不增加生产超时或自动重试。本次验收记录见 [190](Desktop.md#devlog-f5-4-deepseek)。

同日后端完整测试退出后，原生产启动配置下串行真实 Electron 复验通过（Host 输出 ready，后续 DeepSeek 两项目场景 passed）。未修复生产代码、未调整启动时限；首次超时根因仍未充分确认，本项保持未关闭。

<a name="bugfix-bug-039-stream-usage"></a>

## BUG-039 流式 usage 为 null 导致生成中断

### 现象与复现

外置评测真实预检的 DeepSeek Flash 请求触发 TypeError，位置为 completions/stream.ts 的 parseUsage。离线构造 usage:null 的 SSE 事件复现。原始真实 SSE 未保存；预检失败后未重跑。

### 已证实事实与根因假设

共享解析器只跳过 undefined，null 被传入 parseUsage 并触发属性访问错误。DeepSeek 官方 Chat Completions 文档明确中间流块可以返回 usage:null。现有 DeepSeek 测试仅覆盖有效 usage 对象。Qwen 共用解析器，影响取决于服务实际返回。

### 修复内容

将 null 与缺失均视为当前事件无用量，保留后续有效用量；没有有效用量时不生成 usage 事件。非空无效用量仍由既有校验拒绝。新增 DeepSeek 流式中间 null 与始终缺失用量两项离线回归。

### 验证结果与边界

Windows / Node 24：pnpm typecheck 通过；DeepSeek 和 Qwen 专项 2 文件 / 19 项通过。完整测试 183 文件 / 1140 项通过（310.43 秒）；代码 head a7014b7 的 CI run 40698460720 通过。真实 Flash 非思考模式一次预检回答 Paris、正常结束，usage 为输入 110 / 输出 13 / 总计 123 token，证据保存在 D:/Program/NavoBenchmarks/checks/bug039-flash.json；最终文档提交的 CI 仍须通过。未修改外置评测代码或原失败现场。

### 后续

在最终提交 CI 通过后完成合并；外置 benchmark 按既有预算执行，任何失败停止。

<a name="bugfix-bug-040-041-ci-timeouts"></a>

## BUG-040 / BUG-041：F5.5 CI 后端测试超时

### 现象与复现

2026-11-17 PR #126 代码 head f076683，CI run 44037466017 常规测试失败：

- BUG-040：tests/integration/library/report.spec.ts 的 accepts sources observed beyond the two originals fetched in the Turn 超过 5000ms；收尾又报 workspace/.navo 的 ENOTEMPTY。
- BUG-041：tests/resource/assets/path.spec.ts 的 allocates different normalized paths to concurrent Agent publications without changing display names 超过 5000ms。

常规测试 1155 通过 / 2 失败，崩溃恢复检查未执行。失败日志保存在 `%TEMP%/navo-f55-ci-failed.log`；[原 CI](https://github.com/likeWind221/Navo/actions/runs/44037466017)。

### 已证实事实与根因假设

本次只改 frontend 与文档，根 src/tests/package/lock 均未改动。本机 Node24.22.1 完整188文件/1166项通过；失败后两文件定向32项复验通过（4.21秒）。证据不能确定 CI 调度、I/O 或夹具生命周期哪项是根因；ENOTEMPTY 可能与超时后仍在处理的任务有关，但尚未证实。

### 修复内容

仅排查，未修复。不修改后端代码或测试预算、不绕过 CI。两个问题分别保持未勾选；相关后端修复须按所有权另行交接。

### 验证结果与边界

命令：Node24、PATH 首项 System32，pnpm exec vitest run tests/integration/library/report.spec.ts tests/resource/assets/path.spec.ts --maxWorkers=4，32项通过。同提交 CI 复跑结果随后追加；复跑通过不自动证明这两个问题已修复。

### 后续

若再次出现，保留分阶段耗时与清理时的任务状态，按证据定位。关闭条件：确认根因及必要修复，相关场景、本机完整与当前head CI通过；单次复跑不关闭。入口：[Bug 跟踪表](../Bugs.md)。

同日同一代码head f076683的 CI attempt 2 通过（verify 3m50s，常规与崩溃恢复均通过）。没有修改后端源码或测试，没有增大时限；两项仍未关闭。

### 文档 head 452477c 后续失败与 BUG-042

run 44038651088 attempt 1：report.spec.ts:33 的 rejects a correct-looking answer that lists real source IDs without actually reading the sources 再次超过5000ms；日志 `%TEMP%/navo-f55-ci-final-failed.log`。

attempt 2：1150通过/7失败，以下场景超时，日志 `%TEMP%/navo-f55-ci-final-attempt2.log`：tests/host/resource.spec.ts:54、tests/integration/autorun.spec.ts:48、tests/integration/embedding.spec.ts:17、tests/storage/operations.spec.ts:28、tests/integration/compaction/pressure.spec.ts:27、tests/project/context/recovery.spec.ts:24 各5000ms；tests/integration/compaction/evidence.spec.ts:29 为15000ms。

将本轮跨多个既有后端套件的超时现象统一登记 BUG-042，P2，所属端为后端测试/CI；尚不能证明共享根因，也不能单凭分散超时确认是 runner 负载。未修改代码、未放宽断言或时限。关闭条件：定位超时来源，按证据修复并通过本机完整与当前head CI；单次复跑不关闭。不是对既有 BUG-022 修复根因的反证，暂不覆盖其历史关闭事实。

当前状态：F5.5正式界面、本机验证和受控Electron验收已完成，但当前提交CI未通过；保持PR未合并与F5.5进行中。前端所有者不跨界修改后端src/tests或根测试设置，停止自动复跑，交接后端测试排查。代码导读在本次交付中提供；F5.6a未开始。

### 2026-11-17 BUG-040 分阶段本机排查

仅排查，未修复。CI 原日志显示首次失败的同文件另外两项分别为 3792ms、4593ms，失败项 5170ms；后一次 CI 失败项 5527ms，同文件另外两项为 3059ms、1141ms。日志未记录内部阶段，无法据此判定具体阻塞位置，也无法证明 ENOTEMPTY 的因果关系。

Windows 本机、Node 24、System32 优先、NAVO_TEST_MODE=normal，临时在测试 fixture 与用例中记录阶段耗时，执行 `pnpm exec vitest run tests/integration/library/report.spec.ts --maxWorkers=4 --reporter=verbose`，3 项通过。三项 world 初始化分别为 236.7 / 189.9 / 166.3ms；其中创建应用 48.6 / 26.6 / 23.9ms，导入结束累计 209.4 / 160.7 / 145.1ms，索引等待完成累计 235.9 / 189.6 / 166.1ms；Node 执行结束累计 294.3 / 275.0 / 216.8ms。该计时为本机轻负载单文件基线，不代表 CI 失败时的阶段耗时。临时计时代码已恢复。

结论：来源断言没有被证明失败；测试重复建立真实存储、导入三份资料并等待后台处理，5 秒覆盖整个用例，具备受环境耗时影响的可能，但具体慢点和 CI 根因仍未定位。下一步需在复现 CI 条件时采集对应阶段与清理生命周期证据；不单凭本机数据调大时限或关闭问题。

### 2026-11-17 BUG-040 GitHub CI 单文件诊断

仅排查，未修复。独立临时分支从 master 6e90b30 建立，在测试 fixture 与用例添加阶段计时，临时 workflow 仅手动运行 `NAVO_TEST_MODE=normal pnpm exec vitest run tests/integration/library/report.spec.ts --maxWorkers=1 --reporter=verbose`，Windows runner、Node 24。[运行 44049835475](https://github.com/likeWind221/Navo/actions/runs/44049835475) 的 3 项均通过，用例总耗时依次 2891 / 3582 / 2654ms。

三个用例从开始到 workspace 建立分别累计 305.1 / 476.4 / 235.0ms；资料导入完成分别累计 1763.3 / 1672.5 / 1723.7ms；等待后台处理完成分别累计 2211.3 / 2478.4 / 1959.3ms；Node 执行完成分别累计 2798.8 / 3534.8 / 2613.2ms；清理分别 67.5 / 45.3 / 38.7ms。计时为单次独立运行，不包含与全套测试并发的情形，也不等于之前失败时的具体耗时。资料导入及后台处理在此次运行占明显时间，5 秒余量有限；不能据此认定 CI 负载、I/O 或清理竞争是先前失败根因。未复现超时或 ENOTEMPTY，BUG-040 保持未关闭。

另核对 PR #126 head 192b4eb 的 [CI 44039819504](https://github.com/likeWind221/Navo/actions/runs/44039819504) 显示成功；该通过不自动关闭间歇性问题。临时分支与工作目录仅为诊断，不进入正式 PR。

### 2026-11-17 用户决定

用户决定暂时搁置 BUG-040；根因未明、未修复，保持未勾选。用户要求 CI 完整测试后，对失败测试项单独重试一次；首次失败和重试结果均应保留。该流程是否已交付以实际 CI 配置与合并状态为准。

CI 失败用例单独重试策略已由 PR #127 合入 master（89fb3fa）；Node 24 本地 typecheck、188 文件 / 1166 项、受控重试与错误场景及当前 head CI 均通过。F5.5 开发分支尚未同步该 master 提交。

### 2026-11-17 F5.5 同步新版 CI

F5.5 已同步 PR #127 的主线提交。head e8ba924 的 [CI 44055348623](https://github.com/likeWind221/Navo/actions/runs/44055348623) 常规测试首次 1156 通过、1 项 5 秒超时：`tests/integration/library/failure.spec.ts` 的 `keeps private and cross-project evidence out of a Node report while Main can review private project artifacts`；按新策略单独重试一次通过，崩溃恢复 3 项通过，verify 成功。该次跨后端资料套件超时作为 BUG-042 的追加现象保留，不认定与旧失败共享根因。首次失败和重试结果均保留在同一 CI 日志中。

本机 Node 24.22.1、System32 优先、NAVO_TEST_MODE=all 完整 188 文件 / 1166 项一次通过（366.46 秒）；前端 187 项、构建及两项受控 Electron 验收通过。新版门禁允许 F5.5 在最终文档 head CI 通过后收口；BUG-040/041/042 均未修复、未关闭，关闭条件不变。收口详见 [191](Desktop.md#devlog-f5-5-prototype)。

<a name="bugfix-bug-043-electron-host"></a>

## BUG-043：Electron 开发版把 Host 当作 Node 启动

日期：2026-11-17。状态：本机已修复并实际连通，待当前 head CI 与合并后关闭。

### 现象与复现

启动 `pnpm --dir frontend dev` 后桌面窗口可以出现，但界面显示“后端未连接”，Electron Main 日志为：

```text
[electron-main] Kernel Host did not become ready before the startup timeout
```

复现确认 `frontend/electron/host/launch.ts` 使用 `process.execPath` 和 `ELECTRON_RUN_AS_NODE=1` 启动 Host。Electron Main 中 `process.execPath` 指向 `electron.exe`，因此实际执行的是：

```text
electron.exe node_modules/tsx/dist/cli.mjs src/host/main.ts
```

该组合立即静默退出，不输出 ready。相同 Host 入口由普通 Node 运行时可以正常输出 `[kernel-host] ready`。

### 已证实事实与根因

已证实故障发生在 Kernel Host 启动阶段，而非 Renderer 连接或 RPC 握手：Host 子进程没有到达 ready 标记。根因是 Electron 可执行文件不能在该启动方式下替代独立 Node 来执行 `tsx` CLI。

### 修复内容

- 在 Electron 运行时默认使用独立 `node` 启动 `tsx`，不再使用 `process.execPath` 指向的 Electron 可执行文件。
- 支持 `NAVO_NODE_BIN` 显式覆盖 Node 路径，供 PATH 中没有合适 Node 的机器使用。
- 启动子进程前删除继承的 `ELECTRON_RUN_AS_NODE`，避免把 Electron 专用环境变量传给独立 Node。
- 启动配置单测覆盖独立 Node 选择、环境变量清理和显式 Node 路径覆盖。

### 验证结果与边界

- `pnpm --dir frontend exec vitest run electron/host/tests/launch.spec.ts`：4 项通过。
- `pnpm --dir frontend typecheck`：通过。
- `pnpm --dir frontend build`：通过。
- `pnpm --dir frontend dev`：出现 `[kernel-host] ready`，窗口加载已有项目，未再显示“后端未连接”。

本次未运行完整前端测试、未新建项目、未验证打包后的发行应用；当前分支尚未提交或触发 CI。界面加载已有项目只能证明开发版 Host 已连通，不替代用户对 F5.6b 人工验收、返工和 Main 复盘的检查。

### 后续

保持开发窗口运行供用户手动验收。F5.6b 收口时确认当前 head CI、合并和完整回归后再勾选 BUG-043；若目标机器没有可用 `node`，通过 `NAVO_NODE_BIN` 指向实际 Node 可执行文件。入口：[Bug 跟踪表](../Bugs.md)。

<a name="bugfix-bug-044-046-main-read-node-ui"></a>

## BUG-044～046：Main 文件读取、规划交接与 Node 顶部信息

日期：2026-11-17。状态：三项均已完成本机代码修复并通过定向检查；真实 Main 读取、规划交接复验和窗口人工验收尚未完成，暂不勾选。

### 现象与复现

- BUG-044：用户让 Main 规划“简历优化”项目时，Main 声明自己没有文件系统工具，无法读取 Project Workspace 中的简历原文，只能要求用户粘贴路径或内容。
- BUG-045：Main 成功创建 Roadmap 后直接结束，没有说明哪些 Node 已解锁，也没有提示用户应按依赖顺序分别启动 Node Agent 执行。
- BUG-046：打开 Node 工作页时，顶部重复显示节点状态、编号、标题、目标、完成标准与操作区；同一信息在 Main 会话已按用户要求移除，Node 页面仍保留。

### 已证实事实与根因

- BUG-044：Host 已注册 `read` / `write` / `edit` / `shell` 文件工具，Main 缺少读取能力不是工具未注册，而是 `createMainAgentProfile` 的 Main 专用工具白名单没有 `read`。
- BUG-045：`create_roadmap` 成功后只返回 Roadmap 内容，Main 系统提示也没有要求做 Node 执行交接，因此模型可以合法地停在没有下一步的规划结果上。
- BUG-046：生产 Node 分支仍渲染 `NodeDetails` 和独立 `NODE WORKSPACE` 标题；此前只清理了 Main 会话的顶部摘要。

### 修复内容

- BUG-044：当 Host 实际挂载文件工具时，Main 与 Main Review 的工具白名单仅增加 `read`，不增加 `write`、`edit` 或 `shell`。提示词要求 Main 在规划、注册资源或陈述文件事实前先读取 Workspace 原文，并说明读取不会自动发布为 Resource。
- BUG-045：`create_roadmap` 成功回执增加执行交接要求；Main 系统提示同时要求说明计划已落盘、当前可执行 Node、按依赖顺序打开并启动 Node，以及每个 Node 由独立 Node Agent 作为阶段性 sub-agent 执行。明确禁止声称 Node 已自动开始。
- BUG-046：正式 Node 工作页不再渲染 `NodeDetails`、编号或重复节点标题，默认和 Main 一样直接显示对话与输入框。验收、返工和复盘信息只在存在提交或复盘状态时通过独立的 `NodeReview` 面板显示；“执行对话 / Main 复盘”切换保留。

### 验证结果与边界

- 根目录 `pnpm typecheck`：通过。
- 前端 `pnpm --dir frontend typecheck`：通过。
- 后端定向测试：`tests/project/profile-resource.spec.ts`、`tests/project/session.spec.ts`、`tests/tools/roadmap/create-roadmap-receipt.spec.ts`、`tests/integration/project-agents.spec.ts`，4 个文件 11 项通过。
- 前端定向测试：`View.spec.tsx`、`Node.spec.tsx`、`runtime.spec.ts`，3 个文件 25 项通过。
- 实际 Electron 已观察到 idle Node 页面不再出现节点详情和重复标题，仅保留会话及视图切换。
- 尚未完成的新 Main 真实模型验证：DeepSeek 请求中实际出现 `read`、Main 成功读取 Workspace 文件，以及新规划回复包含 Node 启动交接。
- 当前只重启了开发版 Host，确认输出 `[kernel-host] ready`；未运行完整前后端测试、受控 Electron QA、真实规划闭环或 CI。

### 后续

在 F5.6b 收口前使用新项目或新增规划回合复验 BUG-044 / 045，并完成 Node 提交后的验收面板人工检查。确认实际工具列表、Main 回复和 Node 页面效果后，再更新关闭条件与勾选状态。入口：[Bug 跟踪表](../Bugs.md)。

<a name="bugfix-bug-047-main-history"></a>

## BUG-047：Main 对话刷新后不显示

### 现象与复现

2026-11-17 用户报告前端自动刷新或应用重启后，Main 对话区域为空。尚未对用户现场执行历史读取或复现。

### 已证实事实与根因假设

`ProjectTurns` 的对话保存在前端内存；`ProjectConversation` 只从该状态渲染，不读取已有 Session 历史。刷新会重建前端状态。项目详情提供 Main Session ID，桌面已有 `session.history.v1` Bridge，但当前项目页面尚未消费它。该接口返回有效历史，并非完整原始回合档案。现场历史是否仍存在以及可读取尚未核验。

### 修复内容

前端通过现有 Session Bridge 按页读取 Main 的有效历史，显示正文、思考、工具调用与结果以及摘要检查点；读取完成前暂不发送新消息，切换视图后复用本次运行首次读取的历史，避免与当前运行的新消息重复。读取失败时显示重试，历史版本变化时从第一页重新读取。Node 历史和完整原始档案不在本次范围。

### 验证结果与边界

Windows 本机执行前端 typecheck、完整测试（34 文件、202 项）和 build 均通过；定向测试覆盖跨页加载、切换时复用以及历史变化后重试。未读取用户现场会话、未完成真实桌面刷新／重启复验，也未验证中断回合和不可读会话的恢复状态；Node 版本为 22，低于工程声明的 24。尚无 PR 或 CI，暂不关闭。

### 后续

验证用户现场及真实桌面的刷新／重启场景，完成完整验收和 CI。Node 会话恢复及完整原始档案仍按各自计划处理。关闭条件见 [Bug 跟踪表](../Bugs.md)。

<a name="bugfix-bug-048-node-review"></a>

## BUG-048：Node 未提交时错误展示验收卡片

### 现象与复现

2026-11-17 用户截图显示 Node 回合结束后待复盘、没有提交作业，“退回修改”按钮禁用。用户还要求将验收内容作为对话中的独立交互卡片，并为 Main 和 Node 开放完整文件系统工具。

### 已证实事实与根因假设

`ProjectRuntime.nodeActions` 仅在 Node 为 submitted 时开放人工 rework，`NodeStore.requestRework` 也只接受 submitted。截图中的未提交与按钮禁用符合此限制，但未读取用户现场状态。Main 与 Node 的各自工具清单仅按能力条件加入 read；Host 已注册 read、write、edit 和 shell 等通用文件工具。

### 修复内容

前端将验收面板移到消息列表末尾，以独立卡片展示，并说明 idle 且无作业时不能退回、可在对话中直接提出修改要求。未修改后端；未提交节点能否直接退回及 Main / Node 完整文件工具开放交接后端。

2026-11-17 用户纠正：应仅在 LLM 使用提交工具交作业后显示验收卡片；不要求未提交状态开放退回。已撤回上述原因提示，并将卡片显示条件收紧为 Node 状态为 submitted 且有作业数据；普通回合结束、reviewPending 或历史反馈不再单独触发卡片。Main / Node 完整文件工具仍是另一个未完成的后端交接事项。

### 验证结果与边界

前端定向测试 2 文件、19 项通过，类型检查通过；测试覆盖验收卡片在助手回复之后、普通回合和未提交状态不显示、成功提交后显示。未完成真实 Electron 人工验收，未复现或修改用户现场节点；未验证后端退回行为或文件工具真实调用。本机 Node 22 低于工程声明的 24。

### 后续

复验普通回合不显示卡片、提交工具成功后显示卡片及其验收操作，并完成真实桌面与 CI。另行交接 Main / Node 完整文件系统工具；关闭条件见 [Bug 跟踪表](../Bugs.md)。

<a name="bugfix-bug-049-node-history"></a>

## BUG-049：Node 对话记录不显示

### 现象与复现

2026-11-17 用户报告 Node 记录再次变空，并提供对话区域空白截图；尚未读取现场会话或独立复现。

### 已证实事实与根因假设

`ProjectConversation` 仅为 Main 加载历史；Node 消息由 `ProjectTurns` 保存在前端进程内存。前端刷新或重启会丢失这部分内存，但本次具体触发操作尚未核实。后端已注册 `project.session.recovery.v1`，可返回 Node 会话 ID、是否可用及上次结束状态，桌面 Project Bridge 尚未接入该方法；已有 Session Bridge 可按已知 ID 查询有效历史。现场记录是否仍存在尚未核验。

### 修复内容

已接入项目会话恢复 RPC 的桌面 Bridge，按 projectId 和 nodeId 查找会话；可用时通过已有 Session Bridge 分页读取有效历史，未建立会话时提示，无法读取时显示错误及重试。历史加载完成前禁用输入；首次读取结果在当前前端运行期间缓存，切换视图时与运行期新消息衔接。此前 BUG-047 修复只覆盖 Main。

### 验证结果与边界

前端定向测试 3 文件、17 项通过；完整前端测试 34 文件、209 项通过，类型检查和构建通过。覆盖指定节点定位、分页、缓存、无会话、不可读及桌面桥校验；未验证真实现场历史、Electron 刷新 / 重启以及中断回合的状态展示。用户表示自行进行桌面验收。接口提供有效历史，不保证压缩前的完整原始记录。本机 Node 22 低于工程声明的 24；无当前 head CI。

### 后续

由用户完成真实刷新／重启和现场验收；中断状态展示、普通会话历史及完整 CI 按 F6 计划继续。按 [Bug 跟踪表](../Bugs.md) 的关闭条件处理。

<a id="bugfix-bug-050-web-workspace-fetch"></a>

## BUG-050 本机 Web 工作区连接

### 现象与复现

2026-12-07 用户提供项目列表的「后端未连接」截图。以 Node 24 和隔离的模拟 Host 启动 `pnpm web --port 0 --no-open`，在浏览器切到「项目」时复现。

### 已证实事实与根因

测试 Host 已就绪，同源调用 `POST /api/v1/local/workspace` 返回 200。浏览器端把原生 `fetch` 存到传输对象的属性，再以该对象作为调用上下文，浏览器拒绝该调用。另一个只运行 Vite 的进程监听 5173，直接调用该端口的工作区接口返回 404。

### 修复内容

Web 传输的默认实现通过 `globalThis.fetch(input, init)` 发起请求，保持浏览器期望的调用上下文，同时允许单元测试注入替代实现。

### 验证结果与边界

同一浏览器重新加载后，项目侧栏成功显示空列表，普通会话收到了模拟回复。用侧栏关闭本机 Web 后测试进程正常退出，测试端口释放。前端类型检查、3 个文件共 14 项定向测试通过。现场模型与存量项目数据未参与本次验证。

### 后续

工作区使用 `pnpm web` 的实际监听地址。当前 head CI 与合并状态见[跟踪条目](../Bugs.md)。

<a id="bugfix-bug-051-publish-time"></a>

## BUG-051 小红书检索发布时间恒缺失

### 现象与复现

2026-12-09 检查 F1.1 连接器时，对 `POST /navo/v1/search` 取两个关键词各 20 条结果，`publishedAt` 出现 0 次。映射代码已经读取 `card.time` 与 `card.lastUpdateTime`，说明平台在搜索路径上根本不返回这些字段。

### 已证实事实与根因

真实搜索响应 `/api/sns/web/v1|v2/search/notes` 的 `note_card` 完整字段里没有 `time`、`publish_time`、`create_time`、`last_update_time`、`ip_location`；唯一的时间信息是 `corner_tag_info` 中 `{ "type": "publish_time", "text": "06-15" }` 这类月-日短文本，没有年份。

笔记 ID 为 24 位 ObjectId 形态，前 8 位十六进制是秒级 Unix 时间戳。抽样对照详情页 `__INITIAL_STATE__.note.noteDetailMap[id].note.time`：`6a2b79340000000008030913` 两侧均为 `1781233972000`，`6a5d2ab7000000000c003000` 两侧均为 `1784490679000`，完全相等；`6a6803b0000000001101b33e` ID 推导 `2026-07-28T01:19:44Z`、详情 `2026-07-30T04:10:04Z`，相差 2 天（该笔记详情时间更晚）。同一条笔记的角标文本 `06-15` 与实际时间 `2026-06-12` 也不一致，因此角标文本不作为时间来源。

### 修复内容

`Backend/sources/xiaohongshu/map.ts` 新增 `notePublishTime(id)`：只接受 24 位十六进制 ID，取前 8 位换算秒级时间，并限制在 2013-06-01 至当前时间加 1 天之间，超出范围视为无值。`mapFeed` 的时间优先级改为 `card.time` / `card.publishTime` / `card.publish_time` → ID 推导 → `card.lastUpdateTime` / `card.last_update_time`。`search.ts` 的 DOM 兜底路径同样用 ID 推导补充 `publishedAt`。

### 验证结果与边界

`pnpm test` 4 个文件 24 项通过（新增 2 项覆盖 ID 推导、显式时间优先、非 ObjectId 与越界前缀），`pnpm typecheck` 通过。本机真实检索关键词 `Mastra`、`露营装备` 各 20 条，`publishedAt` 覆盖率 40/40，其中 `Mastra` 首条为 `2026-06-12T03:12:52.000Z`，与详情页时间一致。

边界：ID 前缀是笔记创建时间，笔记被编辑或重发时与详情页 `note.time` 可能相差数天；ID 不是 24 位十六进制的形态（例如部分旧笔记或非笔记卡片）仍然没有 `publishedAt`；时间输出为 UTC ISO 8601，客户端展示时需按本地时区转换。搜索页角标月-日与推导值可能不一致，未采用。

### 后续

收尾复验的后端 29 项测试、类型检查和构建通过。[PR #138](https://github.com/likeWind221/Navo/pull/138) 的代码提交 `6cf879c` 已通过 [CI](https://github.com/likeWind221/Navo/actions/runs/48323131945)。合并状态见 PR。

<a id="bugfix-bug-052-risk-page"></a>

## BUG-052 小红书风控页被误判为登录失效

### 现象与复现

2026-12-09 联调 F1.1a 详情读取时，首条笔记页跳转到 `/website-login/error?redirectPath=...&error_code=300012&error_msg=当前网络存在风险，请切换可靠网络后重试`，页面标题「安全限制」。按旧分类，该路径匹配 `/website-login` 前缀，会被判为登录页：返回 409 `source_login_required` 并把 `session.json` 从 `authorized` 改成 `expired`。实际账号仍可用，同一时段推荐流与搜索均正常返回。

### 已证实事实与根因

拦截路径只按前缀区分：`/website-login/captcha` 归为风控，其余 `/website-login/*` 一律归为登录。小红书的「安全限制」页使用 `/website-login/error` 路径，因此落到登录分支。同一次联调中，详情请求先读到页面状态并返回 200，随后页面才跳转到风控页，说明只读一次状态、返回前不复查跳转，会把已不可读的笔记当作成功返回。

### 修复内容

`classifyBlockedPath` 把 `/website-login/error` 与 `/website-login/captcha` 都归为 `verification`，只有真正的 `/website-login` 页才是 `login`。详情读取要求当前路径仍以 `/explore/{id}` 开头，并在返回前再执行一次阻塞检查；搜索与推荐沿用同一 `guard.ts` 检查。

### 验证结果与边界

路径分类新增单元测试断言（`/website-login/error` → `verification`），`pnpm test` 4 个文件 29 项、`pnpm typecheck` 通过。修复后同一笔记的详情请求返回 200 并带完整字段，说明该次风控已自行解除；此后未再触发风控页，503 的真实返回码尚未在真实页面复验。

边界：识别依赖 URL 路径，若小红书改用其他风控路径或在前端弹层中拦截（页面不跳转），当前只靠 `.login-container` 可见性判断，仍可能漏判。

### 后续

该路径的分类逻辑随 [PR #138](https://github.com/likeWind221/Navo/pull/138) 交付。真实风控页的 503 和会话不变仍待复验，见[跟踪条目](../Bugs.md)。

### 风控触发因素与直连修复（2026-12-09 续）

同一轮联调中补查了风控来源：

- 触发安全限制时，Playwright 的 Chromium 跟随了系统代理，使用境外机房出口。这是观察到的因素，单次记录无法独立确认平台的判定规则。
- `navigator.userAgent` 带 `HeadlessChrome/159.0.8154.6`，自动化浏览器特征未处理。
- 被拒端点是 `edith.xiaohongshu.com/api/sns/web/v1/login/activate`，属于页面级登录态激活；推荐流与搜索读取的是页面状态，不经过该端点，所以同时间段正常。
- 短时间大量「启动浏览器 → 多次导航 → 关闭」会反复触发登录态激活，放大命中概率。

修复：`launchProfile` 默认加 `--proxy-server=direct://`，把小红书流量改回直连，需要代理时用 `NAVO_XHS_PROXY` 覆盖。验证一次：`/explore` 直连打开正常，`feeds` 35 条、`loggedIn` 为真，无风控跳转；同时浏览器访问境外 `api.ipify.org` 失败，确认不再走代理。UA 仍是 headless 特征，尚未修改。

<a id="bugfix-bug-053-discover-cover"></a>

## BUG-053 小红书首页推荐封面无法显示

### 现象与复现

在 `http://127.0.0.1:5173/` 的首页推荐中，笔记标题与作者正常显示，封面出现破图图标。见 [Bug 跟踪](../Bugs.md)。

### 证据与根因

`/navo/v1/feed` 返回 200。Chromium 请求 `sns-webpic-qc.xhscdn.com` 封面时携带 Navo 本地页面的 `Referer`，可见图片返回 403。在新浏览器页面访问同样的三条封面地址并省略该请求头，三张均返回 200 且成功解码。

### 修复

在 [Entry.tsx](../../Frontend/src/discover/Entry.tsx) 的共用封面组件中为远程图片设置 `referrerPolicy="no-referrer"`。首页卡片和笔记预览使用同一组件。

### 验证与边界

- 本机 Web 经实际推荐接口和图片 CDN 复验，首六张封面均返回 200、请求省略 `Referer` 且成功解码，首条笔记的预览图也成功解码。
- `pnpm -C Frontend test` 共 41 项通过，`typecheck`、`lint`、`build` 通过。Electron 验证到构建。

### 后续

修复留在当前联调工作树，跟踪项待对应提交的 CI 通过后关闭。

### 列表底部复验（2026-12-10）

用户报告原推荐页底部仍有破图。原 Chrome 标签页保留了图片请求的 403 日志，检查其中一张失败封面，当前元素已具备 `referrerpolicy="no-referrer"`。同一地址在独立 Chrome 实例中携带本机来源时返回 403，省略来源时返回 200 并解码为 640 像素宽。原标签页里这张图在笔记预览中也能正常显示。历史失败请求的完整请求头未保留，无法确认它们是否发生在热更新之前。

另用三个新会话逐步滚动至列表底部，35、33、35 张封面全部解码。对用户原标签页执行强制刷新后返回 34 条新推荐，滚到底部确认可见封面正常。此次复验未追加产品代码。

<a id="bugfix-bug-054-discover-wordmark"></a>

## BUG-054 Discover 顶栏字标出现两行

- 现象与复现：用户截图中，叶片图标旁重复显示两行「Navo Discover」。
- 已证实事实与根因假设：原顶栏只渲染一份品牌文本，且已声明 `translate="no"`。浏览器扩展对页面文本的处理是可能的触发条件，实际原因仍待原浏览器环境确认。
- 修复内容：将字标改为单张本地 SVG 图像，通过替代文本提供品牌名称，移除可见的页面品牌文本节点。
- 验证结果与边界：本机 Web 联调预览，桌面与 390px 窄屏均显示一份字标；浏览器测试确认顶栏只含一张加载成功的字标图像。前端 44 项测试、类型检查、Lint 和 Electron 构建通过。用户截图所在的浏览器环境未复验。
- 后续：原浏览器验收和当前 head CI 完成后更新 [BUG-054 状态](../Bugs.md)。

<a id="bugfix-bug-055-source-logout"></a>

## BUG-055 小红书退出与重新扫码

### 现象与复现

在联调版 Web 切到小红书内容源并点击退出，侧栏仍可能显示已连接，页面也没有重新扫码入口。关闭条件是取消确认保留会话，确认后清除本机凭据，重载仍显示待连接，再次扫码后能恢复浏览，并通过本机回归及当前提交的 CI。见 [Bug 跟踪](../Bugs.md)。

### 已证实事实与根因

前端退出处理只清除昵称，仍从旧推荐快照和搜索标签推断连接状态，HTTP 错误也被直接吞掉。Host 已有退出路由和浏览器数据清理，但该操作绕过同一来源的请求队列，内容读取也没有在打开浏览器前检查连接状态。扫码流程原先只有终端入口。

### 修复内容

- 来源侧栏复用应用弹窗做二次确认。页面从 Host 读取连接状态。退出成功后取消进行中的前端请求，丢弃账号相关的搜索标签和首页会话缓存，并展示扫码入口。
- Host 把登录和退出加入同一来源队列。退出关闭浏览器，清除二维码文件与专用浏览器资料目录，再写入未连接状态。推荐、搜索和详情在本机连接失效时返回 409。
- Web 的扫码入口复用已有小红书扫码流程，由本机 Host 打开扫码窗口。Host 识别登录成功后回传来源状态，Web 随即重新读取首页。
- Discover 页面继续集中装配筛选栏、源标签和结果卡片。会话与请求状态留在 Hook 中，已有页面仍超过 300 行，本次维持页面装配职责，避免联调期间拆动结果布局。

### 验证结果与边界

- Windows、Node 24.24.0。前端完整回归 47 项，类型检查、Lint 和构建通过。定向浏览器回归覆盖取消退出、失败重试、重载和再次连接。
- 后端完整回归 31 项及类型检查通过。使用隔离目录构建并运行 Mastra Host，验证退出接口返回 200、删除 Cookie 所在目录、来源状态变为未连接、旧内容请求返回 409，并可重复退出。
- 本机 Chromium 使用拦截的登录页模拟两轮扫码。每轮开始都需要新二维码，上一轮持久 Cookie 在退出后已清除。当前运行的本机 Host 返回包含登录能力的来源状态。

### 后续

当前联调分支保留改动。真实小红书 App 扫码与当前提交的 CI 待复验。

<a id="bugfix-bug-056-tooltip-dismissal"></a>

## BUG-056 侧栏切换后提示气泡仍停留

- 现象与复现：鼠标悬停在顶栏侧栏切换按钮上，点击后停在原位。用户看到提示气泡继续显示。
- 已证实的根因：修复前 Chrome 回归在侧栏收起后仍读到可见的「展开侧边栏」气泡。旧组件的显示条件只跟随悬停和焦点，内容源按钮单独记录了点击后隐藏的状态。
- 修复内容：共享 Tooltip 在激活按钮时隐藏气泡，在指针重新进入或控件重新获得焦点时解除隐藏。样式只为悬停或可见焦点显示提示。内容源业务组件移除了独立隐藏状态和强制失焦。
- 验证范围：本地 Chrome 使用示例数据和拦截接口，11 个浏览器用例通过。新增回归覆盖侧栏展开与收起、点击后原地隐藏、重新悬停以及用键盘激活内容源后保留焦点。前端类型检查、改动文件 Lint、38 个单元测试和 Electron 前端构建通过。
- 后续：改动保留在从当前 `dev` 基线分出的 F1 联调工作树，待提交后运行 CI。
- 关闭条件见 [Bug 跟踪](../Bugs.md)。

<a id="bugfix-bug-057-composer"></a>
## [BUG-057](../Bugs.md) 联调首页白屏

- 现象与复现：2026-12-12，Windows，feat/deepseek-model-settings 工作树，打开 localhost:5173 白屏，Composer.tsx:151 读取 undefined.filter。
- 已证实事实与根因假设：磁盘 Discover.tsx 已向 Chat 传入 chatSources，旧 Vite 进程返回的模块缺少该传参，Chat 将 undefined 转交 Composer。旧模块产生原因待查。
- 修复内容：仅排查，未修复源码。在 Frontend 重启 pnpm dev:integration --strictPort 恢复服务。
- 验证结果与边界：Playwright 访问 5173，确认返回模块含 sources: chatSources，消息框可见，内容源菜单可展开，无页面异常。拦截 feed、search、detail，未验证真实检索。
- 后续：复发时保留 Vite 日志和模块响应，核对文件变更通知，验证热更新及刷新。

### 2026-12-12 缓存追查

旧服务直接返回的 Discover 模块引用 Sources.tsx?t=1797001531105，对应 12 月 11 日 23:05:31，与 Sources 写入时间一致。Discover 最后写入在 23:05:34。Vite 7.3.6 的 getCachedTransformResult 可直接返回内存结果，change 处理经 onFileChange 清理缓存。监听配置未排除 src。缺少旧进程事件日志，无法断定通知丢失或失效处理异常。仅排查，未修复。

<a id="bugfix-bug-058-logo"></a>
## BUG-058 输入框来源图标

- 现象与复现：单选小红书，文字变化，图标仍为图层。见 [跟踪表](../Bugs.md)。
- 已证实事实与根因假设：按钮只判断是否自动，其他模式固定显示图层。
- 修复内容：单选复用菜单 Logo，全部、多选、空选及缺图时保留图层。
- 验证结果与边界：Windows Frontend 执行 npm run test:browser -- test/browser/composer.spec.ts，3 项通过。截图确认小红书图标同步，未访问真实平台。
- 后续：随 Search 集成后复验 CI。

<a id="bugfix-bug-059-avatar"></a>
## BUG-059 小红书评论头像

- 现象与复现：用户截图中评论有昵称和属地，头像均为首字。见 [跟踪表](../Bugs.md)。
- 已证实事实与根因假设：旧选择器漏掉 avatar-item。Windows 上用 tsx 和 Chromium 读取本地页面时，编译生成的 __name 在页面内不存在。真实笔记还可能缺少图片地址或加载失败，未确定唯一原因。
- 修复内容：补充图片字段、嵌入评论和页面元素读取，移除浏览器闭包的编译辅助函数依赖。作者评论可复用帖子头像，缺图仍显示首字。
- 验证结果与边界：Backend 的 tests/detail.spec.ts 和 tests/xiaohongshu.spec.ts 验证本地 Chromium 页面及评论映射。Frontend 的 test/browser/sources.spec.ts 验证图片成功解码。未访问真实小红书。
- 后续：在原帖子刷新详情，核对头像实际显示和来源字段，再完成 CI 验收。

<a id="bugfix-bug-060-video"></a>
## BUG-060 视频仅显示封面

- 现象与复现：小红书视频仅显示封面和原文入口。两条缓存缺少 videoUrl。见 [跟踪表](../Bugs.md)。
- 已证实事实与根因假设：同一笔记返回过标准分组和 EF 分组。原映射忽略 EF，后续仅取首项又可能选到只有播放进度、无画面的 EF5。
- 修复内容：遍历轨道，优先 AVC 和 EF4，补充同一页面响应及播放器地址，跳过缺地址视频缓存。无地址和加载错误均可手动重试。
- 验证结果与边界：Windows 上 Backend 类型检查及 detail、sources、xiaohongshu 测试，Frontend 类型检查及 sources.spec.ts 视频用例通过。列表由本机缓存提供，实际详情经 5173 代理访问 4113，Chromium 验证真实视频画面。优先级调整后标准分组实测 720 像素、50 帧，另一轮详情未加载，EF4 优先级以离线测试覆盖。
- 后续：复验真实 EF 分组及 CI，保留未关闭状态。

<a id="bugfix-bug-063"></a>

## BUG-063 刷新后历史回复重复显示

2026-12-14 现象与复现。用户追问「第二篇里面具体介绍了哪些景点？」。刷新后，同一条回复中连续两次出现「思考过程」「第二篇是」和《苏州出发，南昌三天两晚攻略》卡片。

![用户截图 3](images/BUG-063.png)

已证实事实与根因。原会话 6 组问答有 16 条存储记录。卡片到达时 Mastra 尚未提供正式消息 ID，保存的 :partial 临时记录在正式回复写入后仍保留。4 条临时记录均与相邻正式回复的展示前缀完全一致。

修复内容。Backend/chat/turn.ts 跟踪本轮临时 ID，history.ts 在正式写入成功后清理该临时记录。历史展示和推荐顺序恢复仅忽略紧邻正式回复且展示片段完全匹配其前缀的临时记录。routes.ts 在分页边界按需核对下一条。旧库保留原记录。

验证结果与边界。2026-12-14 后端类型检查及 77 项测试通过，覆盖正式写入、取消、断开、分页边界和独立重复回复。通过前端代理读取原会话返回 12 条消息。Playwright 首次打开和刷新后重选两次均只显示一次思考、开头、卡片与正文。拦截外部请求，未调用真实来源。

后续。与 BUG-061、BUG-062 一起验证新生成的问答。

<a id="bugfix-bug-062"></a>

## BUG-062 回答正文出现内部帖子别名

2026-12-14 现象与复现。南昌旅游攻略对比回答中，「整体节奏」「Day1 差别最大」等段落直接以 P13、P15 指代帖子，没有对应卡片。

![用户截图 2](images/BUG-062.png)

已证实事实与根因。2026-12-14 核对会话原文，开头两张卡片分别对应原推荐的第一篇 P13、第三篇 P15。后文直接写 P13、P15。Agent 提示已有不展示内部编号的要求，引用解析器仅识别 `[[post:…]]`，裸编号作为普通文本保留。

修复内容。仅排查，未修复。

验证结果与边界。核对本地消息与展示分段，未重新请求模型。

2026-12-14 修复。Agent 推荐用 `[[post:P1]]`，正文用 `[[ref:P1]]`。两者保存相同的帖子快照，后者 display 为 inline，不计入追问顺序。行内标题复用 Chat 详情。旧正文仅结合当前及前一轮可见快照与中文上下文匹配，跳过链接和代码，不确定时保留原文。

验证与后续。使用保存的南昌回复和先前推荐的快照离线解析，保留两张卡片并识别 15 处裸编号。模拟模型与临时数据库覆盖分片和重开后的顺序。Playwright 打开原会话并刷新重选，均显示 15 个行内标题，无裸编号。待新模型对比回答复验。

<a id="bugfix-bug-061"></a>

## BUG-061 推荐卡片前后出现未渲染的星号

2026-12-14 现象与复现。南昌三天两晚旅游攻略的第二轮回复中，推荐卡片前可见 `**1)`、`**2)`，卡片后的「推荐理由」前也出现 `**`。

![用户截图 1](images/BUG-061.png)

已证实事实与根因（高置信度）。本机会话原文为 `**1）[[post:P13]]**`。Backend/chat/references.ts 提取卡片后，navoPartsV1 中前一段以 `**1）` 结束，后一段以 `**` 开头。Frontend/src/chat/Message.tsx 对两段分别调用 Markdown，导致加粗标记无法配对。

修复内容。仅排查，未修复。

验证结果与边界。使用项目 ReactMarkdown 和相同插件静态渲染，整段生成 strong，拆段后两侧均显示字面星号，与截图一致。未重新请求模型。

2026-12-14 修复。连续文本和帖子共同解析 Markdown，语法树插件把整张卡片移出段落和加粗等行内格式，保留两侧文字的样式。工具和思考仍然分隔正文。

验证与后续。南昌历史原文离线回放保留四张卡片，未残留双星号。浏览器模拟流式回复和 390 像素历史回放检查编号加粗和卡片层级。Playwright 打开原会话并刷新重选均无残留星号。待新模型推荐回复复验。

<a id="bugfix-bug-064"></a>

## BUG-064 Windows 历史测试清理失败

- 现象与复现。2026-12-14，PR #149 集成 #150 后，以两个和一个 worker 跑 Backend 全量，searchOnly 分别在删除 chat.db-wal 和 chat.db 时报 EBUSY。
- 已证实事实与根因假设。恢复候选时新建了另一个 Agent，提前返回跳过 reopened.settled()。可能有后台操作尚未释放文件，未独立定位持锁者。
- 修复内容。复用重新打开数据库的 Agent，等待记忆操作完成再返回。保留原清理、断言与超时。
- 验证结果与边界。Windows 下 references.spec.ts 8 项通过。NAVO_TEST_HOST=1 时 vitest run --maxWorkers=1 全量 96 项通过，临时目录删除成功。未验证高并发稳定性。
- 后续。若复发，采集文件句柄归属并重开[跟踪项](../Bugs.md)。
