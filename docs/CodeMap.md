# Navo Discover 代码地图

[系统设计](SystemDesign.md) · [开发待办](Plan.md) · [长程 Agent 归档](../ARCHIVE.md)

| 想找什么 | 从这里读 |
| --- | --- |
| 独立 Web 前端 | [Vite 配置](../Frontend/vite.config.ts) · [React 入口](../Frontend/src/main.tsx) · [页面装配](../Frontend/src/App.tsx) |
| Discover 页面 | [顶栏与全局搜索](../Frontend/src/discover/TopBar.tsx) · [发现页](../Frontend/src/discover/Discover.tsx) · [内容源侧栏](../Frontend/src/discover/Sources.tsx) · [卡片与预览](../Frontend/src/discover/Entry.tsx) · [排序规则](../Frontend/src/discover/sort.ts) |
| Discover Feed 与客户端 | [加载与取消](../Frontend/src/discover/feed.ts) · [Feed 类型与响应校验](../Frontend/src/api/feed.ts) · [HTTP 客户端与事件流](../Frontend/src/api/client.ts) |
| 组件层 | [统一入口](../Frontend/src/ui/index.ts) · 每个组件一个 `*.module.css`：Button/IconButton/Input/Select/Card/Badge/Dialog/Toast/Tooltip/Skeleton |
| 样式与设计 token | [样式装配](../Frontend/src/styles.css) · [tokens](../Frontend/src/styles/tokens.css)（晨雾纸感亮色主题：暖纸色阶 + 蓝色语义强调，页面只引用语义层） · [基础样式](../Frontend/src/styles/base.css) · [动效与 reduce 偏好](../Frontend/src/styles/motion.css) · [自托管字体](../Frontend/src/styles/fonts.css)（三个全量 OPPO Sans woff2，不做子集） |
| 无后端联调 | [示例数据中间件](../Frontend/scripts/dev/mock-api.ts) 在 `dev:web` 下接管 `/api/v1`，提供 12 条示例笔记与 4 条本地缓存 |
| 前端检查 | `pnpm -C Frontend` 下的 `lint`（ESLint 9 flat config：[eslint.config.mjs](../Frontend/eslint.config.mjs)）/ `typecheck` / `test` / `build`。[浏览器冒烟](../Frontend/scripts/qa/discover.mjs) 与[字体体积/CLS 度量](../Frontend/scripts/qa/fonts.mjs) 需要本地 `dev:web` 先起在 5173。 |
| Electron 窗口 | [主进程](../Frontend/electron/main.ts)在开发时打开 Vite 地址，构建后打开本地页面。 |
| 本机 Agent | [Mastra 装配](../Backend/mastra/index.ts) → [Agent 入口](../Backend/mastra/agents/agent.ts) → [关键词规范化工具](../Backend/mastra/tools/normalize.ts) |
| 本机对话 | [会话 HTTP 路由](../Backend/chat/routes.ts) → [单轮运行与取消](../Backend/chat/turn.ts) · [本地历史存储](../Backend/mastra/storage.ts) · [离线测试](../Backend/tests/chat.spec.ts) |
| 本机来源检索 | [来源路由](../Backend/sources/routes.ts) → [注册、队列与超时](../Backend/sources/index.ts) → [小红书连接器](../Backend/sources/xiaohongshu/index.ts) → [推荐页](../Backend/sources/xiaohongshu/feed.ts) · [搜索页](../Backend/sources/xiaohongshu/search.ts) · [详情页](../Backend/sources/xiaohongshu/detail.ts) · [拦截与会话](../Backend/sources/xiaohongshu/guard.ts) · [卡片兜底](../Backend/sources/xiaohongshu/cards.ts) · [字段映射](../Backend/sources/xiaohongshu/map.ts) · [登录脚本](../Backend/scripts/login.ts) |
| 云端骨架 | [Cloud 入口](../Cloud/src/index.ts) |
| 本机验证 | 三个模块各自提供 `typecheck`、`test`、`build`，Frontend 另有 `lint`。[后端离线测试](../Backend/tests/agent.spec.ts) 覆盖 Mastra 的工具执行、流式输出、失败与取消。当前 [CI](../.github/workflows/ci.yml) 覆盖 Frontend 和 Cloud。 |
| 旧本机后端 | 已从当前工作树移除，源码版本、项目循环与恢复设计见[归档](../ARCHIVE.md)。 |

## HTTP 路由

| 路由 | 所属模块 | 说明 |
| --- | --- | --- |
| `POST /navo/v1/chat/threads` | [chat](../Backend/chat/routes.ts) | 新建会话。 |
| `GET /navo/v1/chat/threads` | [chat](../Backend/chat/routes.ts) | 分页列出会话。 |
| `GET /navo/v1/chat/threads/:threadId/messages` | [chat](../Backend/chat/routes.ts) | 读取会话历史。 |
| `POST /navo/v1/chat/threads/:threadId/turns/:turnId` | [chat](../Backend/chat/routes.ts) | 发送消息并流式返回。 |
| `POST /navo/v1/chat/threads/:threadId/turns/:turnId/cancel` | [chat](../Backend/chat/routes.ts) | 取消正在执行的一轮。 |
| `GET /navo/v1/sources` | [sources](../Backend/sources/routes.ts) | 列出来源、能力和最近已知状态。 |
| `GET /navo/v1/feed` | [sources](../Backend/sources/routes.ts) | 读取来源首页推荐列表。 |
| `POST /navo/v1/search` | [sources](../Backend/sources/routes.ts) | 按来源检索关键词。 |
| `POST /navo/v1/detail` | [sources](../Backend/sources/routes.ts) | 读取单条笔记详情与首屏评论。 |
