# Fastify HTTP 层与 Web／桌面复用

本文保留 F18 的早期设计、当时的启动方式和验收记录。后续迁移见[纯 HTTP 与统一工作区迁移](Engineering.md#http-workspace-refactor)，现行 Host 与工作区入口见[代码地图](../CodeMap.md#现存-host-与-research-workspace-后端入口)。

本笔记记录 [F18 历史排期](PlanningHistory.md#research-workspace-plan-archive)及本地实现。首版在已有项目里从 Web 或桌面发起单节点任务，实时查看进度，刷新后接回同一次运行，并手动取消。节点页显示交付摘要、产物引用及待验收状态，验收操作沿用现有项目工作区。

## 架构与职责

```text
Web UI -> Fastify HTTP API -> 运行记录与订阅 -> Cordis ProjectRuntime
  ^                                 |                    |
  | GET 快照 / SSE                  |                    | 执行进度与终态
  +---------------------------------+<-------------------+
```

- Fastify 负责 HTTP 路由、请求校验、鉴权入口、错误映射与 SSE 写出。现有 [Cordis 应用装配](https://github.com/likeWind221/Navo/blob/fe963f423590236d86b3dafe2d579691b3aed73b/src/app.ts) 继续管理项目、会话、节点和 Agent 服务。
- [运行服务](https://github.com/likeWind221/Navo/blob/fe963f423590236d86b3dafe2d579691b3aed73b/src/project/runs.ts)负责 `runId`、提交去重、状态、取消和事件顺序。复用 [`ProjectRuntime`](https://github.com/likeWind221/Navo/blob/fe963f423590236d86b3dafe2d579691b3aed73b/src/project/index.ts) 的 `startNode` 和 `continueNode`，沿用节点上下文、并发限制和验收规则。HTTP 取消通过创建运行时绑定的 AbortSignal 作用于该次执行。
- F18 初期，回合读取流关闭时会取消对应执行。持久 Node 运行由 Host 持有，上游 SSE 关闭只解除订阅，显式取消才向这次运行发出停止请求。
- 云端先提供 API。桌面复用时，Electron 启动本机 Host，在回环地址提供同一 API。桌面壳负责 Host 启停、就绪和原生能力，业务请求由共用 Web UI 发送。

## 首版 API

| 操作 | 入口 | 行为 |
| --- | --- | --- |
| 查看项目 | `GET /api/v1/projects`、`GET /api/v1/projects/{projectId}` | 列出可访问项目并读取项目路线和节点。 |
| 打开节点 | `GET /api/v1/projects/{projectId}/nodes/{nodeId}` | 返回节点状态、可用操作、交付信息及最近一次运行编号。 |
| 创建节点运行 | `POST /api/v1/projects/{projectId}/nodes/{nodeId}/runs` | 传入任务文本和 `requestId`。校验身份、项目权限和节点归属后返回 `202` 与 `runId`。同一身份在同一节点重复提交相同请求时返回原 `runId`，同一 `requestId` 对应不同内容时返回冲突。 |
| 查询运行快照 | `GET /api/v1/runs/{runId}` | 返回运行归属、当前状态、已有产物引用以及快照所覆盖的最后事件序号。 |
| 订阅运行进度 | `GET /api/v1/runs/{runId}/events` | 通过 SSE 发送带序号的公开运行事件。断线后按 `Last-Event-ID` 补发。 |
| 取消运行 | `POST /api/v1/runs/{runId}/cancel` | 授权后只向该运行发送停止请求。重复取消返回已有状态。执行端确认停止后发布取消终态。 |

查询、订阅、取消均按 `runId` 查回项目与节点并重新校验访问权限。旧运行的取消请求只影响旧运行。运行失败、主动取消和需要验收分别呈现，节点的最终验收结果继续由现有业务流程记录。

## 状态与断线恢复

快照和公开事件使用同一运行内单调递增的序号。首次打开页面先取快照，再从快照游标之后订阅；后续重连可用最后确认的事件序号继续。保留窗口内按序补发，窗口之外返回明确的重新同步信号，前端重新取快照。客户端以 `runId` 和序号去重。

首版至少持久化运行身份、归属和终态，优先复用现有存储。浏览器刷新和 Host 重启分开处理。浏览器刷新后继续观察原运行；Host 重启时，遗留且无法确认仍在执行的运行标记为中断，由用户显式发起下一次执行，避免重复执行已经发生的工具操作。

SQLite v11 保存请求标识、输入摘要及运行快照。活跃运行保留最近 256 条事件，Host 保留最近 32 次结束运行的事件窗口。快照包含最多 64,000 个字符的助手文本和终止状态。SSE 输出公开状态和助手文本增量，历史窗口过期时客户端重新读取快照。

## 启动

- 使用 Node.js 24 或更新版本。首次启动时在项目根目录分别运行 `pnpm install` 和 `pnpm -C frontend install`。默认启动可复用相同工作区已运行的本机 HTTP 服务，显式固定端口的启动遵循独立 Host 锁。
- 本地 Web 在项目根目录运行 `pnpm web`。入口在同一个进程装配 Host、Fastify 和 Vite，页面与 `/api/v1` 共用一个回环监听端口。就绪后打印地址，本地启动时打开默认浏览器。SSH 会话和 `--no-open` 只打印地址。`pnpm -C frontend dev:web` 进入同一套开发模式，保留 Vite 热更新。
- 默认从 `http://127.0.0.1:5173/` 提供页面。默认端口已占用时会自动选择可用端口，以终端显示的地址为准。显式端口可以通过 `--port` 或 `NAVO_WEB_PORT` 指定，端口不可用时会报错。浏览器同源 API 请求在进程内完成认证。在启动终端按 Ctrl+C 会释放 Host 和监听端口。刷新页面时 Host 继续运行。
- Electron 在项目根目录运行 `pnpm -C frontend dev`。窗口优先加载已运行的工作区，否则启动本机服务。关闭 Electron 时由启动该服务的实例负责停止。
- 独立节点运行 API 可以设置 `NAVO_HTTP_TOKEN` 后运行 `pnpm host:http`。该命令默认监听 `127.0.0.1:3340`，可用 `NAVO_HTTP_PORT` 调整。完整 Web 工作区由 `pnpm web` 提供。

Web 启动参考 DeepSeek Harness 的 [CLI profile boot](https://github.com/deepseek-ai/deepseek-harness/blob/master/apps/cli/src/profile-boot.ts) 和 [Web App 就绪与浏览器交接](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/bundle/web-app/src/index.ts)。Navo 的启动入口直接装配现有 Cordis 运行时与 Fastify，并在开发时把 Vite 挂到同一监听器。Harness 通过 profile 的插件树装配 Web 服务，默认读取预构建前端。

## 开发顺序与验收

| 步骤 | 预计落点 | 完成标准 |
| --- | --- | --- |
| F18.1 创建单节点运行 | `src/http/` 增加 Fastify 入口与节点运行路由。`src/project/` 承担运行身份与生命周期，并由 `src/app.ts` 负责装配。 | 受控项目内能启动一个节点并查到 `runId`。重复提交只执行一次，参数无效、无权限及节点忙碌都有明确结果。 |
| F18.2 观察与取消运行 | 运行快照、事件序号、回放及 SSE 适配归后端。 | 关闭连接后任务继续，重连可追上同一次运行。过期游标能回到快照，取消有唯一终态，已有产物可回到节点验收。 |
| F18.3 接入 Web | `frontend/` 增加共用 API 客户端和节点运行视图。 | 从已有项目提交节点任务、观察进度、刷新接回、取消，并查看交付结果。 |
| F18.4 复用到桌面 | `frontend/electron/` 负责本机 Host 启停和原生能力，共用 Web UI 将服务地址切到回环 Host。 | 在桌面复测同一套流程及原生文件选择。对已迁移并通过验收的场景逐条退役旧业务 IPC 和 stdio 转发。 |

先用脚本模型和受控项目验证，避免把 HTTP 行为和模型质量混在一起。HTTP 路由用 `fastify.inject()` 检查输入、权限、响应和错误；SSE 用真实回环连接验证断开、补发与取消。外部引擎适配、多租户容量与跨机器的本地设备连接作为后续议题。

## 本地验收记录

- 后端常规套件 1,168 项与 PR 档崩溃恢复套件 3 项通过，前端套件 213 项通过。前后端 TypeScript 检查和 Web／Electron 构建通过。
- HTTP 路由覆盖项目权限、重复提交、节点忙碌、提交结果与运行终态，以及重启后中断状态。真实回环 SSE 覆盖断开后继续、重连补发和精确取消。
- Chrome 和构建后的 Electron 44.2.0 使用受控项目，实际执行提交、刷新后接回同一运行、取消。桌面文件选择通过真实 preload 和 IPC，测试替身提供对话框选中的文件路径。
- 首版使用单主账户令牌。从节点页可查看交付摘要、验收状态和产物 ID。桌面原项目工作区仍提供完整验收交互。

## 本机工作区

- `pnpm web` 默认打开「当前会话」。Web 和 Electron 复用同一 React 工作区，使用相同的会话和项目侧栏、项目创建表单、Main / Node 对话、节点验收和资料库。已有的节点执行链接仍可打开对应的运行页面。
- 浏览器和 Electron 使用同一个客户端请求 `/api/v1`。普通回合、命令和导入流在连接关闭时按对应操作清理，持久 Node 运行通过 `runId` 恢复或停止。
- 创建项目、导入资料和替换文件通过共用弹窗填写本机绝对路径。文件与目录由 Host 校验和读取。

## 2026-12-07 合并版本验证

- 在 Windows 和 Node.js 24 上，后端常规套件 1,169 项、PR 档崩溃恢复套件 3 项、前端套件 230 项和 RPC 套件 49 项通过。前后端类型检查与 Web、Electron 构建通过。
- 本机运行 Host 进程测试时，通过测试进程的临时用户目录隔离 Host 锁。进程测试使用真实加锁逻辑，现有 Web Host 继续运行。
- 本机工作区在浏览器使用模拟 Host 验证了项目列表、普通会话回复和退出。真实模型及项目全流程的验收按当时的开发计划单独记录。
