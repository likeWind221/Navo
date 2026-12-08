# Navo 代码地图

[系统设计](SystemDesign.md) · [开发待办](Plan.md) · [工作约定](WorkingAgreements.md)

## 目录分工

```text
src/                  Agent 内核、领域服务与 SQLite
src/host/http/        HTTP 路由、授权、响应与 SSE
shared/http/          HTTP 数据契约、验证与共用客户端
frontend/electron/    Electron 窗口及本机工作区启动
frontend/src/api/     工作区的会话、项目和资料客户端
frontend/src/workspace/ React 功能页面和交互状态
tests/                后端测试、HTTP 契约和进程回归
scripts/              后端运行与验收入口
frontend/scripts/     本机 Web 启动和界面验收
docs/                 产品、设计、待办和主题笔记
```

## 后端入口

后端模块从目录根部的 `index.ts` 开始读，里面是该模块的主要服务或编排实现。进程从 [Host](../src/host/main.ts) 启动，服务在 [应用装配](../src/app.ts) 中注册。根目录的 `pnpm dev`、`pnpm host` 和 `pnpm host:http` 启动同一个独立 HTTP Host。

| 想找什么 | 从这里读 |
| --- | --- |
| 一次模型与工具循环 | [Agent Runtime](../src/agent/index.ts) · [模型请求](../src/agent/request.ts) · [LLM 服务](../src/llm/index.ts) · [工具服务](../src/tools/index.ts) |
| 内置工具如何注册和卸载 | [共用注册函数](../src/tools/registration.ts) · [路线图工具清单](../src/tools/builtins/roadmap/plugin.ts) · [资料工具清单](../src/tools/builtins/resource/plugin.ts) |
| 模型如何发送请求和读取流 | [Chat Completions 基类](../src/llm/protocols/completions/adapter.ts) · [DeepSeek 参数](../src/llm/adapters/deepseek.ts) · [Qwen 参数](../src/llm/adapters/qwen.ts) · [OpenAI Responses 适配器](../src/llm/adapters/openai.ts) |
| 项目 Main、Node、审查和自动推进 | [项目运行](../src/project/index.ts) · [节点状态](../src/node/index.ts) · [审查](../src/project/review.ts) · [自动运行](../src/project/autorun.ts) |
| 领域状态和数据库 | [路线图](../src/roadmap/index.ts) · [会话](../src/session/index.ts) · [项目记录](../src/project/store.ts) · [项目工作区](../src/workspace/index.ts) · [SQLite](../src/storage/index.ts) |
| 共享标识、节点消息和上下文 | [领域 ID](../src/brand/index.ts) · [邮箱](../src/mailbox/index.ts) · [回合上下文](../src/context/index.ts) |
| 资料导入、索引和图谱 | [资料服务](../src/resource/index.ts) · [服务装配与后台任务启动](../src/resource/plugin.ts) · [正文处理](../src/resource/content.ts) · [正文片段](../src/resource/content/chunks.ts) · [词法索引](../src/storage/resource/lexical.ts) · [向量构建](../src/resource/index/processor.ts) · [图谱入口](../src/resource/graph.ts) |
| Agent 和用户如何搜索资料 | [资料工具注册](../src/tools/builtins/resource/plugin.ts) · [Agent 搜索工具](../src/tools/builtins/resource/search.ts) · [HTTP 搜索](../src/host/http/resource/search.ts) · [用户搜索](../src/resource/user/search.ts) · [共用排序](../src/resource/retrieval.ts) · [向量模型配置](../src/embedding/index.ts) · [检索测试](../tests/resource/retrieval/search.spec.ts) |
| 会话历史、订阅与压缩 | [会话路由](../src/host/http/session/routes.ts) · [Host 历史](../src/host/http/session/history.ts) · [Host 订阅](../src/host/http/session/follow.ts) · [命令调度](../src/command/index.ts) · [压缩命令](../src/command/compact.ts) |

## 跨进程与前端入口

| 想找什么 | 从这里读 |
| --- | --- |
| HTTP 请求与事件 | [客户端](../shared/http/client.ts) · [Host 入口](../src/host/http/server.ts) · [SSE 响应](../src/host/http/transport.ts) |
| 节点执行、进度和取消 | [运行路由](../src/host/http/project/run.ts) · [运行服务](../src/project/runs.ts) · [运行存储](../src/storage/project/runs.ts) · [前端跟随与恢复](../frontend/src/api/project.ts) |
| Web／Electron 共用工作区 | [React 装配](../frontend/src/App.tsx) · [Web 启动](../frontend/scripts/web.ts) · [Electron 窗口](../frontend/electron/main.ts) · [工作区客户端](../frontend/src/api/workspace.ts) |
| 两端如何选本机文件和目录 | [共用路径弹窗](../frontend/src/workspace/Paths.tsx) · [资料客户端](../frontend/src/api/resource.ts) · [Host 资料路由](../src/host/http/resource/routes.ts) · [工作区客户端测试](../frontend/src/api/workspace.spec.ts) |
| Renderer 入口与工作区 | [React 入口](../frontend/src/main.tsx) · [应用装配](../frontend/src/App.tsx) · [工作区外壳](../frontend/src/workspace/Shell.tsx) · [普通会话](../frontend/src/workspace/Chat.tsx) |
| 项目页面、节点和资料库 | [项目详情](../frontend/src/workspace/project/Detail.tsx) · [项目交互状态](../frontend/src/workspace/project/runtime.ts) · [节点区域](../frontend/src/workspace/project/node) · [资料库](../frontend/src/workspace/project/resource/Library.tsx) |

## 验证入口

| 范围 | 入口 |
| --- | --- |
| 内核与领域服务 | 根目录 `pnpm typecheck`、`pnpm test`，测试见 [tests](../tests) |
| HTTP | [共享契约测试](../tests/http/contracts)及 [会话、项目、资料和进程测试](../tests/host) |
| Web 和 Electron | `pnpm -C frontend typecheck`、`pnpm -C frontend test`、`pnpm -C frontend build`，构建后执行 `pnpm -C frontend qa:http` |
| CI | [GitHub Actions 工作流](../.github/workflows/ci.yml)与[合并规程](WorkingAgreements.md#step-分支与合并必须遵守) |
