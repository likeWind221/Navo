# Navo Discover 文档

## 核心文档

- [PRD](PRD.md) · 产品依据、定位和版本范围。
- [公共数据契约](specs/DiscoverContracts.md) · [离线示例](specs/DiscoverExamples.md) · 内容、搜索、行为与账号同步。
- [系统设计](SystemDesign.md) · 当前系统、目标架构和数据流。
- [代码地图](CodeMap.md) · 当前代码入口和验证位置。
- [开发待办](Plan.md) · Discover 重构与 F1 Feed 的顺序、依赖和验收。
- [缺陷跟踪](Bugs.md) · 缺陷、复现、关闭条件与状态。
- [工作约定](WorkingAgreements.md) · 所有权、分支、验收和交付规则。
- [交付简报](Done/) · 已完成事项的记录。
- [聊天推荐记录](Done/ChatRecommendations.md) · Agent 引用、推荐事件、中断恢复和聊天内阅读。
- [功能规格](specs/F1.1-内容源检索.md) · F1.1 首个切片的行为、契约与验收。
- [功能规格](specs/F1.1a-来源推荐与笔记详情.md) · 小红书首页推荐与笔记详情的能力、接口与验收。

## Research Workspace 与 Agent 框架历史

根目录的 [长程 Agent 设计归档](../ARCHIVE.md) 汇总旧架构与源码查阅方式。以下原始材料记录长程 Agent、Research Workspace 和 SkillWorld 的产品演进与研发过程。客户端开发预览见[代码地图](CodeMap.md)。

- [原 Navo PRD](Notes/ResearchWorkspacePRD.md)
- [前后端计划历史](Notes/PlanningHistory.md) · [Research Workspace 旧计划](Notes/PlanningHistory.md#research-workspace-plan-archive)
- [Agent 内核与早期产品](Notes/AgentCore.md)
- [项目运行、路线与执行](Notes/ProjectRuntime.md)
- [任务自动化](Notes/Automation.md)
- [会话上下文与压缩](Notes/SessionContext.md)
- [资料库、检索与 RAG](Notes/ResourceRetrieval.md)
- [后端公共交接、MCP 与模型用量](Notes/BackendIntegration.md)
- [Fastify HTTP 层与 Web／桌面复用](Notes/HttpHost.md)
- [模型协议与账号接入](Notes/ModelIntegration.md)
- [桌面设计与实现](Notes/Desktop.md)
- [工程治理与迁移](Notes/Engineering.md)
- [技术调研与评测](Notes/Research.md)

## 缺陷排查记录

- [Bug 排查与复验](Notes/BugInvestigations.md)
