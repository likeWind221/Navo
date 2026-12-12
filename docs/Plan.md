# Navo Discover 开发待办

[Navo Discover PRD（Obsidian）](obsidian://open?vault=%E7%9F%A5%E8%AF%86%E5%BA%93&file=%E9%A1%B9%E7%9B%AE%E5%BC%80%E5%8F%91%2FNavo%20Discover%20%E4%BA%A7%E5%93%81%E9%9C%80%E6%B1%82%E6%96%87%E6%A1%A3%EF%BC%88PRD%EF%BC%89) · [Research Workspace 旧计划](https://github.com/likeWind221/Navo/blob/fe963f423590236d86b3dafe2d579691b3aed73b/docs/Plan.md)

- [ ] 重建本机 Mastra 后端，使客户端能连接本地服务并验证首个业务入口。F1.1 的本机联调依赖新 Host。旧 R1–R6 条目保留当时的交付记录，旧长程 Agent 设计见[归档](../ARCHIVE.md)。
  - [x] Mastra Agent 骨架：本机可启动调试服务，离线验证单轮工具调用、流式输出、失败与取消。（本机验收完成于 2026-12-09 15:34）[交付简报](<Done/007-Mastra Agent 骨架.md>)
  - [x] 本机多轮对话：通过后端接口创建和读取会话、流式追问、取消与重试，重启后可读取历史并继续对话。（本机验收完成于 2026-12-09 16:04）[交付简报](<Done/008-本机多轮对话.md>)
  - [ ] DeepSeek 模型接入 · [接入记录](Notes/ModelIntegration.md#discover-本机-deepseek-接入)
    - [ ] [本地后端] 保存、读取、替换和清除 DeepSeek 配置，测试连接并让下一轮聊天使用已保存的模型。用真实账号验收流式回复、工具调用及重启后继续对话。
    - [ ] [Web / Electron 前端] 依赖本地模型设置接口，保存并重读配置、测试连接、清除 Key，能在聊天中看到可操作的模型错误。用 Web 和 Electron 开发入口验证设置到聊天的闭环。

## Navo Discover 重构

- [x] R1 固定 `dev` 基线（依赖无）。核对 `origin/dev` 与本地 `dev`，同步已提交的变更，记录基线 SHA。基线核对时两端均为 `5a54aef`。已有未提交改动保留在原工作区。R2–R6 各自从满足依赖条件的最新 `dev` 建任务分支，完成本项验证后走 PR 和必需 CI，合回 `dev` 后再启动依赖项。R2 同步将协作规则中从 `master` 开开发分支的旧约定更新为从 `dev` 开分支。（完成于 2026-12-08 23:21）[交付简报](Done/001-固定开发基线.md)
- [x] R2 统一产品及文档（依赖 R1，分支 `refactor/discover-docs`）。以现有 Navo Discover PRD 为准，更新 README、AGENTS、PRD 入口、系统设计、代码地图和相关协作规则。产品统一为 Navo Discover，定位为本地优先的个性化内容发现与知识管理助手，首版以小红书为起点，抖音为下一优先来源。Research Workspace 和通用 Agent 框架的资料移入历史索引。系统设计标清现状与目标，代码地图在各实现步骤合并时核对实际入口。验收检查名称、导航链接、版本范围和开发分支约定一致。（完成于 2026-12-08 23:21）[交付简报](Done/002-统一产品及文档.md)
- [x] R3 建立三个模块及独立验证入口（依赖 R2，分支 `refactor/discover-modules`）。根目录使用 `Discover/`（本机后端）、`Frontend/`（Web 与 Electron）、`Cloud/`（云端后端）。本步做目录、入口、构建与 CI 调整，保持现有客户端行为。更新 Web/Electron Host 启动路径、构建资源和 CI；Windows 上通过中间目录名完成 `frontend/` 大小写迁移，并核对 Git 记录。各模块提供独立的 `test`、`typecheck`、`build` 入口，CI 分模块运行。Frontend 经 HTTP 调用 Discover；跨模块只共享公开契约。Cloud 先提供可独立验证的骨架，云端账号及同步后续规划。本机模式验证 Cloud 停止时仍可启动和打开发现页。（本机验收完成于 2026-12-09 01:27）[交付简报](Done/003-建立三个模块及独立验证入口.md)
- [x] R4 本地 Fastify 与 Mastra 接线（依赖 R3，分支 `refactor/discover-mastra`）。在 `Discover/src/main.ts` 建启动入口，`Discover/src/server.ts` 装配 Fastify、业务路由和生命周期。`Discover/src/Agent/` 集中 Mastra 实例、Agent 定义、模型供应商、Agent 工具及流式事件转换。业务服务由 Fastify 路由调用，业务数据和内容源逻辑在 Agent 目录之外按职责组织。先从 Fastify 入口验证健康检查与一条受控 Agent 调用，再移除 Cordis 的装配、运行依赖和活跃调用。优先由 Fastify 调用 Mastra SDK，确有 HTTP 暴露需求时采用官方 `@mastra/fastify`。按 [Agent 文档](https://mastra.ai/docs/agents/overview)、[Fastify 适配说明](https://mastra.ai/reference/server/fastify-adapter)、[DeepSeek](https://mastra.ai/models/providers/deepseek) 和 [百炼中国区](https://mastra.ai/models/providers/alibaba-cn) 实施。验收覆盖 Host 启停、模型配置与切换、模拟模型流、工具结果回传及取消；真实供应商调用单独记录。现有 SQLite 数据在迁移期间使用副本验证，历史工作区数据处置另定。（本机验收完成于 2026-12-09 02:01）[交付简报](<Done/004-本地 Fastify 与 Mastra 接线.md>)
- [x] R5 运行 Nanolize 并评审候选代码（依赖 R4，分支 `refactor/discover-nanolize`）。按 [Nanolize Quick Start](https://nvlabs.github.io/nanolize/doc/getting-started/quick-start/) 从已合并且干净的基线开独立 checkout，选择要保留的行为。输入验收覆盖三模块边界、独立构建与测试、Fastify Host、Mastra 流与取消、Cloud 停止时本地可用，以及 Web/Electron 正常入口和现有 Feed 示例交互。用原基线和候选运行相同检查，保留基线报告及差异，人工复核启动、配置、持久化、打包和公开接口。以可维护性和行为通过为合并条件，记录代码缩减量；候选分支由项目 PR 评审后合并。（本机验收完成于 2026-12-09 10:49）[交付简报](<Done/005-Nanolize 候选与验收.md>)
- [x] R6 预留 F1 接入点（依赖 R5，分支 `refactor/discover-f1-base`）。在 Discover 建立内容源连接器与 Feed 的最小业务接口，明确授权状态、关键词查询、统一条目、缓存去重与失败重试的职责。Frontend 的 Discover 页面通过约定接口使用固定示例数据，验收搜索、结果、空状态、错误及缓存读取，明确标为示例。Cloud 保持可选且无 F1 运行依赖。真实接入及个性化排序沿用下方 F1 待办。（本机验收完成于 2026-12-09 11:06）[交付简报](<Done/006-内容源连接器与 Feed 骨架.md>)

## F1 Discover Feed

主要内容源为小红书和抖音。首版接入小红书，抖音作为下一优先来源，接入范围待验证。

- [ ] F1.1 内容源连接器（Source Connectors）· [首个切片规格](<specs/F1.1-内容源检索.md>)
  - [x] [本地后端] 用户可通过本机脚本扫码连接小红书，查询来源会话状态，按关键词读取笔记和本次采集时间。（本机验收完成于 2026-12-09 21:13）[交付简报](<Done/009-内容源检索与小红书连接器.md>)
  - [x] [本地后端] 读取小红书首页已有推荐，按笔记 ID 读取正文、图片、标签、互动数和首屏评论。（本机验收完成于 2026-12-09 21:56）[规格](<specs/F1.1a-来源推荐与笔记详情.md>) · [交付简报](<Done/010-来源推荐与笔记详情.md>)
  - [ ] [本地后端] 将查询结果保存为统一条目，包含标题、来源、内容类型、原始链接和来源提供的元数据。推荐和搜索条目提供来源已返回的作者头像和点赞数。重复采集同一条目只保留一份。离线或查询失败时仍可读取已缓存条目，恢复后可重试。
  - [ ] [Web前端] 提供小红书来源入口，支持按需连接账号、查看连接状态、发起关键词查询和查看采集状态。用户可在卡片上查看作者头像和点赞数、体验收藏按钮动效并打开原笔记。Web 和 Electron 验证查询失败或离线时仍可浏览缓存。
  - [ ] [本地后端] 小红书来源确认退出后清除本机登录凭据，允许开启新扫码会话。退出后直接访问来源内容时提示重新登录。见 [BUG-055](Bugs.md#当前状态)。
  - [ ] [Web前端] 依赖本地后端的会话操作。退出前提示确认，成功后页面和重载均显示待连接，再次扫码成功后恢复浏览。见 [BUG-055](Bugs.md#当前状态)。
- [ ] F1.2 兴趣设置与个性化 Feed（暂缓，依赖 F1.1）。用户可设置关注和排除的主题，Discover 根据兴趣从可查询的来源获取候选内容，并展示带推荐理由的排序结果。
