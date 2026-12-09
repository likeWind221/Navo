# 长程 Agent 设计归档

这里记录 Navo 在 Research Workspace 阶段的长程 Agent 设计，供从头搭建 Mastra 后端时参考。最初的产品定义见[自适应长程 Agent 框架 PRD](docs/Notes/ResearchWorkspacePRD.md)。旧后端已提交的源码可用 `git ls-tree -r dd16e282bd455f0c851878cfaddd6f2f5cb0d168 Discover` 查阅，可用 `git show <提交>:<文件路径>` 阅读单个文件。

## 目标、路线与执行闭环

```text
用户目标 -> Main 确认目标与验收条件 -> Roadmap -> 调度可执行 Node
                         ^                    |          |
                         |                    |          v
                         +-- 调整路线或返工 <---+-- Main 审查成果与证据
                                                   |
                                                   +-> 推进或等待用户确认
```

- **Project** 是长程任务的生命周期边界，承载目标、路线、工作区、会话和产物。**Roadmap** 是可修改的执行计划，原始设计表达硬依赖、推荐顺序、可并行任务，以及插入、替换和跳过。规划变更保留版本和原因，供恢复和审查使用。
- **Main** 负责目标确认、规划、跨节点协调和验收。**Node** 在独立会话和工具权限内执行指定任务并提交结果与证据。普通会话、Main 和 Node 共用同一个 Agent Runtime，由调用方提供不同的上下文和工具范围。节点向 Main 报告进展和提交产物，跨节点资源经项目工作区与资料服务共享。
- **完成分两层**。Node 提交成果后由 Main 审查，可要求返工或调整路线。项目层由 Main 按目标和证据判断是否达到完成条件，完成信号进入待用户确认路径。早期方案设计过独立验证者，后续阶段由 Main 承担判断。

详见[项目运行与重启恢复](docs/Notes/ProjectRuntime.md)、[旧阶段计划](docs/Notes/PlanningHistory.md#research-workspace-plan-archive)和[Agent 内核与早期产品](docs/Notes/AgentCore.md)。

## 自动运行、停机与恢复

- AutoRun 表示一次项目自动运行许可，记录运行 ID、回合预算、活跃 Main／Node 和暂停原因。同一项目至多一个有效 AutoRun，同一会话内回合串行。调度器在回合结束或领域事件到达后读取 Project、Roadmap、Node 和 Mailbox 的当前事实，对可执行动作做幂等调度。
- 会话、项目、路线、节点、资源登记和运行事件分别持久化。对外按运行 ID 提供快照和带序号事件，客户端断线后可补读再继续订阅。取消活跃回合、暂停后续自动调度和重启后恢复领域状态是不同的动作，恢复执行仍由旧流程的许可规则控制。

详见[自动推进设计](docs/Notes/Automation.md#devlog-f11-0-design)、[暂停与恢复](docs/Notes/Automation.md#devlog-f11-2-pause-resume)和[HTTP Host 与 Web／桌面复用](docs/Notes/HttpHost.md)。

## 记忆、公开事件与项目证据

- F12 历史方案维护原始会话历史和用于推理的有效上下文。上下文压力触发摘要，以检查点表示已压缩的前缀，失败、取消和超窗恢复各有处理路径。前端可读取历史、上下文快照与变化事件。
- 清理前的未提交改动尝试让 Mastra 直接驱动正常 Host 的模型与工具循环，并在 `NAVO_HOME/mastra-memory.db` 保存线程消息。旧 SQLite 仍保存工作区领域数据和公开回合事件，`/compact` 从命令服务移除。这段接线属于清理前的工作树记录，验收状态以原有交付简报为准。
- 资料库管理资源身份、可见范围和正文代次。词法与向量检索共用正文片段 ID，先限定项目可见资源，再融合候选并确认它们仍指向当前正文。未配置向量模型时，词法检索可独立工作。Main、Node 和用户界面按各自权限读取项目资料，审查可回到原文与产物。

详见[会话上下文与压缩](docs/Notes/SessionContext.md#devlog-f12-0-design)、[资料检索与 RAG](docs/Notes/ResourceRetrieval.md)、[模型接入](docs/Notes/ModelIntegration.md)和[Fastify 与 Mastra 的历史交付](<docs/Done/004-本地 Fastify 与 Mastra 接线.md>)。

## 前端对接参考

Web 与 Electron 的旧工作区通过 HTTP JSON 和 SSE 消费 Feed、会话、项目、节点运行和资料契约。现有页面仍依赖的类型归入[前端 API](Frontend/src/api/)，旧 Host 的完整协议及校验可从历史提交中的 `Discover/shared/` 查阅。旧 Electron 启动器曾负责拉起或复用 Host、等待地址发布并关闭自有进程。其他原始材料见[历史文档索引](docs/README.md#research-workspace-与-agent-框架历史)。
