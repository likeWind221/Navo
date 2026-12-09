# R6 内容源连接器与 Feed 骨架

任务分支 `likeWind221/refactor-discover-f1-base` 基于 R5 合入后的 `origin/dev` 提交 `a5052989953785c5f488dc6560c858cfd79cf8d6`。原 `dev` 工作区的未提交改动保留在原处。

## 交付

- [Feed 服务与连接器](https://github.com/likeWind221/Navo/blob/dd16e282bd455f0c851878cfaddd6f2f5cb0d168/Discover/src/feed/index.ts)位于 Discover 业务层。连接器给出来源授权状态，接收关键词和取消信号，返回统一条目。原前端的六条小红书固定示例和三个初始缓存条目迁入[示例连接器](https://github.com/likeWind221/Navo/blob/dd16e282bd455f0c851878cfaddd6f2f5cb0d168/Discover/src/feed/example.ts)。
- Feed 按来源内条目 ID 去重。一次查询中的重复项取首条，成功结果合并到 Host 进程内缓存，空结果、失败与取消保留已有缓存。重试发起一次新的来源查询。重启 Host 会重新初始化示例缓存。
- [Feed v1 契约](https://github.com/likeWind221/Navo/blob/dd16e282bd455f0c851878cfaddd6f2f5cb0d168/Discover/shared/http/feed.ts)由 Fastify 提供 `POST /api/v1/feed/search` 和 `GET /api/v1/feed/cache`。查无匹配时返回空数组，暂不可用时返回可重试的 503，真实来源授权失效时返回 403。现有独立 Host 鉴权与 Web/Electron 同源接线继续用于 Feed。
- [Discover 默认页](../../Frontend/src/discover/Discover.tsx)展示 Host 返回的结果和缓存，通过示例模式标记与详情标记提示数据性质。失败状态支持读缓存和重试原关键词。替换请求或卸载页面时，客户端会取消对应的请求并忽略其结果。

## 本机验收

Windows 上使用 Node.js 24.22.1 和 pnpm 10.33.0，按两个模块各自的锁文件安装。交互验收使用临时 `USERPROFILE`、`NAVO_HOME` 和 Electron 测试配置目录，使用正常 Host 及未配置密钥的 DeepSeek 默认模型。Cloud 服务停止。

| 检查 | 结果 |
| --- | --- |
| Discover 类型与构建 | `pnpm -C Discover typecheck`、`pnpm -C Discover build` 通过。 |
| Discover 普通回归 | 199 个文件、1,198 项通过，进程文件单独执行。包含 [Feed HTTP 回归](https://github.com/likeWind221/Navo/blob/dd16e282bd455f0c851878cfaddd6f2f5cb0d168/Discover/tests/host/feed.spec.ts)的 4 项，覆盖请求校验、授权、查询、空结果、重复条目、失败后可读缓存、重试、取消和无效响应。 |
| Host 进程回归 | `NAVO_TEST_MODE=normal` 的 21 项通过，覆盖 Host 锁、鉴权、启动、退出及重启恢复。`crash-pr` 的 3 项通过，覆盖正文恢复及 D6、D8 附件恢复。 |
| Frontend 类型、测试与构建 | 类型检查与构建通过，17 个文件、140 项测试通过。 |
| Web / Electron | [Discover 交互验收](../../Frontend/scripts/qa/discover.mjs)在 Web 开发与构建版、Electron 自建 Host 及复用 Web Host 时通过。Electron 开发命令启动后检查窗口及其同源 Host。交互覆盖示例标记、搜索、详情、空结果、模拟 503、读缓存和重试。关闭复用方后 Web 仍健康，关闭自建方后发现记录清理。 |

真实平台授权与内容采集、持久化离线缓存留在 F1.1，后续来源及兴趣排序沿用 [F1 待办](../Plan.md#f1-discover-feed)。PR、当前 head CI 与合并由协调者执行。
