# Navo 代码地图

[系统设计](SystemDesign.md) · [开发待办](Plan.md) · [工作约定](WorkingAgreements.md)

## 目录分工

```text
src/                  Agent 内核、领域服务、Host 进程
rpc/                  Host 公共协议、流式客户端和服务端
shared/               后端与 RPC 共用的内容类型
frontend/electron/    Electron 主进程、preload、IPC 和 Host 启动
frontend/shared/      Electron 与 Renderer 的桌面契约
frontend/src/         React Renderer 和交互状态
tests/                后端测试
scripts/              后端运行与验收入口
frontend/scripts/     桌面验收脚本
docs/                 产品、设计、待办和主题笔记
```

## 后端入口

| 想找什么 | 从这里读 |
| --- | --- |
| 后端如何组装并启动 | [会话开发入口](../src/index.ts) · [服务装配](../src/app.ts) · [正式 Host](../src/host/main.ts) |
| 一次模型与工具循环 | [Agent Runtime](../src/agent/runtime.ts) · [模型请求](../src/agent/request.ts) · [LLM 服务](../src/llm/service.ts) · [工具服务](../src/tools/service.ts) |
| 项目 Main、Node、审查和自动推进 | [项目运行](../src/project/runtime.ts) · [Node 装配](../src/node/plugin.ts) · [审查](../src/project/review.ts) · [自动运行](../src/project/autorun.ts) |
| 领域状态和数据库 | [项目](../src/project/store.ts) · [路线](../src/roadmap/store.ts) · [节点](../src/node/store.ts) · [会话](../src/session/store.ts) · [SQLite](../src/storage/database.ts) |
| 资料导入、索引和图谱 | [资料服务](../src/resource/service.ts) · [正文处理](../src/resource/content.ts) · [正文片段](../src/resource/content/chunks.ts) · [词法索引](../src/storage/lexical.ts) · [向量构建](../src/resource/index.ts) · [图谱入口](../src/resource/graph.ts) |
| Agent 和用户如何搜索资料 | [Agent 工具](../src/tools/builtins/resource/search.ts) · [用户搜索](../src/resource/user/search.ts) · [共用检索](../src/resource/retrieval.ts) · [BM25 查询](../src/storage/retrieval.ts) · [Host 用户搜索](../src/host/resource/search.ts) |
| 会话历史、订阅与压缩 | [Host 历史](../src/host/session/history.ts) · [Host 订阅](../src/host/session/follow.ts) · [压缩命令](../src/command/compact.ts) |

## 跨进程与前端入口

| 想找什么 | 从这里读 |
| --- | --- |
| RPC 请求、响应与流式传输 | [协议](../rpc/protocol.ts) · [客户端](../rpc/stream/client.ts) · [服务端](../rpc/stream/server.ts) · [Host stdio](../src/host/stdio.ts) |
| HTTP 节点执行、进度和取消 | [HTTP 入口](../src/http/server.ts) · [运行服务](../src/project/runs.ts) · [运行存储](../src/storage/runs.ts) · [Web／桌面共用客户端](../frontend/src/workspace/http/client.ts) |
| Web／Electron 共用工作区 | [React 入口](../frontend/src/App.tsx) · [Web 工作区适配](../frontend/src/workspace/web/bridge.ts) · [本机流式 RPC](../src/http/workspace.ts) · [Host 路由](../src/host/main.ts) |
| 桌面公开 API 到 Host | [preload](../frontend/electron/preload.ts) · [桌面契约](../frontend/shared) · [主进程](../frontend/electron/main.ts) · [IPC](../frontend/electron/ipc) · [Host 子进程](../frontend/electron/host/process.ts) |
| Renderer 入口与工作区 | [React 入口](../frontend/src/main.tsx) · [应用装配](../frontend/src/App.tsx) · [工作区外壳](../frontend/src/workspace/Shell.tsx) · [普通会话](../frontend/src/workspace/Chat.tsx) |
| 项目页面、节点和资料库 | [项目详情](../frontend/src/workspace/project/Detail.tsx) · [项目交互状态](../frontend/src/workspace/project/runtime.ts) · [节点页面](../frontend/src/workspace/project/Node.tsx) · [资料库](../frontend/src/workspace/project/resource/Library.tsx) |

## 验证入口

| 范围 | 入口 |
| --- | --- |
| 内核与领域服务 | 根目录 `pnpm typecheck`、`pnpm test`，测试见 [tests](../tests) |
| 公共协议 | [RPC 测试](../rpc/tests)与各方法目录中的测试 |
| Electron 和 Renderer | `pnpm -C frontend typecheck`、`pnpm -C frontend test`，桌面专项见 [QA 脚本](../frontend/scripts/qa)与[包清单](../frontend/package.json) |
| CI | [GitHub Actions 工作流](../.github/workflows/ci.yml)与[合并规程](WorkingAgreements.md#step-分支与合并必须遵守) |
