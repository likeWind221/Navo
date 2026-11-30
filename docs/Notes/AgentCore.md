# Agent 内核与早期产品

[文档入口](../README.md) · [当前待办](../Plan.md)

- [阶段 0 开发记录：TypeScript 与 Cordis 工程骨架](#devlog-phase-0-scaffold)
- [阶段 1 核心协议开发记录](#devlog-phase-1-core-protocol)
- [阶段 2 SessionLog 与上下文投影开发记录](#devlog-phase-2-session-log)
- [阶段 3 LLM 与工具能力接口开发记录](#devlog-phase-3-llm-tools)
- [阶段 4 Agent Runtime 开发记录](#devlog-phase-4-agent-runtime)
- [阶段 5.1 最小组合入口开发记录](#devlog-phase-5-app-composition)
- [阶段 5.2 闭环集成测试开发记录](#devlog-phase-5-loop-integration)
- [当前版本收口记录](#devlog-version-closure)
- [阶段 6：Node 学习内容闭环](#devlog-phase-6-node-learning)
- [F2.2 Backend Kernel Host 与真实模型](#devlog-step-f2-2-kernel-host)
- [阶段 7：Fetch 网页读取与调研闭环](#devlog-phase-7-fetch)
- [19：桌面工具可用性排查（2026-09-14）](#devlog-tool-availability)
- [阶段 8：通用文件工具与网页结果留存（合并记录）](#devlog-phase-8-file-tools-plan)
- [Exa Search 接入真实 Host](#devlog-exa-host-wiring)
- [F3.7 思考内容修正](#devlog-f3-7-reasoning)
- [SkillWorld 简化 PRD：DAG 自主规划 Agent 系统](#legacy-skillworld-prd)

<a name="devlog-phase-0-scaffold"></a>

## 阶段 0 开发记录：TypeScript 与 Cordis 工程骨架

### 做了什么

完成 SkillWorld 内层 AgentLoop 的工程基础：

1. 创建 `package.json`，建立私有 ESM 项目并锁定 Node.js 24、pnpm、TypeScript、Vitest、tsx 和 Cordis。
2. 创建 `tsconfig.json`，开启严格类型检查，同时检查 `src/` 与 `tests/`。
3. 生成 `pnpm-lock.yaml`，安装精确版本依赖并显式授权 esbuild 安装脚本。
4. 创建 `src/index.ts`，验证 Cordis 根 Context 可以启动、释放并在异常时设置失败退出码。

### 关键决策

- 运行时要求 Node.js `>=24.0.0`，Node 类型固定为 `@types/node@24.13.3`。
- 使用上游 `cordis@4.0.0-rc.9`，不依赖 DeepSeek 的 Cordis fork，也暂不 vendor 源码。
- `target` 和 `lib` 固定为 ES2024；模块输出使用 ESNext。
- 使用 Bundler 模块解析兼容上游 Cordis 的扩展名省略声明；项目自身相对导入仍约定使用 `.js`。
- 当前 `noEmit`，由 `tsx` 执行源码；正式产物构建留待需要时增加独立配置。
- `node_modules/` 与未来的 `dist/` 均不进入版本库。

### 坑与发现

- 上游 Cordis 的 latest 仍是 4.0 RC，因此通过精确版本和 Lockfile 防止自动漂移。
- pnpm 默认阻止 esbuild 安装脚本；使用 `pnpm.onlyBuiltDependencies` 显式授权后，tsx 与 Vitest 均可正常启动。
- 上游 Cordis 声明文件省略内部相对路径扩展名，严格 NodeNext 无法解析其导出；Bundler 解析可以在不维护 fork 的情况下通过类型检查。
- `build` 当前受 `noEmit` 约束，实质上只进行类型检查；需要发布产物时再设计 `tsconfig.build.json`。

### 验收结果

```text
pnpm typecheck  通过
pnpm dev        通过
Node.js         v24.14.0
TypeScript      7.0.2
Cordis          4.0.0-rc.9
忽略构建脚本    无
```

### 下一步

进入阶段 1，从 `src/brand/ids.ts` 开始定义提供商无关的品牌化 ID。

<a name="devlog-phase-1-core-protocol"></a>

## 阶段 1 核心协议开发记录

### 做了什么

- 完成品牌化 ID、LLM 消息协议、编译期协议断言和运行时协议样例。
- 新增 `src/brand/ids.ts`：定义 `SessionId`、`MessageId`、`EventId`、`ToolCallId`、`TurnId`、`StepId` 及构造函数。
- 新增 `src/llm/types.ts`：定义 Provider-neutral 的消息、内容块、工具 Schema、结束原因、用量、失败信息和生成请求/响应。
- 新增 `tests/protocol.typecheck.ts`：验证 ID 不可混用、工具调用/结果关联、assistant 响应角色与 error 结束原因边界。
- 新增 `tests/protocol.spec.ts`：验证 ID 运行时字符串表示、空 ID 拒绝，以及包含 reasoning、tool call/result 的协议 JSON 往返。
- 新增 `vitest.config.ts`：限制测试发现范围为 `tests/**/*.spec.ts`，避免运行只读参考目录中的测试。

### 关键决策

- ID 在 TypeScript 中使用 `unique symbol` 品牌字段隔离类型，运行时仍为可序列化字符串；构造函数拒绝空字符串但不负责生成随机 ID。
- canonical message protocol 只使用 `system`、`user`、`assistant` role；在基础 `Message` 上细分 `UserMessage`、`AssistantMessage` 和 `ToolResultMessage`。工具结果仍使用 `user` role，并由单元素 `tool-result` 内容块保留调用关联，Adapter 再转换为各 Provider 的 wire format。
- 工具调用参数保留模型输出的原始 JSON 字符串，后续由 Tools Service 解析和校验。
- `reasoning` 允许记录，但不参与 AgentLoop 的循环或终止判断。
- 类型边界和运行时行为拆分测试：前者由 `pnpm typecheck` 检查，后者由 Vitest 执行。

### 坑与发现

- `satisfies` 保留对象字面量的具体类型；验证可赋值给含只读数组的协议类型时，使用 `toMatchTypeOf` 而非完全相等断言。
- 未固定 Vitest 的 `include` 时，它会扫描项目根目录下的 DeepSeek Harness 参考测试；配置正向包含范围可避免误执行。
- `AbortSignal` 是单次请求的运行控制字段，不是 JSON 协议载荷，不应出现在序列化样例中。

### 下一步

- 进入步骤 2.1：定义会话事件协议。

<a name="devlog-phase-2-session-log"></a>

## 阶段 2 SessionLog 与上下文投影开发记录

### 做了什么

- 建立 `src/session/types.ts`：定义 `SessionEvent`、公共 `EventRecord`、模型可见的 `MessageEvent` 和仅供生命周期/审计的 `LogOnlyEvent`。
- 建立 `src/session/store.ts`：提供 Cordis `ctx.sessions`、`append()`、`getEvents()` 和提交后发布的 `session/event`。
- 建立 `src/session/projector.ts`：从完整 SessionLog 确定性投影模型 `Message[]`。
- 增加 Session Store 与 Message Projector 测试，覆盖顺序、不可变性、生命周期、可见边界、reasoning、多工具结果和日志重建。
- 命名统一为 Harness 风格：基础 ID 位于 `src/brand/ids.ts`，会话事实层使用 Session/SessionStore/SessionEvent 表述。

### 关键决策

- Session 单向依赖稳定的 LLM Message 协议，不依赖具体 Provider 或 DAG 领域类型。
- `UserMessageEvent`、`AssistantMessageEvent`、`ToolCallResultEvent` 统一在 `data.message` 保存完整 Message；Projector 只筛选和提取，不补造 ID、role 或内容。
- Store 分配 Event ID、会话内 sequence 和 ISO 时间戳；提交时深拷贝并深冻结，先写入日志再发布事件。
- Projector 当前顺序遍历完整日志；增量投影缓存留作后续优化，且必须可由权威日志重建。

### 坑与发现

- `ToolResultMessage` 使用 `user` role，并通过单元素 `tool-result` 内容块保留工具语义和 `toolCallId` 关联。
- reasoning 是 assistant message 内与 tool call 平级的 ContentBlock：完整保留，但不参与 AgentLoop 控制。
- 两个 Session 的测试是证明 sequence 属于会话内顺序的必要证据；在事件监听器内立即读取日志可证明“先提交、后发布”。

### 下一步

进入阶段 3 的步骤 3.1：设计并实现 Provider-neutral LLM Service。

<a name="devlog-phase-3-llm-tools"></a>

## 阶段 3 LLM 与工具能力接口开发记录

### 阶段范围

本阶段完成计划 Step 3.1～3.8，以及为修正职责边界新增的 Step 3.6.1：

- Provider-neutral、stream-only 的 LLM Service；
- 流式 Mock LLM Adapter；
- Harness 风格 StreamChunk 协议；
- Tool 注册、Schema 校验、顺序执行和错误结果；
- echo、失败、延迟测试工具；
- LLM 与 Tool 的错误、取消、卸载和资源清理测试；
- Plugin 职责拆分与手写代码文件 300 行约束。

### 做了什么

#### LLM 协议与 Service

- 在 `src/llm/types.ts` 建立 `block-start → delta → block-end → usage → finish` 流协议，可表达 text、reasoning、多工具调用、usage 和终止原因。
- `block-end` 只允许模型可生成的 text、reasoning、tool-call；tool-result 不允许从模型流中产生。
- `LLMAdapter` 和 `ctx.llm` 只保留 `stream()`，彻底删除迁移期 `generate()` / `GenerateResponse`。
- `LLMService` 按 provider 路由 Adapter，对每次 `iterator.next()` 做 Abort 竞速，并将 Adapter 创建、迭代和 IteratorResult getter 异常归一化为终止 finish。
- 正常 consumer close 会等待 `iterator.return()`；Abort 路径触发并观察清理，但不让不协作 iterator 阻塞调用方。
- Adapter 注册返回幂等 disposer；已开始的流固定使用捕获的 Adapter，后续路由替换只影响新请求。
- `LLMServiceError`、错误码和类型守卫独立到 `src/llm/errors.ts`。

#### Mock LLM Adapter

- `MockLLMAdapter` 使用队列脚本，支持 `chunks`、`error`、`handler`、`hang` 四类行为。
- 支持部分 chunk 后报错/挂起、逐 chunk 延迟、请求快照和同一 signal 的协作取消。
- 调用一旦被 Adapter 接受即消费脚本项，中途取消不放回队列。
- timer 与 abort listener 在完成和取消路径都清理；输出 chunk 和请求 payload 使用快照避免测试外部修改。

#### Tool 协议、Schema 与 Service

- `ctx.tools` 提供 Tool 注册/撤销、Schema 查询、单调用执行和顺序批处理。
- Tool 模块按职责拆为 `types.ts`、`errors.ts`、`schema.ts`、`service.ts`：公共协议和可序列化 Failure 与可抛出 Error 分离。
- 模型 arguments 保持原始 JSON 字符串进入 Tool 边界，在执行前解析并按受支持 JSON Schema 子集递归校验。
- 当前 Schema 支持 object、array、基础类型、required、properties、additionalProperties 和 enum；注册时拒绝未知关键字，避免模型声明与运行时执行不一致。
- 未知 Tool、非法参数、业务异常、非法输出和取消统一产生保留原 `ToolCallId` 的错误 `ToolResultContentBlock` 与结构化 `ToolFailure`。
- Tool Definition、Schema、参数、输出和结果均经过快照/冻结；已开始调用固定使用捕获的 Definition。
- 顺序批处理中业务失败不阻止后续调用；取消后未启动调用直接补齐 cancelled result，保证每个已接收调用都有结果。
- Tool body 接收调用方的同一 signal；已启动工作等待协作收敛，不用 Promise race 假装副作用已经停止。

#### 测试工具与测试组织

- 显式 `TestTools` Plugin 注册 `test_echo`、固定失败和可取消延迟 Tool，不进入生产默认组合。
- 多 Tool 注册失败时回滚已有注册，Plugin 卸载时逆序撤销；延迟 Tool 清理 timer 和 listener。
- LLM 测试按路由/生命周期、错误边界、取消/cleanup 拆分；Tool 测试按核心边界、取消/顺序执行拆分；共享 Context 和构造函数位于 `tests/helpers/`。
- 验证 Schema 不泄露 execute callback、Schema 快照冻结、错误 callId 关联、timeout signal、timer 清零、真实顺序屏障、失败后继续、取消结果补齐和执行中 Definition 固定。

### 关键决策

- **核心只保留 Stream：** 即使 Provider 只支持完整响应，也由 Adapter 包装成 chunk，不在核心维护双 API。
- **完整工具调用边界：** 只有携带完整 `ToolCallContentBlock` 的 `block-end` 才可进入后续执行。
- **双层取消：** LLM Service 保证上层及时结束等待，Adapter 负责真正停止 Provider I/O；Tool Service 不遗弃已启动的同进程副作用，Tool 必须协作收敛。
- **错误进入领域结果：** LLM Adapter 错误进入 finish；Tool 调用错误进入 tool result。注册冲突和非法 Plugin 定义等配置错误仍同步抛出。
- **不持久化 chunk：** 后续 Agent Step 在内存组装完整或截断 assistant message，Session 只提交最终事实。
- **顺序 Tool：** 当前阶段不引入并发分类和独占屏障，严格按模型顺序执行。
- **模块级 Error：** 公开可抛出错误归属各 Plugin，不建立全局错误仓库；可序列化 Failure/Result 仍属于协议。
- **文件规模：** 手写代码文件不超过 300 行，按职责拆分而不是机械切割。

### 与 DeepSeek Harness 的一致点

- 采用统一 block 生命周期、index 关联和流内终止错误。
- Adapter/Tool 注册返回精确 disposer，已开始调用固定路由。
- 捕获 dispatch、iterator、next、IteratorResult getter 等 Adapter-owned 错误，同时保留 consumer cleanup 错误。
- Tool Schema 是模型可见字段的 allowlist，不暴露执行 callback。
- 未知 Tool、非法参数和 Tool 异常收敛为结果，并保持 callId 权威关联。
- 同进程 Tool 采用协作取消，已启动工作达到 quiescence 后才返回。
- 测试 fixture 与生产 Tool 组合分离。

### 当前保留差异

- SkillWorld finish 使用既有 `cancelled`，Harness LLM 使用 `aborted`。
- 暂无 LLM middleware、prepareCall、retry policy、model catalog 和 replay。
- 暂无 Tool scope/restriction、approval、pre/post policy、PTC、presentation、output schema 和并发调度。
- Tool 当前直接返回字符串或 text blocks，尚未采用 Harness 的 canonical JSON value → output schema → render 管线。
- timeout 由上层组合 AbortSignal；正式模型/工具限制策略留到 Step 4.5。
- Image 等多模态块等真实需求出现后再加入；Audio 优先经 Tool 转写，不提前开放 ContentBlockMap。

### 坑与发现

- `AsyncIterator.return()` 可能被 pending next 阻塞，Abort cleanup 不能无界等待。
- `IteratorResult.done/value` getter 也可能抛错，必须处于 Adapter 错误边界内。
- Service 的及时 Abort 不代表底层 I/O 已停止；signal 必须继续传到 SDK、fetch 或 Tool 拥有的资源。
- JSON Schema 属性名可能与 `Object.prototype` 成员重名，查找必须使用 own-property；对象 enum 比较不能依赖键顺序。
- 多注册 Plugin 初始化失败必须回滚，否则会留下部分能力。
- 顺序执行测试必须使用 gate 证明下一调用尚未启动，不能只根据最终结果数组推断顺序。
- 取消批处理时要为未启动调用补齐 cancelled result，否则后续 Session 会出现孤立 tool call。

### 验证

- `pnpm tsc --noEmit` 通过。
- Vitest：8 个测试文件、55 个测试通过。
- 所有 `src/`、`tests/` 手写 TypeScript 文件均不超过 300 行。
- 源码和测试中不再存在非流式 `generate()` / `GenerateResponse`。

### 下一步

进入 Phase 4 Step 4.1：定义 Agent Runtime 协议，将 Session、流式 LLM 和 Tool 执行边界接入 Step/Turn 生命周期。

<a name="devlog-phase-4-agent-runtime"></a>

## 阶段 4 Agent Runtime 开发记录

### 阶段结果

阶段 4 完成了从一次用户输入到最终模型回答的最小 AgentLoop：Runtime 驱动 Turn 与 Step，Session 保存不可变事件和模型可见 Surface，LLM 提供流式响应，Tools 执行模型请求的工具调用。循环支持多 Step、有限模型重试、超时、取消和稳定终止。

```text
user message
  -> model stream
  -> assistant tool calls
  -> ordered tool results
  -> next model request
  -> final assistant answer
```

### 模块划分

- `agent/runtime.ts`：Cordis Service、Turn 循环和 Step 循环。
- `agent/request.ts`：构造模型请求、记录请求快照、执行一次 Deadline 约束的模型尝试。
- `agent/response.ts`：接纳 assistant message、解释阻塞原因、执行并记录工具结果。
- `agent/result.ts`：构造 Step outcome、Turn result、工具结果消息和 Runtime failure。
- `agent/limits.ts`：限制校验、Deadline、瞬时错误分类、有限重试和可取消退避。
- `agent/types.ts`：公开 Turn 协议及内部共享的 TurnScope、ModelCompletion。
- `llm/collect.ts`：只将 StreamChunk 归并为完整内容、usage 和 finish，不依赖 Agent 或 Session。
- `session/store.ts`：不可变事件日志、模型 Surface、增量派生缓存和 replace 基础。

Runtime 最终保持为 109 行，只保留执行编排；模型请求、响应接纳和结果构造均有单独职责边界。

### Turn 与 Step 语义

- Turn 是一次外部请求的生命周期，终态为 `completed`、`blocked`、`cancelled` 或 `failed`。
- Step 是一次模型请求及其工具处理阶段，状态为 `completed`、`continue`、`cancelled` 或 `failed`。
- 没有工具调用时，Step 和 Turn 自然完成。
- 有工具调用时，工具结果写入 Surface，Step 返回 `continue`，Runtime 启动下一 Step。
- `max-tokens` 与 `content-filter` 表示模型请求已结束，因此 Step 为 `completed`，但 Turn 为 `blocked`。
- 每个已启动 Step 恰好写入一个 `step-ended`；每个 Turn 恰好写入一个 `turn-ended`。

### Session Surface

Session 对外提供 `deriveMessages(sessionId, systemPrompt?)`，Runtime 不再自己读取全量事件并维护消息缓存。

- 原始事件日志保持只追加。
- 普通消息事件通过 Surface append 增量进入模型窗口。
- Surface replace 可以用摘要节点替换一段可见节点，原始日志仍然保留。
- replace 后下一次派生重建缓存；普通 append 只派生新增节点。
- system prompt 是请求前缀，不写入 Session Surface；完整请求由 `llm-requested` 保存快照。

当前只实现压缩所需的 Surface 基础，没有实现自动摘要、来源引用、持久化恢复和工具配对修复。

### 模型流与重试

Runtime 仍然直接发起 `ctx.llm.stream(request)`；`llm/collect.ts` 只负责协议归并，不创建 MessageId，也不判断 Agent 状态。

- 每次模型尝试都有独立 Deadline，默认 300 秒。
- 默认最多额外重试 5 次。
- 可重试错误与 Harness 默认一致：`EMPTY_RESPONSE`、`RATE_LIMIT`、`SERVER`、`TIMEOUT`、`TRANSPORT`；同时兼容当前 Service 的 `stream-failed`。
- 退避从 500ms 指数增长到 10s，并使用 10% 抖动。
- 有效且不超过 10s 的 Provider `retryAfterMs` 优先。
- 重试发生在同一个开放 Step，失败尝试的部分输出不会写入 assistant message。
- 外部取消优先于超时和重试；Deadline、退避监听器和计时器都会被清理。

Harness 通过 Provider 策略与独立 `llm-retry` 插件持久记录重试；当前最小实现将策略集中在 Agent 模块，重复的 `llm-requested` 事件表示多次尝试，尚无专门 retry 事件。

### Step 上限与工具边界

- 默认 `maxSteps` 为 150，调用方可以按 Turn 覆盖。
- 达到上限后不再创建新 Step，Turn 返回 `blocked/max-steps-exceeded`。
- Runtime 不自动重试工具，避免盲目重放有副作用的操作。
- 工具时限不由 Runtime 统一猜测；需要模型选择时限的工具应在自己的参数 Schema 中声明，并由工具实现执行。
- 当前工具调用顺序执行。并行安全工具并发、独占屏障和按模型顺序提交结果仍是明确遗留点。

### 真实接口验证

`scripts/real.ts` 提供显式真实模型测试，默认连接 `http://192.168.99.2:8090/v1`，可通过 `LLM_BASE_URL`、`LLM_MODEL` 和 `LLM_API_KEY` 覆盖。脚本要求模型调用一次本地 echo 工具，再输出 `FINAL: real-loop`，已验证真实两 Step Turn 闭环。该脚本不进入默认测试，避免普通回归依赖网络和模型资源。

### Harness 对照

保持一致的原则：

- AgentLoop 消费模型流并解释工具调用。
- 每个被接纳的事实先写入 Session，再进入下一 Step。
- 模型请求失败可在同一 Step 内恢复。
- 取消优先于重试，生命周期边界必须平衡。
- 工具取消后保留可恢复的 call/result 事实。

当前差异：

- 没有 Inbox、steering、follow-up 和 Agent idle/running 状态机。
- 不持久化原始 chunk，因此取消时不保存已展示的流式前缀。
- 没有 retry 专用事件和 Provider 级可组合重试插件。
- 没有并行工具调度、Session 持久化恢复和自动压缩。
- Harness 没有内置 Turn Step 上限；本项目按产品安全边界默认限制为 150。
- Harness 的 300 秒对应流空闲 watchdog；当前项目限制整次模型尝试。

### 验证结果

- `pnpm typecheck` 通过。
- 12 个测试文件、81 项测试全部通过。
- 覆盖直接回答、两 Step 闭环、多工具顺序、工具错误、请求窗口、重试成功与耗尽、永久错误、超时、取消、工具取消、Step 上限和阻塞终止。
- 验证失败尝试不污染 Session Surface、取消不触发后续请求、所有计时器清理、Turn/Step 日志完整闭合。
- `src/`、`tests/` 与 `scripts/` 使用单个职责词文件名；全部手写 TypeScript 文件不超过 300 行。

### 下一步

进入阶段 5.1，装配 Session、LLM、Tools 与 AgentRuntime 的最小应用入口。

<a name="devlog-phase-5-app-composition"></a>

## 阶段 5.1 最小组合入口开发记录

### 完成什么

新增 `src/app.ts`，提供 `SkillWorldApp` Cordis 组合插件和异步 `createApp()` 工厂。组合入口统一挂载 Session、LLM 与 Tools，并在依赖就绪后激活 AgentRuntime。

### 关键设计

- AgentRuntime 通过 `ctx.inject(["sessions", "llm", "tools"], ...)` 激活，不依赖手工装配顺序。
- Adapter 与业务工具不属于核心应用入口，继续由外部插件按需注册。
- `createApp()` 只在组合插件完全就绪后返回 Context；启动失败时先释放根 Fiber，再向调用方传播错误。
- 所有子插件归属应用 Fiber。释放根 Context 会统一撤销 AgentRuntime、三个核心 Service 以及各自作用域中的注册项。
- Runtime 配置只透传现有安全限制，不在组合层复制业务逻辑。

### 差异与取舍

沿用 DeepSeek Harness 的 Cordis Service、显式依赖注入和 Fiber 生命周期边界，但当前最小闭环不引入 Loader、持久化、Provider 注册表或 Node 调度设施。完整的“用户输入 → 模型 → 工具 → 最终回答”业务流留给步骤 5.2 验证。

### 验证

- `pnpm typecheck` 通过。
- `pnpm test` 通过：12 个测试文件、85 项测试全部通过。
- 生命周期探针确认创建后 `sessions`、`llm`、`tools`、`agentRuntime` 均可用；释放根 Fiber 后四项均已撤销。
- `src/app.ts` 不足 50 行，符合单文件不超过 300 行的约束。

### 下一步

进入步骤 5.2，新增闭环集成测试，验证两次模型请求、一次工具执行以及完整 Session 事件序列和消息重建。

<a name="devlog-phase-5-loop-integration"></a>

## 阶段 5.2 闭环集成测试开发记录

### 完成什么

新增 `tests/integration.spec.ts`，从 `createApp()` 公开入口驱动一次完整的“用户输入 → 模型调用工具 → 工具返回 → 模型最终回答”闭环，不再手工装配核心 Service。

### 关键设计

- Mock LLM Adapter 与 echo 工具通过声明 `llm`、`tools` 依赖的 Cordis 测试插件注册，测试结束随根 Context 一并释放。
- 第一次模型响应生成工具调用，Runtime 执行工具后发起第二次模型请求，第二次响应结束 Turn。
- 精确验证两次模型请求：首次只含用户消息；第二次含用户消息、Assistant 工具调用与 Tool Result；两次请求使用同一工具 Schema。
- 精确验证从 `turn-started` 到 `turn-ended` 的 13 个 Session 事件，并核对两个 `llm-requested` 快照与 Adapter 实际收到的消息一致。
- 通过 `deriveMessages()` 从 Session Surface 重建用户、工具调用、工具结果和最终回答四条模型可见消息。

### 差异与取舍

测试沿用 DeepSeek Harness 从完整 Cordis Bundle 的公开 Service API 驱动闭环的方式。当前范围只接入确定性的内存 Mock 和单个工具，不引入 Provider SDK、持久化、Goal、Job、Workspace、DAG 或 Node 调度。

### 验证

- `pnpm typecheck` 通过。
- 新增集成测试单独运行通过：1 个测试文件、1 项测试。
- 完整回归通过：13 个测试文件、86 项测试全部通过。
- `tests/integration.spec.ts` 不足 150 行，符合单文件不超过 300 行的约束。

### 下一步

进入步骤 5.3，定义最小 NodeAgent 调用边界，将节点描述转换为一次 AgentRuntime Turn，不在该层实现 DAG、证据或验证逻辑。

<a name="devlog-version-closure"></a>

## 当前版本收口记录

### 完成什么

当前版本在步骤 5.2 收口：提供商无关协议、Session 日志与 Surface、流式 LLM、工具服务、AgentRuntime、按 Session 串行的内部 Turn Inbox、Cordis 应用组合及模型—工具—模型闭环均已实现并通过验收。

本次收口同时纳入流式增量块组装、错误事件归档、截断工具调用配对、Session 观察者故障隔离等稳健性修正。

### Node 延期决策

原计划 5.3 将节点描述包装为一次 `AgentRuntime.runTurn()`。评审后确认该抽象过早：Node 应拥有持续 Session 生命周期，可能接收多轮消息并与后续 DAG、Evidence、Verification 状态协作，不应等同于单个 Turn。

现有 `AgentInbox` 只负责同一 Session 内完整 Turn 的 FIFO 串行执行，不是供 Node 或用户向运行中会话投递消息的公开 Inbox。因此 5.3 与 5.4 标记为延期，未创建占位实现或测试。

### 后续前置设计

- 定义 Session-scoped Agent 的创建、恢复、停止与结果边界。
- 定义公开消息 Inbox 及 next-turn、next-step、取消语义。
- 定义 Node、DAG、Evidence 与 Verification 的领域状态和持久化归属。
- 完成上述边界后重新规划 Node 执行器，不修改内层 AgentRuntime 的提供商无关协议。

### 验证基线

- `pnpm typecheck` 通过。
- `pnpm test` 通过：13 个测试文件、86 项测试全部通过。
- 5.2 集成测试确认两次模型请求、一次工具执行、完整 Session 事件序列及上下文重建。

<a name="devlog-phase-6-node-learning"></a>

## 阶段 6：Node 学习内容闭环

> 本文整合原 Step 6.1–6.15 的过程文档，描述阶段 6 在提交 `7cbe687` 收口时的产品契约、最终架构、关键取舍和验收证据。阶段 7 对 Search 边界的后续收缩不改写这里的历史结论。

### 1. 目标与范围

阶段 6 把通用 Agent Runtime 接入第一个真实应用切片：用户围绕一个能力 Node，在持续的 NodeSession 中完成搜索、教材生成、练习题生成、答疑和内容修改。

本阶段交付：

- `NodeId`、`ExerciseId` 及 Node、教材、题集、来源引用等领域协议；
- 可严格重放的 NodeEvent、内存 NodeStore 和 Node–Session 一对一绑定；
- 教材与题集完整替换命令，以及隐藏参考答案的学习者投影；
- `web_search`、Mock/Exa Adapter、安全错误、超时取消和有界结果；
- 每 Turn 刷新的 NodeAgent Profile、工具白名单和 Session 来源授权；
- NodeSession 的 start/send/stop、同 Node FIFO 和跨 Node 并行；
- 分层应用组合及从公开入口执行的端到端验收。

明确不在阶段 6：网页正文抓取、持久化、无状态 Grader、Attempt/Evidence/Verification、Main Agent 与 DAG、正式跨进程 Host。

### 2. 最终产品契约

#### Node 与 Session

- Node 是可描述且最终可验证的能力单元，不是章节、Turn 或 Session。
- 每个 Node 最多绑定一个持续 NodeSession；一个 Session 也只能属于一个 Node。
- NodeEvent 保存领域事实，SessionEvent 保存模型交互事实，两类日志不互相复制。
- 不同 Node 的会话、Profile、内容读取和写入必须隔离。

#### 教材与练习题

- 教材和题集是同一 Node 下的两个可编辑内容面板，不是两条会话。
- 两类内容均采用完整替换并维护独立 revision；NodeEvent revision 维护节点事实流的全局顺序。
- 参考答案属于私有判题数据；学习者投影必须剔除该字段。
- assistant 自然语言不能改变内容；只有结构化领域工具成功后才提交 NodeEvent。

#### Agent 权限

- NodeAgent 只服务当前 Node，可以搜索、解释、答疑并更新教材或题集。
- 模型不提交 NodeId；内容工具根据 Runtime 注入的 SessionId 反查唯一 Node。
- Profile 给出 per-turn 工具白名单，ToolService 执行前再次校验。
- NodeAgent 不修改 Road Map/DAG、不访问其他 NodeSession，也不能宣布 mastery。
- 未来 Grader 是不加载 NodeSession 历史的无状态调用；Verification 才能基于 Evidence 判断掌握状态。

### 3. 最终模块关系

```text
SkillWorldApp
├─ SessionStore       对话与运行事件、模型消息投影
├─ LLMService         Provider 路由与流式协议
├─ ToolsPlugin
│  ├─ ToolService     Schema、注册、执行与白名单
│  └─ Search          阶段 6 为 SearchService + SearchTool + Adapter
├─ AgentRuntime       Turn/Step 生命周期和模型→工具→模型循环
└─ NodePlugin
   ├─ NodeStore       NodeEvent 提交与快照重建
   ├─ NodeContentTools
   └─ NodeSessionService
```

阶段 7.0 已依据“单个 SearchTool 是唯一消费者”的事实删除 `ctx.search` 与动态 Adapter 注册层，改为 SearchTool 构造时注入单 Adapter。该调整属于后续边界收缩，不影响阶段 6 的 Node 契约。

### 4. 核心执行路径

```text
startLearning(nodeId, text)
  → 校验 Node；首次调用时绑定唯一 Session
  → 进入该 Session 的临时 FIFO
  → 执行时读取最新 NodeSnapshot
  → 生成 system prompt + 工具白名单
  → AgentRuntime 写入 SessionLog 并调用模型
  → web_search 返回有界、不可信标记的来源数据
  → 内容工具用 SessionId 反查 Node 并提交 NodeEvent
  → 下一 Step/Turn 从日志和最新快照继续
```

`stop(nodeId)` 只取消当前活动 Turn，不删除排队消息；服务卸载会取消活动任务，并以稳定错误拒绝尚未开始的任务。不同 Node 使用不同 FIFO，因此可以并行运行。

### 5. 状态与一致性

NodeEvent 在提交时获得全局唯一事件 ID、连续 revision 和时间戳。Store 先用完整候选事件流执行严格投影，成功后才提交并异步通知观察者。

投影器拒绝非连续 revision、创建前事件、重复创建或绑定、绑定前内容修改、内容 revision 跳跃及重复 ExerciseId。提交事件和返回快照均经过复制与递归冻结；观察者失败只记录日志，不回滚已提交事实。

### 6. Search 边界

阶段 6 的 Search 分为公共协议、执行边界、Adapter、模型输出四层：

- query 必须非空，`maxResults` 为 1–20，省略时规范为 8；
- 执行层统一超时、取消、迟到结果丢弃、结果校验、复制与冻结；
- Exa Adapter 固定 HTTPS 端点、拒绝重定向、限制响应为 5 MiB，并清洗 Provider 错误；
- 输出限制为 30,000 字符，只保留完整来源，并标记外部内容不可信；
- 密钥只由可信 Host 注入，不进入工具参数、Session、日志或模型消息。

Mock Adapter 支持确定性结果、失败和挂起。真实 Exa 冒烟测试采用显式 `--live`，只从已有本机配置在内存中读取密钥。

### 7. 关键取舍

| 早期方案 | 最终决定 | 原因 |
|---|---|---|
| LearnSession + PracticeSession | 每 Node 一个 NodeSession | 教材、练习、答疑和修改需要共享连续上下文 |
| 提前加入 learn/practice/mastery 状态机 | 只保留 Node、内容和会话 | 避免在 Grader、Evidence、Verification 尚不存在时固化伪状态 |
| Tutor 与 Assessor 两个长期 Agent | 一个持续 NodeAgent，未来另设无状态 Grader | 减少重复上下文与权限同步 |
| 模型传入 NodeId | Runtime 注入 SessionId，Store 反查 Node | 消除模型选择写入目标造成的越权路径 |
| assistant 文本解析为内容 | 结构化完整替换工具 | 可校验、可重建，失败不产生半提交 |
| `src/learning` 与 `src/node` 并存 | 统一为 `src/node` | 避免目录、服务和领域语言漂移 |

### 8. 步骤追踪

| 步骤 | 主题 | 最终产物 |
|---|---|---|
| 6.1–6.3.2 | 产品契约与范围收敛 | 单 NodeSession、内容面板、Agent/Verification 边界 |
| 6.4–6.5 | Node Store | Store、Projector、Node–Session 绑定及严格重放测试 |
| 6.6–6.8 | 内容协议与工具 | 内容事件、工具白名单、Session 授权与行为测试 |
| 6.9.1–6.10.3 | Search | 协议、执行、Mock/Exa、格式化、Tool 与完整测试 |
| 6.9.8 | 领域归并 | `learning` 收拢为 `node` |
| 6.11–6.13 | NodeAgent 与 NodeSession | 动态 Profile、FIFO、取消、隔离和生命周期测试 |
| 6.14 | 应用组合 | Session、LLM、Tools、Runtime、Node 同层根模块 |
| 6.15 | 端到端收口 | `tests/node-learning-integration.spec.ts` |

### 9. 验收与后续

阶段 6 收口时根项目 typecheck 通过，20 个测试文件、151 项测试通过；端到端场景执行 3 个完整 Turn、12 次模型调用并验证两个 Node 隔离。NodeEvent 可重建内容，SessionLog 可重建对话。正式 review 后又补充了 RPC 取消顺序、服务端任务收敛和严格 UTF-8 解码的可靠性修复。

后续依次补齐：阶段 7 Search→Fetch 调研链路、阶段 8 无状态批改、阶段 9 Evidence/Verification、阶段 10 Main Agent 与 DAG，以及持久化和前端 Kernel Host。

<a name="devlog-step-f2-2-kernel-host"></a>

## F2.2 Backend Kernel Host 与真实模型

### 做了什么

- 新增由 Electron Main 后续启动的独立 Kernel Host，使用 stdin/stdout NDJSON 承载共享 Stream RPC v1，stdout 只写协议帧，诊断日志只写 stderr。
- 新增 Qwen/OpenAI Chat Completions SSE Adapter，把正文、reasoning、工具调用、usage 和 finish reason 翻译为后端公共 `StreamChunk`；凭据只从 Host 环境读取。
- 为 `AgentRuntime` 增加受控的 `started` 与正文 delta 观察出口，并实现 `agent.turn` Handler；桌面首版固定 `toolNames: []`。
- 新增可脚本化 Mock Host，以及 Adapter 模拟 HTTP、Handler、stdio、取消、断流和真实子进程生命周期测试。

### 关键决策

- `Kernel Host` 是进程和资源所有者，`StreamRpcServer` 只是其中的协议组件；Host 使用现有 `createApp()`，不复制 Agent 循环。
- reasoning 继续参与后端响应组装和 Session 记录，但不进入 F2.1 的正文事件。可见正文发布后若流中断，不再重试该请求，避免 UI 拼接重复前缀；尚未发布正文的瞬时失败仍沿用原重试策略。
- Qwen 请求默认显式发送 `chat_template_kwargs.enable_thinking=false`，避免本地模型只产生 reasoning 后以 `length` 结束；Host 默认限制为 8192 个输出 token，可在 1–65536 内显式调整。
- Agent 业务失败使用 `failed` 事件，传输/协议失败仍使用 RPC error；`max-tokens` 映射为 `truncated`，取消映射为 `cancelled`。

### 坑与发现

- stdin EOF 会触发 Server 收敛并取消仍在执行的请求，因此正常父进程必须保持 Host stdin 打开到应用退出。
- SSE 字节块与事件边界不一致，解析器必须保留半个 UTF-8/事件缓冲；没有 finish reason 的正常 EOF 被 Runtime 识别为断流。
- 单个 SSE 事件最多 1,048,576 个字符；跨字节块累积的未终止事件一旦超限即以安全 `TRANSPORT` 错误结束，避免损坏 Provider 无限占用内存。
- 参考 `deepseek-harness/packages/core/agent-loop/src/agent.ts` 的单一取消信号、正文 chunk 与终态收敛，以及 `deepseek-harness/packages/llm/llm-deepseek/src/{adapter,translate,serialize}.ts` 的请求快照、reasoning 分离和 HTTP/SSE 错误分类。当前 MVP 未采用 chunk 持久化、Gateway、Waterfall、多 Carrier、重连或图片能力。

### 启动与验证

- 真实 Host：`pnpm host`。配置项为 `LLM_BASE_URL`、`LLM_MODEL`、可选 `LLM_API_KEY`、`LLM_MAX_TOKENS` 和 `LLM_ENABLE_THINKING`；后两项默认分别为 `8192` 与 `false`。
- Mock Host：`pnpm host:mock`。可通过 `SKILLWORLD_MOCK_MODE`、`SKILLWORLD_MOCK_TEXT`、`SKILLWORLD_MOCK_CHUNK_CHARS` 和 `SKILLWORLD_MOCK_DELAY_MS` 编排。
- 根后端测试 23 个文件、169 项通过；共享 RPC 测试 2 个文件、11 项通过；`pnpm build` 通过。

### 下一步

前端进入 F2.3，在 Electron Main 中启动并监督 Host，建立 Client 侧 stdio Transport 和请求路由。

<a name="devlog-phase-7-fetch"></a>

## 阶段 7：Fetch 网页读取与调研闭环

> 整合 Step 7.0–7.9，以提交 `294d624` 的最终行为为准。早期截断方案已由完整正文契约替代；附录保留各步原始记录作为历史，不能用其中旧行为指导当前开发。

### 最终契约与架构

NodeAgent 已打通 `web_search → web_fetch → 教材/练习题提交 → 再次调研与修改`。Fetch 结果进入 SessionLog 和下一次模型请求，NodeEvent 只记录领域工具提交的最终内容。

- Search 已删除 `ctx.search` 与动态 Adapter 注册表，改由 SearchTool 构造时注入单个 Adapter。
- Tools 根只公开 `ctx.tools`。FetchCore 是内部普通对象，不继承 Cordis Service，不增加公开 Fetch Adapter 或 `ctx.webFetch`。
- 模型只提交 URL；结果包含最终 URL、HTTP 状态与 HTML 或 Markdown/纯文本正文。可信配置控制网络策略、超时和预算。
- 传输、解码、Core 正文、HTML 转换及最终模型输出必须全部满足预算；超限返回 `response-too-large`，不返回残缺前缀，不再提供 `truncated` 字段。
- HTML 转为 Markdown，清除脚本、样式、嵌入对象与隐藏节点，输出标记为不可信外部数据。PDF、二进制媒体、浏览器渲染和登录态不在本阶段范围内。

### 安全与生命周期

URL 限 HTTP(S)，拒绝嵌入凭据；校验 IPv4、IPv6、映射地址及 NAT64 目标。完整 DNS 答案中出现非公网地址即拒绝，实际连接固定已验证地址，同时保留原 Host/TLS SNI。每跳重定向重新校验 URL、同源性和 DNS；不读取 Cookie、Authorization 或环境认证。

默认响应上限 5 MiB、解码/Core 正文 100,000 字符、模型输出 60,000 字符、同源重定向最多 5 跳。恰好达到字节预算时仍需确认 EOF；额外字节导致失败。HTML 转换可能膨胀，因此转换结果和最终输出都需限制。

FetchCore 每次调用独立拥有 AbortController、deadline、timer 与监听器；默认超时 30 秒，配置最大 5 分钟。预取消不启动底层调用，超时/取消后拒收迟到结果并处理迟到 rejection。HTTP 在所有退出路径释放 Body 与私有 Dispatcher；工具卸载取消在途工作。协作取消不等于强停不合作实现。

FetchError 将固定 modelMessage 与内部诊断/cause 分离。Mock 仅替换底层读取，仍经过真实 Core 校验、冻结、超时和取消。Node 白名单扩展时，细粒度 NodeSession 测试也必须安装相应 Mock 工具。

### 步骤与验收

| 步骤 | 交付 |
|---|---|
| 7.0 | Search 边界收缩 |
| 7.1–7.2 | Fetch 协议、稳定错误、校验与执行边界 |
| 7.3–7.4 | URL/IP/DNS 策略、固定连接、HTTP 与有界响应 |
| 7.5–7.7 | Mock、HTML 转换、FetchTool、Tools 根与 Node 接入 |
| 7.8.1–7.8.2 | Core/网络/HTTP/工具安全测试 |
| 7.9 调研收口 | 公开入口调研闭环、显式真实网络冒烟 |
| 7.9 完整正文补强 | 废弃截断，补充各层超限失败断言 |

历史计划将调研收口与完整正文补强均编号为 7.9，此处用名称区分。最终历史验收为 Fetch 专项 5 个文件、29 项测试，全项目 28 个文件、198 项测试，typecheck 与 build 通过；早期记录的 28/197 项是补强前计数。本次文档合并未重跑代码测试。

真实 `https://example.com` 冒烟被 `blocked-url` 拒绝，未绕过 DNS/代理返回非公网地址的安全规则。公网成功仍需在兼容固定目标校验的环境复验。提交 `294d624` 的 Codex 审查未发现需要修复的具体问题。

### 下一步

按 [阶段 8 规划](AgentCore.md#devlog-phase-8-file-tools-plan) 进入 8.1 文件工具协议与错误：确定 `read/find/write/edit` 输入、分页结果、Session 相对路径和稳定错误。后续实现受控 IO、工具注册与 Fetch spill。NodeAgent 默认仅获得 `read/find`，教材和题集仍通过领域工具修改。

spill 只能保存已经完整取得的正文，不能恢复 HTTP 层拒绝或截断的数据。无状态批改、Attempt/Evidence/Verification、Main Agent 与 DAG 已顺延为阶段 9–11。

### 附录：分步历史记录

以下内容仅用于追溯当时决策；其中“截断”“省略标记”和旧阶段编号，以本文最终契约及当前 backend-plan.md 为准。


#### 原记录：41-devlog-step-7-0-search-tool-boundary.md

#### Step 7.0 Search Tool 边界收缩开发记录

##### 做了什么

- 删除 `src/tools/builtins/search/service.ts` 及 `ctx.search` Cordis Service。
- SearchTool 改为在构造时接收单个 SearchAdapter 和可选超时，直接调用普通 `executeSearch` 函数。
- `executeSearch` 接管请求规范化、Adapter 校验、结果复制冻结、超时、取消和未知错误归一化。
- ToolsPlugin、Node 测试、Search 工具测试和真实 Exa 冒烟脚本改为通过 SearchTool 配置注入 Adapter。
- 原 `tests/search-service.spec.ts` 替换为 `tests/search-execution.spec.ts`，删除无实际消费者支撑的动态注册与 Provider 路由测试。

##### 关键决策

- Cordis 只暴露跨插件共享的 `ctx.tools`；具体工具不再各自暴露 Service。
- Search 的 Provider 选择由可信 Host 在构造 Adapter 时完成，不在应用 Context 内维护动态注册表。
- 未配置 Adapter 时仍注册 `web_search`，保证 Node 白名单中的工具 Schema 稳定，执行时返回固定的 Provider 不可用错误。

##### 坑与发现

- Cordis 会自动清理 `ctx.effect`，但普通插件返回函数不适合承载额外的在途取消；生命周期 AbortController 和工具注销必须放进同一个 effect 清理函数。
- 移除四类动态注册/路由场景并新增工具卸载取消场景后，完整测试由 151 项调整为 150 项，所有当前行为均通过。

##### 下一步

进入 Step 7.1，定义与 Node、Cordis 和 HTTP 实现无关的 Fetch 公共协议与安全错误。


#### 原记录：43-devlog-step-7-1-fetch-protocol.md

#### Step 7.1 Fetch 公共协议与错误开发记录

##### 做了什么

- 新增 `src/tools/builtins/fetch/types.ts`，定义 URL 请求、最终响应 URL、HTTP 状态、截断标记及 HTML/文本正文联合类型。
- 文本正文显式区分 Markdown 与纯文本；HTML 保持原始来源形态，留给后续工具展示层转换。
- 新增 `src/tools/builtins/fetch/errors.ts`，定义 FetchError、封闭错误码和固定模型可见消息。

##### 关键决策

- Fetch 协议不定义 Adapter、Provider 或 Cordis Service；后续由 Tools 根内部的普通 FetchCore 直接实现读取能力。
- 超时、字节上限、字符上限和重定向策略属于执行配置，不进入模型可选的 FetchRequest。
- FetchError 的内部 message/cause 可保留诊断，模型只能读取由错误码映射的固定 modelMessage。

##### 坑与发现

- Markdown 与纯文本虽然都能直接返回模型，但显式 format 能避免后续格式层重复转换或误判 HTML。
- 非 2xx 状态暂不定义为协议错误；FetchResult 保留 statusCode，具体 HTTP 实现在 7.4 确定响应接纳规则。
- 设计复审后删除了只有单实现却携带身份字段的 FetchAdapter；测试替换点收缩为 FetchCore 或其底层请求函数，不形成公开架构层。

##### 下一步

进入 Step 7.2，实现不依赖 Cordis 的 FetchCore、请求/结果校验、复制冻结、超时、取消和单次调用边界。


#### 原记录：44-devlog-step-7-2-fetch-core.md

#### Step 7.2 FetchCore 与校验边界开发记录

##### 做了什么

- 新增 `src/tools/builtins/fetch/core.ts`，实现不继承 Cordis Service 的内部 FetchCore。
- FetchCore 构造时接收匿名底层读取函数和可信配置，一次 `fetch()` 调用独立拥有 AbortController、deadline、timer 与监听器。
- 新增 `src/tools/builtins/fetch/validation.ts`，规范化 URL 请求，校验最终 URL、HTTP 状态和正文联合类型，并截断、复制、冻结结果。
- 未知底层异常统一收敛为不泄露 cause 的 `network-failed`；已经分类的 FetchError 保持原错误码和安全模型消息。

##### 关键决策

- 底层读取函数是 FetchCore 的匿名构造依赖，不命名为 Adapter、Provider 或 Cordis Service，也不注册 Context 属性。
- 默认超时为 30 秒，最大 5 分钟；默认正文预算为 100,000 字符，可信配置最大允许 1,000,000 字符。
- 请求与返回 URL 的基础长度上限为 2,048；HTTP(S)、内网地址和连接目标等完整网络策略继续由 7.3 负责。

##### 坑与发现

- 取消必须在请求校验和底层调用前检查，避免预取消请求启动任何外部副作用。
- 底层 Promise 即使在超时或取消后才拒绝也必须挂接处理器，避免迟到 rejection 变成未处理异常；核心只是不再接纳迟到结果，不声称能强停不合作函数。
- Markdown 和纯文本不需要 HTML 转换，但仍是不可信外部数据，协议注释已明确这一点。

##### 下一步

进入 Step 7.3，实现 URL 预检、IPv4/IPv6/NAT64 公共地址判定、完整 DNS 集校验和实际连接地址固定。


#### 原记录：46-devlog-step-7-3-fetch-network-policy.md

#### Step 7.3 URL 与公共网络策略开发记录

##### 做了什么

- 新增 `src/tools/builtins/fetch/policy.ts`，限制 URL 长度、HTTP(S) 协议和内嵌凭据，并提供规范化同源判断。
- 新增 `src/tools/builtins/fetch/network.ts`，校验完整 DNS 地址集、IPv4/IPv6/映射地址及 NAT64 目标，并通过 Undici 自定义 lookup 固定实际连接地址。
- DNS 等待与固定连接均贯穿 AbortSignal；请求返回独立 close()，由后续 HTTP 实现在读取或取消响应体后释放私有 Dispatcher。
- 精确加入 `ipaddr.js@2.5.0` 与 `undici@8.10.0`，保留并行 Kernel Host 已加入的根包脚本与其他依赖变更。

##### 关键决策

- 只要同一主机名的 DNS 答案中包含一个非公网或非法地址，整个目标即被拒绝，不从混合结果中挑选可用地址。
- DNS 只解析一次；实际 HTTP Host 与 TLS SNI 保留原主机名，而连接 lookup 只能返回已经验证的固定地址，防止 DNS rebinding。
- RFC 7050 发现当前网络的 DNS64 前缀，并按 RFC 6052 提取 NAT64 内嵌 IPv4；翻译后指向内网的地址同样拒绝。
- network.ts 只提供安全网络原语，不暴露 Cordis Service，也不读取 Cookie、代理凭据或环境认证。

##### 坑与发现

- WHATWG URL 的 IPv6 hostname 保留方括号，交给 IP 解析器前必须移除，固定连接时再保留 URL 原始主机语义。
- 调用方取消与 DNS 原始失败可能同时发生；错误收敛必须优先返回 aborted，避免原始 resolver 异常越过安全错误协议。
- 地址固定只能防止连接阶段再次解析；重定向的每一跳仍必须在 7.4 重新执行 URL、DNS 和同源检查。

##### 下一步

进入 Step 7.4，实现 FetchCore 使用的匿名 HTTP 读取函数、同源重定向循环、响应类型与字符集分类、有界流读取和资源释放。


#### 原记录：47-devlog-step-7-4-http-fetch.md

#### Step 7.4 HTTP Fetch 实现开发记录

##### 做了什么

- 新增 `http.ts`，构造 FetchCore 使用的匿名 HTTP 读取函数，逐跳重新解析并固定同源重定向目标。
- 新增 `response.ts`，分类 HTML、Markdown 与纯文本，按声明和实际字节流限制正文，并按 charset 解码和字符预算截断。

##### 关键决策

- 请求只发送固定 User-Agent 与 Accept，不读取 Cookie、Authorization 或模型请求头；跨源重定向要求新的工具调用。
- 默认响应上限 5 MiB、解码正文 100,000 字符、同源重定向 5 跳；所有路径取消 Body 并关闭私有 Dispatcher。

##### 坑与发现

- 恰好填满字节预算不代表截断，必须继续读取一次确认 EOF；只有实际丢弃字节才设置 truncated。

##### 下一步

实现确定性 Mock FetchCore。


#### 原记录：48-devlog-step-7-5-mock-fetch-core.md

#### Step 7.5 Mock FetchCore 开发记录

##### 做了什么

- 新增继承真实 FetchCore 的脚本化 Mock，支持结果、异常、挂起、请求记录和剩余脚本计数。

##### 关键决策

- Mock 只替换匿名底层读取函数，仍经过真实 Core 的请求校验、超时、取消、结果冻结和错误归一化。

##### 坑与发现

- 挂起脚本使用一次性 AbortSignal 监听器，不创建 timer 或系统句柄。

##### 下一步

实现 HTML 转换、输出预算和 FetchTool。


#### 原记录：49-devlog-step-7-6-fetch-tool.md

#### Step 7.6 HTML 转换与 FetchTool 开发记录

##### 做了什么

- 使用 Turndown 与 GFM 插件把有界 HTML 转为 Markdown，并删除脚本、样式、嵌入对象和隐藏节点。
- 注册 `web_fetch`，输出最终 URL、HTTP 状态、不可信内容声明和截断提示。

##### 关键决策

- HTML 转换前限制输入和最大 512 层嵌套，转换失败返回固定省略标记，不把原始活动标记交给模型。
- 最终模型输出默认最多 60,000 字符；工具卸载通过同一 Cordis effect 取消在途 FetchCore。

##### 坑与发现

- 网络流需要分块读取，但 HTML→Markdown 必须在有界前缀上整体解析，因为标签、列表和表格状态会跨字节块。

##### 下一步

将 FetchTool 接入 Tools 根与 Node 白名单。


#### 原记录：50-devlog-step-7-7-fetch-integration.md

#### Step 7.7 Tools 与 Node 接入开发记录

##### 做了什么

- ToolsPlugin 默认组合安全 HTTP FetchCore 和 FetchTool，同时允许测试传入自有 MockFetchCore。
- NodeAgent 白名单增加 `web_fetch`，Profile 要求先 Search 发现来源，再 Fetch 读取最有用页面后提交内容。

##### 关键决策

- 不新增 `ctx.webFetch`；只有公共 `ctx.tools` 对 Cordis 暴露，FetchCore 始终是 Tools 根内部对象。

##### 坑与发现

- NodeSession 单测直接组装细粒度插件，因此白名单增加工具后必须同步安装 Mock FetchTool，否则严格 Schema 选择会拒绝未知工具。

##### 下一步

验证 Core、网络、HTTP 与工具安全边界。


#### 原记录：51-devlog-step-7-8-1-fetch-core-network-tests.md

#### Step 7.8.1 FetchCore 与网络测试开发记录

##### 做了什么

- 新增 Core 与网络测试，覆盖请求/结果冻结、正文截断、分类错误、预取消、调用中取消、超时和迟到结果。
- 覆盖 URL、IPv4/IPv6/映射地址、NAT64、混合 DNS、DNS 取消、固定 lookup 和真实本地 Undici 连接。

##### 关键决策

- 安全网络测试不访问公网；本地服务器只用于证明固定地址连接不会重新解析 URL hostname。

##### 坑与发现

- 固定连接函数接受已经验证的地址集合，公网校验责任位于唯一调用路径 `resolvePublicAddresses`。

##### 下一步

验证 HTTP 响应与模型工具输出。


#### 原记录：52-devlog-step-7-8-2-fetch-http-tool-tests.md

#### Step 7.8.2 HTTP 与工具测试开发记录

##### 做了什么

- 新增 HTTP 测试，覆盖三类文本、非 UTF-8 charset、二进制拒绝、声明/流式超限及同源、跨源和超额重定向。
- 新增工具测试，覆盖 Schema、HTML 清理、Markdown 输出预算、白名单、安全错误和卸载取消。

##### 关键决策

- HTTP 测试替换内部网络方法并使用真实 Undici Response，不依赖公网或代理状态。

##### 坑与发现

- 工具生命周期取消与调用方信号含义不同；卸载需要收敛在途工作并返回固定取消文本，但不伪装成用户主动取消。

##### 下一步

完成公开入口调研闭环验收。


#### 原记录：59-devlog-step-7-9-complete-fetch.md

#### Step 7.9 Harness 风格完整正文语义开发记录

##### 做了什么

- `web_fetch` 不再返回任何截断前缀；响应字节、解码文本、Core 正文、HTML 转换结果或模型输出超过预算时，统一返回 `response-too-large`。
- 删除 Fetch 结果中的 `truncated` 状态；只有完整 HTML、Markdown 或纯文本才能到达 Agent，上游网页无法完整保留时不制造残缺结果。
- 补充传输流、解码文本、Core 校验和工具输出的超限测试，并保留 Search→Fetch→Node 内容的集成验证。

##### 关键决策

- 对齐 DeepSeek Harness 的“一次 Fetch 获取正文”职责边界，但不在本 Step 复制其通用工具结果 spill；Harness 的 spill 只能读取 Fetch 已取得的结果，也不能恢复 Provider 已截断的网页内容。
- `spill + read` 延后为独立阶段：它需要临时结果存储、生命周期清理、访问授权和受控 offset/limit 协议，不能作为 Fetch 超限时的隐式副作用。

##### 坑与发现

- HTTP 的 `Content-Length` 可能缺失，因此流式读取必须在恰好达到预算后继续读到 EOF；一旦收到额外字节立即取消并报超限，不能返回已收集前缀。
- HTML 转 Markdown 后可能比源文本更长，因此最终模型输出预算也必须作为完整文档门槛检查。

##### 下一步

后端进入阶段 8 无状态练习批改 MVP；出现真实长工具结果阅读需求后，再单独设计 Harness 风格的 spill 与 `read`。

<a name="devlog-tool-availability"></a>

## 19：桌面工具可用性排查（2026-09-14）

> 本记录原为 `backend-plan.md` 第 12 节“后端维护记录”，2026-10-15 文档整理时移入开发记录，内容未改写。属于既有能力维护，不推进计划 Step。

### 一、工具白名单修复

- 做了什么：按用户要求排查现有工具注册与桌面模型可见性，修复配置 Exa 后普通桌面回合仅能看到 `web_search` 的问题。修改 `src/host/config.ts`、`tests/host/turn.spec.ts`，新增 `tests/host/tools.spec.ts`。属于既有能力修复，不推进 Phase 9 Step。
- 关键决策：普通桌面回合显式开放 `web_fetch`；配置 Exa 时增加 `web_search`；配置 `NAVO_FILE_CWD` 时增加 `read`、`shell`、`edit`、`write`。保留 Node 专属工具的作用域，不将整个注册表直接暴露给普通会话。复用现有注册与回合链路，不修改前端或 RPC 契约。
- 坑与发现：Search 和 Fetch 默认均已注册，但原 Host 搜索白名单遗漏其他工具；未配置搜索时原先不传白名单，又会暴露缺少 Adapter 的搜索和 Node 专属工具。文件工具注册本身依赖显式工作目录配置。现有配置测试还发现 `boundedInteger` 漏返解析值，一并恢复 `return parsed`。
- 验证：Host 配置与新增工具测试共 13 项通过；四种 Search/File 配置组合检查真实应用注册表，并经过 v2 Handler 与 AgentRuntime 检查 Mock 模型实际收到的 Schema；`pnpm typecheck` 通过。未调用真实搜索/网络服务，未执行文件写入或 Shell，未验收正在运行的桌面实例。
- 下一步：启动桌面应用前按需设置 `NAVO_FILE_CWD` 为已有绝对目录并重启，复验模型工具调用。无新增待落实契约；交付回复提供配置、注册、模型筛选链路的代码导读。该维护记录不推进 Phase 9。

### 二、系统提示词补充排查

- 桌面 Host 当前系统提示词只有 `You are Navo, a concise and helpful AI agent.`。v1/v2 Handler 均将它传入 Runtime，Session 将其作为首条 system 消息，Qwen Adapter 保留该角色和内容；工具 Schema 独立传输，不由系统提示词决定可用工具集合。
- 内容缺口：没有明确工具执行与结果验证工作流，没有提供已配置文件工作目录，也没有说明搜索与全文获取、Fetch 长文落盘后继续读取之间的配合。工具描述已经提供部分局部规则，不能据此断言模型一定不会调用工具；真实行为仍需模型验收。
- 排查时 Node Profile 仍为 SkillWorld 学习节点身份；已在 F9.2 泛化为通用工作节点，普通桌面入口仍不调用该 Profile。
- 验证：`tests/session/messages.spec.ts` 四项通过，覆盖 system 消息前置且不写入历史 Surface；其余传递链路为源码检查，未进行真实模型实验。

### 三、文件工具默认启用修复

- 做了什么：修复未设置 NAVO_FILE_CWD 时桌面只暴露 Web 工具的问题。修改 `src/host/config.ts`、`tests/host/file-config.spec.ts`、`tests/host/turn.spec.ts`、`tests/host/tools.spec.ts`；属于既有能力维护，不推进计划 Step。
- 关键决策：Host 默认使用 process.cwd()，显式 NAVO_FILE_CWD 仍覆盖默认且空值继续报错；本地四工具始终加入模型名单，现有 main.ts 创建并校验文件环境后注册工具。Electron 现有启动目录为仓库根目录。工作目录是相对路径基准，不是文件沙箱。
- 坑与发现：此前只修复白名单，仍要求手动提供目录；缺省时注册和模型可见性同时缺失。测试现覆盖有无搜索配置、有无显式目录四种组合，并通过真实 Runtime 执行 read 读取 package.json，断言成功事件和结果回传模型；模型使用 Mock。
- 验证：相关 16 项测试与 pnpm typecheck 通过。未执行 Shell 或写文件，未验收真实模型和正在运行的 Electron。未修改前端、RPC、WebFetch 网络限制或其他进行中的领域改动。
- 下一步：重启 Electron 使 Host 重新读取配置；无新增待落实契约，完成回复交付配置与执行链路导读。

<a name="devlog-phase-8-file-tools-plan"></a>

## 阶段 8：通用文件工具与网页结果留存（合并记录）

> 本文整合阶段 8 的规划、调研、Step 8.1–8.5 开发记录与最终验收，以阶段结束时的代码行为为准。早期记录中曾设计独立 `find`、严格 Session 相对路径和模型选择 create/overwrite，这些方案均已被后续实现替代。

### 当前工具面

阶段 8 采用 Pi / DSH 风格的四个模型工具：

```text
read   已知文本读取
shell  路径发现、搜索与命令执行
edit   已有文本的局部精确替换
write  新建或整文件替换
```

模型层不提供独立 `find`。文件发现交给 `shell`；`read` 只读取已知路径；`edit` 负责 targeted change；`write` 只接收 `path + content`，不让模型选择 create/overwrite。

### 文件环境

代码使用 `FileEnvironment` 表示一次文件工具调用所在的执行环境，目前只固化 `cwd`。宿主通过 `resolveFileEnvironment(sessionId)` 为工具提供该环境；相对路径基于 `cwd`，绝对路径保留当前执行环境语义。Session ID 不自动形成物理目录，也不把“有 cwd”误当成沙箱。

8.3 起文件能力由宿主显式启用：`ToolsPluginConfig.file` 缺失时不注册 `read/shell/edit/write`，不会默认暴露 `process.cwd()`；Kernel Host 只有设置 `SKILLWORLD_FILE_CWD` 时才创建文件环境。当前 Host 内 Session 共享这一 cwd，未来宿主可以只替换 resolver 来实现不同 Session 到不同工作区的映射。

### 8.4：观察与版本安全

8.4 将 8.2.5 的“完整观察”升级为“完整观察某一个文件版本”。本地 `FileVersion` 是 opaque freshness token：

```text
FileVersion = dev + ino + size + mtimeNs
```

`dev + ino` 描述本地文件对象身份，`size + mtimeNs` 提供低成本 freshness 信号。该 token 用于 optimistic concurrency，不是密码学内容摘要；当前阶段不使用 SHA，也不承诺跨进程原子 CAS。

`read` 在打开文件后取得初始版本，完成文本扫描后再次检查打开句柄和 canonical target；读取期间若文件发生变化则返回 `stale-version`，不会建立 observation。分页读取只累计同一版本的 coverage：若后续分页来自新版本，旧 coverage 会被丢弃，不能把 V1 的前半页和 V2 的后半页拼成完整观察。

```text
Read V1
  ↓
coverage(V1)
  ↓
只有 1..EOF 全部来自 V1
  ↓
Observation(path, V1)
```

### Edit / Write 的 optimistic guard

已有文件的模型侧修改必须基于同一 Session 的完整 observation。`edit` 与已有目标的 `write` 在 canonical target 上进入目标级串行区，并比较：

```text
observedVersion == currentVersion ?
  ├─ no  → stale-version，丢弃旧 observation，要求重新 read
  └─ yes → 构造 staging → 提交前再检查版本 → atomic publish
```

因此两个 Session 即使都观察了 V1，也不能同时静默提交：同目标结构化修改在当前进程内串行，第一个提交后目标成为 V2，第二个进入临界区时会因 stale-version 失败。

`edit` 的 `oldText` 唯一匹配仍保留，但它只负责“改哪里”；版本 guard 负责“是不是还在修改自己读过的那个版本”。

### 新文件的并发创建

目标不存在时不能使用“先 exists 再 rename”的检查，因为检查与提交之间存在 create race。8.4 为 create 路径增加 `create-if-absent` 发布：完整内容先写 sibling staging，随后通过同文件系统 hard-link 提交；若目标已经出现，提交以 `EEXIST` 失败，不覆盖并发创建者。

```text
staging complete
  ↓
link(temp, target)
  ├─ success → target 原子出现
  └─ EEXIST  → reject，不覆盖
```

替换已有文件仍使用 sibling staging + fsync + close + rename；提交前版本 guard 只覆盖当前进程协调与常规外部 stale detection，不宣称提供跨进程 compare-and-swap。

### Shell 边界

Shell 在 8.4 中保持独立执行能力，不加入 FileObservationStore，也不参与 FileMutationCoordinator：

```text
Structured File Tools             Shell
read/edit/write                    command execution
     │                                  │
observation/version                     │
atomic mutation                         │
     └──────── filesystem ──────────────┘
```

`cat`、`head`、Python `open()` 等 Shell 内读取不会建立受信任 observation；Shell 执行本身也不会因为“可能修改文件”而全局清空 observation。若 Shell、IDE 或其他外部 actor 实际修改了目标，后续结构化 Edit/Write 会通过版本比较得到 `stale-version`。

Shell 能访问哪些文件、是否只读、是否需要 approval/escalation 属于后续 Sandbox 能力，不在 Phase 8 伪装为已实现。

### Fetch spill

8.3 已将 Fetch 的完整正文与模型内联预算分离：超出模型预算且启用了文件环境时，完整格式化正文原子写到 `web/fetch-*.md`，模型只收到有界 preview、`file_path` 和继续 `read` 的提示。

8.4 后 Fetch spill 的新文件发布也使用 `create-if-absent`；它不调用模型层 `write`，也不自动建立 observation。Agent 若要修改 spill 文件，仍需先通过 `read` 完整观察。

### 阶段顺序与状态

```text
8.1  文件协议与错误                         ✅
8.2  read / shell / edit / write            ✅
8.3  Tools 根、Node 白名单、Fetch spill      ✅
8.4  文件版本与并发安全                      ✅
8.5  本地 Node 24 + pnpm 最终工程验收        ✅
```

8.5 已在干净本地环境完成 `pnpm install --frozen-lockfile`、typecheck、全量测试与 build，并验证 Search→Fetch→spill→Read、Read→Edit/Write、stale-version、并发写、并发创建与取消场景。首轮全量测试暴露文件工具注册缺少 `tools` 注入声明，修复后 47 个测试文件共 324 项全部通过。

### 分步交付记录

#### 8.1 文件协议与路径语义

8.1 最初定义 `read/find/write/edit` 的 Schema、请求、结果、协议预算和稳定 `FileError`，随后依据 Pi Coding Agent 调研收口为 `read/write/edit`，文件发现交给 `shell`。模型不能传入 `sessionId` 或工作区根；工具 Schema 只承担结构校验，路径定位、大小、文本和条件字段由执行边界校验。

路径契约从“只允许 Session 相对路径”修订为执行环境语义：相对路径基于 Session 固化的 `cwd`，绝对路径保留原语义；Session ID 不形成物理目录。现存目标通过真实路径形成 canonical identity，缺失叶子基于已存在的真实父目录定位；符号链接归一到真实目标。路径解析不是沙箱授权。

`FileError` 将内部 `message/cause` 与固定模型文案分离，不向模型回显绝对路径或底层异常。协议测试验证模型不能伪造 Session 或工作区信息，废弃的 `find` Schema 和提示也已移除。

#### 调研结论：Pi 与 DeepSeek Harness

Pi 默认提供 `read/bash/edit/write`，`grep/find/ls` 是可选只读工具；未启用这些可选工具时，Agent 通过 Shell 发现路径，再用 `read` 读取已知文件。阶段 8 因此采用四工具面，不建立独立 `find`。

Read 采用 DeepSeek Harness（DSH）的普通文件预检、大小分流、结构化窗口和独立模型投影，但直接使用 Node 文件句柄，不引入 `ctx.fs`、Provider 或远程文件系统。Shell 采用 DSH 的有界尾部输出、PowerShell 解析、超时/取消分类和进程树终止算法，但不引入 `ctx.shell`、后台作业、Sandbox、approval 或原生 FFI。

文件版本参考 DSH 的高精度 stat token；本项目使用 `dev:ino:size:mtimeNs`，未纳入 `ctimeNs`，也不使用内容 hash。最终装配遵循 Cordis `ctx.inject` 的服务依赖生命周期；由于 `ToolsPlugin` 自己创建 `ToolService`，文件工具只在内部注册边界条件注入 `tools`，而不是让根插件静态依赖自己创建的服务。

#### 8.2.1 工作区定位与文件目标

宿主通过 `resolveFileEnvironment(sessionId)` 提供固化、规范化且存在的绝对 `cwd`。相对路径以该目录为基准，绝对路径按执行环境定位；共享同一 `cwd` 的 Session 对同一物理文件得到同一 canonical target，不同 `cwd` 的相对路径互不混淆。

现存符号链接沿真实目标归一化；缺失目标只允许在已存在父目录下形成待创建目标。此层只负责目标身份，不承担文件内容 IO 或权限沙箱。

#### 8.2.2 纯文本 Read Tool

`read` 完成普通文件预检、严格 UTF-8 解码、BOM/CRLF 处理、行窗口、结构化结果和模型文本投影。小文件按已知大小读取，大文件按 64 KiB 分块，两条路线共享窗口与预算语义；默认 200 行、最多 1000 行，模型正文连同路径、行号和 continuation 不超过 30,000 个 UTF-16 代码单元。

读取扫描到 EOF 以得到准确总行数并验证全文，只保留目标窗口和有界片段。第一条目标行无法放入预算时返回明确错误，后续行放不下时给出下一次读取位置。严格拒绝非法 UTF-8、NUL 和残缺尾序列；取消贯穿路径解析、文件操作和关闭句柄。

分页结果按同一文件版本累计 coverage，只有从第 1 行到 EOF 全部来自同一版本才建立完整 observation；读取期间目标变化返回 `stale-version`，不建立观察。

#### 8.2.3 Shell Tool

`shell` 在 Session `cwd` 中执行命令，参数为必填 `command` 和可选 `timeoutMs`（1–600000，默认 120000）。stdout/stderr 各自保留最后 64,000 字节，结果区分退出码、信号、超时和取消；超时是带标记的命令结果，用户取消收敛为 `cancelled` 工具失败。

Windows 优先 PowerShell 7，再回退 Windows PowerShell；其他平台使用 bash。Windows 通过 `taskkill /T /F` 结束进程树，POSIX 使用独立进程组 `SIGTERM` 后升级 `SIGKILL`。子进程环境剔除名称匹配密钥、密码、Secret 或 Token 的变量。

PowerShell 命令末尾追加换行和 `exit $LASTEXITCODE`，保留原生命令退出码。Windows 不从 PATH 猜测 bash，避免误入 WSL 文件系统命名空间。Shell 不产生可信文件 observation，也不加入结构化文件修改协调器。

#### 8.2.4 Edit Tool

`edit` 读取现有普通文本文件，对非空 `oldText` 执行唯一字面替换；不存在、多次或重叠命中均拒绝修改，不做 Unicode 或换行归一化，空 `newText` 表示删除。源文件、请求文本和结果均受严格 UTF-8、NUL、孤立代理项与 5 MiB 边界约束。

修改写入同目录 staging，按 64 KiB 分块检查取消，随后保留权限、`fsync`、关闭句柄并原子发布。最终提交前失败或取消会清理 staging；提交成功后不把迟到取消伪报为失败。

#### 8.2.5 Write Tool

`write` 只接收 `path + content`：目标不存在时创建，目标存在时整文件替换，模型不选择 create/overwrite。已有文件必须先由同一 Session 完整 `read`，否则返回 `not-observed`；新建或成功写入后刷新当前 Session 的完整 observation，不同 Session 不共享观察。

Edit 与 Write 共用 sibling staging、分块写入、取消、权限、`fsync`、关闭、原子发布和失败清理。新建目标通过 `create-if-absent` 发布，若并发创建者已经提交则返回冲突，不静默覆盖。

#### 8.2.6 工具结果出口

`ToolOutput` 收口为单臂 `{ content: string, artifact?: JsonValue }`。`ToolService` 只校验字符串 `content` 并投影为文本块，成功结果可携带可选 artifact；现有工具统一返回 `{ content }`，不再维护字符串、文本块数组和对象三种等价出口。

`artifact` 在本阶段只定义协议，尚未接入 Session 事件、RPC 或前端消费。脚本不在根 `tsconfig.include` 中，因此相关工具返回形态通过静态扫描同步修正。

#### 8.3 Tools 根、Node 白名单与 Fetch spill

文件能力改为宿主显式配置。`ToolsPluginConfig.file` 存在时，四个文件工具共享 FileEnvironment 和 FileObservationStore；缺失时不注册工具，也不默认开放 `process.cwd()`。Kernel Host 只有设置 `SKILLWORLD_FILE_CWD` 才启用该能力。

NodeAgent 根据实际注册状态只增加 `read`，不获得 `shell/edit/write`；教材和题集仍只能由领域工具修改。Fetch 完整正文超过内联预算时，内部原子写入 `web/fetch-*.md`，模型只收到有界 preview、`file_path` 和继续读取提示。spill 创建不自动建立 observation，留存失败与网络失败使用不同错误。

#### 8.4 文件版本与并发安全

`FileVersion` 使用 `dev:ino:size:mtimeNs` 作为 opaque freshness token。Read 在打开后和扫描结束后比较句柄与 canonical target；Edit/Write 在目标级串行区比较 observation 与当前版本，写完 staging 后、发布前再次检查。版本不一致时丢弃旧观察并返回 `stale-version`。

同进程内两个 Session 即使都观察了 V1，也只有第一个结构化修改能提交；第二个进入临界区后看到 V2 并失败。并发新建通过 sibling staging 加 hard-link 的 create-if-absent 发布保证只有一个成功。Fetch spill 复用该发布方式。

Shell、IDE 或外部进程若修改目标，下一次结构化写通过版本比较检测 stale；Shell 本身不全局清空 observation。`assertFileVersion()` 与最终 rename 之间仍存在外部进程 TOCTOU，本阶段不承诺跨进程 CAS、分布式锁或远程文件系统版本协议。

#### 8.5 最终工程验收与装配修复

验收环境为 Node v24.14.0、pnpm 10.33.0。依赖安装使用 frozen lockfile；阶段 8 专项 13 个测试文件共 89 项通过，覆盖 Search→Fetch→spill→Read、Read→Edit/Write、stale-version、并发写、并发创建与取消。

首轮全量测试发现文件工具注册在未声明依赖的 effect 中读取 `ctx.tools`，Cordis 以 `cannot get property "tools" without inject` 拒绝装配。修复后文件工具通过 `ctx.inject(["tools"], ...)` 等待服务，并让注册、逆序回滚、卸载注销和 observation 清理保持同一生命周期。未修改文件算法、协议或测试断言。

最终 `pnpm typecheck`、47 个测试文件共 324 项测试和 `pnpm build` 全部通过。

### 最终边界与下一步

阶段 8 已正式结束。当前保证同进程结构化文件修改的完整观察、常规 stale detection、目标级串行化、原子替换与并发创建保护；明确不提供文件系统沙箱、Shell approval、跨进程 compare-and-swap、跨主机一致性、远程文件系统协议或图片/二进制 Read。

这些边界不是阶段 8 遗留项；若产品需要，应在新的后端阶段中单独规划。

<a name="devlog-exa-host-wiring"></a>

## Exa Search 接入真实 Host

### 做了什么

- `Kernel Host` 读取可选的 `EXA_API_KEY`，配置存在时装配 `ExaSearchAdapter`。
- 真实 Host 的 v1/v2 turn handler 将受信任的 `web_search` 白名单传入 `AgentRuntime`；未配置密钥时仍为空工具集合。
- Electron Host 启动配置把 Exa 密钥加入 stderr 脱敏列表。
- 增加配置、白名单转发和启动脱敏测试。

### 关键决策

密钥只从 Host 进程环境读取，不进入 RPC 输入或 Renderer；Exa 适配器仍由 Tools 根注入，工具 Schema 与执行白名单保持同一名称。没有密钥时不注册可用的搜索 Provider，避免模型看到一个必然失败的工具。

### 坑与发现

此前 `agent.turn.v2` 已能执行工具，但 Host handler 固定传空白名单，因此桌面真实模型无法使用已有 SearchTool。仅在 handler 配置层放开白名单仍不够，必须同时把带密钥的 adapter 注入 `createApp()`。

### 下一步

前端 F3.6 需要在配置 `EXA_API_KEY` 的环境中进行真实桌面搜索验收；本次未调用 Exa 真实网络，也未把搜索结果改造成 Renderer 私有协议。

<a name="devlog-f3-7-reasoning"></a>

## F3.7 思考内容修正

### 做了什么

- Host 默认启用 thinking，保留 `LLM_ENABLE_THINKING=false` 显式关闭能力。
- Qwen SSE Adapter 读取真实服务的 `delta.reasoning`，转换为既有 `contentType: "reasoning"` ModelEvent；调整原测试输入并验证 Host 默认值及关闭覆盖。
- 相关 3 个测试文件共 24 项通过，后端 typecheck 通过。真实模型经生产 Adapter 返回 reasoning 144 字符、正文 3 字符，终态 stop；仅输出计数，不保存思考原文。

### 关键决策

- 只在 Adapter 处理服务字段差异，不增加 `reasoning_content` 响应兼容分支。内核、RPC、Renderer 不改。
- 只修改 Host 的默认开关；Adapter 独立构造默认值仍为 false，由 Host 显式传入 true。请求中的历史 assistant `reasoning_content` 序列化不属于此次响应字段修复。
- 只读参考 `deepseek-harness/packages/llm/llm-deepseek/src/translate.ts`：Provider 转换层将外部字段转成统一 reasoning 内容事件；本项目采用这一边界，但使用实测 Qwen 的 reasoning 字段，不照搬 DeepSeek 的 reasoning_content 字段。

### 坑与发现

- 原测试使用 reasoning_content，未覆盖实际服务的 reasoning，导致测试通过而真实思考文本被忽略。
- 默认输出预算仍为 8192，思考占用同一输出预算。当前验证未包含重启后的 Electron 人工交互或多轮工具回传。

### 下一步

- 重启桌面与 Host，复验折叠的“思考中／思考过程”区域。无新增公共契约待落实；此次仅交付后端修复，不替代前端人工验收。

<a name="legacy-skillworld-prd"></a>

## SkillWorld 简化 PRD：DAG 自主规划 Agent 系统

**版本：** v0.6（单 NodeSession 与可编辑内容面板）
**日期：** 2026-09-03
**定位：** 系统核心是一个基于 DAG 的自主规划 Agent 系统，不绑定任何具体应用域；首个应用是技能学习 Agent。

---

### 1. 一句话描述

给定一个目标，系统自主调研、把它拆解为能力依赖图（DAG），逐节点执行并验证，并根据执行结果自主修订图，直到目标达成。

在技能学习应用中：

- 目标 = "掌握某项能力"
- 节点 = 一个能力单元
- 边 = 能力间的前置关系
- 验证 = 可检查的能力证据

### 2. 核心思想

1. **DAG 是活的计划**：不是预设的课程表，而是 Agent 产出的，且可以在执行过程中持续变化。
2. **规划 → 执行 → 验证 → 再规划**：系统的主动脉。
3. **完成由可验证的证据决定**，不由 Agent 自评。
4. **图的变化有版本、可追溯**：任何时候都能回答"计划为什么变了"。

### 3. 功能架构

| 层 | 职责 | 产出 |
|---|---|---|
| Goal（目标） | 接收并规范化用户目标 | 标准化目标描述 |
| Research（调研） | 围绕目标获取领域知识，组织来源 | 带来源的知识材料 |
| Planning（规划） | 将目标拆解为 DAG；执行中依据验证结果修订图 | 图版本（节点、前置边、修订理由） |
| Execution（执行） | 按依赖顺序执行节点；学习应用在节点内生成、练习和修改学习内容，再将证据交给验证边界 | 节点执行结果 |
| Verification（验证） | 依据可检查的证据判定节点是否完成 | 通过 / 失败 + 失败原因 |
| Record（记录） | 持久化图版本、执行与验证记录 | 可审计、可重放的轨迹 |
| Interaction（交互） | 向用户呈现图，允许查看、确认、干预 | 人机协作记录 |

```text
              User
               ↕
           Interaction
               ↕
Goal → Research → Planning ⇄ Execution → Verification
                  ↕               ↕
               Record（贯穿所有层）
```

### 4. 主循环

```text
Goal
  → Research
  → Planning：产出 DAG v1
  → Loop：
       执行下一个可执行节点
       → Verification
       → 通过：标记完成，解锁后继节点
       → 失败：Planning 修订图 → v2（增 / 删 / 调节点）→ 回到 Execution
  → 全部关键节点完成：目标达成
```

要点：

- 失败后的默认动作不是"重做同一节点"，而是"先修订计划，再重新执行"。
- Planning 可以随时向 Research 追加调研请求，不必一次性调研完。

### 5. 核心原则

1. **规划与执行分离**：Planning 只产出和修订图，Execution 只执行图，互不越权。
2. **证据驱动**：节点只有依据可检查的验证结果才能标记完成。
3. **图版本化**：每次修订产生新版本，旧版本不销毁，可回滚、可重放。
4. **再规划是一等能力**：改计划和执行节点一样，是日常动作而不是例外。
5. **自主度可调**：不同种类的图变更（全自动 / 需人确认）可按目标配置。
6. **核心与应用无关**："规划 → 执行 → 验证 → 再规划"循环不依赖学习域；学习只是它上面的一个应用层。

### 6. 首个应用：技能学习 Agent

#### 6.1 产品目标

技能学习 Agent 帮助用户把“想掌握某项技能”转化为一组可学习、可练习、最终可验证的能力节点，并在持续交互中推进这些节点。

学习应用遵循系统核心的规划、执行、验证和再规划边界，但不会把一次讲解、一次练习或 Agent 的自我评价直接视为能力已掌握。

#### 6.2 产品术语

##### 能力节点（Node）

一个 Node 表示单一、可描述且最终可验证的能力单元。它回答“用户需要能够做什么”，而不是“系统要展示哪一章”。

能力节点：

- 可以包含能力目标、前置关系、局部学习状态、练习记录和掌握结论的引用；
- 可以经历多次讲解、提问、练习和回顾；
- 不等同于课程章节、一次任务、一次对话、一个 Turn 或某种具体 DAG 数据结构；
- 只有后续 Verification 根据可检查证据才能确认其 mastery，不能由 NodeAgent 自评完成。

##### MainSession

MainSession 是围绕整个学习目标的主协调会话。它承载用户与 Main Agent 对目标、路线和全局进展的持续讨论。

MainSession 不充当所有节点对话的共享日志，也不复制各 NodeSession 的完整内容。

##### NodeSession

每个 Node 绑定一个独立、持续的 NodeSession，作为用户与 NodeAgent 围绕教材和练习题协作的统一对话记忆：

- 同一 Node 在其生命周期内复用同一个 NodeSession；
- 教材生成、习题生成、答疑和内容修改共享该 Session 的多轮上下文；
- 不同 Node 的 NodeSession 相互隔离；
- 教材与习题是 Node 的领域内容，不是额外的对话 Session；
- Node 与 Session 是不同身份：Node 保存学习领域事实和内容，Session 保存模型交互事实。

绑定关系必须可记录和恢复，但本文档不规定数据库、文件格式或内存结构。

#### 6.3 教材与练习内容面板

每个 Node 可以包含教材与练习题两类可编辑领域内容。它们可以在界面中显示为两个面板，但不是两条 Session，也不是互斥阶段。

- 教材面板保存当前纯文字教材及来源；
- 练习面板保存当前题目和供判题使用的参考答案，其中参考答案默认不向学习者展示；
- 用户在统一 Node 对话框中可以答疑，也可以要求修改教材、重写题目或同时调整二者；
- 每次 NodeAgent 调用可以读取两个面板的最新内容和同一 NodeSession 的对话历史；
- 教材与练习内容必须通过结构化领域操作提交，不能依赖解析 assistant 自然语言来更新；
- 生成教材或习题不蕴含能力已掌握。

具体界面可以使用面板、画布或其他方式展示，产品契约不绑定 UI。

#### 6.4 Main Agent 与 NodeAgent 权限边界

##### Main Agent

Main Agent 负责全局协调：

- 澄清和维护总体学习目标；
- 发起调研与规划，并管理 Road Map、DAG 及其版本；
- 选择或调度应处理的能力节点；
- 汇总节点结果、Verification 结论和跨节点建议；
- 决定是否接受前置缺口提议并触发再规划。

Main Agent 不直接写入 NodeSession，不伪造节点练习或 Evidence，也不能绕过 Verification 宣布节点已掌握。

##### NodeAgent

NodeAgent 只在一个 Node 的边界内工作：

- 围绕当前 Node 生成和修改教材、练习题，并进行答疑和练习反馈；
- 使用本节点目标、来源引用、当前内容面板和 NodeSession 上下文；
- 通过结构化领域操作记录或提交本节点的局部产出与发现；
- 发现前置能力缺口时提出 proposal，交由全局规划边界处理。

NodeAgent 不能直接修改 Road Map 或 DAG，不能修改其他节点，不能读取其他 NodeSession 的完整对话，也不能凭自身判断提交最终 mastery 结论。跨节点影响必须通过可审计的领域事实或 proposal 表达，而不是 Agent 间直接通信。

#### 6.5 NodeAgent 与无状态 Grader 决策

当前版本不把 Tutor 与 Assessor 拆成两个长期 Agent。一个持续的 NodeAgent 使用单一 NodeSession，负责教材、习题、答疑、修改和形成性反馈。

具体练习的批改由无状态 Grading Service 执行：每次只向一次独立 LLM 调用提供题目原文、参考答案和学习者答案，不加载 NodeSession 历史，也不保留跨批改记忆。Grader 的结果仍不等同于最终 mastery；未来 Verification 应根据已提交 Evidence 作受限、可重放的判定。

#### 6.6 当前应用边界

上述契约只定义产品身份、职责和交互语义，不规定：

- Web、CLI、画布或其他 UI；
- 模型提供商、模型数量或 Prompt 的具体文本；
- 内存、文件、数据库或远程存储；
- 资料检索提供商、RAG、教材存储形态、出题、评卷和 mastery 算法；
- Road Map 与 DAG 的具体数据结构和调度策略。

### 7. 与 v0.2 PRD 的关系

- 原 PRD 的学习域内容（能力契约、Stage、verifier、asyncio 主题）从“系统要求”降级为“第一个应用的素材”。
- 原“白名单约束规划”升级为“自主规划 + 自主度可调”。
- v0.6 将 Node 交互收敛为一个持续 NodeSession，并把教材与练习题定义为可编辑领域内容；练习批改使用不加载对话历史的无状态 LLM 调用。具体持久化、验证实现和页面交互仍由后续设计确定。
