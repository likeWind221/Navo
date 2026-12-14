# AGENTS.md — Navo Discover 工作约定

## 核心文档

| 要查什么 | 入口 |
| --- | --- |
| 项目介绍、环境要求、安装与启动方式 | [项目 README](README.md) |
| 产品目标、发现闭环与首版范围 | [Navo Discover PRD](docs/PRD.md) |
| 并行分支开工必读 | [公共数据契约](docs/specs/DiscoverContracts.md) · [离线示例](docs/specs/DiscoverExamples.md) |
| 当前系统结构、数据流与边界 | [系统设计](docs/SystemDesign.md) |
| 源码入口、调用链与验证位置 | [代码地图](docs/CodeMap.md) |
| Discover 重构与 F1 待办 | [开发待办](docs/Plan.md) |
| 缺陷、复现与关闭条件 | [Bug 跟踪](docs/Bugs.md) |
| 开工、合并、交付与代码约束 | [详细工作约定](docs/WorkingAgreements.md) |
| 开发记录、设计依据与归档 | [文档索引](docs/README.md) |
| 旧长程 Agent 设计 | [设计归档](ARCHIVE.md) |

**产品方向**：Navo 以 Discover 信息流为首页，让用户这一次挑选好帖的经验，在下一次搜索和日常推荐中继续有用。Agent 在后台理解意图、调整搜索方向、筛选并整合结果。先用小红书验证，再向抖音等来源扩展。每次开工先读 [产品定位与两张流程图](docs/PRD.md#产品定位)，判断改动能帮用户少翻哪些无效内容、发现哪些新信息，或让筛选标准更准确。

Research Workspace 和通用 Agent 框架的资料见 [历史索引](docs/README.md#research-workspace-与-agent-框架历史)。

远端仓库为 [likeWind221/Navo](https://github.com/likeWind221/Navo)，开发基线和 PR 目标均为 `dev`。

## 动手前

- 读取 [PRD](docs/PRD.md)、[所属任务待办](docs/Plan.md)和 `git status`。按任务读取 [详细工作约定](docs/WorkingAgreements.md) 的对应小节。
- `Frontend/` 负责 Web 和 Electron，页面通过 `Frontend/src/api/` 下的客户端调用 HTTP 接口。`Cloud/` 负责云端骨架。本机 Host 待用 Mastra 重建。各模块维护所属 TODO 和独立锁文件。涉及对方的文件时按[计划同步规则](docs/WorkingAgreements.md#前后端计划同步)交接。
- 修改共享文档、跨端契约及执行推送、合并和完整验收时，指定唯一写入者并串行处理。提交前检查 `git diff --name-only`。共享范围见[所有权边界](docs/WorkingAgreements.md#所有权边界)。

## 按任务执行

| 任务 | 必读规则 |
| --- | --- |
| 安装依赖、启动或重启服务 | [项目 README](README.md) |
| 开始或实现 Step | [Step 执行流程](docs/WorkingAgreements.md#step-执行流程必须遵守) · [分支与合并](docs/WorkingAgreements.md#step-分支与合并必须遵守) |
| 规划或拆分 Step | [计划撰写原则](docs/WorkingAgreements.md#计划撰写原则必须遵守) |
| 排查或修复 Bug | [Bug 跟踪与修复留痕](docs/WorkingAgreements.md#bug-跟踪与修复留痕必须遵守) |
| 修改或交付代码 | [代码组织约束](docs/WorkingAgreements.md#代码组织约束必须遵守) · [源码命名](docs/WorkingAgreements.md#用户偏好源码命名与模块目录) · [交付说明](docs/WorkingAgreements.md#代码完成后的交付说明必须执行) |
| 整理项目文档 | [文档管理约束](docs/WorkingAgreements.md#文档管理约束必须遵守) |
| 拉取外部资料 | [网络访问](docs/WorkingAgreements.md#网络访问必须遵守) |

- 用户说「开始 / 进入某 Step」时，先说明范围、文件职责、从输入到输出的流程图和范围边界，在完整的最终回复中等待确认。用户直接要求「完成 / 实现某 Step」即授权该步。
- Web 页面预览、视觉检查和交付截图默认使用 PC 端浏览器视口（1920 × 1080）。仅在用户明确要求或任务涉及窄屏适配时补充窄屏检查。
- 小范围代码改动只运行与改动对应的单元测试和对应流程的 Playwright 用例；全量 `test` / `test:browser` 仅在跨模块改动、发布前验收或用户明确要求时执行。Step 和 Bug 交付仍按[详细工作约定](docs/WorkingAgreements.md)执行规定验收。
- Step、Bug 修复和独立文档任务从最新 `dev` 建任务分支，完成对应的本机验证后，走目标为 `dev` 的 PR，经当前 head 的必需 CI 与 squash 合并。Step 收口勾选 TODO 并链接交付简报，Bug 收口同步跟踪表与主题笔记。
- 项目文档集中在 `docs/`，按主题命名。Plan 只维护 TODO，主题笔记和交付简报分别归入 `docs/Notes/` 与 `docs/Done/`。

## 自动化请求与风控

- 代码中不要出现短时间内对同一平台连续发起多次请求的情况；轮询和批量读取必须留出间隔并复用会话，避免触发平台风控。相关既有事件见 [BUG-052](docs/Notes/BugInvestigations.md#bugfix-bug-052-risk-page)。
- 新增来源连接器、脚本或测试前，先确认调用链不会在一次操作中产生多次页面导航或 HTTP 请求；确认不了时按"可能发生"处理，先加节流。
- `integration` 模式的浏览器测试默认拦截 `/navo/v1/feed`、`/navo/v1/search` 和 `/navo/v1/detail`。只有显式声明允许真实来源请求的用例才放行，禁止默认打通到本机 Host。

## HTTP API 路由

- 在每条 API 的注册语句中用字符串字面量写出完整路径，包括前缀和路径参数。禁止通过变量、拼接或模板字符串间接定义路径。
- 在每条 API 的注册语句正上方加一行简短注释，说明接口的功能。这一行属于代码组织约束中的注释例外。
