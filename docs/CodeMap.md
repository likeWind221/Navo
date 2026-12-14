# Navo Discover 代码地图

[系统设计](SystemDesign.md) · [开发待办](Plan.md) · [长程 Agent 归档](../ARCHIVE.md)

| 想找什么 | 从这里读 |
| --- | --- |
| 独立 Web 前端 | [Vite 配置](../Frontend/vite.config.ts) · [React 入口](../Frontend/src/main.tsx) · [页面装配](../Frontend/src/App.tsx) |
| Discover 页面 | [顶栏](../Frontend/src/discover/TopBar.tsx) · [结果区左侧标签](../Frontend/src/discover/Tabs.tsx) · [发现页、吸顶搜索与刷新](../Frontend/src/discover/Discover.tsx) · [标签结果缓存与刷新](../Frontend/src/discover/state.ts) · [内容源侧栏](../Frontend/src/discover/Sources.tsx) · [卡片与预览](../Frontend/src/discover/Entry.tsx) · [示例排序](../Frontend/src/discover/sort.ts) |
| Discover Feed 与客户端 | [加载与取消](../Frontend/src/discover/feed.ts) · [Feed 类型与响应校验](../Frontend/src/api/feed.ts) · [来源请求](../Frontend/src/api/sources.ts) · [HTTP 地址与 Axios 实例](../Frontend/src/api/api.ts) · [事件流](../Frontend/src/api/stream.ts) |
| 聊天推荐卡片 | [实时与历史消息](../Frontend/src/api/chat.ts) → [来源字段转换](../Frontend/src/api/feed.ts) → [正文混排](../Frontend/src/chat/Message.tsx) → [共享卡片](../Frontend/src/discover/Entry.tsx) · [验证与交接](Done/ChatRecommendations.md#wt-32-聊天推荐卡片) |
| 聊天内阅读 | [会话与返回](../Frontend/src/chat/Chat.tsx) → [共享帖子](../Frontend/src/discover/Post.tsx) → [来源请求](../Frontend/src/api/sources.ts) → [统一读取](../Backend/sources/index.ts) · [并发订阅](../Backend/sources/reads.ts) · [详情缓存](../Backend/sources/cache.ts) · [小红书访问参数](../Backend/sources/xiaohongshu/index.ts) · [离线验证](Done/ChatRecommendations.md#wt-33-聊天内帖子阅读) |
| 组件层 | [统一入口](../Frontend/src/ui/index.ts) · 每个组件一个 `*.module.css`：Button/IconButton/Input/Select/Card/Badge/Dialog/Toast/Tooltip/Skeleton |
| 样式与设计 token | [样式装配](../Frontend/src/styles.css) · [tokens](../Frontend/src/styles/tokens.css)（晨雾纸感亮色主题：暖纸色阶 + 蓝色语义强调，页面只引用语义层） · [基础样式](../Frontend/src/styles/base.css) · [动效与 reduce 偏好](../Frontend/src/styles/motion.css) · [自托管字体](../Frontend/src/styles/fonts.css)（三个全量 OPPO Sans woff2，不做子集） |
| 无后端联调 | [示例数据中间件](../Frontend/scripts/dev/mock-api.ts) 在 `dev:web` 下接管 `/api/v1`，提供 12 条示例笔记与 4 条本地缓存 |
| 前端检查 | `pnpm -C Frontend` 下的 `lint` / `typecheck` / `test` / `build`。Vitest 的[单元测试](../Frontend/test/unit)与[浏览器测试](../Frontend/test/browser)可用 `test:unit`、`test:browser` 分别运行，`test` 执行两组。浏览器测试先用 `pnpm -C Frontend exec playwright install chromium` 安装 Chromium，默认在回环地址启动 Vite 和示例 API，也可通过 `NAVO_QA_URL` 指定已经启动的示例网页。截图与字体度量写到 Git 忽略的 `Frontend/qa-output/design/`。 |
| Electron 窗口 | [主进程](../Frontend/electron/main.ts)在开发时打开 Vite 地址，构建后打开本地页面。 |
| 本机 Agent | [Mastra 装配](../Backend/mastra/index.ts) → [Agent 入口](../Backend/mastra/agents/agent.ts) → [关键词规范化工具](../Backend/mastra/tools/normalize.ts) |
| 本机对话 | [会话 HTTP 路由](../Backend/chat/routes.ts) → [单轮运行与取消](../Backend/chat/turn.ts) · [会话别名和详情补全](../Backend/mastra/tools/sources.ts) · [引用解析与快照](../Backend/chat/references.ts) · [推荐事件与中断恢复](Done/ChatRecommendations.md) · [有序记录与跨轮别名恢复](../Backend/chat/history.ts) · [流式及历史示例](Done/ChatTranscript.md) · [本地历史存储](../Backend/mastra/storage.ts) · [离线测试](../Backend/tests/chat.spec.ts) |
| Agent 聊天界面 | [共享侧栏](../Frontend/src/discover/Sidebar.tsx) → [会话列表](../Frontend/src/chat/History.tsx) / [输入与回复](../Frontend/src/chat/Chat.tsx) → [当前会话状态](../Frontend/src/chat/state.ts) · [对话客户端](../Frontend/src/api/chat.ts)。Web 和 Electron 开发模式通过代理连接本机 Host。 |
| 本机来源检索 | [来源路由](../Backend/sources/routes.ts) → [注册、队列与超时](../Backend/sources/index.ts) → [小红书连接器](../Backend/sources/xiaohongshu/index.ts) → [推荐页](../Backend/sources/xiaohongshu/feed.ts) · [搜索页](../Backend/sources/xiaohongshu/search.ts) · [详情页](../Backend/sources/xiaohongshu/detail.ts) · [拦截与会话](../Backend/sources/xiaohongshu/guard.ts) · [卡片兜底](../Backend/sources/xiaohongshu/cards.ts) · [字段映射](../Backend/sources/xiaohongshu/map.ts) · [登录命令入口](../Backend/sources/xiaohongshu/cli.ts) |
| 账号与会话 | [客户端请求](../Frontend/src/api/accountPaths.ts) → [Cloud 入口](../Cloud/app/main.py) → [账号归属](../Cloud/app/identity.py)。[Host 身份入口](../Backend/mastra/identityRoutes.ts)负责本机关联。 |
| 本机验证 | 三个模块各自提供 `typecheck`、`test`、`build`，Frontend 另有 `lint`。[后端离线测试](../Backend/tests/agent.spec.ts) 覆盖 Mastra 的工具执行、流式输出、失败与取消。当前 [CI](../.github/workflows/ci.yml) 覆盖 Frontend 和 Cloud。 |
| 旧本机后端 | 已从当前工作树移除，源码版本、项目循环与恢复设计见[归档](../ARCHIVE.md)。 |

Discover 页面保留顶栏、移动端抽屉与 Feed 各状态的装配。工作区切换保留侧栏展开状态和对应主区实例，Chat 的会话、消息和请求控制由独立 Hook 管理。侧栏通过本机 Host 分页获取会话，选择记录后读取该会话的消息供用户继续追问。

## HTTP 路由

| 路由 | 所属模块 | 说明 |
| --- | --- | --- |
| `POST /navo/v1/chat/threads` | [chat](../Backend/chat/routes.ts) | 新建会话。 |
| `GET /navo/v1/chat/threads` | [chat](../Backend/chat/routes.ts) | 分页列出会话。 |
| `GET /navo/v1/chat/threads/:threadId/messages` | [chat](../Backend/chat/routes.ts) | 读取会话历史。 |
| `POST /navo/v1/chat/threads/:threadId/turns/:turnId` | [chat](../Backend/chat/routes.ts) | 流式返回状态、DeepSeek 思考内容、工具调用及正文。见[多轮回传测试](../Backend/tests/reasoning.spec.ts)。 |
| `POST /navo/v1/chat/threads/:threadId/turns/:turnId/cancel` | [chat](../Backend/chat/routes.ts) | 取消正在执行的一轮。 |
| `GET /navo/v1/sources` | [sources](../Backend/sources/routes.ts) | 列出来源、能力和最近已知状态。 |
| `GET /navo/v1/feed` | [sources](../Backend/sources/routes.ts) | 读取来源首页推荐列表，条目可包含作者头像和点赞数。 |
| `POST /navo/v1/search` | [sources](../Backend/sources/routes.ts) | 按来源检索关键词，返回同样的可选条目信息。 |
| `POST /navo/v1/detail` | [sources](../Backend/sources/routes.ts) | 读取单条笔记详情与首屏评论。 |
| `POST /navo/v1/login` | [sources](../Backend/sources/routes.ts) | 打开本机扫码窗口，连接成功后返回来源状态。 |
| `POST /navo/v1/logout` | [sources](../Backend/sources/routes.ts) | 清除指定来源的本机登录会话，返回来源 ID。 |
