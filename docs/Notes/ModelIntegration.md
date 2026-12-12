# 模型协议与账号接入

[文档入口](../README.md) · [当前待办](../Plan.md)

- [Discover 本机 DeepSeek 接入](#discover-本机-deepseek-接入)
- [ChatGPT 订阅模型接入可行性调研](#devlog-chatgpt-provider-research)
- [公共模型协议层与 ChatGPT 订阅接入方案](#devlog-model-protocol-design)
- [M1.1 公共 Chat Completions 协议基础](#devlog-m1-1-protocols)
- [M1.2 Responses 连续对话与工具往返](#devlog-m1-2-responses)
- [M1.3 本机订阅授权与账号模型查询](#devlog-m1-3-chatgpt-auth)
- [M1.4 Navo 使用订阅模型完成工作](#devlog-m1-4-openai)

## Discover 本机 DeepSeek 接入

2026-12-11。当前 Mastra Host 通过 `/navo/v1/settings/model` 提供 GET、PUT、DELETE，通过 `/navo/v1/settings/model/test` 提供 POST。PUT 和测试请求使用 `provider`、`model` 和可选的 `apiKey`。省略 Key 时使用本机已保存的 Key。状态响应返回 `hasApiKey`、厂商、模型与官方 API 地址。测试用当前表单配置发一次短推理，限时 15 秒，关闭弹窗会取消前端请求。保存与测试是独立操作。错误以 `code` 和 `message` 返回。

模型配置默认存放在用户目录的 `.navo/mastra/model.json`，可通过 `NAVO_MODEL_CONFIG` 指定其他路径。Host 在加密后创建临时文件并原子替换配置，JSON 内仅保存密文和模型信息。Windows 默认使用当前用户的 DPAPI；在其他平台或显式提供主密钥时使用 AES-256-GCM，Host 需通过 `NAVO_MODEL_MASTER_KEY` 接收 64 个十六进制字符的主密钥。已有明文配置会在首次读取时被加密并替换，迁移失败会保留原文件并报告错误。前端只读取配置状态，已保存的 Key 用固定圆点占位，留空保存会保留原凭据。旧浏览器设置中指向官方地址的 Key 仍可预填，保存或清除成功后删除旧浏览器记录。

`Backend/models/provider/deepseek.ts` 使用 DeepSeek 官方地址，首版提供 `deepseek-flash` 和 `deepseek-v4-pro`，以非思考模式接入现有 `normalize` 工具。聊天在每轮开始时取模型配置并固定到该轮，继续复用 Mastra 的历史记录、流式输出和取消。当前浏览器和 Electron 开发入口通过同源代理访问 Host。真实供应商调用及 Electron 实机验收见 [Plan](../Plan.md)。

本机验证通过后端 35 项测试、前端 38 项单测和 14 项浏览器测试，两端类型检查和构建通过。隔离 Mastra Host 保持真实 HTTP、SQLite 会话与 SSE，出口使用模拟 DeepSeek 响应。Web 验证测试连接、保存、同一会话从 Flash 切到 Pro、清除和缺配置提示。Electron 44.2.0 开发窗口验证设置读取、保存和流式回复。供应商真实推理和打包版 Electron 的 Host 连接仍待验收。

<a name="devlog-chatgpt-provider-research"></a>

## ChatGPT 订阅模型接入可行性调研

日期：2026-10-13。范围：只读检查 Navo、Pi 和官方文档；未登录账号、未读取既有令牌、未调用付费或订阅推理、未修改生产代码。此记录不是新 Step 的启动或完成确认。

### 做了什么

结论：存在官方公开的接入路径，值得验证。优先采用 **Sign in with ChatGPT 的开源客户端授权 + 公共 Responses API**，学习 Pi 的认证与协议适配分工；不优先移植旧的 Codex backend-api 线路，也不接管 Pi/Codex 已有登录文件。

官方目前允许符合条件的 Plus / Pro 用户授权开源应用使用订阅。商业或远程托管应用另有准入路径，部分私有客户端仍属选定范围。已通过 `gh repo view --json nameWithOwner,isPrivate,url` 确认 Navo 仓库当前公开；公开仓库本身不能证明账号、工作区、区域和此次请求一定获准。

#### 官方路径与条件

1. 为本机生成并持久保存稳定的 `ext_agent_host_id`，可采用 `urn:uuid:<UUID>`。
2. 首次用 `dynamic_agent_client`、实际应用名 Navo、state、nonce 和 PKCE 发起系统浏览器授权；本机回调使用 `127.0.0.1`，先监听再打开浏览器。
3. 回调取得发行的 `client_id`，校验 state 并交换令牌。后续授权复用发行的 ID，不每次创建新注册。检查 ID token 的签名、issuer、audience、expiry、nonce，并检查实际授予的 `chatgpt.tokens.use.direct`。
4. 本地受保护存储账号注册与令牌，刷新时串行处理同一会话，并一起保存轮换后的 refresh token 和 access token；Renderer、项目记录与日志不持有令牌。
5. 使用同一账号 access token 请求 `GET https://api.openai.com/v1/models` 获取模型目录，再请求 `POST https://api.openai.com/v1/responses`。模型目录不是一次实际推理成功的替代证明。
6. 必须 `store:false`、`stream:true`；HTTP 每次带所需历史，不依赖 `previous_response_id`。只在收到成功终态后判为成功；流中也可能出现订阅额度错误。

这条路径使用订阅授权，不是给普通 API key 增加订阅余额，不提供 ChatGPT 网页历史访问。官方说明 Plus 的五小时用量在各应用间共享；Pro 不适用该五小时限制，但仍需尊重账号和应用的实际额度与访问策略。不能把没有 API key 解释为无限调用或永远零费用；credits 是否可用由用户设置决定。

来源：[官方 Quickstart](https://developers.openai.com/siwc/quickstart)、[开源客户端总览](https://developers.openai.com/siwc/token-sharing-open-source)、[登录与动态注册](https://developers.openai.com/siwc/token-sharing-open-source/sign-in)、[模型与推理](https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference)、[账号、刷新与用量](https://developers.openai.com/siwc/token-sharing-open-source/profiles-and-sessions)。

#### Pi 源码证据

只读 GitHub main 快照：`earendil-works/pi` commit `7d75a0e3eb273dff753d49c066ea29fbe7b3b6f6`。以下链接固定到同一快照。

| 模块 | 实际机制 | Navo 借鉴点 |
|---|---|---|
| [ChatGPT OAuth](https://github.com/earendil-works/pi/blob/7d75a0e3eb273dff753d49c066ea29fbe7b3b6f6/packages/ai/src/auth/oauth/openai-chatgpt.ts) | 动态注册、稳定 UUID host ID、PKCE/state、1455 回调、令牌交换、scope 检查、提前刷新、登录结束关闭连接 | 认证生命周期独立于推理；Navo 使用自己的应用名、注册与凭据 |
| [OpenAI Provider](https://github.com/earendil-works/pi/blob/7d75a0e3eb273dff753d49c066ea29fbe7b3b6f6/packages/ai/src/providers/openai.ts) | 同一提供商声明 API key 与订阅 OAuth；OAuth 过滤不支持的 classifier 模型 | Provider 描述可用认证和模型；Adapter 负责网络协议 |
| [Responses 请求](https://github.com/earendil-works/pi/blob/7d75a0e3eb273dff753d49c066ea29fbe7b3b6f6/packages/ai/src/api/openai-responses.ts) | 订阅线路省略 max_output_tokens、temperature 等字段，store:false，stream:true | 认证方式影响请求能力；不能把 Qwen 参数直接透传 |
| [Responses 转换与流处理](https://github.com/earendil-works/pi/blob/7d75a0e3eb273dff753d49c066ea29fbe7b3b6f6/packages/ai/src/api/openai-responses-shared.ts) | 输入历史/工具结果转换、有序输出块、工具参数增量、终态检查；保留 reasoning item、encrypted_content、文本 phase 和工具 namespace | 流式展示之外，还需保留下一次请求所需的供应商信息 |
| [凭据存储](https://github.com/earendil-works/pi/blob/7d75a0e3eb273dff753d49c066ea29fbe7b3b6f6/packages/coding-agent/src/core/auth-storage.ts) | 存储读改写串行化及跨进程锁 | 防止 refresh token 轮换竞态；不搬入 Pi 整套存储框架 |
| [旧 Codex Adapter](https://github.com/earendil-works/pi/blob/7d75a0e3eb273dff753d49c066ea29fbe7b3b6f6/packages/ai/src/api/openai-codex-responses.ts) | 默认 base URL 为 chatgpt.com/backend-api，独立于公共 Responses 线路 | 这是另一条认证/协议路径，不能与新官方订阅线路混用 |

### 关键决策与建议（待用户采纳）

2026-10-13 用户已确认采用新 ChatGPT 订阅接入路径。该选择确定认证与推理线路，尚未确认具体实施 Step；后续建议中的模块设计仍待收口。

后续用户明确要求建立公共协议层，具体范围与最新候选设计见 [84：公共模型协议层与 ChatGPT 订阅接入方案](ModelIntegration.md#devlog-model-protocol-design)。该方案已补查 Harness 官方源码，并补充 Navo 当前 UNLICENSED 的准入验证边界；以下初始调研的模块建议以 86 为准。

#### 保留 Navo 自己的 Agent Runtime

现有 `src/llm/adapter.ts` 已提供 `stream(GenerateRequest): AsyncIterable<ModelEvent>`；`src/llm/service.ts` 按 provider 注册适配器并统一取消和失败。新增 Responses Adapter 可复用这一边界和现有模型→工具→模型循环，不必引入 Pi Agent Loop 或 Codex app-server。

Codex app-server 是官方可选集成，但拥有自己的线程、工具和回合生命周期。作为 Navo 的基础模型适配器会引入两套执行控制。若以后提供“调用外部 Coding Agent”的工具，则可另行评估。

#### 最小职责与候选修改范围

| 职责 | 候选范围 | 原因 |
|---|---|---|
| 提供商配置与装配 | `src/host/config.ts`、`src/host/main.ts` | 当前 provider 固定 qwen，且直接构造 Qwen Adapter；需要按选择装配 |
| 认证与凭据生命周期 | `src/llm/` 下独立认证所有者，具体文件在实施设计确认 | 管理登录、取消、刷新、登出与受保护保存，不向 Agent 暴露 token |
| Responses 请求与流转换 | `src/llm/adapters/` 下独立 Adapter 与同名目录 | system 转 instructions/developer；工具 Schema/结果转换；终态、usage 与错误翻译 |
| 回传所需供应商信息 | `src/llm/types.ts`、`src/llm/accumulator.ts`、Session 消息投影职责 | 当前块只保留正文、reasoning 文本或工具 id/name/arguments，不支持 reasoning item 等回传信息 |
| 登录和模型选择 UI | 后续单独交给前端计划及共享契约步骤 | 前端展示连接状态、模型和额度失败；令牌留在可信进程 |

建议明确区分 provider（提供商）、auth（认证方式）、adapter（通信协议）与 model（模型）。同一 OpenAI Responses 协议可支持 API key 和订阅 OAuth，但两种认证的允许参数、模型和计费不同。不要根据令牌字符串是否以 sk- 开头来决定 Navo 的行为，应由已验证配置明确指定。

候选流程，仅说明未来接入方向，未实现：

```text
[NEW: browser OAuth] -> [NEW: protected credentials / serialized refresh]
                                      |
                                      v
[REUSE: Session history / tool schema] -> [NEW: Responses adapter]
                                               |
                                               v
[REUSE: LLMService / ModelEvent] <- [NEW: stream + terminal translation]
               |
               v
[REUSE: Agent Runtime / local tools] -> [REUSE: next model request]
```

#### 需要按当前官方协议处理的差异

- 订阅预览拒绝 `max_output_tokens`、`temperature` 等字段。Navo 当前的 maxTokens 不能被宣称为该线路的远端输出硬限制；是否拒绝配置或明确忽略，实施前须确认。现有本地运行预算与取消仍可复用。
- 显式 system input item 被拒绝，需要映射为 instructions/developer，并保留原有系统提示和上下文更新顺序。
- 工具必须通过 namespace 分组或 additional_tools input 提供。固定 namespace 下把返回的工具名映射为 Navo 注册名，tool call 的 namespace/call_id 等回传关系须保持一致。现有 read/shell/edit/write、搜索、资源和 Roadmap 工具仍由 Navo 本地执行。
- 推理展示通常是供应商暴露的摘要，不等于完整思维链。Pi 保留 encrypted reasoning 与其他 item 信息以支持无服务端存储的多轮回传；Navo 的 reasoning 文本不能替代这些信息。是否完整保留及不同供应商之间如何投影，需真实工具闭环验证，不在调研中假定已正确。
- HTTP 成功或收到部分正文不代表回合成功；`response.failed`、`response.incomplete`、缺终态断流和用户取消须分别转换，残缺工具参数不得触发执行。
- 达到订阅/应用额度时返回明确失败与用量入口，不自动切换到 API key 或其他计费路径。
- 不支持的 hosted tools 不影响 Navo 自己执行的本地函数工具；不把 OpenAI 的 hosted file search、Code Interpreter、computer use 等当成已接入能力。

来源：[预览限制](https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations)、[错误与恢复](https://developers.openai.com/siwc/token-sharing-open-source/errors-and-recovery)、[Codex app-server](https://developers.openai.com/siwc/token-sharing-open-source/codex-app-server)。

### 坑与发现

- Pi 当前源码也不是应原样照抄的规范：ChatGPT OAuth 每次登录重新动态注册，ID token 只检查存在、未完成官方所要求的身份验证；Responses 通用工具转换还输出平铺工具。Navo 应以官方当前文档为准，逐项验证，而不是根据“Pi 支持”推定每一处符合最新协议。
- 本地 `deepseek-harness/` 源码当前不存在；找到的 `D:/Software/Deepseek Harness` 是安装程序目录，不是源码。此次没有完成对应 Harness 源码对照。正式后端子 Step 设计前仍须按 AGENTS.md 补读相关源码；不能把旧设计记录当作本次源码验证。
- 用户具体订阅类型、模型权限、服务区域、OAuth 授权和实际推理均未验证。已确认的是文档与源码层面的可行路径，未确认用户账号已经可用。

### 下一步

建议先单独确认接入范围，再验证“独立授权→账号模型目录→一次纯文本→一次本地工具闭环→取消→重启后凭据刷新”。不先做全提供商管理平台、远端托管、自动计费切换或搬入整个 Pi。任何订阅推理验证开始前按仓库规则报告预计耗时与影响范围，等待用户明确授权。

本次仅新增调研记录并登记索引；不改后端/前端步骤状态，不提交、不推送、不合并。文档检查只核对索引引用与 diff 格式，不运行代码测试。

<a name="devlog-model-protocol-design"></a>

## 公共模型协议层与 ChatGPT 订阅接入方案

日期：2026-10-13。状态：M1.1–M1.3 分别经 PR #49、#51、#52 合并完成；M1.3 真实账号登录、模型目录与撤销通过，记录见 [89](ModelIntegration.md#devlog-m1-3-chatgpt-auth)。用户已选择新 ChatGPT 订阅线路，并要求建立可供后续厂商复用的公共协议层；M1.4 尚未开始，待单独确认。

### 做了什么

检查现有 Qwen 请求、SSE、LLMService、流聚合、Agent 请求与 Session 投影，并补读 DeepSeek Harness 官方源码。形成四个候选后端子步骤；此文件记录实现决策，确认后才把功能目标与验收标准写入 backend-plan.md。不替代或重编号当前 F10 持久化步骤。

本轮只新增方案文档、更新调研与索引。工作区已有用户修改的 AGENTS.md，保留原样；当前分支为 F10.1c，未来实现从最新 master 新建独立 Step 分支，不直接在当前分支实现。

### 关键决策

#### 1. 三层职责，不新增第二套适配器入口

| 边界 | 所有者 | 职责 |
|---|---|---|
| 通用模型调用 | LLMAdapter / LLMService | 继续使用 GenerateRequest → ModelEvent；按 provider 注册和分发，统一失败及消费取消 |
| 厂商接入 | QwenChatCompletionsAdapter / OpenAIAdapter | 地址、认证、接入参数限制、HTTP 请求、HTTP 错误和连接释放；选择使用哪种公共协议 |
| 公共通信协议 | completions / responses | 消息、工具和结果序列化；供应商响应结构校验；有序内容、usage、finish 与 replay 的转换 |
| 订阅认证 | ChatGPT 认证模块 | 独立登录尝试、账号注册、凭据保存、刷新、登出；不持有模型流解析状态 |

协议模块不依赖厂商 Adapter、Host、SessionStore 或账号令牌；只依赖通用 LLM 类型与必要的 SSE 解帧能力。Adapter 依赖协议模块。依赖方向固定，协议模块中不按 provider 名称判断厂商。

Qwen Adapter 的公开类名与导出保持不变，避免纯提取同时改变公共符号。新增类叫 OpenAIAdapter，provider 配置值为 openai；本轮仅支持 ChatGPT 订阅认证，界面/命令说明明确这一点，不暗示已支持 API key。

#### 2. 候选目录与文件职责

```text
src/llm/
  adapter.ts                    existing unified interface
  service.ts                    existing registry / routing / cancellation
  types.ts                      canonical facts + opaque replay envelope
  accumulator.ts                content and replay alignment
  collect.ts                    collect one model response
  adapters/
    qwen.ts                     Qwen-specific config + HTTP lifecycle
    openai.ts                   subscription constraints + HTTP lifecycle
  protocols/
    sse.ts                      shared byte decoding / SSE framing / reader cleanup
    completions/
      request.ts                Chat Completions serialization
      stream.ts                 Chat Completions event translation
    responses/
      request.ts                Responses serialization / history restoration
      stream.ts                 Responses event state machine
      replay.ts                 protocol-private replay validation / restoration
  auth/
    chatgpt.ts                  credential-session owner / refresh serialization
    chatgpt/
      flow.ts                   one OAuth login attempt + callback lifecycle
      store.ts                  protected local credential records
      token.ts                  token exchange / refresh / OIDC validation
scripts/
  chatgpt.ts                    login / logout / models command entry
```

目录不是强制逐个建文件的清单：实际实现按职责与状态所有权复核文件粒度，不建立空文件或内部 re-export index。协议流状态与 OAuth 登录状态分属不同所有者，不混在同一文件。

另需修改 src/host/config.ts、src/host/main.ts、src/agent/request.ts 及相关类型/事件消费，按下面步骤逐次交付；若 Session 现有结构即可保留新字段，只补验证，不机械修改 store。根 package.json 可增加本地认证命令；OIDC 校验使用成熟标准库（候选 jose），所需依赖只进入根包清单和锁文件，不手写 JWT 签名算法。

#### 3. 输入到输出主流程

```text
Authentication path                         Inference path

[NEW: login command]                        [REUSE: Human starts a Turn]
         |                                                |
         v                                                v
[NEW: browser / loopback OAuth]             [REUSE: Session history + tool schemas]
         |                                                |
         v                                                v
[NEW: validate identity + permission]       [REUSE: LLMService provider routing]
         |                                                |
         v                                    +-----------+-----------+
[NEW: protected credential store]              |                       |
         |                                     v                       v
         v                           [MODIFY: Qwen Adapter]   [NEW: OpenAIAdapter]
[NEW: serialized token refresh]                |                       |
         |                                     v                       v
 [OUTPUT: token for OpenAIAdapter]    [EXTRACT: Completions] [NEW: Responses]
                                               |                       |
                                               +-----------+-----------+
                                                           |
                                                           v
                                             [MODIFY: ModelEvent + replay]
                                                           |
                                                           v
                                             [MODIFY: collect / message assembly]
                                                           |
                                                           v
                                             [REUSE: Session + local tool runtime]
                                                           |
                                                           v
                                             [REUSE: next model request / answer]
```

图中的认证刷新只向 OpenAIAdapter 提供有效令牌；没有指向 Qwen。公共协议层负责编码与解析，实际 HTTP 连接由各 Adapter 持有。流程不增加新的 Agent Loop。

#### 4. Qwen 提取保持当前行为

- 将现有 qwen/request.ts 与 qwen/sse.ts 的协议职责迁入 completions；SSE 字节解码、分帧、事件预算与 reader 释放提取到共享 sse.ts，由两种协议实际使用。
- chat_template_kwargs.enable_thinking 留在 Qwen Adapter。现有 reasoning 输入/输出字段与缺少远端工具 ID 时的生成策略，由 Qwen 指定明确的转换选项；公共协议代码不识别 qwen provider 名称。
- 只为现有行为保留必要选项，不创建任意字段映射、插件式 converter、兼容配置矩阵或基类体系。标准协议不包含的厂商行为不能被宣称为默认通用行为。
- 当前已接受的 reasoning 字段、max_tokens、工具参数原文、finish、usage、大小边界、取消和失败保持一致。移除已迁出的 qwen 子目录文件，同时更新生产导入、测试导入、公共出口和当前文档，用 rg 检查旧路径无残留。
- 不把结构提取和新支持更多兼容服务器混为同一步；“公共协议可复用”不等于“已验收所有 OpenAI-compatible 服务”。

#### 5. Responses 多轮历史与 replay

当前 ModelEvent / ContentBlock 主要保留正文、reasoning 文本和工具 id/name/arguments。Responses 的 encrypted reasoning、输出 item ID、文本 phase、工具 namespace 等不能只保存在 Adapter 内存中，也不能混入给模型看的普通文本。

采用随成功助手消息保存的不透明、可序列化 replay envelope。通用层只认识版本/来源边界以及与内容的对应关系，不解析供应商内部 payload；Responses 协议负责校验与恢复其原生信息。这里的 signature / encrypted_content 是服务端返回的协议数据，不是为普通文件新增签名或哈希。

ModelEvent 成功终态携带 replay；collect / accumulator 保持它与最终内容对齐；src/agent/request.ts 将其带入助手消息；既有 assistant-message 事件与 Session 投影保存它；下次 Responses 请求恢复原生 item。过滤残缺块时同步处理对应 replay，不能保留指向已删除工具的元数据。

无可见摘要的 reasoning item 也必须有明确保留位置，不因未显示文字而丢失。协议内部信息不新增桌面可见内容类型、不进入既有 RPC 展示事件。当前只验收固定 provider/model 的会话；跨供应商或跨模型原生 replay 的迁移不在本轮支持范围，不把其他来源的元数据原样回传。

HTTP 使用 store:false、stream:true，每次带完整所需历史，不依赖 previous_response_id。system 信息转换为 instructions / developer，保留当前提示词与上下文更新的顺序。固定 navo 工具 namespace，在协议边界转换一次名称与回传字段；Runtime 继续看到原工具注册名，call_id 与工具结果严格对应。

#### 6. 认证、配置与错误语义

- 本机稳定 host ID；首次动态注册，后续复用发行 client_id；随机 state、nonce、PKCE，先监听 127.0.0.1 回调再打开系统浏览器。回调 port 可选可用端口，路径固定，不绕过身份与 permission 验证。
- 验证 ID token 签名、issuer、audience、expiry、nonce 以及 chatgpt.tokens.use.direct scope。每个账号注册分开保存；第一版可只有一个活动账号，底层记录不以邮件作为唯一键，不混用注册和令牌。
- 凭据与稳定 host ID 保存于 NAVO_HOME 的 auth 区域，与项目事件分离；采用本地原子写入与受保护文件访问，Windows 验收实际 ACL，不能把 Unix mode 当成 Windows 保护证明。令牌不进入 Renderer、模型请求快照、项目资源或普通日志。
- Host/CLI 对同一凭据记录的刷新串行，避免轮换 refresh token 竞态；一次刷新同时保存新 access/refresh/expiry。凭据模块不持有本轮模型 AbortController。取消等待者不误取消其他请求所共享的刷新，登录尝试自身可取消并释放回调连接。
- 认证 CLI 与 Host 使用同一存储和注册。先提供 login / logout / models，不在本轮新增登录 UI 或 RPC。登出停止使用选中凭据、按官方 discovery 的 revocation endpoint 撤销会话并清理本地令牌；临时网络问题不伪装成撤销成功。
- Host 增加 LLM_PROVIDER=qwen|openai，缺省仍为 qwen。openai 的模型由用户从账号目录选定，缺少配置时报明确错误，不沿用 Qwen 模型默认值。
- openai 不自动带 Qwen 的默认 maxTokens。若显式为订阅路线设置 maxTokens/temperature/Qwen thinking 参数，启动配置或 Adapter 报不支持，不静默忽略，也不向 API 发送。Qwen 的原配置语义保持不变。
- 复用现有模型超时、回合预算和取消，不增加额外重试或自动切换计费。订阅额度/权限拒绝使用明确终态错误，不映射成可被现有瞬时 RATE_LIMIT 策略重复请求的同一类错误。
- 只有 response.completed 且工具项完整才是成功。response.failed、response.incomplete、缺终态断流、取消分别映射，残缺工具不执行。src/agent/request.ts 现有“已展示内容后不自动重试”规则保留，同时不得让泛化断流文案覆盖额度错误的可解释信息。

官方依据：[登录规范](https://developers.openai.com/siwc/token-sharing-open-source/sign-in)、[模型与推理](https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference)、[预览限制](https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations)、[刷新与账号管理](https://developers.openai.com/siwc/token-sharing-open-source/profiles-and-sessions)、[错误](https://developers.openai.com/siwc/token-sharing-open-source/errors-and-recovery)。官方预览能力仍可能变化，实施前以实时文档核对。

#### 7. Harness 与 Pi 对照

DeepSeek Harness 只读官方源码快照：d743267388641bc76f17c45ce8b4c231aed1d32c。

- [llm/src/index.ts](https://github.com/deepseek-ai/deepseek-harness/blob/d743267388641bc76f17c45ce8b4c231aed1d32c/packages/llm/llm/src/index.ts)：统一 adapter 注册与模型流调用。Navo 保留现有接口，不引入完整模型目录、动态配置服务和扩展框架。
- [llm-deepseek/src/adapter.ts](https://github.com/deepseek-ai/deepseek-harness/blob/d743267388641bc76f17c45ce8b4c231aed1d32c/packages/llm/llm-deepseek/src/adapter.ts)：Adapter 组合 serialize、parseSse、translate，并拥有认证、请求取消和消费结束后的连接清理。采用职责与生命周期，不引入文件上传、降级分支、native Messages API、请求扩展及额外 watchdog；Navo 已有模型 deadline。
- [llm/src/types.ts](https://github.com/deepseek-ai/deepseek-harness/blob/d743267388641bc76f17c45ce8b4c231aed1d32c/packages/llm/llm/src/types.ts) 与 [assembler.ts](https://github.com/deepseek-ai/deepseek-harness/blob/d743267388641bc76f17c45ce8b4c231aed1d32c/packages/llm/llm/src/assembler.ts)：成功 finish 携带不透明 ReplayEnvelope，聚合时同步裁剪内容与块元数据。采用这个职责边界，不照搬未知值宽泛接口、全部 source 联合类型或跨 Adapter 路由体系。
- [llm-deepseek/src/replay.ts](https://github.com/deepseek-ai/deepseek-harness/blob/d743267388641bc76f17c45ce8b4c231aed1d32c/packages/llm/llm-deepseek/src/replay.ts)：协议 owner 校验版本、模型、块数和块类型。Navo 在 Responses 协议内校验，不引入自动降级和通用 fallback。
- Pi 使用此前记录的 commit 7d75a0e3eb273dff753d49c066ea29fbe7b3b6f6，借鉴 ChatGPT OAuth、Responses 多轮回传与终态处理；不复制其旧 Codex backend-api、每次重新注册或不完整 ID-token 校验。详见 [83](ModelIntegration.md#devlog-chatgpt-provider-research)。

公共协议目录是针对 Navo 的选择，不声称 Harness 已采用相同目录结构。Harness 当前直接 DeepSeek Adapter 已使用 Messages transport，本方案的 Chat Completions 提取依据是 Navo 现有 Qwen 实现。

### 候选步骤与验收

步骤代号 M1.1–M1.4 暂用于本轮模型接入，确认后登记为补充后端工作，不占用 F10 持久化编号。分支遵循 phase10-m1.1-protocols 等项目约定，每一步独立 PR；若阶段编号在开始前变化，以最新所属阶段为准。

| 候选 Step | 用户获得的能力 | 完成标准 |
|---|---|---|
| M1.1 现有模型接入可复用的协议基础 | Qwen 继续正常工作，后续 Chat Completions 接入可直接复用消息、工具和流解析能力 | 原 Qwen 请求、事件、thinking、错误和取消断言保持；共享协议测试覆盖真实现有行为；旧路径无引用；完整本机检查与 CI 通过 |
| M1.2 新协议下的连续对话与工具往返 | 系统能正确理解 Responses 输出，并在下一次请求中带回足够的历史与工具结果 | 离线完整 Responses fixture 验证正文、reasoning、工具往返、隐藏 replay、usage、失败、断流和取消；重建 Adapter 后同一 Session 仍能续接；不依赖网络或 Adapter 会话缓存 |
| M1.3 本机订阅授权与账号模型查询 | 用户可独立登录 ChatGPT、查看自己的模型、刷新凭据及登出 | OAuth/OIDC、scope、回调取消、文件权限、轮换刷新竞态测试通过；真实账号登录/模型目录/撤销结果明确记录；账号未获准时记录失败，不标成功 |
| M1.4 Navo 使用订阅模型完成工作 | 用户可通过配置选择 OpenAI 订阅，普通对话及现有工具闭环使用所选模型 | Host 与现有桌面启动链正确装配；真实文本、只读工具→模型续接、取消、重启后凭据复用与刷新通过；Qwen 回归通过；额度失败的离线验证通过且不切计费；完整本机检查与 CI 通过 |

M1.2 不声称已经完成真实 OpenAI 接入，M1.3 不声称已可执行 Navo Turn，M1.4 不声称新建了登录设置页面。Session 的进程重启恢复仍属于 F10.2；这里只保证凭据恢复，不能把“重启后可登录调用”当作“重启后旧会话可继续”。

正式计划只登记上表功能目标、职责范围与验收，不把此文的文件/实现清单复制进计划。每步完成另写简短开发记录、更新索引与计划，满足本机和 CI 门禁后再按授权流程合并。

### 坑与发现

- 当前 package.json 的 license 是 UNLICENSED、private 是 true；GitHub 仓库公开不等同已有开源许可。package private 控制 npm 发布，与 GitHub 可见性不同。当前官方说明也支持本机个人项目，不能据许可证字段断言本机接入被拒；M1.3 已验证本次账号准入。不修改许可证、不冒用 Pi 客户端、不借用既有 Codex token。
- 当前 Agent 把流中已展示内容后的失败概括为 stream-output-interrupted；订阅额度错误需要在这条实际路径保留可解释信息，同时不能破坏禁止自动重放已展示内容的规则。
- 后端内部 replay 必须与 Session 消息一起传递；将其放进全局 Map、Adapter 私有缓存或普通 reasoning 文本都不能证明多轮历史正确。
- 通用 SSE 解帧只承担字节与 framing，不承载两种协议的完成判据和工具状态机；两种协议各自解析其 payload。

### 下一步与范围边界

M1.1–M1.3 已合入 master，四个补充步骤已纳入 backend-plan.md。M1.3 经用户确认合入 PR #52（deadcaa），真实账号专项及最新 head 的 CI 通过；F10 持久化主线不被替换，M1.4 待单独确认，不提前实现。

本轮方案不包含 OpenAI API key 计费、旧 Codex backend-api、其他新厂商、通用配置平台、运行中切换模型、跨模型 replay 迁移、图像/音频/文件上传、自动 fallback、Pi/Codex Agent Loop、Session 持久化或新的前端设置 UI。前端登录/模型选择若后续需要，先分别规划后端公共契约与前端消费。

真实订阅推理验收预计 5–15 分钟，影响范围为所选账号的共享额度以及指定测试 Session；工具只读，不运行 GPU 实验、不写项目工作区。真实 OAuth/账号查询预计 2–5 分钟，改变账号授权及本机凭据但不执行推理。实施时先报告实际命令和范围、取得对应授权，再执行，不在此次写方案时发起登录或模型请求。

本轮验证仅核对本地文档引用、编号及 diff 格式；未执行代码测试或真实账号验收，未提交、推送、合并。

<a name="devlog-m1-1-protocols"></a>

## M1.1 公共 Chat Completions 协议基础

### 做了什么

用户于 2026-10-13 授权派子 Agent 开发 M1.1。主 Agent 从最新 origin/master（2a9b6d3，F10.1c squash）建立独立工作树与 phase10-m1.1-protocols 分支，负责方案、计划、架构文档、审查、完整验证和 PR；子 Agent 只修改协议代码与直接相关测试，不写共享控制面、不提交。

把原 qwen/request.ts、qwen/sse.ts 提取为公共 protocols/completions/request.ts、stream.ts，并拆出 protocols/sse.ts；删除旧文件和运行引用。QwenChatCompletionsAdapter 的公开名称、HTTP 生命周期和既有行为保留。方案与前置调研见 [84](ModelIntegration.md#devlog-model-protocol-design)、[83](ModelIntegration.md#devlog-chatgpt-provider-research)。本轮不实现后续 Responses、replay、OAuth、OpenAIAdapter、Host 选择或前端。

### 关键决策

- Qwen Adapter 在公共序列化结果上附加 chat_template_kwargs.enable_thinking；选定历史 reasoning_content、输入 reasoning 字段、Qwen 错误标签和 qwen-generated 工具 ID 前缀。协议代码不根据 provider 名称判断厂商。
- serializeChatCompletionsRequest 转换消息、工具定义、工具调用与结果，以及原有温度/max_tokens。默认不发送厂商 reasoning 字段；显式 reasoningField 只允许本轮实际使用的 reasoning_content。
- translateChatCompletionsSse 为一次响应拥有内容数组、远端工具 index 与完成状态。ensureTextContent / ensureToolContent 保证首次出现顺序；translateToolCalls 拼接原始参数和工具名，并保持本地 call ID 不变；mapFinishReason / parseUsage 转换完成原因与用量。缺终态仍不产生 finished，交给既有 Runtime 判断断流；max-tokens/content-filter 仍不完成残缺工具。
- readSseData 只拥有字节解码、缓冲区与 reader：takeEvents 按空行分帧，eventData 合并 data 行；保留固定 1,048,576 字符预算和 UTF-8 fatal 解码，finally 取消未耗尽 reader 并释放锁。它不识别工具、usage 或终态。
- 审查后移除无当前需求的可配置 maxEventChars 和任意字符串索引签名，保持具体选项而非通用兼容框架。210 行协议状态机内聚于同一响应，无多个独立生命周期，不需要进一步拆分。
- 新增直接协议测试，验证同一含 reasoning 历史在默认模式不输出扩展字段；第二套流配置不启用 Qwen reasoning，生成另一前缀工具 ID。它证明协议可独立复用，不声称已接入另一个真实厂商。

#### Harness 参考

采用方案 86 已只读核对的官方快照 d743267388641bc76f17c45ce8b4c231aed1d32c：packages/llm/llm-deepseek/src/adapter.ts 组合 serialize、parseSse、translate 并拥有认证与连接取消；Navo 使用相同职责方向，保留现有 LLMService/LLMAdapter 和模型 deadline。本轮不采用其 Messages transport、文件上传、扩展机制、降级或新增 watchdog。公共协议目录是 Navo 针对后续厂商复用的组织选择，不声称与 Harness 目录完全一致。

### 坑与发现

- 默认 PATH 为 Node 22.23.1，项目要求 Node >=24。子 Agent 首次目标检查在 Node 22 通过；主 Agent 改用 bundled Node 24.19.0 后完整检查通过，子 Agent 的最终修订也在 Node 24 验证。
- 当前架构文档 16 已同步；文档 23 的旧路径属于历史迁移映射，79 的旧函数名属于历史 Bug 证据，保留历史记录，不把它们当成运行引用。
- 原工作区的 AGENTS.md 用户改动与未提交文档均保留；新工作树只携带本次调研/方案，不带入用户的 AGENTS.md 改动或 F10.1c 分支历史。

### 验证

环境：Windows PowerShell，Node 24.19.0，pnpm 10.33.0。使用根锁文件安装依赖，未修改包清单或锁文件。

- pnpm typecheck：通过。
- pnpm exec vitest run tests/llm/adapters/qwen.spec.ts tests/llm/protocols/completions.spec.ts：2 文件、12 测试通过。
- pnpm test：89 个测试文件、530 项测试全部通过；最终修订后完整检查耗时 38.55 秒。
- rg 检查 src/tests/scripts 的旧 qwen/request、qwen/sse 及旧函数/常量：无运行引用。
- git diff --check：通过。

仅使用离线响应与 Mock，未调用真实模型、未占用 GPU、未读取订阅凭据。代码提交为 17f1900；独立交付见 [PR #49](https://github.com/likeWind221/Navo/pull/49)，CI 与合并结果以该 PR 的 checks 和合并记录为准，不把本机通过写成 CI 通过。

### 下一步

2026-10-13 用户明确授权合并后，PR #49 在最新 head 20cbc3b 的 CI verify 成功（耗时 1 分 1 秒）后 squash 合入，master 提交为 349b035。M1.1 更新为 ✅；代码导读已交付。用户同时授权继续由子 Agent 实施 M1.2，记录见 [86](ModelIntegration.md#devlog-m1-2-responses)。M1.3–M1.4 不自动开始，当前持久化主线仍为 F10.1d。

M1.1 收口交接：该步授权仅 M1.1，修改文件见本记录；生产协议、Qwen 和相关测试已完成，代码导读与实际验证边界已交付。收口时 Responses/replay/认证契约未落实；随后用户授权的 M1.2 由记录 88 接续，不改变 M1.1 的历史范围。

<a name="devlog-m1-2-responses"></a>

## M1.2 Responses 连续对话与工具往返

### 做了什么

2026-10-13 用户授权 squash 合并 M1.1 PR #49，并继续由子 Agent 实施下一步。工作树复用，分支 phase10-m1.2-responses 从合并后的最新 master 349b035 创建，不从旧 M1.1 tip 延伸。

授权范围：公共 Responses 请求/流/原生历史回传、通用流聚合与 Session 助手消息传递，以及离线工具闭环与异常验收。主 Agent 独占文档、完整验证与 Git 收口，开发子 Agent 实施 src 与直接相关 tests，只读审查子 Agent 检查协议完整性。实现已完成，尚未合并。

新增 protocols/responses/request.ts、stream.ts、item.ts、replay.ts、event.ts；修改 llm/types.ts、accumulator.ts、collect.ts、agent/request.ts 与 session/store.ts；新增协议测试和 AgentRuntime 闭环测试。Qwen、Host 装配、认证、前端与 RPC 契约不修改。

### 关键决策

沿用 [84](ModelIntegration.md#devlog-model-protocol-design) 的单向职责。Responses 协议不负责 HTTP 认证或厂商选择；调用方提供 provider/model/tool namespace。原生回传信息随成功助手消息保存，不依赖 Adapter 缓存，不交给桌面展示事件。公共协议可表达的参数与 ChatGPT 订阅的准入限制分开，后者留给 M1.4 接入边界。

- serializeResponsesRequest 将 system 转为有序 developer input，把工具定义分组到调用方指定的 namespace；工具结果按 call_id 关联，不按工具数组次序猜测。stream:true、store:false，无 previous_response_id；协议可表达 temperature/max_output_tokens，订阅禁用策略不放在公共 codec。
- translateResponsesSse 复用 SSE 解帧，以 output_index 定位原生项；text/refusal 的 content_index 与 reasoning 的 summary_index 各自累积。最终 done 值只允许延长已发布前缀，通过 reconcileTextPart/reconcileSummary/reconcileArguments 补尾，冲突报错。首个终态后立即收口；failed、incomplete、缺终态及残缺工具不会成为成功工具执行。
- item.ts 拥有每项的身份与内容状态。upsertItem/applyIdentity 保持 type/id/call_id/name/namespace 不变；startTool 在发布事件前校验 namespace；completeTool 要求实际 output_item.done，参数流结束不替代项结束。正文、摘要和拒绝回答均投影为既有 canonical 内容。
- ReplayEnvelope 只描述版本、protocol 字符串、provider/model 来源及 items；items 的 contentIndex 为 null 时表示无可见内容的原生 reasoning。通用层不解析 payload。replayPayload 去除正文、摘要文字和参数，保留原生辅助信息；request 的 restoreReplay/restoreMessage/restoreReasoning/restoreFunctionCall 从当前 canonical 消息恢复正文和参数，避免第二份文本覆盖会话事实。
- readResponsesReplay 校验协议、版本和来源，Responses 的原生 message/reasoning/function_call 关键字段由所属模块校验。message 顶层 phase 可缺省/null/commentary/final_answer，不强制所有模型输出 phase。固定 provider/model 会话，来源不匹配时报错，不自动降级。
- StepAccumulator 保持原有内容过滤，replay() 同步过滤元数据并把稀疏流索引重映射为最终紧凑内容位置；collectStream 携带该信封，requestModel 写入助手消息。Session 的 eventMessage 保留有 replay 的空正文助手消息，原来无正文也无 replay 的空消息仍过滤，因此 reasoning-only 成功回复也能进入下一次请求。
- Responses 规范失败可标记内部 exposeCode，让已发布内容后的错误保留源诊断码；requestModel 保留 stream-output-interrupted 的不可自动重试语义，并在公开 failure 前剥离内部标志。Qwen/Mock 的默认文案与 RPC 的既有展示字段不变。

stream.ts（291 行）与 item.ts（253 行）分别拥有整次响应编排与项状态，不再继续拆出无语义转发层。协议测试 301 行保留在单个文件：它验证同一请求—响应—回传能力，大部分篇幅是相互关联的原生 fixture，没有独立生产状态机；Agent/Session 跨层场景另在 agent/responses.spec.ts。

Harness 参考沿用已核对的官方快照 d743267388641bc76f17c45ce8b4c231aed1d32c：llm/src/types.ts 的 ReplayEnvelope、llm/src/assembler.ts 的同步内容裁剪与 llm-deepseek/src/replay.ts 的来源/版本/块校验。采用不透明回传与所有者校验；不采用动态提供商框架、自动降级、额外重试或 Messages transport。

### 坑与发现

原生 encrypted reasoning 即使没有可见摘要仍须保留；工具参数不完整或响应未成功时不能执行工具。Session 重启持久化与订阅认证均未在本步授权。

首次完整检查暴露旧 Host 错误文案回归：统一追加源码会改变 Qwen/Mock 的既有断言，已用内部显式标志修正，没有通过改旧断言绕过。审查还修正了 raw replay 覆盖 canonical、缺 output_item.done 放行工具、多内容段被当作整体前缀、仅在 done 出现的 reasoning 丢失和 phase 被误当必填字段。只读审查对子段与 refusal 做 Node24 最小复现后确认无阻塞。

开发期间 F10.1d PR #50 合入主线，因此实现从最初 349b035 重基到最新 master 9d5b580；保留该次持久化代码与计划更新，不覆盖它们。88 号记录已先分配给 M1.2，F10.1d 的独立记录为 89。

### 验证结果与边界

环境：Windows PowerShell、Node 24.19.0、pnpm 10.33.0。pnpm typecheck 通过；子 Agent 最后修订的 4 个相关文件、33 项测试通过；主 Agent 在最新 master 9d5b580 上运行 pnpm test：91 个文件、554 项全部通过（27.57 秒）。git diff --check 通过。本轮没有依赖变更。

离线覆盖：纯文本、多内容段、refusal、summary done、隐藏 encrypted reasoning、工具参数补尾及冲突、缺 item done、首终态唯一、失败/incomplete/断流；实际 LLMService + AgentRuntime + Session + test_echo 工具往返，重建测试 Adapter 后下一请求恢复原生 ID、phase、namespace、call_id 与结果；reasoning-only 回复进入后续请求；取消不执行工具。

未调用真实模型、未读取凭据、未占用 GPU。当前只证明离线协议与内存 Session 往返，不证明账号准入、真实 HTTP 认证/连接取消、订阅字段兼容或旧会话进程重启恢复。CI 以独立 PR 最新 head 的 checks 为准。

### 下一步

2026-10-13 用户明确授权合并后，[PR #51](https://github.com/likeWind221/Navo/pull/51) 在最新 head 941a49c 的 CI verify 成功（56 秒）后 squash 合入，master 提交为 c27dd34。M1.2 更新为 ✅；下一功能为 M1.3 本机订阅授权与账号模型查询，需单独确认范围，M1.3/M1.4 不提前实现。

M1.2 收口交接：该步授权仅 M1.2，文件与验证见本记录；代码导读已交付。Responses 已有公共 codec 与消息传递，但生产 OpenAIAdapter、OAuth、Host 选择和前端尚未落实。

<a name="devlog-m1-3-chatgpt-auth"></a>

## M1.3 本机订阅授权与账号模型查询

### 做了什么

2026-10-13 用户确认方案并授权实施 M1.3。独立工作树 `D:/Program/Navo-m1.3`、分支 `phase10-m1.3-chatgpt-auth` 从当时与远端一致的 master b92b13a 创建；保留原目录 F10.1c 分支中的既存修改。90 号已在原目录分配给前端规划，因此本记录使用 91。

新增 `src/llm/auth/chatgpt.ts` 及同名目录下的 flow/token/store/permissions/schema/models/types/error；新增 `scripts/chatgpt.ts` 与直接相关测试。根包增加 `pnpm chatgpt`，固定 jose 6.2.12、proper-lockfile 4.1.2 与 @types/proper-lockfile 4.1.4。未修改前端、RPC、Host 装配、Qwen 或 Responses codec。

入口命令：`pnpm chatgpt login [--new | --account ID]`、`accounts`、`models [--account ID]`、`logout [--account ID]`。账号列表只输出稳定 ID、标签、状态、邮件及订阅权限标志，不输出凭据。默认使用 `~/.navo/auth/chatgpt.json`，`NAVO_HOME` 可覆盖。

### 关键决策

- `ChatGPTAuth` 是账号生命周期入口；认证不依赖 Agent、Session 或模型流。一次登录先监听 `127.0.0.1` 的可用端口，再打开浏览器；每次独立 state/nonce/PKCE，回调路径固定 `/auth/callback`。使用 Navo 自身名称和稳定 Host ID。Ctrl+C 或五分钟期限取消登录，关闭监听及浏览器预建连接。
- 首次注册取得发行 client ID 后先保存 pending 记录；令牌交换失败不会激活账号。再次登录复用注册，不以邮件合并账号。验证 ID token 的签名、issuer、audience、expiry、nonce，检查实际授予的 `chatgpt.tokens.use.direct`；已有账号还核对已验证身份，验证失败不覆盖活动账号。并发登出或其他登录改变记录后，旧登录结果不能再次激活它。
- `ChatGPTTokens` 只处理官方 token/discovery/JWKS/revocation；jose 实施标准签名验证，不手写 JWT 算法。令牌请求错误只公开受限错误码和 HTTP 状态，不显示原始响应或授权 URL。PKCE 使用 SHA-256 是 OAuth 协议要求，不是文件完整性校验。
- `ChatGPTStore` 拥有稳定 Host ID、注册及原子文件写入。Windows 对新建 auth 目录移除继承并授予当前 SID 完全控制，读写前检查目录/文件 owner 和实际 allow ACL，owner 与 allow ACL 均只接受当前 SID、系统和管理员，拒绝其他 SID；非 Windows 使用 owner 与 0700/0600。不会修改整个 NAVO_HOME 的权限。JSON 版本与结构在持久边界校验。
- 同一账号同进程共享刷新；proper-lockfile 的跨进程锁位于受保护 auth 目录，所有读改写、刷新及登出共用锁。获得锁后重读，距离过期不足一分钟才刷新，一次保存新 access/refresh/expiry。锁争用可等待四十秒，网络操作最多三十秒；没有 HTTP 重试或自动切换计费。取消等待者只解除其等待，不取消共享刷新。刷新凭据已失效时清理令牌并记录 reauth-required。
- 登出在锁内先取消本实例该账号的目录查询，撤销后清除本地令牌，保留注册身份与 Host ID；网络或服务失败仍完成本地登出并明确 remote revocation 未确认。没有本地令牌时不声称再次确认过远端撤销。其他进程不能在本地登出后重新刷新写回凭据；其他进程已经发出的网络请求由服务端撤销约束，本步没有跨进程运行时广播。
- `models` 使用选定账号的有效令牌查询公共 `/v1/models`；校验 models/slug/visibility，显示 visibility:list 条目的名称与 slug，并保留服务端顺序。不把 API-key 目录结构当成订阅目录，不硬编码可用模型。

短文件边界复核：error.ts 是整个 ChatGPT 认证模块公开错误的定义，供各职责模块共同使用；models.ts 拥有独立目录 HTTP 请求及响应校验，与令牌交换和凭据事务的变化原因不同，保留独立文件。没有新增内部 re-export index 或解释性源码注释。

Harness 源码对照：官方快照 d743267388641bc76f17c45ce8b4c231aed1d32c 的 `packages/llm/llm-deepseek/src/adapter.ts`。采用认证解析与请求生命周期分离、取消和消费结束清理的职责；OAuth 登录与共享刷新拥有独立生命周期。未移植 Messages transport、文件上传、降级和 idle watchdog。Navo 本步尚未创建 OpenAIAdapter。

### 坑与发现

- OpenAI 当前官方说明支持本机个人项目；旧方案中 UNLICENSED 不等于开源许可的事实保留，但不能据此断言本机个人项目不能接入。真实账号准入仍须实测。
- Windows PowerShell 从 PowerShell 7 环境继承模块路径时，Get-Acl 的模块自动加载失败；改为通过 Windows PowerShell 的 .NET File/Directory.GetAccessControl 直接读取 owner 与 ACL，不修改机器配置或引入备用分支。随后实际 ACL 正常与 Everyone 放宽后的拒绝均通过。
- 默认 node 为 22.23.1，本轮显式使用 Codex bundled Node 24.19.0，符合项目 node:sqlite 与 Node >=24 要求；没有修改用户的全局运行时。
- 首轮 PR CI 在管理员运行环境中创建目录，默认 owner 为 Administrators；原实现只接受当前用户 owner，导致认证测试被拒。修正为 owner 同 ACL 一样接受当前用户、SYSTEM、Administrators，仍拒绝其他 owner/allow SID，不放宽 Everyone 的负向验收。该轮同时有一项既有文件工具取消竞态失败，未修改无关文件或断言，后续以新 head 的完整 CI 为准。
- 修订后本机全量复验出现认证及既有 Shell 超时。认证状态单测此前每次读改写均调用 PowerShell 查询权限，反复启动进程增加并行测试负载。将状态单测的重复权限读取 mock 掉，保留新建目录时的真实保护；实际目录/文件 ACL 与 Everyone 负向验收独立运行，跨进程刷新子进程仍执行真实权限检查。未修改生产权限读取或既有文件工具测试，也未跳过场景。
- 认证等待、回调接收不等于授权成功；目录可见也不等于真实推理可用。

### 验证与边界

专项测试首轮：3 文件、20 项通过（59.31 秒）。覆盖 OAuth 回调、PKCE、拒绝授权、取消释放监听、签名/issuer/audience/expiry/nonce、权限不足、未完成注册恢复、同邮件不同注册、重建凭据实例、真实 Windows ACL、双进程刷新仅一次、取消共享刷新等待者、刷新/登出竞态、失效 grant、撤销未确认、本实例查询取消、目录结构与顺序。收尾补充 pending 登录被登出后的拒绝激活测试。

`pnpm typecheck` 与 CLI 单独类型检查通过；pending 登录竞态修订后全量 94 文件/575 测试通过（82.56 秒），新增认证测试共 21 项。`git diff --check` 通过。CLI 不在现有 tsconfig include 内，使用 `pnpm exec tsc --ignoreConfig --noEmit --strict --target ES2024 --module ESNext --moduleResolution Bundler --types node scripts/chatgpt.ts` 单独检查，没有扩大既有 tsconfig。

[PR #52](https://github.com/likeWind221/Navo/pull/52) 已创建，初始代码提交 6dfce9c；首轮 CI run 38369742913 的 typecheck 通过、test 未通过（上述 Windows owner 及一项既有取消竞态），未合并。owner 与测试负载修订后，`pnpm typecheck` 及完整 `pnpm test` 通过：95 文件/576 测试、28.04 秒；认证验收共 4 文件/22 测试。实际 ACL 正负向与双进程刷新均保留。最新修订的 CI 以 [PR #52 checks](https://github.com/likeWind221/Navo/pull/52/checks) 为准，不将初始 head 的失败当成后续结论。

真实账号验收：用户在浏览器完成授权，`pnpm chatgpt login` 验证 ID token 并保存 connected/sharing:true；另一个 CLI 进程执行 `models` 成功恢复凭据并得到 7 个可见模型，顺序为 gpt-6.1-sol、gpt-6-astra、gpt-6-sol、gpt-6-luna、gpt-5.6-sol、gpt-5.6-terra、gpt-5.6-luna。`logout` 实际调用官方 revocation endpoint 得到 HTTP 200 后清除本地令牌；再运行 `accounts` 确认 signed-out、sharing:false 且没有活动账号。未调用推理。

真实只读 discovery 成功：issuer `https://auth.openai.com`，JWKS `https://auth.openai.com/.well-known/jwks.json`，撤销 `https://auth.openai.com/api/accounts/oauth/revoke`。真实 access token 尚未自然过期；轮换刷新由离线令牌 fixture 与双进程测试证明，本轮未等待真实过期或强制刷新。

2026-10-13 最新 head 6d30ec4 的 CI verify 通过（[run 38370629423](https://github.com/likeWind221/Navo/actions/runs/38370629423)，1 分 6 秒）。用户明确授权合并后，PR #52 squash 合入 master，提交 deadcaa；远端功能分支已删除。本机完整检查、真实账号专项及合入验收均通过，M1.3 更新为 ✅。代码导读已交付；真实凭据仍保持已登出状态。

未验收边界：生产 OpenAIAdapter、Host provider 选择、前端页面与真实推理留给 M1.4；Session 重启恢复留给 F10.2；真实令牌自然过期后的刷新仍未实测，不把离线刷新验收写成真实账号刷新成功。

### 下一步

下一功能为 M1.4 Navo 使用订阅模型完成工作，需单独确认；本次授权仅实施与合并 M1.3。研究库已新增并回读确认 M1.3 凭据生命周期决策（想法表 rg5T4x），未覆盖原模型接入决策或项目目标。原目录既存改动保留，独立工作树保留供代码 review。

<a name="devlog-m1-4-openai"></a>

## M1.4 Navo 使用订阅模型完成工作

### 做了什么

2026-10-13 用户授权实施及真实验收，指定 GPT 6-Luna。从最新 master 74abd52 建立 D:/Program/Navo-m14、phase10-m1.4-openai；保留原目录旧 F10.1c checkout 的既存修改，M1.1–M1.3 已在远端合入。

新增 OpenAIAdapter；修改 Host 配置与装配、Agent 失败输出、Responses namespace；补充直接相关测试及 scripts/subscription.ts，scripts/real.ts 支持所选 provider。未修改 frontend、共享 RPC/IPC、登录 UI、Session 持久化或运行中模型切换。

### 关键决策

- LLM_PROVIDER 缺省 qwen；openai 要求显式 LLM_MODEL，可用 LLM_ACCOUNT_ID 指定已保存账号。NAVO_HOME 确定数据库与认证目录。OpenAI 拒绝 LLM_MAX_TOKENS、LLM_TEMPERATURE、LLM_ENABLE_THINKING、LLM_API_KEY、LLM_BASE_URL，不继承 Qwen 参数或切计费。
- Host 按配置联合类型装配 Adapter，同一模型传入普通回合及 Project Runtime。Electron 原有 frontend/electron/host/launch.ts 继承环境并启动 src/host/main.ts，源码检查无需修改前端；未声称完成 Electron UI 人工验收。
- Adapter 从 M1.3 获取有效令牌，调用公共 /v1/responses，组合 M1.2 请求与 SSE 转换。请求拥有 HTTP/消费取消，finally 清理；共享刷新不属于模型 AbortController。凭据不进入 Renderer、请求快照或日志。
- HTTP 失败保留状态、受限机器码和至多 1024 字符诊断，支持 detail 准入错误。订阅错误不映射 RATE_LIMIT/SERVER；已展示内容后的 subscription_sharing_* 保留原码与诊断，仍不自动重放。复用既有 Runtime、Session、ToolService、deadline，不新增 Agent Loop、HTTP 重试或 fallback。
- Harness 已只读核对 d743267388641bc76f17c45ce8b4c231aed1d32c 的 packages/llm/llm-deepseek/src/adapter.ts；采用请求取消、serialize/parseSse/translate 分工与结束清理，不采用 Messages transport、文件上传或额外 watchdog。

### 坑与发现

首次 HTTP 400 missing_required_parameter 指向 tools[0].description；补齐 namespace 必填描述后真实文本/read 续接通过。登记 [BUG-009](BugInvestigations.md#bugfix-bug-009-namespace)。首次全量唯一失败是旧 quota 断言预期泛化断流错误，更新为保留订阅码/消息。真实重启首次标记多了句号，明确脚本提示后只补验剩余重启/刷新。

### 验证与边界

bundled Node 24.19.0；pnpm typecheck 通过。独立脚本检查：pnpm exec tsc --ignoreConfig --noEmit --strict --target ES2024 --module ESNext --moduleResolution Bundler --types node scripts/subscription.ts scripts/real.ts src/tools/builtins/fetch/output/gfm.d.ts，通过。完整 pnpm test：96 文件/585 测试通过，34.35 秒。含 Qwen 回归、配置拒绝、不登录不发 HTTP、额度单次失败且不切 provider、提前退出释放 body 和取消句柄。

真实账号重新登录成功，目录确认 gpt-6-luna。LLM_PROVIDER=openai、LLM_MODEL=gpt-6-luna 后执行 pnpm exec tsx scripts/subscription.ts --refresh；标点修正后 --restart --refresh 补齐剩余场景。真实 stdio Host 文本、read package.json -> 模型续接、正文后取消、取消后新回合、新进程复用凭据，以及官方 refresh 轮换保存后新进程推理全部通过。

刷新使用现有 ChatGPTTokens.refresh 与受保护 Store 事务主动调用官方端点；不篡改过期时间，未等待自然到期。自动临期与并发刷新由 M1.3 离线测试覆盖。只读取 package.json，未执行写工具、Shell 或 GPU 实验；保持账号登录。前端 UI、其他账号/模型、旧 Session 重启恢复未验收。

[PR #54](https://github.com/likeWind221/Navo/pull/54) 当前 head fb9b179 的必需 verify 全部通过（[CI 38375378364](https://github.com/likeWind221/Navo/actions/runs/38375378364)，安装、typecheck、test 均成功），于北京时间 2026-10-13 17:20:52 squash 合入 master 849a126。按用户规则直接合并，未再次询问。

### 下一步

本步已完成并合入；文档状态单独以 docs 提交收口，不重复运行已通过的代码测试。不开始下一 Step。F10 主线仍为 F10.2。
