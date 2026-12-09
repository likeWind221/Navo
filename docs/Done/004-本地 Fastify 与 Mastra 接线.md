# R4 本地 Fastify 与 Mastra 接线

基线为 R3 合入后的 `origin/dev` 提交 `a811951a245a1775d85be4da7314accef6f48707`。实现位于 Orca 的 `likeWind221/refactor-discover-mastra` 分支。

## 本次交付

- 根命令 `pnpm dev`、`pnpm host` 和 `pnpm host:http` 启动 [Discover 进程](https://github.com/likeWind221/Navo/blob/dd16e282bd455f0c851878cfaddd6f2f5cb0d168/Discover/src/main.ts)。[Fastify 工厂](https://github.com/likeWind221/Navo/blob/dd16e282bd455f0c851878cfaddd6f2f5cb0d168/Discover/src/server.ts) 提供 `GET /health` 和原有 HTTP、SSE 路由。Web 与 Electron 通过原有本机入口接入同一 Fastify 工厂，沿用实例发现、同源校验及仅由拥有者关闭的契约。
- [应用装配](https://github.com/likeWind221/Navo/blob/dd16e282bd455f0c851878cfaddd6f2f5cb0d168/Discover/src/app.ts) 创建领域服务，[生命周期管理](https://github.com/likeWind221/Navo/blob/dd16e282bd455f0c851878cfaddd6f2f5cb0d168/Discover/src/lifecycle.ts) 逆序释放运行、后台任务和数据库。浏览器断开会取消普通会话执行。项目运行的观察订阅与执行取消仍分别处理。正常关机时已开始的 Node 回合可以完成取消持久化并退回空闲状态。突然终止由 SQLite 恢复流程处理。
- [Agent Runtime](https://github.com/likeWind221/Navo/blob/dd16e282bd455f0c851878cfaddd6f2f5cb0d168/Discover/src/Agent/index.ts) 保持会话队列、重试、上下文压缩和终态写入，通过 [Mastra](https://github.com/likeWind221/Navo/blob/dd16e282bd455f0c851878cfaddd6f2f5cb0d168/Discover/src/Agent/mastra.ts) 执行模型与工具往返。Mastra 工具按回合调用既有 [工具服务](https://github.com/likeWind221/Navo/blob/dd16e282bd455f0c851878cfaddd6f2f5cb0d168/Discover/src/tools/index.ts)，工具权限、参数校验和业务结果继续由该服务处理。模型原始事件由 [Agent 输出](https://github.com/likeWind221/Navo/blob/dd16e282bd455f0c851878cfaddd6f2f5cb0d168/Discover/src/Agent/output.ts) 投影成公开 SSE，推理、正文和工具进度各有自己的事件。运行路径及模块锁文件已移除 Cordis。
- Fastify 产品路由通过 SDK 调用 Mastra。Mastra 的可恢复流关闭，已持久化的会话和产品订阅继续由 Discover 管理。[Agent API](https://mastra.ai/docs/agents/overview) · [Fastify adapter](https://mastra.ai/reference/server/fastify-adapter)
- [模型装配](https://github.com/likeWind221/Navo/blob/dd16e282bd455f0c851878cfaddd6f2f5cb0d168/Discover/src/Agent/providers.ts) 保留 DeepSeek、Qwen OpenAI-compatible 和已有 ChatGPT 订阅入口。默认 DeepSeek 缺少密钥时，健康检查、Feed 示例和无需模型的路由仍可用。使用模型的回合会在请求模型时报告不可用。[DeepSeek](https://mastra.ai/models/providers/deepseek) · [百炼中国区](https://mastra.ai/models/providers/alibaba-cn)

## 本机验收

环境为 Windows PowerShell、Node `24.23.0` 和 pnpm `10.33.0`。SQLite 和文件工具验证使用临时目录。Cloud 停止时执行本机验收。

| 验证 | 命令与结果 |
| --- | --- |
| 三模块检查 | `pnpm -C <模块> typecheck` 与 `pnpm -C <模块> build` 通过，模块为 Discover、Frontend 和 Cloud。Frontend `test` 通过 140 项，Cloud `test` 通过 1 项。 |
| Discover 普通回归 | 在 Discover 设置 `NAVO_TEST_MODE=normal` 后运行 `node scripts/ci/retry.mjs --maxWorkers=4`，1215 项全部首轮通过。 |
| 正式与构建入口 | `pnpm host` 和 `node Discover/dist/src/main.js` 均以默认 DeepSeek、无密钥和临时数据库启动。健康检查、未鉴权拒绝和鉴权关闭均通过。 |
| 回环模型与 Fastify Host | 正式入口的进程测试 21 项通过，覆盖无密钥的健康与鉴权、启动冲突和绑定失败回收、DeepSeek 与 Qwen 模拟流、推理回放、读取临时文件、工具结果作为下一次模型输入、SSE 取消与单一终态。 |
| SQLite 兼容性 | 用 R3 归档的 `scripts/web/main.ts --api-only` 向临时数据库写入项目、工作区绑定和普通会话，关闭后由 R4 的 `Discover/dist/scripts/web/main.js --api-only` 读取相同 ID、路径和会话标题。 |
| 崩溃恢复 | 在 Discover 运行 `NAVO_TEST_MODE=crash-pr` 下的 `node scripts/ci/retry.mjs tests/host/process.spec.ts --maxWorkers=1`，3 项通过。 |
| Web 与 Electron | `pnpm web --no-open --port 0 --reuse` 后使用 `node Frontend/scripts/qa/discover.mjs <Web URL>` 和 `node Frontend/scripts/qa/discover.mjs --electron [Web URL]`。Web、复用 Web 的 Electron 和自启 Host 的 Electron 均通过 Feed 初始页面、筛选、详情、空结果和缓存示例检查。额外检查了 Web 重复启动的实例身份、健康检查、关闭需启动密钥及退出后的发现文件清理。双端测试用无密钥的回环 Qwen 地址，默认 DeepSeek 无密钥场景由 Host 进程用例覆盖。 |

R3 的临时归档对照执行资料恢复和压缩观察，共 9 项通过。迁移期间资料测试曾在后台正文任务仍可更新操作记录时改写崩溃现场，造成恢复读到已提交操作却缺少事件。用例现在先关闭服务，再编辑临时库和版本目录，复跑通过。优化前的一轮并发回归也出现 Windows 工作区路径错误，涉及的压缩用例随后单独通过。

真实 DeepSeek、Qwen／vLLM 和订阅供应商调用留待单独验收，本次模型实测使用回环夹具。崩溃恢复覆盖 CI 的 `crash-pr` 子集。原历史数据库和处置决定留待后续协调。产品首个连接器为小红书，抖音为下一优先来源，真实连接器及 Feed 业务按 F1 推进。
