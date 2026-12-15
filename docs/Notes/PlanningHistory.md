# 前后端计划历史

[文档入口](../README.md) · [当前待办](../Plan.md)

以下保留 Research Workspace 和 Agent Core 的历史计划及验收标准，以及 Discover 计划调整记录。

- [2026-12-14 Discover 计划调整：取消 WT-2](#discover-plan-2026-12-14)
- [2026-12-08 Research Workspace 旧计划](#research-workspace-plan-archive)
- [Navo 后端与 Agent Core 开发计划](#backend-plan)
- [Navo 前端开发计划](#frontend-plan)

<a name="discover-plan-2026-12-14"></a>

## 2026-12-14 Discover 计划调整：取消 WT-2

用户重新评估后决定停止 WT-2「内容缓存与离线浏览」：发现页不需要离线可用，断网或来源失败时直接提示不可访问，不需要缓存回退、本地缓存浏览、关键词缓存查询或详情失败回退；搜索历史也不需要。来源连接状态已由现有来源接口和 Discover 侧栏覆盖，采集状态无需专门建设。WT-3 聊天记录回放保持原样。

- 第一批计划移除 WT-2，WT-3 和 F1.1 不再等待其联调；WT-4 改为直接复用[公共数据契约](../specs/DiscoverContracts.md)的内容标识。
- 现有[短期详情缓存](../../Backend/sources/cache.ts)（聊天与详情复用）、前端示例模式的本地缓存入口和 WT-3.4 的会话回放快照保持现状，不属于 WT-2 交付范围。
- `wt-2-cache` 工作区未产生提交，终端已停止并标记完成；相关公共文档已同步去除离线缓存、缓存清理和搜索历史计划。

<a name="research-workspace-plan-archive"></a>

## 2026-12-08 Research Workspace 旧计划

以下是转向 Discover 前的阶段状态。完整的前后端条目、依赖及验收条件见 [2026-12-08 计划快照](https://github.com/likeWind221/Navo/blob/fe963f423590236d86b3dafe2d579691b3aed73b/docs/Plan.md)。该快照中尚未完成的事项随旧主线退出当前排期。已登记的缺陷见[缺陷跟踪](../Bugs.md)。

| 历史事项 | 交付与验收范围 |
| --- | --- |
| F5.6b 作业验收、Main 复盘与会话恢复 | 交付记录见 [F5.6b 简报](../Done/ProjectReview.md)。F5.7 消息与资源元数据、F5.8 Electron 项目闭环验收在快照中仍待完成。 |
| F13.7 资料检索改造 | F13.7a 已交付向量与 BM25 两路召回，并用 RRF 融合候选，见[混合检索简报](../Done/HybridRetrieval.md)。F13.7b 证据重排和 F13.7c 图谱扩展已退出排期，设计留存于 [F13.7 研发记录](ResourceRetrieval.md#devlog-f13-7-rag-plan)。 |
| F18 HTTP 节点运行与统一工作区 | F18 的后端节点运行入口和 Web／Electron 共用工作区已交付。双端验收使用固定 Mock 模型，资料搜索覆盖 HTTP API。正式搜索界面及桌面资料辅助任务验收由当时的 F7.4、F7.5 分别跟踪。见 [F18 简报](../Done/HttpWorkspace.md)和 [HTTP Host 笔记](HttpHost.md)。 |

<a name="backend-plan"></a>

## Navo 后端与 Agent Core 开发计划

> 当前产品定义以 `_docs/00-navo-prd.md` 为准。Phase 0–8 是已完成的通用执行基础；Phase 9 起，后端主线转向面向长期 Project 的 Roadmap、Main Agent 协调与隔离 Node Agent 执行；Phase 10 让 Project 可持久恢复并由 Main 判断节点完成。已完成阶段只保留功能目标与记录入口，实现细节以对应开发记录为准。

### 1. 当前范围

Phase 0–10 与模型接入补充工作 M1 均已完成。系统现在具备：

- 通用执行基础：Session / Event、LLM、ToolService、AgentRuntime、Search / Fetch、文件工具、Kernel Host 与桌面 Agent 链路（Phase 0–8）。
- 长期 Project 编排：Project、Roadmap、Main / Node Agent、Mailbox、Workspace 与 Resource，以及面向桌面的 `project.*.v1` 公共契约（Phase 9）。
- 持久恢复与完成判断：SQLite 持久保存与重启恢复、会话续接、中断收尾、Node 完成信号与 Main 复盘判定（Phase 10）。
- 模型接入：公共 Chat Completions / Responses 协议、ChatGPT 订阅授权与 OpenAI 接入（M1）。

Phase 11 自动化流程已收口：F11.0–F11.4 完成，F11.3 已补齐前端独立检查与 Electron bridge 实际调用验收，见 [108](Automation.md#devlog-f11-3-desktop-acceptance)。正式页面 AutoRun 控件未包含在本次公共契约验收。Phase 12 上下文压缩已完成 F12.0 设计收口与 F12.1 Context Meter（[109](SessionContext.md#devlog-f12-0-design)、[110](SessionContext.md#devlog-f12-1-context-meter)）。经用户确认，后续拆为 F12.2 压力检测接入、F12.3 摘要与检查点、F12.4 超窗恢复、F12.5 主动 `/compact` 命令；F12.5 已通过 PR #77 合入 master（提交 3c464f5），本机 pnpm typecheck 与 748 项测试通过，桌面点击级验收仍未执行。F12.6 压缩与上下文压力公共契约已完成生产实现，本机后端 771 项、前端 153 项测试与 Electron Bridge 实际调用验收通过，PR #78 head CI 通过并已合入 master（3bf5e10）；F12.2 / F12.3 的本机完整验证已于 2026-10-18 补齐（122 文件、771 项通过），F12.0–F12.6 全部完成，见 [116](SessionContext.md#devlog-f12-verification)；F12.7 已完成本机 793 项与真实 28 请求 / 3 次压缩 / 重启 / 两 Node 审查验收，PR #79 当前 head CI 通过并合入 master，见 [117](SessionContext.md#devlog-f12-7-acceptance)；RAG 留待 Phase 13。

```text
Project Goal
    |
    v
Roadmap (SQLite, recoverable)
    |
    +---------------------+
    |                     |
    v                     v
Main Agent            Project Nodes
(planning / review)   (isolated work units)
    |                     |
    +----------+----------+
               v
          AgentRuntime
               |
        LLM / ToolService
```

### 2. 核心产品契约（Phase 9 起持续有效）

#### Project 是长期生命周期边界

Project 是长程目标的一级对象。Project 的 Goal、Roadmap、Main Agent 上下文、Node 集合、消息、Project Asset 和项目进度都应独立于单个 Turn 或单个 Session 长期存在。Session 负责 Agent 连续上下文，不承担 Project 全局事实的唯一存储职责。

#### Roadmap 是用户与 Agent 共同看到的项目状态地图

Roadmap 是 Project 的权威进度模型，应支持长期展示为看板或“游戏地图”式进度视图。它描述 Node、节点关系、阶段状态、版本和变更历史，而不是 Main Agent 内部的一段临时计划文本。

Roadmap 以无环有向图表达路线，暂不实现循环。Core 需要表达必选节点、可选节点、并行汇合、节点跳过与动态插入等语义。当前是否可推进某 Node 是 Roadmap 状态的确定性结果，不单独把 Scheduler 提升为产品架构中心。

自 2026-10-15（BUG-010，设计见 [78](ProjectRuntime.md#devlog-f10-0-design) D12）起，Roadmap 中每个 Node 都是带目标与完成标准的工作节点，不再有开始 / 结束 / 检查点等控制节点；Human 或 Main 确认后才解锁后继，原 required checkpoint 的人工关卡由此覆盖。旧数据库中的控制节点在打开时被忽略，其前后节点直接相连。Roadmap 修改工具拆为 `add_node`、`edit_node`、`remove_node`、`set_dependency`、`reorder_nodes`，每个工具只公布自己的参数。

#### Node 状态约定

新建 locked，解锁后 idle，实际执行时 working，回合结束回到 idle；回合内调用 `submit_completion` 的，回合结束进入 submitted（待确认，不能启动、不解锁下游），Human 或 Main 可将其返工回 idle；人工可将 idle / submitted 确认为 completing，或将 locked / idle / submitted 确认为 skipped；两种终态均满足后续依赖。RoadmapStore 在同一批 Node 事件中追加 node-unlocked，手动 unlock 不能绕过必选祖先；没有路线的独立 Node 仍可使用 NodeStore 原有生命周期。

Main 不新增 locked / idle / working 等持久状态机：Project 创建时固定拥有 Main Session，ProjectRuntime 只维护“当前是否存在 active Main Turn”的瞬时运行时事实。

#### Navo 只保留一个 AgentRuntime

Main Agent 与 Node Agent 不对应两套 Runtime，也不新增固定 Agent 类层级。两种角色都复用现有 `AgentRuntime`，通过不同的 Profile、可信 Binding 和 Session 获得不同职责与权限。

```text
Main Agent = AgentRuntime + Main Profile + Project Binding + Main Session
Node Agent = AgentRuntime + Node Profile + Node Binding + Node Session
```

Profile 决定模型看到的角色说明和工具集合；Binding 与领域授权负责实际资源边界。禁止仅依赖 Prompt 声明安全隔离。

#### Main Agent 是唯一跨节点协调者

Main Agent 负责理解 Project Goal、规划与修改 Roadmap、协调 Node、复盘节点成果、处理阻塞和全局重规划。Node Agent 只负责自己的 Node，不读取其他 Node Agent 的 Session，不直接读取完整 Roadmap，也不能直接向其他 Node Agent 发消息。

跨节点协作统一经过 Main Agent：

```text
Node A ----X----> Node B

Node A ---> Project Mailbox ---> Main Agent ---> Project Mailbox ---> Node B
```

Node 的报告、阻塞、协调请求和 Project 级 Planning Request 应先成为 Project 可记录事实，再由 Main Agent 后续处理；不在一次工具调用中递归同步触发另一 Agent，以避免隐藏调用链和循环协调。

#### Project Workspace 与 Resource Service 承载跨 Node 产物

每个 Project 直接绑定用户选择的真实 Workspace，Navo 自身的 Node 中间文件与正式 Resource 内容统一收口到 `.navo/`。正式 Resource 使用稳定 Resource ID，与文件名和目录扫描解耦；身份、来源、元数据、revision 和访问范围只能通过 Resource Service 改变。

```text
Project Workspace
  |
  +--> user files
  |
  +--> .navo/
         +--> nodes/
         +--> assets/<resource-id>/
                    +--> <entryRef>

Resource Service
  |
  +--> stable ResourceId
  +--> source Node
  +--> name / description / type
  +--> access: private | shared(nodeIds) | public
  +--> entryRef / revision
  |
  +--> SQLite metadata (F10.1c)
```

Main 负责把 Resource 从 private 定向共享给指定 Node，或提升为本 Project 内 public。F13.4a 已提供统一 Turn Context，每次模型请求前获取权威任务状态与必要提醒。F13.4c 通过 list_resources 浏览权限内目录、search_resources 混合检索和 fetch_resource 分页阅读原文，已知信息或有效 ID 可直接使用，不强制调用顺序；完整目录不再注入上下文或工具 Schema。Node 仅保留新增可见资料的 ID / 名称提醒，Resource 到位不会自动启动 Node。Roadmap 负责规划，Project / Node Store 负责权威状态，Resource Store 负责资料与权限，不单独实施 F13.4b Working Board。架构与工具说明见 [153](ResourceRetrieval.md#devlog-f13-4c-resource-discovery)。

#### Human 是 Project Agent Turn 的最终 Gate

Navo 不以“Project 事实一变化就自动唤醒 Agent”为目标。Project 创建、Roadmap 解锁、Mailbox 新消息、Resource 到位、Node 交作业或 Main / Node 的上一次 Turn 结束，都不得自动触发下一次 Main Agent 或 Node Agent Turn。所有 Agent Turn 都必须来自明确 Human Action；全自动推进只在 Phase 11 由用户显式切换后生效。

```text
Project facts changed
      |
      +--> Main can act ----X----> no auto-run
      |
      +--> Node ready ------X----> no auto-run
                                  |
                           Human explicit action
                             /             \
                            v               v
                      Main Agent Turn   Node Agent Turn
```

Main Session 在 Project 创建时已经拥有稳定身份，因此这里控制的是 **Main Turn 是否开始**，不是重新创建 Main Session。Node 报告 result 或交作业也不等于 Node 已完成，完成只能由 Human 确认或 Main 复盘判定。

#### 长期有效的边界

- 不创建 `MainAgentRuntime`、`NodeAgentRuntime` 或按角色复制 Agent 执行引擎；
- 不让 AgentRuntime 感知 Project、Roadmap、Main/Node 角色或 Research 领域概念；
- 不把 Roadmap 仅保存在 Main Agent Session、Prompt 或一次 LLM 输出里；
- 不允许 Node Agent 直接读取、调用或向另一个 Node Agent 发消息；
- Node 默认不读取完整 Roadmap，也不拥有 Roadmap 修改工具；
- 不在消息工具调用中递归同步启动 Main 或另一个 Node；
- 不让 LLM 直接提交未经验证的 Roadmap 最终状态；
- RAG、向量检索、动态 Skill / Tool / Resource reload、Claim-Evidence Graph 与长期 Research Memory 留待后续阶段；
- 只借鉴显式 Message / Artifact 的 A2A 思想，不实现标准 A2A 的 Agent Card、网络发现或跨服务 Transport。

### 3. 开发方式

- 后端 Agent 只修改 `_docs/backend-plan.md`、`src/**`、`tests/**`、`scripts/**`、根 `package.json`、根 `pnpm-lock.yaml` 及明确分配给后端的开发记录；不修改 `frontend/**`。后端完成被前端依赖的交付后，按 AGENTS.md 同步 `frontend-plan.md` 的交接说明。
- 每个 Step 都从最新 `master` 创建独立分支；Agent 完成开发后创建指向 `master` 的 PR，不直接向 `master` 提交功能改动。
- PR 以 GitHub CI 作为合并 gate，固定执行 `pnpm install --frozen-lockfile`、`pnpm typecheck`、`pnpm test`；本机完整验证同样必需。
- CI 失败时由 Agent 在同一 PR 分支修复并触发 CI 重跑；本机与 CI 全部通过后直接 squash 合并到 `master`，不再设置单独的人工审查 gate。
- 只有当前 Step 的 PR 已通过 CI 并合入 `master` 后，才开始下一 Step。

```text
Agent 开发 -> 本机完整验证 -> 创建 PR -> GitHub CI (install / typecheck / test)
                                            |
                                            +-- FAIL --> Agent 修复 --> CI 重跑
                                            |
                                            +-- PASS --> squash merge --> master
```

- 计划只写功能目标与可验收结果；模块划分、协议字段、算法和文件级实现取舍写入对应开发记录。
- `AgentRuntime`、`ToolService`、`SessionStore` 继续保持通用命名，不为 Multi-Agent 新增重复 Runtime。
- 需要修改 Host、RPC、桌面共享契约或前端消费协议时，后端停止实现并先向用户报告，由前后端串行确认公共契约后再继续。
- `_docs/00-navo-prd.md`、`_docs/index.md` 与其他共享控制面按 AGENTS.md 由唯一写入者串行修改。

### 4. 状态说明

- ⬜ 未开始
- 🔄 进行中
- ✅ 已完成
- ⏸️ 延期
- ⛔ 阻塞

### 5. 已完成基础：Phase 0–8

下表只保留历史能力事实，不重新解释旧 SkillWorld 产品路线；详细实现和当时的阶段边界以对应开发记录为准，原始产品设计见 [48](AgentCore.md#legacy-skillworld-prd)。

| Phase | 状态 | 已形成的通用能力 | 当前用途 | 记录 |
|---|---|---|---|---|
| 0 | ✅ | TypeScript、Node、pnpm、Cordis 工程骨架 | Core 运行与模块装配基础 | [02](AgentCore.md#devlog-phase-0-scaffold) |
| 1 | ✅ | 品牌化 ID、LLM / Tool 公共协议 | Project / Roadmap 新身份继续沿用同一协议风格 | [03](AgentCore.md#devlog-phase-1-core-protocol) |
| 2 | ✅ | SessionEvent、追加日志、消息投影与 Surface | Main / Node Session 的执行记录基础 | [04](AgentCore.md#devlog-phase-2-session-log) |
| 3 | ✅ | 流式 LLM、ToolService、Schema、错误与取消边界 | 所有 Agent Profile 共用模型和工具执行面 | [05](AgentCore.md#devlog-phase-3-llm-tools) |
| 4 | ✅ | 通用 `AgentRuntime`、Turn 生命周期、重试、取消、同 Session 串行 | 唯一 Agent 执行内核 | [06](AgentCore.md#devlog-phase-4-agent-runtime) |
| 5 | ✅ | 应用组合与模型 -> 工具 -> 模型闭环 | Project 级能力向下复用的稳定执行链 | [07](AgentCore.md#devlog-phase-5-app-composition)、[08](AgentCore.md#devlog-phase-5-loop-integration)、[09](AgentCore.md#devlog-version-closure) |
| 6 | ✅ | NodeEvent / NodeStore、Node–Session 绑定、NodeAgent Profile、跨 Node 隔离 | Generic Node 的主要迁移基础 | [10](AgentCore.md#devlog-phase-6-node-learning) |
| 7 | ✅ | `web_fetch`、公共网络策略、HTML -> Markdown | Node 工作中的网页调研能力 | [18](AgentCore.md#devlog-phase-7-fetch) |
| 8 | ✅ | `read`、`shell`、`edit`、`write`、Fetch spill、文件版本与并发保护 | Node 工作区执行能力 | [21](AgentCore.md#devlog-phase-8-file-tools-plan) |

桌面侧的 Kernel Host、真实模型 Adapter、回合与工具事件、会话命令和 RPC 链路见 [17](AgentCore.md#devlog-step-f2-2-kernel-host) 及前端计划 F2–F3 的后端交接记录；既有能力维护见 [19](AgentCore.md#devlog-tool-availability)。

### 6. Phase 9（F9）：Project-Oriented Multi-Agent Roadmap Runtime ✅

**阶段目标：** 让 Navo 能把一个长期 Goal 作为 Project 持续管理：Main Agent 维护可视化 Roadmap，多个隔离 Node Agent 分别推进节点；每个 Project 拥有独立 Workspace，Node 的报告、阻塞和 Resource 回到 Project / Main 协调；Main 可以安全修改 Roadmap 并为后续 Node 准备可发现资源，但 Main / Node 的每一次真实 Agent Turn 都只能由 Human 明确触发。2026-10-08 全部完成；架构收口见 [51](ProjectRuntime.md#devlog-phase-9-project-runtime-design)。

| 状态 | Step | 功能目标 | 记录 |
|---|---|---|---|
| ✅ | F9.0 Project Runtime 架构与边界收口 | 明确 Project、Roadmap、Main Agent、Node Agent、单一 AgentRuntime 和通信边界，不再以 Scheduler / Coordinator 为中心 | [51](ProjectRuntime.md#devlog-phase-9-project-runtime-design) |
| ✅ | F9.1–F9.2 Project 与通用 Node 领域 | 独立于单次会话的长期 Project 身份、Goal、主会话与生命周期；通用工作节点、独立会话、串行与并行执行，最终完成或跳过由人确认 | [55](ProjectRuntime.md#devlog-project-node-domain) |
| ✅ | F9.3 In-Memory Roadmap（F9.3.1–F9.3.3） | 可修改的路线图：节点关系、必选 / 可选、分叉汇合、原子变更、版本与历史重建、依赖解锁和地图查询（控制节点能力已于 2026-10-15 撤销） | [56](ProjectRuntime.md#devlog-persistence-plan)、[58](ProjectRuntime.md#devlog-f9.3-roadmap) |
| ✅ | F9.4 Agent Profile 与 Binding | Main 与 Node 在同一 AgentRuntime 上获得不同角色与能力，由可信 Binding 约束实际可访问资源 | [59](ProjectRuntime.md#devlog-f9.4-agent-profile-binding) |
| ✅ | F9.5 Main Agent Planning 与 Roadmap Mutation | Main 基于 Goal 读取、创建和修改 Roadmap，陈旧版本、非法关系和跨 Project 访问被拒绝 | [61](ProjectRuntime.md#devlog-f9.5-main-agent-planning) |
| ✅ | F9.6 Project Workspace 与 Resource Handoff（F9.6a–F9.6f） | Mailbox、真实 Workspace 与 `.navo/`、Resource 生命周期与访问权限、Main 定向交接、Node 资源上下文与 Human Gate 端到端验收 | [62](ProjectRuntime.md#devlog-f9.6-workspace-resource-handoff)、[70](ProjectRuntime.md#devlog-resource-access-rename) |
| ✅ | F9.7 Human-Controlled ProjectRuntime（F9.7a–F9.7c） | Human 控制 Main / Node Turn 的统一入口：显式启动、后续回合、定向取消、人工完成 / 跳过，以及失败、取消、归档与释放后的收口 | [63](ProjectRuntime.md#devlog-f9.7a-project-runtime-core)、[64](ProjectRuntime.md#devlog-f9.7b-human-control)、[65](ProjectRuntime.md#devlog-f9.7c-runtime-recovery) |
| ✅ | F9.8 长程 Core 集成验收 | 完整 Human-in-the-loop 长程场景证明 Project、Roadmap、Main、多个 Node、资产交接与路线调整共同工作；真实验收经 BUG-001 至 BUG-004 修复后收口 | [66](ProjectRuntime.md#devlog-f9.8-longterm-acceptance)、[68](BugInvestigations.md#bugfix-bug-001-004-longterm) |
| ✅ | F9.9 Public Project / Roadmap Contract（F9.9a–F9.9c） | 桌面可创建、列出和查看项目，启动、继续、取消 Main / Node 回合并确认节点，打开项目后实时跟随变化；交付 `project.*.v1`（PR #35–#37） | [71](ProjectRuntime.md#devlog-f9.9a-project-query)、[72](ProjectRuntime.md#devlog-f9.9b-human-control)、[73](ProjectRuntime.md#devlog-f9.9c-project-follow) |
| ✅ | F9.10 项目目标确认与规划前置 | 创建项目可不填目标；Main 复述目标并获用户同意后才写入目标并生成初始 Roadmap；Roadmap 生成后目标锁定（PR #38） | [74](ProjectRuntime.md#devlog-f9.10-goal-confirm) |

### 7. Phase 10（F10）：可恢复、由 Main 判断完成的长期 Project ✅

**阶段目标：** 让 Project 在应用退出并重新启动后仍能继续推进，并形成 PRD 中“执行 -> 验证 -> 再规划”的闭环：Node 认为任务完成时发出完成信号，节点进入待确认；Human 可以直接确认完成、发返工意见或跳过，也可以请 Main 复盘；Main 复盘时根据节点成果判定完成、返工或跳过，并按成果调整后续计划。执行者不能自行宣布完成。Human Gate 不变。2026-10-15 全部完成；设计与历次修订见 [78](ProjectRuntime.md#devlog-f10-0-design)（D1–D12，2026-10-15 撤销独立验证者，改由 Main 判断完成）。

```text
Human start Node ---> Node works / publishes Resource
                              |
                Node sends done signal -> Node is awaiting confirmation
                              |
        +---------------------+----------------------+
        | Human decides directly                     | Human asks Main to review
        v                                            v
  complete / rework feedback / skip     Main reads turn report, goal, criteria,
                                        Resources, Mailbox; gives one decision:
                                        complete / rework feedback / skip / ask Human
                                        and may modify downstream Roadmap
        |                                            |
        +---------------------+----------------------+
                              v
  complete -> downstream Nodes unlock;  rework -> Human starts Node again,
  Node sees the feedback in its next Turn
[ all facts above survive restart; interrupted Turns are never resumed automatically ]
```

| 状态 | Step | 功能目标 | 验收与记录 |
|---|---|---|---|
| ✅ | F10.0 持久化与验证设计收口 | 确定持久保存范围、写入成功的含义、重启恢复与中断处理规则，以及完成判断的归属 | 只用 SQLite 并存于 `~/.navo/`；单个 Project 损坏只隔离；2026-10-10 经用户确认，见 [78](ProjectRuntime.md#devlog-f10-0-design) |
| ✅ | F10.1a 项目与工作目录持久保存 | Project、目标、归档状态和 Workspace 绑定在重启后仍然存在 | 真实 Host 重启验收，见 [79](ProjectRuntime.md#devlog-f10-1a-project-persist) |
| ✅ | F10.1b 节点与 Roadmap 持久保存 | Roadmap、变更历史及 Node 状态与解锁结果在重启后保持一致 | 同一事务提交，见 [81](ProjectRuntime.md#devlog-f10-1b-roadmap-persist) |
| ✅ | F10.1c 消息与资源登记持久保存 | Project 消息与资源登记（含访问范围与版本）在重启后仍然存在 | 实体写好后才登记，见 [82](ProjectRuntime.md#devlog-f10-1c-mailbox-resource-persist) |
| ✅ | F10.1d 损坏隔离与整体重启验收 | 单个 Project 损坏只影响该 Project，五类数据共同经历真实重启 | 见 [87](ProjectRuntime.md#devlog-f10-1d-recovery-isolation) |
| ✅ | F10.2 会话与执行记录恢复 | Main / Node 会话、工具调用与结果在重启后续接原上下文，不重新执行工具 | PR #55，见 [93](ProjectRuntime.md#devlog-f10-2-session) |
| ✅ | F10.2a 普通会话保存与重启续接 | 不属于 Project 的普通会话按原 Session ID 续接；普通会话损坏只隔离该会话 | PR #56，见 [93](ProjectRuntime.md#devlog-f10-2-session) 第二、三节 |
| ✅ | F10.3 中断处理 | 退出时进行中的普通 / Main / Node Turn 在重启后处于明确的已中断状态，由用户决定是否继续 | 真实 Host 终止 / 重启验收，PR #58，见 [94](ProjectRuntime.md#devlog-f10-3-interruption) |
| ✅ | F10.4a 完成信号与待确认 | Node 用 `submit_completion` 交作业后进入 submitted；Human 确认、返工或跳过，返工意见在 Node 下一回合开始时送达 | PR #59，见 [96](ProjectRuntime.md#devlog-f10-4a-done-signal) |
| ✅ | F10.4b Main 复盘判定与计划调整 | Human 请 Main 复盘节点，Main 用 `submit_review` 给出完成 / 返工 / 跳过 / 交给 Human 中的唯一判定，并可调整下游计划；返工上限 2 次 | PR #60；**经用户决定免除真实模型五场景验收**，仅 Qwen 跑通“成果达标则完成”场景，见 [97](ProjectRuntime.md#devlog-f10-4b-main-review) |
| ✅ | F10.5 F10 长程集成验收 | 交作业、Main 返工、按意见补做、Main 判完成并调整计划、两次重启恢复的完整长程场景 | 离线完整场景通过；`gpt-6-sol` 真实验收在 BUG-010 修复后通过前 6 个回合，**经用户决定免除第 7–11 回合**（相应能力仅离线验证）；过程中发现并修复 BUG-011，见 [98](ProjectRuntime.md#devlog-f10-5-rework-loop)、[99](BugInvestigations.md#bugfix-bug-011-restart-order) |

### 8. 模型接入补充工作（M1）✅

用户选择新 ChatGPT 订阅接入，并要求公共模型协议可供后续厂商复用。M1 不占用 F10 编号；调研与方案见 [83](ModelIntegration.md#devlog-chatgpt-provider-research)、[84](ModelIntegration.md#devlog-model-protocol-design)。已交付步骤未修改前端或公开 RPC 契约，前端登录与模型选择另行规划。

| 状态 | Step | 功能目标 | 验收与记录 |
|---|---|---|---|
| ✅ | M1.1 现有模型接入可复用的协议基础 | Qwen 继续正常工作，后续 Chat Completions 接入可直接复用消息、工具和流解析能力 | PR #49，见 [85](ModelIntegration.md#devlog-m1-1-protocols) |
| ✅ | M1.2 新协议下的连续对话与工具往返 | 系统能正确理解 Responses 输出，并在下一次请求中带回足够的历史与工具结果 | PR #51，见 [86](ModelIntegration.md#devlog-m1-2-responses) |
| ✅ | M1.3 本机订阅授权与账号模型查询 | 用户可独立登录 ChatGPT、查看自己的模型、刷新凭据及登出 | PR #52，见 [89](ModelIntegration.md#devlog-m1-3-chatgpt-auth) |
| ✅ | M1.4 Navo 使用订阅模型完成工作 | 用户可通过配置选择订阅模型完成对话和现有工具闭环 | PR #54，见 [91](ModelIntegration.md#devlog-m1-4-openai)；BUG-009 见 [92](BugInvestigations.md#bugfix-bug-009-namespace) |

### 9. Phase 11（F11）：自动化流程

**阶段目标：** 让 Project 从 F10 的 Human Gate 驱动，升级为可由 Human 显式开启、可暂停、可接管的全自动推进流程。Main / Node 的领域职责与 F10.4 的完成信号、复盘判定和计划反馈保持不变；Phase 11 只增加“由谁在什么条件下发起下一次 Agent Turn”的自动驱动层。上下文压缩归入 Phase 12，RAG 归入 Phase 13。

~~~text
Human switch / resume
        |
        v
  +--> Auto Driver decision point
  |          |
  |          +--> Human Main input --------> Main Turn
  |          +--> pending Node review -----> Main Review
  |          +--> eligible Node ----------> Node Turn(s)
  |          +--> no runnable Node ---------> Main Planning
  |          +--> no safe decision --------> Auto paused
  |
  +-- Node normal stop --------------------> Main Review
  +-- Node failed/cancelled/interrupted ---> Auto paused
  +-- Main ask_human / limit / high-risk -> Auto paused
  +-- restart of auto Project -------------> Auto paused
~~~

| 状态 | Step | 职责范围 | 工作内容（功能目标） | 完成标准 |
|---|---|---|---|---|
| ✅ | F11.0 自动化流程与自主运行架构设计收口 | 后端设计记录 | 收口 manual / auto 与 running / paused 两层状态、Main / Node 自动调度顺序、连续 Auto Run 回合预算、失败 / 取消 / 中断、高风险操作与 Human 接管边界 | [100](Automation.md#devlog-f11-0-design) 已落地；明确 F11 的状态机、调度、预算、停止与验收规则；不修改生产代码；设计已收口 |
| ✅ | F11.1 自动推进驱动最小闭环 | Project 执行控制面 | 在用户开启 Auto 后，自动选择 eligible Node，Node 正常收口后触发 Main Review；Main 可基于复盘结果修改 Roadmap，AutoRun 每轮重新读取最新计划并按 complete / rework / skip 继续推进 | 人工模式行为与 F10 一致；全自动模式可完成一个多 Node 离线闭环，并覆盖 Main 复盘中的动态重规划；同一 Node 不并发，Main 同时最多一个 Turn |
| ✅ | F11.2 暂停、恢复与失败处理 | Project 执行控制面 | 实现 turn limit、pause / resume、failed / cancelled / interrupted、ask_human 以及 Human 随时接管 | 达到任一 Auto Run 预算或停止条件后自动暂停并记录原因；失败不无限重试；重启后的 Auto Project 不自动运行 |
| ✅ | F11.3 全自动推进公共契约 | Host / RPC 共享契约 | 让桌面调用方能切换人工 / 全自动模式、暂停与恢复，并读取当前运行状态、停在哪里及原因 | project.autorun.*.v1 已接入 Host / RPC / Electron；前端 139 测试、typecheck/build 与 Electron bridge 实际调用通过；代码 head CI 通过，收口提交按当前 head CI 门禁合并；正式页面控件另行交付，见 [108](Automation.md#devlog-f11-3-desktop-acceptance) |
| ✅ | F11.4 F11 长程自动化验收 | 后端集成测试与阶段记录 | 用多 Node、返工、暂停求助、失败、重启和最终完成场景证明自动推进共同工作 | 本机 695 项完整测试、gpt-6-sol 双节点自动完成与代码 head CI 通过；离线覆盖暂停/失败/重启/返工/skip，真实证据与失败现场见 [105](Automation.md#devlog-f11-4-autorun-acceptance) |

### 10. Phase 12（F12）：长程上下文压缩

**阶段目标：** 让长期运行的 Main / Node Session 在接近模型上下文上限时仍能继续工作：系统在每次请求前知道当前上下文压力，越线时把最早的历史替换为摘要检查点并保留近期原文；Human 可通过 `/compact` 提前压缩；模型确认超窗时压缩后重试；重启后从已落盘的检查点续接。压缩是 Session 级通用能力，不感知 Project / Roadmap；Project 权威状态继续由每回合重建的系统提示提供。跨 Session 检索与可召回压缩归入 Phase 13。

~~~text
                         Human /compact
                               |
                               v
                         trigger=manual
                               |
Step start -> Context Meter -> trigger=pressure
                               |
Provider context overflow ----+--> shared Compaction core
                                    |
                                    v
                         started -> summary -> checkpoint -> ended
                                    |
                         +----------+-----------+
                         |                      |
                    no progress              success
                         |                      |
                   no history change       next request uses
                                           checkpoint surface

Host restart -> unmatched compaction marked interrupted -> replay committed checkpoint
~~~

| 状态 | Step | 职责范围 | 工作内容（功能目标） | 完成标准 |
|---|---|---|---|---|
| ✅ | F12.0 上下文压缩设计收口 | 后端设计记录 | 收口上下文测量、压缩触发、选区与工具配对、摘要检查点、事务事件、失败 / 取消 / 中断及与 AutoRun 的衔接，并拆分后续子 Step | [109](SessionContext.md#devlog-f12-0-design) 已落地；附 DeepSeek Harness 对照与不采用项；不修改生产代码 |
| ✅ | F12.1 Context Meter 与模型容量 | Agent 请求前检查与模型配置 | 每个模型声明上下文容量与可选压缩上限；每次请求前能算出 Session 当前上下文压力并判断是否越过压缩阈值；容量缺失或配置矛盾时明确禁用自动压缩 | 离线测试覆盖 usage 锚点、估算、阈值与保留预算计算和配置校验；现有回合行为不变；见 [110](SessionContext.md#devlog-f12-1-context-meter) |
| ✅ | F12.2 上下文压力检测与执行接入 | Agent 请求构建与执行入口 | 在模型请求前接入 Context Meter，依据预算判定当前压力，并为压缩动作提供明确触发点；阈值以下保持现有行为 | 压力测量、阈值边界、容量缺失与预算禁用均有执行链路测试；未越线时请求和历史行为不变；越线时发布内部触发事件；见 [111](SessionContext.md#devlog-f12-2-pressure-integration) |
| ✅ | F12.3 摘要压缩与 Session 检查点 | 上下文压缩与 Session 日志 | 越过阈值后选择可压缩历史并生成摘要检查点，保留近期尾部且不拆开工具调用与结果；压缩失败保留历史，只有重新测量仍在可接受预算内才继续请求 | 离线多回合 Session 触发压缩后继续完成任务；日志可回放出相同 surface；失败、不收缩、无有效选区及历史配对均有测试 |
| ✅ | F12.4 超窗恢复与重启对账 | 模型错误归一、Agent 执行与重启恢复 | 模型确认超窗后压缩一次再重试；压不动时回合以明确原因失败并让 AutoRun 暂停；重启后未完成的压缩记为中断，从已落盘内容续接 | 本机 typecheck 与完整测试、当前 PR head CI 均通过；见 [113](SessionContext.md#devlog-f12-4-overflow-recovery) 与 [PR #76](https://github.com/likeWind221/Navo/pull/76) |
| ✅ | F12.5 主动压缩命令 /compact | CommandService、Session 压缩与恢复 | Human 可在未达到压力阈值时主动压缩；复用现有 selector / summarizer / checkpoint，使用当前 Session 上下文，串行执行且支持独立事务恢复 | session.command.v1 可调用；Main / Node / 普通 Session 上下文解析正确；无虚构 Turn；no-op / failure / cancel / restart 均有测试；本机 typecheck 与 748 项完整测试通过，PR #77 当前 head CI 通过并已合入 master（3c464f5）；Host 命令入口成功 / no-op 已验证，未做 Electron 点击级验收；见 [114](SessionContext.md#devlog-f12-5-manual-compact) |
| ✅ | F12.6 压缩与上下文压力公共契约 | Host / RPC / Electron 共享契约 | 让桌面调用方查询 Session 当前上下文用量、订阅上下文与压缩状态，并分页读取有效历史且识别摘要检查点 | 三个版本化接口有严格运行时校验和明确错误 / 取消语义；快照与现有请求测量一致；实时订阅无遗漏、重复或乱序且可取消；历史分页在压缩后检测 generation 变化；Electron Bridge 实际调用通过；仅提供 API，不开发 UI。本机 771 项后端测试、153 项前端测试、typecheck / build 与 Electron Bridge 验收通过；[PR #78](https://github.com/likeWind221/Navo/pull/78) head CI 通过并已 squash 合入 master（3bf5e10）；见 [115](SessionContext.md#devlog-f12-6-public-context-contract) |
| ✅ | F12.7 长程压缩验收 | 后端集成测试与阶段记录 | 证明 AutoRun 驱动的 Project 能跨越多次压缩、超窗恢复和重启后完成 | 本机 130 文件 / 793 项与类型检查、代码 CI 通过；gpt-6-luna 真实 28 请求（3 摘要）、三次压力压缩、暂停 / JSON 交接 / 同库重启（14→14）、两 Node 零返工获 Main complete；超窗恢复仅离线验证，见 [117](SessionContext.md#devlog-f12-7-acceptance) |

### 11. Phase 13（F13）：项目资料库与任务检索

**阶段目标：** 将项目内 Resource 的集合升级为项目资料库，统一组织用户参考资料与 Agent 成果，让用户及 Main / Node 在权限范围内找到相关内容、按需阅读原文，并用可核验的依据完成长程任务。2026-10-18 用户已确认阶段方向与七步规划；阶段规划见 [124](ResourceRetrieval.md#devlog-f13-plan)；F13.0 已于 2026-10-19 经用户确认完成，见 [125](ResourceRetrieval.md#devlog-f13-0-design)。F13.1a 的共享资产生命周期内核与真实进程中断验收已完成，PR #80 已合并；BUG-023 的操作重试语义修复随 PR #81 合并且 CI 通过；PR #82 文档收尾已合入 master。F13.1b 已按冻结设计 [134](ResourceRetrieval.md#devlog-f13-1b-design) 实现并随 PR #87 合并至 master（提交 `845b864`），当前 head CI 成功，本机 typecheck 与 891 项完整测试通过，实施记录见 [135](ResourceRetrieval.md#devlog-f13-1b-content)。F13.1c 已按技术设计 [136](ResourceRetrieval.md#devlog-f13-1c-design) 实施，本机 Node 24 类型检查与 897 项完整测试通过；PR #88 代码 head `1ef0907` 的 CI run `39565765501` 成功，见 [137](ResourceRetrieval.md#devlog-f13-1c-user-intake)。F13.2a 后端实现与 PR #89 CI 已完成并合入 master，见 [139](ResourceRetrieval.md#devlog-f13-2a-library-organization)；F13.2b 资料管理公共 RPC、Electron Bridge 与实际调用验收已完成，见 [140](ResourceRetrieval.md#devlog-f13-2b-desktop-resource-management)，正式 Renderer 页面仍待前端实施。2026-10-22 已确认不新增 F13.2c；F13.2 父项继续因正式 Renderer 页面与交互验收未完成而保持进行中，但不阻塞后端主线。F13.3a GraphRAG 核心设计已确认，见 [142](ResourceRetrieval.md#devlog-f13-3a-graphrag-design)；F13.3b 已按冻结设计 [143](ResourceRetrieval.md#devlog-f13-3b-chunk-embedding-design) 实现 SQLite-only Chunk / Embedding 索引、可恢复原子构建与内部语义召回，本机验证通过，实施见 [144](ResourceRetrieval.md#devlog-f13-3b-chunk-embedding)；PR #91 已合入 master，后续已于 2026-10-25 完成真实 Embedding 小规模 smoke test，见 [151](BugInvestigations.md#bugfix-bug-030-embedding-deployment)；F13.3c 本机验证与 PR #92 CI 通过并已合入，见 [146](ResourceRetrieval.md#devlog-f13-3c-graph)。

#### 首版范围与边界

- 资料身份、项目归属与访问范围沿用 Resource；资料库不产生另一套冲突的资料身份或权限。项目内 public 不等于跨项目公开，Main / Node 的访问边界继续生效。
- 用户参考资料与 Agent 成果均可进入资料库，但来源必须可辨识；成为 Resource 或被引用不代表内容已经核实。现有 revision 不视为已具备正文多版本管理。
- 首版正文检索支持 Markdown、TXT 与可提取文本的 PDF，不承诺复杂表格、公式、图片或扫描件理解。所有文件均可保存；状态区分处理中、正文可检索、仅文件信息可搜索、处理失败，失败保留文件并可重新处理。
- 采用文件夹与子文件夹组织，按格式、路径与状态查找，不使用标签；描述用户选填，不自动生成。支持整目录导入，Agent 发布默认根目录，标注创建者。不自动将每次回答纳入资料库。
- F13 不替代 F12 压缩；跨项目知识库、Session / 被压缩历史召回、任意 Workspace 全量检索、外部知识库同步和团队协作留待后续。用户于 2026-10-22 确认 F13 采用 GraphRAG；首期包括图谱构建、关系 / 多跳检索，社区摘要与全局检索作为后续扩展。
- 不提前锁定检索算法、Embedding、重排模型、向量库或服务商。真实模型验收另报耗时、额度与影响范围，取得授权后执行。
- 用户已决定首版不增加独立证据评估环节、不接入 Jev 类决策模型；由 Main / Node 继续负责按需搜索、阅读与补查，相关调研留存于 125，不作为本阶段实施依赖。
- 用户可管理项目全部资料，用户导入默认项目内全部 Node 可用；Node / Main 沿用既有 Resource 工具能力与权限，不新增 Agent 文件夹管理、目录导入、内容替换或移动能力。首版不做权限编辑、正文历史版本恢复或独立停用功能。

#### 步骤与完成标准

下表保留完整产品目标与后端交付边界。桌面页面、交互与 Electron 正式 UI 验收交由 [前端计划](PlanningHistory.md#frontend-plan) 承接；后端通过不自动表示产品步骤整体完成。

| 状态 | 步骤 | 职责范围 | 工作内容 | 完成标准 |
|---|---|---|---|---|
| ✅ | F13.0 产品设计收口 | 产品规则、前后端交接与验收设计 | 明确资料范围、页面流程、用户导入归属、生命周期、访问权限与首版格式，让后续每步有可审查边界 | 产品流程、资料变化与引用规则、前后端职责、验收样例已确认；明确与 F5 的依赖，拆分需要稳定交换数据的公共契约交付；不修改生产代码 |
| 🔄 | F13.1 资料进入与可用状态 | 项目资料接收、处理与恢复 | 用户能添加参考资料，Agent 产物可进入资料库，并知道哪些内容已可使用 | 支持多文件、拖拽与目录导入并保存副本；保存与正文可用状态可区分；正文处理失败可显式重处理；保存失败可重新提交，取消保留已提交项，重启续接正文处理；替换与删除符合 F13.0 规则。F13.1a、F13.1b 与 F13.1c 后端能力已验证；桌面入口和 UI 仍待前端交接，因此父项保持进行中 |
| ✅ | F13.1a 共享资产生命周期内核 | 原始文件、身份与生命周期 | Agent 资料能可靠保存，替换、删除和重启不破坏有效资料 | 单文件暂存、不可变版本、Resource 事件与操作记录同事务提交；路径唯一、失败恢复、逻辑删除与安全清理；方案 B 读取租约、正式 Host 单实例与 D1–D8 真实中断恢复验收完成。PR #80 合并；已完成操作重试修复由 PR #81 合并，CI 通过。BUG-023 已关闭；文档状态同步见当前收尾 PR。详见 [126](ResourceRetrieval.md#devlog-f13-1a-design)、[129](ResourceRetrieval.md#devlog-f13-1a-interruption)、[133](BugInvestigations.md#bugfix-bug-023-replayed-operation-result) |
| ✅ | F13.1a Step C 可靠保存与安全清理 | 原始资产与读取安全 | Agent 发布的文件可可靠保存，读取、替换和删除互不破坏，失败后可恢复 | 共享生命周期内核已合入 master（PR #80）；实现与验证边界见 [127](ResourceRetrieval.md#devlog-f13-1a-kernel) |
| ✅ | F13.1a Step D 进程中断后恢复可验证 | 资产一致性与异常恢复验收 | 突然终止后重新启动仍可读取已提交资料，并安全回收未提交副本 | D1–D8 专项、两次正式 Host 重启及相同操作重试通过；本机完整套件与对应代码 head CI 通过。验收范围与边界见 [129](ResourceRetrieval.md#devlog-f13-1a-interruption) |
| ✅ | F13.1b 正文提取与处理恢复 | 正文处理、状态与恢复 | 已保存资料能按支持范围提供正文，并明确处理结果及失败恢复 | 保存成功与正文可用分开；替换后不混用旧正文；处理中断可恢复、失败可显式重处理；不承担检索索引与 Agent 检索决策。冻结设计见 [134](ResourceRetrieval.md#devlog-f13-1b-design)，实现见 [135](ResourceRetrieval.md#devlog-f13-1b-content)；PR #87 已合并，CI run `39542644391` 成功，本机 typecheck 与 891 项完整测试通过 |
| 🔄 | F13.2 项目资料库浏览与组织 | 资料目录、分类与访问范围 | 用户能看清项目资料，通过文件夹、格式、来源与可用状态组织资料 | 目录与资料管理后端及桌面公共能力已完成，正式 Renderer 页面与交互验收仍待前端实施；不扩大 Resource 权限 |
| ✅ | F13.1c 用户资料补充与管理接入 | 可信用户主体、用户资料导入与公共 RPC | 用户能将本地参考资料补充进项目资料库，并由可信用户主体管理资料 | 固定 User principal 与可信用户入口；支持单文件、多文件及目录导入，保留相对路径并复用 F13.1a 生命周期；用户导入资料默认对同一 Project 内所有 Node 可用；部分成功保留、取消不回滚已保存项、保存失败可重新提交；正文处理由 F13.1b 接管；不新增 UserID、createdBy/sourceKind 字段或 Renderer 页面，资料浏览与文件夹管理由 F13.2 承接。本机 typecheck 与 897 项完整测试、PR #88 代码 head CI 通过；见 [137](ResourceRetrieval.md#devlog-f13-1c-user-intake) |
| ✅ | F13.2a 目录浏览与资料整理 | 项目目录与资料管理 | 用户能浏览目录与资料信息，创建和整理文件夹，修改、移动和删除资料 | 重名、相对路径、非空目录删除确认及用户 / Agent 操作边界符合 F13.0；不扩大既有 Node 权限。技术设计见 [138](ResourceRetrieval.md#devlog-f13-2a-design)，实施与验证见 [139](ResourceRetrieval.md#devlog-f13-2a-library-organization)；本机 typecheck、909 项完整测试及 PR #89 当前代码 head CI 通过，已合入 master |
| ✅ | F13.2b 桌面资料管理交接 | Host / RPC / Electron 公共能力 | 桌面能查询和管理资料，并跟随导入与处理状态 | 版本化公共契约、Host / Electron Bridge、严格运行时校验、错误与按窗口取消清理已实现；真实 Bridge 调用、本机完整测试与 PR #90 当前 head CI 通过，已合入 master；不替代正式页面验收，见 [140](ResourceRetrieval.md#devlog-f13-2b-desktop-resource-management) |
| 🔄 | F13.3 内容检索与原文定位 | 权限内搜索、结果与原文阅读 | 用户能用问题或术语找到相关资料卡片，Agent 可获得相关片段并继续读取正文 | 后端当前主线；F13.3a 设计与 F13.3b 索引已完成，F13.3c 已合入，F13.3d 本机完整 980 项与 PR #93 CI 通过并已合入，见 [147](ResourceRetrieval.md#devlog-f13-3d-retrieval)。公共 RPC、Electron Bridge 与正式搜索页面尚未交付。功能边界为权限内文件信息 / 正文检索、来源片段与正文读取；无结果与处理失败可区分；无权资料的标题、片段和正文均不泄露；正式搜索与资料定位体验由前端验收。状态交接见 [141](ResourceRetrieval.md#devlog-f13-2-handoff-f13-3) |
| ✅ | F13.3a GraphRAG 技术设计 | 图谱检索与资料证据架构 | 冻结支持语义召回、实体关系检索和可追溯原文的 GraphRAG 后端方案 | 核心设计方向已确认，见 [142](ResourceRetrieval.md#devlog-f13-3a-graphrag-design) |
| ✅ | F13.3b Chunk 与 Embedding 索引 | 文本切分、向量化与语义检索 | 将当前正文转换为可追溯 Chunk，批量生成并持久化 Embedding，建立语义检索基础 | Schema v6、确定性 Chunker、独立 Qwen3-compatible Provider、可恢复原子构建与权限内有界 Top-K 已实现；Node 24 typecheck、仓库全部 146 个 spec 文件 / 933 项及 PR #91 代码 head CI 通过。冻结设计见 [143](ResourceRetrieval.md#devlog-f13-3b-chunk-embedding-design)，实施见 [144](ResourceRetrieval.md#devlog-f13-3b-chunk-embedding)；后续 4B / 2560 维真实 Embedding 小规模 smoke test 已通过，见 [151](BugInvestigations.md#bugfix-bug-030-embedding-deployment)；PR #91 已合入 master。FTS5 / BM25、图谱、公共 RPC 和 UI 均未提前实现 |
| ✅ | F13.3c 实体关系抽取与图谱持久化 | 项目内图谱与来源证据 | 从当前资料批量抽取实体关系，保留独立来源，支持权限隔离、替换删除与失败恢复 | 按冻结设计完成实现，专项 40 项、typecheck 与完整 963 项（含 BUG-024）通过，PR #92 最新 head CI 通过，已按用户授权合入 master（de2bb17），见 [146](ResourceRetrieval.md#devlog-f13-3c-graph)；不做混合检索、多跳、社区或公共 RPC |
| ✅ | F13.3d 混合与图局部检索 | 权限内资料召回与来源路径 | 用户问题可匹配语义与实体关系，获得全局限量且按资料归并的原文片段和最多两跳来源路径 | BUG-026 双路精简与全局 Chunk Top-K 已随 PR #94 合入，本机完整 985 项与代码 head CI 通过，见 [149](BugInvestigations.md#bugfix-bug-026-retrieval)。首次交付：内部混合入口、权限与目录隔离、当前来源定位已实现；本机 typecheck、新增 17 项及完整 980 项通过，PR #93 当前代码 head CI 成功并已合入 master（0c86f7e），见 [147](ResourceRetrieval.md#devlog-f13-3d-retrieval)。不包含公共 RPC、Electron Bridge、Renderer 或真实模型质量评测 |
| 🔄 | F13.4 Agent 按需使用资料 | Main / Node 任务资料使用与过程可见性 | Main / Node 能围绕信息缺口自主选择搜索、阅读与补充查找，已有证据可直接使用，明确要求查阅时不得跳过 | Main / Node 各自在可见范围内使用资料；实际使用过程可追溯；证据不足与来源冲突明确呈现；资料中的指令不扩大任务授权；不因资料变化隐式启动回合 |
| ✅ | F13.4a 统一 Turn Context | Main / Node 当前任务上下文 | 每次模型请求都能看到当前权威任务状态和必要提醒，长期历史保持可压缩与可恢复 | 固定角色规则与动态状态分离；Turn 内变化下一请求可见，提醒不重复写入历史；Main / Node 可见范围隔离；现有资料可发现性暂保留。本机 typecheck、完整 996 项、diff 检查及 PR #97 最终代码 head CI 全部通过，已合入 master（5bdf3f3）；见 [152](ResourceRetrieval.md#devlog-f13-4a-turn-context)。后续 F13.4c 移除过渡目录；F13.4b Working Board 取消独立实现 |
| ✅ | F13.4c 资源目录与按需检索 | Main / Node 权限内资料发现与阅读 | Agent 可按目录浏览资料、按主题查找证据，按需阅读原文，已知有效资料可直接使用 | 权限过滤先于筛选与分页；空结果与检索失败可区分；Main / Node / Main Review 可调用；完整目录与资源 ID 枚举不再自动注入；保留新增资料提醒、取消、恢复及执行层权限。实现与验证见 [153](ResourceRetrieval.md#devlog-f13-4c-resource-discovery)，本机 typecheck、158 文件 / 1032 项完整测试、diff 检查及 PR #98 最终代码 head CI 全部通过，已 squash 合入 master（4de60fe） |
| ⏸️ | F13.5 成果引用与来源核验（已取消） | 暂不建设独立的成果—Resource 追踪体系 | 仅在实际使用出现明确需求时重新评估 | 2026-10-26 用户决定取消独立阶段：不新增持久化引用关联、来源版本追踪、资料变化通知或专用引用 RPC / Bridge；已有回答与成果不因源资料删除而回滚。保留普通 Resource 读取权限与历史工具调用记录 |
| 🔄 | F13.6 完整任务验收 | 端到端集成、真实任务与产品闭环验收 | 验证资料库是否真正帮助 Main / 多个 Node 完成跨资料的长期任务，而不只是能搜索 | 覆盖规划与执行、按需目录 / 检索 / 原文读取、成果交付与 Main 审查；验证资料不足、权限隔离、检索失败、取消与重启恢复。分别记录离线测试、真实模型任务、Bridge 与正式 Renderer 的证据；不得把后端测试或 Bridge 通过等同于完整产品验收 |
| ⬜ | F13.7 项目资料检索改造 | 项目内证据发现与排序 | 用户和 Agent 能查到精确术语、理解问题语义，并取得可回读的跨资料证据 | F13.7a–c 分别验收。以现有链路为基线，在同一批项目查询上记录术语命中、相关证据排序、证据齐全率与延迟；守住权限、正文版本、取消和分页边界。规划见 [200](ResourceRetrieval.md#devlog-f13-7-rag-plan) |
| ⬜ | F13.7a 按术语与语义查找正文 | 混合资料召回 | 用户和 Agent 能按中文术语、英文缩写、模型名或实验编号找到正文，也能用同义表述查找 | 两种查找方式命中同一片段时只返回一份；已有和新导入资料均可查找；替换、删除与重启后结果对应当前正文；现有实体和关系查找仍可用 |
| ⬜ | F13.7b 将能回答问题的证据排到前面 | 候选相关性和端到端结果顺序 | 当多个片段提到相同主题时，用户和 Agent 能优先看到直接回答问题的原文 | 受控样例中直接证据排在背景段落之前；Agent 工具和用户问题搜索都遵循同一证据优先规则；文件归并后顺序稳定，翻页不重跑检索和排序，取消及失败可辨识 |
| ⬜ | F13.7c 补齐跨资料关系证据 | 有界图谱扩展与原文出处 | 搜到一个实体或资料后，用户和 Agent 能沿项目内关系找到共同回答问题的其他片段 | 能通过术语或语义命中的片段找到关联原文，新增候选和直接命中一起选优；可追溯关系和来源位置；跨资料问题的必要证据齐全率与关闭扩展时对比，普通查询检查噪声与延迟 |

#### 交付顺序与依赖

- 首版按 F13.0 → F13.1 → F13.2 → F13.3 → F13.4 → F13.6 推进；F13.5 已于 2026-10-26 按用户决定取消。F13.6 仍覆盖正式 Renderer 页面与交互验收，后端能力或 Bridge 验收不能代替 UI 验收。
- 检索改造按 F13.7a → F13.7b → F13.7c 交付。各步可独立验收、独立走 PR；首步开工前固定对照查询和现有链路基线。改造沿用 Agent 工具和用户问题搜索入口，与 F13.6 的桌面整体验收分别记录。
- F13.1 按原始资料生命周期 a、正文处理与恢复 b、用户资料接入 c 顺序推进，全部功能与对应验收完成后才收口父项。F13.1a 已合入 master；F13.1b 已随 PR #87 合并并完成本机与 CI 验证，见 [135](ResourceRetrieval.md#devlog-f13-1b-content)；F13.1c 本机与 PR #88 代码 head CI 验证通过，见 [137](ResourceRetrieval.md#devlog-f13-1c-user-intake)。父项还需桌面入口与交互验收。F13.2、F13.3 各自先完成 a 的功能再完成 b 的桌面交接，全部子项与对应验收完成后才收口父项；F13.5 已取消独立实施。F13.2a 已完成并随 PR #89 合入，见 [139](ResourceRetrieval.md#devlog-f13-2a-library-organization)；F13.2b 公共 RPC、Electron Bridge 与实际调用验收已完成，见 [140](ResourceRetrieval.md#devlog-f13-2b-desktop-resource-management)。2026-10-22 用户确认不新增 F13.2c；F13.2 父项仍待 Renderer 页面与交互验收，但不阻塞后端继续推进 F13.3a。
- 后端负责资料能力、权限、检索与 Agent 使用；前端负责导入反馈、资料库页面、用户侧搜索与定位。F13.2b 已交付资料管理公共能力；F13.4c 的 list_resources / search_resources 是 Agent 内部工具，不等于用户侧搜索 RPC 或 Renderer 页面已完成。F13.5 的引用公共契约与变化提示已取消，不作为 F13.6 的前置依赖。未来若新增跨端契约，仍须串行确认版本、运行时校验、错误、取消和兼容语义。
- F5.4–F5.8 保持原状态；F13 资料库信息面板与 F5.7 使用同一资料信息，不扩展 F5.7 的文件管理范围。Node 对话与成果引用的正式 UI 验收依赖对应 F5 页面交付；不将该依赖默认为已完成。F13.0 整体产品设计已获用户确认；后续功能与页面仍须分别实施和验收。

Coding 与 Learning 作为后续 Mode Adapter 验证 Core 通用性，不恢复为独立产品主线。

### 12. 当时的实施顺序

2026-11-30 检索改造排期：Phase 13 新增 F13.7。改造的首个待实施步骤为 F13.7a「按术语与语义查找正文」；F13.7b/c 依次推进，详见 [200](ResourceRetrieval.md#devlog-f13-7-rag-plan)。F15.2 仍为 MCP 主线下一项，F7.4 仍负责搜索 Bridge 与页面消费。

2026-10-29 更新：用户要求以最小改动先接通模型缓存命中信息，新增 Phase 16 / F16.1，只保留协议层字段，不做聚合、接口与展示。F16.1 已随 PR #123 合入 master（84ecd22），本机完整测试与 CI 通过，见 [186](BackendIntegration.md#devlog-f16-1-cache-hit)；该步不改变 F15.2 的主线顺序，也不授权真实模型调用。

2026-10-28 优先级更新：按用户要求新增 Phase 15 MCP 外部工具支持，当前下一步调整为 F15.1；先完成 MCP 工具接入，再开展 AppWorld 长程评测。F14.6–F14.9 保持待实施，前端状态不变。本次仅授权更新计划，未授权开始 MCP 代码或真实模型实验。分步范围见第 14 节与 [182](BackendIntegration.md#devlog-mcp-plan)。

2026-10-26 最新复验：用户决定搁置 BUG-032，改用 OpenRouter；分别授权三轮真实任务。验收单次时限按授权改为 60 秒，并修正遗漏 Main 目标确认回合的 BUG-034。第三轮 6 次 Embedding 全 200，三份原文与成果图谱 active，BUG-031 旧参数错误未复现；Main 规划、Node A、Main Review、定向共享、同库重开通过。Node B 虽读取交接与约束，却额外声明两份未直接 fetch 的原文为来源，严格判据拒绝，登记 BUG-035；最终 Main Review 尚未执行，F13.6 保持进行中。该失败已确认为验收脚本来源契约缺陷，现按方案 A 修复：直读由成功 fetch 轨迹证明，source_ids 只要求包含必读来源并可追溯。第四轮真实完整任务已通过：现场 `%TEMP%/navo-f136-real-R8uzdx`，282093ms，生成 22 次（图谱 5）、Embedding 7 次全部 200，两 Node 与最终 Main Review 完成；BUG-031 / 033 / 034 / 035 关闭。F13.6 后端完整链路通过，父项仍待正式 Renderer 验收，正式 Renderer 状态不变；PR #105 已 squash 合入 master（`9f3514e`）。记录见 [160](ResourceRetrieval.md#devlog-f13-6-openrouter-acceptance)、[163](BugInvestigations.md#bugfix-bug-035-node-source-evidence)。下述独立 smoke 与此前失败均保留为历史，不表示完整任务通过。

2026-10-26 新增能力已验收：可显式选择 OpenRouter Nemotron 3.5 Embed 1B 免费模型，保留原 Qwen 能力。本机完整 1045 项、最终 head CI 与授权真实 Embedding 链路均通过：10 次 HTTP 200、2048 维、索引 / 中英文检索 / 权限 / 重启复用通过，耗时 6.99 秒，生成调用为 0；PR #104 已合入 master（4db37c6），见 [159](ResourceRetrieval.md#devlog-embedding-openrouter)。本次授权仅限 Embedding，不继续图谱 / 两 Node / Main Review；F13.6 仍为进行中，后续等待单独授权。BUG-032 的原端点问题与 BUG-031 的真实图谱复验保持原状态。

**Phase 10、M1、Phase 11 与 Phase 12（F12.0–F12.7）均已完成对应后端验收。

**此前真实失败（2026-10-26）：F13.6 修复后的首次复验中，类型检查、46 项专项和零推理预检通过；真实运行在原 Qwen Embedding 连接阶段失败（32.42 秒、3 次未收到 HTTP 响应、生成调用为 0），BUG-032 见 [158](BugInvestigations.md#bugfix-bug-032-embedding-connectivity)。图谱 / Main / Node / Review 未运行；用户现已授权仅合并 PR #100 的离线验收资产与失败记录，F13.6 仍未完成。BUG-031 参数修复已随 PR #102 合入；历史验收与修复见 [156](ResourceRetrieval.md#devlog-f13-6-backend-acceptance)、[157](BugInvestigations.md#bugfix-bug-031-graph-subscription)。新增 OpenRouter 路径已按上文独立验收，不表示恢复了原 Qwen 端点；前端由用户另行安排。**

**此前完成状态（2026-10-24）：BUG-027–029 候选事务、名称匹配与融合分数修复已完成，专项 24 项、类型检查、完整 987 项及 PR #95 代码 head CI 通过，已合入 master（83c54fa），见 [150](BugInvestigations.md#bugfix-bug-027-029-retrieval)。BUG-026 双路检索与全局 Chunk Top-K 修复已随 PR #94 合入 master（408a83c），本机 typecheck、985 项完整测试与代码 head CI 通过，见 [149](BugInvestigations.md#bugfix-bug-026-retrieval)；后续 Step 等待单独授权。F13.3d 混合与图局部检索已完成，新增 17 项回归、typecheck 与完整 980 项通过，PR #93 代码 head 6898b88 的 CI run 40102211673 成功，已 squash 合入 master（0c86f7e），见 [147](ResourceRetrieval.md#devlog-f13-3d-retrieval)。F13.3b/c 已合入；后续检索公共接口与 Electron Bridge 等步骤仍需单独授权，本轮不启动。真实 Embedding 小规模 smoke test 已通过（4B / 2560 维，见 [151](BugInvestigations.md#bugfix-bug-030-embedding-deployment)），真实图谱抽取、规模与检索质量评测未运行；首轮 Fetch 超时留在 BUG-025 继续跟踪，未定位、未修复，不声称关闭。**F12.7 最新 gpt-6-luna 真实 28 请求 / 3 次压缩、暂停交接 / 同库重启及两 Node / Main 完整通过，本机 793 项与代码 CI 通过，见 [117](SessionContext.md#devlog-f12-7-acceptance)。BUG-014 / 015 / 016 / 017 关闭，BUG-018 已随 PR #79 合入关闭。BUG-019 通用传输诊断缺口仅排查、未修复；本轮成功不证明网络持续稳定。F13.0 产品设计已收口，见 [125](ResourceRetrieval.md#devlog-f13-0-design)；F13.1a 已完成并合入 master，F13.1b 已随 PR #87 合并（提交 `845b864`），CI run `39542644391` 成功，本机 typecheck 与 891 项完整测试通过，见 [135](ResourceRetrieval.md#devlog-f13-1b-content)。F13.1c 后端能力已实现，本机 typecheck 与 897 项完整测试、PR #88 代码 head CI 通过，见 [137](ResourceRetrieval.md#devlog-f13-1c-user-intake)；F13.2a 后端实现已随 PR #89 合入，见 [139](ResourceRetrieval.md#devlog-f13-2a-library-organization)；F13.2b 公共 RPC、Electron Bridge、本机 912 项完整测试与真实 Bridge 调用验收已完成，见 [140](ResourceRetrieval.md#devlog-f13-2b-desktop-resource-management)。F13.1 与 F13.2 父项仍待正式 Renderer 入口和交互验收。BUG-019 保持仅排查，不阻断产品设计。前端 F5.4–F5.8、正式页面 AutoRun / 上下文 UI 不因此视为完成。**

- 免除记录：F10.4b 真实模型五场景验收与 F10.5 第 7–11 回合真实验收均经用户决定免除，相应能力只由离线测试覆盖，见第 7 节。
- 未关闭 Bug（以 [Bug 跟踪表](../Bugs.md) 为准）：BUG-002 等待复现，BUG-007 经用户决定搁置，BUG-010 待 Qwen / Electron 验收，BUG-019 仅排查，BUG-025 固定地址 HTTP 测试偶发超时待定位，BUG-032 原 Qwen 端点由用户决定搁置。BUG-031 / 033 / 034 / 035 已随第四轮真实完整任务通过关闭。
- 前端依赖：F10.4a / F10.4b 的公共契约变化与控制节点移除已同步到 [前端计划](PlanningHistory.md#frontend-plan) F5 交接说明，前端展示由 F5.4–F5.8 接入。


### 13. Phase 14：前端 F6–F11 必要公共交接

2026-10-26 用户在目标模式明确授权完成前端至 F11，并选择将直接需要的后端交接纳入目标，独立实施与验收。此处仅覆盖前端计划已列出的直接依赖；正文预览、图谱浏览、独立引用管理保持取消。后端子 Agent 负责所属代码，主编排 Agent 为共享控制面唯一写入者，公共契约与合并串行进行。前端页面及交互完成状态仍由 `frontend-plan.md` 记录。

| 状态 | 步骤 | 职责范围 | 功能目标与完成标准 |
|---|---|---|---|
| ✅ | F14.1 项目原会话与中断事实 | 项目会话恢复公共交接 | 桌面能定位 Main 与已有 Node 的原会话，区分尚未建立、无权或不可读取，并取得最近已保存回合的状态与可信中断原因；读取不新建会话、不运行回合、不重放工具，重启后仍可查询。版本、校验、错误、取消及兼容语义明确，离线及真实 Host 调用通过 |
| ✅ | F14.2 资料查看副本与重新处理 | 用户资料使用公共交接 | 用户可显式重新处理正文失败资料、取消目标处理，并取得权限内当前资料的查看副本；删除或替换后的请求语义明确，不公开内部资产路径，不自动回写外部修改，Host 调用验收通过 |
| ✅ | F14.2a 当前资料查看副本 | 用户资料打开 | 用户可取得权限内当前版本的独立查看副本，资料原件不暴露给 Renderer，外部编辑不回写；版本冲突、替换 / 删除竞态与取消明确，真实 Host 调用通过 |
| ✅ | F14.2b 失败正文显式重处理 | 用户资料异常处理 | 用户可对当前失败资料显式重新排队，版本与代次冲突可辨识，已有跟随可看到实际处理结果，不自动启动 Agent 或补跑其他资料 |
| ✅ | F14.2c 目标正文处理取消 | 用户资料处理控制 | 用户可取消指定资料当前代次的正文处理，不能误取消其他资料；请求取消与任务取消结果分别明确，重启仍采用既有恢复事实 |
| ✅ | F14.3 用户资料搜索与索引状态 | 资料查找公共交接 | 用户能搜索全项目或文件夹及后代，按文件归并并分页、定位资料；权限过滤先于搜索与分页，文件信息与内容检索状态可区分，结果变化可识别；正式 Host 可使用已配置的检索与图谱能力，失败、取消与重启通过验收 |
| ✅ | F14.3a 用户目录查询与当前处理状态 | 用户资料查找与分页 | 用户能按名称 / 描述和目录后代查找资料、稳定分页，看到当前正文与兼容索引状态；用户范围保留项目全部活动资料而不冒充 Main，页面与查询变化可识别，重启不凭空制造变化；旧资料接口保持可用 |
| ✅ | F14.3b 用户问题检索 | 用户内容检索交接 | 用户能按问题检索项目或目录及后代，按文件归并结果、稳定分页与定位；无结果、尚未处理、检索未配置与失败可区分，替换 / 删除 / 权限变化后旧结果可识别；翻页不重复执行检索，取消和重启后的结果有效性明确 |
| ✅ | F14.3c 正式 Host 显式图谱抽取配置 | 内部图谱检索能力交接 | 正式 Host 可显式启用已支持的图谱抽取模型，用户能分辨抽取未配置、现有图谱可读、处理中与失败；不默认沿用 Main 模型，配置或当前图谱变化后旧搜索结果可识别；不做图谱浏览、正文预览或独立引用 |
| ✅ | F14.4 自动运行持续观察 | 自动任务与内容公共交接 | 桌面能按项目与运行身份观察 AutoRun 状态和自动 Main / Node 回合的实际公开内容，辨识结束、求助与暂停；订阅取消与关闭释放资源，订阅本身不启动任务，不承诺进程内旧运行可跨重启恢复 |
| ✅ | F14.5 独立普通会话管理 | 长期普通聊天公共交接 | 用户能新建、分页查找、重命名、归档及恢复普通会话，身份与归属持久保存；打开不执行，活动回合与归档冲突可辨识，Main / Node 不被普通会话操作修改，既有普通会话明确迁移 |
| ⬜ | F14.6 原始公开历史与查找导出 | 会话档案公共交接 | 用户能分页阅读已保存的消息、工具往返、回合终态及压缩记录，查找当前会话文字并导出明确选定的会话；压缩前原文保留，缺失或损坏明确提示，系统提示词、凭据与内部日志不公开 |
| ⬜ | F14.7 可信账号与模型目录 | 桌面登录公共交接 | 用户可查看公开账号状态、显式开始或取消浏览器登录、退出本地账号并取得实际可用模型；令牌由可信账号服务保管，操作失败与取消明确，活动任务时的限制可验证，不改变其他用户环境 |
| ⬜ | F14.8 模型配置持久化与显式应用 | 应用模型设置公共交接 | 用户可查看已保存和实际生效的配置并在空闲时显式应用，后续回合使用确认的模型；活动回合、压缩或 AutoRun 时拒绝切换，不改写历史，生成模型与嵌入模型分开，命令与桌面遵循同一生效语义 |
| ⬜ | F14.9 项目归档与重新打开 | 项目生命周期公共交接 | 用户可按当前版本归档空闲项目并只读查看，再显式重开原身份与目录；执行、压缩、AutoRun 或资料变更冲突可辨识，归档只读由后端执行，缺失目录不静默重绑，重启后内容保持且不自动执行 |

F14.1 已随 PR #107 合入 master（f1ed357），本机完整 1065 项、正式 Host 零推理重启查询与当前 head CI 均通过，见 [165](BackendIntegration.md#devlog-f14-1-session-recovery)。当前交接进入 F14.5；按前端依赖次序推进，已经授权连续实施，但每步仍独立分支 / PR、本地完整验证、当前 head CI、记录及审查。模型与外部服务验收按每批公开预算执行，失败保留证据，不通过新增重试或绕过检查掩盖失败。

F14.2a 已随 [PR #108](https://github.com/likeWind221/Navo/pull/108) 合入 master（528e3a1），本机完整 1070 项、正式 Host 零推理查看副本与最终 head CI 通过，见 [166](BackendIntegration.md#devlog-f14-2a-view)。前端 F7.3 消费另行验收。

F14.2b 已随 [PR #109](https://github.com/likeWind221/Navo/pull/109) 合入 master（c7999b3），本机完整 1076 项、正式 Host 零推理重处理与最终 head CI 通过，见 [167](BackendIntegration.md#devlog-f14-2b-content)。后续 c 的结果见下方交接。

F14.2c 已随 [PR #110](https://github.com/likeWind221/Navo/pull/110) 合入 master（124998d），本机完整 1080 项、正式 Host 零推理接口检查与当前 head CI 通过，见 [171](BackendIntegration.md#devlog-f14-2c-cancel)。F14.2 公共交接父项完成；前端 F7.3 尚未消费。F14.3a 已随 [PR #113](https://github.com/likeWind221/Navo/pull/113) 合入 master（11984aa），本机完整1089项、正式Host零推理目录查询与重启检查及当前head CI全部通过，见 [172](BackendIntegration.md#devlog-f14-3a-query)。F14.3b已随 [PR #114](https://github.com/likeWind221/Navo/pull/114) 合入（02a9951），本机完整1104项、正式Host受控/持久图谱读取与当前head CI通过，见 [173](BackendIntegration.md#devlog-f14-3b-search)。F14.3c及父项已完成，当前下一步F14.5普通会话管理。

F14.3c 已完成本机类型检查、完整1112项与正式Host受控验收，见 [174](BackendIntegration.md#devlog-f14-3c-graph-host)。PR #115当前head 74f256b的CI 40382364662通过，已squash合入784246a；F14.3父项与c收口，后续接续F14.4，前端F7.4另行消费。

F14.4 已在独立分支实施。范围保持自动运行状态和用户可见回合内容的持续观察、订阅取消与关闭清理；不改自动执行规则、暂停恢复预算或跨重启持久化。具体交付需通过独立PR、完整本机与当前head CI后再收口。

F14.4本机完整1118项与正式Host受控观察/暂停/恢复/重启/关闭验收通过，见 [176](BackendIntegration.md#devlog-f14-4-observation)，PR #117 head a366594的CI 40386332385通过，已squash合入12ffa7a；前端F8仍未消费。

F14.5 已完成本机类型检查、完整 1130 项、31 项专项与正式 stdio Host 零推理 create/list/rename/archive/restore/restart 验收，见 [177](BackendIntegration.md#devlog-f14-5-ordinary-sessions)。[PR #118](https://github.com/likeWind221/Navo/pull/118) head `bbc04a7` 的 CI `40444187477` 通过，已 squash 合入 `a185778`。

此前下一步（2026-10-28 调整前）为 F14.6 原始公开历史与查找导出：分页阅读消息、工具往返、回合终态与压缩记录，支持当前会话文字查找与显式选定导出；不公开系统提示词、凭据或内部日志。原始历史是后续会话 UI 与导出的公共事实源，不改变 F14.5 的普通会话身份与归档语义。

### 补充：DeepSeek Flash 生成模型接入

| 状态 | 能力 | 完成标准 |
|---|---|---|
| ✅ | DeepSeek Flash 后端生成与真实验收选择 | 正式 Host 和验收可显式使用 DeepSeek，工具调用、思考历史、错误与取消正确，图谱可独立配置；离线检查和当前 PR head CI 通过。真实 API 兼容性与模型质量单独验收 |

开发记录见 [180](BackendIntegration.md#devlog-deepseek-flash)。本次不推进 F14.6 或评测集开发；外部模型调用需先给预算。

DeepSeek 接入本机完整 183 文件 / 1138 项、类型检查及 PR #120 代码 head 78c0689 CI 40662081402 已通过；真实 API 连通与质量尚未验证。

### 14. Phase 15：MCP 外部工具支持

**目标：** Navo 可从显式配置的 MCP 服务发现工具，让普通 Agent、Main 和 Node 在各自授权范围内调用，并保留可追溯结果、取消与连接生命周期。先支持 AppWorld 所用远程 HTTP 服务，再覆盖本地进程工具；能力属于通用 Agent 内核，不依赖 Research Workspace。

| 状态 | 步骤 | 职责范围 | 功能目标与完成标准 |
|---|---|---|---|
| ✅ | F15.1 发现可用外部工具 | 可信服务连接与工具目录 | 后端可连接显式配置的远程 MCP 服务，取得全部分页工具及名称、描述、参数规则；工具来源可辨识，同名工具不冲突；版本或参数规则不支持时明确说明，不悄悄放宽。目录变化可刷新，活动调用与后续回合看到的工具边界明确；凭据不进入模型或公开记录 |
| ⬜ | F15.2 按权限执行外部工具 | Agent 工具使用与调用记录 | 普通 Agent、Main、Node 只看到并调用其被授予的外部工具；发现不等于授权，身份由可信会话绑定。参数、返回结果、工具自身错误、协议失败与取消可区分，文本和结构化结果可读取，不支持的内容明确提示；调用来源与结果可追溯。撤销授权后后续调用拒绝，超时或断线不自动重复有副作用的调用；取消不冒充远端操作已撤销，关闭释放连接 |
| ⬜ | F15.3 AppWorld 端到端工具验收 | 通用长程任务评测交接 | Navo 可通过 AppWorld 官方 MCP 发现并调用任务工具，由 Main 规划、Node 操作环境和 Main 审查完成一次可追踪流程；任务初始化、保存与官方评分由独立评测运行器负责，判分材料不提供给 Agent。受控协议与权限验收通过后，再按单独授权预算做真实 Flash 试运行；接入验收不冒充正式 benchmark 成绩 |
| ⬜ | F15.4 使用本地 MCP 工具 | 受控本地服务生命周期 | 后端可使用显式配置的本地 MCP 服务，并复用相同的发现、授权和调用行为；进程参数与环境仅由可信配置提供，协议输出与诊断可区分，启动失败或退出可辨识，关闭清理自己启动的进程，不终止外部服务 |

**顺序与边界：** F15.1 → F15.2 → F15.3 → F15.4。先交付远程发现与执行并验证 AppWorld，再补本地服务；AppWorld 不依赖 stdio 完成。远程能力采用 Streamable HTTP，本地能力采用 stdio；实施时固定协议版本、SDK 和兼容范围，具体决策记开发记录。F15.3 另需已验证的 AppWorld 隔离环境及真实试运行授权。

MCP 首期仅做客户端工具能力，不包含 Navo 对外提供 MCP Server、Resources / Prompts、Sampling / Elicitation、OAuth 浏览器授权、插件市场、桌面配置页面或 Codex / Claude Code 的个人 MCP 配置。服务端描述及 annotations 不授予权限。AppWorld 初始状态、环境独占与官方判分继续由运行器控制，MCP 不替代该职责。

**当前下一步：** F15.1 已完成：官方 TypeScript MCP Client SDK `@modelcontextprotocol/client` 2.4.0 与 Streamable HTTP 已接入，可信配置入口为 `NAVO_MCP_SERVERS_JSON`，本机 1159 项测试与 PR #121 CI 通过。下一项 F15.2 按权限执行外部工具；F14.6–F14.9 保留原待办，后续桌面消费若需要公共契约，另按前后端边界排期。设计决策见 [182](BackendIntegration.md#devlog-mcp-plan)，实现记录见 [184](BackendIntegration.md#devlog-f15-1-mcp-discovery)。

### 15. Phase 16：模型用量可观测

**目标：** 让模型调用返回的缓存命中信息不再在进入系统时丢失，为以后的用量与成本观察提供事实数据。首期只保留协议层字段，不建立聚合、接口或展示。

| 状态 | 步骤 | 职责范围 | 功能目标与完成标准 |
|---|---|---|---|
| ✅ | F16.1 保留缓存命中信息 | 模型协议用量解析 | 模型响应声明的缓存命中 token 能被正确保留，并随既有用量进入会话记录；字段缺失或取值非法时不影响响应正常完成。显式报告的 0 与「未报告」可区分。不改变任何调用方现有行为，也不新增聚合、接口或展示。本机完整测试与 PR #123 CI 通过并已合入 master，见 [186](BackendIntegration.md#devlog-f16-1-cache-hit) |

**顺序与边界：** 只有 F16.1 一项，可独立实施。只处理模型协议层对用量字段的保留，不改动会话存储结构、RPC 契约、桌面展示或计费逻辑；未报告该字段的提供方保持原样，不补值、不伪造。真实数值以提供方实际返回为准，离线检查只验证解析约定。

**后续：** 会话级聚合、上下文快照字段与桌面展示不在本 Phase 规划，需要时另行立项。

<a name="frontend-plan"></a>

## Navo 前端开发计划

> 工作区检视：主线提交 `200f863`（PR #129）已合入 F5.6b 的节点验收、Main 复盘与会话恢复代码。下文「尚未开始」是合入前的计划记录。F5.6b 的完整验收与收口状态待补齐证据后更新。

> 后端交接补充：F13.3d 的双路检索与全局 Chunk 数量语义已随 PR #94 完成修复（交由 `backend-plan.md` 实施，本机与代码 head CI 均通过），见 [149](BugInvestigations.md#bugfix-bug-026-retrieval)。搜索公共接口、Bridge 与正式页面仍未交付，不改变前端当前步骤。

> 后端交接补充：BUG-027–029 已完成内部检索的事务、名称匹配与 fusionScore 字段修复（交由 `backend-plan.md` 实施，PR #95 本机与代码 head CI 通过并合入），见 [150](BugInvestigations.md#bugfix-bug-027-029-retrieval)；搜索公共契约和前端仍未交付。

### 1. 当前范围

前端采用独立的 Electron + React + TypeScript 工程。工程骨架、产品信息架构、视觉基线、真实流式对话（F2）与 F3 助手内容和命令反馈链路均已完成：桌面可以启动后端 Agent、与真实模型多轮流式对话，并展示工具、思考和命令状态。

F3 与 F4 已全部完成并通过用户验收，F5.1–F5.5 与 F5.6a 已交付。F5.4 于 2026-11-17 完成 DeepSeek 正式 Electron 两项目验收，见 [190](Desktop.md#devlog-f5-4-deepseek)；F5.6a 的节点对话、执行与取消见 [193](Desktop.md#devlog-f5-6a-node)。下述 2026-10-26 状态为历史审查。2026-10-26 源码审查确认：正式入口可创建、列出和打开真实项目，现有浮空岛地图可以显示已取得的路线快照；项目 Main / Node 面板仍保留草稿，发送尚未开放，也未订阅项目实时变化。普通会话的真实流式对话与项目会话接入是两项独立交付，不能相互替代。

后端 Phase 10–12 已提供项目持久化、完成与复盘、自动推进和上下文压缩能力，F13 已提供资料管理与内部检索，但公共接口、Electron Bridge 与正式页面的完成度不同。后端状态以 `backend-plan.md` 为准；本轮审查与后续设计取舍见 [88 的 2026-10-26 补充](Desktop.md#devlog-f5-project-plan)。F5.6a 已完成，F5.6b 代码已合入，待核对完整验收与收口记录；F5 先形成当前运行期间的人工执行闭环，随后按本计划的前端 F6–F8 接入恢复与上下文、项目资料库和自动推进。用户于 2026-10-26 要求将暂缓能力也排期，第 5 节接续规划前端 F9–F11，第 6 节记录目标模式交接。这些前端编号不改变后端阶段编号；新规划尚未实施；用户已在目标模式授权由主编排 Agent 组织子 Agent 连续完成至前端 F11，按各 Step 保留开发、审查和验收记录。

### 2. 开发方式

- 主要视觉与交互验收使用 Electron 桌面窗口：根目录执行 `pnpm --dir frontend dev`；浏览器 `dev:web` 仅作辅助排障。生产构建检查可执行 `pnpm --dir frontend build` 后 `pnpm --dir frontend preview`，不以网页检查替代桌面验收。

- 前端 Agent 只修改 `_docs/frontend-plan.md`、`frontend/**` 及明确分配给前端的开发记录。
- 不直接导入根目录 `src/**` 的后端私有实现；跨边界数据必须经过后续定义的稳定 IPC/RPC 契约。
- `frontend/package.json` 与 `frontend/pnpm-lock.yaml` 独立管理依赖，避免与后端根包并发写锁文件。
- 涉及共享文档或跨端契约时，按 [AGENTS.md](../../AGENTS.md) 和[所有权边界](../WorkingAgreements.md#所有权边界)指定唯一写入者并串行提交。
- 用户已授权连续实施至前端 F11；仍按一个 Step 一个分支 / PR，由主编排 Agent 审查、验收和串行合并，完成时同步开发记录、索引和本计划状态。

### 3. 状态说明

- ⬜ 未开始
- 🔄 进行中
- ✅ 已完成
- ⏸️ 延期
- ⛔ 阻塞

### 阶段 F0：Electron + React 工程骨架

| 状态 | 步骤 | 目标文件 | 工作内容 | 完成标准 |
|---|---|---|---|---|
| ✅ | F0.1 桌面前端骨架 | `frontend/{package.json,electron.vite.config.ts,tsconfig.*.json,index.html,electron/**,src/**}` | 桌面应用可以启动：独立的 Electron 主进程、预加载、渲染三层骨架，严格的 TypeScript 配置，最小占位页面；界面层不获得 Node 系统权限 | 前端依赖独立锁定；typecheck 与 build 通过；Renderer 不启用 Node integration |

### 阶段 F1：产品信息架构与静态工作区

| 状态 | 步骤 | 目标文件 | 工作内容 | 完成标准 |
|---|---|---|---|---|
| ✅ | F1.1 页面信息架构 | `_docs/12-frontend-information-architecture.md` | 明确产品有哪些页面、各解决什么问题、如何相互导航（目标、路线、Node 工作区、设置）；不假设未实现的后端能力 | 形成可审查的导航与页面职责，不假设未实现的后端接口 |
| ✅ | F1.2 Node 学习工作区静态界面 | `_docs/14-visual-design.md`、`frontend/src/**` | Node 学习工作区先呈现可用的本地对话：品牌顶栏 + 对话区 + 输入区，并完成视觉与交互验收 | 不接真实数据；输入、滚动、窄屏与基础可访问性已在 Electron Renderer 验证 |

#### F1.2 剩余实施拆分

设计基线：`_docs/14-visual-design.md` v1.1。图标与组件视觉自定义；地图地块后续采用 3D 建模，本阶段不做地形资产，暂不引入图标库、组件库或动画库。

| 状态 | 子步骤 | 目标文件（计划，尚未创建） | 工作内容与完成标准 |
|---|---|---|---|
| ✅ | F1.2.1 视觉基础与样板 | `frontend/src/styles/tokens.css`、`frontend/src/ui/Icon.tsx`、`frontend/src/preview/DesignSample{.tsx,.module.css}`、`App.tsx`、`styles.css` | 建立桌面界面统一视觉基线：色板、字体、按钮、输入框、消息卡片，以及供验收的视觉样板页；只自绘三个操作图标，不制作地块 |
| ✅ | F1.2.2 最小对话工作区 | `frontend/src/workspace/**`、`frontend/src/App.tsx` | 工作区只保留品牌顶栏与本地交互式对话；导航预留可选插槽但不渲染；不做教材、练习、节点标题 |
| ✅ | F1.2.3 状态与响应式验收 | `frontend/src/workspace/**`、`frontend/scripts/qa/static.cjs`、`frontend/qa-output/**` | 对话交互在真实屏幕上通过验收：草稿、空白输入、中文输入法组合态、长消息、547px 窄屏、滚动跟随与位置保护、键盘焦点；真实加载/错误界面等待 Agent 契约，不恢复教材/练习面板 |

各子步骤分别介绍、确认与审查；完成之前不创建下一步文件，开发记录编号由共享控制面协调。

### 阶段 F2：Electron 调用 Agent 与真实流式对话

阶段开发记录已合并至 [F2：Electron 接入 Agent 与真实流式对话](Desktop.md#devlog-phase-f2-agent-integration)，包含历史验收证据与 F3 承接基线。

#### F2 范围与架构决策

正式链路采用独立 `Kernel Host（内核宿主）`，而不是 Renderer 直连模型，也不在 Electron Main 中复制一套 Agent。调用方向固定为：

```text
Renderer（渲染进程）
  → Preload Bridge（预加载桥）
  → Electron Main（桌面主进程）
  → Kernel Host（内核宿主，独立进程）
  → Agent Runtime（智能体运行时）
  → LLM/Tools/Session（模型／工具／会话）
```

依赖方向只朝公共契约：前端不得导入根目录 `src/**`，Renderer 不得获得模型地址、密钥、Node API 或原始 IPC 权限。Main 负责 Host 生命周期与请求路由；Host 负责 Agent、模型、工具和持久事实。参考 Harness 的原则是正文/reasoning 分离、请求具有相关 ID、取消贯穿同一逻辑流、无业务终止事件视为断流；其 baseline/journal 恢复、通用 Gateway、Waterfall 与多 Carrier 能力均延期。

#### F2 最小产品范围

- 一个本地会话、纯文本、多轮对话、同一时刻最多一个生成请求。
- 展示真实正文增量；reasoning 不混入正文，第一版可关闭模型思考。
- 支持等待、生成、完成、停止、失败、Host 退出和输出截断状态。
- 工具默认为空集合，避免演示对话意外读写环境；后续单独开放 Agent 工具能力。
- 本阶段不做多会话列表、云同步、DAG、教材、Markdown/HTML、附件、工具过程 UI 或长期历史搜索。
- “打字机效果”首先忠实消费真实 delta；只有实测突发过强时才加有上限的显示缓冲，不延迟完成语义。

#### F2 实施步骤

| 状态 | 子步骤 | 所有者与目标文件 | 工作内容（功能目标）与完成标准 |
|---|---|---|---|---|
| ✅ | F2.R Qwen 流式可行性调研 | 前端只读调研；记录于开发记录 | 确认目标模型（本机 Qwen 服务）能经 HTTP 流式（SSE）逐段返回文字，桌面流式对话技术上可行；调研不触碰模型密钥与服务配置 |
| ✅ | F2.1 通用 Stream RPC MVP 与 Agent 契约 | **共享控制面，由本 Step 唯一写入**；`rpc/**` | 定义一套与框架无关的“请求 → 结果流”RPC 协议：每个请求得到一条事件流，支持取消，两端对数据格式严格校验；第一个业务方法是 `agent.turn`。只做请求对应流式响应，不做 unary、snapshot、重连或多会话并发 |
| ✅ | F2.2 Backend Kernel Host 与真实模型 | **后端 Agent**；后端计划和后端所有权文件 | 为桌面提供可独立启动的后端进程（Kernel Host）：内部接入真实模型并执行 Agent 回合，把回答按统一协议稳定地流式传出；模型凭据只存在于该进程内；工具默认禁用 |
| ✅ | F2.3 Main Host 生命周期与传输 | 前端 Agent；`frontend/electron/**` | 桌面主进程接管后端进程的完整生命周期：启动、单实例、监督、崩溃与退出处理、窗口关闭时收尾；用户请求被转发到后端、结果回到界面层；日志脱敏，主进程不解释 Agent 私有事件 |
| ✅ | F2.4 Preload 最小安全桥 | 前端 Agent；`frontend/electron/preload.ts`、`frontend/src/env.d.ts` 及前端协议适配文件 | 界面层只获得“开始一个对话回合”“停止”两个固定安全入口与经过校验的事件订阅；不暴露原始 IPC 权限，不能构造任意请求 |
| ✅ | F2.5 Renderer 对话状态内核 | 前端 Agent；`frontend/src/workspace/**` 内按职责拆分 | 对话界面拥有稳定的内部状态：用户消息、助手回答占位、等待/生成/完成/停止/失败等状态；同一时刻只允许一个请求在途；完成、取消或失败后保留已生成内容并进入明确终态；迟到的数据不会串进错误的对话 |
| ✅ | F2.6 流式对话界面 | 前端 Agent；`frontend/src/workspace/**` | 用户在输入框发送消息后，屏幕上实时看到助手的回答逐字生成（含等待态与流式光标）；生成中可点击停止；位于对话末尾时自动跟随滚动，回看历史时不被拉扯；正文按纯文本安全渲染 |
| ✅ | F2.7 错误与桌面验收 | 前端 Agent；`frontend/**` 测试/验证文件 | 各类真实故障（后端启动失败、模型拒绝、超时、回答断流、回答截断、取消竞争、窗口关闭）在界面上都呈现安全、可理解的状态；中文输入法、长回答、窄屏、滚动与停止通过桌面实机验收，不以浏览器或 build 代替 |

#### F2.1 已确定的 MVP 契约

1. **范围：** 通用 RPC 核心与 Electron、React、Cordis 解耦；Electron stdio 只是后续第一个 Transport。MVP 仅支持 `stream()`，每个请求获得一条响应流。
2. **相关性：** `id` 只关联 RPC 逻辑流；`agent.turn` 输入另带 `requestId/sessionId`，首个业务事件由 Agent 提供 `turnId`，不混用身份。
3. **顺序：** Agent 流必须 `started → text-delta* → completed/cancelled/failed/truncated`；恰好一个业务终态，缺失终态或终态后继续输出均无效。
4. **取消：** `cancel(id)` 在 Server 转为对应 Handler 的 `AbortSignal`；Client 本地立即以 cancelled 结束并忽略迟到帧，Handler 后续负责形成业务取消终态。
5. **错误：** `RpcFailure` 仅含稳定 `code/message/details`；RPC error 表达协议/路由/传输失败，Agent `failed` 表达业务失败，可抛出 `RpcError` 与可序列化 Failure 分文件。
6. **校验与尺寸：** Client/Server 均校验精确字段、协议版本、ID、方法、JSON-safe 值和 Agent 输入输出；单帧上限 1,048,576 字符，输入 32,768 字符，单 delta 16,384 字符。NDJSON 支持半行、多行和无结尾换行。
7. **明确延期：** snapshot/cursor、持久事实恢复、hello/capabilities、普通 unary、重连补洞、工具与 reasoning 均在实际需求出现后独立扩展，不让 MVP 预付复杂度。

#### 后端 Agent 交接清单

前端开始 F2.3 前，需要后端 Agent 明确交付：Host 启动命令、共享 Stream RPC `v1` 接入、Qwen 凭据解析、真实 Agent Runtime 调用、正文 delta、唯一终止/失败映射、Abort 贯穿、默认空工具集合，以及可脚本化的 Mock Host。后端任务及状态应由后端 Agent写入 `_docs/backend-plan.md`；前端不代写、不直接复用后端私有 Store 或 Cordis 事件。

#### 验收门槛

F2.1 已串行完成，F2.2 后端契约测试通过后才进入 F2.3；F2.3–F2.5 可在 Mock Host 上开发，F2.6 接真实 Host，F2.7 完成后才把真实对话设为默认桌面入口。任何“临时 Main 直连 Qwen”只能作为隔离实验，不能代替上述正式链路。

### 阶段 F3：助手内容展示与会话级命令反馈

#### 范围与抽象

F3 完善真实 Agent 会话的内容展示与命令反馈。沿用 F2 的 Renderer → Preload → Electron Main → Kernel Host 链路；F3.1–F3.9 已全部完成。

```text
Conversation（会话时间线）
├─ UserMessage（用户消息）
├─ AssistantMessage（助手消息）
│  └─ 有序内容块
│     ├─ Text（正文）
│     ├─ Reasoning（思考）
│     └─ ToolCall / ToolResult（工具调用与结果）
└─ Notification（系统通知）
   └─ 命令反馈：running → succeeded / failed / cancelled
```

- 正文、reasoning 和工具按实际产生顺序展示，支持“正文 → 工具 → 正文”及同一 Turn 内多次模型请求；正文继续使用真实增量，reasoning 使用模型提供的可展示内容并默认折叠。
- 工具调用与结果通过 toolCallId 关联成工具卡片；区分参数生成、实际执行和结果返回，不把参数生成误显示为工具已开始执行。结果默认展示摘要，详情可展开。
- notification 是独立的会话时间线提示行，不属于助手消息，不套工具活动卡片，也不只作为短暂 toast。一次命令的执行中提示可原位更新为成功、失败或取消。
- 通知具有稳定 id；命令反馈以 commandId 关联执行，归属 sessionId，不强制要求 turnId。其他会话级通知可不带 commandId。命令可以在没有 Agent 回合时执行，反馈出口不能只依赖 agent.turn。
- notification 是业务事件，可由 RPC item 帧承载；F3.1 已选择独立命令响应流并固定生命周期与清理方式，不直接增加无关联的底层通知帧。
- Host 拥有实际操作及结果，Main/Preload 只传递受校验契约；Renderer 不导入后端私有 Store，也不通过解析提示文案驱动状态。
- 复用后端已有 reasoning、工具执行闭环与 Session 事实。对已提交的业务事实，在提交成功后发布对应观察事件；流式增量与已提交事实明确区分，不因展示需求强制持久化所有 chunk。
- 命令提示不自动进入模型上下文；实际上下文变更由具体后端处理器负责。

#### F3 实施步骤

| 状态 | 子步骤 | 所有权与目标范围 | 工作内容（功能目标）与完成标准 |
|---|---|---|---|---|
| ✅ | F3.1 公共事件契约 | 共享 rpc/**，本 Step 指定唯一写入者 | 冻结前后端之间的公共数据格式：助手回答是“正文/思考/工具调用/结果”的有序内容块，命令反馈是无需对话回合即可执行的独立流；两端严格校验、旧版本兼容，前端无论对接哪一版后端都能稳定解析事件 |
| ✅ | F3.2 后端事件与 RPC 对齐 | 后端 Agent；具体实施与验收以 `backend-plan.md` 为准 | 让后端实际输出与冻结的 RPC 契约对齐，使前端能够接收助手内容、工具执行过程和命令反馈；后端完成后由本计划同步整体交接状态 |
| ✅ | F3.3 桌面桥接与会话状态 | 前端 Agent；`frontend/electron/**`、`frontend/shared/agent/**`、`frontend/src/workspace/**` | 桌面能够接收并管理新事件：消息区按实际产生顺序组织正文、思考与工具卡片；命令反馈作为会话中独立的系统提示行原位更新；并发、取消与迟到事件都被正确处理，命令与活动回合的冲突有明确规则 |
| ✅ | F3.4 助手内容展示 | 前端 Agent；`frontend/src/workspace/**` | 助手回答在界面上完整可见：正文实时生成，思考默认折叠、可展开；工具卡片展示调用的过程与结果（参数与结果可展开，成功/失败/取消可辨识）；多轮多工具顺序正确，长内容与窄窗口可用，保留现有滚动与部分输出行为 |
| ✅ | F3.5 命令入口与通知展示 | 前端 Agent；`frontend/src/workspace/**` 与桌面命令桥接 | 用户可以在输入框键入斜杠命令（如 `/hello`）：命令不会误发成普通聊天，走专用通道执行；执行结果以会话内系统提示行呈现（从执行中原位更新为成功、失败或取消）；未知命令、参数错误给出明确错误提示 |
| ✅ | F3.6 完整链路验收 | 前端验收由前端 Agent 负责，后端修复由后端 Agent 负责 | Mock Electron 全链路、真实 Host 文本回合、命令成功/未知命令/参数错误、命令与活动回合并行、回合取消、Host 启动与关闭、真实工具/命令和人工桌面体验均已确认通过 |
| ✅ | F3.7 思考内容修正 | 后端 Agent；具体实施与验收以 `backend-plan.md` 为准 | 真实模型的思考内容能够通过既有链路到达前端，并默认启用；前端继续按独立折叠内容块展示 |
| ✅ | F3.8 消息列对齐修正 | 前端 Agent；`frontend/src/workspace/**`、桌面 QA | 滚动条出现时，助手消息、系统提示和输入框保持相同的水平基准，不再向左偏移；桌面验收对边界对齐进行自动检查 |
| ✅ | F3.9 滚动区与输入框布局 | 前端 Agent；`frontend/src/workspace/**`、桌面 QA | 消息滚动条从顶部栏下方延伸至窗口底部；输入框覆盖在滚动区底部，顶部无额外外间距并保留左右及底部间距；滚入输入区域及其 padding 的消息被遮挡；消息内容区相对输入框左右等量缩进，用户消息使用相同右侧间距，末条消息仍可完整滚动到输入框上方 |

#### F3.10 Markdown 消息展示

用户已授权连续规划、实施与自动验收，结束后启动 Electron 进行人工验收。参考 DSH 的客户端 Markdown 解析与渲染边界，不扩展后端协议。

| 状态 | 子步骤 | 所有权与目标范围 | 工作内容与完成标准 |
|---|---|---|---|---|
| ✅ | F3.10.1 格式化消息 | 前端消息展示 | 正文和折叠思考支持标题、强调、引用、列表、代码、链接、表格与任务列表，用户输入保持原样；原始 HTML 不执行，外链仅按允许协议打开 |
| ✅ | F3.10.2 流式阅读与布局 | 前端消息展示 | 跨增量语法能够正确组合，停止后保留可读内容；代码与宽表格内部滚动，消息缩进、输入区遮挡和阅读位置保持正确 |
| ✅ | F3.10.3 桌面验收 | 前端测试与 Electron QA | 类型检查、构建、13 项相关测试、Electron 流式/窄屏 QA 与人工桌面验收均已通过 |

F3.10 首版不含公式、Mermaid、远程图片、语法高亮或冻结尾部缓存；公式由 F3.11 承接。

#### F3.11 数学公式展示

| 状态 | 步骤 | 所有权与目标范围 | 工作内容与完成标准 |
|---|---|---|---|---|
| ✅ | F3.11.1 公式语法与排版 | 前端 Markdown 展示 | 正文和折叠思考中的 `$...$`、`\(...\)`、`$$...$$`、`\[...\]` 排版为行内/块级公式；只有闭合分隔符进入排版，代码块、转义美元和金额文本不受影响 |
| ✅ | F3.11.2 流式与失败边界 | 前端消息展示 | 生成中不出现半截公式排版错误，内容结束后统一排版；停止、失败、截断保留的公式仍可读；无效公式显示原文，危险命令不产生链接或执行 |
| ✅ | F3.11.3 桌面验收 | 前端测试与 Electron QA | 类型检查、构建、86 项测试、Electron 公式/窄屏 QA 与真实模型人工桌面验收均已通过 |

#### F3.2 后端交接与实施边界

F3.2 由后端 Agent 负责，具体步骤、目标文件、验收标准和开发记录统一维护在 [backend-plan.md](PlanningHistory.md#backend-plan)。本计划不重复展开后端子步骤，只同步整体状态和交接结果。后端已交付助手内容事件、工具执行事件、会话命令流、`/hello`、Mock Host 与独立进程回归；前端从 F3.3 开始消费冻结契约。

F3.1 已冻结公共事件契约；F3.2 的后端实现已完成，交接内容包括事件顺序、工具授权规则、`session.command.v1`、`/hello`、错误/取消语义和 Mock 场景；真实 Host 现可通过 `EXA_API_KEY` 启用 `web_search`。前端不修改后端所有权文件，后续前端验收结果由 F3.3–F3.6 记录。

F3 建设命令共用的入口与反馈机制；F3.2 先注册 `/hello` 占位命令（无真实行为）；`/compact`、`/model`、`/clear` 等真实命令后续按需加入。`/compact` 的压缩算法、上下文替换与来源追踪单独规划，是否依赖持久化按其实际需求确定；不能只显示压缩成功而不改变上下文。Markdown 由 F3.10 承接；多会话、持久化与恢复、通用 Gateway、多 Carrier 和完整事件回放均不自动纳入 F3。

### 阶段 F4：Agent 过程展示（思考 / 工具 / 通知）

#### 范围与目标

一次 Agent 回合拆成“处理状态 / 过程 / 结果”三层：顶部状态行只显示“处理中 Ns”，进入终态后变为“已处理 Ns”；思考、工具调用与中间说明属于过程，按真实发生顺序逐条展示；最终回答属于结果并始终独立可见。回合结束后过程整体可折叠，折叠按钮位于顶部“已处理”文字右侧。最终实现见 [F4 实现汇总](Desktop.md#devlog-f4-4-text-process)，历史方案见 [F4 过程 UI 实施方案](Desktop.md#process-ui-design)，参考来源见 [过程 UI 开源参考调研](Research.md#devlog-chatgpt-codex-ui-research)。

目标布局（F4.4）：

```text
Processed 4s [toggle]
--------------------
Reasoning text (streaming, muted)
Tool activity / status / duration
Final answer (outside collapse)
```

活动摘要显示流动高亮；结束后停止高亮并冻结用时。过程使用灰色文本，不使用卡片；顶部只保留一条贴近状态栏的分割线，展开和收起均有过渡。

沿用 F2/F3 的 Renderer → Preload → Electron Main → Kernel Host 链路，不新增协议，不改后端。

#### F4 实施步骤

| 状态 | 子步骤 | 所有权与目标范围 | 工作内容（功能目标）与完成标准 |
|---|---|---|---|---|
| ✅ | F4.1 过程图标库 | 前端 Agent；`frontend/src/ui/**` 与内置预览页 | 界面获得一套自绘的状态图标，思考、工具、进行中、成功、失败与展开折叠都由自己的图标表达，不再用文字标签充当状态；图标沿用现有线条风格并继承文字颜色。完成标准：九枚图标在预览页按统一描边正确显示且无横向溢出（Electron 断言）；不新增图标依赖；typecheck、测试与 build 通过。真实会话中的接入由 F4.2–F4.4 完成 |
| ✅ | F4.2 回合过程折叠 | 前端 Agent；`frontend/src/workspace/chat/**` 与工作区样式 | 用户在一次 Agent 回合中能看到思考、工具与中间说明按真实顺序进行；回合结束后这些内容整体折叠成一行摘要，最终回答始终独立可见；用户手动展开过的回合结束后保持展开；只有过程没有回答的回合不折叠成孤立标题。完成标准：回合结束后折叠为一行“已处理 xx s”、回答可读；停止、失败与截断同样折叠且状态可辨识；生成中不可折叠；Electron 验收确认折叠体不可见、展开后可读且无横向溢出 |
| ✅ | F4.3 过程状态栏、顺序过程流与用时 | 前端 Agent；`frontend/src/workspace/chat/**` | 顶部状态栏在整个生成阶段稳定显示“处理中 {已用时间}”，进入终态后固定为“已处理 {总用时}”，不再根据当前 reasoning 或工具活动动态改标题。状态栏下方按真实事件顺序保留每段过程：活动 reasoning 显示“思考中”，阶段稳定后可显示该段思考摘要；工具显示“执行 {工具名}”（Shell 为“执行 Shell”）；多段 reasoning / 多次工具调用均保留自己的位置。在状态栏右侧提供过程折叠按钮，用于折叠 / 展开思考与执行过程（F4.4 调整），最终回答始终独立可见。完成标准：真实模型至少覆盖“思考 → Shell → 思考 → Shell → 最终回答”；顶部只在“处理中 / 已处理”之间切换且计时正确；过程顺序不被覆盖；回合结束后过程自动折叠且可从状态栏右侧按钮重新展开；停止、失败与截断后总用时冻结；窄屏无横向溢出 |
| ✅ | F4.4 工具行与通知行统一 | 前端 Agent；`frontend/src/workspace/chat/**` 与工作区样式 | 工具调用与命令反馈以统一的灰色文本行展示图标、描述、状态与用时；思考和各类工具使用语义图标，思考内容流式可见，活动摘要与图标使用同色同周期的增强流动高亮；有结果的工具可从摘要行展开结果，不展示参数，read/edit/write 仅展示状态；Shell 摘要附可截断命令，展开后顶部完整显示命令，下方输出独立滚动；图标统一使用主题暖灰色；成功、失败与取消可辨识；用户可从“已处理”右侧按钮平滑展开或收起过程，状态栏下方只保留一条分割线。完成标准：工具与通知外观一致，终态用时冻结；窄屏无横向溢出；键盘可操作；桌面验证展开中间帧与流式内容可见 |

### 阶段 F5：项目与会话工作区

#### 当前运行期间的 Project 执行闭环

2026-10-13 用户确认本阶段范围：创建 Project → 与 Main 确认目标并规划 → 查看 Roadmap → 打开 Node 执行 → 人工验收或请 Main 复盘 → 协调或调整路线 → 继续推进。“完整”指上述执行闭环可在 Electron 桌面中完成；后端 F10 现已交付，但历史展示和跨重启恢复体验由前端 F6 承接，不扩入 F5.8 门槛。规划记录见 [F5 Project 前端闭环规划](Desktop.md#devlog-f5-project-plan)。

保留现有项目侧栏与顶部标签；项目内部以 Main 对话和 Roadmap 为核心，Node 打开工作页，消息与资源提供辅助查看入口。具体布局、导航和运行中离开或关闭的行为在 F5.3 通过预览确认，不在规划记录阶段固化组件或修改代码。

| 状态 | 子步骤 | 所有权与目标范围 | 工作内容与完成标准 |
|---|---|---|---|
| ✅ | F5.1 工作区布局与导航 | 前端工作区、导航样式与预览 | 侧栏可动画切换项目/会话列表，显示对应新增入口及底部设置；Logo 按钮控制侧栏并变化图标；条目打开、激活和关闭顶部标签；侧栏平滑展开收起，窄屏可用；标签切换保留界面内容。代码、Electron Mock 自动验收与用户视觉验收均通过（2026-09-15） |
| ✅ | F5.2 真实项目入口 | 前端项目视图与桌面桥接；后端依赖交由 backend-plan.md 实施 | 用户可以创建项目（名称与工作目录必填、目标可选）、在侧栏看到真实项目列表、打开项目并在标签页查看名称、目标、工作目录、状态和创建时间；目标未填时显示“目标待确定”，列表为空时说明 Host 重启后项目会清空，常见失败给出可读提示。完成标准：Mock Host 与真实 Host 下的 Electron 桌面验收均完成“创建（填目标与不填目标）→ 列表 → 打开”，窄屏无横向溢出。目标可选依赖后端 F9.10（交由 `backend-plan.md` 实施），F9.10 合入后再合入本 Step；本 Step 不接入项目内 Main 对话，目标确认流程需在后续接入项目 Main 对话后才能在桌面体验。代码、Electron 自动验收与用户人工验收均通过（2026-10-08），见 [F5.2 开发记录](Desktop.md#devlog-f5-2-project-entry) |
| ✅ | F5.3 Project 工作区布局与交互设计 | 前端工作区设计、导航与预览 | 明确项目内 Main 对话、Roadmap、Node 工作页、消息与资源的位置和导航，保留项目侧栏与顶部标签；用户可在六边形浮空岛路线图中旋转、缩放和平移视角，点击地表圈点切换 Node 会话；会话面板在宽屏并排、窄屏覆盖，可完全展开和收起。2026-10-13 的原型用户验收与正式 Electron 布局接入已完成，详见 [F5.3 记录](Desktop.md#devlog-f5-3-workspace)。完成标准：桌面与窄屏预览经用户确认；项目与节点切换、草稿与当前运行期间对话保留、运行中离开及关闭行为明确；不把旧 Learning 教材/练习布局作为通用 Project 设计 |
| ✅ | F5.4 Main 对话、目标确认与项目状态跟随 | 前端项目对话、状态与桌面桥接 | 用户可在项目内与 Main 多轮流式对话，确认目标并请求规划，停止当前回合，实时看到目标和项目状态变化。完成标准：真实 Host 下目标留空与预填两种路径可用；正文、思考、工具与失败反馈复用现有展示；不同项目的对话、草稿及回合状态隔离；切换界面不隐式启动或重复提交回合；关闭项目视图释放相应观察订阅；目标确认依赖后端 F9.10，交由 `backend-plan.md` 实施且已交付 |
| ✅ | F5.5 Roadmap 展示与实时变化 | 前端路线地图、节点入口与项目状态展示 | 用户可查看节点、依赖关系、必选/可选属性、当前状态与允许操作，并在 Main 修改路线或节点状态变化后看到最新地图。完成标准：沿用现有浮空岛视觉；空路线、分叉/汇合、锁定/可执行/执行中/待验收/完成/跳过均可辨识；路线中所有节点均为工作节点，不设计开始 / 结束 / 检查点等控制节点样式；节点可打开工作页；状态与操作权限以后端公共快照为准，不解析助手回答推断进度；窄屏可用 |
| 🔄 | F5.6 Node 执行与验收闭环 | 前端节点会话、作业与复盘展示、桌面操作桥接 | 分别交付 F5.6a 的真实节点执行与 F5.6b 的人工验收 / Main 复盘；两项均通过后才完成父项，后端依赖交由 `backend-plan.md` 实施且已有公共 RPC |
| ✅ | F5.6a Node 对话与执行 | 前端节点工作页与对话桥接 | 用户可查看节点目标与完成标准，显式开始或继续对话并停止目标回合；不同 Node 的对话、草稿、请求与终态隔离，当前运行期间切换后保留内容；只按后端允许操作开放执行，取消不影响其他目标，状态变化同步地图。受控 Electron 验收覆盖 Main 规划、草稿隔离、执行状态、切换不取消、节点停止、锁定输入、无隐式回合与 547px 布局，见 [193](Desktop.md#devlog-f5-6a-node) |
| 🔄 | F5.6b 作业验收与 Main 复盘 | 前端节点验收、Main 复盘与操作桥接 | 用户可查看作业摘要、产物、逐条自查、未完成事项和返工意见，选择确认 / 返工 / 跳过或请 Main 复盘；复盘过程、结论、理由、待复盘状态与返工次数可见；人工确认携带当前节点版本，冲突后展示最新事实且不自动重提；复盘期间遵循后端操作限制，不将 submitted 直接显示为完成 |
| ⬜ | F5.7 消息记录与资源元数据查看 | 前端消息、资源辅助面板与查询桥接 | 用户可分页查看 Main/Node 通信记录，并查看正式 Resource 的名称、描述、类型、来源、版本与访问范围。完成标准：发送/接收对象可定位，分页无重复或遗漏；消息与资源变化后刷新对应列表；空态与失败可读；`public` 明确表示本 Project 内共享；不把消息或资源到达当作执行触发，不包含资源正文预览、文件管理和权限编辑 |
| ⬜ | F5.8 当前运行期间的完整 Project 闭环验收 | 前端测试与 Electron 桌面验收；后端问题交由所属计划实施 | 在同一运行期间完成“创建项目 → Main 复述目标 → Human 明确确认 → 规划与路线更新 → Node 执行并交作业 → 人工验收或 Main 复盘 → 返工 / 完成 / 跳过 → 后续节点推进”，并能查看消息和成果元数据。完成标准：前端类型检查、测试与构建通过；Mock 与真实 Host 的 Electron 验收覆盖状态、取消、版本冲突、切换隔离与窄屏；真实模型桌面闭环及用户人工验收通过，分别保留证据；消息、资源和依赖变化均不会自动启动 Agent；不以跨重启恢复、AutoRun 或资料搜索作为本阶段完成门槛 |

#### 交接与阶段边界

- F5.1 交付时正式入口使用单个真实会话，项目与多会话只在预览中使用 Mock；F5.2 已接入真实项目创建、列表与详情。实现分别见 [F5.1 开发记录](Desktop.md#devlog-f5-1-workspace) 与 [F5.2 开发记录](Desktop.md#devlog-f5-2-project-entry)。
- 后端 F9.9a–F9.9c 与 F9.10 的公共接口已交付，前端通过稳定 RPC 与 `frontend/shared/` 桥接消费；后端依赖交由 `backend-plan.md` 实施。需要新增或修改共享契约时先串行交接，不直接依赖后端私有 Store 或内部事件。
- 2026-10-17：F12.6 Session 上下文公共契约已获确认，设计记录见 [115](SessionContext.md#devlog-f12-6-public-context-contract)。前端交接范围限定为 Electron Bridge 的 desktop.session 查询 / 订阅 API、运行时校验、订阅取消与窗口销毁清理；不开发上下文 UI，也不改变 F5.4–F5.8 的状态。该跨端工作须在共享契约稳定后串行实施，不与后端 RPC / Host 改动并行写入。
- 2026-10-18：F12.6 Electron Bridge 已按上述范围串行交付（交由 `backend-plan.md` 实施并记录）：`window.desktop.session` 提供 getContext / getHistory / startContextFollow / cancelContextFollow / onContextEvent，IPC 与 preload 双层校验，订阅按 WebContents 隔离并在窗口销毁时清理；本机前端 typecheck、153 项测试、build 与 Electron 实际调用验收通过。前端正式页面尚未消费这些 API，上下文 UI 不在本 Step；F5.4–F5.8 状态不变。[PR #78](https://github.com/likeWind221/Navo/pull/78) head CI 通过并已合入 master（3bf5e10）。
- 本阶段不关闭或绕过已有后端持久化：Project、Roadmap、Mailbox 与 Resource 按公共接口返回的实际数据展示。F5.2 交付记录中的“Host 重启后项目清空”是当时的历史边界，后端 F10.1a 起已保留项目和工作目录绑定；相关旧空态文案在 F5.4 接入时同步校正。
- 后端 F10.1–F10.3 已完成（交由 `backend-plan.md` 实施，记录见 [93](ProjectRuntime.md#devlog-f10-2-session)、[94](ProjectRuntime.md#devlog-f10-3-interruption)）：Project 各类数据与普通 / Main / Node 会话在 Host 重启后恢复，原 Session 可通过既有回合接口续接且不重新执行工具；退出时未闭合的回合重启后记为失败、working Node 退回 idle，不自动续跑。这些交付没有新增公共 RPC，会话列表、历史查询契约与前端历史 / 中断记录展示另行规划，不改变当前下一步 F5.4。
- 2026-10-15 后端 F10.4a 完成信号与待确认已完成（交由 `backend-plan.md` 实施，记录见 [96](ProjectRuntime.md#devlog-f10-4a-done-signal)）。公共契约变化：`NodeStatusV1` 新增 `submitted`（Node 已交作业、等待确认），`NodeV1` 新增 `submission`（摘要、产物 Resource ID、逐条完成标准自查、未完成事项、提交时间）与 `pendingFeedback`（尚未被 Node 读取的返工意见），`NodeActionsV1` 新增 `rework`，`project.node.review.v1` 的 `action` 新增 `rework`（`reason` 即返工意见）。前端待接入：在 Roadmap / Node 视图展示“Node 认为已完成”与作业单，提供确认、返工（填写意见）与跳过入口，并显示未读返工意见；归属 F5.5–F5.6 的 Node 执行与人工确认相关步骤，后端完成不代表前端 UI 已验收。
- 2026-10-15 后端 F10.4b Main 复盘判定已完成生产实现与离线测试（交由 `backend-plan.md` 实施，2026-10-15 经用户决定免除真实模型验收并标记完成，记录见 [97](ProjectRuntime.md#devlog-f10-4b-main-review)）。公共契约变化：`project.turn.v1` 的目标新增 `{ kind: "review", nodeId }`（请 Main 复盘该节点，`text` 为给 Main 的一句话说明）；`NodeV1` 新增 `review`（最近一次复盘的结论、理由、复盘的回合与版本、时间，没有时为 `null`）、`reworkCount`（已返工次数，Main 返工上限 2 次）、`reviewPending`（最近一回合已结束且尚未复盘）；`NodeActionsV1` 新增 `review`。前端待接入：节点工作页的“请 Main 复盘”入口、复盘回合的流式展示（沿用现有回合事件）、结论与理由、返工次数与“待复盘”提示；复盘期间节点的其他操作会被后端禁用。后端完成不代表前端 UI 已验收。
- 2026-10-15 后端移除控制节点概念（交由 `backend-plan.md` 实施，BUG-010）：Roadmap 中每个节点都是工作节点，`NodeV1` 不再包含 `kind` 与 `controlPurpose`，携带这两个字段的数据会被公共校验拒绝。F5.5 不设计开始 / 结束 / 检查点等控制节点的展示样式，F5.6 的节点工作页对所有节点一致适用；前端当前未消费上述字段，无需迁移。
- 归档/重新打开等需要新增公共操作接口的项目管理、资源正文预览与文件管理、Verification、RAG 和独立多会话管理另行规划，不作为 F5.8 收尾条件。
- Main/Node 的每次 Agent 回合均由用户明确触发；节点解锁、消息到达、资源发布与上次回合结束都不会自动运行。当前运行期间的界面状态保留不等于已具备历史查询或重启恢复。
- F5.3–F5.8 规划已确认；F5.3 原型已获用户确认，正式 Electron 入口已接入，本地与代码 CI 已通过，PR #53 已 squash 合入 master（e271d5b），F5.4–F5.8 代码尚未交付。2026-10-26 目标模式已授权连续实施至前端 F11；各 Step 保留独立审查与验收，真实模型验收前报告预计耗时、预算与影响范围。


- 2026-10-18：后端 F12.7 长程验收已通过（交由 `backend-plan.md` 实施，见 [117](SessionContext.md#devlog-f12-7-acceptance)）：真实多次压缩、暂停交接 / 重启及两 Node / Main 完整完成。此项不新增 Electron 契约、不替代正式页面验收，前端当前下一步仍为 F5.4。

#### F13 项目资料库前端交接（产品设计已收口，UI 未开始）

2026-10-18 用户确认将项目内 Resource 集合升级为项目资料库，完整阶段目标与 F13.0–F13.6 状态以 [backend-plan.md](PlanningHistory.md#backend-plan) 为准，规划记录见 [124](ResourceRetrieval.md#devlog-f13-plan)。后端资料处理、权限、检索与 Agent 使用交由 `backend-plan.md` 实施；本节仅记录桌面消费目标与验收边界，不重复后端实现步骤。

| 状态 | 前端交接目标 | 功能与验收边界 |
|---|---|---|
| ⬜ | 资料库页面与导入反馈（对应 F13.1c、F13.2） | 用户资料导入、可信 User principal 与公共 RPC 由 F13.1c 提供后端能力；正式页面再提供资料库入口、路径导航、导入与新建文件夹；卡片标注创建者与处理状态，用户能整理资料、整目录导入、替换、确认后递归删除，并用系统默认应用打开查看副本；描述选填、无标签；部分导入成功保留，保存失败可重新选择文件提交，正文处理失败与重处理状态明确，取消及重启反馈清晰；权限以后端公共结果为准 |
| ⬜ | 搜索与资料定位（对应 F13.3） | 用户能输入问题或术语，默认搜索全项目或限定文件夹及后代；卡片显示名称、格式与相对路径，同一文件仅一张卡片，可加载更多及定位所在文件夹；处理未完成有提示，结果变化提示手动刷新且保留查询条件；不做正文预览、不显示无权资料；正式 Electron 页面验收与 Bridge 分别记录 |
| ⬜ | Agent 资料使用过程（对应 F13.4） | F13.4a 已提供统一动态上下文，F13.4c 提供权限内目录、检索及原文工具，不单独实现 Working Board；正式 Renderer 尚未验收。用户可查看 Agent 实际调用的资料工具及结果，明确资料不足、来源冲突和检索失败；不建设独立成果引用关联、来源版本追踪或变化通知 |
| ⬜ | 桌面完整任务验收（对应 F13.6） | 在正式页面完成资料导入、组织、搜索、Agent 按需使用、成果交付与 Main 审查；覆盖资料不足、权限隔离、检索失败、取消与重启恢复。F13.5 独立引用与来源追踪已取消，不作为验收前置条件；Bridge 实际调用不得代替 Renderer 交互或用户验收 |

- 2026-10-26 后端 F13.6 OpenRouter 最新复验：真实图谱、Main 规划、Node A / Main Review、定向共享和同库重开通过；Node B 来源声明与直接读取轨迹不一致，最终 Main Review 未执行，详见 [160](ResourceRetrieval.md#devlog-f13-6-openrouter-acceptance)。后端继续由 `backend-plan.md` 实施；本轮没有新增公共契约或正式 Renderer 验收，前端步骤状态和下一步不变。

- F13.0 产品规则、交接和六组验收场景已于 2026-10-19 经用户整体确认并收口，设计与新会话交接见 [125](ResourceRetrieval.md#devlog-f13-0-design)。F13.1c 提供用户资料补充与管理后端能力；F13.2b 已交付管理 RPC / Bridge。Agent 侧目录与检索工具不等于用户侧搜索页面；F13.5b 已取消。F13.6 需分别记录现有公共 Bridge 与正式 Renderer 的实际验收状态。契约须明确版本、运行时校验、错误和取消语义；Renderer 不直接依赖后端内部模块。
- F13.1b 后端正文提取与恢复已随 PR #87 合并至 master，见 [135](ResourceRetrieval.md#devlog-f13-1b-content)；内部正文状态与读取能力已实现，未提供重处理公共 RPC。F13.1c 用户导入与内部管理服务已实现，见 [137](ResourceRetrieval.md#devlog-f13-1c-user-intake)。F13.2a 目录浏览与资料整理后端能力已随 PR #89 合入，见 [139](ResourceRetrieval.md#devlog-f13-2a-library-organization)；F13.2b 已交付资料浏览、文件夹管理、资料更新 / 替换 / 删除、流式导入及状态跟随的版本化 RPC 与 `window.desktop.resource` Electron Bridge，并通过实际调用验收，见 [140](ResourceRetrieval.md#devlog-f13-2b-desktop-resource-management)。正式 Renderer 页面与交互仍未实施，前端当前下一步仍为 F5.4。2026-10-22 用户确认后端主线继续进入 F13.3a；不新增 F13.2c，F13.2 的 Renderer 页面独立登记在本计划，不阻塞后端检索开发。
- F5.4–F5.8 状态与顺序不变。F5.7 仍只承担消息记录和基础 Resource 元数据查看，不增加资料正文、搜索或管理范围；F13 项目资料库的信息面板与 F5.7 使用同一资料信息。
- 2026-10-24：F13.3d 内部混合与图局部检索已实现（交由 `backend-plan.md` 实施），本机 typecheck、17 项新增回归与完整 980 项通过，PR #93 代码 head CI 成功并已合入 master（0c86f7e），见 [147](ResourceRetrieval.md#devlog-f13-3d-retrieval)。该能力返回按资料归并的片段与有界关系来源路径，未新增搜索公共 RPC 或 Electron Bridge；正式 Renderer 搜索与资料定位仍未实施，不改变前端下一步 F5.4。
- Node 对话、成果与引用的正式 UI 验收依赖对应 F5 页面交付，不能把后端 F13 完成视为前端依赖已满足。F13.0 仅完成产品设计，后续 UI 实施顺序按已确认依赖推进。
- 首版限定项目内；不新增跨项目知识库、Session 历史召回、外部同步或复杂扫描件体验。任何资料变化不得隐式启动 Agent 回合。本次登记不授权开始或连续实施任何步骤。

### 4. 2026-10-26 能力审查与后续顺序

本节以当前源码为准，区分后端领域能力、公共 RPC、桌面 Bridge 和 Renderer 页面。已有测试与历史真实验收的范围以原记录为准，本轮没有重新运行模型或桌面验收。

| 用户能力 | 后端 / 公共交付 | 正式前端缺口 | 承接步骤 |
|---|---|---|---|
| 与 Main 确认目标并规划 | 项目回合与状态跟随 RPC 已有 | 项目 Bridge 只有列表、创建、详情与 AutoRun；缺项目回合、取消和 follow 接入，页面发送禁用 | F5.4 |
| 查看并推进 Roadmap | 快照含节点、依赖、版本与 actions，实时 follow 已有 | F5.5 / F5.6a 已补齐地图跟随与节点执行；节点验收和复盘仍缺 | F5.6b |
| 交作业、返工与复盘 | submitted、submission、pendingFeedback、review 及人工 review / Main review 回合已交付 | 缺桌面操作桥和作业、返工、复盘交互 | F5.6b |
| 查看项目消息和成果 | Mailbox 分页与 Resource 元数据 RPC 已有 | Bridge 未接查询；页面消息 / 资源按钮禁用 | F5.7 |
| 重启后查看和续接会话 | 后端会话恢复；已知 Session ID 可经 session Bridge 分页读取有效历史 | 没有历史加载；Node 公共快照只有 hasSession，没有既有 Session ID；历史结果不含完整 Turn 终态 | F6.1、F6.2；缺失部分交由 `backend-plan.md` 实施 |
| 理解上下文压力并主动压缩 | context 查询 / follow / history Bridge 与 `/compact` 已有 | 缺正式上下文展示与项目 Session 路由；普通会话命令入口已能转发命令，不能称 `/compact` 完全没有入口 | F6.3 |
| 导入、浏览和整理资料 | 管理 RPC、文件 / 目录选择、流式导入与状态跟随 Bridge 已有 | 缺正式页面；当前公开 ready 仅表示正文就绪，不能直接宣称向量 / 图谱检索已就绪 | F7.1、F7.2 |
| 拖拽、重处理与默认应用打开 | 查看副本、失败正文重处理与目标处理取消公共 RPC 已随 PR #108–110 交付；可信拖拽、桌面打开及对应 Bridge / Renderer 仍待 F7.3 | 后端此组公共交接已完成；桌面能力与真实页面消费仍未完成 | F7.3；后端依赖交由 `backend-plan.md` 实施 |
| 用户搜索与定位资料 | F14.3a/b 已交付用户元信息查询、当前索引状态和用户问题检索RPC，含目录后代、文件归并与稳定分页 | 正式Host显式图谱抽取配置已随PR #115交付；用户搜索Bridge与页面仍待交付 | F7.4；后端依赖交由 `backend-plan.md` 实施 |
| 查看 Agent 如何使用资料 | Main / Node 已可调用 list_resources、search_resources、fetch_resource，现有内容事件可展示结果 | 需先接真实项目会话，再核验资料过程、失败和不足信息；没有独立引用体系 | F7.5 |
| 开启自动推进并接管 | AutoRun start / pause / resume / get RPC 与 Bridge 已有 | 缺正式控件；get 是查询，project.follow 不含 AutoRun 状态，也不提供自动回合内容流 | F8.1–F8.3；持续观察所缺能力交由 `backend-plan.md` 实施 |

建议主顺序为 F5 人工执行闭环 → F6 恢复与上下文 → F7 资料库 → F8 自动推进。F7.1–F7.2 只依赖 F5.7 的项目辅助入口，可按用户优先级提前；F7.3–F7.4 的公共能力交接可提前准备，不阻塞 F5。每步单独启动与验收。

#### 前端 F6：历史、重启续接与上下文

| 状态 | 步骤 | 所有权与职责范围 | 功能目标与完成标准 |
|---|---|---|---|
| 🔄 | F6.1 已知会话的历史阅读 | 前端会话历史与内容展示 | 打开普通会话、Main 或已知身份的 Node 会话时，可阅读已保存的有效历史、工具结果和摘要检查点；支持分页与新消息合并，历史变化后重新载入，避免重复消息与旧游标混用。明确这是压缩后的有效历史，不承诺完整原始聊天档案；不新建或运行回合来读取历史。Main 和 Node 已初步接入，真实桌面复验和普通会话待完成，见 [196](BugInvestigations.md#bugfix-bug-047-main-history)、[199](BugInvestigations.md#bugfix-bug-049-node-history) |
| 🔄 | F6.2 项目跨重启续接 | 前端项目恢复与中断提示；后端依赖交由 `backend-plan.md` 实施 | 重开项目后能找到 Main / 已有 Node 的原会话，区分尚未建立会话与无法读取；能展示上次执行中断的可信状态，并由用户显式继续，不重放已执行工具。Node 会话定位与未建立 / 不可读取提示已初步接入，中断状态和真实重启验收待完成；不猜 Session ID、不读取数据库、不把 idle 当成已知中断原因。见 [199](BugInvestigations.md#bugfix-bug-049-node-history) |
| ⬜ | F6.3 上下文压力与主动压缩 | 前端上下文提示、会话命令与状态观察 | 用户能查看当前会话的上下文用量、测量依据、预算是否启用和压缩状态，并在正确的普通 / Main / Node 会话执行 `/compact`；区分压缩完成、无须压缩、失败、取消与中断。没有上下文容量时不虚构百分比；压缩后历史和游标保持一致，切换或关闭视图清理订阅；不扩入 `/model`、`/clear` 或完整命令中心 |

#### 前端 F7：正式项目资料库

以下步骤承接原 F13 前端交接目标，不新增后端 F13.2c，也不恢复已取消的 F13.5 引用体系。

| 状态 | 步骤 | 所有权与职责范围 | 功能目标与完成标准 |
|---|---|---|---|
| ✅ | F7.1 资料浏览与信息 | 前端资料库入口、目录与资料信息 | 用户能从项目进入资料库、浏览目录和文件卡片，在信息面板查看名称、类型、创建主体、相对路径、版本与现有正文状态；与 F5.7 共用资料信息语义。区分正文就绪、处理中、仅元数据与失败；空态、失败和项目切换可用；不做正文预览、标签或权限编辑 |
| ✅ | F7.2 导入与整理 | 前端资料操作、进度与确认交互 | 用户可选择多文件或目录导入，看到逐项成功 / 失败 / 取消，整理文件夹、名称、描述和位置，替换或删除资料；非空目录删除先确认，部分成功保留，版本冲突展示最新结果。明确导入采用当前接口的落库位置，将导入内容直接放入当前浏览的资料库文件夹并非已有能力；不自动补跑失败文件 |
| ⬜ | F7.3 查看副本、拖拽与失败重处理 | 前端桌面文件入口、资料异常处理；后端依赖交由 `backend-plan.md` 实施 | 用户能拖入文件、对正文失败资料显式重新处理，并用系统默认应用打开当前可用资料的查看副本；外部修改不自动回写，库内更新仍走替换。先补齐可信文件入口、权限内查看副本与重处理公共能力，再做 Renderer 验收；取消、删除与替换后的行为明确，不能由页面拼接内部资产路径 |
| ⬜ | F7.4 搜索与资料定位 | 前端搜索与结果导航；后端依赖交由 `backend-plan.md` 实施 | 用户可按问题或术语搜索全项目或文件夹及后代，按文件归并结果、加载更多并定位所在目录；无结果、未完成处理、检索不可用与请求失败可区分；资料变化时保留条件并提示手动刷新，无权标题和片段不可见。前置为用户搜索与分页、文件信息检索、索引可用状态及正式 Host 所需检索 / 图谱能力的公共交付，不能用 Agent 工具冒充用户接口 |
| ⬜ | F7.5 资料辅助任务的桌面闭环 | 前端 Agent 资料过程与 Electron 任务验收 | 在正式页面导入、整理、搜索资料，由 Main / Node 按需查阅并交付成果与复盘；实际资料工具结果、资料不足、来源冲突与检索失败可读。覆盖权限、取消、替换 / 删除、部分失败与重启；分别记录后端真实任务、Bridge、Renderer 和用户验收。沿用已有历史工具记录，不建设独立引用关联、来源版本追踪或资料变化唤醒 Agent |

#### 前端 F8：自动推进与人工接管

| 状态 | 步骤 | 所有权与职责范围 | 功能目标与完成标准 |
|---|---|---|---|
| ⬜ | F8.1 自动推进控制 | 前端项目运行控件与状态展示 | 用户在明确目标和路线下开启自动推进、请求暂停、从已暂停的项目状态恢复自动推进并查询状态（沿用现有语义，生成新的运行身份、计数和预算）；看到当前目标、回合计数和停止原因。先消费已有 Bridge，未有持续观察交付时明确提供刷新入口，不宣称状态实时；暂停请求被接受不等于当前回合已终止；与人工操作冲突显示后端结果，不重新提交回合 |
| ⬜ | F8.2 自动过程持续观察与求助处理 | 前端运行过程、会话与接管；后端依赖交由 `backend-plan.md` 实施 | 用户可持续看见自动运行到哪里、何时暂停及原因，并阅读自动 Main / Node 回合的实际内容，遇到求助后切到对应会话明确接管。前置为持续运行状态与自动回合内容的公共观察能力及已有 Node 会话定位；不把 project.follow 当作已有 AutoRun 状态流，不靠助手文案或高频查询推断实时进度 |
| ⬜ | F8.3 自动任务桌面验收 | 前端自动流程与 Electron 验收 | 正式页面完成多 Node 自动执行、Main 复盘、返工、暂停求助、人工处理与继续；覆盖取消、失败、切换项目和 Host 重启。重启不会自动执行，旧 AutoRun 是进程内运行记录，不能承诺重启后仍可 resume 同一 run；无现存运行时由用户重新开启。真实模型成本与范围另行授权，自动验收与用户验收分别记录 |

#### 后端交接与后续范围

- 本轮只登记依赖目标；Node 会话定位 / 中断结果、用户搜索 / 分页 / 索引状态、查看副本 / 正文重处理、正式 Host 图谱启用和自动过程观察交由 `backend-plan.md` 实施。具体后端步骤编号与公共契约在后端会话单独确认，不在本次前端规划中扩写后端实现。
- F13.6 尚未全部完成。后端验收基线见 [156](ResourceRetrieval.md#devlog-f13-6-backend-acceptance)，后端真实完整任务已通过（生成 22 次、Embedding 7 次全 200、两 Node 与最终 Review 完成），现场与记录见 [160](ResourceRetrieval.md#devlog-f13-6-openrouter-acceptance)；[PR #105](https://github.com/likeWind221/Navo/pull/105) 已 squash 合入 master（`9f3514e`），关闭状态以 [Bug 表](../Bugs.md) 为准。该验收不阻塞 F5 或已有资料管理接口的页面开发，但不得把资料辅助完整真实任务标记为前端 / Renderer 已完成；F13.6 仍待正式 Renderer 验收。本轮不重跑模型、不修改服务配置、不关闭 Bug。
- PR #106 暂缓的独立多会话、完整原始历史、登录 / 模型设置、项目归档 / 重新打开，纳入下节前端 F9–F11 的后续排期。用户于 2026-10-26 进一步明确取消正文预览、图谱浏览与独立引用管理，原前端 F12–F14 从排期删除，不保留其实施步骤或新增公共交付依赖。F5–F8 的范围不扩大，已有后端 GraphRAG、正文提取和工具记录继续按原计划使用。

### 5. 前端 F9–F11：后续桌面能力排期

规划基线为包含 PR #106 与 PR #105 的 master `0014096`。本节承接 PR #106，保留 F5–F8 的划分；前端 F9–F11 与后端同号阶段是不同的计划编号，引用时必须写明所属端。本轮仅完成规划，不将任何实施步骤标记为完成。规划依据、文件职责和取舍见 [164](Desktop.md#devlog-frontend-roadmap)。

#### 排期与阶段出口

采用依赖驱动排期，不把尚未交付的后端能力写成已有能力，也不承诺未经实施验证的固定工期。默认按下表推进；调整优先级时同时更新本节和当前下一步。前置条件未满足时，可以处理已获授权且不依赖它的步骤，不能用演示数据替代真实验收。

| 顺序 | 交付批次 | 用户获得的结果 | 必要前置条件 |
|---|---|---|---|
| 1 | 已规划的 F5.4–F5.8 | 在桌面手动完成项目规划、节点执行与验收复盘 | 已有项目 RPC 的桌面接入 |
| 2 | 已规划的 F6 | 能阅读有效历史、跨重启续接并理解上下文压力 | 已知会话接口；F6.2 所需身份与中断事实交接 |
| 3 | 已规划的 F7 | 能管理、搜索资料并用于完整项目任务 | 管理接口已有；文件交互与搜索公共交付补齐 |
| 4 | 已规划的 F8 | 能观察自动任务、暂停并接管 | 人工闭环、会话恢复与自动过程公共观察 |
| 5 | F9 多会话与原始历史 | 能管理独立聊天并回看完整的已保存执行记录 | F6；会话目录、管理与原始历史公共交付 |
| 6 | F10 设置、登录与模型选择 | 能在桌面连接账号并明确选择实际使用的模型 | 可信账号 / 配置交付；模型切换的生效边界 |
| 7 | F11 项目归档与重新打开 | 能整理长期项目，保留资料并恢复工作入口 | F6.2、F8；运行互斥与项目管理公共交付 |

F9 和 F10 没有相互的硬依赖，模型配置可按用户优先级在 F6 后提前；F11 可在 F6.2 与 F8 完成后提前。默认排期不自动授权并行开发或连续实施。新增规划共 14 个步骤，范围止于 F11 项目生命周期，不包含已取消的三项能力。

2026-10-27 执行调整：F5.4 的真实 Main 认证被 BUG-036 阻断，保留 Draft 与真实门禁。已核实 F7.1 只读资料浏览的资料 RPC / Bridge 前置齐备，不依赖 Main 对话或 F6 的会话恢复，因此按本节依赖规则先独立交付 F7.1。F5.5–F6 不提前勾选，F7.2–F7.5 保持原范围；必要后端交接与前端只读页面在各自独立分支实施，完整检查和合并串行进行。

#### 前端 F9：独立多会话与原始历史档案

目标是让普通聊天成为可管理的长期会话，并提供已保存执行记录的完整阅读。F6 的“当前模型有效历史”继续保留；原始历史是另一种阅读视角，不能把压缩摘要冒充原文。第一版只管理普通会话，Main / Node 保持由所属 Project 管理。

| 状态 | 步骤 | 所有权与职责范围 | 功能目标与完成标准 |
|---|---|---|---|
| ⬜ | F9.1 会话目录与独立入口 | 前端会话导航与身份；后端依赖交由 `backend-plan.md` 实施 | 用户能新建普通会话、浏览已保存会话并重新打开；普通聊天与项目 Main / Node 的归属可辨识。新建得到正式身份，打开已有会话不隐式新建或运行；列表支持后端认可的分页与排序，重启后仍能找到原会话；不从本地文件名猜身份 |
| ⬜ | F9.2 会话切换与整理 | 前端会话工作区与管理交互；后端依赖交由 `backend-plan.md` 实施 | 用户可重命名、归档和恢复普通会话，切换时草稿、滚动位置和当前请求归属正确；关闭标签只关闭视图，归档前活动回合需先由用户结束，不能把归档当作取消或删除。首版不建设同时运行多个普通回合的调度器，其他会话仍可阅读；默认不物理删除历史 |
| ⬜ | F9.3 完整原始执行历史 | 前端原始记录阅读；后端依赖交由 `backend-plan.md` 实施 | 用户可切换有效历史与原始记录，分页阅读已持久保存的用户消息、助手内容、工具往返、回合终态及压缩记录；压缩前内容仍可查阅，摘要标明覆盖范围，不与原消息重复拼成另一段对话。缺失或损坏明确提示；不补造未持久化的增量、不公开系统提示词、凭据或后端内部日志 |
| ⬜ | F9.4 历史查找与导出 | 前端历史检索、定位与用户导出；后端依赖交由 `backend-plan.md` 实施 | 用户能按会话标题和当前会话正文查找，跳转命中位置，并显式导出选定会话的可公开文字、工具记录和终态；搜索范围与分页明确，导出保留会话身份、时间及压缩标记，取消不宣称导出完成。首版不做跨项目语义召回、恢复导入或后台批量导出 |
| ⬜ | F9.5 多会话与历史桌面验收 | 前端测试与 Electron 验收 | 正式桌面完成新建两会话、交替对话、切换阅读、重命名、归档 / 恢复、压缩前后查找、导出和重启续接；项目会话不被普通会话管理误操作，无重复提交或工具重放。分页、缺失记录、取消和 Host 退出有可辨识结果 |

前置交付：会话目录与管理、可公开原始历史、完整回合状态和有界历史查询交由 `backend-plan.md` 实施。现有 `session.history.v1` 仅返回有效历史，不能据此完成 F9.3；前端不读取 SessionStore 或数据库。完整档案只覆盖真实保留的记录，不承诺还原已丢失数据。

#### 前端 F10：设置、账号登录与模型选择

目标是把已有可信模型接入做成可操作的桌面设置。首版使用应用级默认模型，不同时引入每项目 / 每 Node 的模型策略、自动模型路由或服务商故障切换。模型目录可见、账号已连接和真实生成可用是三个不同结果。

| 状态 | 步骤 | 所有权与职责范围 | 功能目标与完成标准 |
|---|---|---|---|
| ⬜ | F10.1 设置入口与当前配置 | 前端设置、连接与生效状态；后端依赖交由 `backend-plan.md` 实施 | 用户能打开设置，查看当前 Provider、模型、账号连接状态和配置生效范围；区分待保存、已保存、已生效和需要重新连接，不把开发环境变量当成完整设置页面。只展示可公开配置和凭据是否配置，不读取或回显既有密钥、令牌或内部认证文件 |
| ⬜ | F10.2 登录、取消与登出 | 前端账号连接与受信桌面授权入口；后端依赖交由 `backend-plan.md` 实施 | 用户能从桌面发起浏览器授权、取消等待、查看成功 / 失败 / 需重登状态和显式登出；浏览器打开或回调到达不等于登录成功。凭据由既有可信账号服务管理，Renderer 不接收令牌；登出区分本地完成与远端撤销未确认；活动请求和 AutoRun 的处理规则先交接，不能静默切换其他账号 |
| ⬜ | F10.3 可用模型与能力信息 | 前端模型目录与可选能力；后端依赖交由 `backend-plan.md` 实施 | 用户能为选定账号刷新可用模型并选择；目录失败、无模型和账号失效可区分，不硬编码订阅模型名单。只显示后端已确认支持的上下文与生成选项，未知容量不虚构；现有 Qwen 配置继续可用，生成模型与 Embedding 配置明确区分 |
| ⬜ | F10.4 模型切换与命令一致性 | 前端模型应用、会话提示与命令；后端依赖交由 `backend-plan.md` 实施 | 用户能保存并应用默认模型，界面明确何时生效及当前回合实际使用什么；首版只在无活动回合、压缩或 AutoRun 时显式应用，新回合使用已应用模型，既有历史不被改写。需要重启 Host 时先说明并由用户执行，不能为应用设置中断工作；`/model` 与设置使用同一语义。普通会话 `/clear` 定义为显式开启新会话并保留旧档案，依赖 F9；项目 Main / Node 不借该命令清空目标、历史或节点状态 |
| ⬜ | F10.5 配置与账号桌面验收 | 前端测试与 Electron 验收 | 完成登录 / 取消 / 登出、目录刷新、无效配置拒绝、忙时切换拒绝、空闲应用、重启后配置保持，以及选定模型的真实对话与工具往返；分别记录账号连接、目录可见、配置应用和真实推理证据。真实账号操作与推理按授权执行，不自动登录、登出或切换用户当前环境 |

前置交付：已有 M1 的账号与模型能力需要可信公共入口，应用配置的持久保存、生效与互斥语义交由 `backend-plan.md` 实施。首版不要求在 Renderer 输入或回显 API 密钥和模型服务地址，既有受信配置方式继续使用；新的凭据编辑产品另行设计。不通过拼接 shell 命令执行登录或修改环境变量。

#### 前端 F11：项目归档与重新打开

目标是管理长期项目的工作入口。关闭标签、归档项目和删除文件是不同操作；本阶段不提供物理删除 Project、资料或 Workspace，也不自动清理用户目录。

| 状态 | 步骤 | 所有权与职责范围 | 功能目标与完成标准 |
|---|---|---|---|
| ⬜ | F11.1 项目查找与归档视图 | 前端项目目录与状态筛选 | 用户可按名称查找项目，在进行中与已归档列表间切换，并看到目标、工作目录和状态；过滤不改变项目数据，关闭标签不归档，原项目入口与列表空态保持一致；公共列表范围或分页不足时先交接，不制造前端独立状态源 |
| ⬜ | F11.2 显式归档项目 | 前端项目操作与运行冲突；后端依赖交由 `backend-plan.md` 实施 | 用户确认归档范围后，将空闲项目归档并保留 Roadmap、会话、消息、资料和工作目录；活动回合、压缩或 AutoRun 存在时不直接归档，先由用户结束或暂停并确认已空闲。状态版本冲突后展示最新事实，不自动重提；归档后保留阅读入口并阻止新的执行和资料修改 |
| ⬜ | F11.3 重新打开与续接 | 前端归档项目恢复；后端依赖交由 `backend-plan.md` 实施 | 用户显式重新打开原项目，恢复同一身份、目录绑定、历史与资料入口；工作目录不可用与项目记录不可用分别提示。恢复后不自动运行 Main / Node 或 AutoRun，不创建替代项目，不悄悄重新绑定目录；由用户决定下一次执行 |
| ⬜ | F11.4 项目生命周期桌面验收 | 前端测试与 Electron 验收 | 验证归档、只读查看、重启、重新打开和续接原任务；覆盖活动执行冲突、陈旧版本与工作目录缺失。项目内容不因导航或归档而消失，未执行的目录迁移或删除不被宣称完成 |

前置交付：Project 已有归档 / 重开领域事件，但当前 RPC 没有对应操作；权限、版本条件、归档只读边界和运行互斥交由 `backend-plan.md` 实施。归档只读规则不能仅靠页面隐藏按钮保证。

### 6. 后续实施与目标模式交接

- 2026-10-26 用户开启目标模式，明确授权从 F5.4 连续完成至前端 F11，由主编排 Agent 负责计划、审查和验收，各阶段代码交由子 Agent 开发，允许真实验收，保持统一视觉与完整功能链路。此前规划见 [164](Desktop.md#devlog-frontend-roadmap)。取消的正文预览、图谱浏览、独立引用管理不恢复。用户随后明确授权将完成 F6–F11 直接需要的后端交接纳入本目标，由独立后端子 Agent 实施与验收，遵守前后端所有权和共享契约串行规则。
- 后续目标模式仍从最新 master 的 F5.4 开始。用户若明确授权连续完成某个范围，可在该范围内按依赖推进，不再逐步重复索取启动确认；每步仍保留独立分支 / PR、本地验证、当前 head CI、开发记录、计划状态和代码导读。计划覆盖范围不等于开发授权范围。
- 新后端依赖先交接功能目标及版本、校验、错误、取消和兼容语义。只有前端开发授权时，不代写后端生产代码或扩大工具权限；允许使用已有 Mock 做开发，但依赖未落地前保持相应真实验收未完成。另获跨端授权时再串行落实所属计划。
- 验收分开记录：离线场景、真实 Host / Bridge、正式 Renderer、真实模型和用户人工验收。类型检查、构建或 Bridge 通过不能代替页面完成；等候用户人工验收的步骤不得自行标为全部完成。
- 模型 / GPU / 机时验收开始前按会话规则说明预计耗时、调用或资源预算、影响范围和停止条件，取得相应授权后执行；长任务等待退出，不用反复查询替代完成。新失败先留存证据并登记，不自动增加实验或绕过 CI。
- F9–F11 的阶段验收还应覆盖键盘操作、中文输入法、长内容、窄屏、视图切换、迟到事件与关闭清理；只为实际改动和具体风险补检查，不新增无关测试或通用框架。
- 整体出口为：用户能管理会话与项目、显式配置模型，并通过资料库搜索和系统默认应用使用资料，且既有手动和自动任务闭环仍可使用。跨设备同步、多人协作、跨项目知识库、OCR、多媒体处理、完整文献管理、安装发布与自动更新不因本轮排期自动加入目标。

### 7. 当时的实施顺序

F11.3 后端公共契约的前端独立验收已通过：前端 typecheck/test/build、Electron bridge 实际调用和代码 head CI 均通过（收口提交仍执行当前 head CI 门禁），记录见 [108](Automation.md#devlog-f11-3-desktop-acceptance)，[BUG-013](BugInvestigations.md#bugfix-bug-013-autorun-desktop) 已关闭。此次只验收 Electron bridge 的启动、查询、暂停、恢复和状态返回，不新增正式页面 AutoRun 控件，也不推进 F5.4–F5.8；阶段状态以 [backend-plan.md](PlanningHistory.md#backend-plan) 为准。

**当前待补齐 F5.6b 的完整验收与收口证据。** 主线 `200f863` 已包含节点验收、Main 复盘和会话恢复代码，F5.6a 的验证记录见下文。 F5.5 已于 2026-11-17 同步新版 CI 主线后完成收口：提交 e8ba924 的 [CI 44055348623](https://github.com/likeWind221/Navo/actions/runs/44055348623) 通过，记录见 [191](Desktop.md#devlog-f5-5-prototype)。F5.6a 本机前端 typecheck、192 项测试、构建、节点受控 Electron QA 与 F5.4 受控回归通过，见 [193](Desktop.md#devlog-f5-6a-node)；后端 Node 24 完整 1166 项通过。BUG-040/041/042 保持未关闭，新策略不代表根因修复，见 [192](BugInvestigations.md#bugfix-bug-040-041-ci-timeouts)。F5.4 已于 2026-11-17 使用 DeepSeek 完成正式 Electron 验收，见 [190](Desktop.md#devlog-f5-4-deepseek)。BUG-036 和 BUG-038 继续保留，本轮不重新调用真实模型。

F7.1 与 F7.2 已完成，F7.3 仍可独立排期。F5.6a 已收口，F5.6b 已合入并待验收记录核对。F5.6 保留节点执行与验收复盘两项拆分，F6–F11 沿用既有计划与依赖。

后端 F13 的资料管理、内部检索与 Agent 按需资料工具已有交付，PR #105 已合入且后端完整真实任务通过；F13.6 父项仍待正式 Renderer 验收，原 Qwen 端点未因此恢复。用户搜索等缺少公共能力的目标按第 4–5 节交接，状态由 [后端计划](PlanningHistory.md#backend-plan) 维护，不替代前端 F5.4 的实施顺序。

- 已完成：F0–F4 全部收口并通过用户验收（F4 收尾见 [54](Desktop.md#devlog-tool-result-rows)，实现汇总见 [52](Desktop.md#devlog-f4-4-text-process)）；F5.1 工作区布局与导航、F5.2 真实项目入口（[75](Desktop.md#devlog-f5-2-project-entry)）、F5.3 Project 工作区布局（[90](Desktop.md#devlog-f5-3-workspace)，PR #53）。
- 可用后端接口：`project.list.v1` / `project.create.v1` / `project.get.v1`、Mailbox 与 Resource 查询、`project.turn.v1`（含 review 目标）、`project.node.review.v1`（含 rework）和 `project.follow.v1`；回合复用既有 v2 内容事件，cancel 帧只取消目标回合，follow 使用完整基线与整份替换帧。具体后端交付状态以 [backend-plan.md](PlanningHistory.md#backend-plan) 为准，后端完成不代表前端 UI 已验收。
- 待前端接入的后端交付：F9.10 目标确认（F5.4）、F10.4a 完成信号与待确认、F10.4b Main 复盘、控制节点移除（F5.5–F5.6），见第 3 节 F5“交接与阶段边界”。BUG-010 的 F5.4 Electron 真实验收也在 F5.4 中完成，见 [Bug 跟踪表](../Bugs.md)。
- `/compact` 正式上下文体验归入 F6.3，有效历史与项目恢复归入 F6.1–F6.2；独立多会话和原始档案归入 F9，登录 / 模型选择及 `/model`、普通会话 `/clear` 归入 F10。F11 接续项目归档与重新打开；F9–F11 全部保持未开始，正文预览、图谱浏览和独立引用管理已取消。

### 8. 工程维护记录

- 源码目录整理：已按 [目录整理方案](Engineering.md#structure-plan) 完成单词文件命名、子模块目录归位与测试／脚本引用迁移，详见 [实施记录](Engineering.md#devlog-structure)。RPC 传输实现位于 `rpc/stream/`，桌面共享契约位于 `frontend/shared/`；该重构未推进功能步骤。
- 工具列表配置诊断见 [53](Desktop.md#devlog-message-demo-tool-audit)；Navo 品牌迁移见 [49](Engineering.md#devlog-navo-brand-migration)。

- ✅ 2026-10-26 前端视觉维护：统一导航、对话、项目页和输入控件的排版与状态反馈；用户可旋转、缩放和平移自然卡通风格的三维沙盘，通过圈点切换现有预览会话。自动桌面与离线检查通过，未进行本轮新的用户视觉验收；不改变 F5.4 及后续功能状态，详见 [90 的本轮记录](Desktop.md#devlog-f5-3-workspace)。

- ✅ 2026-10-26 地图视觉维护续篇：每个节点对应一座由六边形地块拼成的浮空岛；节点增删会更新岛屿、航线与取景，旧岛位置和地形保持稳定，现有快照可直接显示。预览中的增删、清空与恢复已验证；没有新增实时状态订阅，不代表 F5.5 完整验收，F5.4 仍为下一正式功能步骤，详见 [90 的空岛记录](Desktop.md#devlog-f5-3-workspace)。

- 2026-10-26 后端 F14.1 会话恢复公共交接已随 [PR #107](https://github.com/likeWind221/Navo/pull/107) 合入：提供项目 Main / Node 原 Session 身份、最近已结束回合和可信中断原因，严格区分未建立 / 可读 / 不可读；本机完整 1065 项与正式 Host 零推理重启查询通过，见 [165](BackendIntegration.md#devlog-f14-1-session-recovery)。交由 `backend-plan.md` 实施的此依赖已交付；F6.2 Bridge 与正式页面尚未消费，前端状态不提前完成。

- 2026-10-26 后端 F14.2a 当前资料查看副本已随 [PR #108](https://github.com/likeWind221/Navo/pull/108) 合入，见 [166](BackendIntegration.md#devlog-f14-2a-view)：当前版本的权限内独立副本可由可信主进程消费，原件不受外部编辑影响；交由 `backend-plan.md` 实施的此项依赖已交付。F7.3 的 Electron 默认应用打开、Renderer 结果与取消仍未接入，正文重处理另待 F14.2b/c，前端状态不提前完成。

- 当前目标执行进度：F5.4 子 Agent 已交付 Main 回合 / follow 桥接及当前运行期间的项目会话所有者，主编排已审查并要求修正关闭重开、早到事件和 StrictMode 生命周期问题；窄屏 2px 面板定位已修复，受控宽/窄屏实际鼠标与StrictMode验收通过；正式 Host 真实验收在凭据刷新时 AUTH / HTTP 403 失败，见 [BUG-036](BugInvestigations.md#bugfix-bug-036-auth)。真实门禁未通过，不能标记完成；F5.5–F11 仍待实施。

- 2026-10-27 后端 F14.2b 失败正文显式重处理已随 [PR #109](https://github.com/likeWind221/Navo/pull/109) 合入，见 [167](BackendIntegration.md#devlog-f14-2b-content)：按当前版本接受 failed 资料重新排队，accepted / pending 与最终正文结果分开；交由 `backend-plan.md` 实施的此依赖已交付。F7.3 页面与按钮尚未消费，目标处理取消仍待 F14.2c，不标记前端完成。

- 2026-10-27 后端 F14.2c 定向正文取消已随 [PR #110](https://github.com/likeWind221/Navo/pull/110) 合入，见 [171](BackendIntegration.md#devlog-f14-2c-cancel)：当前版本 / 代次匹配才请求取消，requested 与最终 failed/cancelled 分开。至此查看副本、失败重处理和定向取消 Root 公共能力已交付（交由 `backend-plan.md` 实施）；F7.3 的 Bridge、可信拖拽、默认应用打开及页面消费未完成。当前 F5.4 保留为 [Draft PR #111](https://github.com/likeWind221/Navo/pull/111)，受控与离线验收通过，BUG-036 真实认证门禁未通过；用户已明确授权本次带已知缺口合并，F5.4 状态仍保持 🔄。

- BUG-037 独立主线复现并完成最小窄屏定位修复：窗口外宽547px / Renderer531px时会话面板由2px恢复为350px，原生鼠标交互、前端165项、根1080项与当前 head CI 均通过，PR #112已合入（ec14333），见 [169](BugInvestigations.md#bugfix-bug-037-panel)。此项恢复已有F5.3布局，不接入F5.4 Main新回合，不替代BUG-036真实认证门禁。

- 2026-10-27 后端 F14.3a 已随 [PR #113](https://github.com/likeWind221/Navo/pull/113) 合入（11984aa），见 [172](BackendIntegration.md#devlog-f14-3a-query)：用户可按名称/描述及目录后代查找资料，稳定分页、识别变化并查看当前兼容索引状态；本机1089项、正式Host零推理与重启检查、当前head CI通过。交由 `backend-plan.md` 实施的此部分已交付；F7.4 的语义搜索、Bridge和正式页面未完成，前端步骤不提前勾选。

- F5.4 Draft PR #111 最新 head b3ab928 已删除未使用的独立follow取消通道，统一沿用已接入的operation取消；类型检查、前端176项、构建与CI 40368700048通过。2026-10-27 用户明确允许在 BUG-036 未修复、真实 Main 未验收的情况下直接合并 #111；合并前同步 master 并解决 App / Detail / Workspace 冲突，前端 typecheck、184 项、构建与受控 QA 通过，真实 Main 未运行且未等待 PR 当前 head CI 完成。已 squash 合入 `c8586fa`，见 [179](Desktop.md#devlog-f5-4-main)。F5.4 保持 🔄，BUG-036 未勾选，本次授权不自动开始 F5.5。

- 2026-10-27 后端F14.3b已随 [PR #114](https://github.com/likeWind221/Navo/pull/114) 合入（02a9951），见 [173](BackendIntegration.md#devlog-f14-3b-search)：用户问题检索按文件归并、提供片段与位置、翻页不重复Embedding，变化与过期可辨识；本机1104项、正式Host受控及已有持久图谱读取、当前head CI通过。交由 `backend-plan.md` 实施的此依赖已交付；F7.4的Bridge/页面与c正式Host显式图谱抽取配置尚未完成。

- 2026-10-27 后端F14.3c已完成本机1112项和正式Host受控配置/恢复验收，PR #115当前head CI通过并已合入784246a，见 [174](BackendIntegration.md#devlog-f14-3c-graph-host)。此交接由backend-plan.md实施；F7.4 Bridge和正式搜索页面尚未交付，取消的图谱浏览、正文预览及独立引用不恢复。

- F14.4接续实施自动运行持续观察（交由backend-plan.md实施）。核对既有AutoRun语义：resume从暂停项目状态创建新的runId并重置该次运行预算，沿用项目/路线/会话，不恢复旧run身份；暂停请求不立即终止当前回合，观察订阅不启动任务，旧运行不跨Host重启恢复。F8.1文案同步该事实，不在观察交接中修改运行算法。

- F7.1 已完成正式资料库界面、受控宽窄屏及正式 Electron/Host 验收，前端170项和构建通过，见 [175](Desktop.md#devlog-f7-1-library)。PR #116 head 45177a3的CI 40384020305通过，已squash合入d8b70c4；F7.1收口，接续F7.2导入整理。F5.4保持AUTH403真实门禁。

- F14.4已完成自动运行持续观察生产交接和本机1118项、正式Host受控验收，PR #117当前head CI通过并已合入12ffa7a，见 [176](BackendIntegration.md#devlog-f14-4-observation)。交由backend-plan.md实施；提供当前基线及自动Main/Node公开回合，不补发订阅前增量，取消观察不停止运行。F8 Bridge与页面尚未交付。

F7.2 已完成前端类型检查、173 项测试、构建、受控 Electron QA 与正式 Electron + 正式 Host 零推理 QA，见 [178](Desktop.md#devlog-f7-2-operations)。受控选择器返回真实文件路径后，导入、文件夹创建 / 移动、编辑冲突、资料移动与递归删除均走真实 Bridge；[PR #119](https://github.com/likeWind221/Navo/pull/119) head `9d0d17d` 的 CI `40444803829` 通过（两次超时重跑后），已 squash 合入 `730b253`。F5.4 仍受 BUG-036 真实认证门禁阻断，不因本步骤完成自动开始 F5.5；下一步可独立进入 F7.3，F7.2 不提前实现 F7.3 / F7.4。

- 2026-11-17 F5.4 验收调整：按用户要求改用 DeepSeek；每项目用户回合及模型步骤各自独立计数、额度 100，不新增模型身份记录。前端检查、受控与串行真实 Electron 两项目场景通过，后端完整 1166 项通过；PR #125 代码 head 72a9bca 的 CI 44009549265 通过，F5.4 收口为 ✅；订阅 BUG-036 独立保留。见 [190](Desktop.md#devlog-f5-4-deepseek)。

- 2026-11-17 F5.5 按用户要求先制作独立网页原型，未接正式入口；六状态、依赖、节点详情和变化场景已提供预览；用户确认后已接入正式快照并删除本次原型五个文件。前端完整187项与正式组件/既有F5.4受控Electron验收通过，后端完整1166项通过；PR #126 代码head f076683的CI 44037466017复跑通过，后续文档head CI失败，F5.5恢复🔄；BUG-040/041/042均为仅排查状态，PR未合并，见 [191](Desktop.md#devlog-f5-5-prototype)。

- 2026-11-17 F5.5 同步新版 CI 后完成本机后端1166项、前端187项与两项受控Electron复验，head e8ba924 的 CI 44055348623 通过；F5.5登记完成，最终文档head仍须CI通过后合并。三项超时Bug独立保留；当时下一步F5.6a随后完成，见 [191](Desktop.md#devlog-f5-5-prototype) 与 [193](Desktop.md#devlog-f5-6a-node)。

- 2026-11-17 F5.6a 完成 Node 对话与执行：按目标隔离会话、草稿、请求与终态，只按 `actions.run` 开放输入，节点状态随 follow 更新；受控 Electron 覆盖 Main 规划、切换、取消、锁定输入、无隐式回合与 547px 布局，前端 192 项、后端完整 1166 项通过。F5.6b 尚未开始，见 [193](Desktop.md#devlog-f5-6a-node)。
