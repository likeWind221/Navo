# AGENTS.md — Navo Discover 工作约定

## 核心文档

| 要查什么 | 入口 |
| --- | --- |
| 产品目标、发现闭环与首版范围 | [Navo Discover PRD](docs/PRD.md) |
| 当前系统结构、数据流与边界 | [系统设计](docs/SystemDesign.md) |
| 源码入口、调用链与验证位置 | [代码地图](docs/CodeMap.md) |
| Discover 重构与 F1 待办 | [开发待办](docs/Plan.md) |
| 缺陷、复现与关闭条件 | [Bug 跟踪](docs/Bugs.md) |
| 开工、合并、交付与代码约束 | [详细工作约定](docs/WorkingAgreements.md) |
| 开发记录、设计依据与归档 | [文档索引](docs/README.md) |

Navo Discover 是本地优先的个性化内容发现与知识管理助手。首版从小红书验证主动查询和本地 Feed，抖音为下一优先来源。Research Workspace 和通用 Agent 框架的资料见 [历史索引](docs/README.md#research-workspace-与-agent-框架历史)。

远端仓库为 [likeWind221/Navo](https://github.com/likeWind221/Navo)，开发基线和 PR 目标均为 `dev`。

## 动手前

- 读取 [PRD](docs/PRD.md)、[所属任务待办](docs/Plan.md)和 `git status`。按任务读取 [详细工作约定](docs/WorkingAgreements.md) 的对应小节。
- 现有仓库中，后端负责 `src/**`、`tests/**`、`scripts/**` 与根包依赖，前端负责 `frontend/**` 与前端包依赖。各自维护所属 TODO 和锁文件，Web 与 Electron 共用页面通过 HTTP 访问 Host。三模块迁移的边界见 [系统设计](docs/SystemDesign.md#目标架构)。涉及对方的文件时按[计划同步规则](docs/WorkingAgreements.md#前后端计划同步)交接。
- 修改共享文档、跨端契约及执行推送、合并和完整验收时，指定唯一写入者并串行处理。提交前检查 `git diff --name-only`。共享范围见[所有权边界](docs/WorkingAgreements.md#所有权边界)。

## 按任务执行

| 任务 | 必读规则 |
| --- | --- |
| 开始或实现 Step | [Step 执行流程](docs/WorkingAgreements.md#step-执行流程必须遵守) · [分支与合并](docs/WorkingAgreements.md#step-分支与合并必须遵守) |
| 规划或拆分 Step | [计划撰写原则](docs/WorkingAgreements.md#计划撰写原则必须遵守) |
| 排查或修复 Bug | [Bug 跟踪与修复留痕](docs/WorkingAgreements.md#bug-跟踪与修复留痕必须遵守) |
| 修改或交付代码 | [代码组织约束](docs/WorkingAgreements.md#代码组织约束必须遵守) · [源码命名](docs/WorkingAgreements.md#用户偏好源码命名与模块目录) · [交付说明](docs/WorkingAgreements.md#代码完成后的交付说明必须执行) |
| 整理项目文档 | [文档管理约束](docs/WorkingAgreements.md#文档管理约束必须遵守) |
| 拉取外部资料 | [网络访问](docs/WorkingAgreements.md#网络访问必须遵守) |

- 用户说「开始 / 进入某 Step」时，先说明范围、文件职责、从输入到输出的流程图和范围边界，在完整的最终回复中等待确认。用户直接要求「完成 / 实现某 Step」即授权该步。
- Step、Bug 修复和独立文档任务从最新 `dev` 建任务分支，完成对应的本机验证后，走目标为 `dev` 的 PR，经当前 head 的必需 CI 与 squash 合并。Step 收口勾选 TODO 并链接交付简报，Bug 收口同步跟踪表与主题笔记。
- 项目文档集中在 `docs/`，按主题命名。Plan 只维护 TODO，主题笔记和交付简报分别归入 `docs/Notes/` 与 `docs/Done/`。
