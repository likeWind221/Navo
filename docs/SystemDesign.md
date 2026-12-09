# Navo Discover 系统设计

[产品定义](PRD.md) · [代码地图](CodeMap.md) · [开发待办](Plan.md)

## 当前系统

当前 React 应用的默认入口是 Discover 示例页。Web 与 Electron 由 Discover 的本机 Fastify Host 提供页面和 API。页面通过同源 HTTP 查询固定的小红书示例，展示详情、搜索空状态、错误与缓存。真实平台授权、查询及本地 Feed 持久化属于 [F1](Plan.md#f1-discover-feed)。

```text
Web / Electron -> React Discover -> Fastify /api/v1/feed -> Feed service -> example connector
                                                               |
                                                               +-> in-memory cache
```

### 模块与启动路径

- `Discover/` 管理 Node.js Host 进程、本机存储、后端脚本和验证。`main.ts` 管理进程信号与 Host 锁，`server.ts` 装配 Fastify 健康检查、鉴权和产品路由。组合入口在同一个回环地址提供页面和 API。Host 将运行中实例发布到 `NAVO_HOME/workspace.json`，探测时校对实例标识。兼容已有的 `NAVO_HOME` 查询、数据库及实例发现格式。见 [进程入口](../Discover/src/main.ts)、[Fastify](../Discover/src/server.ts)和[本机 Web CLI](../Discover/scripts/web/main.ts)。
- `Frontend/` 提供 Vite 开发资源、Electron 构建的 `out/renderer` 和窗口。开发资源由 Frontend 的 Vite 适配器挂载到同一个 HTTP server，构建资源由 Host 静态分发。Electron 用外部 Node 调用 Discover 的 CLI，收到地址后打开窗口。退出时，只有自行启动的 Host 收到携带启动密钥的关闭请求。见 [页面适配](../Frontend/scripts/web/vite.ts)与[桌面启动](../Frontend/electron/host/window.ts)。
- `Cloud/` 提供独立的包、构建和验证入口。本机启动链仅使用 Discover 与 Frontend。见 [Cloud 包](../Cloud/package.json)。

`Discover/shared/` 保存既有 HTTP 类型、校验与客户端，以及本机启动所需的公开参数、地址和控制端点。根包转发旧的本机开发命令，各模块独立安装和验证。

### 本机 Feed

- [Feed v1 契约](../Discover/shared/http/feed.ts)包含来源 ID、名称、示例模式与授权状态。响应的条目 ID 在同一来源内稳定，随同统一标题、作者、摘要、日期、主题和可选原文链接返回。`POST /api/v1/feed/search` 验证关键词，限制为 200 字符并去掉首尾空白，空关键词查询全部示例，空结果仍返回 200。授权不足返回 403，来源暂不可用返回 503 和可重试标记。
- [连接器](../Discover/src/feed/index.ts)报告当前授权状态并将查询结果映射为统一条目。实例对应一个来源。示例连接器允许以未连接状态搜索。真实连接器需要有效授权，查询收到取消信号时应停止。Feed 服务将单次调用的超时设为 10 秒，已取消、超时或无效的结果不会写入缓存。
- Feed 服务以来源内的条目 ID 去重。单次响应重复时取首条，成功后合并进 Host 进程内缓存，空结果与失败保留已缓存条目。缓存从三条示例开始，每次 Host 重启时重新初始化。`GET /api/v1/feed/cache` 直接读取 Feed 快照，前端可在查询失败时读取它，并手动重试原关键词。
- Feed 路由复用 Fastify 的本机鉴权。Web 与 Electron 由同源入口接线。查询路径由 Discover 业务层执行，依赖固定示例与进程内存，可在 Cloud 停止和未配置模型密钥时运行。

### 现存 Research Workspace 运行链路

Research Workspace 保留历史实现及开发预览。Discover 直接组装领域服务，并以 SQLite 保存会话和项目数据。关闭时 Fastify 先取消 HTTP 订阅及请求，再等领域运行和后台任务收尾，最后释放 SQLite 与 Host 锁。React 工作区通过同源 HTTP 与本机 Host 交换 JSON 和 SSE。普通会话与 Main / Node 共用 Agent Runtime，由调用方绑定不同的会话、上下文与工具范围。

```text
Browser / Electron window
          |
 React workspace
          |
 HTTP JSON / SSE
          |
 Fastify Host
          |
 Agent Core / Project Runtime / Resource Service
          |
 SQLite Storage
```

#### Research Workspace 职责与数据归属

| 区域 | 职责 |
| --- | --- |
| Agent | Fastify 产品路由调用内部 Agent Runtime，由 Mastra SDK 驱动模型与工具循环。现有会话上下文、供应商协议、工具校验和回合事件继续用于旧工作区。 |
| 项目运行 | 根据会话身份选择 Main 或 Node，提供当前目标、路线与资料可见性。Main 规划和协调，Node 执行与提交，Main Review 记录审查结论。领域 Store 保存项目、路线、节点及各自状态。 |
| 资料库 | 管理资源身份、目录、权限和正文代次。正文处理、向量索引和图谱抽取各有生命周期，检索将有效候选映射回当前原文。 |
| 持久化 | SQLite 保存回合和领域状态。Session Store 维护会话记录，Project、Roadmap、Node 和 Resource 的状态由所属服务解释。Host 重启后从持久数据恢复运行所需状态。 |
| HTTP 与窗口 | Host 按会话、项目、运行和资料分配路由并检查访问权限。共用客户端读取 JSON 和 SSE。本机路径由同一个页面弹窗提交，Electron 主进程负责启动和管理窗口。 |

#### Research Workspace 主要流程

1. **会话回合。** 用户提交输入，Host 验证请求并解析会话身份，Agent Runtime 组装上下文、调用模型和工具、保存回合结果。桌面通过公开流观察过程。历史、会话快照与实时事件共同支持关闭重开后的恢复。
2. **项目任务。** Main 围绕项目目标规划路线，Node 在自己的会话执行并提交，Main 审查后根据结论推进或返工。项目和节点状态由后端管理，共用界面用快照及订阅更新视图。Node 通过运行 ID 查询快照、按序号补读事件及显式取消。自动运行的调度与暂停由项目侧服务负责。
3. **资料查找。** 导入后按正文代次保存片段，词法索引和向量构建各自使用同一批片段 ID。项目检索先限定可见资源，在其中计算 BM25 统计并按片段 ID 融合词法与向量候选，交付前校验当前正文代次并按资料归并。未配置 Embedding 时，混合搜索可独立使用词法索引。Main / Node 调用资料工具，用户问题搜索使用 Host 的公开接口。

检索入口见[检索实现](../Discover/src/resource/retrieval.ts)和 [F13.7 开发记录](Notes/ResourceRetrieval.md#devlog-f13-7-rag-plan)。旧工作区的交付和验收范围见 [Research Workspace 旧计划](Notes/PlanningHistory.md#research-workspace-plan-archive)。

## 目标架构

首版由 Frontend 与 Discover 完成来源查询和本机内容处理。模块在首版及后续同步阶段的职责如下。

```text
Frontend -> local HTTP -> Discover -> authorized content sources
                             |
                             +-> local SQLite
                             |
                             +-> Cloud (optional sync, later phase)
```

| 目标模块 | 职责 |
| --- | --- |
| `Frontend/` | Web 与 Electron 启动、Discover Feed、来源及兴趣设置、收藏与知识库页面。通过本机 HTTP 取得业务数据。 |
| `Discover/` | Node.js 本机后端。Fastify 负责路由与生命周期，业务服务负责来源授权与查询、条目统一与去重、缓存、排序、反馈及知识库读写。SQLite 保存本地业务数据，来源凭据留在本机并使用系统安全存储。 |
| `Cloud/` | 重构阶段交付可独立验证的骨架。后续同步阶段管理 Navo 账号和设备，存储用户选择同步的知识条目和变更。云端技术栈届时定案。 |

R4 的 `Agent/` 持有 Mastra 实例、模型与工具接线，以及工作区事件转换。Fastify 保留原有 HTTP 和 SSE 端点，内部直接调用 Mastra SDK。Mastra 的可恢复流已关闭，已有 SQLite 会话与公开事件继续承担恢复契约。默认 DeepSeek 未配置密钥时，Host 健康检查、Feed 示例和无需模型的路由可照常运行。模型回合在需要推理时返回模型不可用结果。内容采集、排序和收藏由后续的 Discover 领域服务直接编排。

### 首版内容流

1. 用户在 Web 或 Electron 选择小红书并提交关键词。需要来源授权时，用户按需连接平台账号。
2. Discover 调用连接器获取笔记元数据，转换为统一条目，保存采集时间和结果，并在本机去重及缓存。离线或查询失败时可浏览已有缓存，恢复后可重试。
3. 个性化 Feed 根据关注及排除主题选择查询条件，在本机对候选内容进行规则排序，展示原始来源和推荐理由。收藏与「不感兴趣」反馈更新本地偏好。

小红书授权与可查询字段在 F1.1 验证。抖音为下一优先来源，按其独立的授权及查询验证结果排期。知识库的可选同步、LLM 摘要、多模态处理与 DeepSearch 见 [产品版本规划](PRD.md#版本范围)。

## 历史设计

- [Harness 与早期 Agent 闭环设计](Notes/Research.md#harness-design)记录早期参考和设计原型。
- [项目运行设计](Notes/ProjectRuntime.md#devlog-phase-9-project-runtime-design)记录 Project、Main、Node 与 Roadmap 的形成过程。
- [GraphRAG 后端设计](Notes/ResourceRetrieval.md#devlog-f13-3a-graphrag-design)记录资料证据和图谱的初始设计。
- [源码目录迁移方案](Notes/Engineering.md#structure-plan)记录迁移前后的路径映射。当前入口集中在[代码地图](CodeMap.md)。
