# Navo Discover 代码地图

[系统设计](SystemDesign.md) · [开发待办](Plan.md) · [工作约定](WorkingAgreements.md)

本页按本机后端 Discover、客户端 Frontend 和云端骨架 Cloud 组织。各实现步骤交付时核对本页与实际入口。

## Discover 示例页入口

| 想找什么 | 从这里读 |
| --- | --- |
| Web 与 Electron 启动 | [本机 Web Host CLI](../Discover/scripts/web/main.ts) · [Vite 页面资源](../Frontend/scripts/web/vite.ts) · [Electron 主进程](../Frontend/electron/main.ts) · [React 入口](../Frontend/src/main.tsx) · [默认页面选择](../Frontend/src/App.tsx) |
| 来源导航、筛选结果、缓存与错误状态 | [发现页](../Frontend/src/discover/Discover.tsx) · [加载与取消](../Frontend/src/discover/feed.ts) · [来源导航](../Frontend/src/discover/Sources.tsx) |
| Feed API 与请求校验 | [v1 契约](../Discover/shared/http/feed.ts) · [Fastify 路由](../Discover/src/host/http/feed/routes.ts) · [HTTP 回归](../Discover/tests/host/feed.spec.ts) |
| 内容源、授权、去重与缓存 | [连接器与 Feed 服务](../Discover/src/feed/index.ts) · [固定示例与初始缓存](../Discover/src/feed/example.ts) |
| 条目卡片、预览与原文入口 | [条目组件](../Frontend/src/discover/Entry.tsx) · [外链校验](../Frontend/shared/link.ts) |
| 示例交互检查 | Web 启动后执行 `node Frontend/scripts/qa/discover.mjs <本机 Web URL>`。Electron 构建后执行 `node Frontend/scripts/qa/discover.mjs --electron`。两端共用 [Playwright 交互脚本](../Frontend/scripts/qa/discover.mjs)。 |

