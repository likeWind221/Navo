# Navo Discover

[中文](#中文) · [English](#english)

## 中文

Navo Discover 是本地优先的个性化内容发现与知识管理助手。它根据用户兴趣从已连接的来源发现内容，将结果汇总到一个 Feed，并让用户收藏值得保留的内容，逐步建立可检索的个人知识库。

首版计划接入小红书，验证按需授权、主动查询笔记、本地去重与离线缓存，再完善兴趣设置、规则推荐、收藏和反馈。抖音是下一优先来源，接入范围取决于授权与查询能力。首期使用 Discover Feed 无需 Navo 账号或模型 Key，云端同步在后续阶段按需开启。

### 运行当前演示

需要 Node.js 24 或更新版本与 pnpm 10.33。在仓库根目录安装本机应用的两个模块，再选择 Web 或 Electron 启动。

```sh
pnpm -C Discover install --frozen-lockfile
pnpm -C Frontend install --frozen-lockfile
pnpm web
# Electron
pnpm -C Frontend dev
```

当前主页使用固定的小红书示例笔记，可按关键词筛选、预览条目并切换缓存示例。真实账号授权、来源查询与本地持久化缓存见 [F1 待办](docs/Plan.md#f1-discover-feed)。

构建后可用 `pnpm web --built` 启动静态 Web，或用 `pnpm -C Frontend preview` 启动 Electron 预览。构建命令为 `pnpm -C Frontend build`，本机应用只依赖 Discover 与 Frontend。

### 开发文档

日常开发从最新 `dev` 建任务分支，PR 以 `dev` 为目标。Research Workspace 和通用 Agent 框架的产品定义与研发记录见 [历史索引](docs/README.md#research-workspace-与-agent-框架历史)。

[产品需求](docs/PRD.md) · [系统设计](docs/SystemDesign.md) · [代码地图](docs/CodeMap.md) · [开发待办](docs/Plan.md) · [缺陷跟踪](docs/Bugs.md) · [工作约定](docs/WorkingAgreements.md)

## English

Navo Discover is a local-first assistant for personalized content discovery and personal knowledge management. It is designed to find relevant content from connected sources, bring it into a single feed, and turn saved items into a searchable personal library.

The first release targets Xiaohongshu for on-demand account authorization, note search, local deduplication, and offline browsing of cached items. Interest settings, rule-based recommendations, saving, and feedback round out the initial Feed. Douyin is the next priority, with scope subject to authorization and query capabilities. The initial Feed requires neither a Navo account nor a model API key. Optional cloud sync is planned for a later phase.

Use Node.js 24 or later and pnpm 10.33. After installing dependencies as shown above, run `pnpm web` or `pnpm -C Frontend dev` from the repository root. The current demo filters and previews bundled Xiaohongshu examples and shows a sample cache view. See the [F1 plan](docs/Plan.md#f1-discover-feed) for the live integration and persistent cache.

Branch from `dev` and target `dev` in development PRs. See the [documentation index](docs/README.md) for current docs and the Research Workspace and Agent framework history.
