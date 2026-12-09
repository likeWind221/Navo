# Navo Discover 代码地图

[系统设计](SystemDesign.md) · [开发待办](Plan.md) · [长程 Agent 归档](../ARCHIVE.md)

| 想找什么 | 从这里读 |
| --- | --- |
| 独立 Web 前端 | [Vite 配置](../Frontend/vite.config.ts) · [React 入口](../Frontend/src/main.tsx) · [页面装配](../Frontend/src/App.tsx) |
| Discover Feed 与客户端 | [发现页](../Frontend/src/discover/Discover.tsx) · [加载与取消](../Frontend/src/discover/feed.ts) · [Feed 类型与响应校验](../Frontend/src/api/feed.ts) |
| Research Workspace 界面 | [工作区外壳](../Frontend/src/workspace/Shell.tsx) · [项目交互状态](../Frontend/src/workspace/project/runtime.ts) · [资料库](../Frontend/src/workspace/project/resource/Library.tsx) |
| 前端 HTTP 接入 | [HTTP 客户端](../Frontend/src/api/client.ts) · [Agent 事件](../Frontend/src/api/agent/events.ts) · [项目客户端](../Frontend/src/api/project.ts) |
| Electron 窗口 | [主进程](../Frontend/electron/main.ts)在开发时打开 Vite 地址，构建后打开本地页面。 |
| 本机 Agent | [Mastra 装配](../Backend/mastra/index.ts) → [Agent 入口](../Backend/mastra/agents/agent.ts) → [关键词规范化工具](../Backend/mastra/tools/normalize.ts) |
| 本机对话 | [会话 HTTP 路由](../Backend/mastra/chat/routes.ts) → [单轮运行与取消](../Backend/mastra/chat/turn.ts) · [本地历史存储](../Backend/mastra/storage.ts) · [离线测试](../Backend/tests/chat.spec.ts) |
| 云端骨架 | [Cloud 入口](../Cloud/src/index.ts) |
| 本机验证 | 三个模块各自提供 `typecheck`、`test`、`build`。[后端离线测试](../Backend/tests/agent.spec.ts) 覆盖 Mastra 的工具执行、流式输出、失败与取消。当前 [CI](../.github/workflows/ci.yml) 覆盖 Frontend 和 Cloud。 |
| 旧本机后端 | 已从当前工作树移除，源码版本、项目循环与恢复设计见[归档](../ARCHIVE.md)。 |