默认页通过同源 HTTP 查询小红书示例。`POST /api/v1/feed/search` 接受 `{ keyword }`，`GET /api/v1/feed/cache` 读取当前 Host 中的缓存。真实内容源、持久化与个性化 Feed 见 [F1 待办](Plan.md#f1-discover-feed)。

## 当前目录分工

```text
Discover/src/          Fastify Host、Mastra Agent、领域服务和 SQLite
Discover/shared/       公开启动契约、HTTP 数据契约、验证与共用客户端
Discover/scripts/      本机 Web Host CLI、后端运行与 CI 脚本
Discover/tests/        后端单测、HTTP 契约与进程回归
Frontend/electron/     Electron 窗口和本机 Host 子进程启动
Frontend/src/discover/ Discover 默认页面、Feed 客户端与状态展示
Frontend/src/api/      工作区的会话、项目和资料客户端
Frontend/src/workspace/ React 功能页面和交互状态
Frontend/scripts/      Vite 页面适配和界面验收
Cloud/                 独立验证的云端骨架
docs/                 产品、设计、待办和主题笔记
```

## 现存 Host 与 Research Workspace 后端入口

根目录的 `pnpm dev`、`pnpm host` 和 `pnpm host:http` 进入 [main.ts](../Discover/src/main.ts)。该入口取得当前 OS 用户的 Host 锁，读取启动配置，创建领域服务，然后调用 [server.ts](../Discover/src/server.ts) 装配 Fastify。Web 与 Electron 的 [本机 Host CLI](../Discover/scripts/web/main.ts) 复用同一进程入口和 Fastify 工厂。

| 想找什么 | 从这里读 |
| --- | --- |
| Fastify 健康检查和关闭 | [路由、监听及预关闭](../Discover/src/server.ts) · [领域服务装配](../Discover/src/app.ts) · [逆序清理](../Discover/src/lifecycle.ts) · [进程回归](../Discover/tests/host/process.spec.ts) |
| 一次模型与工具循环 | [回合与会话队列](../Discover/src/Agent/index.ts) · [Mastra 定义与工具接线](../Discover/src/Agent/mastra.ts) · [模型请求](../Discover/src/Agent/request.ts) · [结果持久化](../Discover/src/Agent/response.ts) · [公开事件](../Discover/src/Agent/output.ts) |
| 内置工具如何注册和卸载 | [工具校验与执行](../Discover/src/tools/index.ts) · [共用注册函数](../Discover/src/tools/registration.ts) · [路线图工具清单](../Discover/src/tools/builtins/roadmap/plugin.ts) · [资料工具清单](../Discover/src/tools/builtins/resource/plugin.ts) |
| 模型如何选择、发送请求和读取流 | [配置](../Discover/src/host/config.ts) · [供应商装配](../Discover/src/Agent/providers.ts) · [Chat Completions 请求](../Discover/src/Agent/protocols/completions/request.ts) · [流解析](../Discover/src/Agent/protocols/completions/stream.ts) · [DeepSeek](../Discover/src/Agent/adapters/deepseek.ts) · [Qwen](../Discover/src/Agent/adapters/qwen.ts) · [OpenAI Responses](../Discover/src/Agent/adapters/openai.ts) |
| 项目 Main、Node、审查和自动推进 | [项目运行](../Discover/src/project/index.ts) · [节点状态](../Discover/src/node/index.ts) · [审查](../Discover/src/project/review.ts) · [自动运行](../Discover/src/project/autorun.ts) |
| 领域状态和数据库 | [路线图](../Discover/src/roadmap/index.ts) · [会话](../Discover/src/session/index.ts) · [项目记录](../Discover/src/project/store.ts) · [项目工作区](../Discover/src/workspace/index.ts) · [SQLite](../Discover/src/storage/index.ts) |
| 共享标识、节点消息和上下文 | [领域 ID](../Discover/src/brand/index.ts) · [邮箱](../Discover/src/mailbox/index.ts) · [回合上下文](../Discover/src/context/index.ts) |
| 资料导入、索引和图谱 | [资料服务](../Discover/src/resource/index.ts) · [服务装配与后台任务启动](../Discover/src/resource/plugin.ts) · [正文处理](../Discover/src/resource/content.ts) · [正文片段](../Discover/src/resource/content/chunks.ts) · [词法索引](../Discover/src/storage/resource/lexical.ts) · [向量构建](../Discover/src/resource/index/processor.ts) · [图谱入口](../Discover/src/resource/graph.ts) |
| Agent 和用户如何搜索资料 | [资料工具注册](../Discover/src/tools/builtins/resource/plugin.ts) · [Agent 搜索工具](../Discover/src/tools/builtins/resource/search.ts) · [HTTP 搜索](../Discover/src/host/http/resource/search.ts) · [用户搜索](../Discover/src/resource/user/search.ts) · [共用排序](../Discover/src/resource/retrieval.ts) · [向量模型配置](../Discover/src/embedding/index.ts) · [检索测试](../Discover/tests/resource/retrieval/search.spec.ts) |
| 会话历史、订阅与压缩 | [会话路由](../Discover/src/host/http/session/routes.ts) · [Host 历史](../Discover/src/host/http/session/history.ts) · [Host 订阅](../Discover/src/host/http/session/follow.ts) · [命令调度](../Discover/src/command/index.ts) · [压缩命令](../Discover/src/command/compact.ts) |

## 现存 HTTP 契约与 Research Workspace 前端入口

工作区、项目和资料库预览由 [App](../Frontend/src/App.tsx) 在开发模式按 `preview` 参数加载。当前默认页面为 Discover。

| 想找什么 | 从这里读 |
| --- | --- |
| HTTP 请求与事件 | [客户端](../Discover/shared/http/client.ts) · [Host 入口](../Discover/src/server.ts) · [SSE 响应](../Discover/src/host/http/transport.ts) |
| 节点执行、进度和取消 | [运行路由](../Discover/src/host/http/project/run.ts) · [运行服务](../Discover/src/project/runs.ts) · [运行存储](../Discover/src/storage/project/runs.ts) · [前端跟随与恢复](../Frontend/src/api/project.ts) |
| Web／Electron 共用工作区 | [React 装配](../Frontend/src/App.tsx) · [Web 启动](../Discover/scripts/web/main.ts) · [Electron 窗口](../Frontend/electron/main.ts) · [工作区客户端](../Frontend/src/api/workspace.ts) |
| 两端如何选本机文件和目录 | [共用路径弹窗](../Frontend/src/workspace/Paths.tsx) · [资料客户端](../Frontend/src/api/resource.ts) · [Host 资料路由](../Discover/src/host/http/resource/routes.ts) · [工作区客户端测试](../Frontend/src/api/workspace.spec.ts) |
| Renderer 入口与工作区 | [React 入口](../Frontend/src/main.tsx) · [应用装配](../Frontend/src/App.tsx) · [工作区外壳](../Frontend/src/workspace/Shell.tsx) · [普通会话](../Frontend/src/workspace/Chat.tsx) |
| 项目页面、节点和资料库 | [项目详情](../Frontend/src/workspace/project/Detail.tsx) · [项目交互状态](../Frontend/src/workspace/project/runtime.ts) · [节点区域](../Frontend/src/workspace/project/node) · [资料库](../Frontend/src/workspace/project/resource/Library.tsx) |

## 验证入口

| 范围 | 入口 |
| --- | --- |
| Discover | `pnpm -C Discover typecheck`、`pnpm -C Discover test`、`pnpm -C Discover build`。后端 CI 从 [retry.mjs](../Discover/scripts/ci/retry.mjs) 运行普通和进程崩溃恢复检查。 |
| HTTP | [共享契约测试](../Discover/tests/http/contracts)及 [会话、项目、资料和进程测试](../Discover/tests/host) |
| Frontend | `pnpm -C Frontend typecheck`、`pnpm -C Frontend test`、`pnpm -C Frontend build`。默认页面使用上表的 Discover 示例检查。 |
| Cloud | `pnpm -C Cloud typecheck`、`pnpm -C Cloud test`、`pnpm -C Cloud build`。验证 [模块入口](../Cloud/src/index.ts) 可空配置加载。 |
| CI | [GitHub Actions 工作流](../.github/workflows/ci.yml)与[合并规程](WorkingAgreements.md#step-分支与合并必须遵守) |
