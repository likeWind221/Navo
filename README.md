# Navo Discover

[中文](#中文) · [English](#english)

## 中文

Navo Discover 是本地优先的个性化内容发现与知识管理助手。它根据用户兴趣从已连接的来源发现内容，将结果汇总到一个 Feed，并让用户收藏值得保留的内容，逐步建立可检索的个人知识库。

首版计划接入小红书，验证按需授权、主动查询笔记、本地去重与离线缓存，再完善兴趣设置、规则推荐、收藏和反馈。抖音是下一优先来源，接入范围取决于授权与查询能力。首期使用 Discover Feed 无需 Navo 账号或模型 Key，云端同步在后续阶段按需开启。

### 运行 Web 前端

需要 Node.js 24 或更新版本与 pnpm 10.33。在仓库根目录安装前端依赖并启动 Vite。

```sh
pnpm -C Frontend install --frozen-lockfile
pnpm web
```

桌面开发使用 `pnpm -C Frontend dev`，构建后可用 `pnpm -C Frontend preview` 打开页面。Feed 和工作区 API 等待本机 Host 重建。真实来源接入见 [F1 待办](docs/Plan.md#f1-discover-feed)。

### 运行本机 Agent

```sh
pnpm -C Backend install --frozen-lockfile
pnpm -C Backend dev
```

打开启动日志里的 Studio 地址。实际发送消息前，将 [环境变量模板](Backend/.env.example) 复制为 `Backend/.env`，填写 `NAVO_AGENT_MODEL`（格式为 `provider/model`）及所选供应商的 API Key 环境变量。使用 `pnpm -C Backend test` 可以离线验证模型与工具的调用流程。

可以直接通过本机 HTTP 接口新建对话、连续追问、读取历史和取消生成，详见[多轮对话后端](<docs/Done/008-本机多轮对话.md>)。历史默认写入用户目录下的 `.navo/mastra/chat.db`，可用 `NAVO_CHAT_DB` 指定其他数据库文件。

### 开发文档

日常开发从最新 `dev` 建任务分支，PR 以 `dev` 为目标。Research Workspace 和旧 Agent 框架的设计见[根目录归档](ARCHIVE.md)。

[产品需求](docs/PRD.md) · [系统设计](docs/SystemDesign.md) · [代码地图](docs/CodeMap.md) · [开发待办](docs/Plan.md) · [缺陷跟踪](docs/Bugs.md) · [工作约定](docs/WorkingAgreements.md)

## English

Navo Discover is a local-first assistant for personalized content discovery and personal knowledge management. It is designed to find relevant content from connected sources, bring it into a single feed, and turn saved items into a searchable personal library.

The first release targets Xiaohongshu for on-demand account authorization, note search, local deduplication, and offline browsing of cached items. Interest settings, rule-based recommendations, saving, and feedback round out the initial Feed. Douyin is the next priority, with scope subject to authorization and query capabilities. The initial Feed requires neither a Navo account nor a model API key. Optional cloud sync is planned for a later phase.

Use Node.js 24 or later and pnpm 10.33. After installing the frontend dependencies, run `pnpm web` or `pnpm -C Frontend dev`. Feed and workspace requests require the local Host, which is pending a Mastra rebuild.

Branch from `dev` and target `dev` in development PRs. See the [documentation index](docs/README.md) for current docs and the [architecture archive](ARCHIVE.md) for the previous long-running Agent design.
