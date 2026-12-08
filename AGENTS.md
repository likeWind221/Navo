# AGENTS.md — Navo 工作约定

## 核心文档

| 要查什么 | 入口 |
| --- | --- |
| 产品目标、核心循环与范围 | [Navo PRD](docs/PRD.md) |
| 当前系统结构、数据流与边界 | [系统设计](docs/SystemDesign.md) |
| 源码入口、调用链与验证位置 | [代码地图](docs/CodeMap.md) |
| 前端与后端的当前待办 | [开发待办](docs/Plan.md) |
| 缺陷、复现与关闭条件 | [Bug 跟踪](docs/Bugs.md) |
| 开工、合并、交付与代码约束 | [详细工作约定](docs/WorkingAgreements.md) |
| 开发记录、设计依据与归档 | [文档索引](docs/README.md) |

Navo 是面向长程任务的自适应 Agent 框架，沿「规划 → 执行 → 验证 → 再规划」推进。Research Workspace 是当前首个重点应用，Core 保持领域通用。

## 动手前

- 读取 [PRD](docs/PRD.md)、[所属端待办](docs/Plan.md)和 `git status`。按任务读取 [详细工作约定](docs/WorkingAgreements.md) 的对应小节，它是本文件的执行细则。
- 后端负责 `src/**`、`tests/**`、`scripts/**`、根包依赖与后端 TODO。前端负责 `frontend/**`、前端包依赖与前端 TODO。保持两套锁文件，浏览器和 Electron 的共用页面通过 HTTP 访问 Host。涉及对方的文件时交接，按[计划同步规则](docs/WorkingAgreements.md#前后端计划同步)记录交付。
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
- Step 和 Bug 修复从最新 `master` 建独立分支，经完整本机验证、PR 当前 head 的必需 CI 与 squash 合并。Step 收口勾选 TODO 并链接交付简报，Bug 收口同步跟踪表与主题笔记。
- 项目文档集中在 `docs/`，按主题命名。Plan 只维护 TODO，主题笔记和交付简报分别归入 `docs/Notes/` 与 `docs/Done/`。
