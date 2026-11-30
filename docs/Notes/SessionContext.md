# 会话上下文与压缩

[文档入口](../README.md) · [当前待办](../Plan.md)

- [F12.0 上下文压缩设计收口](#devlog-f12-0-design)
- [F12.1 Context Meter 与模型容量](#devlog-f12-1-context-meter)
- [F12.2 上下文压力检测与执行接入](#devlog-f12-2-pressure-integration)
- [F12.3 摘要压缩与 Session 检查点](#devlog-f12-3-compaction)
- [F12.4 超窗恢复与重启对账](#devlog-f12-4-overflow-recovery)
- [F12.5 主动压缩命令 `/compact`](#devlog-f12-5-manual-compact)
- [F12.6 压缩与上下文压力公共契约](#devlog-f12-6-public-context-contract)
- [F12.0–F12.6 验证与状态收口](#devlog-f12-verification)
- [F12.7 长程压缩验收](#devlog-f12-7-acceptance)

<a name="devlog-f12-0-design"></a>

## F12.0 上下文压缩设计收口

> 日期：2026-10-16  
> 状态：✅ 基础设计已收口；F12.0–F12.6 已完成，F12.7 真实验收失败待修订
> 范围：只收口 Phase 12 的上下文测量、Session 压缩、摘要检查点与恢复语义；不修改生产代码。跨 Session 检索与可召回压缩归入 Phase 13。

### 1. 做了什么

- 只读调研 DeepSeek Harness（commit `d743267388641bc76f17c45ce8b4c231aed1d32c`）的压缩子系统，对照 Navo 现有 Session surface、请求构建、模型配置和重启恢复。
- 收口 Phase 12 的状态、触发、事务事件、选区、摘要、失败 / 取消 / 中断以及与 F11 AutoRun 的衔接规则。
- 在 [backend-plan.md](PlanningHistory.md#backend-plan) 中拆出 F12.1–F12.7 的功能目标；经用户确认，将压力检测接入与摘要检查点实现分为两个独立 Step。

### 2. 问题与现状

F11 让 Main / Node Session 可以连续推进几十个 Turn，而 Navo 目前：

- `src/agent/request.ts` 的 `buildRequest` 每一步把完整 surface 发给模型，没有任何上下文上限检查；
- 模型配置只有 `provider` / `model` / `maxTokens`，不知道模型的上下文容量；
- Qwen adapter 把所有非 401/403/429/5xx 映射为 `INVALID_REQUEST`，OpenAI adapter 透传 provider code，"上下文超窗"无法与普通请求错误区分，也就无法恢复。

可直接复用的基础：

- `src/session/surface.ts` 已支持 `surfaceOp: { op: "replace", start, end }` 与 `generation`，`src/session/history.ts` 重启解析时会校验 replace；
- 系统提示不在 surface 中，而是每个 Turn 由 profile 重建、由 `withSystemPrompt` 注入；Main / Node 的 Project 状态、Node 目标与 available-resources 快照都在系统提示中，因此压缩永远不会丢失“当前权威状态”，摘要只需保留工作过程；
- 同一 Session 的 Turn 已由 AgentRuntime 串行，压缩发生在 Turn 内部即可，不需要额外的跨入口互斥。

### 3. Harness 对照

| Harness 源码 | 机制 | Navo 采用方式 |
|---|---|---|
| `docs/subsystems/compaction.md`、`packages/compaction/compaction/src/index.ts` | 压缩是可选能力，不进入 agent loop 主干；`compaction/start` → summary → 替换 user/message → `compaction/end`，未闭合 start 即崩溃证据 | 采用事务形态与“最后才写 end”的锁语义；压缩逻辑放在 Agent 核心的独立模块，由 Step 在请求前调用，不做 Cordis 能力 seam 和可替换 provider |
| `compaction-basic/src/config.ts` `resolveCompactSpec` | 阈值 `floor(min(W×0.9, W−O−headroom))`，尾部保留 `(W−O)×0.16`，`retain < threshold` 校验 | 采用公式与校验；headroom 默认改为 16384（Harness 65536 对 Navo 常用窗口过大），不做 `modelPolicies` 表，按当前模型配置一份 |
| `compaction-basic/src/summarizer.ts` | 回放系统提示 + 被遮蔽区域 + 一条结构化指令；摘要用 `<compacted-summary>` 包裹并加续接前言；旧摘要合并而非照抄 | 采用回放与包裹方式；指令改为不绑定编码领域的研究 / 项目通用结构，并要求使用对话主要语言（对应 Harness `2026-07-31-english-compaction-checkpoints` 的教训） |
| `token-meter` | 以最近 provider usage 为锚点，加 surface 变化的有符号重定价；按路由给图片定价 | 只采用“usage 锚点 + 新增节点启发式估算”；不做路由定价、图片定价和 shadow-price 事件 |
| `agent/request-error` 溢出恢复、`maxOverflowRetries` | provider 确认超窗后绕过阈值做一次最大平衡缩减，只有 surface generation 前进才重试 | 采用；由 adapter 把超窗归一为 `CONTEXT_WINDOW_EXCEEDED` |
| `toolPairingBalancedBefore/After` | 选区边界不得拆开 tool call 与 result | 采用为切分规则 |
| `compaction-tool-result-pruner`、`compaction-image-offload`、`command-compact`、`recallable-compaction` 提案 | 工具结果剪枝、图片省略、手动 `/compact`、可召回压缩 | F12.5 采用手动 `/compact`；工具结果剪枝与图片省略暂不采用；可召回压缩归 Phase 13 |

### 4. 关键决策

#### 4.1 适用范围

压缩是 Session 级能力，作用于所有经 AgentRuntime 运行的 Session（普通会话、Main、Node），不感知 Project / Roadmap。Project 领域只通过系统提示提供权威状态，不参与压缩决策。

#### 4.2 模型容量与 Context Meter

- 每个模型配置声明 `contextWindow`（token）。Qwen 通过环境配置声明；ChatGPT 订阅模型的模型列表目前只解析 slug 与名称，F12.1 先确认其是否提供容量，未提供则由配置声明。具体默认值在 F12.1 记录。
- 容量缺失时：禁用压力触发，并在 Host 启动日志警告一次；超窗恢复仍可用。
- 压力 = 本 Session 最近一次成功 `assistant-message` 的 `usage.inputTokens + outputTokens` 作为锚点，加锚点之后新增 surface 节点的估算；锚点之后发生过 replace、或不存在 usage 时，对系统提示 + 工具 schema + 全部 surface 做完整估算。
- 估算启发式：CJK 字符按 1 token，其余字符按 4 字符 1 token，向上取整。Meter 是对 Session 事件与当前请求的纯计算，不持久化。

~~~text
W = contextWindow, O = 请求 maxTokens, H = headroomTokens (默认 16384)
thresholdTokens = floor(min(W * 0.9, W - O - H))
retainTokens    = floor((W - O) * 0.16)
约束: W - O - H > 0, retainTokens < thresholdTokens, 否则视为配置错误并禁用压力触发
~~~

#### 4.3 触发点

~~~text
Step start
   |
   v
Context Meter --(pressure < threshold)--------------------+
   |                                                      |
   | pressure >= threshold                                |
   v                                                      |
Compaction(trigger = pressure), 最多 compactionRetries 轮  |
   |  (失败: 记录后继续原请求)                              |
   v                                                      v
buildRequest -> LLM ------------------------------------> response
   |
   | CONTEXT_WINDOW_EXCEEDED
   v
Compaction(trigger = overflow, 忽略阈值, 最大平衡缩减)
   |-- surface generation 前进 --> 重试一次请求
   +-- 无进展 / 失败 ------------> Step failed: context-window-exceeded
~~~

- 压力触发：每个 Step 在构建请求前检查；一轮压缩后重新测量，仍越线则再压，默认 `compactionRetries = 1`（即最多两轮）。
- 超窗恢复：adapter 把 provider 的超窗错误归一为 `CONTEXT_WINDOW_EXCEEDED`（OpenAI 的 `context_length_exceeded`；Qwen 需读取 400 响应体判断）。默认 `maxOverflowRetries = 1`，不消耗既有模型重试预算。
- Human 可通过 `/compact` 主动压缩；该入口安排在 F12.5，命令不要求压力超过阈值，仍必须遵守安全选区、近期尾部保留与压缩收益检查。

#### 4.4 选区规则

- 候选范围总是从 surface 头部开始，包含此前的摘要检查点，因此新摘要会合并旧摘要。
- 从尾部向前累计，直到保留尾部 ≥ `retainTokens`；切点只能落在“此前所有 tool call 都已有 result”的位置。
- 摘要请求本身也必须装得下：被遮蔽区域 + 系统提示 + 指令的估算 ≤ `W − summaryMaxTokens − H`，超出时缩短区域前缀，剩余部分由下一轮压缩处理。
- 区域少于 2 个节点或可释放 token 不足阈值 10% 时视为无效选区，不写任何事件。
- 超窗恢复忽略 `retainTokens`，只保留最后一个可切分点之后的内容。
- 允许压缩当前 Turn 的开头（包括本 Turn 的 user message）；指令要求摘要保留“当前请求”。

#### 4.5 事务事件与检查点

新增压缩开始/结束 log-only 事件，以及可改变 surface 的 `compaction-checkpoint` 消息事件：

| 事件 | 数据 | 作用 |
|---|---|---|
| `compaction-started` | `{ compactionId, turnId?, trigger: "pressure" \| "overflow" \| "manual" }` | 事务锁，必须先于摘要请求写入；pressure / overflow 需要 turnId，manual 不属于 Turn |
| `compaction-checkpoint`（`surfaceOp: replace`） | `{ message, compactionId, turnId? }` | 唯一的 surface 变更：用摘要检查点替换选区；manual 检查点不伪造 turnId |
| `compaction-ended` | `{ compactionId, turnId?, status: "completed" \| "failed" \| "cancelled" \| "interrupted", shadowedSequences?, shadowedTokens?, summaryTokens?, provider?, model?, usage?, failure? }` | 释放锁，并记录统计与失败原因；manual 事务没有 turnId |

- 写入顺序固定为 started → replace（仅成功时）→ ended。崩溃留下未闭合 started 可被检测；不把摘要元数据单独成事件，统计信息并入 ended。
- 摘要请求不写 `llm-requested`，避免污染 Turn / Step 请求快照与 Meter 锚点；provider / model / usage 记录在 ended 中。
- 检查点消息文本 = 续接前言 + `<compacted-summary>` + 摘要 + `</compacted-summary>`。`compactionId` 让历史投影和前端无需扫描相邻事件即可识别检查点。
- F12.5 增加 `trigger: manual`。`compaction-started` / checkpoint / `compaction-ended` 的 `turnId` 对独立 manual 操作可选；旧 pressure / overflow 事件继续要求 Turn 身份。历史校验与启动恢复必须兼容两类事件。

#### 4.6 摘要请求

- 使用当前 Turn 的模型。`maxTokens = min(请求 maxTokens, 8192)`；工具 schema 与 Turn 相同，以保证含 tool call 的历史在各协议下合法、尽量复用前缀缓存，同时指令禁止调用工具。
- 只取返回的 text 内容，忽略 reasoning 和 tool call；没有文本时视为失败。
- 摘要估算 token ≥ 被遮蔽 token 时判为 `compaction-not-shrinking` 失败。
- 指令结构（中性领域）：目标与用户要求、关键事实与发现（保留来源、Resource ID、路径、数值）、已完成工作、错误与修正、未完成事项、当前进度、下一步、关键约束与决策。要求合并旧检查点，不提及压缩本身，并使用对话主要语言，标识符保持原样。
- 超时、取消与可重试失败复用既有 `createDeadline` 和模型重试策略。

#### 4.7 失败、取消与中断

| 情况 | 记录 | Turn 结果 |
|---|---|---|
| 压力压缩失败（摘要错误、不收缩、无文本） | ended `failed` + `error` 事件（source `runtime`，code `compaction-failed`） | 不失败，继续发原请求 |
| 压力下无有效选区 | 不写事件 | 继续发原请求 |
| 超窗恢复无进展或失败 | ended `failed`（若已开始）+ Step failure `context-window-exceeded`（不可重试） | failed；AutoRun 按 F11.2 暂停并记录原因 |
| Turn 取消 | ended `cancelled`，不写 replace | cancelled |
| 进程退出 / 崩溃 | 重启恢复时为未闭合 started 补写 ended `interrupted`，顺序先于 F10.3 的 Turn 收尾 | 按 F10.3 记为失败，不自动续跑 |

replace 已落盘但 ended 未写时，重启后仍补写 `interrupted`；surface 以日志回放为准，检查点保持有效。

#### 4.8 公共契约方向

F12.6 的具体设计见 [115-devlog-f12-6-public-context-contract.md](SessionContext.md#devlog-f12-6-public-context-contract)：session.context.v1 查询上下文快照，session.context.follow.v1 订阅上下文变化与压缩生命周期事件，session.history.v1 分页读取当前有效历史并将摘要检查点标记为独立类型。F12.6 包含 RPC / Host 与 Electron Bridge 的稳定契约、运行时校验、取消和历史分页一致性；不开发 UI，前端页面仍由 [frontend-plan.md](PlanningHistory.md#frontend-plan) 后续步骤负责。

### 5. 子 Step 拆分

| Step | 功能目标 |
|---|---|
| F12.1 | 每个模型声明上下文容量；每次请求前能算出 Session 的上下文压力并判断是否越过阈值，容量缺失或配置矛盾时明确禁用自动压缩 |
| F12.2 | 在模型请求前接入 Context Meter，判断上下文压力并提供明确的压缩触发点；阈值以下保持现有执行行为 |
| F12.3 | 越过阈值时把可压缩历史替换为摘要检查点，保留近期尾部和完整工具配对，后续回合从摘要续接；压缩失败不中断原请求 |
| F12.4 | provider 确认超窗后压缩一次再重试；压不动时回合以明确原因失败、AutoRun 暂停；重启后未闭合的压缩记为中断 |
| F12.5 | 提供 Human 主动 `/compact` 命令；复用现有压缩核心，支持独立 Session 事务、上下文解析、串行执行与重启恢复 |
| F12.6 | 桌面通过 session.context.v1 查询上下文快照、通过 session.context.follow.v1 订阅上下文变化与压缩生命周期、通过 session.history.v1 分页读取有效历史并识别摘要检查点；详细契约见 [115](SessionContext.md#devlog-f12-6-public-context-contract) |
| F12.7 | 用离线长程多回合和真实模型小窗口配置证明 AutoRun 能跨越多次压缩完成 Project |

### 6. 明确不采用

- 工具结果剪枝：Navo 的 fetch / file / shell 工具已在输出端截断，先观察 F12.7 实测是否仍有单个超大结果，再决定是否新增；
- 图片省略：Navo 当前不发送图片输入；
- 独立摘要模型配置：摘要沿用当前 Session 对应的模型；手动 `/compact` 已纳入 F12.5，不再视为明确不采用项；
- 可召回压缩、跨 Session 检索：归入 Phase 13；
- 按路由的 token 定价与 shadow-price 事件：Navo 只有文本输入，启发式 + usage 锚点已经够触发与选区使用。

### 7. 坑与发现

- Qwen adapter 在构造错误前就 `cancel` 了响应体，F12.4 需要先有限读取 400 响应体，才能识别超窗。
- `user-message` 目前只有 `{ message }`；F12.3 增加 `compactionId` 时要同步修改 `history.ts` 的解析校验，并兼容旧日志。
- 压缩锁对账要放进 F10.3 的同一重启恢复流程，并排在未闭合 Turn 收尾之前，保证日志中 `compaction-ended` 先于 `turn-ended`；恢复顺序问题曾有先例（BUG-011，列表回放顺序），需补重启回归测试。

### 8. 下一步

2026-10-18：F12.0–F12.6 全部完成，F12.2 / F12.3 的本机完整验证与历史 PR CI 已补齐，见 [116](SessionContext.md#devlog-f12-verification)。F12.6 公共契约与 Electron Bridge 已合入 master，见 [115](SessionContext.md#devlog-f12-6-public-context-contract)。F12.7 已实施，离线与本机完整验证通过，真实完成链路因 BUG-014 失败；当前下一步为确认验收协议修订，见 [117](SessionContext.md#devlog-f12-7-acceptance)。第 4.7 节和子 Step 表保留初始设计；当前压力压缩失败语义以 [112](SessionContext.md#devlog-f12-3-compaction) 的后续确认与实现为准。

<a name="devlog-f12-1-context-meter"></a>

## F12.1 Context Meter 与模型容量

> 日期：2026-10-16  
> 状态：✅ 完成  
> 范围：模型上下文容量与压缩上限的声明、压缩预算、Session 上下文压力测量与越线判定；不接入 AgentRuntime，不写新 Session 事件。

### 做了什么

- `src/host/config.ts`：两个 provider 都解析 `LLM_CONTEXT_WINDOW` 与 `LLM_AUTO_COMPACT_LIMIT`（正整数，≤ 10,000,000，非法值启动报错，不设置则保持原行为），写入 `TurnModelConfig.contextWindow` / `autoCompactLimit`。
- `src/context/budget.ts`：`resolveContextBudget` 把模型配置换算为阈值与保留预算，或给出禁用原因；`contextPressure` 给出 used / threshold / window 与是否越线。
- `src/context/meter.ts`：文本、消息、工具 schema 的启发式估算，以及 `measureContext(events, request)`。
- 测试：`tests/context/meter.spec.ts`、`tests/context/budget.spec.ts`，`tests/host/config.spec.ts` 增加容量配置用例。

### 关键决策

#### 预算公式

~~~text
W = contextWindow, O = maxTokens ?? 32768, H = 16384, L = autoCompactLimit
有 W:   threshold = min(floor(min(0.9W, W - O - H)), L)
        retain    = min(floor((W - O) * 0.16), floor(threshold * 0.2))
        W - O - H <= 0          -> disabled: no-pressure-budget（即使设置了 L）
只有 L: threshold = L, retain = floor(L * 0.2)
都没有: disabled: missing-capacity
~~~

- `L` 对应 Codex `model_auto_compact_token_limit`（`codex-rs/protocol/src/openai_models.rs` `auto_compact_token_limit()`：取配置值与 90% 窗口的较小者，没有窗口时单独生效）。Navo 用它把阈值调低，用于真实模型上的压缩验收，或在 Qwen 服务端窗口不确定时给保守值。
- 保留预算额外限制为阈值的 20%（独立于 90% 的压力触发比例）：F12.0 原计划沿用 Harness `resolveCompactSpec` 的“retain ≥ threshold 则报错”，但在低 `L` 的验收场景下这条规则会直接禁用压缩，因此改为按阈值收缩保留预算，`retain-not-below-threshold` 这个禁用原因随之删除。
- 窗口太小时，即使设置了 `L` 也禁用：输出预留与余量已经吃掉窗口，压缩后的请求同样装不下。
- ChatGPT 订阅模型没有 `maxTokens`，输出预留按 32768 计。

#### 测量算法

~~~text
anchor = 最后一条 assistant-message（必须带 usage）
       + 它之前同 stepId 的最后一条 llm-requested（重试时取最后一次）
       + provider / model 与当前请求一致
anchorEstimate = estimate(anchor 请求) + estimate(anchor 回复)
baseline       = max(usage.input + usage.output, anchorEstimate)
used           = baseline + estimate(当前请求) - anchorEstimate
无 anchor       -> used = estimate(当前请求)
~~~

- 与 Codex `context_manager/history.rs` `get_total_token_usage` 同类：以最近一次模型调用的真实 usage 为主体，只估算之后的变化。差异：Codex 只累加“最后一个模型输出之后的新条目”，Navo 用整份请求的有符号差，因为 Main / Node 的系统提示每个 Turn 重建快照，只加新条目会漏掉系统提示变化；有符号差也让压缩替换（surface 变短）直接体现为用量下降。
- usage 低于同一请求的启发式估算时取估算（对齐 Harness `token-meter` `measure()` 的保守锚点规则），`basis` 标为 `estimate`。
- Navo 的 `inputTokens` 已包含缓存命中（Completions `prompt_tokens`、Responses `input_tokens`），不再像 Harness 那样额外累加 cacheRead / cacheWrite。
- 估算：CJK（汉字、假名、谚文）每字 1 token，其余字符每 4 个 1 token；每条消息、每个内容块各加 4 token 结构开销（Harness `estimate.ts` 常量）。reasoning 块计入估算：Qwen 会回放 `reasoning_content`，服务端是否计入未知，偏高估算由下一次真实 usage 锚点纠正。Responses 的 replay 只计 `contentIndex === null` 的隐藏条目，避免与可见内容块重复。
- Meter 是纯函数，不持久化；usage 已在 `assistant-message` 事件中落盘，重启后自然可用。

### 坑与发现

- `0.16 / 0.8` 的浮点结果是 `0.19999999999999998`，会让 `floor(20000 × ratio)` 得到 3999，常量直接写 0.2。
- 换模型（重启时改 `LLM_MODEL`）会让锚点失效、退回整份估算，这是有意的：旧模型的 usage 不能代表新模型的 tokenizer。

### 验证

- 本机 Windows 11：`pnpm typecheck` 通过；PowerShell 下 `pnpm test` 114 个文件 / 711 项全部通过（新增 `tests/context` 18 项、配置 2 项）。
- 在 Git Bash 下运行 `pnpm test` 会有 12 项 ChatGPT 凭据测试失败：PATH 中 `whoami.exe` 解析到 Git 自带的 GNU coreutils，而不是 Windows 自带版本，与本次改动无关；完整验证以 PowerShell 结果为准。
- 未验证：Meter 尚未接入回合执行，真实模型下的估算偏差留待 F12.2 / F12.6 观察。

### Codex 调研留给后续 Step 的待定项

- F12.3：是否在被遮蔽区域中保留人类直接输入的用户消息原文（Codex `compact.rs` `build_compacted_history` 保留最近 20k token 的用户消息，以免纠正类指令丢失），需排除 system-reminder 与旧检查点；摘要请求本身超窗时从头部逐条删除后重试（Codex `remove_first_item`）。
- F12.4：无法恢复的超窗把用量标记为已满（Codex `set_total_tokens_full`）。
- F12.5：ChatGPT 模型目录若返回 `context_window`，可在公共模型信息中展示，方便配置。
- 不采用：后台预压缩、回合结束后压缩、向模型注入剩余上下文提示、远程压缩接口（`compact_remote_v2*` 未细读）、95% 可用窗口（Navo 的 90% 比例与 Codex 默认比例一致，但仍受输出预留和安全余量约束）。

### 下一步

F12.2 上下文压力检测与执行接入：在模型请求前接入本 Step 的预算与测量；摘要生成与检查点写入独立安排在 F12.3。

<a name="devlog-f12-2-pressure-integration"></a>

## F12.2 上下文压力检测与执行接入

> 日期：2026-10-17  
> 状态：✅ 已完成；2026-10-18 补齐本机完整验证与历史 PR CI 核对
> 范围：把 F12.1 的预算与测量接入真实 Agent 请求路径，形成独立、可测试的压力触发点；本 Step 不生成摘要、不修改 Session surface。

### 1. 目标与流程

在每次模型请求发送前，用当前请求 envelope 与 Session 已落盘事件测量上下文压力。预算禁用时不触发；低于阈值时保持现有行为；达到阈值时发布内部 `context/pressure` 事件，供 F12.3 的压缩阶段消费。当前 Step 即使检测到压力，也继续发送原请求，因为真正的摘要压缩属于 F12.3。

```text
Build request envelope
        |
        v
Inspect budget + Session history
        |
        +-- disabled --------------------> send request unchanged
        |
        +-- below threshold ------------> send request unchanged
        |
        +-- at / above threshold
                    |
                    v
           emit context/pressure
                    |
                    v
             send request
```

### 2. 改动

- 默认比例阈值已从 80% 调整为 90%，与 Codex 当前公开实现的默认自动压缩比例一致；仍由 `W - O - H` 与显式 `L` 进一步限制。此改动不改变固定安全余量、输出预留或保留尾部比例。

- `src/context/pressure.ts`：新增纯压力判定入口，区分预算禁用、阈值内和超阈值三种结果；超阈值时构造包含 Session、模型路由、用量、阈值、保留预算与估算依据的内部事件。
- `src/agent/request.ts`：在记录并发送请求前，使用同一请求 envelope 与 Session 事件完成测量；超阈值时发布 `context/pressure`。
- `tests/context/pressure.spec.ts`：覆盖阈值内、超阈值、容量缺失与触发事件发布。
- `tests/agent/runtime.spec.ts`：覆盖真实 Agent 请求路径会发布触发事件，且当前 Step 不会因压力检查阻断原请求。
- 不修改 Session 事件 schema、历史投影或持久化格式；这些属于 F12.3。

### 3. Harness 对照与取舍

只读检查 DeepSeek Harness 对应 commit `d743267388641bc76f17c45ce8b4c231aed1d32c` 的 `compaction-basic/src/index.ts`、`region.ts` 与 `config.ts`。Harness 在 `agent/pre-step` 检查压力，并由压缩后端负责选择历史区间与事务写入。Navo 当前采用更窄的分步实现：本 Step 只在 `requestModel` 入口检测并发出内部事件；F12.3 再实现摘要、检查点与失败处理，不在本 Step 提前引入压缩事务。

### 4. 验收状态

- [x] 本机类型检查：Node 24.19.0 执行 package script 对应的 `node node_modules/typescript/bin/tsc --noEmit` 通过。
- [x] 本机完整测试：`node node_modules/vitest/vitest.mjs run --maxWorkers=4`，122 文件、771 项全部通过。
- [x] PR #74 最终 head `cdbd5fd` 的 GitHub CI `verify` 成功，已合入 master（`e32f4c4`）。
- [x] 压力判定与发布测试确认阈值内不触发、超阈值发布事件；请求构建复用同一 envelope。当前集成态已由 F12.3 消费事件对应的压力判定，不能再按本 Step 当时的“超阈值仍直接发原请求”验收。
- [x] 实际结果与边界见 [116](SessionContext.md#devlog-f12-verification)；长程 AutoRun 与真实模型小窗口验收留给 F12.7。

2026-10-18 在 master `4ea4e80` 补齐本机完整验证并只读核对已合并 PR 的最终 head CI，完成本 Step 验证收口；上文主流程保留 F12.2 独立交付时的范围，当前超阈值行为以 F12.3 的压缩与明确失败语义为准。

<a name="devlog-f12-3-compaction"></a>

## F12.3 摘要压缩与 Session 检查点

> 日期：2026-10-17  
> 状态：✅ 已完成；2026-10-18 补齐本机完整验证与历史 PR CI 核对
> 范围：在 F12.2 压力触发后执行本地结构化摘要压缩，使用独立检查点事件替换模型可见历史，保留原始事件日志；不实现 provider 超窗恢复（F12.4）或桌面公共契约（F12.5）。

### 做了什么

- 新增压缩前缀选区、结构化摘要生成和压缩协调模块。
- Session surface 新增独立的 compaction-checkpoint 消息事件；检查点以 surface replace 替换所选前缀，原始用户/助手/工具事件仍保留在日志中。
- 在真实模型请求前等待压缩完成，成功后重建请求并重新测量上下文；最多执行两轮压力压缩。
- 新增选区、工具调用/结果边界、检查点回放、stale selection、压力触发、多次累积压缩和摘要失败不改写历史的离线测试。

### 关键决策

- 摘要使用当前请求路由的模型，不暴露 Agent 工具；历史中的工具调用与结果在辅助摘要请求中转成文本，避免无工具声明时破坏协议合法性。
- 摘要格式覆盖目标与用户约束、事实与证据、决策及理由、进度、错误修正、文件和下一步；重复压缩时显式合并旧检查点。
- 压缩仅选择 surface 头部的可压缩前缀，并同时受近期尾部预算、摘要输入容量和完整工具配对约束。
- 与 F12.0 早期“压缩失败后继续原请求”的默认描述相比，本 Step 采用用户随后确认的 fail-closed 语义：压缩失败不修改 surface；若请求仍超过压力阈值，则以明确失败退出，不盲目发送可能超预算的请求。
- 检查点提交前验证完整 surface snapshot 与 generation；若摘要期间 surface 发生变化，拒绝安装过期摘要。覆盖边界是 surface 顺序中的事件序列引用，不要求数值递增，因为新检查点会以较新的事件序列插入历史头部。
- 摘要请求使用现有模型重试与取消机制，但不追加普通 llm-requested 事件，避免污染 Session Meter 的 usage 锚点。

### 验证与边界

- 已添加静态测试覆盖选区、工具配对、检查点投影、stale selection、压力触发、连续两次压缩、重复检查点回放与摘要失败回退。
- 当前环境未提供本机文件系统与命令执行环境；尚未运行 pnpm typecheck 或完整 pnpm test。PR CI 结果以当前 head 检查为准。
- F12.4 仍需处理重启时未闭合 compaction-started、标记 interrupted 及 provider 确认超窗后的恢复。

### 2026-10-18 验证收口

- 上节保留首次实现时的验收缺口；本次已在 master `4ea4e80` 补齐：Windows / Node 24.19.0，类型检查通过，完整测试 122 文件、771 项通过（62.77 秒）。实际命令与环境调整见 [116](SessionContext.md#devlog-f12-verification)。
- PR #75 最终 head `d5809ec` 的 CI `verify` 成功，已合入 master（`339867d`）。
- 本次核对并运行了压力触发后续接、连续两次累积压缩、工具配对边界、检查点回放、过期选区拒绝、摘要失败保留历史等测试；共用压缩核心的“不收缩时不安装检查点”由 `tests/command/compact.spec.ts` 覆盖。
- F12.4–F12.6 已随后交付；上节所述超窗与重启缺口已由 F12.4 承接，不再作为 F12.3 待办。
- 本次不调用真实模型、不验收正式 Renderer UI；跨多次压缩、超窗及重启的 AutoRun 长程闭环仍由 F12.7 验收。

<a name="devlog-f12-4-overflow-recovery"></a>

## F12.4 超窗恢复与重启对账

> 日期：2026-10-17  
> 状态：✅ 本机完整验证与当前 PR head CI 均通过

### 做了什么

- 新增共享超窗错误判定，将 OpenAI 的 context_length_exceeded 及 Qwen HTTP 400 响应中的明确上下文超限语义归一为 CONTEXT_WINDOW_EXCEEDED；Qwen 只读取最多 16 KiB 错误响应体，普通 HTTP 400 保持原分类。
- 在 Agent 请求链路中拦截尚未向调用方发布内容的超窗终止事件，调用 F12.3 压缩模块执行一次 overflow 强制压缩，确认压缩成功后重建请求并重试一次。
- overflow 模式允许在缺少 contextWindow 配置时尝试恢复，选择器尽量保留安全工具配对并压缩前缀；无有效选区或压缩失败时以明确失败结束。
- 启动恢复阶段先为未闭合的压缩事务追加 compaction-ended: interrupted，再执行现有 Turn 中断收尾，保证事件顺序可回放。
- 新增 OpenAI / Qwen 错误归一、超窗恢复成功 / 无进展，以及持久化恢复顺序测试。

### 关键决策

- 只在超窗错误发生且尚未发布任何模型内容时自动恢复；若流已产生内容，不重放该次模型执行，避免重复内容或不安全的副作用。
- overflow 恢复重试次数固定为一次，不消耗常规模型重试预算；第二次请求再次超窗时由现有失败路径收口。
- Qwen 错误响应采用有界读取并只使用解析后的错误语义做分类，不把原始响应体直接写入错误消息。
- OpenAI 订阅适配器不接受 maxTokens 参数，因此摘要请求对 openai 路由省略该参数，依靠预算限制摘要输入并在安装前验证实际压缩收益。
- 重启对账复用 F10.3 的事务提交和 Turn 收尾流程；已提交 checkpoint 不会被重复应用。

### 坑与发现

- Qwen 适配器此前在解析 HTTP 错误体之前就取消响应，无法根据错误正文区分上下文超限与普通请求错误。
- F12.3 的压缩事务校验原先只允许 trigger: pressure，需要同步扩展事件类型与历史运行时校验，否则 overflow 事务不能安全落盘和回放。
- 在没有把 `C:\Windows\System32` 放在 PATH 最前时，`tests/llm/auth/permissions.spec.ts` 与 `tests/llm/auth/session.spec.ts` 共 12 项失败：Git Bash 的 `/usr/bin/whoami.exe` 遮蔽了 Windows 自带 `whoami.exe`，权限探针拿不到 SID。在 master 上复跑同样失败，属于本机 shell 环境问题，与 F12.4 无关；调整 PATH 后 12 项全部通过。
- 本机验证结果：`pnpm typecheck` 通过；`pnpm test` 在 Git Bash 中先执行 `export PATH="/c/Windows/System32:$PATH"` 后 117 个测试文件、731 项测试全部通过。GitHub Actions 的 `verify` 检查在同一分支 head 通过。

### 下一步

- 合并 F12.4 后，Phase 12 的下一步为 F12.5 压缩与上下文压力公共契约，须等用户确认后再开始。

<a name="devlog-f12-5-manual-compact"></a>

## F12.5 主动压缩命令 `/compact`

> 日期：2026-10-17  
> 状态：✅ 已通过本机完整验证并合入 master；PR [#77](https://github.com/likeWind221/Navo/pull/77) 已 squash 合并，合并提交 3c464f5。Electron 点击级验收未执行，F12.5 不新增 UI。
> 基线：master a911f4b7b4e5f32e8c672072954f40c39417c2b1（F12.4 已合入）。  
> 范围：在现有 Session Compaction 基础上增加 Human 主动压缩入口；不重复实现摘要算法，不开发压缩 UI。

### 1. 目标与边界

F12.1–F12.4 已建立 Context Meter、压力触发压缩、摘要检查点、provider 超窗恢复和重启对账。F12.5 增加 Human 可以提前触发压缩的能力：

- 命令：`/compact`，无参数版本；
- 使用已有 `session.command.v1` 与 CommandService，不新增专用 RPC；
- 主动压缩与 pressure / overflow 共用同一套选区、摘要、检查点安装、历史回放和恢复逻辑；
- 在上下文尚未达到自动阈值时也可以主动压缩；
- 无有效选区、无可用预算或压缩收益不足时安全退出，不改写现有历史；
- 主动压缩不伪造 Agent Turn，也不将 Session 状态临时改成 Node working。

本阶段以 Host / Core 命令能力为主。若现有桌面命令输入链路已经支持 `/compact`，直接复用；不在本阶段开发新的命令输入 UI。完成后 F12.6 负责公共查询/订阅契约，F12.7 负责长程验收。

### 2. 当前代码基础与缺口

已存在且应复用的模块：

- `src/command/service.ts`：命令注册、参数校验、命令生命周期事件与 queued 执行模式；
- `rpc/command.ts`、`src/host/command.ts`、Electron Agent Bridge：已有命令传输链路；
- `src/context/compaction/compact.ts`：选区、摘要、收益检查、checkpoint 安装及 compaction 事务；
- `src/context/compaction/selector.ts`、`src/context/compaction/summarizer.ts`：安全选区与摘要生成；
- `src/session/types.ts`、`src/session/history.ts`：压缩事件结构与历史校验；
- `src/storage/interruption.ts`：启动时将未闭合压缩事务补记为 `interrupted`。

需要补齐的核心能力：

1. `compactSession()` 目前面向 Turn 内调用，`turnId` / `stepId` 及事件校验假设压缩属于某个 Turn。
2. `CommandService` 只拿到 `sessionId` 和命令参数，不天然持有当前 Session 的 model、system prompt 与工具配置。
3. Main、Node 和普通 Agent Session 的执行上下文来源不同，主动压缩必须使用正确的当前上下文，不能复制一套过期或不完整的请求构建逻辑。
4. 主动压缩必须与同 Session 的 Turn 串行，并纳入现有重启事务对账。

### 3. 命令行为契约

#### 3.1 输入与调用

- 注册命令名 `compact`；`/` 前缀由现有桌面命令输入链路处理，CommandService 接收 `name: "compact"`。
- V1 不接受参数；非空参数返回 `invalid-args`。
- 使用现有 `session.command.v1`，通过 `CommandEvent` 回报开始、完成、失败与取消。
- 命令执行模式为 `queued`，复用 AgentRuntime 的 Session 串行队列；不能与同 Session 的 Turn 并发修改 history/surface。

#### 3.2 执行流程

~~~text
Human 输入 /compact
        |
        v
session.command.v1 -> CommandService (queued)
        |
        v
解析 Session 当前执行上下文
(model / system prompt / tool names / request config)
        |
        v
读取当前 surface + Context Meter
        |
        v
检查预算、可压缩前缀与保留尾部
        |
        +---- 无安全选区 / 无可用预算 / 收益不足
        |                    |
        |                    v
        |              不修改 history
        |              返回可理解的 no-op 结果
        |
        v
compactSession(trigger = manual)
        |
        v
started -> checkpoint replace -> ended
        |
        v
返回压缩前后 token 估计与释放量
~~~

#### 3.3 压缩策略

- `trigger` 新增 `manual`。
- Manual 模式不要求当前压力超过阈值；触发条件是 Human 显式请求。
- 仍须使用当前 Session 的模型预算和 `selectCompactablePrefix`，保留近期尾部，不拆分 tool call / result 配对，并遵守摘要请求输入预算。
- 不使用 overflow 的“尽可能压到最大”的选区策略；manual 默认沿用普通压缩的 retain 规则。
- 压缩前后使用同一 Context Meter 口径计算 `beforeTokens` / `afterTokens`，命令结果报告 `reclaimedTokens = max(0, beforeTokens - afterTokens)`。这些数值是测量值/估计值，不应宣称为 tokenizer 精确值。
- 若无足够的历史可压缩、预算不可用、摘要失败或收益不足，保留原 surface。无选区 / 无进展应作为可理解的 no-op 命令结果，而不是伪装成压缩成功。
- 容量与预算均不可用时，不猜测模型窗口，也不强制替换历史；返回明确原因。已有 `autoCompactLimit` 可用时按当前预算逻辑判断是否可执行。

#### 3.4 Session 执行上下文

必须复用项目已有的权威上下文构建方式，不允许手工拼一份近似 prompt：

- **Main Session**：使用当前 Project 状态生成的 Main profile、对应模型配置与工具白名单。
- **Node Session**：使用当前 Node / Project 状态与 `NodeTurnContextBuilder` / Node profile；读取上下文不得为了压缩而调用 `beginWork()`、修改 Node 状态或消费一个 Turn。
- **普通 Agent Session**：使用 Host 为 `agent.turn.v1` 配置的默认 model、system prompt 与工具白名单。
- 建议新增窄接口 `SessionCompactionContextResolver`（名称可按仓库风格调整），统一解析 `sessionId -> { model, systemPrompt, toolNames }`；让 Main / Node 的 profile 仍由各自领域服务拥有，Host 提供普通 Session 的默认配置。
- 请求测量应复用 Agent 的请求构建逻辑或将其提取为共享纯函数；不得从旧 `llm-requested` 事件直接恢复过期的 Project system prompt 作为常规方案。若当前 Session 无法安全解析配置，应失败关闭并说明原因。

#### 3.5 命令输出

- 成功：包含压缩前后 token 测量、释放量及使用的模型（如公共命令摘要长度允许）。
- 无进展：正常完成命令事件，但明确说明“未执行压缩”及原因，不写入压缩事务。
- 失败：走现有 `command-failed` 与 `commandFailure()` 错误映射。
- 取消：传播命令的 AbortSignal；若事务已开始，写入 `compaction-ended: cancelled`，不安装未完成摘要。
- 命令事件本身仍由 CommandService 生成，不把压缩日志事件伪装成聊天消息。

### 4. 事件与重启恢复契约

主动压缩不属于 Agent Turn，因此不创建虚假的 `turn-started` / `turn-ended` 记录。以 `compactionId` 作为压缩事务身份。

#### 4.1 事件结构调整

- `compaction-started.data.trigger` 扩展为 `pressure | overflow | manual`。
- `compaction-started.data.turnId` 改为可选：`pressure` / `overflow` 必须带 `turnId`；`manual` 必须不带 `turnId`。
- `compaction-checkpoint.data.turnId` 与 `compaction-ended.data.turnId` 改为可选，以兼容独立 Session 压缩；manual 不写 `turnId`。
- `compactionId`、选区边界、摘要版本、结束状态及失败详情继续严格校验。既有 pressure / overflow 日志格式不变。
- `CompactSessionInput` 应允许不提供 Turn 标识；若 `stepId` 只用于旧接口但核心逻辑并不使用，应一并移除或改为真正必要的可选字段，避免为 manual 合成标识。

#### 4.2 写入顺序与崩溃恢复

~~~text
compaction-started (trigger=manual, no turnId)
        |
        +--> failure/cancel --> compaction-ended
        |
        +--> checkpoint replace --> compaction-ended
~~~

- 仍遵循 started → checkpoint（成功时）→ ended 的事务顺序。
- 更新 `src/session/history.ts`：pressure / overflow 的 started 仍要求 `turnId`；manual 的 started 不允许 `turnId`；checkpoint / ended 可缺少 `turnId`；旧历史继续可读。
- 更新 `src/storage/interruption.ts`：未闭合 manual 事务在重启后同样补写 `interrupted`；生成补偿事件时，若 `turnId` 缺失必须省略字段，不能写入 `turnId: undefined`，以免违反 JSON 历史校验。
- 恢复仍先补齐压缩事务，再执行既有 Turn 中断收尾。manual 不应因此合成 Turn 收尾或 Node work-ended。
- 若 checkpoint 已提交但 ended 尚未写入，重启后保留已提交 checkpoint，只补 `interrupted` 终态；不得重复应用 replace。

### 5. 推荐实现拆分

| Step | 工作内容 | 重点 |
|---|---|---|
| 1. 上下文解析 | 增加统一的 Session 压缩上下文解析接口，覆盖 Main / Node / 普通 Session | 正确模型、当前 system prompt、工具白名单；不依赖旧请求快照 |
| 2. 压缩核心解耦 | 扩展 `compactSession` 支持 `manual` 且不依赖 Turn 标识 | 复用现有 selector / summarizer / checkpoint，不复制压缩算法 |
| 3. 事件与恢复兼容 | 扩展 trigger、Turn 标识可选规则、历史校验和 interruption repair | 旧日志兼容；manual 无虚构 Turn |
| 4. 注册命令 | 注册 `compact` queued command，解析预算、调用共享压缩服务并返回结果 | 复用 `session.command.v1` 与命令事件链 |
| 5. 测试与文档 | 补充单元、集成、重启测试并更新计划 | 先离线完整验证，再进行本机桌面调用 |

### 6. 验收标准

#### 功能验收

- [x] `/compact` 无参数可通过现有命令链路调用。
- [x] 阈值以下也能触发压缩；压缩成功后下一次 Agent Turn 使用新的 checkpoint surface。
- [x] Main / Node / 普通 Session 均能解析正确执行上下文；不能解析时安全失败。
- [x] 同一 Session 有活跃 Turn 时，压缩不与其并发修改 history。
- [x] no-op、摘要失败、取消、异常均不破坏现有 surface。
- [x] 主动压缩不创建虚假 Turn / Node 状态变化。

#### 数据与恢复验收

- [x] manual 事件的 trigger 与可选 `turnId` 语义通过运行时校验。
- [x] 旧 pressure / overflow 历史仍可读取并可回放。
- [x] 手动压缩事务中断后，重启补写 `interrupted`，已提交 checkpoint 不重复应用。
- [x] 对普通 Session 与 Project Main / Node Session 均有测试。

#### 质量门槛

- [x] 对新增/修改文件执行 typecheck、lint（若仓库配置有）及相关测试。
- [x] `pnpm typecheck`、`pnpm test` 完整通过；Windows Git Bash 如遇 `whoami.exe` PATH 问题，按 F12.4 记录将 `C:\\Windows\\System32` 放在 PATH 前再复测。
- [x] PR #77 当前 head CI 通过并已 squash 合入 master（3c464f5）。
- [x] 通过现有 Host 命令入口验证 /compact 成功与 no-op 两条路径；未启动 Electron 界面做点击级验收，该项不属于本阶段 UI 范围。
- [x] 更新 F12.5 记录、`backend-plan.md` 与文档索引；记录测试数量、提交 SHA 与剩余问题。

### 7. 不在本阶段做

- 不开发新的 slash-command UI，不新增专用 RPC。
- 不增加独立摘要模型配置、手动保留比例参数或 `/compact <target>` 参数。
- 不实现工具结果剪枝、图片 offload、RAG、跨 Session 检索或可召回压缩。
- 不改写 Context Meter、摘要算法或 overflow 恢复策略；只做支持 manual 所必需的最小解耦。
- 不把 F12.6 公共上下文查询/事件订阅或 F12.7 长程 AutoRun 验收提前混入本阶段。

### 8. 本阶段完成时需要交付

1. `/compact` 的可用实现及完整测试。
2. 事件兼容与重启恢复回归测试。
3. 本机桌面调用证据和 no-op / failure 现场。
4. 本文件状态、`backend-plan.md`、`_docs/index.md` 的同步更新。
5. PR 链接、最新 head CI 状态、完整测试数量和已知限制。

### 9. 实现记录（2026-10-17）

#### 做了什么

- 新增 `SessionContextResolver`（`src/command/context.ts`）：按 Session 绑定解析执行上下文。Main 与 Node 分别由 `MainSessionService.resolveContext`、`NodeSessionService.resolveContext` 使用当前 Project / Node 状态和既有 profile 生成；普通 Session 使用 Host 注入的 `agent` 配置；无法解析时命令失败关闭。
- 从 Agent 请求链路提取 `createGenerateRequest`（`src/agent/request.ts`），让 Turn 与独立压缩共享同一套 model / system prompt / tools 与历史投影口径。
- `compactSession` 新增 `manual` trigger、可选 `turnId`，移除未使用的 `stepId`；`no-progress` 返回 `budget-disabled` 或 `no-safe-selection` 原因；manual 沿用普通保留比例，不使用 overflow 的零保留策略。
- 事件类型与历史校验：manual 的 `compaction-started` 不允许 `turnId`，pressure / overflow 仍必须带；checkpoint / ended 的 `turnId` 可选；manual 场景缺省时直接省略字段而不是写入 `undefined`。
- `src/storage/interruption.ts` 按同一规则补写未闭合 manual 事务的 `interrupted` 终态；恢复只追加 ended，不重复应用已提交 checkpoint。
- 新增 `src/command/compact.ts`，注册无参数 `compact` queued 命令，复用 CommandService、`session.command.v1` 和共享压缩核心：成功报告前后测量、释放量与模型；无选区 / 无预算 / 收益不足明确说明未执行；摘要失败走 `command-failed`；取消传播 AbortSignal。
- `src/app.ts` 装配 resolver 与命令；`src/host/main.ts` 把 `config.agent` 传入应用，保证普通 Agent Session 与 `agent.turn.v1` 使用同一配置。

#### 测试结果

- `pnpm typecheck` 通过。
- `pnpm test` 在 Git Bash 中前置 `/c/Windows/System32` 后：118 个测试文件、748 项测试全部通过。
- 新增 `tests/command/compact.spec.ts`（12 项）：阈值以下成功并验证下一次 Turn 使用 checkpoint、保留近期尾部、无安全选区、容量不可用、收益不足、摘要失败、取消、同 Session Turn 排队、参数拒绝、无上下文失败、Main / Node 上下文解析、Host 命令入口成功与 no-op。
- `tests/session/history.spec.ts` 新增 manual 事务校验、Turn 标识约束与旧 pressure / overflow 兼容。
- `tests/storage/database.spec.ts` 新增 manual 未闭合事务与“checkpoint 已提交但 ended 缺失”的重启对账。
- 实现提交：`1f8e313`（`F12.5: add manual /compact command`）。
- PR：[#77](https://github.com/likeWind221/Navo/pull/77) 已 squash 合入 master，合并提交 3c464f5；当前 master head 即为 F12.5 合入后的代码基线。

#### 坑与发现

- 独立命令的 Service Context 必须显式注入 `tools` 和 `llm`，否则请求构建与摘要请求会因 Cordis 注入边界失败。
- Main / Node profile 的工具白名单必须与已注册工具一致；`ToolService` 对未知白名单项显式报错，压缩因此同样失败关闭，而不是静默忽略。
- `NodeSessionService.resolveContext` 只读取 Node 快照并复用既有 `NodeTurnContextBuilder`，不调用 `beginWork()`；测试断言 Node 事件数与状态均未变化。
- 桌面入口验证：本机通过 `createSessionCommandHandler`（`session.command.v1` 的 Host 处理入口）执行了成功与 no-op 两条路径；未启动 Electron 界面做点击级验收。

#### 剩余问题

- F12.6 才提供公共查询 / 订阅契约；当前压缩结果只通过 CommandEvent 摘要返回。
- Electron 点击级命令验收不在本 Step，前端无需新增命令白名单即可复用现有输入链路。
- F12.3 记录中的本机完整验证跟踪项仍在；本次已用同环境全量测试验证当前分支，但未改写其历史结论。

下一步：进入 F12.6 压缩与上下文压力公共契约，设计见 [115](SessionContext.md#devlog-f12-6-public-context-contract)。

<a name="devlog-f12-6-public-context-contract"></a>

## F12.6 压缩与上下文压力公共契约

> 日期：2026-10-17  
> 状态：✅ 生产实现完成，本机五条验证与 Electron Bridge 实际调用验收通过；PR [#78](https://github.com/likeWind221/Navo/pull/78) head CI 通过并已 squash 合入 master（3bf5e10）。  
> 基线：master 3c464f5c54abb80829f2f34b41e35dbcf084b09d（F12.5 已合入）。  
> 范围：Host / RPC / Electron Bridge 的稳定公共接口；不开发上下文 UI，不修改压缩算法。

### 1. 目标与边界

F12.1–F12.5 已具备 Context Meter、自动压力压缩、摘要检查点、超窗恢复、事务重启对账与 Human 主动 /compact。目前调用方能通过命令摘要知道一次手动压缩的结果，但不能稳定地查询任意 Session 当前上下文状态、持续观察压缩生命周期，也不能通过公共历史接口明确识别摘要检查点。

F12.6 将这些内部能力收敛为三个版本化接口：

1. session.context.v1：读取一次当前 Session 的上下文快照。
2. session.context.follow.v1：订阅上下文变化和压缩生命周期事件。
3. session.history.v1：分页读取当前有效历史，并将摘要检查点标记为独立类型。

核心原则：

- 公共契约复用现有请求构建、上下文测量、预算计算和 Session surface；不复制一套计算逻辑。
- 查询和订阅只观察状态，不主动调用模型、不触发压缩、不修改历史。
- 历史接口返回当前模型可见的有效历史，而非完整内部事件日志。
- Electron Bridge 只暴露经过校验的 DTO 和明确的取消能力；Renderer 不得依赖 src/**、Cordis Context 或内部 Store。
- 本 Step 不实现上下文用量面板、压缩动画或其他 UI；前端页面继续按 frontend-plan.md 单独规划。

### 2. 主流程

~~~text
Caller / Desktop
      |
      +---- session.context.v1 ---------> Context Snapshot
      |
      +---- session.context.follow.v1 --> Initial Snapshot
      |                                      |
      |                                      v
      |                              Session Event Observer
      |                               /                \
      |                              v                  v
      |                       Context Update       Compaction Event
      |                              \                  /
      |                               v                v
      |                              Desktop Bridge
      |
      +---- session.history.v1 -------> Effective History Page
                                           |
                                           v
                               Message / Summary Checkpoint
~~~

新增 / 修改区段：RPC DTO 与 validator、Host 查询和订阅处理、Electron IPC / preload / shared API 与验证。复用区段：SessionStore、SessionContextResolver、createGenerateRequest、measureContext、resolveContextBudget、现有 Stream RPC、Electron Host 生命周期和 Session 压缩事务。

### 3. 当前代码基础

- src/session/store.ts：getEvents()、getSurfaceSnapshot() 与 deriveMessages() 是历史日志、有效 surface 和模型可见消息的权威来源；session/event 在事件提交后发布。
- src/session/surface.ts：compaction-checkpoint 通过 surfaceOp: replace 替换被压缩前缀，generation 在 replace 时递增。
- src/context/meter.ts、src/context/budget.ts、src/context/pressure.ts：已有上下文测量、预算解析和压力判定。
- src/agent/request.ts：createGenerateRequest() 构造与真实请求相同的模型、消息、工具和采样参数；查询只能构造请求，不得调用 LLM。
- src/command/context.ts：F12.5 引入的 SessionContextResolver 能解析 Main / Node / 普通 Session 当前模型上下文。F12.6 应复用它，不得另写近似版本；若模块归属妨碍复用，可做不改变行为的最小移动 / 提取，使它成为 Session 级能力。
- src/host/project/follow.ts、src/host/project.ts：可参考当前 Stream RPC、StreamEventQueue、初始快照、取消和资源清理模式。
- frontend/electron/ipc/session.ts、frontend/electron/preload/agent.ts：已有 Agent / Command IPC 模式；F12.6 应新增独立 Session Context 通道，不把查询与订阅塞进现有 Agent Turn 事件语义。

### 4. 公共 API 契约

#### 4.1 session.context.v1

输入：

~~~ts
interface SessionContextInputV1 {
  readonly sessionId: string;
}
~~~

输出：

~~~ts
interface SessionContextSnapshotV1 {
  readonly sessionId: string;
  readonly eventSequence: number;
  readonly surfaceGeneration: number;
  readonly measuredAt: string;
  readonly measurement: {
    readonly usedTokens: number;
    readonly estimatedRequestTokens: number;
    readonly basis: "usage" | "estimate";
  };
  readonly budget:
    | {
        readonly kind: "enabled";
        readonly contextWindow?: number;
        readonly reservedOutputTokens: number;
        readonly thresholdTokens: number;
        readonly retainTokens: number;
        readonly exceeded: boolean;
      }
    | {
        readonly kind: "disabled";
        readonly reason: "missing-capacity" | "no-pressure-budget";
      };
}
~~~

语义与约束：

- eventSequence 是本次快照已包含的 Session 事件日志高水位；空历史为 0。
- surfaceGeneration 来自 SessionStore.getSurfaceSnapshot()。追加消息不改变它，历史前缀被检查点替换时递增。
- measurement 使用现有 createGenerateRequest() 和 measureContext()；basis 保留 Meter 的真实口径。数值是现有 Meter 的测量 / 估算，不承诺精确 tokenizer 计数。
- budget.kind === "disabled" 不代表测量不可用；它表示自动压缩预算无法启用。不要在公共 API 再实现 90% 阈值或保留预算公式。
- contextWindow 可能缺失：现有配置允许仅设置 autoCompactLimit 的预算模式。
- measuredAt 使用 ISO 时间戳。DTO 不返回 system prompt、工具 schema、密钥或原始内部事件。
- 该接口是只读查询：不调用 LLM、不 append 事件、不启动 Turn、不触发压缩。

#### 4.2 session.context.follow.v1

输入：

~~~ts
interface SessionContextFollowInputV1 {
  readonly sessionId: string;
}
~~~

输出为 Stream RPC 多帧联合类型，必须严格校验：

~~~ts
type SessionContextFollowEventV1 =
  | {
      readonly type: "snapshot";
      readonly snapshot: SessionContextSnapshotV1;
    }
  | {
      readonly type: "context-updated";
      readonly snapshot: SessionContextSnapshotV1;
    }
  | {
      readonly type: "compaction-event";
      readonly event: SessionCompactionEventV1;
    };
~~~

SessionCompactionEventV1 使用公开 DTO，而不是直接透传 SessionEvent：

~~~ts
type SessionCompactionEventV1 =
  | {
      readonly kind: "started";
      readonly sessionId: string;
      readonly sequence: number;
      readonly timestamp: string;
      readonly compactionId: string;
      readonly trigger: "pressure" | "overflow" | "manual";
      readonly coveredStart: number;
      readonly coveredEnd: number;
      readonly turnId?: string;
    }
  | {
      readonly kind: "checkpoint";
      readonly sessionId: string;
      readonly sequence: number;
      readonly timestamp: string;
      readonly compactionId: string;
      readonly coveredStart: number;
      readonly coveredEnd: number;
      readonly summaryVersion: 1;
      readonly surfaceGeneration: number;
    }
  | {
      readonly kind: "ended";
      readonly sessionId: string;
      readonly sequence: number;
      readonly timestamp: string;
      readonly compactionId: string;
      readonly status: "completed" | "failed" | "cancelled" | "interrupted";
      readonly beforeTokens?: number;
      readonly afterTokens?: number;
      readonly summaryTokens?: number;
      readonly provider?: string;
      readonly model?: string;
      readonly failure?: { readonly code: string; readonly message: string };
    };
~~~

订阅语义：

1. Host 先注册 session/event 监听，再读取初始快照；首帧必须是 snapshot，确保调用方无需在“先查再订阅”的窗口中承担漏事件风险。
2. 订阅只处理输入中的 sessionId。事件按 Session sequence 排序、去重；内部先处理完整连续事件序列，再发出对应状态快照，避免 Cordis 异步观察造成重复或乱序。首帧 snapshot 的 eventSequence 是订阅线性化点：该高水位以内的事件视为初始基线，不回放；若订阅恰在压缩中途建立，后续可能只收到 checkpoint / ended，调用方不得假设每个 ended 都配有当前订阅内的 started。
3. 用户消息、带内容的 Assistant 消息、工具结果和检查点改变模型可见 surface 后，发送 context-updated。压缩 started / checkpoint / ended 均发送 compaction-event；checkpoint 同时触发新的上下文快照。
4. compaction-event 不携带摘要正文或原始 SessionEvent。摘要正文只通过 session.history.v1 的检查点条目读取。
5. 订阅基线 eventSequence 之前的事件忽略；取消、RPC stream abort、Renderer 销毁或 Host 关闭时必须移除监听并结束队列。
6. 订阅仅跟随 Session 事件。若 Project / Profile 的模型配置在没有 Session 事件时被外部修改，调用方应重新查询；本 Step 不新增 Project 配置观察系统。
7. 首帧缺失时输出校验失败。运行时无法重新构建上下文时按 RPC 错误终止该订阅，不静默返回伪造的空快照。

#### 4.3 session.history.v1

输入：

~~~ts
interface SessionHistoryInputV1 {
  readonly sessionId: string;
  readonly limit: number;
  readonly cursor?: {
    readonly surfaceGeneration: number;
    readonly offset: number;
  };
}
~~~

输出：

~~~ts
type SessionHistoryEntryV1 =
  | {
      readonly kind: "message";
      readonly sequence: number;
      readonly timestamp: string;
      readonly message: SessionHistoryMessageV1;
    }
  | {
      readonly kind: "summary-checkpoint";
      readonly sequence: number;
      readonly timestamp: string;
      readonly message: SessionHistoryMessageV1;
      readonly compactionId: string;
      readonly coveredStart: number;
      readonly coveredEnd: number;
      readonly summaryVersion: 1;
    };

interface SessionHistoryV1 {
  readonly sessionId: string;
  readonly surfaceGeneration: number;
  readonly entries: readonly SessionHistoryEntryV1[];
  readonly nextCursor: {
    readonly surfaceGeneration: number;
    readonly offset: number;
  } | null;
}
~~~

其中 SessionHistoryMessageV1 复用现有 RPC 已公开的消息 / 内容块结构，不得从 src/llm/** 暴露私有类型。输入 limit 为 1..50 的安全整数；cursor.offset 为非负安全整数。

历史语义：

- 只返回 SessionStore.getSurfaceSnapshot() 当前有效 surface 中实际贡献给模型上下文的消息；不返回完整事件日志，也不返回已被后续压缩检查点替换的旧消息。
- 普通 user / assistant / tool-result 内容使用 kind: "message"；compaction-checkpoint 使用 kind: "summary-checkpoint"，附带压缩事务 ID、覆盖范围和摘要版本。不得把检查点伪装成 Human 的普通 user message。
- sequence 是该条记录在 Session 事件日志中的原始序号，不是页内索引。
- 第一页不传 cursor，视为当前 surfaceGeneration 下的 offset 0。后续请求必须带回 nextCursor。
- 若 cursor 的 surfaceGeneration 与当前 surface 不同，返回明确的 history-changed RPC failure，并提供当前 generation（若现有 failure envelope 支持 details）；调用方重新从第一页读取。禁止悄悄把旧 offset 应用到新历史。
- 普通消息追加不改变 generation，现有 cursor 仍有效；压缩 replace 改变 generation，旧 cursor 失效。查询结果不修改历史。
- nextCursor === null 表示该次读取时没有更多条目；后续新增消息由调用方重新查询或通过 follow 得知。

### 5. 错误、取消与兼容性

- 复用当前 RpcMethod、RpcError、Stream RPC 和严格 exactKeys 风格的输入 / 输出验证；不新建并行协议栈。
- 非法输入使用现有 invalid-frame / 输入校验语义；上下文无法解析使用稳定的 session-context-unavailable 错误；旧 history cursor 失效使用 history-changed；Host 关闭 / Bridge 关闭沿用既有 host-unavailable / bridge-closed 语义。
- 不将异常 message 原样转换为模型上下文或静默吞掉；对外 failure message 有界，内部日志可保留诊断信息但不得泄露密钥或工具 schema。
- Stream 取消是正常的生命周期结束：触发 AbortSignal、清理事件监听和活动订阅；不得影响同 Session 的 Agent Turn 或命令。
- 现有 Session 日志与压缩事务 schema 不变；F12.6 只是公开投影层。旧 pressure / overflow / manual 事件继续可读。
- 所有 DTO 均在边界处验证；前端不得将 unknown 强转为信任的类型。

### 6. 文件职责与实施拆分

#### Step A：RPC 公共契约

- 新增 rpc/session.ts：三个 RpcMethod、公共类型与 output validator 入口。
- 新增 rpc/session/validation.ts：严格校验 Session ID、预算联合类型、事件联合类型、分页游标和历史条目。
- 更新 rpc/index.ts 导出。
- 复用现有公开 Message DTO；不得让 Renderer 导入后端 src/**。

#### Step B：Host 查询与实时订阅

- 新增 src/host/session.ts，并按项目习惯拆出 src/host/session/ 辅助模块（如果确有必要）。
- 在 src/host/main.ts 注册三个方法。
- 上下文快照使用 SessionContextResolver、createGenerateRequest、measureContext、resolveContextBudget；不调用模型。
- 历史查询从 getSurfaceSnapshot() 读取当前 surface，再根据对应事件映射成公开 DTO。
- follow 参考 src/host/project/follow.ts，实现初始快照、按 Session 过滤、序号去重 / 排序、事件队列和 abort 清理。不要透传内部事件或摘要正文。

#### Step C：Electron Bridge（串行交接，不并行改共享契约）

- 新增 frontend/shared/session.ts、frontend/shared/session/channels.ts 与 frontend/shared/session/validation.ts：公开 Desktop API、IPC 通道、成功 / 失败结果和事件校验。
- 新增 frontend/electron/ipc/session-context.ts（可按现有目录风格拆 controller）：转发 unary 查询、维护 owner-bound follow 订阅、取消单个订阅，并在 WebContents 销毁时清理。
- 新增 frontend/electron/preload/session.ts：仅暴露受校验的 getContext、getHistory、startContextFollow、cancelContextFollow 和 onContextEvent；不暴露原始 IPC。
- 更新 frontend/electron/main.ts 与 frontend/electron/preload.ts 完成注册和暴露。
- 共享契约与 Host/RPC 改动必须串行确认；不要让前后端 Agent 并行编辑共享协议文件。frontend-plan.md 只记录依赖和前端验收边界，不复制后端实施细节。

#### Step D：测试与记录

- RPC：每个输入 / 输出 DTO 的合法与非法形状、未知字段、错误游标、空历史、超出 limit 与错误 frame。
- Host：快照和真实请求使用同一测量口径；预算 disabled 分支；有效历史 checkpoint 映射；普通消息追加后 cursor 稳定；压缩 replace 后 cursor 失效。
- follow：首帧必须是快照；只收目标 Session；压缩 started / checkpoint / ended 均能观察；事件序号乱序时输出稳定；重复事件去重；AbortSignal 后不再收到事件且监听器释放。
- Electron Bridge：IPC 输入和输出校验、Host 关闭、非法输出、start/cancel、不同 WebContents 隔离、窗口销毁取消。
- 完成实际 Electron Bridge 调用验收；本 Step 不要求 UI 页面或点击级上下文面板验收。

### 7. 验收标准

- [x] session.context.v1 返回真实 Session 当前上下文快照，预算字段与现有预算计算一致。
- [x] 查询不会调用 LLM、写 Session 事件、启动 Turn 或触发压缩。
- [x] session.context.follow.v1 首帧是快照；上下文更新和压缩生命周期事件按序到达，不重复、不跨 Session 泄露；取消后监听器释放。
- [x] session.history.v1 返回当前有效 surface，检查点为独立类型，消息顺序和原始 event sequence 正确。
- [x] 追加消息不会使 cursor 无故失效；压缩替换会使旧 generation cursor 返回 history-changed。
- [x] 所有 RPC 与 Electron IPC DTO 有严格运行时校验和稳定错误映射。
- [x] 前端不导入 src/**，不直接接触 Cordis Context / SessionStore / 原始 IPC。
- [x] pnpm typecheck、pnpm test、pnpm --dir frontend typecheck、pnpm --dir frontend test、pnpm --dir frontend build 全部通过。
- [x] 完成 Electron Bridge 的真实调用验收；记录调用输入、输出摘要、取消 / 错误路径与环境。
- [x] 更新本记录、backend-plan.md、frontend-plan.md 和 _docs/index.md；本机验证与当前 PR head CI 均通过后再 squash 合并。
- [x] F12.6 不实现上下文 UI、不改压缩策略、不做 F12.7 长程 AutoRun 验收，也不引入 RAG。

### 8. 本地 Agent 接手要求

- 先阅读 AGENTS.md、_docs/backend-plan.md、_docs/frontend-plan.md、本文件以及 src/session/store.ts、src/context/meter.ts、src/context/budget.ts、src/agent/request.ts、src/host/project/follow.ts。
- 当前工作分支应从 F12.5 合并后的 master 建立；当前设计分支 f12-6-public-context-contract-design 已基于 3c464f5，可以在该 Step 分支继续实施，不要直接修改 master。
- 先实现并验证 RPC / Host 部分，再按前端文件所有权串行完成 Electron Bridge；不得并行编辑共享契约。
- 生产代码改动前再次核对当前 git status 和分支 head；不覆盖用户已有未提交改动。
- 本地完整验证后更新本记录的实现结果、测试数、提交 SHA、PR 与 CI 状态；不要提前把状态标成完成。
- F12.6 收口后才进入 F12.7；F12.3 的本机完整验证跟踪项仍保留，不得在本阶段顺手重写历史结论。

### 9. 设计确认记录

2026-10-17 用户确认采用三个公共接口及上述职责划分。设计记录提交后，等待本地 Agent 按本文件实现；当前文档提交不代表生产代码已实现或验收通过。

### 10. 实现记录（2026-10-18）

#### 做了什么

- **RPC 公共契约**（`rpc/session.ts`、`rpc/session/validation.ts`）：新增 `session.context.v1`、`session.context.follow.v1`、`session.history.v1` 三个 `RpcMethod` 与公共 DTO；所有输入 / 输出使用 exact-keys 风格严格校验，包括可选字段、预算联合类型、压缩事件联合类型、分页游标、消息内容块递归结构；`rpc/index.ts` 导出新契约。
- **Host 快照**（`src/host/session/snapshot.ts`）：复用 `SessionContextResolver`、`createGenerateRequest`、`measureContext`、`resolveContextBudget` 与 `SessionStore.getSurfaceSnapshot()`。查询只构造请求并测量，不调用模型、不写事件、不启动 Turn；预算禁用只影响 `budget`，不影响 `measurement`。
- **Host 历史**（`src/host/session/history.ts`）：只读取当前 surface 中实际贡献给模型上下文的条目；普通消息映射为 `message`，`compaction-checkpoint` 映射为独立的 `summary-checkpoint` 并附带事务 ID、覆盖范围和摘要版本；分页使用 `surfaceGeneration + offset`，generation 不一致返回 `history-changed`，`details.surfaceGeneration` 携带当前代。
- **Host 订阅**（`src/host/session/follow.ts`）：先注册 `session/event` 监听，再生成初始快照；首帧固定为 `snapshot`，其 `eventSequence` 是线性化高水位，基线内事件不回放。后续通知不信任投递顺序，而是按 Session 日志序号读取并处理未消费事件，因此天然去重、稳定排序；只处理目标 Session。用户消息、带内容的 Assistant 消息、工具结果与检查点触发 `context-updated`；压缩 started / checkpoint / ended 投影为不含摘要正文的 `compaction-event`；取消、RPC abort、Host 关闭与桥关闭都会移除监听并结束队列。
- **Host 注册与错误映射**（`src/host/session.ts`、`src/host/session/failure.ts`）：在真实 Host 与 Mock Host 注册三个方法；上下文无法解析映射为 `session-context-unavailable`，历史代变化映射为 `history-changed`，其他意外错误映射为 `internal`，不把内部异常正文透传为公共错误。
- **Electron 共享契约**（`frontend/shared/session.ts`、`frontend/shared/session/channels.ts`、`frontend/shared/session/validation.ts`）：定义 `desktop.session` 的 getContext / getHistory / startContextFollow / cancelContextFollow / onContextEvent、IPC 通道、成功 / 失败结果、订阅 ID 与事件校验；失败对象可携带 JSON `details`，用于透传 `history-changed` 的当前 generation。
- **Electron 主进程与控制权**（`frontend/electron/ipc/session-context.ts`）：unary 查询经过输入与输出双重校验；follow 订阅按 WebContents owner 绑定，返回随机订阅 ID，支持单订阅取消、窗口销毁 `cancelOwner` 与 bridge `dispose`；Host 意外结束或帧非法投影为 `context-follow-error`，不向 Renderer 暴露原始 IPC。
- **Preload**（`frontend/electron/preload/session.ts`、`frontend/electron/preload.ts`）：仅暴露 `window.desktop.session` 的五个方法；所有 Host 返回值与推送事件在 preload 再校验一次，原始 IPC 通道不外泄；`frontend/src/env.d.ts` 同步 Renderer 类型。
- **验收工具**（`scripts/host/mock.ts`、`frontend/scripts/qa/session.ts`、`frontend/electron.vite.config.ts`、`frontend/package.json`）：Mock Host 新增 `session-context` 模式，提供可压缩的 Mock 模型容量与脚本化响应；新增 `pnpm --dir frontend qa:session-context` Electron 验收入口，真实经过构建后的 preload、IPC 注册与 Mock Kernel Host。

#### 关键不变量

- 快照与真实请求共用同一 `createGenerateRequest` / `measureContext` 口径；只读查询不产生任何 Session 事件，也不消耗模型脚本。
- 历史只投影当前 surface；`sequence` 是原始事件序号，不保证跨检查点单调（检查点事件序号通常大于其后的保留尾部）。
- `eventSequence` 是完整 Session 事件日志高水位，不是消息条数；`surfaceGeneration` 只在前缀替换（检查点）时递增。
- follow 基线以内事件不回放；压缩中途订阅可能只收到 checkpoint / ended，调用方不得假设每个 ended 都有本订阅内的 started。
- 公共历史消息 DTO 不包含 provider replay 数据；它投影模型可见内容块，避免从 `src/llm/**` 暴露私有类型或原始 provider 载荷。
- `rpc/session/validation.ts` 超过 300 行仍保留为单一边界模块：三个 DTO 共享同一组 shape / 原始类型校验助手，拆分会复制助手或制造无语义转发层；该保留理由按仓库治理要求记录于此。

#### 测试与验收结果

- `pnpm typecheck`：通过。
- `PATH="/c/Windows/System32:$PATH" pnpm test`：122 个测试文件、771 项测试全部通过（F12.5 基数为 118 / 748；新增 4 个文件、23 项）。
- `pnpm --dir frontend typecheck`：通过。
- `pnpm --dir frontend test`：25 个测试文件、153 项测试全部通过。
- `pnpm --dir frontend build`：通过。
- Electron Bridge 实际调用验收：`NAVO_QA_OUTPUT=frontend/qa-output/f12-6-session-context pnpm --dir frontend qa:session-context` 通过。证据 `result.json` 覆盖：
  - 8 个真实 v2 Turn 后 `getContext`：`eventSequence=56`、`surfaceGeneration=0`、`usedTokens=3144`、预算 `thresholdTokens=8000`、`retainTokens=1600`、`exceeded=false`；
  - 空 `sessionId` 返回 `invalid-input`；
  - `getHistory` 首两页游标为 `{surfaceGeneration:0, offset:3}`，第二页从首页末条之后继续；
  - follow 首帧 snapshot；另一 Session 只收到自己的 snapshot；目标 Session 的 Turn 只向本订阅发送 `context-updated`；
  - `/compact` 后按序收到 `started → checkpoint(generation=1) → context-updated → ended(completed)`；
  - 旧游标返回 `history-changed`，`details.surfaceGeneration=1`；
  - 新历史首条为 `summary-checkpoint`，压缩后 `usedTokens` 从 3144 降至 2026；
  - 取消订阅后继续产生 Turn，订阅事件数保持 7 → 7，不再投递；
  - 环境：Electron 44.2.0、Node 24.20.0。
- 实现提交：`a2481ccd369565e41ff6f5b72ddc7afd673cfe4d`（`F12.6: add public Session context contract`）。
- PR：[#78](https://github.com/likeWind221/Navo/pull/78) 已 squash 合入 master（合并提交 `3bf5e10`）；最终 head `49bb073` CI 通过（run 39089768962，`pnpm typecheck` 与 `pnpm test` 均成功）。

#### 坑与发现

- 现有 RPC 没有通用公共消息 DTO；F12.6 在 `rpc/session.ts` 定义了 `SessionHistoryMessageV1` / `SessionHistoryContentV1`，只投影内容块并有意省略 replay。
- `session/event` 通过 Cordis `parallel` 异步发布，不能假设监听器按 sequence 顺序被调用；实现选择“通知只作为唤醒信号，按已提交日志消费”，因此乱序或重复通知不会造成乱序或重复帧。
- 同一次同步批量提交多个消息时，逐事件快照会看到相同最终状态；实现用 `eventSequence + generation + measurement` 去重，只发一个有意义的 `context-updated`。
- Mock Host 的 `agent.turn.v1` 是纯传输 mock，不写 SessionStore；验收改用 `agent.turn.v2` 走真实运行时。`session-context` 模式只为验收提供容量与脚本响应，不改变生产路径。
- Electron 退出时 `userData` 内的 SQLite 观察文件仍被进程持有，清理仅删除 Mock Host 的 home，保留临时 `electron/` 目录；验收证据写入仓库 `frontend/qa-output/`。

#### 剩余问题

- 本 Step 只提供 API，不开发上下文用量面板、压缩动画或其他 UI；前端正式页面仍未消费 `window.desktop.session`。
- F12.7 后续已执行：离线通过、真实完成链路因 BUG-014 失败，见 [117](SessionContext.md#devlog-f12-7-acceptance)。2026-10-18 已补齐 F12.2 / F12.3 本机完整验证与历史 PR CI 核对，跟踪项已收口，见 [116](SessionContext.md#devlog-f12-verification)；前文实施过程中的跟踪说明保留为历史记录。
- 公共历史消息暂不暴露 replay；如果未来 Renderer 需要重放 provider 原生载荷，需要单独设计安全投影，不在本 Step 擅自扩展。

<a name="devlog-f12-verification"></a>

## F12.0–F12.6 验证与状态收口

> 日期：2026-10-18
> 状态：✅ F12.0–F12.6 已完成；F12.7 等待步骤确认

### 做了什么

- 用户授权补齐 F12.7 之前的验证；本次为唯一共享文档写入者，只修改计划、既有记录和索引，不修改生产代码或测试。
- 在 master `4ea4e80` 执行类型检查与完整后端测试，核对 F12.2 / F12.3 已合并 PR 的最终 head CI，关闭历史本机验证跟踪项。
- 将 F12.2、F12.3 标为完成，F12.0–F12.6 全部收口；F12.7 保持未开始，正式 Renderer UI 状态不变。

### 关键决策

- F12.2 原文的“越线只发事件后继续原请求”是独立交付时的阶段行为。当前 F12.3 已接入：越线先压缩、重测，无法压缩时明确失败；不为了匹配旧文档回退当前行为。
- 复用既有测试，不新增镜像测试。压力阈值与容量禁用见 `tests/context/pressure.spec.ts`、`budget.spec.ts`；真实运行时高压无有效选区失败见 `tests/agent/runtime.spec.ts`；压缩续接、两次累积压缩、回放与摘要失败见 `tests/context/compaction-runtime.spec.ts`；工具配对、检查点及过期选区见 `tests/context/compaction.spec.ts`；共用压缩核心不收缩与取消见 `tests/command/compact.spec.ts`。

### 验证结果与边界

环境：Windows PowerShell、Node 24.19.0。将 bundled Node 目录及 Windows System32 前置到 PATH，直接执行 package scripts 对应的本地入口：

```text
node node_modules/typescript/bin/tsc --noEmit
node node_modules/vitest/vitest.mjs run --maxWorkers=4
```

- 类型检查通过；完整测试 122 文件、771 项全部通过，62.77 秒。
- [PR #74](https://github.com/likeWind221/Navo/pull/74)：最终 head `cdbd5fd99d1ae5fff20bc525af365c9ff3b1ead7`，CI `verify` 成功，合并提交 `e32f4c4`。
- [PR #75](https://github.com/likeWind221/Navo/pull/75)：最终 head `d5809ec91aacc1e5267bcaec239f9c667e1a6065`，CI `verify` 成功，合并提交 `339867d`。
- F12.6 已有后端 771 测试、前端 153 测试、build 与 Electron Bridge 实际调用验收，以及 PR #78 head CI 通过证据，见 [115](SessionContext.md#devlog-f12-6-public-context-contract)；本次无前端改动，不重复运行。
- 本次验证当前集成态，不声称回到每个历史提交复跑。未调用真实模型、未运行 F12.7 长程综合场景，也未验收正式页面 UI。

### 坑与发现

- 当前 PATH 无 `claude` 可执行程序，无法按分工调用 Claude Code；本次由 Codex 执行验证与文档收口。
- 首轮 `pnpm` 使用默认 Node 22.23.1，低于仓库要求；类型检查通过后测试被主动结束，不计作完整验收。正式结果来自上述 Node 24 命令。
- 使用 4 个 worker，避免当前 Windows 环境的过度并发；未修改测试断言、超时或依赖。

### 下一步

F12.7：证明 AutoRun Project 跨多次压缩、超窗恢复及重启后仍可完成；离线场景与真实模型小窗口均需验收，记录压缩次数、释放量和失败现场。先按步骤规则说明范围并等待确认，再创建该 Step 的分支、测试、脚本与开发记录；本次不提前创建 F12.7 文件。

<a name="devlog-f12-7-acceptance"></a>

## F12.7 长程压缩验收

> 日期：2026-10-18
> 状态：✅ 本机 130 文件 / 793 项、类型检查与代码 CI 通过；18:24 授权真实复验 28 请求 / 3 次压缩、暂停交接 / 重启及两 Node / Main 完整完成，详见 [121](BugInvestigations.md#bugfix-bug-017-review-evidence)；最终 PR head CI 已通过并合入 master（PR #79）。

### 做了什么

- Codex 负责验收设计、结果审核、共享文档与 PR 收口；两次独立 Claude Code CLI 会话分别实现离线集成测试和真实模型验收脚本，写入范围互斥。
- 不修改生产逻辑、桌面 UI、公共 RPC 或依赖；若发现生产缺陷，另按 Bug 流程处理，不弱化断言。
- Claude Code 已交付离线场景与真实脚本，经 Codex 审核修正请求分类、事务现场、重启比较与证据计数；初期真实失败现场保留；后续由 Codex 直接修复并完成真实验收，见文末收口。

### 关键决策

- 离线使用真实 App / SQLite / AutoRun / Main / Node，只控制模型响应。覆盖同一 Session 多次压缩、Main 压缩后审查、超窗恢复、不可恢复失败暂停、检查点后的暂停与重启，以及两类未闭合压缩事务的恢复。
- 中断事务使用持久日志前缀现场，不给生产代码增加故障钩子，也不宣称真实硬崩溃验收。
- 初次模型使用 `gpt-6-sol`，后按用户要求改为 `gpt-6-luna` 并以此完成最终验收，虚构批次材料与独立计算的标准答案，两个依赖 Node 及 Main Review；要求同一 Node Session 至少两次成功 pressure 压缩。第二次压缩后请求暂停，等待回合结束再重开同一数据库，验证不自动运行，显式 start 后最终完成。
- `autoCompactLimit=32768`，不填写虚构的 provider contextWindow；本地低压缩阈值不等于服务端真实小窗口。真实任务不注入超窗；超窗恢复由离线测试证明。
- 真实运行上限 20 分钟、48 次模型请求（包括摘要）、每 Turn 16 Step、模型重试 0；失败或未达到两次压缩均不通过，不运行中调参或追加材料凑结果。
- 预计实现与离线验证 1–2 小时、真实运行 10–20 分钟，不占本地 GPU，消耗订阅额度；用户已授权按此实施。

#### Harness 对照

方案前只读核对 commit `d743267388641bc76f17c45ce8b4c231aed1d32c` 的 `packages/compaction/compaction-basic/src/region.ts` 与 `index.ts`。验收采用工具配对安全边界、started / checkpoint / ended 事务顺序、未闭合事务可检测，以及有 surface 替换进展才恢复超窗请求的原则。Navo 保持已确认的差异：压力压缩失败明确终止，超窗单次恢复，SQLite 启动流程补齐中断；不采用 Harness 可选剪枝、插件装配和多摘要模型策略。

### 验证结果与边界

- Windows / bundled Node 24.19.0，System32 前置 PATH；执行 package scripts 对应本地入口，不使用默认 Node 22。
- 离线专项：`node node_modules/vitest/vitest.mjs run tests/integration/compaction --maxWorkers=4`，3 文件、8 项通过（3.41 秒）。
- 完整类型检查：`node node_modules/typescript/bin/tsc --noEmit` 通过。
- 完整后端测试：`node node_modules/vitest/vitest.mjs run --maxWorkers=4`，125 文件、779 项全部通过（48.37 秒）。
- 首次完成的本地无模型预检查：10 文件、62,905 估算 Token，Node 固定开销 2,980、Main 固定开销 5,403，单文件读取成本最大 26,630 字符，小于 29,725 的检查预算；压缩阈值 32,768、尾部预算 6,553，不声明服务端容量。后续目标提示细化后复查预检查。
- 最终本地预检查零模型请求通过：Node 固定开销 3059、Main 5403；证据 `C:/Users/likeW/AppData/Local/Temp/navo-f127-final-preflight-20261018/preflight.json`。
- 真实 `gpt-6-sol` 单次运行失败：358262ms、48 次实际模型调用（含 3 次摘要），请求上限拒绝下一次调用后暂停，脚本非零退出。Node 无 write 权限，无法创建验收协议要求的产物；见 [BUG-014](BugInvestigations.md#bugfix-bug-014-compaction-acceptance)。
- 已验证的真实部分：同一 Node Session 三次成功 pressure 压缩，39242→18301、39964→18401、32837→11249；所有检查点均有后续任务请求。重启前后请求数均为 14，Project / Workspace / 领域状态 / Session 事件和有效历史在内存中严格比较一致；旧 AutoRun 未恢复，显式 start 才继续。
- 未通过的部分：Node A 产物、Main Review、下游 Node B 和最终 Project 完成。不能把上述压缩与恢复成功等同于完整验收成功。
- 真实证据与失败现场见 BUG-014 笔记；未重跑、未扩权、未修改生产代码。PR 与当前 head CI 待填写；草稿 PR 即使 CI 通过，也不能越过真实验收失败的门禁合并。
- 交付为草稿 [PR #79](https://github.com/likeWind221/Navo/pull/79)，实现提交 `03e07e2`；该代码 head 的 CI `verify` 已通过（[run 39107985567](https://github.com/likeWind221/Navo/actions/runs/39107985567)，1 分 32 秒，pnpm typecheck / test 均成功）。收口文档提交继续核对当前 head CI；真实验收未通过，保持草稿、不合并。

### 坑与发现

- Claude Code 不在当前 PATH，但可通过 `C:/Users/likeW/.local/bin/claude.exe` 调用，已确认版本 2.1.302；未修改 Agent 配置。
- F11.4 的固定响应序列不能直接假定每次请求都是任务请求；摘要会插入辅助请求，本阶段脚本须断言请求用途与顺序。
- 审核将中断现场从独立 manual 事务改为 working Node 内的 pressure 事务；重开后断言 compaction interrupted 先于 failed Turn、Node 回 idle、二次重开不重复修复、显式 start 才继续。
- 早期脚本材料仅 58,774 估算 Token，未达到预检查目标；在零模型请求阶段增至 62,905，不修改固定压缩阈值。前期本地预检查失败现场与后续通过报告分别保留，不混成真实运行结果。
- 新增 `tsconfig.json` 两条 include，使脚本与其子实现被仓库完整类型检查覆盖；不改依赖或生产行为。
- 真实运行暴露出方案遗漏：Node Profile 当前只增加 read，不提供 write。全局文件工具注册、类型检查和离线场景通过都不能证明 Node 已有写入授权。新问题登记为 [BUG-014](BugInvestigations.md#bugfix-bug-014-compaction-acceptance)，保持未关闭。

#### 模块与文件边界复核

- `scripts/compaction.ts` 编排阶段与退出；`config.ts` 由请求、预检查和场景共用固定预算；`data.ts` 生成虚构材料与独立答案；`protocol.ts` 定义任务和严格 JSON 校验；`setup.ts` 装配 App 与 Project。
- `request.ts` 拥有跨重启请求计数与期限；`watch.ts` 拥有 Session 事件订阅，按已提交日志和 compactionId 去重，回合边界才暂停；`lifecycle.ts` 负责超时取消、收尾和释放，失败保留现场。
- `events.ts` 提取压缩与 Session 证据；`state.ts` 比较 Project / Workspace / 领域状态；`turns.ts` 复用现有 captureTurn 提取实际调用；`checks.ts` 汇总压缩、产物和完成断言。
- 离线按 pressure / overflow / restart 三组测试组织；helpers 拥有 App 和临时文件生命周期，script 提供模型响应，fixture 构造持久前缀，verify 检查事务、配对和恢复，models 为多组测试共用配置。
- 所有手写文件低于 300 行；主脚本 282、测试 helpers 246 行，各自保留同一阶段编排 / 测试资源生命周期。短 config / models 文件被多个消费者共用，不混入生产默认组合。

### 下一步

最新一次授权 Luna 复验已取得完整失败报告：暂停、交接及重启实际通过，但 Main 未正确使用已校验的提交结构信息，两次返工后因截断日志无法核验原始 criteria 而升级。下一步先确认并处理 [BUG-016](BugInvestigations.md#bugfix-bug-016-review-submission) 的审查契约，不盲目重跑；完整真实完成尚未通过，PR #79 保持草稿，不开始 Phase 13。历史失败与中断记录继续保留。

### BUG-014 修订后本机验证

Node 改为通过 completion.summary 提交真实 JSON，由验收脚本校验并原样交接，不新增生产工具权限；实现细节见 [118](BugInvestigations.md#bugfix-bug-014-compaction-acceptance)。新增交接测试后，专项 4 文件 / 13 项、完整 126 文件 / 784 项与类型检查均通过。零模型预检查确认 gpt-6-luna、62905 估算 Token、三个角色所需工具均已提供。首轮 Luna 16 次请求、两次压力压缩，Node A 的全部 JSON 计算正确，但暂停失败，未完成交接与重启。

### BUG-015 修订后验证

观察器新增目标 node/event 订阅，与原 session/event 共同扫描已提交事实；两次 pressure 压缩且 Node A submitted 后才请求暂停，释放时取消两个订阅。无轮询、延时或生产生命周期修改。真实 App 回归在旧代码上失败、新代码上通过，并验证交接后重启零请求与显式启动审查。专项 5 文件 / 14 项、类型检查与完整 127 文件 / 785 项测试通过（52.03 秒）。用户已授权的新一次 gpt-6-luna 复验日志停在第 10 次请求 started，核对时进程已不存在，没有 final / failure 报告，退出原因未知；不能据此判定模型或修复失败，也不能通过验收。证据独立保存在 `C:/Users/likeW/AppData/Local/Temp/navo-f127-luna-20261018-rerun-1555/`；现场只读保留，未自动重跑，尚未关闭 BUG-014 / BUG-015。

### 独立启动器复验（2026-10-18 16:23）

- 用户授权“复验”，并明确“不用 claude-worker”；本轮由 Codex 直接完成，无 worker 调用。独立 PowerShell 启动器记录 PID / 退出码，不使用 Claude background task。
- gpt-6-luna、原始数据与阈值、20 分钟 / 48 请求不变；实际 228077ms、25 请求（22 任务 + 3 摘要），exitCode=1，stage2 的 AutoRun 暂停。
- Node A 首次原始 JSON 的全部数值与异常 ID 正确；已在 Main Review 前暂停，脚本原样交接并发布 Main-owned public Resource。重启严格状态比较通过，请求数 13→13，显式 start 才继续。
- 三次 pressure 压缩成功：36767→17192、38933→18274、34093→12430；第三次发生于返工后。Node A 三次合法提交均含索引 1 / 2 且 satisfied=true，但 Main 两次 rework 后仍因工具日志 300 字符截断而无法核验原始 criteria，最终 escalate；Node B 未启动，完整完成失败。
- 现有清单实际上已暴露归一化自检信息，不能声称所有字段缺失，也不能把本轮归因为压缩遗忘。证据、只读诊断与待审修订方向见 [120](BugInvestigations.md#bugfix-bug-016-review-submission)。未改生产代码或验收条件，未追加运行；BUG-014 / BUG-015 保留完整完成门禁，新增 BUG-016。
- CI 超时修订只将两项长集成测试上限调至 15 秒；最终代码 head a478b76：专项 14 项、类型检查、完整 785 项（49.04 秒）及 [CI run 39110793453](https://github.com/likeWind221/Navo/actions/runs/39110793453) 均通过。此后本轮仅更新文档，收口文档 head CI 按原流程核对。

### 2026-10-18 17:15 复验

gpt-6-luna、代码 head 85d8fd6，177685ms / 24 请求（含 2 摘要），两次压缩、JSON 交接、审查前暂停、重启严格比较与 13→13 零自动请求均通过。Main 一次通过 Node A，Node B 正确执行并提交；随后因缺少可直接读取的原始审查证据 escalate，完整失败。原始材料 Resource 交接与 Main 注册证据的验收禁令冲突已登记 BUG-017；详见 [121](BugInvestigations.md#bugfix-bug-017-review-evidence)。BUG-014 / 015 / 016 的目标行为通过，F12.7 完整完成条件未满足，阶段保持进行中。现场保留，未重跑。
### BUG-017 修复实施（2026-10-18）

已按用户确认支持无资源成果、按标准选择证据与小范围读取；F12.7 补齐 Main 专用精简 RECORD 材料及原始来源入口，Node 仍执行原始大文件读取。定向及零请求 preflight 通过，完整检查 / CI 结果见 [121](BugInvestigations.md#bugfix-bug-017-review-evidence)。修正同时发现的审查 Turn 关联错误见 [122](BugInvestigations.md#bugfix-bug-018-review-turn)。本轮未启动真实模型，历史 24 请求失败现场保留；F12.7 仍为进行中。

### 修复后授权复验（17:55）

代码 9f3532f，182862ms / 24 请求（3 摘要），三次 pressure 压缩、暂停、原样 JSON 交接与重启严格比较通过（14→14 零自动请求）。Main 实际只 fetch 目录 12 行和批次 1 的 8 条原始记录，资源合计 1596 字符，零返工通过 A。B 成功读汇总、批次 1 / 5 后，全局第 24 次模型请求报告 TRANSPORT，未读批次 10、未提交 final、未进入 B 审查，完整验收失败。现场与只读诊断见 [121](BugInvestigations.md#bugfix-bug-017-review-evidence)。未自动重跑，PR 保持草稿，不以部分成功关闭 Bug。

### 18:07 用户授权重跑

代码 ecadc6e，84225ms / 11 请求（2 摘要），A 成功读取批次 1–8、两次 pressure 压缩完成；下一任务请求再次报 TRANSPORT，A 未提交、Main 未启动、B 未解锁。本轮不能增加审查通过证据，不归因为 BUG-017 复发。全新失败现场和只读诊断见 [121](BugInvestigations.md#bugfix-bug-017-review-evidence)；前轮现场仍保留，无自动重跑。

### 18:24 最终真实验收通过

代码 61bee29，gpt-6-luna，228699ms / 28 请求（25 任务 + 3 摘要），runner exitCode=0。三次 pressure 压缩 37074→17687、39383→18593、33072→11481，均被后续任务复用。审查前暂停、原始 JSON 交接、同库重启严格比较通过，模型请求数 14→14，无自动恢复请求。A / B JSON 独立校验均正确，80 条 / 总和 3958 / 20 异常；两 Node 均经 Main complete、零返工，AutoRun roadmap-complete，最终断言全部通过。

Main 对 A 读取目录 12 行和一个批次 8 条原始记录，共 1596 字符；对 B 读取三个批次各 8 条原始记录及上游汇总，共 2507 字符。B 复用同一 Main Session 已取得的目录，没有重复取目录或通读原始大文件；按需审查成立，不把局部抽查当作全量原文重算。

证据目录 C:/Users/likeW/AppData/Local/Temp/navo-f127-luna-20261018-182432/（final.json、runner-exit.json、review-materials.json、restart.json 等）。通过后按脚本既有协议删除临时数据库及 Workspace，证据目录保留；此前失败现场保留。

真实验收证明压力压缩、暂停 / 重启及完整两 Node / Main 流程；超窗恢复仍由离线场景验证，不宣称服务端真实超窗、Electron 页面验收或永久网络稳定。BUG-019 是此前已有的通用连接诊断缺口，不属于本阶段完成条件，未修复、未勾选，本轮成功不豁免后续处理。

本轮仅补验收及收口文档；代码已于前轮完成本机 typecheck 与 130 文件 / 793 项，代码 head 61bee29 的 CI 39118978313 成功。最终文档提交的当前 head CI 通过后，按仓库授权将 PR #79 转为 ready 并 squash 合并，不开始下一 Step。

### 合并与收尾

PR #79 已在当前 head 59ccd86 的全部 CI 成功后 squash 合入 master，合并提交 272916b695c57ad3f8f4d4470288d627386dcd0d。CI run 39119616113 第一次 4 项既有测试超时（Host process / Roadmap）；未修改代码或测试门槛，本机对应 3 文件 / 24 项原样通过（45.07s），同一 head CI 第二次全部通过（verify 1m32s）后才合并。真实验收证据与历史失败证据保留；合并不修复 BUG-019。

本次阶段及 BUG-014～017 的本地开发分支已清理；没有为本次新增专用 worktree，主仓库及其他任务工作树保留。后续仅提交此治理记录，不重新运行模型或开始下一 Step。
