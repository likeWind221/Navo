# Navo Discover 代码地图

[系统设计](SystemDesign.md) · [开发待办](Plan.md) · [长程 Agent 归档](../ARCHIVE.md)

| 想找什么 | 从这里读 |
| --- | --- |
| 独立 Web 前端 | [Vite 配置](../Frontend/vite.config.ts) · [React 入口](../Frontend/src/main.tsx) · [页面装配](../Frontend/src/App.tsx) |
| Discover 页面 | [顶栏与全局搜索](../Frontend/src/discover/TopBar.tsx) · [发现页](../Frontend/src/discover/Discover.tsx) · [内容源侧栏](../Frontend/src/discover/Sources.tsx) · [卡片与预览](../Frontend/src/discover/Entry.tsx) · [排序规则](../Frontend/src/discover/sort.ts) |
| Discover Feed 与客户端 | [加载与取消](../Frontend/src/discover/feed.ts) · [Feed 类型与响应校验](../Frontend/src/api/feed.ts) · [HTTP 客户端与事件流](../Frontend/src/api/client.ts) |
| 组件层 | [统一入口](../Frontend/src/ui/index.ts) · 每个组件一个 `*.module.css`：Button/IconButton/Input/Select/Card/Badge/Tabs/Dialog/Toast/Tooltip/Skeleton |
| 样式与设计 token | [样式装配](../Frontend/src/styles.css) · [tokens](../Frontend/src/styles/tokens.css)（M3 tonal palette → 语义变量；种子色 #0B57D0，白瓷蓝主题） · [动效与 reduce 偏好](../Frontend/src/styles/motion.css) · [自托管字体](../Frontend/src/styles/fonts.css) |
| 无后端联调 | [示例数据中间件](../Frontend/scripts/dev/mock-api.ts) 在 `dev:web` 下接管 `/api/v1`，提供 12 条示例笔记与 4 条本地缓存 |
| Electron 窗口 | [主进程](../Frontend/electron/main.ts)在开发时打开 Vite 地址，构建后打开本地页面。 |
| 本机 Agent | [Mastra 装配](../Backend/mastra/index.ts) → [Agent 入口](../Backend/mastra/agents/agent.ts) → [关键词规范化工具](../Backend/mastra/tools/normalize.ts) |
| 本机对话 | [会话 HTTP 路由](../Backend/mastra/chat/routes.ts) → [单轮运行与取消](../Backend/mastra/chat/turn.ts) · [本地历史存储](../Backend/mastra/storage.ts) · [离线测试](../Backend/tests/chat.spec.ts) |
| 云端骨架 | [Cloud 入口](../Cloud/src/index.ts) |
| 本机验证 | 三个模块各自提供 `typecheck`、`test`、`build`。[后端离线测试](../Backend/tests/agent.spec.ts) 覆盖 Mastra 的工具执行、流式输出、失败与取消。当前 [CI](../.github/workflows/ci.yml) 覆盖 Frontend 和 Cloud。 |
| 旧本机后端 | 已从当前工作树移除，源码版本、项目循环与恢复设计见[归档](../ARCHIVE.md)。 |
