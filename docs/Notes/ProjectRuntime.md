# 项目运行、路线与执行

[文档入口](../README.md) · [当前待办](../Plan.md)

- [Phase 9 设计记录：Project-Oriented Multi-Agent Roadmap Runtime](#devlog-phase-9-project-runtime-design)
- [F9.1–F9.2：Project 与通用 Node 领域](#devlog-project-node-domain)
- [内存路线图与数据库持久化阶段划分](#devlog-persistence-plan)
- [58：F9.3 In-Memory Roadmap](#devlog-f9.3-roadmap)
- [59：F9.4 Agent Profile 与 Binding](#devlog-f9.4-agent-profile-binding)
- [61：F9.5 Main Agent Planning](#devlog-f9.5-main-agent-planning)
- [62：F9.6 Project Workspace 与 Resource Handoff](#devlog-f9.6-workspace-resource-handoff)
- [63：F9.7a ProjectRuntime Core](#devlog-f9.7a-project-runtime-core)
- [64：F9.7b Main / Node 人工执行控制](#devlog-f9.7b-human-control)
- [65：F9.7c 异常恢复与执行收口](#devlog-f9.7c-runtime-recovery)
- [66：F9.8 长程 Core 集成验收](#devlog-f9.8-longterm-acceptance)
- [70：Resource 访问级别 project 更名为 public](#devlog-resource-access-rename)
- [71：F9.9a 项目查询与创建](#devlog-f9.9a-project-query)
- [72：F9.9b Human 操作入口](#devlog-f9.9b-human-control)
- [73：F9.9c 变化跟随](#devlog-f9.9c-project-follow)
- [74：F9.10 项目目标确认与规划前置](#devlog-f9.10-goal-confirm)
- [78：F10.0 持久化与验证设计收口](#devlog-f10-0-design)
- [79：F10.1a 项目与工作目录持久保存](#devlog-f10-1a-project-persist)
- [81：F10.1b 节点与 Roadmap 持久保存](#devlog-f10-1b-roadmap-persist)
- [82：F10.1c 消息与资源登记持久保存](#devlog-f10-1c-mailbox-resource-persist)
- [F10.1d：损坏隔离与整体重启验收](#devlog-f10-1d-recovery-isolation)
- [93：F10.2 会话与执行记录恢复（含 F10.2a 普通会话）](#devlog-f10-2-session)
- [94：F10.3 中断处理](#devlog-f10-3-interruption)
- [F10.4a 完成信号与待确认](#devlog-f10-4a-done-signal)
- [F10.4b Main 核查节点成果与计划调整](#devlog-f10-4b-main-review)
- [F10.5 F10 长程集成验收](#devlog-f10-5-rework-loop)

<a name="devlog-phase-9-project-runtime-design"></a>

## Phase 9 设计记录：Project-Oriented Multi-Agent Roadmap Runtime

> 本文记录 Phase 9 开发前的架构收口。它解释当前设计为什么从“Roadmap + Scheduler + Coordinator”调整为“Project + Main Agent + Roadmap Board + isolated Node Agent”，以及现有 Node 包在新架构中的位置。本文只记录设计，不代表对应代码已经实现。

### 1. 背景：上一版抽象为什么不够

最初的 Phase 9 草案把主流程理解为：

```text
Goal
  -> Roadmap
  -> Scheduler
  -> Coordinator
  -> AgentRuntime
```

这更像一个长期 Workflow Engine：Roadmap 主要回答“下一项 Task 是什么”，Scheduler 和 Coordinator 成为系统中心。但 Navo 的目标产品不是把一组 Task 在后台依次跑完，而是让用户长期进入一个 Project Workspace，持续看到、干预和理解整个项目的推进状态。

新的产品要求是：

1. 一个 Project 有一个长期负责全局目标和路线的 Main Agent；
2. Roadmap 是长期存在、可视化的项目地图/看板，是用户与 Agent 共同看到的权威状态；
3. 每个 Roadmap Node 是独立工作单元，由自己的 Node Agent 和持续 Session 推进；
4. Node Agent 之间严格隔离，不能直接通信；
5. Node 可以向 Main Agent 报告完成、阻塞、缺口和协调请求；
6. Main Agent 可以修改 Roadmap、创建或调整 Node，并向 Node 下发新的指令；
7. 所有 Agent 角色复用同一个通用 AgentRuntime。

因此 Phase 9 的中心从“任务调度器”改为“长期 Project 治理”。

### 2. 最终架构方向

```text
                             Project
                                |
             +------------------+------------------+
             |                  |                  |
             v                  v                  v
            Goal          Roadmap Board       Main Binding
                               |                  |
                               |             Main Profile
                               |                  |
                               |             Main Session
                               |                  |
                               |                  v
                               |             AgentRuntime
                               |                  |
                               |          planning / directive
                               |                  |
             +-----------------+------------------+
             |                 |                  |
             v                 v                  v
           Node A            Node B             Node C
             |                 |                  |
       Node Binding       Node Binding        Node Binding
             |                 |                  |
       Node Profile       Node Profile        Node Profile
             |                 |                  |
       Node Session       Node Session        Node Session
             |                 |                  |
             +-----------------+------------------+
                               |
                          AgentRuntime

Node A --------------X--------------> Node B
Node A ---- report ---> Main Agent ---> directive ----> Node B
```

这里有两个重要事实：

- `AgentRuntime` 是共享执行内核，不区分 Main / Node；
- Project / Roadmap 的长期状态不属于 AgentRuntime，也不等同于任何 Session。

### 3. 生命周期分层

Phase 9 以后需要明确区分四个生命周期：

```text
Project lifetime
-------------------------------------------------------->

Main Session
-------------------------------------------------------->

Node A Session
        -------------------------->

Node B Session
                 ------------------------------>

Agent Turn
        -->   -->        -->     -->       -->
```

#### Project

最长生命周期。保存长期 Goal、Roadmap、项目级事件和 Main / Node 的归属关系。关闭应用再打开后，项目语义上仍应可以恢复。

#### Roadmap / Node

Roadmap 是 Project 的持续计划和进度状态；Node 是 Roadmap 中可独立推进的工作单元。Node 的生命周期通常跨多个 Turn，必要时跨多次应用启动。

#### Session

Session 只承担某个 Agent 的连续模型上下文和执行日志。Main Agent 有自己的 Main Session，每个 Node Agent 有自己的 Node Session。Session 不是 Roadmap Store。

#### Turn

AgentRuntime 的最小执行单位。一次 Turn 可以调用多步模型和工具，但不承担 Project 外循环。

### 4. 为什么只保留一个 AgentRuntime

现有 `AgentRuntime` 已经有合适的抽象：调用者提供 Session、system prompt、模型和工具白名单，Runtime 负责模型 -> 工具 -> 模型闭环、Turn/Step 生命周期、重试、取消和事件记录。

因此 Main Agent 与 Node Agent 不需要两套执行类：

```text
Main Agent
= AgentRuntime
+ MainProfile
+ ProjectBinding
+ MainSession

Node Agent
= AgentRuntime
+ NodeProfile
+ NodeBinding
+ NodeSession
```

以后 Coding、Research、Writing 等 Node 工作方式也应优先继续表达为不同 Profile 或领域适配，而不是继续增加 `CodingAgentRuntime`、`ResearchAgentRuntime` 等平行 Runtime。

#### AgentRuntime 的长期边界

AgentRuntime 应保持不知道以下概念：

- Project；
- Roadmap；
- Main Agent / Node Agent 角色；
- Research / Coding / Learning 领域；
- Node 之间的依赖和通信。

它只执行被调用者已经准备好的一个 Agent Turn。

### 5. Profile、Binding 与授权是三层不同概念

只靠 Prompt 写“你是 NodeAgent，不允许访问其他 Node”不是可靠隔离。Phase 9 以后把角色能力拆成三层：

```text
AgentProfile
    |
    | model-visible role + tool names
    v
AgentRuntime
    |
    | trusted execution context
    v
AgentBinding
    |
    | actual project/node/session ownership
    v
Store / Tool authorization
```

#### Profile

告诉模型当前角色、当前上下文、工作方式和可见工具。例如 Main Profile 可以看到 Roadmap 管理工具；Node Profile 可以看到搜索、文件和 `report_to_main`。

#### Binding

可信运行时事实，描述当前 Session 实际属于哪个 Project，若是 Node Session 则还属于哪个 Node。Binding 不由模型自由提交。

#### Store / Tool authorization

最终写入前再次依据 Binding 校验作用域。即使模型伪造参数，也不能修改其他 Node 或获得 Project 管理权限。

当前 Node 内容工具已经体现了这种思路：模型调用工具时不选择任意 NodeId，而是使用 Runtime 注入的 SessionId 反查所属 Node。Phase 9 应延续并泛化这一模式。

### 6. Main Agent 与 ProjectRuntime 的职责分离

两者容易被混淆，需要在 Phase 9 明确区分。

#### Main Agent：负责决策

Main Agent 是 Project 的全局认知和决策角色，负责：

- 理解长期 Goal；
- 规划初始 Roadmap；
- 根据项目进度决定下一步；
- 处理 Node 报告和阻塞；
- 提议新增、跳过、替换、重排 Node；
- 向指定 Node 下发协调指令；
- 在未来 Verification 失败时进行 Replanning。

这些属于模型决策，不应由普通确定性 Scheduler 代替。

#### ProjectRuntime：负责可信执行

ProjectRuntime 不“思考项目应该怎么做”，只负责把合法决策可靠落实，例如：

- 管理 Project 生命周期；
- 取得当前 Roadmap / Project 快照；
- 根据已提交关系派生 Node eligibility；
- 启动或停止被允许的 Node 执行；
- 路由 Main / Node 消息；
- 保证同一 Node 的执行约束和跨 Node 并行边界；
- 校验并提交 Roadmap Mutation；
- 处理取消、失败、恢复和资源清理。

可以把二者理解为：

```text
Main Agent:     what should happen?
ProjectRuntime: may it happen, and how is it committed safely?
```

### 7. Roadmap 是项目事实，不是一次规划结果

Roadmap 的后端定义应服务于长期 Project，而不是服务于一次 LLM 调用。

```text
Roadmap
  +-- Node references
  +-- Relations
  +-- Node progress / lifecycle facts
  +-- Version
  +-- Mutation history
  +-- Mutation reason
  +-- derived eligibility
```

用户最终看到的是 Roadmap 的稳定 Projection：

```text
Roadmap facts
    +
Node execution state
    +
future Verification state
    |
    v
Project Board Projection
    |
    v
visual board / game map
```

UI 的空间坐标、动画和具体布局不进入 Phase 9 Core 事实模型；Core 可以后续提供必要的 group / phase / display hint，但不能让视觉布局决定执行语义。

### 8. Roadmap 不是严格 DAG

Navo PRD 已明确 Roadmap 需要表达不同关系：

```text
hard dependency   A -> B
soft order        A ~> B
parallel          A -> B
                  A -> C
skippable         A ------> C
replaceable       B -> B'
dynamic insert    A -> X -> B
```

因此不能让所有关系都落成“有向边 + 拓扑排序”。

Phase 9 的建议不变量是：

- hard dependency 决定是否具备执行资格；
- hard dependency 子图应避免形成不可满足循环，否则 Project 会永久无可执行节点；
- soft order 只影响 Main Agent / Board 的推荐顺序，不作为硬阻塞；
- parallel 是多个 Node 同时满足资格后的允许执行形态，不必额外伪造成一种依赖边；
- skip / replace / insert 是 Roadmap Mutation 语义，需要留下版本和原因；
- `ready` / `eligible` 优先作为当前 Roadmap Snapshot 的派生结论，而不是独立可漂移的事实字段。

因此 Phase 9 不再单独以 `Scheduler` 为一级核心模块。若实现中需要纯函数计算 eligibility，它只是 Roadmap / ProjectRuntime 的确定性能力。

### 9. Main Agent 提议不等于 Roadmap 已修改

LLM 输出必须与可信领域提交分开：

```text
Main Agent
   |
   v
Mutation Proposal
(baseVersion = N)
   |
   v
Deterministic validation
   |             |
 invalid       valid
   |             |
 reject          v
             commit N+1
                 |
                 v
          Roadmap Event / Snapshot
```

未来 insert / skip / replace / reorder 等操作至少需要检查：

- Proposal 针对的 Roadmap 版本是否仍是当前版本；
- 被引用 Node 是否存在且属于当前 Project；
- 关系是否符合 Roadmap 不变量；
- 变更是否越过角色权限；
- Mutation 是否留下可追溯原因。

这保证 Main Agent 负责智能决策，但最终 Project 状态仍然确定、可重放、可测试。

### 10. Project Mailbox：唯一跨 Agent 协调通道

Node Agent 之间不能直接通信。必须形成明确拓扑：

```text
Node A ----X----> Node B
Node B ----X----> Node C

Node A ---> Project Mailbox ---> Main Agent
Main Agent ---> Project Mailbox / Directive ---> Node B
```

#### Node -> Main

Node 可以报告：

- progress / completion；
- blocked；
- missing context；
- request coordination；
- proposed roadmap gap；
- execution failure summary。

`report_to_main` 不应在工具内部同步调用 Main Agent。正确生命周期是：

```text
Node Turn
   |
   v
commit Report Event
   |
   v
Node Turn ends
   |
   v
Project Inbox has pending report
   |
   v
Main Agent later consumes it in its own Turn
```

#### Main -> Node

Main Agent 可以向指定 Node 提交 directive。ProjectRuntime 再把该 directive 注入目标 Node 的可信执行路径。Node 只收到属于自己的信息，不获得其他 Node Session 或完整私有上下文。

这种异步 Mailbox 模型可以阻止同步递归：

```text
Node -> Main -> Node -> Main -> ...
```

并使每条跨 Agent 协调都可以记录和重放。

### 11. 现有 `src/node` 的迁移策略

Phase 6 的 Node 不是废弃资产。它当前虽然绑定 SkillWorld 学习语义，但内部机制与新架构高度一致。

| 现有 Node 能力 | Phase 9 处理 |
|---|---|
| `NodeId` | 保留，继续作为 Roadmap Node 身份 |
| NodeEvent + revision | 保留事件流 / 重放模式，并泛化领域事件 |
| `NodeStore` | 保留 Store / Projector 设计思路，去除 Learning 专属写入 |
| `projectNode()` | 保留严格快照重建和不变量校验思想 |
| Node <-> Session 一对一 | 核心保留 |
| 同 Node FIFO | 保留 |
| 跨 Node 并行 | 核心保留，并由 ProjectRuntime 组织 |
| NodeAgent Profile | 泛化成 Project Node Profile |
| Session 来源授权 | 保留并扩展成 Node Binding 授权 |
| `CapabilityTarget` | 演进为通用 Node Objective / Acceptance 边界，具体命名在 F9.2 决定 |
| Material / ExerciseSet | 退出 Navo Core；若未来 Learning Mode 需要，由领域适配层承载 |
| Node 内容专属工具 | 不作为 Generic Node Core；后续由领域 Profile 决定是否重新提供 |

迁移原则是“保留验证过的生命周期和安全边界，替换领域语义”，而不是删除 `src/node` 后从零写另一个 Task 系统。

### 12. Store 与事件边界

现有 SessionStore 和 NodeStore 已经验证追加事件、连续序号/版本、先校验再提交、投影重建和观察者失败隔离等模式。

Phase 9 可以复用这种**模式和必要的低层机制**，但不要把所有事实塞进 `SessionEvent`：

```text
SessionEvent   = Agent execution / conversation facts
NodeEvent      = one Node's domain / lifecycle facts
ProjectEvent   = Project-level ownership / coordination facts
RoadmapEvent   = Roadmap version / mutation facts
```

最终是否合并 ProjectEvent 与 RoadmapEvent，或抽取共享事件存储 helper，应由对应 Step 在看到真实协议后决定。当前设计阶段不提前建立通用 Event Framework。

### 13. Verification 边界

Phase 9 需要能表达 Node 执行结果和“等待验证”的边界，但不实现完整 Evidence / Verification 系统。

```text
Node execution result
        |
        v
Phase 9 execution boundary
        |
        +----> continue / report / blocked

Phase 10
        |
        v
Evidence -> Verification -> trusted verdict
```

Node Agent 不能因为自己输出“完成了”就获得最终可信完成结论。Phase 10 会把证据与独立 Verification 接回 Project 外循环。

### 14. 与 DeepSeek Harness 的关系

当前仓库没有可供 Phase 9 直接照搬的 DeepSeek Harness Project/Roadmap 多 Agent 编排源码；已有 Harness 调研主要验证了单对话 Agent Loop、生命周期、流式模型、工具、取消等边界。

Phase 9 因此继续保留已完成 AgentRuntime 的 Harness 风格职责：单 Turn 执行、模型/工具边界、取消和生命周期保持通用；Project、Roadmap、Main/Node Binding、Mailbox 和长期编排属于 Navo 自己的产品层，应通过确定性状态与测试建立可靠性，而不是伪称与 Harness 的项目编排实现一致。

### 15. Phase 9 开发顺序

```text
F9.0  Architecture closure                 [done]
  |
  v
F9.1  Project Domain
  |
  v
F9.2  Generic Project Node
  |
  v
F9.3  Persistent Roadmap Board
  |
  v
F9.4  Agent Profile + Binding
  |
  v
F9.5  Main planning + Mutation Gate
  |
  v
F9.6  Project Mailbox
  |
  v
F9.7  ProjectRuntime orchestration
  |
  v
F9.8  Long-horizon Core integration
  |
  v
F9.9  Public contract handoff
        ^
        before this step: stop and coordinate with frontend
```

具体功能完成标准以 `_docs/backend-plan.md` 为准。每个 Step 开始前再确定最小协议和目标文件，不在本设计记录中提前固化所有类型字段。

### 16. 本次收口的非目标

本次 F9.0 设计不实现：

- Project、Roadmap 或 Mailbox 代码；
- Main Profile 或 Node Profile 新代码；
- Node 模块迁移；
- Scheduler；
- Evidence / Verification；
- Research RAG / Claim-Evidence Graph / LaTeX；
- Host、RPC、共享桌面契约或前端 Roadmap UI；
- 数据库持久化方案。

这次提交只修改后端计划与设计文档，为 F9.1 开发建立统一边界。

<a name="devlog-project-node-domain"></a>

## F9.1–F9.2：Project 与通用 Node 领域

### 做了什么

- F9.1 建立 ProjectId、固定 Goal、Main Session 归属、active/archived 生命周期、事件导出与恢复；通过 `src/app.ts` 装配 ProjectStore。
- F9.2 将 `src/node/` 泛化为有 Project 归属、objective 和 acceptanceCriteria 的工作单元，移除教材/练习模型、NodeContentTools 和 startLearning，执行入口改为 start。
- 根据用户要求增加 locked、idle、working、completing。completing 为用户指定的人工确认终态，修正原拼写 compeleting；它不表示“正在完成”。
- 更新 Node、应用研究闭环、搜索与 Host 工具注册测试；旧学习内容测试随被删除的能力移除，保留并加强会话复用、上下文隔离、FIFO、并行、取消和卸载验证。

### 关键决策

```text
ProjectStore -> NodeStore -> Node events -> projectNode -> snapshot
                    ^
NodeSession.start -> queue -> recheck -> beginWork
                               |           |
                               |           v
                               |        Profile -> existing AgentRuntime
                               |                       |
                               +------ finally <-------+
                                          |
                                       endWork

locked <-> idle -> working -> idle
             |
             +-- confirmCompletion (trusted human entry) --> completing
```

- 新 Node 默认 locked；unlock/lock 只在 locked/idle 间转换并记录原因。锁定当前是显式领域状态，F9.3 再定义与依赖资格的关系。
- NodeStore 拥有节点历史；create 校验活跃 Project，bindSession 拒绝其他 Node 或 Project Main 的会话。get/getBySession/getByProject/getEvents 提供查询。append 生成版本、时间、事件 ID，调用 projectNode 校验候选历史后才提交，观察者失败不撤销事实。
- 版本 2 的 NodeEvent 用创建、会话绑定、锁定/解锁、工作开始/结束、人工确认表达事实。projectNode 校验字段、项目身份文本、事件顺序、连续 revision、唯一 ID 和合法状态转换；immutable 分离调用方对象并冻结事实。模型/协议/错误是独立公共边界，短文件保留。
- NodeSessionService 的 start 创建或复用会话；dispatch 保留同 Session FIFO；runQueued 在实际执行前重查 Project、状态与会话归属，再设置 working、构建最新 Profile 并调用现有 Runtime。finally 恢复 idle，成功、失败、取消及意外拒绝均不自动完成节点。项目归档后允许 endWork 清理，但禁止后续执行。
- confirmCompletion 是只供可信后端人工入口调用的 API，不注册为模型工具，不接受模型传入的“human”角色作为授权。它只接受 idle 节点，校验 reviewedRevision 与当前版本相同，记录 confirmedBy、reason 和审核版本；终态不再接收执行。当前尚无 UI/RPC 人工身份认证，调用方必须先确认真实人工操作；confirmedBy 是审计字段，不是认证凭据。
- Profile 仅包含本节点目标与状态，不带其他节点上下文；保留 Search/Fetch 和按配置加入的 read，移除学习身份与教材工具。未扩展 Node 的 Shell/write/edit 权限；完整 Profile/Binding 在 F9.4 实施，文件 cwd 也不是沙箱。
- F9.1 的 ProjectStore 使用版本 1 历史，先重建再恢复，不覆盖已有项目或复用已归属 Main Session；归档项目仍保留主会话。Project 与 Node 的历史分开，Session 仍保存对话。跨 Store 的统一绑定恢复授权留给 F9.4。
- 参考 `deepseek-harness/packages/core/session/src/index.ts` 的事实/投影分离，以及 `deepseek-harness/packages/core/agent-loop/src/index.ts` 的生命周期所有权和取消机制；不照搬完整发布、持久化、scope 或多 Agent 工厂。Node 状态和人工确认是 Navo 本步自定义语义。

### 坑与发现

- 旧 Node 事件格式、学习内容 API 不做兼容转换；版本 2 明确拒绝旧历史。当前只有内存事实存储，没有自动跨进程恢复或 working 崩溃修复。
- Agent 的 completed Turn 只表示回合结束，正常输出“完成了”仍返回 idle；伪造 confirm_completion 工具被白名单拒绝，只有可信人工调用才能写入完成事件。
- 补充验证排队后锁定、人工完成或项目归档均拒绝启动；Runtime 意外拒绝也退出 working。人工确认早于排队请求启动时，该请求被拒绝，不会把终态覆盖为 working。
- 验证：首次相关检查 9 个文件 51 项通过；增加 4 项队列/异常边界测试后，Node Session 全部 13 项通过（相关集合合计 55 项）；类型检查通过。旧 startLearning、NodeContentTools、CapabilityTarget 与 node/tools.js 的运行引用已清零。未做真实模型或前端交互验收。

### 下一步

- F9.1、F9.2 交付；下一步 F9.3 Persistent Roadmap Board，另行介绍与确认。
- 未实现 Roadmap、Mailbox、Main 规划、完整执行授权、数据库、人工确认 RPC/UI 或 Verification；人工确认状态不等同于机器验证通过。
- 本次由后端串行登记本合并记录并补齐 F9.1 的文档交付，不覆盖前端已有记录。完成回复提供代码模块与状态机导读。

<a name="devlog-persistence-plan"></a>

## 内存路线图与数据库持久化阶段划分

### 做了什么

按用户最新要求，将 F9.3 明确为纯内存 Roadmap，数据库持久化统一安排在 F10；撤销原临时数据库子步骤，Phase 9 按原 F9.4–F9.9 顺序继续。修正 Persistent Roadmap Board 容易被理解为已包含磁盘保存的命名；本次仅调整计划，不实施步骤代码。

### 关键决策

- 可重建表示给定事件历史能算出状态，不代表事件已经保存到磁盘。持久化表示进程退出后数据仍在；恢复需要读取持久记录、重建状态并处理执行中断。
- 当前 ProjectStore、NodeStore、SessionStore 均使用 Map。Project 有可信 restore 入口；Node 有历史投影，Session 有消息投影与内存 Surface；没有统一数据库提交或 Host 启动恢复。文件工具写入的普通文件不能恢复项目和会话事实。
- F9.3 不新增数据库、自动 JSON 落盘或通用存储框架。F10 覆盖 Project、Node、Roadmap、Session、消息、工具调用/结果与必要回合记录，以及 Session Surface 和可信运行配置的恢复边界。
- 建议数据库阶段优先评估本地 SQLite：适合桌面、无需独立数据库服务。采用一个后端存储所有者管理连接和事务；具体表结构、驱动、迁移与提交边界在该步骤设计时确认，不在功能计划内提前固化。
- 建议保留领域事件作为可追溯事实，按实际查询需求建立消息/状态读模型。快照是重建性能优化，可后加；不要让事件表和消息表成为两套可以独立修改的权威事实。也不把每个网络 token 块自动视为必须永久存储的领域事件。
- 恢复历史不能重放工具副作用。进程退出后的 AbortController、Promise 队列不能原样恢复；中断回合和 working 状态需要在数据库阶段定义恢复处理。人工 completing 仍不可自动生成。

### 坑与发现

- 现有 Node/Session 观察事件是在内存提交后通知，观察者失败不会令提交失败。数据库接入不能简单订阅事件写库后仍把原调用返回当作已持久保存，需要明确等待数据库事务成功的提交语义。
- SQLite 同一数据库同时只允许一个写事务；多 Node 的模型/网络执行仍可并行，短数据库事务由后端统一协调。未来多主机高并发写入再评估服务端数据库。
- 官方参考：[SQLite 适用场景](https://sqlite.org/whentouse.html)、[SQLite 应用文件格式](https://www.sqlite.org/appfileformat.html)、[Microsoft Event Sourcing](https://learn.microsoft.com/en-us/azure/architecture/patterns/event-sourcing)。事件重放与快照是业界方案之一，不要求所有业务都使用事件溯源。

### 下一步

先实施 F9.3 内存路线图，再完成其余 Phase 9 步骤；F10 实施数据库持久化与恢复。原 Evidence/Verification 目标保留，持久化之后重新排期。后者验收必须实际关闭并重启后端读取旧数据，不能用同进程 Map 或仅 JSON 序列化测试替代。本轮检查源码与官方资料，更新计划和索引；未变更生产代码，未运行无关测试。

### Codex、Pi 与数据库选型补充调研

- Codex 本地开源内核使用 JSONL rollout 保存会话记录，并使用 SQLite 保存 rollout 元数据和可恢复运行状态，不能概括为所有消息均只在 SQLite。[state 源码](https://github.com/openai/codex/blob/main/codex-rs/state/src/lib.rs)、[rollout recorder 源码](https://github.com/openai/codex/blob/main/codex-rs/rollout/src/recorder.rs)、[官方配置](https://developers.openai.com/codex/config-reference/)。本结论不外推到 Codex 云服务的私有数据库。
- Pi 官方当前 Session Format 明确使用 JSONL，会话条目通过 id/parentId 形成树，包含消息、模型切换、压缩和分支摘要；其标准会话持久化不依赖 SQLite。[Pi 官方会话格式](https://pi.dev/docs/latest/session-format)。原 badlogic/pi-mono 已跳转到 earendil-works/pi，旧 raw 路径失效后改用当前官方文档。
- SQLite 适合本地嵌入式关系数据；MySQL/InnoDB 适合统一服务端、多用户共享的事务数据；Redis 可用于缓存、限流、短期协调，并支持 RDB/AOF 持久化，但不应因为运行时使用 Map 就直接用 Redis 代替项目主存储。[MySQL InnoDB](https://dev.mysql.com/doc/refman/8.4/en/innodb-introduction.html)、[Redis 持久化](https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/)。F10 对当前单机 Navo 优先评估 SQLite；没有当前需求时不加 MySQL 服务或 Redis 层。

### F9.3 实施结果

F9.3 后续已经完成并经历设计收敛。最终实现不再采用早期的 Path、soft edge、Roadmap Member 或 Board eligibility 模型；当前权威设计统一见 [58：F9.3 In-Memory Roadmap](ProjectRuntime.md#devlog-f9.3-roadmap)。

持久化边界不变：F9.3 的 Roadmap / Node 状态仍是可由事件历史重建的**内存领域状态**，不等于进程重启后的持久恢复。F10 再统一实现 Project、Node、Roadmap、Session、Mailbox、Resource Registry 等状态的数据库持久化、事务边界与中断恢复。

<a name="devlog-f9.3-roadmap"></a>

## 58：F9.3 In-Memory Roadmap

### 结论

F9.3 已完成并收敛为一套以 **Node 事件状态 + Roadmap DAG** 为核心的内存路线图模型。Roadmap 负责“结构与版本”，Node 负责“执行状态与属性”；依赖满足会形成显式 `node-unlocked` / `node-locked` 事实，但不会自动启动 Agent。

本记录整合原 F9.3.1–F9.3.3 的图结构、设计复审、RoadmapStore、Board 尝试、状态模型复审与最终修复，作为 F9.3 的唯一权威实现记录。

### 最终模型

```text
Project
  |
  v
Roadmap
  +-- ordered NodeId[]
  +-- edges: A -> B
  +-- revision / history
  |
  +-----------------------------+
                                |
                                v
NodeStore                    Graph rules
  +-- required/optional         +-- DAG
  +-- work/control              +-- predecessors/successors
  +-- locked                    +-- requiredBefore
  +-- idle                      +-- topological order
  +-- working
  +-- completing
  +-- skipped
```

#### Roadmap 与 Node 的职责

Roadmap 不复制 Node 目标、Session 或执行状态，只保存 Node 引用、展示顺序、依赖边、版本与变更历史。Node 的 `required | optional` 是 Node 属性，不属于路径、边或 Roadmap member。

Node 五态为：

```text
locked -> idle -> working -> idle
   \        \
    \        +--> completing
     +------------> skipped
```

- `locked / idle / working / completing / skipped` 都由 Node Event 重建。
- `completing` 与 `skipped` 都是人工确认后的终态，在依赖满足语义上等价。
- control Node 不进入 working，也不绑定 Agent Session。
- 自动解锁只会到 `idle`，不会自动执行、完成或跳过。

### 图结构与依赖语义

Roadmap 使用普通有向无环图表达串行、分叉和汇合，不引入 Fork/Path/Branch Group：

```text
      B
     / \
A --    -- F
     \ /
      D
```

一对多表示分叉，多对一表示汇合。普通嵌套分叉、交叉连接和独立节点都由 Node + Edge 表达。

`requiredBefore` 表示一个 Node 的全部必选祖先，而不是仅直接前驱。传播规则是：

- required Node 自身加入后继的必选祖先集合；
- optional Node 自身不加入，但继续向后传播它更上游的 required 祖先；
- 多个分支在汇合处取并集。

因此：

```text
A(required) -> B(optional) -> C(required)
```

C 不等待 B，但仍等待 A。

图构建执行引用、Project 归属、重复边、自依赖和 cycle 校验；Kahn 判环为 O(V+E)，必选祖先传播最坏可到 O(VE)，当前规模优先保持直接、可审计实现。

### RoadmapStore 与原子变更

RoadmapStore 提供创建、读取、变更、历史重建和地图查询。变更遵守“先候选、后提交”：

```text
change proposal
      |
      v
candidate Node events + candidate Roadmap
      |
      +--> validate Project ownership
      +--> validate references / DAG
      +--> validate Node state / revision
      +--> recompute dependency effects
      |
      v
single in-memory commit boundary
      |
      +--> Node histories
      +--> Roadmap history / snapshot
```

新 Node 创建、Node 属性变化、依赖变化以及由此产生的 lock/unlock 事件在同一内存批处理中预计算。任一校验失败都不能留下孤儿 Node、半条 Roadmap history 或部分状态变化。

这里保证的是**同进程同步内存提交的一致性**，不是数据库事务或崩溃恢复；持久化统一留给 F10。

### 状态联动与 Human Gate

依赖变化会落实为 Node Event，而不是额外维护一份 Board eligibility：

- complete / skip 后，扫描受影响后继；
- 所有 `requiredBefore` 均为 `completing | skipped` 时，locked Node 追加 `node-unlocked`；
- 路线修改导致 idle Node 不再满足依赖时，可追加 `node-locked`；
- working Node 的前提不能被破坏，危险路线修改直接拒绝；
- 手工 unlock 也经过依赖校验，不能作为绕过 DAG 的后门。

因此系统中没有“Node 是 idle，但 Board 又说不能执行”的第二套状态真相。

Human Gate 仍保持：

```text
dependency satisfied
       |
       v
      idle
       |
       X no auto-run
       |
Human explicit start
       |
       v
    working
```

### 地图查询

最终删除了早期 `Board`、`eligible/action/member`、`replace/replaced` 等额外投影状态。Roadmap 的只读查询只返回已提交事实：

- Project / Roadmap revision；
- Node ID、kind、required/optional、status、Node revision；
- Node 展示顺序；
- edges。

查询不产生新事件、不重新执行解锁，也不拥有第二套执行状态。前端后续可以基于这些事实绘制地图和统计，但真实执行权限仍由后端领域规则控制。

### 设计演进

F9.3 中途出现过两次重要修正：

1. **可选语义从 Path 回归 Node。** 初版曾设计 Fork/Path，并把 optional 绑定路径；最终删除该模型，以 Node 属性 + 普通边表达。
2. **Board 派生资格回归 Node Event 状态。** 初版 Board 曾维护 member/eligible 等投影，可能与 Node 状态产生双真相；最终删除 Board，把依赖变化落实为 lock/unlock 事件。

这些早期方案仅属于开发过程，不再作为当前架构入口。

### 验证

最终 F9.3 修复完成时：

```text
pnpm typecheck  PASS
pnpm test       PASS

51 test files
351 tests
```

覆盖 DAG、required/optional 祖先传播、分叉汇合、cycle 拒绝、控制节点、Node 五态、人工 complete/skip、路线批变更、原子失败、历史重建、自动 lock/unlock 与只读地图查询。

### 后续边界

- F9.4 在此基础上加入可信 Main / Node Binding；
- F9.5 将 Roadmap 读取和 mutation 以受限 Tool 暴露给 Main Agent；
- F9.7 才负责 Human-Controlled ProjectRuntime 的实际执行入口统一；
- F9.9 再定义前端/RPC 的公共地图契约；
- F10 实现 Project / Node / Roadmap 等领域状态的数据库持久化与启动恢复。

<a name="devlog-f9.4-agent-profile-binding"></a>

## 59：F9.4 Agent Profile 与 Binding

### 做了什么

完成 Main Agent / Node Agent 的角色与可信身份边界。新增 Main Agent Profile 与 Main Session 入口；Node Profile 在真实执行路径中获得所属 Project Goal；新增基于 ProjectStore / NodeStore 所有权动态解析的 Agent Binding，并在 Main / Node Session 执行前校验。两种角色继续复用唯一 `AgentRuntime`，未新增角色专属 Runtime。

### 核心链路

```text
ProjectStore.mainSessionId ----+
                               +--> trusted Session Binding --> Main / Node scope
NodeStore.node.sessionId ------+              |
                                              v
                                     Profile + tool list
                                              |
                                              v
                                         AgentRuntime
                                              |
                                              v
                                         ToolService
                                              |
                                   trusted context.sessionId
```

### 关键决策

- Binding 不新增 Store，也不保存第三份身份状态；`resolveAgentBinding()` 每次从 ProjectStore 的 `mainSessionId` 与 NodeStore 的 `sessionId` 归属派生 Main / Node 身份。若同一 Session 同时出现两种归属，直接以 `binding-ambiguous` 拒绝。
- Profile 只控制模型可见角色、上下文和工具名单，不承担最终授权。Main / Node 的真实权限以后由工具或领域服务根据 Runtime 注入的 Session 身份调用 `requireMainBinding()` / `requireNodeProjectBinding()` 再校验。
- Main Session 始终从 Project 自己的 `mainSessionId` 启动，不接受调用方自报 Session；归档 Project 在进入模型前拒绝执行。
- Node Session 在 `working` 状态产生前校验 `Session -> Project -> Node` 三者归属，随后才构造包含 Project Goal 与当前 Node Objective 的 Profile。Node 新 Session 生成时同时避开现有 Main Session 和 Node Session 身份。
- Main Profile 不读取 Node 私有 Session 或 Node 内容；Node Profile 不包含 Session / Node ID 等可信身份字段。跨节点协调仍只作为约束说明，实际 Mailbox 留到 F9.6。

### DeepSeek Harness 对照

参考 `deepseek-harness/packages/core/agent-loop/src/index.ts`：Harness 将 configured agent 的 exact Session identity 由 launcher 在 Agent 创建前确定，并对重复 identity 做确定性校验；Agent loop 本身复用统一执行机制。F9.4 采用相同的“身份由模型循环之外的可信边界拥有”原则，但没有引入 Harness 的 AgentRegistry / AgentFactory 生命周期体系，因为 Navo 已由 ProjectStore 与 NodeStore 分别拥有 Main / Node Session 归属，继续复用这些事实源更简单。

### 测试覆盖

新增测试覆盖：Main / Node Binding 的派生与角色错误；伪造 ProjectId / NodeId 的拒绝；Node 即使被错误暴露一个 Main-only 测试工具，也会因为 ToolExecutionContext 中的真实 Session 身份被 Binding 拒绝；同一工具对正确 Main Session 放行；Main Session 多轮上下文、Profile 转义与归档 Project 拒绝；应用层验证 Main / Node 两类 Profile 都经过同一个 AgentRuntime。

本机开发环境已补跑完整验证：`pnpm typecheck` 通过；`pnpm test` 全量 54 个测试文件、359 项测试通过；F9.4 定向测试 `tests/project/binding.spec.ts`、`tests/project/session.spec.ts`、`tests/integration/project-agents.spec.ts`、`tests/node/session.spec.ts`、`tests/node/profile-file-read.spec.ts` 共 5 个文件、22 项测试通过。验证覆盖类型契约闭合、Binding 派生与越权拒绝、Main / Node 复用同一 AgentRuntime；未调用真实模型与真实网络。

### 下一步

F9.4 的职责在此收口。下一步进入 F9.5：让 Main Agent 基于 Goal 与当前 Roadmap 提出创建/修改方案，并让确定性 Roadmap 边界验证后再提交；不在 F9.4 提前加入 Roadmap Mutation 工具、Mailbox、ProjectRuntime 或 RPC / 前端契约。

<a name="devlog-f9.5-main-agent-planning"></a>

## 61：F9.5 Main Agent Planning

### 结论

F9.5 已完成 Main Agent 的 Roadmap 规划闭环：模型可以读取当前 Project 事实、创建初始 Roadmap、对已有 Roadmap 做版本化增量修改，但最终写入仍由可信 Binding、RoadmapStore 和 Node 领域规则决定。

本记录整合原 F9.5a–F9.5d 的 `read_roadmap`、`read_node`、`write_roadmap`、`modify_roadmap` 四份开发记录，作为 F9.5 的唯一权威实现记录。

### 完整规划闭环

```text
                   Main Agent
                       |
          +------------+------------+
          |                         |
          v                         v
   read_roadmap                 read_node
          |                         |
          +------------+------------+
                       |
                       v
               current Project facts
                       |
          +------------+------------+
          |                         |
          v                         v
   write_roadmap              modify_roadmap
          |                         |
          +------------+------------+
                       |
                       v
              trusted Main Binding
                       |
                       v
                  RoadmapStore
                       |
        version / DAG / Node validation
                       |
                       v
             authoritative Project facts
```

Main Agent 获得的是“规划 capability”，不是任意 Project/Node 写权限。

### 读取能力

#### read_roadmap

`read_roadmap()` 从可信 Main Session Binding 推导 Project，不接受模型提交 `project_id`。

模型可见视图只包含 Roadmap version、依赖、Node ID、标题、required、status、`depends_on`、goal 与 done_when 等规划信息；Node 私有 `sessionId`、confirmation 等执行信息不暴露。

空 Roadmap 是正常状态，而不是错误。

#### read_node

`read_node(node_id)` 用于读取一个具体 Node 的定义和精确 revision。NodeId 只是“选择哪个对象”的引用，不构成授权：

```text
model node_id
    |
trusted Main Binding
    |
node.projectId == binding.projectId ?
    |
    +-- yes --> Agent-visible Node view
    +-- no  --> current Project 中不存在
```

跨 Project Node 和不存在 Node 对模型采用一致的拒绝边界，避免利用 NodeId 探测其他 Project。

### 初始 Roadmap 创建

`write_roadmap` 只允许在当前 Project 尚无 Roadmap 时创建初始规划。

模型提交 proposal-local `key` 表达节点间依赖，Navo 在可信边界内生成真正的持久 NodeId：

```text
LLM proposal
  nodes: [research, build]
  build.depends_on = [research]
        |
        v
proposal-local keys
        |
        v
Navo generate NodeId
        |
        v
candidate DAG validation
        |
        v
atomic Node + Roadmap commit
```

成功后返回 `key -> NodeId` receipt。cycle、非法引用等校验失败时，不留下孤儿 Node 或半写入 Roadmap。

已有 Roadmap 不能被 `write_roadmap` 覆盖，后续变化必须走 `modify_roadmap`。

### 增量 Roadmap 修改

`modify_roadmap` 每次只执行一种 action：

- `add_node`
- `edit_node`
- `connect`
- `disconnect`
- `reorder`
- `remove_node`

一次只做一个 action 的目的，是让多步重规划保持可审计，并让每一步都基于上一轮成功结果返回的新 revision。

#### 两级版本保护

普通 Roadmap mutation 要求：

```text
base_version == current Roadmap revision
```

`edit_node` 还要求：

```text
node_version == current Node revision
```

因此即使 Roadmap version 没变化，只要目标 Node 在其他路径中已更新，旧 Node view 也不能覆盖新定义。

#### Node 定义修改

Node 定义变化通过正式 `definition-changed` Event 记录，而不是 Tool 直接改内存对象。

仅：

```text
locked / idle -> editable
working / completing / skipped -> frozen
```

且 work/control 类型不能互相转换。若一个 Node 已经进入执行或终态，需要通过重规划新增/移除 Node，而不是静默篡改历史定义。

#### remove_node 与 skip 的区别

`remove_node` 表示把 Node 从当前路线规划中移除：

```text
Roadmap no longer references Node
!=
Node was human-confirmed skipped
```

Node 历史仍保留。Main Agent 没有 `skip_node` 或 completion confirmation 权限。

### 权限与安全边界

F9.5 采用两层防线：

```text
Profile allowlist
      |
      v
model sees capability
      |
      v
Tool execute
      |
requireMainBinding()
      |
      v
domain validation
```

因此即使 Node Session 绕过 Profile 直接 dispatch Roadmap Tool，也会因为真实 Session Binding 被拒绝。

关键不变量包括：

- Project 身份来自 trusted Main Session，而非模型参数；
- stale Roadmap / Node revision 被拒绝；
- 非法引用、重复关系和 cycle 被拒绝；
- working Node 定义不可编辑；
- 候选 Node Event + Roadmap change 全部校验后再提交；
- Main / Node 始终复用同一个 `AgentRuntime`；
- Main 不能确认 Node completion / skip。

### Agent-facing 语义

F9.5 将模型侧 work Node 描述统一为：

```text
goal      = 要完成什么
done_when = 什么条件下认为完成
```

底层 Node Domain 仍使用 `objective.description` / `acceptanceCriteria`，Agent-facing DTO 不要求重写领域事件模型。

### 验证

F9.5a–F9.5d 均通过独立 PR 合入 master。测试重点包括：

- Main 可以读取 Roadmap / Node，但看不到私有 Session/confirmation；
- Node Session 不能调用 Main-only Roadmap capability；
- 初始 Roadmap 创建返回 key-to-NodeId receipt；
- cycle / 非法 proposal 不产生部分提交；
- stale Roadmap version 被拒绝；
- stale Node version 被拒绝；
- working Node 不可编辑；
- connect cycle 完全回滚；
- reorder / remove 后 Roadmap 可稳定重建。

最终 F9.5d GitHub Windows CI 通过 `pnpm typecheck` 与全量 `pnpm test`。

### 与后续 Step 的边界

F9.5 只解决 **Main 如何规划和修改 Roadmap**。

它不解决：

- Node 如何向 Main 报告结果或阻塞；
- Resource 如何跨 Node 交接；
- Resource 到位后 Node 如何获得上下文；
- Node 是否自动执行。

这些由 F9.6 Workspace / Resource Handoff 与 F9.7 Human-Controlled ProjectRuntime 继续处理。

<a name="devlog-f9.6-workspace-resource-handoff"></a>

## 62：F9.6 Project Workspace 与 Resource Handoff

### 结论

F9.6 已完成 Project Workspace、Resource 生命周期/权限、Node -> Main 协调、Main Resource handoff、Node Turn Context Builder 与 Human Gate 的完整闭环。

本记录整合原 F9.6 总体设计、F9.6a–f 各子步骤以及 Workspace/Resource 模型修订，作为 F9.6 的唯一权威实现记录。

### 最终逻辑架构

```text
Project
  |
  +--> real user Workspace
  |      |
  |      +--> user files
  |      |
  |      +--> .navo/
  |             +--> nodes/
  |             +--> assets/<resource-id>/
  |
  +--> Mailbox
  |      +--> Node -> Main
  |
  +--> ResourceService
  |      +--> stable ResourceId
  |      +--> owner: Main | Node
  |      +--> revision
  |      +--> access: private | shared | project
  |
  +--> Main Agent
  |      +--> read_mailbox
  |      +--> set_resource_access
  |
  +--> Node Agent
         +--> register_resource
         +--> fetch_resource
         +--> update/delete own Resource
         +--> send_to_main
         +--> Turn-start Context Builder
```

核心原则只有两个：

1. **Main 是唯一跨 Node 协调者。**
2. **任何消息、Resource 或依赖变化都不能自动启动 Node。**

### Project Workspace

Project 最终直接绑定用户选择的真实目录，而不是在额外的 Navo 根目录下复制一层 Project：

```text
<user-project>/
  +-- existing user files
  +-- .navo/
       +-- nodes/
       +-- assets/
       +-- skills/   # 仅预留
```

Navo 自身管理文件只能进入 `.navo/`。普通用户文件仍属于真实 Project Workspace。

Workspace 层负责：

- existing directory binding；
- canonical path；
- Project containment；
- 绝对路径、`..`、反斜杠和非法 segment 拒绝；
- symlink escape 拒绝；
- 同 Project 不可静默换 root；
- 同一 root 不被多个 Project 同时绑定。

Project-bound FileEnvironment 即使 Host 的全局 cwd 更大，也不能逃出当前 Project root。

F9 中 Workspace binding 仍是内存状态；F10 再实现持久恢复。

### Mailbox

Mailbox 是 Project 级 append-only 消息事实源。

领域层只允许：

```text
Node -> Main
Main -> Node
```

但 F9.6 最终产品链路主要使用 **Node -> Main report**。任务变化不再创建 Directive 作为第二套任务事实源，而继续通过 F9.5 的 Roadmap mutation 表达。

约束包括：

- Project 必须存在且 active；
- participant Node 必须是当前 Project 的 work Node；
- control Node 不能作为 Agent message participant；
- Node-to-Node、Main-to-Main route 被拒绝；
- replay 要求 sequence 连续、MessageId 唯一、Project/Node 归属合法；
- append message 不触发 AgentRuntime。

F9.6f 补齐 Main-only `read_mailbox`，使 Node 写入的报告真正成为模型可消费信息。读取不消费消息、不维护 unread/read receipt，也不启动任何 Agent。

### Resource 最终领域模型

Resource 不是“目录扫描出来的文件”，而是稳定领域对象：

```text
Resource
  +-- id: stable ResourceId
  +-- projectId
  +-- owner: Main | Node
  +-- source/provenance
  +-- name / description / type
  +-- entryRef
  +-- revision
  +-- access
       +-- private
       +-- shared(nodeIds)
       +-- project
```

物理正文被复制为稳定快照：

```text
.navo/assets/<resource-id>/<entryRef>
```

身份与路径分离；文件名或目录变化不能隐式改变 Resource identity。

#### Service 是唯一写边界

Resource 生命周期只能经过 ResourceService：

- create/register；
- fetch；
- update metadata；
- change access；
- delete；
- replay/restore。

底层 Store 不公开给调用方，避免绕过 Service 修改事实。

所有 mutation 使用 revision 做 optimistic concurrency；stale revision 被拒绝。

#### Ownership 与 Access 分离

```text
owner
  -> CRUD own Resource

Main
  -> read Project Resource
  -> set access
  -> cannot update/delete Node-owned Resource

shared/project viewer
  -> read only
```

新 Resource 默认 `private`。

Node owner 不能直接把 Resource 授权给其他 Node；只有 Main 拥有跨 Node access handoff 权限。

`shared` 目标必须是同 Project work Node；control Node、跨 Project Node、重复 Node 都被拒绝。

普通文件 Tool 不允许直接进入 `.navo/assets` 绕过 Resource ACL；Resource 正文必须通过 `fetch_resource` 在 ACL 校验后读取。

### Agent Capability 边界

#### Node

Node 通过 trusted Session Binding 获得：

- `register_resource`
- `fetch_resource`
- `update_resource` / `delete_resource`（仅 own）
- `send_to_main`

caller 的 Project/Node identity 来自 Session Binding，而不是模型参数。

#### Main

Main 通过 trusted Main Session Binding 获得：

- Resource owner CRUD（仅 Main-owned）
- Project Resource read
- `read_mailbox`
- `set_resource_access`

Main 能协调 Resource 可见性，但不能冒充 Node owner 修改其 Resource。

### Context Builder

F9.6e 引入 `NodeTurnContextBuilder`，把 Project、Node 与当前可见 Resource metadata 组装成 **Turn-start snapshot**：

```text
Human starts Node Turn
        |
        v
NodeTurnContextBuilder.build()
        |
        +--> Project facts
        +--> Node objective
        +--> visible Resource metadata
        |
        v
Node Agent Profile
        |
        v
AgentRuntime
```

Context Builder 是“读取 + 裁剪”层，不是新的事实源：

- private Resource 对非 owner 不可见；
- own/shared/project Resource 只注入最小 metadata；
- Resource 正文、物理路径、ACL、其他 Node ID 不进入 prompt；
- snapshot 构建后保持不变；
- access 变化只会在**下一次 Human-started Turn**重新 build 时可见；
- 不实现 watcher、动态 reload、durable injection 或 RAG。

正文始终按需通过 `fetch_resource(resource_id)` 获取。

### Main Resource Handoff

Main handoff 只改变 Access，不改变 Ownership：

```text
Node A owns Resource
        |
        v
Main set_resource_access(shared Node B)
        |
        +--> owner remains Node A
        +--> Node B gains Read
        +--> no Node execution
```

支持：

- private
- shared(nodeIds)
- project

Tool 自身要求 Main Binding，且 schema shape 在 Tool 边界严格归一化。stale revision、非法 shared target 和错误 access shape 均被拒绝。

### Human Gate 与完整闭环

F9.6 最终验收链路：

```text
Human start Node A
        |
        v
register_resource
        |
        v
send_to_main
        |
        v
Project Mailbox
        |
Human start Main
        |
        v
read_mailbox
        |
        v
set_resource_access(shared Node B)
        |
        X  Node B 不自动执行
        |
Human start Node B
        |
        v
NodeTurnContextBuilder
        |
        v
fetch_resource
        |
        v
read Resource body
```

handoff 后明确保持：

- Node B status 仍为 `idle`；
- 没有自动 Session；
- Node event history 不因 handoff 增长；
- 只有 Human 显式启动后才产生 Turn。

这也是 F9.7 继续沿用的核心执行原则。

### 设计演进

F9.6 中途有一次重要架构修订：

#### 初版

```text
NAVO_WORKSPACE/projects/<project>
  +-- assets
  +-- nodes
Resource Registry -> workspace-relative ref
```

#### 最终

```text
真实用户 Project root
  +-- user files
  +-- .navo/
       +-- assets/<resource-id>
       +-- nodes
```

同时 Resource 从简单 Registry record 收敛为由 ResourceService 管理的稳定生命周期对象，并加入 owner、revision 与 ACL。

这一迁移不是推翻 F9.6b/F9.6c 的领域原则，而是将“独立 Project workspace + stable Resource identity”改造成更适合真实代码仓库/论文目录的物理模型。

### 验证

F9.6 最终 GitHub Windows CI：

```text
pnpm typecheck  PASS
pnpm test       PASS

72 test files
425 tests
425 passed
```

核心覆盖包括：

- Mailbox route / replay / Project ownership；
- Workspace path containment 与 symlink escape；
- Resource lifecycle / revision / replay；
- Main/Node owner CRUD；
- shared/project read-only access；
- `.navo` ACL 防绕过；
- Node -> Main report；
- Main-only mailbox read；
- Main-only access handoff；
- Context Builder metadata-only snapshot；
- handoff 不自动执行 Node；
- Human-started Node B 按 ResourceId 获取正文。

### 后续边界

F9.6 明确没有实现：

- 自动 Scheduler；
- Agent 递归唤醒；
- unread/read receipt；
- RAG / vector retrieval；
- dynamic Resource reload；
- database persistence；
- Host/RPC/frontend Project contract。

下一步进入 **F9.7 Human-Controlled ProjectRuntime**：统一 Project 执行入口与 Human 操作，但继续复用现有 Node 五态和单一 AgentRuntime。

<a name="devlog-f9.7a-project-runtime-core"></a>

## 63：F9.7a ProjectRuntime Core

### 目标

F9.7a 建立 **Human-controlled Project execution boundary**：把“当前 Project 中这个 Node 是否允许由 Human 启动”收敛到一个薄的 ProjectRuntime，而不新增第二套 Node 状态机、不实现自动 Scheduler，也不改写 AgentRuntime。

### 最终控制流

```text
Human start Node
      |
      v
ProjectRuntime.startNode()
      |
      +-- Project exists / active?
      +-- Node belongs to Project?
      +-- work Node?
      +-- Node status == idle?
      +-- if Roadmap exists: Node still in current Roadmap?
      +-- no same-Node Human start already in flight?
      |
      v
NodeSessionService.start()
      |
      v
NodeTurnContextBuilder
      |
      v
single AgentRuntime
```

ProjectRuntime 不重新判断 `requiredBefore`。依赖满足后的 `locked -> idle` 已由 F9.3 的 RoadmapStore / Node event coordination 负责；F9.7a 直接把 NodeStore 当前状态视为权威事实，避免重新产生 Board-style 的第二套 readiness truth。

### 关键决策

#### 1. ProjectRuntime 是控制入口，不是状态机

持久执行状态仍只有：

```text
locked / idle / working / completing / skipped
```

ProjectRuntime 不保存 `ready/running/waiting` 等领域状态。

唯一新增的是一个进程内 `startingNodes` reservation，用于封住如下同步竞态：

```text
Human Start #1 ----+
                   +--> NodeSession 尚未写入 work-started
Human Start #2 ----+
```

reservation 不是可恢复领域事实，只是调用互斥；Turn 完成、失败或取消后立即释放。

#### 2. 当前 Roadmap membership 是 Project 级执行边界

若 Project 已经有 Roadmap，只有仍位于当前 Roadmap 的 Node 才能通过 ProjectRuntime 启动。

这是为了避免 Node 被 `remove_node` 从当前规划移除后，虽然历史对象仍存在且可能处于 idle，却又被新的 Project 执行入口误启动。

没有 Roadmap 的历史/独立 Node 继续保留原 NodeStore + NodeSession 能力，避免 F9.7a 破坏已有通用 Node 使用方式。

#### 3. Human Gate 不被任何 Project 事实自动触发

ProjectRuntime 不监听：

- dependency completion；
- Mailbox message；
- Resource access change；
- Roadmap mutation。

这些事实最多让 Node 变成可启动状态，不会调用 `startNode()`。

```text
dependency/resource/message changed
            |
            v
        Project facts
            |
            X no auto-run
            |
       Human Start
            |
            v
      ProjectRuntime
```

### API

F9.7a 提供两个最小入口：

- `canStartNode(projectId, nodeId)`：只读派生判断，不产生事实；
- `startNode({ projectId, nodeId, text, signal? })`：Human-controlled start boundary。

真实 Turn 仍完全复用 `NodeSessionService -> AgentRuntime`。

### 验收覆盖

新增测试覆盖：

- idle Roadmap Node 不会自动运行，Human start 后才执行；
- 当前 Roadmap 外的 idle Node 被 ProjectRuntime 拒绝；
- 无 Roadmap 的独立 Node 保持兼容；
- archived Project、跨 Project Node、locked Node、control Node 被拒绝；
- 同一 Node 在首个 Human-started Turn 尚未结束时，第二次 Human start 不会隐式排队；
- 取消后 Node 回到现有 `idle` 状态，没有额外 ProjectRuntime 状态残留。

本 Step 通过仓库既有 GitHub Actions gate（`pnpm typecheck` + `pnpm test`）后才允许合入 master。

### F9.7a 边界

本 Step **不实现**：

- Main Session 的统一 Human start/stop；
- Node continuation message 的统一 Project 控制；
- cancel / failure / recovery 的完整 Project API；
- completion / skip 的统一 Human control façade；
- 自动调度、递归 Agent 唤醒或后台 Scheduler；
- Host / RPC / frontend contract。

这些继续由 F9.7b / F9.7c 收口。

<a name="devlog-f9.7b-human-control"></a>

## 64：F9.7b Main / Node 人工执行控制

### 做了什么

- 用户确认本 Step 后，从最新 master `fa7ad21` 创建 `phase9-f9.7b-human-control`，带入最新计划分支的 F9.7 范围说明；不实现 F9.7c。
- 修改 `src/project/runtime.ts`：Main 首次及后续回合统一使用 `startMain`，Node 首次使用 `startNode`、后续使用 `continueNode`；增加定向 stop、可执行查询与人工完成/跳过入口。
- 修改 `src/project/errors.ts`，新增 Main 活动冲突与 Runtime 已释放错误。复用 MainSession、NodeSession、AgentRuntime、NodeStore，不修改其实现。
- 调整 `tests/project/runtime.spec.ts`，共用装配移至 `tests/project/runtime/helpers.ts`；新增 `lifecycle.spec.ts` 与 `review.spec.ts`，覆盖主从会话复用、互斥、定向取消和人工确认。
- 同步后端计划与索引；本任务作为唯一写入者串行更新索引，不修改前端文件或公共通信契约。

```text
Human action
     |
     v
+-----------------------------------+
| MODIFY: ProjectRuntime            |
| validate / reserve / cancel       |
+-----------------------------------+
     |                       |
     v                       v
Main / Node Session      NodeStore
     |                   confirm / skip
     v                       |
AgentRuntime                 v
     |                   Node facts
     v
Turn result -> release reservation
```

### 关键决策

- `activeMains` 按 Project、`activeNodes` 按 Node 持有本次调用的 AbortController。这是进程内占用，不是第二套领域状态机。`runReserved` 在调用 Session 前同步占用，合并调用方 signal，在 `finally` 中释放；同步抛错和异步失败均释放占用，不新增重试。
- `canStartNode` 现在仅表示首次启动；已有 Session 时应查询 `canContinueNode` 并调用 `continueNode`。后续回合同样检查 active Project、work/idle、当前 Roadmap membership 和本入口占用，不让底层 FIFO 把重复人工请求排队。
- Main 首次及后续回合都复用 Project 创建时的 mainSessionId；不新增 Main 持久状态。`canStartMain` 只是只读提示，实际 start 会重新校验。
- stop 只中止指定占用，不提前删除占用、不级联中止其他 Agent。重复 stop 或没有占用返回 false；Project 归档后仍允许取消已有工作。Runtime 释放时拒绝新操作并中止其拥有的回合，完整释放竞态矩阵留给 F9.7c。
- `confirmCompletion` / `skipNode` 校验 Project 归属及占用后交回 NodeStore；状态、reviewedRevision、confirmedBy、reason 的领域规则不复制。控制节点允许人工确认，不需要 Session。确认期间不重新要求 Roadmap membership，保留既有领域确认能力。
- Human 是调用来源约定，不是由 confirmedBy 文本完成身份认证；内部 Session 服务保留原有 API 和 FIFO。未来 Host/RPC 的人工入口必须使用 ProjectRuntime，本 Step 没有开放网络接口或新增安全主体。
- 对照 `deepseek-harness/packages/core/agent-loop/src/agent.ts` 的 `cancel`、`runMaintenance`、`kick`，采用活动级 AbortController、finally 清理和结束后可再次显式执行；对照同目录 `index.ts` 的 `FactoryOwnership.dispose`，由生命周期所有者发出释放取消。本阶段不移植 inbox wakeRequested、自动继续 driver、Agent factory/恢复事务或持久化。

### 坑与发现

- NodeSession 会先绑定 Session，再在微任务开始 working。人工确认必须同时检查 ProjectRuntime 占用，否则可在 start 与 working 之间抢先完成节点。
- Node 尚未进入 AgentRuntime 时取消，既有 NodeSession 返回 AbortError；进入 Runtime 后取消返回 `turn.status = cancelled`。本 Step 保留这两种已有结果，不伪造不存在的 Turn；前一种仍保留已绑定 Session，下次用 continueNode。
- 入口结构/状态错误同步抛出；经 `runReserved` 调用的 Session 错误以 Promise rejection 返回，调用方应统一用 try/await 捕获。
- 生产 runtime 文件 216 行，仍由同一 Project 控制边界负责；错误定义保留独立模块；测试按启动、生命周期、人工确认场景拆分，共用装配不进入生产。
- 本机验证：`pnpm typecheck` 通过；ProjectRuntime 相关 14 项测试通过；`pnpm test` 完整 75 个文件、439 项通过；`git diff --check` 通过。测试使用 Mock 模型，但实际经过 Session、AgentRuntime、NodeStore、RoadmapStore。
- [PR #28](https://github.com/likeWind221/Navo/pull/28) 的 [GitHub CI](https://github.com/likeWind221/Navo/actions/runs/35682500070) 通过（47 秒，含 frozen-lockfile 安装、typecheck、完整 test）；计划标为实现与验证完成；随后按用户要求等待 F9.7c 整体通过，于 F9.7 收口时合入 master（8234a72）。未进行真实模型或桌面验收，未证明 F9.7c 的模型/工具失败、归档及释放竞态完整矩阵。

### 下一步

- F9.7b PR 及文档收口提交均已通过 CI；用户随后明确要求接续 F9.7c，等待 F9.7 全部开发完成再合并。
- F9.7c 接续范围与验收见 [65：异常恢复](ProjectRuntime.md#devlog-f9.7c-runtime-recovery)；本 Step 不修改 Host、RPC、前端，不实现自动调度、数据库或进程重启恢复。
- 公共 Project 操作协议仍待 F9.9，不把本地类型当作已冻结跨端契约。本轮最终回复交付模块地图、代码机制和验证边界导读；本记录不是导读的替代。

<a name="devlog-f9.7c-runtime-recovery"></a>

## 65：F9.7c 异常恢复与执行收口

### 做了什么

- 用户要求继续下一 Step，等整个 F9.7 完成再合并。本次据此在未合并的 F9.7b 上建立独立分支 `phase9-f9.7c-runtime-recovery`；F9.7b 暂不合并，F9.7c 验证通过后再串行收口两个 PR。
- 新增 `tests/project/runtime/recovery.spec.ts`、`disposal.spec.ts`；扩展共用 `helpers.ts`。验证 Main / Node 的模型失败、工具失败、工具执行中取消、归档/重新打开、终态取消竞争、服务释放及重新装配。
- 修改 `tests/integration/resource-handoff.spec.ts`，使用 ProjectRuntime 完成“Node A 失败 -> 人工继续 -> 发布资源/报告 Main -> 人工确认并解锁 B -> 人工启动 Main 授权 -> 人工启动 B 读取”的真实领域服务链。
- 测试暴露释放缺陷后，修改 `src/project/runtime.ts`、`src/agent/runtime.ts`、`src/agent/response.ts`、`src/node/session.ts`、`src/roadmap/store.ts`，保证回合取消后的日志和领域收尾能够完成。没有新增生产文件，没有删除文件。

```text
Human start -> ProjectRuntime -> Session -> AgentRuntime
                    |                          |
                    |   failure/cancel/dispose |
                    v                          v
+--------------------------------------------------+
| F9.7c: FIX / VERIFY                               |
| abort -> await settlement -> close logs/end work  |
|       -> release reservation -> stable facts      |
+--------------------------------------------------+
                    |
                    v
          Human next Turn (no auto-run)
```

### 关键决策

- ProjectRuntime 的 `ActiveTurn` 保存 controller 和只表示收尾完成的 done Promise。释放流程先拒绝新请求，取消当前快照中的全部回合，再等待 done；`runReserved` 的 finally 先删除占用再完成 done。业务结果/错误仍通过原返回 Promise 交付，done 不吞掉或改写结果。
- Cordis 当前版本并行释放服务，不保证上层异步回合结束前服务仍可通过 Context 访问。AgentRuntime 保留原 SessionStore 用于回合/步骤日志；`acceptResponse` 在进入工具执行前保留 SessionStore/ToolService，`appendToolCall` 直接接收 SessionStore；NodeSession 在运行开始时保留 NodeStore 用于 endWork；Roadmap 协调闭包使用原 NodeStore 执行最后一次事件批处理。没有复制状态、绕过 revision/依赖规则或新增 fallback。
- 这些引用属于既有执行生命周期，不为已卸载服务开放新的执行入口。Node work-ended 继续经过现有 Roadmap 协调和 NodeStore 规则；通用 AgentRuntime 不增加 Project、Main 或 Node 概念。
- 归档禁止新 Turn，但不隐式中止正在进行的 Turn；仍可人工 stop。重新打开只恢复允许条件，不自动执行。工具失败仍回传模型，在同一个已授权 Turn 内继续推理，不把一次工具失败等同于整个 Turn 失败。
- 恢复指内存事实允许下的下一次人工回合，以及释放后的服务重新装配；不表示应用重启恢复。实现不包含超时强杀不合作的第三方工具，继续遵循现有 AbortSignal 协作取消协议。
- 参考 `deepseek-harness/packages/core/agent-loop/src/index.ts` 的 `FactoryOwnership.dispose`，采用停止接收、取消、等待已拥有工作的顺序；参考同目录 `agent.ts` 的 `kick` finally 收尾。本项目不移植其 factory/persistence、inbox 自动唤醒或 maintenance 调度；为当前 Cordis 的并行卸载保留必要收尾引用。

### 坑与发现

- 首轮失败证据：Runtime dispose 返回时两个活动回合均未结束；整应用释放时出现 `ctx.sessions.append` 和 `ctx.nodes.endWork` 访问 undefined，Main/Node Promise 被拒绝。修复后模型等待和工具执行两种关闭路径都产生唯一 turn-ended，步骤日志闭合、Node 恢复 idle、调用正常返回 cancelled。
- 搜索工具会把底层 Error 规范化成安全的工具错误；测试断言规范化结果，不要求泄露原始错误信息。取消与终态竞争测试在 finished 交付前取消，断言只产生一个取消终态。
- 本机 `pnpm typecheck` 通过；ProjectRuntime 与资源交接相关 32 项通过；完整 `pnpm test` 为 77 个文件、456 项通过。模型/搜索使用 Mock，领域状态、事件、工具执行和临时工作区文件走真实实现。
- [PR #29](https://github.com/likeWind221/Navo/pull/29) 的 [GitHub CI](https://github.com/likeWind221/Navo/actions/runs/35683317014) 通过，F9.7c 与 F9.7 标为实现和验证完成；未进行真实模型或桌面验收。

### 下一步

- F9.7c 整体验证通过后，F9.7b 已 squash 合入 master（8234a72）；F9.7c 已移到新的 master，文件内容与重排前完全一致，保留独立 PR。文档收口后的最终 CI 仍作为 F9.7c 合并门禁。
- 下一功能步骤是 F9.8 长程 Core 集成验收，本次不实施；Host/RPC/前端公共契约仍由 F9.9 交接，当前 F5.2 仍等待公共项目入口。
- 本次任务为计划、索引和开发记录的唯一写入者；F9.7b 导读已交付，本轮最终回复交付 F9.7c 模块地图、修复机制与实际验证边界。

<a name="devlog-f9.8-longterm-acceptance"></a>

## 66：F9.8 长程 Core 集成验收

### 做了什么

- 用户直接要求完成 F9.8，从最新 master `0e76d4f` 创建 `phase9-f9.8-longterm-acceptance`。只新增验收测试和记录，没有修改生产代码。
- `tests/integration/longterm.spec.ts` 组织 8 次人工回合、29 次模型请求，验证每个阶段的项目事实、人工 Gate、会话隔离和最终历史重放。
- `tests/integration/longterm/script.ts` 提供脚本化模型响应。持久 Node ID 从真实 write/modify 工具结果提取，Resource ID 从 register 结果提取；没有预设 UUID，也不从 Store 向模型注入隐藏的规划结果。
- `tests/integration/longterm/helpers.ts` 装配真实 NavoApp 和临时 Workspace，提供固定输入文件及人工确认，测试结束释放应用和清理本次临时目录。
- 同步后端计划和索引，本任务为共享文档的唯一写入者。

```text
+---------------- F9.8 NEW ACCEPTANCE ----------------+
| Goal -> Human starts Main -> Roadmap                |
|   -> Human starts A -> Resource -> Main handoff     |
|   -> Human starts B -> Blocker -> Main replans      |
|   -> Human starts C -> Resource -> Human confirms   |
|   -> Human continues B -> Human confirms completion |
+----------------------------------------------------+
```

### 关键决策

| 人工回合 | 行为与关键断言 |
|---|---|
| Main 规划 | 读取空路线、write_roadmap 创建 A→B；版本为 1，A idle、B locked，尚无 Node Session |
| A 发布 | register_resource 发布现有证据文件并 send_to_main；资源 private，回合结束仍为 idle，人工确认才解锁 B |
| Main 交接 | read_mailbox 获取报告，set_resource_access 仅授权 B；B 不自动运行 |
| B 报告阻塞 | fetch_resource 读取正文，越权 modify_roadmap 被拒绝；send_to_main 报告缺少独立验证，路线版本仍为 1 |
| Main 重规划 | 读取阻塞和路线，add_node 新增 C，旧版本 connect 被拒绝，重读版本 2 后成功连接 C→B；版本为 3，B 回到 locked 并保留 Session |
| C 补充证据 | 故意携带 A 的 Resource ID 验证 ACL 拒绝未授权读取；发布独立验证资源并报告 Main，C 保持 idle |
| Main 再交接 | 把 C 资源授权给 B；资源到位时 B 仍 locked，只有人工确认 C 后才解锁 |
| B 继续 | 同一 Session 保留之前阻塞上下文，新回合发现新资源 metadata，按 ID 读取正文后给出结果，人工确认完成 |

- 使用一个 MockLLMAdapter 队列驱动完整链路，领域服务、工具执行、文件发布/读取、状态变化均为真实实现。Main 规划与重规划通过模型工具调用进行，测试不直接写 Roadmap 或创建工作节点。
- 在每个人工边界让事件循环推进一次，断言模型请求数不变，避免只用同步状态证明“不自动运行”。检查 B 在 locked 时连已有会话也无法继续。
- 验收精确检查三个预期工具失败，其他错误均不允许；检查 4 个独立 Session、每个 Turn/Step 开闭数量、私有会话标记不跨 Session、两份资源的 owner/access/revision、Mailbox 路由，以及 Node/Roadmap 历史重放与最终快照一致。
- 对照 `deepseek-harness/packages/core/agent-loop/src/agent.ts` 的 `turn()` 与 step/turn finally 日志边界，采用事件闭合验收；不移植 inbox 自动继续。Navo 的每个新回合仍由 Human 调用 ProjectRuntime。

### 坑与发现

- 现有生产实现通过完整场景，无需功能修复。业务阻塞用 Mailbox 文本事实表达，Node 仍遵循 locked/idle/working/completing/skipped 五态，不新增 blocked 状态；工具拒绝后允许同一人工授权回合继续报告和协调。
- 资源正文来自测试预置的两份 Workspace 文件，验证发布、权限、交接和读取，不声称模型生成了这些文件。恶意 C 的已知 Resource ID 是权限攻击输入，不代表它正常拥有跨节点资源发现能力。
- 最终三个工作节点均为 completing，但 Project 仍 active；不虚构自动完成或自动归档 Project 的能力。
- 本机 `pnpm typecheck` 通过；新场景独立运行通过；完整 `pnpm test` 为 78 个文件、457 项通过。代码检查不依赖真实网络、模型凭据或桌面环境。
- [PR #30](https://github.com/likeWind221/Navo/pull/30) 的 [GitHub CI](https://github.com/likeWind221/Navo/actions/runs/35684876621) 通过（46 秒），最初据离线验收标为完成，尚未合并。后续真实模型测试发现下述未收尾问题，状态改回进行中。桌面 UI、数据库或进程重启恢复未验证；现有取消/释放矩阵继续由 F9.7 测试覆盖。

### 真实模型补充验收（2026-09-22）

- 用户要求真实模型测试，新增 `scripts/longterm.ts`，通过 `pnpm exec tsx scripts/longterm.ts` 显式运行，不接入离线 CI。沿用 Host 的 `LLM_*` 配置，实际模型为 `qwen3.8-27b`、thinking 开启、maxTokens 8192；每回合上限 16 步，关闭模型自动重试，输出回合耗时、工具名称、最终回答和实际状态，不输出凭据或推理内容。
- 运行器复用 NavoApp、Qwen adapter 和 ProjectRuntime。只由模型通过工具创建与修改路线、发布与授权资源、报告阻塞；脚本模拟 8 次 Human Turn 与人工完成确认，并检查锁定、资源可见性、会话复用和历史重建。使用预置的合成 A/B 测量及独立复测文件，不声称模型进行了实验或生成证据文件，不涉及前端和 F9.9 契约。
- 首次试跑发现脚本错误地从事件顶层筛选 turnId，导致调用摘要为空，在第 4 回合断言失败；改为从 event.data 读取后做了脚本独立类型检查，再从新项目重跑。此问题属于新验收脚本，未修改生产实现。
- 模型回复存在状态描述滞后：Main 授权资源后仍声称 synthesis locked，实际 Store 已为 idle；以真实状态和 Gate 断言验收，不把模型文本当状态事实。validation 还自主调用 update_resource 补充元数据，真实运行不限制为 Mock 的固定工具次数。
- 修正脚本后的第一次完整尝试：8 次 Human Turn、29 个模型 Step，约 357.5 秒。前 7 回合的规划、资源 ACL、Mailbox、重规划、重新锁定、版本变更均通过，没有工具错误；第 8 回合模型再次读取旧证据并报告看不到新验证资源，未产出要求的 125 ms / 93.5% 结论，验收失败。权限查询确认新资源对 synthesis 可见，但这一轮未记录请求资源快照，不能单凭模型自述判定上下文丢失或模型漏读。
- 为定位该问题，增加每次 llm-requested 系统消息包含的资源 ID 摘要，保持提示词与模型配置不变重新运行。第二次尝试在第 6 回合出现 `Resource source file is unavailable` 工具错误；模型后续恢复，另行注册并读取 evidence.txt，最终报告支持 A。严格验收在该回合结束后失败，没有到第 8 回合，因此原问题根因仍待定位，不能声称诊断已证明上下文正确送达。
- 两次有效尝试都未通过完整真实验收，未实施生产修复、未合并。真实运行还显示节点能将共享 Workspace 中的 evidence.txt 重新注册为自身资源；Registry ACL 不等于节点间文件系统隔离，本测试不作此保证。
- 本次新增脚本独立 TypeScript 检查通过；`pnpm typecheck` 和完整 `pnpm test`（78 文件、457 项）通过。离线绿灯不能覆盖上述真实模型失败，脚本保持非零退出以保留失败信号。

### 下一步

- 2026-09-22 用户在知晓真实验收失败后，明确要求建立 Bug 表并先合并本阶段。PR #30 按该授权收口；真实模型验收仍未通过，F9.8 保留进行中说明，遗留项在 [Bug 跟踪表](../Bugs.md) 的 BUG-001 至 BUG-004 中保持未勾选。文件错误的底层原因和失败 path 尚未留存，“猜测路径”仅为假设，不能视为已确认根因。
- Bug 机制与后续修复笔记规则见 [67：Bug 跟踪机制](BugInvestigations.md#devlog-bug-tracking)。合并不会关闭上述问题，也不替代真实复验。
- 2026-10-07 收口：[PR #33](https://github.com/likeWind221/Navo/pull/33) 修复 BUG-001、003、004 并补齐 BUG-002 诊断，真实 Qwen 续接 8/8 通过；BUG-002 经用户处置保持未关闭。用户确认 F9.8 标为 ✅，详见 [68：修复笔记](BugInvestigations.md#bugfix-bug-001-004-longterm)。
- F9.9 仍为待确认的公共接口交接：先明确 Host/RPC/前端契约，再开始实现。本次未修改共享通信契约和前端文件，F5.2 的公共项目接口依赖尚未交付。

<a name="devlog-resource-access-rename"></a>

## 70：Resource 访问级别 project 更名为 public

### 做了什么

- 按用户要求，把 Resource access 的 `project` 取值更名为 `public`，行为不变：`public` 表示本 Project 内所有工作 Node 可读。
- 涉及领域类型 `ResourceAccess`、访问归一化与读权限判断、事件历史校验、`set_resource_access` 工具枚举与错误消息、`fetch_resource` 描述、Main 提示词及相关测试；`backend-plan.md` 中的 ACL 描述同步更新。
- `set_resource_access` 的 `kind` 增加说明：private 仅 owner 与 Main；shared 另加列出的 node_ids；public 为本 Project 所有工作 Node；访问永不越出 Project。

### 关键决策

- 每个 Resource 本身就属于某个 Project，`project` 无法表达它与其他级别的区别；用户认为 `public` 更易理解。为避免模型或读者误解为“项目外可见”，在工具参数说明与 Main 提示中明确限定为“本 Project”。备选名 `all_nodes` 未采用。
- 读权限按两层理解：角色层（Main 可读全部、owner 可读自己的）优先判断，access 只约束其他 Node。写权限不变：仅 owner 可改元数据或删除，仅 Main 可改 access。
- Phase 9 的 Resource 元数据仍是内存状态，没有已持久化数据，因此不需要迁移或兼容旧值。

### 坑与发现

- 前端 `frontend/**` 中的 `"project"` 是工作区导航分类，与 Resource access 无关，未修改；目前也没有共享契约引用该取值。
- 历史开发记录中的 `project` 访问级别保留原文，不回改。
- PR #33 先合入 master；本 PR 变基后仅 `_docs/index.md` 冲突，已手工合并，代码无冲突。原定编号 70 被 BUG 修复笔记占用，本记录改为 72。
- 本机 Node v24.14.0：`pnpm typecheck` 通过，`pnpm test` 79 个文件 / 462 项通过（基于合入 PR #33 后的 master）。未运行真实模型。

### 下一步

- 用户审核 Draft PR 后决定合并；F9.9 跨端契约设计时直接使用 `public`。

<a name="devlog-f9.9a-project-query"></a>

## 71：F9.9a 项目查询与创建

### 做了什么

- 用户确认 F9.9 分三个子 Step 依次进行（a 查询与创建，b Human 操作入口，c 变化跟随），方法名统一带版本后缀；本记录对应 F9.9a。
- 共享契约 `rpc/project.ts` + `rpc/project/validation.ts` 新增 5 个方法：`project.list.v1`、`project.create.v1`、`project.get.v1`、`project.mailbox.v1`、`project.resources.v1`。DTO 是纯 JSON 公共类型，两端 `exactKeys` 严格校验，每个方法恰好返回 1 个 item。
- 既有 `agent.turn` 更名为 `agent.turn.v1`，只改线上方法名，导出符号 `agentTurnMethod` 不变，前端通过共享 `rpc/` 自动跟随，无需改 `frontend/**`。
- `StreamRpcServer` 在 Handler 抛出带 `failure` 的 `RpcError("remote-error")` 时原样转发该失败；其他异常仍为 `stream-failed`。客户端原本就把 error 帧还原成同样的 `RpcError`，两端对称。
- 领域：Project 增加用户命名 `name`（与 goal 独立）与 `createdAt`（取创建事件时间）；`ProjectStore` 增加 `list()` 与只允许 revision 1 的 `discard()`；`ProjectRuntime` 增加 `isMainActive`、`isNodeActive`、`nodeActions`。
- Host：`src/host/project.ts` 注册 5 个方法并负责领域对象到 DTO 的唯一转换；`src/host/project/failure.ts` 把 Project / Workspace 领域错误映射为公共失败码，未知错误记 stderr 并返回 `internal`。真实 Host 与 Mock Host 都已注册。

### 关键决策

- 版本按方法计。新增字段即出新版本，所以 `project.get.v1` 一次定型：`turnActive` 与 `actions`（run / complete / skip）在 F9.9a 就进入 v1，即使对应操作在 F9.9b 才开放，避免 F9.9b 立即升 v2。
- `actions` 由 `ProjectRuntime` 计算（它是“当前允许什么”的权威），只是提示，真正执行时仍会重新校验。节点 `status` 原样使用 NodeStore 五态，不把瞬时 `turnActive` 混入。
- 创建的原子性：先创建 Project，再绑定 Workspace，绑定失败则 `discard`。`discard` 只接受 revision 1 的 Project，Host 是唯一调用方。代价是两步之间的 await 窗口里列表可能短暂看到 `workspaceRoot: null` 的项目。
- Mailbox 按 `afterSequence` 游标分页，`limit` 1–100，Host 额外按正文字符预算（524,288）截页，保证单帧不超过 1 MB 上限；`nextSequence` 即下一页的 `afterSequence`。
- Resource 只返回元数据（含 Workspace 相对 `entryRef`），不返回正文；Human 在 F9.9 不能修改 Resource、ACL 或 Mailbox。
- 失败码集合 `ProjectFailureCode` 一次定义完整，F9.9a 实际只产生 `invalid-request`、`project-not-found`、`project-unavailable`、`workspace-conflict`、`workspace-invalid`、`internal`；Node / Roadmap 相关映射随 F9.9b 落地。
- DeepSeek Harness 参照 `packages/api/session-controller/src`：采用其 list / create / history 查询与执行、跟随分离的职责划分；不采用 search、fork、rename、selectModel、attachment，也不新增 `cancel` 方法（沿用 Stream RPC 的 cancel 帧）。

### 坑与发现

- 根 `vitest.config.ts` 只收集 `tests/**`，`rpc/tests` 需用 `pnpm exec vitest run --config rpc/vitest.config.ts` 单独运行，CI 当前不覆盖；本次已本机运行。
- `StreamRpcClient` 会先在本地校验入参，非法输入在客户端就抛 `RpcError`，不会到达 Host。
- 领域没有消息正文长度上限；超过契约 `262,144` 字符的单条正文会让输出校验失败并变成 `stream-failed`，属于已知边界。
- 本机 Node v24：`pnpm typecheck` 通过；`pnpm test` 80 文件 / 469 项通过；`rpc` 7 文件 / 43 项通过；`frontend` typecheck 通过、16 文件 / 113 项通过。未运行真实模型。

### 下一步

- Draft PR 等用户审核与 CI；合并后 F9.9a 标记 ✅，前端 F5.2 可开始接入。
- F9.9b：Main / Node Turn 流式执行与取消（`project.turn.v1`）、节点完成 / 跳过（`project.node.review.v1`）。

<a name="devlog-f9.9b-human-control"></a>

## 72：F9.9b Human 操作入口

### 做了什么

- 共享契约新增 `project.turn.v1`：入参 `{ projectId, requestId, text, target: {kind:"main"} | {kind:"node", nodeId} }`，输出直接复用已冻结的 `agent.turn.v2` 内容事件。
- 共享契约新增 `project.node.review.v1`：入参 `{ projectId, nodeId, action: "complete" | "skip", reason, reviewedRevision }`，返回更新后的 `NodeV1`。
- `rpc/project/turn.ts`：输出校验器以首个事件的 `sessionId` 为准，再委托 v2 回合状态机校验身份、顺序和终止事件。原因是 Node 首次启动前前端并不知道 Session。
- `MainSessionService`、`NodeSessionService` 新增可选的 `requestId` 与 `onEvent`，并传给 `AgentRuntime.runTurn`；`ProjectNodeTurnInput` 改为扩展 `NodeSessionMessageInput`，不再重复字段。
- Host `src/host/project/turn.ts`：Main 走 `startMain`；Node 已有 Session 时走 `continueNode`，否则走 `startNode`。RPC 的 cancel 帧中止 AbortSignal，从而只取消这一个 Turn。复核接口固定 `confirmedBy: "human"`。
- 失败映射补充 NodeError：`stale-revision` → `revision-conflict`，`invalid-state` / `node-already-bound` / `node-session-required` → `invalid-state`，等等。

### 关键决策

- 开始与继续由后端根据是否已有 Session 决定，前端只需选择目标。
- 同一 Node 已有 Human Turn 时，Host 先返回 `turn-active`，与 Main 的同类错误一致；领域层原本对 Node 抛的是 `invalid-state`。
- 不排队、不新增 cancel 方法、不新增状态。Turn 进行中节点状态仍由 NodeStore 显示为 `working`，`turnActive` 单独返回。
- 回合在出第一个事件前失败（例如项目已归档、Node 被锁定）时走 error 帧并带稳定错误码；回合开始后，模型失败按 v2 的 `turn-failed` 事件结束。
- DeepSeek Harness 对照 `session.prompt` / `session.cancel`：采用“执行流 + 取消”的划分；取消复用 Stream RPC 的 cancel 帧，不单独设方法，也不实现 Harness 的 prompt 队列（Human Gate 要求拒绝并发而不是排队）。

### 坑与发现

- `createTurnOutputValidator` 需要预先知道 `sessionId`，因此包了一层，按首帧确定 Session。
- 本机 Node v24：`pnpm typecheck` 通过；`pnpm test` 81 文件 / 475 项通过；`rpc` 7 文件 / 45 项通过；`frontend` typecheck 通过，16 文件 / 113 项通过。未运行真实模型。

### 下一步

- F9.9c：`project.follow.v1` 先推完整快照，之后整份替换。

<a name="devlog-f9.9c-project-follow"></a>

## 73：F9.9c 变化跟随

### 做了什么

- 共享契约新增 `project.follow.v1`：入参 `{ projectId }`；打开后先推送一份完整基线 `{ detail: ProjectDetailV1, mailboxSequence, resourceRevision }`，之后每次该 Project 的已提交变化再推送一整份替换帧；前端取消流后停止推送。
- 领域新增 cordis 事件 `project/changed(projectId)`，只在各状态所有者的提交点发出：ProjectStore 创建、归档/恢复、丢弃；RoadmapStore 提交历史；MailboxStore 追加消息；ResourceStore 追加事件（通过 ResourceService 注入的回调）；ProjectRuntime 在 Main/Node Turn 预留和释放时各发一次。Node 状态变化继续复用已有的 `node/event`。
- Host 新增 `src/host/project/follow.ts`，并把 DTO 构造函数抽到 `src/host/project/view.ts`，供 `project.get.v1` 与 follow 共用，避免 `project.ts` 和 `follow.ts` 互相引用。

### 关键决策

- 推送整份快照而不是增量，与 DeepSeek Harness `session.follow` 的“基线 + 替换帧”一致。前端只需用最新一帧覆盖，不需要合并逻辑。
- Mailbox 和 Resource 列表可能很长，因此不放进帧里，只给 `mailboxSequence`（最新消息序号）和 `resourceRevision`（Resource 事件数）。前端发现数值变化后，再调用 `project.mailbox.v1` / `project.resources.v1` 拉取。
- 同一事件循环里的多次变化合并成一次计算：先标记 pending，再串行重算。内容与上一帧 JSON 相同就不发，比如其他 Project 的变化或纯内部事件。
- 事件只表示“某个 Project 变了”，不携带内容，快照仍以各 Store 为准，同一事实只有一个来源。监听器只做调度，不会让 Store 的写入失败。
- 跟随本身不改变任何项目事实，也不会启动 Agent。

### 坑与发现

- 客户端主动取消时，`StreamRpcClient` 会以 `cancelled` 拒绝当前的 `next()`；测试按此断言。
- `ProjectRuntime.runReserved` 增加了 `projectId` 参数，用于发出 Turn 活动变化，行为没有其他变化。
- 本机 Node v24：`pnpm typecheck` 通过；`pnpm test` 82 文件 / 478 项通过；`rpc` 7 文件 / 46 项通过；`frontend` typecheck 通过，16 文件 / 113 项通过。未运行真实模型。

### 下一步

- 三个 PR（#35 → #36 → 本 PR）依次审核合并，每次 squash 后把下一个分支 rebase 到 master。全部合入并通过 CI 后，F9.9 与三个子 Step 标记 ✅。
- 前端 F5.2 可以基于 `project.list/create/get.v1` 开始接入，地图实时刷新使用 `project.follow.v1`。

<a name="devlog-f9.10-goal-confirm"></a>

## 74：F9.10 项目目标确认与规划前置

### 做了什么

- 共享契约（直接改 v1）：`ProjectCreateInput.goal` 与 `ProjectSummaryV1.goal` 改为 `string | null`。`goal` 键必须存在；值为 `null` 表示“目标待确定”；非 null 时仍要求非空白且不超过 `PROJECT_GOAL_MAX_CHARS`（8000）。没有新增其他方法或字段。
- Project 领域：`project-created.goal` 可为 null。新增事件 `project-goal-set { goal }`，以及 `ProjectStore.setGoal`：拒绝空白或超长目标（`invalid-goal`），拒绝已归档 Project（`project-unavailable`）。成功后 revision 加 1，并发出 `project/changed`，所以 follow 流会推送新快照。投影器可从事件历史重建目标，并在回放时再次校验目标长度和 Project 状态。
- Roadmap 领域：`RoadmapStore.create` 在 Project 目标为 null 时抛 `goal-required`。这是“无目标不能生成初始 Roadmap”的硬保证，绕过工具直接调用也会被拒。
- 新 Main 工具 `set_project_goal`（`src/tools/builtins/project/goal.ts`）：只允许 Main 调用，目标先 trim 再写入。当前 Project 已有 Roadmap 时拒绝，并提示目标已锁定、不要重试。工具在 `app.ts` 中注册，并加入 `MAIN_AGENT_TOOL_NAMES`。
- `write_roadmap`：在解析提案前先检查目标；目标为 null 时返回“目标未确认，先复述目标、等用户同意、用 set_project_goal 记录后再规划”。描述同步说明了这一前置条件。
- Main 系统提示词：`<project-context>` 新增 `goalStatus`（`"not yet confirmed"` / `"recorded"`），目标为空时显式输出 `"goal": null`。删除了旧指令“read_roadmap 报告没有 Roadmap 就 write_roadmap”，改为按用户确认的五种情况规定行为。用户的一次确认同时覆盖“采用目标”和“开始规划”。
- Node 上下文 `projectGoal` 的类型放宽为 `string | null`。生产环境中 Node 只在 Roadmap 之后出现，此时目标必定非空，所以没有为此新增运行时分支。
- 真实模型验收脚本 `scripts/goal.ts`：五个场景，每个场景使用独立 Project 和 Workspace；可以用参数只跑一个场景；证据写入 `NAVO_EVIDENCE_DIR`。

### 关键决策

- **直接修改 v1，不升 v2**：`project.*` 目前没有前端消费者（`frontend/**` 中未引用 `ProjectSummaryV1` / `project.create`）。前端 F5.2 是第一个消费者，并与本 Step 并行开发；升版本只会多出一套没有人用的 v1。
- **目标锁定由工具检查，“无目标不规划”由 RoadmapStore 检查**：Roadmap 依赖 Project，而 ProjectStore 不知道 Roadmap 的存在，所以锁定判断放在唯一的写入方 `set_project_goal` 中。Host 不提供设置目标的 RPC，因此这就是锁定的唯一入口。以后若开放 Human 改目标，需要把锁定判断移到一个同时依赖两个 Store 的协调层。
- **目标锁定的层级（审阅后补记，代码不改）**：
  - **现状**：“Roadmap 生成后锁定目标”的判断写在 `set_project_goal` 工具里（`src/tools/builtins/project/goal.ts`，执行时先查 `ctx.roadmaps.get(projectId)`）。`ProjectStore.setGoal` 本身不检查 Roadmap。
  - **为何不放进 Store**：RoadmapStore 已经依赖 ProjectStore（`static inject = ["projects", "nodes"]`，创建时读取 Project 状态和目标）。如果 ProjectStore 反过来查询 Roadmap，就会形成 Project ↔ Roadmap 的循环依赖，也会让 Project 领域知道它的下游。
  - **为何当前安全**：`set_project_goal` 是改目标的唯一入口。Host 没有设置目标的 RPC，Node 也没有这个工具，其他生产代码不会调用 `setGoal`。工具执行是同步的，检查 Roadmap 与写入目标之间没有 await，不存在并发窗口。
  - **后续**：做“Roadmap 后修改目标并重规划”时，需要新增一个同时依赖 ProjectStore 和 RoadmapStore 的协调服务，由它统一负责改目标、锁定判断和重规划；工具和以后的 Human RPC 都只调用这个服务。
- **领域常量重复一次**：`src/project/model.ts` 与 `rpc/project.ts` 各定义一次 `PROJECT_GOAL_MAX_CHARS = 8000`。`rpc` 是独立包，`src` 领域层也从不依赖 `rpc`，所以两边各守自己的边界。
- **“一律再确认”只写在提示词里，工具不检查回合来源**：Main 的回合只能由 Human 通过 `project.turn.v1` 发起，所以不需要像 Harness 那样做 direct-human 鉴权。“用户已同意”属于语义判断，系统无法硬性校验，只能由提示词约束，并靠真实模型验证。
- **一次确认可以连续执行写目标和规划**：提示词要求同意后先调用 `set_project_goal`（目标不同或尚未记录时），再在同一回合内调用 `write_roadmap`。

#### DeepSeek Harness 对照（只读，本机 `D:/Program/AgentProgram/deepseek-harness`）

- `packages/goal/tool-goal/src/index.ts`：`create_goal` 的描述允许模型“从直接的人类请求推断目标意图”，不要求用户明确说出“创建目标”。策略文字通过 `ctx.systemPrompt.section({ name: 'tool:goal' })`，由工具插件注入系统提示词。前置条件失败时抛出带 code 的 `HarnessError`（如 `GOAL_TOOL_INVALID_UPDATE`）。
- `packages/goal/tool-goal/src/authority.ts`：`requireDirectHuman` 检查当前回合里是否有 `source.kind === 'user'` 的消息，没有就拒绝状态变更。
- `packages/core/agent-loop/src/tool-calls.ts`：工具失败会写成 `isError: true` 的 tool result 返回给模型，回合继续，由模型自行修正。
- 采用：工具前置条件失败时返回 `ToolExecutionError`，附带面向模型、可执行的下一步说明（与 Harness 的 isError 结果相同，模型在同一回合内修正）。目标由模型从人类请求中提取。
- 不采用：（1）不使用系统提示词分段注册机制。Navo 的 Main 提示词由 `profile.ts` 统一组装，规则直接写在其中。（2）不实现 `requireDirectHuman`：Main 回合只能由 Human 发起，不存在自动续跑的回合。（3）不采用 Harness“推断出意图就直接创建目标”的做法，F9.10 要求先复述目标并取得用户同意。（4）不提供 get/update/pause/complete 等目标生命周期，本 Step 只做“设置一次，Roadmap 后锁定”。

### 坑与发现

- 新增 Main 工具后，所有直接装配 Main 的测试 helper 都要注册 `SetProjectGoalTool`：AgentRuntime 遇到未注册的 `toolNames` 时会让回合失败。
- 真实模型（`qwen3.8-27b`，开启 thinking，内网默认端点）结果见下表，两轮共 16 个回合全部符合预期。
- 第 1 轮“提取目标”场景的第 2 回合里，模型输出了一个格式错误的工具名（`write_\n<parameter=reason`）。系统把它当作工具失败返回给模型，模型随后正确调用了 `write_roadmap`，属于模型格式抖动，与本 Step 无关。
- 第 1 轮“提取目标”场景的第 1 回合，模型同时提出了澄清问题和目标草案，并等待确认，没有提前写目标或规划，符合情况 3。
- 第 2 轮“提取目标”场景：第 1 回合的目标草案附带三个范围问题，用户只回复“对，就按这个目标”。模型写入的目标把它自己建议的范围倾向（以 Agent 运行时记忆为主线，聚焦 2023–2025）也并入了，文字与草案不完全一致。这仍在“用户同意”的语义范围内，但说明写入的目标可能与复述原文有差异；系统无法硬性校验，后续可以考虑把写入的目标回显给用户。
- 第 2 轮“情况 1”第 2 回合中 `write_roadmap` 被调用两次：第一次提案校验失败，第二次成功。“情况 2”第 2 回合再次出现了格式错误的工具名，随后恢复。
- `web_search` 在脚本中报告服务不可用：`createApp` 没有注册搜索 adapter，与本 Step 无关。
- `scripts/longterm.ts` 已在 PR 审阅后适配，见下方“审阅后追加”。离线的 `tests/integration/longterm` 使用 Mock 模型，不受影响。
- `src/tools/builtins/roadmap/write-roadmap.ts` 原有 334 行，本次增至 342 行。文件仍只包含单个工具的 schema、提案解析和错误映射，变化原因单一，暂不拆分。

#### 真实模型五场景结果

运行命令为 `npx tsx scripts/goal.ts`，2026-10-08 连续跑了两轮，两轮的 `failed` 均为 `[]`。每个场景按预期断言 Project 目标、revision 和是否已有 Roadmap；回复文本由人工审阅。下表行为描述取自第 1 轮，第 2 轮结论相同。

| 场景 | 预填目标 | 用户输入 → Main 行为 | 第 1 轮 | 第 2 轮 |
|---|---|---|---|---|
| 打招呼 | 无 | “你好！今天过得怎么样？” → 正常寒暄，提示可以一起定目标；无工具调用，无目标，无 Roadmap | 通过 | 通过 |
| 情况 1 预填目标执行规划 | RAG 评测方案 | “执行规划” → 只调用 read_roadmap，复述预填目标并问“是否以该目标开始规划”；“同意…” → 直接 write_roadmap（目标未改，revision 1，7 个节点） | 通过 | 通过 |
| 情况 2 意图冲突 | RAG 评测方案 | 向量库选型需求 → 用表格列出差异，给出“合并版/替换版”两个修订目标并请求确认；“确认…” → set_project_goal（revision 2）后 write_roadmap（8 个节点） | 通过 | 通过 |
| 情况 3 无预填提取 | 无 | 综述需求 → 提出澄清问题和目标草案并请求确认（未写入）；“对，就按这个目标…” → set_project_goal 后 write_roadmap（7 个节点） | 通过 | 通过 |
| 意图含糊 | 无 | “帮我搞点东西吧” → 只追问方向、问题和范围，不提议目标；无工具调用 | 通过 | 通过 |

### 审阅后追加（PR #38 审阅意见）

#### 改动

- **长程脚本适配**：`scripts/longterm.ts` 把原 `1-plan` 拆成两个回合。
  - `1a-confirm`：发送原规划请求原文，断言回合结束后没有 Roadmap、没有节点、目标未变。
  - `1b-plan`：用户明确同意后，附上同一请求再执行。断言保持原样，另加一条“目标未变”。
  - 后续 2–9 的 label、断言和依赖都没有改。Human 回合数从 9 变为 10，但 `sessions === 4` 的断言不受影响。
- **收紧目标写入**（`src/project/profile.ts`）：
  - 提出目标时，要把开放问题与目标分开写，目标不得预设这些问题的答案。
  - 写入的目标可以比复述更简洁，但不得加入用户未明确确认的范围取舍、假设、默认值或开放问题的答案；用户没回答的问题和 Main 自己的倾向不写进目标，或者先追问再写。
  - `set_project_goal` 成功后，必须在当次回复中以“Recorded goal:”（按用户语言）原文回显已记录的目标。
  - `set_project_goal` 的工具描述同步写入这两条约束。
- **两条因真实运行暴露问题而新增的提示词规则**：
  1. “一个本身要求规划、建节点或持久化计划的请求，无论多详细或紧急，都不算同意。”起因：第一次真实重跑 longterm 时，`1a-confirm` 回合直接调用了 `write_roadmap`（详见下文）。
  2. “同意在整个回合内有效：工具名格式错误、工具未知或提案无效导致调用失败时，修正后重试，不要再次向用户征求同意。”起因：goal 第 5、6 轮中，格式错误的工具名触发了 ToolService 的报错 `Tool '...' is not allowed for this Turn.`，模型把它误读为“平台拦截规划”，于是停下来请求用户再确认，导致规划没有落盘。
- **验收脚本加强**：`scripts/goal.ts` 情况 3 的第 1 句改为同时要求“目标草案 + 不确定的范围问题”，确保触发“草案附带开放问题、用户只回一句‘对，就按这个目标’”的情形。每个回合额外输出三项：
  - `goalSet`：本回合 `set_project_goal` 是否成功；
  - `echoed`：回复在去掉 Markdown 符号与空白后是否包含已记录目标原文；成功写入目标时，它计入 `ok`；
  - `scopeFlags`：写入目标是否含“中文/英文/2023–2025/主线”等关键词，只作人工审阅提示，不计入 `ok`。
- **离线测试**：在 `tests/project/session.spec.ts` 中补充上述各条提示词规则的断言。

#### 真实模型结果（2026-10-08，`qwen3.8-27b`，开启 thinking）

**longterm**（`npx tsx scripts/longterm.ts`）

| 运行 | 提示词版本 | 结果 | 说明 |
|---|---|---|---|
| L1 | 仅收紧目标写入 | **失败**，位置 `1a-confirm` | Main 调用 `read_roadmap` 后直接 `write_roadmap` 建了 2 个节点，触发断言“1a-confirm planned before the Human agreed”。判断为行为回归，不是断言过时：英文请求里带有 “Use tools to persist the plan” 这类强指令，Main 把它当成了同意。因此新增了上面的规则 1，脚本断言没有放宽。 |
| L2 | 加入规则 1 | **通过**，10 个回合约 684 秒 | `1a-confirm` 只调用 `read_roadmap`，复述记录的目标和拟建的两个节点后，问 “Shall I start planning…”；`1b-plan` 调用 `write_roadmap`。后续回合全部通过，最终 roadmapRevision 3，3 个节点均为 completing。 |
| L3 | 最终版（加入规则 2） | **通过**，10 个回合约 386 秒 | `1a-confirm` 只调用 `read_roadmap`；`1b-plan` 调用 `read_roadmap` 后 `write_roadmap`；模型共 31 步，最终状态与 L2 相同。 |

**五场景**（`npx tsx scripts/goal.ts`）。第 1、2 轮是收紧前的结果，见上表。

| 轮次 | 提示词版本 | failed | 说明 |
|---|---|---|---|
| 第 3 轮 | 中间版本 | 作废 | 被中止的旧进程的 tsx 子进程仍在运行，与新进程同时写同一个日志和证据目录，记录交叉污染，不计入结论。 |
| 第 5 轮 | 规则 1，无规则 2 | `["prefilled-conflict"]` | 情况 2 第 2 回合：`set_project_goal` 成功并回显目标后，遇到格式错误的工具名报错 “not allowed for this Turn”，模型称“平台拦截”，重新请用户确认，没有建 Roadmap。 |
| 第 6 轮 | 规则 1，无规则 2 | `["extract-goal"]` | 情况 3 第 2 回合出现同一现象。 |
| 第 7 轮 | 最终版 | `[]` | 情况 2、情况 3 的第 2 回合都出现了格式错误的工具名，模型在同一回合内重试成功。 |
| 第 8 轮 | 最终版 | `[]` | 同上。另外情况 2 中 `write_roadmap` 因提案校验失败重试了一次。 |

第 7、8 轮各场景的结论：

- **打招呼、意图含糊**：没有调用任何工具，没有写目标，没有建 Roadmap。
- **情况 1**：先复述目标请求确认，同意后只调用 `write_roadmap`，目标未变。
- **情况 2**：列出差异并给出修订目标；确认后 `set_project_goal`（revision 2），回显目标，再建 Roadmap。

**情况 3：写入目标与复述原文对照（最终版）**

| 轮次 | 第 1 回合复述的草案（摘要） | 写入的目标 | 是否回显 | 是否含未确认的范围取舍 |
|---|---|---|---|---|
| 第 7 轮 | “撰写一份关于 LLM Agent 长期记忆机制的综述，系统覆盖主流方法（记忆构建、存储、检索、更新/遗忘等）与评测基准（benchmark 体系），产出结构化的综述文稿。”另附 5 个范围问题（RAG 边界、时间范围、基准范围、语言篇幅、深度） | 与草案相同，只删去“（benchmark 体系）”，更简洁 | 是，“Recorded goal:” 后原文回显 | 否，`scopeFlags` 为空。回复中明确说明“范围问题你没有逐条回答，因此我没有把它们写进目标”，并把它们放进“范围与大纲确认”检查点节点 |
| 第 8 轮 | “撰写一份……综述，系统梳理主流长期记忆方法（记忆架构与存储形式、写入/检索/整合/遗忘等记忆操作、代表性开源框架）与主流评测基准和数据集，产出一份带完整参考文献的成文文档。”另附 6 个范围问题 | 与草案逐字一致 | 是 | 否，`scopeFlags` 为空。未回答的 6 个问题列为“仍未回答”，没有写进目标 |

对比：第 2 轮（收紧前）写入的目标并入了 Main 自己建议的“以 Agent 运行时记忆为主线、聚焦 2023–2025”，见上文。最终版在两轮中都没有再出现这种情况。第 5、6 轮情况 3 的写入目标同样等于草案，未带未确认取舍（第 6 轮回显正确，但规划因上述误读而没有落盘）。

#### 仍存在的边界

- 提示词行为只是抽样验证（最终版五场景 2 轮、longterm 1 轮），不是确定性保证。
- `qwen3.8-27b` 经常输出 `write_
<parameter=...` 这种格式错误的工具名（最终版两轮共出现 4 次），这是模型或适配层的工具调用格式问题，本 Step 只靠提示词让模型重试。ToolService 对未知工具的报错是 “not allowed for this Turn”，容易被误读为权限拦截；是否把它改成 “unknown tool” 属于内核改动，不在本 Step 处理。

### 下一步

- 由主规划在 `_docs/index.md` 登记本记录，并同步 `frontend-plan.md` 中 F5.2 的后端依赖状态。
- 后续 Step：Roadmap 生成后修改目标，以及据此重规划（涉及把锁定判断移到协调层）。
- 可考虑把 ToolService 对未知工具的报错文案和权限拒绝区分开，并排查 qwen 适配层为何产生格式错误的工具名。
- 进入 F10.0 持久化与验证设计收口；`project-goal-set` 事件需要纳入持久化范围。

<a name="devlog-f10-0-design"></a>

## 78：F10.0 持久化与验证设计收口

本记录合并整理前编号为 69（F10 初始规划）与 80（F10.0 设计收口及后续修订）的两篇记录；初始规划放在文末附录。

> 状态：设计记录，2026-10-10 经用户确认（D2 位置、D4 损坏处理、D7/D9 验证语义按用户意见修订）。2026-10-15 经用户决定撤销 D7–D9 的独立验证者设计，改由 Main 判断完成，见 D10；同日补充完成信号、复盘判定与两种推进模式，见文末 D11。同日为修复 BUG-010 删除控制节点，见 D12。本 Step 不修改生产代码。

### 做了什么

只读盘点 Navo 当前内存状态与领域事件，并调研 DeepSeek Harness 的会话持久化、检查点与崩溃恢复源码，确定 F10.1–F10.6 的设计约束：持久化范围、写入成功的含义、重启恢复与中断处理规则、验证结论的含义与失效条件、验证者权限，以及验证结论与 Human 完成确认的关系。

#### 现状盘点（2026-10-09 master）

| 状态所有者 | 内存结构 | 事实形态 | 已有可信重建入口 |
|---|---|---|---|
| `ProjectStore` | `Map<ProjectId, ProjectEvent[]>` | `project-created` / `project-goal-set` / `project-archived` / `project-reopened` | `restore(projectId, history)` |
| `NodeStore` | `Map<NodeId, NodeEvent[]>` | 11 种 Node 事件，revision = 事件序号 | `restore(nodeId, history)` |
| `RoadmapStore` | 历史 + 快照 Map | `roadmap-created` / `roadmap-changed`，带 `baseRevision` | `restore(projectId, events)` |
| `MailboxStore` | `Map<ProjectId, ProjectMessage[]>` | 每 Project 连续 `sequence` | `restore(projectId, history)` |
| `ResourceStore` | 历史 + 状态 + 顺序 Map | 4 种 Resource 事件，按 Project `sequence` | `restore(...)` |
| `WorkspaceStore` | `byProject` / `byRoot` | Project → 根目录绑定，**无事件** | 无 |
| `SessionStore` | 事件 Map + Surface Map | 11 种 Session 事件；Surface 由事件投影派生 | 无 |
| `ProjectRuntime` | `activeMains` / `activeNodes` + AbortController | 瞬时运行时事实 | 不适用 |

关键发现：

- 所有领域写入都是**同步**的“校验 → 写 Map → emit”。Roadmap 的 `create` / `change` 在一次调用里依次提交 Node 批次、Roadmap 历史和 `unlockReady` 产生的 Node 解锁，分三次写入不同 Store。因为全程同步，现在等价于原子提交；一旦改成异步落盘，就会出现中间状态。
- Workspace 绑定是唯一没有事件、只有 Map 的事实，重启后无法从其他事件推出。
- Surface 只依赖 Session 事件中的 surface op，可以从事件重放派生，不需要单独保存。
- 目标锁定（Roadmap 已存在时拒绝 `set_project_goal`）读取的是 RoadmapStore，因此恢复顺序必须保证 Roadmap 先于任何 Main Turn 恢复。用户对目标的“同意”只存在于 Main Session 消息中，属于 F10.2 范围。
- 运行环境：Node v24.14.0，根包 `engines.node >= 24`，内置 `node:sqlite` 可用。Host 由 Electron 44 以 `process.execPath` 子进程启动，Electron 自带 Node 版本对 `node:sqlite` 的支持需在 F10.1 实测。

### DeepSeek Harness 对照（只读，本机 `deepseek-harness/`）

| 源码 | 机制 | 采用 / 不采用 |
|---|---|---|
| `packages/session/session-persistence/src/index.ts`、`coordinator.ts` | 持久化单元就是现有 `SessionEvent` 日志，不另设存储消息类型；不变量：仅追加、连续 seq、无损 JSON、`append` 在批次持久后才返回 | **采用**：持久化单元就是现有领域事件；仅追加、连续 revision/sequence、可 JSON 序列化；返回成功即已持久 |
| 同上 `write-behind.ts` | 固定窗口批量写 + `session/flush` 屏障，被拒绝的写入保留事件暂停重试 | **不采用**：Harness 为流式高频事件优化。Navo 领域变更是低频的人机节奏，流式增量本来就不进入 Session 事件，逐次同步事务更简单，且天然满足下一行的检查点要求 |
| `packages/session/session-checkpoint-policy/src/index.ts` | 模型请求发出前、顶层工具正文执行前、每个步骤边界，必须先持久化；检查点失败则阻止执行 | **采用语义**：`llm-requested`、`tool-call-requested` 必须持久成功后才调用模型或执行工具；写入失败即回合失败。通过同步写穿透实现，不另建检查点插件 |
| `packages/core/session/src/repair.ts` | `interruptedTurnClosers`：保留中断尾部，不截断；为未结束的调用追加 `TOOL_NOT_STARTED` / `TOOL_OUTCOME_UNKNOWN` 错误结果，再补 step 结束和 interrupted 的 turn 结束；时间戳沿用最后一条真实事件 | **采用**：F10.3 的中断收尾完全按此形态，见 D6。**差异**：不新增 `interrupted` 结束状态，改用既有 `failed` + 错误码，避免修改公共事件契约 |
| `packages/session/session-persistence-sqlite/README.zh.md` | 单库保存所有会话；拒绝而不是迁移不属于自己的数据库 | **采用**：单一 SQLite 文件；schema 版本不匹配时拒绝启动 |
| `packages/storage/storage-domain/README.zh.md` | 读取取自内存权威状态，每次写入 resolve 前已持久，再发出变更事件 | **采用**：内存 Map 继续作为读模型；写入顺序为“落盘成功 → 更新 Map → emit” |
| `packages/util/atomic-write/` | 原子替换文件 + 跨进程写锁 | **不采用**：数据库事务已经提供原子性；Resource 实体文件仍由既有 Workspace 写入路径负责 |

### 关键决策

#### D1 持久化范围

| 保存 | 所属子步骤 |
|---|---|
| Project 事件（含 `project-goal-set`、归档 / 重新打开） | F10.1 |
| Project → Workspace 根目录绑定（新增为持久事实，随 `project-created` 同一事务写入） | F10.1 |
| Node 事件、Roadmap 事件（含 `baseRevision` 与 reason） | F10.1 |
| Mailbox 消息、Resource 事件（元数据与 access） | F10.1 |
| Session 事件：消息、工具调用与结果、turn/step 边界、错误、上下文观察 | F10.2 |
| 中断收尾事件（由 D6 合成，与普通事件同一张表） | F10.3 |
| 验证结论 | F10.4 |

| 不保存 | 原因 |
|---|---|
| 流式文本 / 思考增量 | 不是领域事实；完成的 assistant 消息已经是事件 |
| Surface、Roadmap 快照、Resource 状态等投影 | 由事件重放派生；快照是以后可能需要的性能优化，不是事实 |
| `activeMains` / `activeNodes`、AbortController、follow 订阅 | 进程级瞬时状态，无法跨进程恢复 |
| 模型端点、API Key 等运行配置 | 仍由 Host 启动配置提供，不写入项目数据库 |
| Resource 实体内容 | 已在 Workspace 的 `.navo/assets` 等位置，数据库只保存元数据与 `entryRef` |

#### D2 存储介质与位置

- **只用单一 SQLite 文件**，使用 Node 内置 `node:sqlite` 的同步驱动，不引入原生依赖。选型条件：单用户单机、只有一个 Host 进程写入；一次操作跨多个领域需要原子提交；不能给用户增加安装与运维负担。

| 选项 | 结论 | 理由 |
|---|---|---|
| SQLite | 采用 | 嵌入式零服务；支持跨表事务；WAL + `synchronous=FULL` 保证提交后断电不丢；单个本地用户的写入量远低于其上限 |
| MySQL | 不需要 | 解决多客户端、多用户经网络共享写入，Navo 没有此需求；需要用户安装并维护独立服务，不适合桌面应用。未来做云端协作或多设备同步时再评估服务端数据库 |
| Redis | 不需要 | 主要用于缓存与短期协调；Navo 读模型已是进程内 Map，再加缓存层没有收益；RDB/AOF 不提供跨领域关系事务，不适合作主存储 |
| 纯 JSONL | 不单独采用 | 适合“一会话一份日志”（Codex、Claude Code 的会话存储），但 Navo 一次变更跨多个领域，无法多文件原子提交 |

- 位置仿照 Codex（`~/.codex`）与 Claude Code（`~/.claude`），放在**用户主目录 `~/.navo/navo.db`**，可用环境变量 `NAVO_HOME` 覆盖（测试与真实模型验收使用）。数据归属用户而非某个前端外壳，Host 脱离 Electron 单独运行时也能读到同一份数据。
- 与 Project 工作目录下的 `<workspace>/.navo/` 区分：`~/.navo/` 保存全局状态（项目列表、各领域事件、会话、验证结论）；Workspace 的 `.navo/` 仍只保存该项目的 Resource 实体文件。
- 不采用“每 Project 一个库 + 全局索引”：项目列表必须在打开任何 Workspace 之前读出，跨 Project 的根目录唯一性需要全局事实源，两套库会形成可以各自修改的事实源。代价是 Project 目录拷贝到别处时不会带走项目历史。
- 表的形态（按领域分表，还是一张事件表加 `domain` 列）在 F10.1 决定，不在这里固定。约束是：事件以 JSON 文档保存原样结构；按 `(所有者 ID, revision/sequence)` 唯一，并在写入时强制连续。

#### D3 写入成功的含义

> 一次公开写操作返回成功，当且仅当该操作产生的全部事件已在同一个已提交的 SQLite 事务中持久保存。

- 顺序：在内存中校验并生成事件草稿 → 开启一个事务写入**本次操作的全部事件** → 提交 → 更新内存 Map → emit。
- 事务失败（磁盘满、约束冲突、连续性冲突）时，内存不变、不 emit，调用方收到可序列化的持久化失败，不存在“内存成功但未落盘”的中间态。
- 一次 Roadmap 变更产生的 Node 批次、Roadmap 事件和 `unlockReady` 解锁必须合并成**同一个事务**。这是 F10.1 需要改造的地方：先把 unlock 计算并入提交前的批次，再一次性提交。
- 连接配置：WAL 加 `synchronous=FULL`，保证已提交事务在断电后仍然存在；事务使用 `BEGIN IMMEDIATE`，所有写入经过同一个存储所有者串行执行。
- Resource 写入顺序：先写实体文件，再提交元数据事件。事件提交失败只会留下无人引用的文件；反过来的顺序则会出现引用不存在的文件，所以禁止。
- 模型请求与工具执行之前的事件（`llm-requested`、`tool-call-requested`）也遵守 D3，写入失败即回合失败，不调用模型、不执行工具（对应 Harness checkpoint policy）。

#### D4 重启恢复

- Host 启动时打开数据库并检查 schema 版本；数据库无法打开、版本未知或更高时拒绝启动并报告，不自动迁移。这一层失败意味着没有任何数据可信，继续运行可能写坏数据。
- 按依赖顺序重放：Project → Workspace 绑定 → Node → Roadmap → Mailbox → Resource → Session → 验证结论。全部经过各 Store 现有的可信 `restore` 入口，复用其校验。
- 重放过程不调用模型、不执行工具、不 emit 业务变更通知，也不产生任何新事件，唯一例外是 D6 的中断收尾。
- **单个 Project 的事件校验失败只隔离该 Project**：不加载进内存，原始数据保持不动，不截断、不自动修复；其他 Project 正常工作。该 Project 在列表中显示为“无法恢复”并附原因（领域、事件位置、错误码）。SQLite 事务不会留下半写记录，校验失败只可能来自程序缺陷或手工改库，影响范围应限制在出问题的 Project，而不是让整个桌面应用无法启动。
- 列表中的“无法恢复”状态属于公共契约变更，F10.1 实施时按共享契约流程单独提出，并交由前端计划展示。
- Workspace 根目录在重启后丢失或被移动时，Project 照常恢复，但在使用 Workspace 的位置返回 `workspace-unavailable`；不重新创建用户目录。
- Host 进入 ready 状态之前恢复必须全部完成，前端看到的第一份项目列表就是恢复后的状态。

#### D5 恢复后的 Human Gate

- 恢复后不自动启动任何 Main、Node 或验证者回合，也不自动续跑中断的回合。
- 跨进程不保留 active Turn 事实：重启后所有 Project 都处于“没有 active Turn”的状态。

#### D6 中断处理（F10.3）

在恢复阶段、Host ready 之前，对每个尾部未闭合的 Session 回合追加确定性的收尾事件，与该 Session 的普通事件一起在一个事务中提交：

1. assistant 消息中的工具调用如果没有对应的 `tool-call-requested`，补一条错误工具结果，错误码 `tool-not-started`。
2. 有 `tool-call-requested` 但没有结果的调用，补一条错误工具结果，错误码 `tool-outcome-unknown`，并说明工具可能已部分执行，**不会重试**。
3. 未闭合的 step 补 step 结束事件；回合补一条 `source: "runtime"`、错误码 `interrupted` 的错误事件，再补 `turn-ended { status: "failed" }`。
4. 时间戳沿用最后一条真实事件，序号接续，保证同一份日志总是得到相同的收尾结果。
5. 对应 Node 如果仍是 `working`，追加 `work-ended` 回到 `idle`，与 Session 收尾在同一事务中提交。

选择 `failed` + `interrupted` 错误码而不新增 `TurnEndStatus`：前端已经能展示 failed 和错误事件，不需要修改 `agent.turn.v2` 公共契约。如果以后需要在 UI 中把“中断”和“失败”区分开，再走共享契约流程。

#### D7 验证结论的含义（F10.4）

> 已于 2026-10-15 撤销，由 D10 取代；以下保留原设计作为历史。

**含义**：“通过”是独立只读验证者的**参考意见**——它判断目标 Node 当前版本满足目标与完成标准；“不通过”同理。结论只对“这个 Node、这个 revision、验证者实际检查过的内容”负责，不是真理证明，也**不是完成的前置条件**。是否完成始终只由 Human 决定（见 D9）。

验证结论是一条只追加的记录：

```
VerificationVerdict {
  id, projectId, nodeId,
  nodeRevision,                      // 验证时目标 Node 的 revision
  outcome: "pass" | "fail",
  reason,                            // 验证者提交时必填，由验证者自行归纳
  evidence?: EvidenceRef[],          // 可选，仅用于追溯
  verifierSessionId, timestamp
}
```

- 证据可选，可以引用 Resource、Workspace 文件路径或 Mailbox 消息，只用于让 Human 与 Main 追溯验证者看了什么；不要求“通过”必须带证据，避免为通过验证而额外登记资源。
- 结论本身不改变 Node 状态、不改变 revision、不启动任何 Agent。
- 只有 work Node 需要验证；control Node（人工开始 / 结束 / 确认）不需要。
- **当前有效结论**：目标 Node 最新的一条结论，且其 `nodeRevision` 等于 Node 当前 revision；否则为过期结论，只保留为历史。Node 的任何新工作都会产生 `work-started` / `work-ended` 使 revision 增加，因此新工作会自动让旧结论过期。
- 失效只看 Node revision，不追踪证据 Resource revision 或文件哈希：结论不拦截任何操作，过期只用于提示，按最简实现。

#### D8 验证者的权限（F10.5）

> 已于 2026-10-15 撤销，由 D10 取代；以下保留原设计作为历史。

- 复用同一个 AgentRuntime，新增只读、最小权限的 `verifier` Profile，不新增执行引擎。
- 每次验证使用一个**新的** Session，绑定 `(projectId, nodeId)`；不复用 Node 自己的 Session，避免执行者的上下文影响判断。
- 可见内容：目标 Node 的目标与完成标准、Project 目标、目标 Node 的 Mailbox 往来、Resource 读取（`project` / `shared` 访问范围，加上目标 Node 拥有的 `private` 资源）、Workspace 中 `.navo/` 以外文件的只读读取。
- 不可用：shell、edit、write、Resource 注册 / 修改 / 删除 / 改 access、Roadmap 修改、`send_to_main`、`set_project_goal`、网络工具。
- 唯一的写操作是 `submit_verdict`，只能针对被指定的 Node，一个验证回合最多提交一次。
- 验证回合同样只能由 Human 发起，受取消、失败释放和 D6 中断规则约束。验证回合**不**产生 `work-started`，不改变目标 Node 的 revision。
- 启动验证需要一个面向桌面的入口，属于公共契约变更，F10.5 实施时先停下来，按共享契约流程单独确认。

#### D9 验证结论可见与失败重规划（F10.6）

> 已于 2026-10-15 撤销，由 D10 取代；以下保留原设计作为历史。

- **不设完成门禁**：Human 确认完成与跳过都不受验证结论约束。即使没有结论、最新结论为“不通过”或已过期，用户仍可确认完成；界面最多提示当前结论状态。
- PRD 原则“执行结果不能由执行者自行宣布为完成”仍成立：Node 不能完成自己，验证者只提交意见、不能完成 Node，Main 没有完成权限。
- Main 通过 `read_node` 看到当前结论、是否过期和最近的历史结论（含理由与证据引用）。“不通过”时 Main 用既有 `modify_roadmap` 安排补救；结论不会自动触发 Main 回合。
- 前端交接：`project.node.review.v1` 现要求 `reason` 为非空文本（`rpc/project/validation.ts`）。“一键完成”无需修改契约，由前端按钮自动填默认理由（如“用户确认完成”）；由后续前端 Step 落实。

### 坑与发现

- “可重建”不等于“已持久”：现有 Store 的 `restore` 只证明给定历史能算出状态，F10.1 的验收必须真正关闭并重启 Host 进程后读回旧数据（沿用 [56](ProjectRuntime.md#devlog-persistence-plan) 的约定）。
- 现有观察事件是在内存提交后才通知，订阅事件去写库会让“调用返回成功”早于落盘，违反 D3。持久化必须位于提交路径内，不能做成事件监听者。
- Workspace 绑定没有事件，是盘点中唯一会在重启后无法推出的事实，F10.1 需要补上。
- Harness 的中断收尾使用独立的 interrupted 状态；Navo 为不改公共契约选择了 failed + 错误码，这是有意的差异，见 D6。
- 初稿曾设计“没有当前有效的通过结论就拒绝完成”的门禁与“通过必须引用资源”的证据要求；用户审阅指出 Human Gate 才是最终决定，验证只应提供参考意见，两者均已撤销（D7、D9）。

### 用户确认结果（2026-10-10）

1. **D2**：只用 SQLite，位于 `~/.navo/navo.db`，可用 `NAVO_HOME` 覆盖。
2. **D4**：仅数据库 / schema 层失败拒绝启动；单个 Project 损坏只隔离该 Project。
3. **D7 / D9**：验证结论是参考意见，理由由验证者填写、证据可选、过期只看 Node revision；取消完成门禁，Human 一键即可完成。

### 明确不做

- 不修改生产代码、测试或前端；不选定表结构细节与 SQL。
- 不做数据库迁移框架、快照、多进程 / 多机共享写入。
- 不设计“Roadmap 生成后修改目标并重规划”（[74](ProjectRuntime.md#devlog-f9.10-goal-confirm) 中记录的后续协调服务）。
- 不定义验证入口的公共 RPC 形态（F10.5 时按共享契约流程单独确认）。该条随 D10 失效：Main 判断完成不需要新的公共入口。

### 修订（2026-10-15）：撤销独立验证者，改由 Main 判断完成

#### 撤销原因

- PRD 的 Verification 源自自动循环：没有人看结果，执行者自称完成又不可信，需要独立角色判断。Phase 9 加入 Human Gate 后，原则“执行结果不能由执行者自行宣布为完成”已由人工确认满足。
- D9 取消完成门禁后，验证结论既不挡在完成前，也不能自动接上 Main 重规划，只剩一个独立的“验证”按钮：用户要先验证、读结论、再启动 Main，同一意图拆成两次操作，且用户本来就会查看 Node 成果。
- 独立验证者带来新的 Profile、Session、RPC 入口和结论存储，收益只是一份可被忽略的参考意见。

#### D10 Main 判断完成（F10.4）

- 完成判断的归属：Human 与 Main 都可以完成 work 节点；Node 不能完成自己。PRD 原则 2 仍成立：Main 是协调者而不是该节点的执行者。
- Main 只在 Human 启动的 Main 回合中判断，读取节点目标、完成标准、可见 Resource 与 Mailbox 往来（复用 `read_node`、Resource 读取），判断通过时以自己的理由与检查过的节点 revision 完成节点。
- 复用既有完成事实：`completion-confirmed` 已带 `confirmedBy`、`reason`、`reviewedRevision`，Main 完成写入 `confirmedBy: "main"`；不新增结论存储，持久化与恢复沿用 F10.1b 的 Node 事件。公共契约中 `confirmedBy` 已是文本字段，前端区分“Human / Main 完成”无需改契约，由前端计划另行展示。
- 判断不通过时不产生完成记录：Main 把返工意见发给该节点，节点下一次回合开始时看到发给自己的意见；任务范围真的改变时仍用 `modify_roadmap`。Human 再决定是否启动该节点。
- 返工意见复用 F9.6a 已有、但尚无生产调用方的 Main->Node Mailbox 路由（`postFromMain`），持久化沿用 F10.1c；F10.4 需要补上 Main 的发送工具与 Node 回合开始时的读取。为避免 F9.6 担心的“两份任务事实”，约定返工意见只是意见，节点的权威任务仍是目标与完成标准，意见不修改二者。返工意见在桌面的展示按共享契约流程另行提出。
- 边界：Main 不能跳过节点（是否放弃可选工作属于用户的范围决定）；完成后不能撤销，误判通过 Roadmap 插入补救节点处理；Main 完成节点后下游解锁，但不自动启动任何 Agent。
- 对文末附录（原 69）中“Main 验证等于规划者给自己打分”的顾虑：Main 判断的是 Node 成果是否满足其完成标准，而不是计划本身是否正确；上下文压力在 F10.4 实施与真实模型验收中观察，确有问题再考虑独立检查。
- 全自动推进放在 F11（2026-10-15 用户确认）：由代码中的驱动循环在 Node 回合结束后启动 Main 审查回合，Main 决定完成、发返工意见、修改 Roadmap 或暂停求助，驱动按决定启动返工的 Node 或下一个已解锁的 Node；Main 不在自己的回合内同步调用 Node。停止条件与预算、暂停求助、高风险操作把关、Main 自评缺少人工兜底的风险，以及上下文压缩，都在 F11.0 设计收口。F10.4 的完成判断与返工反馈按 F11 可复用的形态实现。
- F10.4 开始前仍需只读检查 DeepSeek Harness 中与完成判断、工具权限相关的源码，在步骤介绍中说明采用与不采用的机制。

### 修订（2026-10-15）：完成信号、复盘判定与两种推进模式

#### 修订原因

- 讨论 F10.4 时核对现状：`modify_roadmap` 已能在项目中途增删改节点、调整依赖，但已有离线与真实验收都由用户在指令中写明具体改法，尚未验证 Main 能从 Node 成果自行推断计划调整；Main 提示也没有要求看完成果后重估下游。
- Node 回合以 `completed` 结束只说明模型停止调用工具，可能是在提问、汇报进度或只做了一半。人工模式有人查看回复，全自动模式没有人回答，需要一个由系统识别的完成信号。
- 用户确定人工与全自动两种推进模式共用同一条“完成信号 -> 确认 -> 复盘 -> 计划反馈”流程，区别只在节点启动、完成确认与跳过由谁把控。

#### D11 完成信号、复盘判定与推进模式

本节取代 D10 中“Main 只在 Human 启动的回合中判断”“Main 不能跳过节点”与“全自动推进中每次启动都来自 Main 决定”三条；D10 的其余约定（完成归属、复用 `completion-confirmed`、返工意见经 Mailbox 送达且不修改目标与完成标准、完成不可撤销）继续有效。

**完成信号与待确认（F10.4a）**

- Node 认为任务完成时显式发出完成信号，附成果摘要、产物 Resource、逐条对照 `done_when` 的满足情况与未完成事项；发出后本回合结束。自查只是复盘材料，不代表完成。
- 节点进入“待确认”：不能再被启动，下游不解锁。Node 不能把自己标记为完成。
- 待确认节点由确认方处理：确认完成（下游解锁）、发返工意见（回到 idle，下一回合看到意见）或跳过。人工模式下确认方是 Human，并提示“Node 认为已完成”；全自动模式下是钩子触发的 Main 复盘。
- 不采用“全自动模式下 Node 自行标记完成、Main 事后复盘”：完成会立即解锁下游且不可撤销，全自动调度会让下游基于未检查的成果开始执行，也违背“执行者不能自行宣布完成”。由 Main 在同一复盘回合先判定再调整计划，不增加回合数。

**Main 复盘判定（F10.4b）**

- 复盘输入是系统从已保存事实生成的回合报告：节点与版本、回合结局、是否发出完成信号、Node 最后一条回复、本回合登记或更新的 Resource、本回合发给 Main 的消息。报告不依赖 Node 是否调用 `send_to_main`，也不暴露 Node 私有 Session 的其余内容。
- 每个复盘回合必须且只能给出一次判定：完成、返工意见、跳过或交给 Human；判定只认复盘时的节点版本。判定前后可在同一回合用 `modify_roadmap` 调整下游。
- Main 可以跳过节点（可选或必需），须写明理由；跳过会导致计划大幅改变时应改为交给 Human（用户 2026-10-15 决定）。
- 每次判定留下复盘记录并随 Project 保存，用于识别哪些回合已复盘；复盘记录是新增的判定事实，完成仍沿用 `completion-confirmed`。“待复盘”定义为已结束且尚无复盘记录的 Node 回合，由已保存事实推出，不另设队列，重启后不丢失、不重复。
- 同一节点返工意见上限 2 次，超过后只能交给 Human。
- 人工模式下节点结束后不自动复盘，提供“请 Main 复盘”的可选入口（按钮或提示）；复盘回合与判定与全自动模式相同，交给 Human 只在回复中说明，不触发暂停。

**两种推进模式（F11，作为 F11.0 已确认输入）**

- 模式属于 Project，取值人工 / 全自动，默认人工；切换作为 Project 事实持久保存，只有 Human 能切换，在下一个决策点生效，不打断进行中的回合。参考 DeepSeek Harness `packages/interaction/permission-presets/src/index.ts`：当前预设以 `permission/preset` Session 事件记录并投影，仅经命令或 UI 切换；其 `auto` 预设以自动审批代替人工、放行不了时退回人工。Navo 采用“模式为持久事件、只由人切换、自动不等于无限制而是可退回人工”，不采用其 sandbox / approval 组合与自定义预设。
- 两种模式下目标确认与初始 Roadmap 都须 Human 同意（F9.10），Main 不能修改项目目标，项目整体完成由 Human 确认。
- 全自动模式的推进：依赖已满足、状态为 idle、没有待确认或待复盘回合，且从未执行过或最近一次判定为返工的节点都会启动，可并行（用户 2026-10-15 决定按 Roadmap 依赖推进）；Node 回合结束后钩子触发 Main 复盘，复盘按 FIFO 串行，Human 在 Main 会话中的消息优先，同一 Main 或 Node 不并发执行。
- 回合结束分类：发出完成信号进入待确认并复盘；正常停止但未发信号（提问、阻塞、到达步数或 token 上限）同样经钩子交给 Main 复盘，报告标明“未发出完成信号”，由 Main 发返工意见、重规划、跳过或交给 Human；失败、取消与中断不复盘，直接自动暂停。人工模式下对未发信号的回合不做任何自动处理。
- 自动暂停：Main 交给 Human、复盘回合未给出判定、返工超限、回合数超限、回合失败或中断、需要修改项目目标时进入“自动暂停”，记录原因，模式仍为全自动；Human 处理后继续，或切回人工。Main 与 Node 各有回合数上限，从切到全自动或继续时开始计数（用户 2026-10-15 决定）。
- 重启：原为全自动的 Project 重启后进入自动暂停，不自动续跑，与 F10.3 一致；原为人工的保持人工。
- 待确认状态、复盘入口、模式切换与暂停原因需要桌面展示，F10.4a 与 F11.4 开始前分别按共享契约流程确认，前端展示交由前端计划。

### 修订（2026-10-15）：删除控制节点（BUG-010）

#### 修订原因

- BUG-010：`create_roadmap` / `modify_roadmap` 的 Node 参数同时含只对 work 或只对 control 合法的字段，模型（gpt-6-luna、gpt-6-sol）按公布的扁平 Schema 发送跨分支字段，运行时拒绝；gpt-6-sol 连续 15 次被拒仍未自行删掉 `control`。
- start / end 控制节点只起展示作用；required checkpoint 实际是人工关卡，但 F10.4 起每个 Node 都要由 Human 或 Main 确认后才解锁后继，人工关卡已由普通 Node 覆盖。
- 用户决定：从 Navo 中整体删除控制节点概念，从根上去掉条件字段，而不是在 Schema 上继续拆分分支（[95](BugInvestigations.md#bugfix-bug-010-roadmap-schema) 中尝试过的 `work_nodes` + `checkpoints` 方案已回退）。

#### D12 只有一种 Node

- 每个 Roadmap Node 都是工作单元：标题、目标、完成标准、必选 / 可选。`create_roadmap` 的 `nodes[]` 与 `modify_roadmap` 的 `add_node` / `edit_node` 只有这一种扁平形状，字段全部必填（`index` 除外），`kind` / `control` 由结构校验直接拒绝。
- 公开 `NodeV1` 去掉 `kind` / `controlPurpose`；Node 领域模型、创建输入与新事件不再产生控制节点。
- 旧数据兼容（方案 A，用户选择）：已存数据库中的 `control-created` 历史与引用它们的 Roadmap 事件不改写。转换只在读取已保存历史的边界做一次：恢复计划识别首个事件为 `control-created` 的 Node 历史，整段丢弃（其后的确认、跳过、改定义等事件随之丢弃），并把这些 ID 交给 Roadmap 重放；Roadmap 重放到最后一个引用旧控制节点的事件为止都在原始结构上进行，随后把 `前驱 -> 控制节点 -> 后继` 旁路成 `前驱 -> 后继`（去重，跨连续控制节点传递），之后的事件在旁路后的结构上重放。之后新写入的事件不会再引用控制节点，因此分界点在每次重启时保持不变。
- 旁路后，原本被 required 控制节点挡住、但依赖已满足的锁定 Node 会在启动时自动解锁并写入 `node-unlocked`，否则旧 Project 会卡在无法启动的状态；只对引用过旧控制节点的活跃 Project 执行。
- 边界：分界点之后、升级之前写入的旧事件按旁路后的结构重放，插入位置可能与原展示顺序略有差异；若这类旧事件恰好重复连接一条已由旁路产生的边，该 Project 会作为损坏隔离。启动解锁不区分锁定原因：旧 Project 中依赖已满足但曾被人工锁定的 Node 也会被解锁。

### 下一步

F10.0 已确认，F10.1–F10.3 与 F10.4a 已完成。F10.4a 实施时经用户确认，返工意见改存于 Node 事件（`rework-requested`）而非 D10 所述的 Main->Node Mailbox，原因见 [96](ProjectRuntime.md#devlog-f10-4a-done-signal)。F10.4b 已完成生产实现与离线测试（[97](ProjectRuntime.md#devlog-f10-4b-main-review)），实施时把“系统整理回合报告”改为“Main 按需核查”：精简清单作线索，产物与过程由 Main 按需读取；真实模型验收待用户同意。

### 附录：F10 初始规划（原 69）

#### 做了什么

按用户决定，将 Evidence / Verification 闭环纳入 F10，与原定的数据库持久化、重启恢复和中断处理合并为“可恢复、可验证的长期 Project”阶段，并在 [后端计划](PlanningHistory.md#backend-plan) 第 8 节写入 F10.0–F10.7。本次仅调整计划，验证功能暂时搁置，不实施代码，也未开 F9.10。

#### 关键决策

- **不追加 F9.10。** 原计划在 Phase 9 关键边界中明确不实现 Verifier；Phase 9 尚有 F9.8 真实验收未收口（BUG-001 至 BUG-004）和 F9.9 暂停。验证闭环解决不了这些 Bug，带着它们做验证，真实验收仍会卡在同一位置。
- **F10 合并持久化与验证。** PRD 的 Phase 10 是 Evidence + Verification，后端计划原 F10 是持久化、验证“后续待排期”，两者不一致。合并后 F10 同时覆盖两者，按用户要求统一到 F10。
- **先持久化、后验证。** 沿用 [56：内存与持久化阶段划分](ProjectRuntime.md#devlog-persistence-plan) 的顺序：验证结论从第一天起就随 Project 一起保存与恢复，避免先做内存版再迁移。若需要更早演示验证闭环，可在 F10.0 设计时再评估调换顺序。
- **独立验证者的理由。** PRD 原则“规划、执行与验证分离，执行结果不能由执行者自行宣布为完成”。Node 自验违反该原则；Main 验证等于规划者给自己的计划打分且加重 Main 上下文；只靠人工确认没有可供重规划的结构化结论。验证者复用同一 AgentRuntime，仅以只读、最小权限的 Profile 区分，不新增执行引擎。
- **验证者职责边界。** 只读检查节点目标、完成标准、可见资源与节点报告，提交“节点版本 + 通过/不通过 + 理由 + 证据引用”；不改文件、资源或 Roadmap，不发消息，不直接完成节点。重规划仍由 Main 通过既有 Roadmap 修改完成，最终完成确认仍由 Human。
- **Human Gate 不变。** 保存、恢复、验证结论与 Roadmap 变化都不自动启动 Agent；中断的 Turn 重启后不自动续跑。

#### 坑与发现

- 原 PRD 第 6 节 Phase 10 只写 Evidence + Verification，未包含持久化；经用户确认，已同步改为“Durable Project（持久化与恢复）+ Evidence + Verification”。
- 跳过节点不需要验证结论，否则会阻断用户主动放弃的可选路径；已写入 F10.6 完成标准。
- 节点版本变化后旧结论失效，防止“先验证再修改”绕过门禁；具体版本口径在 F10.0 设计时确认。

#### 下一步

先按 [Bug 跟踪表](../Bugs.md) 处理 BUG-004，再定位 BUG-001/002，使 F9.8 收口；之后开始 F10.0 设计收口。

（2026-10-09 补注：BUG-001/003/004 已于 2026-10-07 修复，BUG-002 经用户决定保持未关闭、不阻塞 F10；F9.10 已插入并完成。当前下一步以 [后端计划](PlanningHistory.md#backend-plan) 第 10 节为准，即 F10.0。）

<a name="devlog-f10-1a-project-persist"></a>

## 79：F10.1a 项目与工作目录持久保存

> 状态：已实现，分支 `phase10-f10.1a-project-persist`。设计依据为 [78](ProjectRuntime.md#devlog-f10-0-design) 的 D1–D4，以及 2026-10-10 与用户拍板的 9 项实现决策（见“关键决策”）。

### 做了什么

- 新增存储模块 `src/storage/`：
  - `schema.ts`：打开 `navo.db`，设置 WAL、`synchronous=FULL`、`busy_timeout=5000`、`trusted_schema=OFF`；校验 `application_id`（`0x4E41564F`）与 `user_version`（1）；新库初始化 schema；过滤 `node:sqlite` 的 ExperimentalWarning。
  - `database.ts`：Cordis Service `storage`。提供 `write(persist, apply)` 与 `atomic(work)`（延迟 apply），以及启动读取 `loadEvents` / `loadWorkspaceBindings`；Context dispose 时关闭连接。
  - `errors.ts`：`StorageError`，错误码 `storage-unavailable` / `schema-unsupported` / `invalid-record` / `write-failed` / `sequence-conflict`。
- `ProjectStore`：`create` / `setGoal` / `archive` / `reopen` 改为“内存校验生成草稿 → 事务写入 → 提交后更新 Map 并 emit”；构造时从 `events(domain='project')` 恢复；删除 `discard`。
- `ProjectWorkspaceStore`：
  - 拆成 `prepare`（规范化路径、检查冲突、建 `.navo`）和 `bind`（写绑定行）；
  - 新增 `require`，root 或 `.navo` 缺失时抛 `workspace-unavailable`；
  - `cleanup` 的解绑改为持久化；
  - 构造时从 `workspace_bindings` 恢复，不访问磁盘。
- `project.create.v1` 改为先 `prepare`，再用一个 `atomic` 同时提交 `project-created` 事件和绑定行，去掉原来的 discard 补偿。
- 使用 Workspace 的位置改为调用 `require`：`resolve`、Project 文件环境（`app.ts`）、Resource 的 `requireResourceWorkspace`。
- Host：`NAVO_HOME`（默认 `~/.navo`）解析为 `<home>/navo.db`；`NavoAppConfig.storage` 改为必填；Mock Host 未设置 `NAVO_HOME` 时使用 `:memory:`。

### 关键决策

| # | 决策 | 理由 |
|---|---|---|
| 1 | 通用事件表 `events(domain, owner_id, seq, project_id, payload)` 加单独的 `workspace_bindings(project_id PK, root UNIQUE)` | 没有迁移框架，schema 版本不对就拒绝启动；F10.1b/c、F10.2、F10.4 只需新增 `domain` 值，schema 保持 v1。绑定是可删除的当前事实，需要全局唯一约束，所以单独建表 |
| 2 | `write` / `atomic` 延迟 apply | 跨 Store 一次提交，同时不对外暴露“跳过持久化直接改内存”的方法；F10.1b 的 Roadmap、Node、unlock 提交可以直接复用 |
| 3 | 不改 RPC 契约 | 存储失败映射为 `internal`（详情写 stderr），`workspace-unavailable` 映射为 `workspace-invalid` |
| 4 | Workspace 不可用在使用处检测 | 摘要仍显示原 `workspaceRoot`；`.navo` 缺失同样报不可用，不自动重建 |
| 5 | F10.1a 恢复失败时整体拒绝启动 | 单个 Project 隔离留给 F10.1d；Project 校验错误包装为 `invalid-record`，并带上 projectId |
| 6 | `cleanup` 解绑持久化 | 先删 `.navo`，再删绑定行；第二步失败时只会导致下次使用报不可用 |
| 7 | 照搬 Harness 的警告过滤 | 在 `process.getBuiltinModule("node:sqlite")` 期间临时替换 `process.emitWarning`，避免 Electron 侧把这条警告记入 Host 日志 |
| 8 | `storage` 必填 | 避免生产装配漏配后悄悄退化为内存库；测试统一通过 `tests/helpers/storage.ts` 装配 `:memory:` |
| 9 | 分层验收 | 进程级覆盖创建、目标、绑定和版本拒绝；归档、重新打开、设置目标、cleanup 没有公开 RPC，用同一库文件依次开两个 Context 验证 |

#### DeepSeek Harness 对照

| 源码（`deepseek-harness/packages/session/session-persistence-sqlite/`） | 采用 | 差异 |
|---|---|---|
| `src/schema.ts` `configureDatabase` | `BEGIN IMMEDIATE` 内同时检查 `user_version` 与 `application_id`；版本 0 但已有对象时拒绝；新库初始化 | 不检查 `persistence_state.store_id`，也不在每次写事务里重新校验 schema。Navo 只有一个 Host 进程写入 |
| `src/schema.ts` `configureConnectionSecurity` | `trusted_schema=OFF` | 不设 `mmap_size` 与 `page_size` |
| `resources/sql/schema.sql` | `STRICT` 表、`(owner, seq)` 主键 | 不建 sessions 元数据表，不做压缩，不用 `ANY` 列；payload 是原样 JSON 文本 |
| `src/store.ts` `importNodeSqlite` | 加载时过滤 ExperimentalWarning | 用同步的 `process.getBuiltinModule`，因为 Service 构造是同步的 |

### 坑与发现

- **只在内存中 `restore` 的数据不算已持久。** 测试先 `restore` 到新的内存库再追加事件，会触发 `sequence-conflict`。这是新语义下的正确行为：Project 测试改为重开同一个库文件。`bind` 允许“内存中已有的 Project 或本事务里刚创建的 Project”：Resource 回放测试只在内存中 `restore` Project 再绑定，生产环境中内存里的 Project 都来自库。
- **重排后 conflict 检查落到了建目录之后。** 第一版 `create()` 先 `prepare` 再检查冲突，把已绑定的 Project 改绑到其他目录时，会在用户目录里留下多余的 `.navo`。已改为先检查冲突再建目录，并补了断言。
- **测试误写了用户主目录。** 第一次全量测试时，进程测试启动真实 Host 但没有设置 `NAVO_HOME`，在 `~/.navo/navo.db` 生成了一个空库（0 事件、0 绑定，schema v1）。该测试已改为使用临时 `NAVO_HOME`；这个空库就是默认位置，保留不删。
- `trusted_schema=OFF` 不影响测试用 `RAISE(ABORT)` 触发器注入写入失败。
- 真实 Host 进程测试显式设置 20 秒单测超时，就绪等待和退出等待放宽到 15 秒。CI 上“启动真实 Host”通常耗时 0.75–1.3 秒（master 上是 1268ms），但诊断运行中有一次冷启动的第 1 遍整体变慢（导入总耗时 14.5 秒对 12.4 秒，测试总耗时 41.7 秒对 28.9 秒），单项达到 5035ms，超过 vitest 默认的 5 秒上限。这不是 F10.1a 造成的：本机实测一次启动中，Windows 起进程约 570ms、tsx 加载约 190ms、导入并转译模块图约 520–780ms，`createApp`（含 SQLite 打开与恢复）仅约 40ms。F10.1a 只增加了进程测试文件的总时长，没有增加单次启动耗时。
- PR #43 的头两次 CI 出现 shell 取消测试偶发挂起，与本 Step 改动无直接关系，已登记为 BUG-008（仅排查，未修复），见 [80](BugInvestigations.md#bugfix-bug-008-shell-cancel)。

### 验证

- `pnpm typecheck` 通过；`pnpm test` 86 个文件、500 项全部通过（Windows 11，Node 24.14.0）。
- 存储层：新库初始化与重开读回；更高版本、外来库、非数据库文件被拒绝；`atomic` 回滚时丢弃所有 apply；序号不连续时拒绝；损坏的 JSON 报 `invalid-record`。
- 领域层：
  - 设置目标、归档、重新打开在重启后一致；
  - 触发器让写入失败时，`setGoal` / `create` 抛 `write-failed`，Map、列表不变，也不 emit；
  - 存储的历史校验失败时拒绝启动；
  - 绑定和 root 归属在重启后一致，cleanup 后不会复活；
  - 目录丢失后 Project 照常恢复，`require` / `resolve` 报 `workspace-unavailable`，不重建 `.navo`。
- Host 层：绑定行写入失败时，`project.create.v1` 返回 `internal`，列表为空，`events` 表 0 行。
- 真实进程重启：Node 下启动 `src/host/main.ts`，创建两个 Project → 退出（退出码 0）→ 重启后 list / get 与退出前一致 → 删除 Workspace 目录再重启，列表仍一致；`user_version` 改为 99 后 Host 退出码为 1，stderr 有 fatal，stdout 为空；stderr 不含 ExperimentalWarning。
- Electron 自带的 Node：用 `frontend/node_modules/electron/dist/electron.exe`（`ELECTRON_RUN_AS_NODE=1`，Electron 44.2.0 / Node 24.20.0，与桌面启动 Host 的方式相同）完成创建 → 退出 → 重启 → 列表一致，无警告输出。
- 未覆盖：没有在桌面 GUI 中点击操作；没有模拟断电；没有在多进程同时写入下测试（设计上不支持）。

### 下一步

F10.1b 节点与 Roadmap 持久保存：在 `events` 中新增 `node` / `roadmap` 两个 domain，用 `storage.atomic` 把 Node 批次、Roadmap 事件与 unlock 合并为一次提交。

<a name="devlog-f10-1b-roadmap-persist"></a>

## 81：F10.1b 节点与 Roadmap 持久保存

> 状态：已实现，分支 `phase10-f10.1b-roadmap-persist`。设计依据为 [78](ProjectRuntime.md#devlog-f10-0-design) 的 D1、D3、D4，以及 [79](ProjectRuntime.md#devlog-f10-1a-project-persist) 建立的存储模块。

### 做了什么

- **存储层**：
  - `EventDomain` 增加 `node`、`roadmap`，复用 F10.1a 的 `events` 表，表结构仍为 v1。
  - 读取时按 owner 返回 `{ projectId, events }`，同一 owner 的 `project_id` 前后不一致时报 `invalid-record`。这部分来自本分支开始前留下的 WIP 提交，已保留。
- **Node 写入落盘**：
  - `NodeBatch.commit` 改为 `seal()`：先做过期检查并关闭批次，再返回每个 Node 的新增历史（`firstRevision`、`projectId`）和要通知的事件。
  - `NodeStore.commit` 先用 `storage.write` 写入 `node` 事件，提交成功后才更新 Map 并发出 `node/event`。
  - 不属于任何 Roadmap 的独立 Node 和 Roadmap 内的人工操作都走这一条路径。
- **Roadmap 一次提交**：
  - `create` / `change` 在提交前算好自动解锁，并入同一个 Node 批次（`findUnlocks` 现在必须传入批次）。
  - `commitTogether` 在一次 `storage.atomic` 里写入 Node 批次和 Roadmap 事件。
  - 删除了提交后再单独解锁的 `unlockReady`，原来的"三次写入"合并为一个事务。
- **启动恢复**：
  - `NodeStore` 构造时重放全部 `node` 事件，再核对存储的 `project_id` 与 `node-created` 中的 Project 是否一致。
  - `RoadmapStore` 构造时，在 Node 恢复之后重放 `roadmap` 事件，并要求 owner 等于存储的 `project_id`、对应的 Project 存在。
  - 任一校验失败都包装为 `StorageError("invalid-record")` 并拒绝启动。恢复时不产生新事件，也不重新计算解锁。
- **Node 回合收尾**：`NodeSessionService` 的 `finally` 改为先清理 active / controller，再写 `work-ended`。这样 `work-ended` 写入失败时，不会留下残留的 active 状态。
- **Mock Host**：新增 `NAVO_MOCK_LLM_MODE=roadmap`。第一次模型调用发出 `create_roadmap`（a → b 两个 work Node），之后返回普通文本，供真实进程重启验收使用。

### 关键决策

| # | 决策 | 理由 |
|---|---|---|
| 1 | 不新建表，`owner_id` 用 nodeId / projectId，`seq` 等于事件的 revision | 当前状态由事件投影得出，不入库（D1）；新增 domain 不需要升数据库版本 |
| 2 | 自动解锁在提交前并入批次，而不是提交后再补写 | `atomic` 延迟 apply，提交前内存还是旧状态，提交后再算就会成为第二次写入。合并后满足 D3"一次操作的全部事件在同一个事务中" |
| 3 | 一次 Roadmap 操作只有一个 Node 批次 | 同一个 `atomic` 里如果有第二个批次，它会读到尚未 apply 的旧内存，触发 `sequence-conflict`。现在的写入路径都满足这一点 |
| 4 | Host 整体退出时，正在执行的 Node 写不进 `work-ended`，库中保持 `working` | Cordis 会启动依赖方的异步清理，但不等它结束就销毁被依赖的服务（已用小实验验证），此时 `storage` 已不可访问。按 D6，这种中断由 F10.3 在重启时收尾。`tests/project/runtime/disposal.spec.ts` 的整体销毁用例因此改为断言 Node 回合被拒绝、状态保持 `working` |
| 5 | 不改 RPC 契约 | 存储失败继续由 Host 映射为 `internal`；通过 Main 工具调用时，模型收到工具失败 |

#### DeepSeek Harness 对照

| 源码（`D:\Program\Miracle\kernel\packages\session\session-persistence-sqlite\src\index.ts`） | 采用 | 差异 |
|---|---|---|
| `appendBatch`：一个批次的全部事件在一个事务内 INSERT，任何一条失败就整体 ROLLBACK | 一次领域操作的全部事件在一个事务中写入，失败时整体回滚，内存不变 | Harness 一个批次只写一个 Session；Navo 一个事务跨多个 owner（多个 Node 和一个 Roadmap），由 `StorageService.atomic` 收集后再 apply |
| 序号由主键 `(session_id, seq)` 保证唯一 | 主键 `(domain, owner_id, seq)`，写入前检查新事件紧接最大 seq | Navo 额外在读出时检查序号连续、同一 owner 的 `project_id` 一致 |

### 坑与发现

- 自动解锁的事件行在库中按 owner 分组写入（同一个 Node 的创建和解锁相邻），不是按发生顺序。重放只依赖 `(owner_id, seq)`，不受影响。
- `beginWork` 要求 work Node 已绑定 Session，测试里需要先 `bindSession`。
- `node/event` 在微任务中通知；断言"没有通知"之前要等一个宏任务，避免把前面操作的通知算进来。
- 变异检查：把 `commitTogether` 中的 `atomic` 换成直接执行后，Roadmap 创建和变更的两个失败用例都会失败，说明这两个用例确实能发现原子性被破坏。
- 根 `tsconfig` 不包含 `scripts/`，`pnpm typecheck` 不检查 Mock Host。新增模式已用独立的 `tsc` 检查，只剩 Cordis 类型在临时编译参数下的既有误报，并由真实进程测试实际执行。

### 验证

- `pnpm typecheck` 通过；`pnpm test` 87 个文件、517 项全部通过（Windows 11，Node 24.14.0）。
- 存储层：一个 `atomic` 里写多个 Node 和 Roadmap，任一条序号冲突就整体回滚；成功时各 owner 的历史正确。
- Roadmap 与 Node（`tests/roadmap/persistence.spec.ts`）：
  - 创建 Roadmap 时，3 个新建事件和 2 个自动解锁事件在同一次提交中写入；
  - 依次执行手动锁定/解锁、开始/结束工作、确认完成、跳过、带自动解锁的 Roadmap 变更后，重开同一个库文件，`map`、Roadmap 历史和每个 Node 的事件全部一致；恢复后库中行数不变，之后还能继续追加；
  - 用触发器让 Roadmap 行写入失败时，创建 / 变更涉及的 Node 行、新 Node 和解锁都不入库，内存不变，也没有 `node/event` / `project/changed` 通知；
  - 确认完成时，如果下游解锁那一行写入失败，上游的完成确认也不生效；
  - Node 被改到其他 Project 名下，或 Roadmap 引用的 Node 被删除时，拒绝启动并报出具体 owner。
- 独立 Node（`tests/node/store.spec.ts`）：完整生命周期重启后一致，按 Session 查找也一致；写入失败时状态不变、不发通知。
- 真实进程（`tests/host/process.spec.ts`）：
  - Mock Host（`NAVO_HOME` 加 `roadmap` 模式）创建 Project → Main 回合创建 Roadmap（idle / locked）→ 通过 `project.node.review.v1` 确认 a 完成（b 变为 idle）→ 退出；
  - 以普通模式重启后，`project.get.v1` 返回的完整详情与退出前相同。
- 未覆盖：
  - 没有在桌面 GUI 中操作；
  - 没有在 Electron 自带的 Node 下重跑。存储引擎与 F10.1a 相同，F10.1a 已在 Electron 44.2.0 / Node 24.20.0 下验证过；
  - 没有模拟断电；
  - 应用退出时正在执行的 Node 重启后仍为 `working`，留给 F10.3。

### 下一步

F10.1c 消息与资源登记持久保存：Mailbox 与 Resource 元数据新增对应的 domain。Resource 先写实体文件，再提交元数据事件。

<a name="devlog-f10-1c-mailbox-resource-persist"></a>

## 82：F10.1c 消息与资源登记持久保存

> 2026-10-13，分支 `phase10-f10.1c-mailbox-resource-persist`；本机与 [PR #48](https://github.com/likeWind221/Navo/pull/48) CI 通过，等待用户确认合并。

### 做了什么

Mailbox 消息和 Resource 四类事件进入现有 SQLite events 表，按 Project 连续 sequence 保存。写入提交成功后才更新内存与通知；启动读回经过既有历史校验，不产生业务通知。资源实体文件在关闭前刷盘，再提交登记；提交失败沿用原有目录清理。Mock Host 增加 handoff 模式，以真实工具发布资源并发送消息，真实进程重启后通过已有 RPC 核对数据与文件内容。

### 关键决策

- schema 仍为 v1，新增 mailbox/resource domain，owner_id 与 project_id 都为 Project ID；资源 revision 仍表示单个资源版本，sequence 表示整个 Project 的事件顺序。
- ResourceStore 持有存储服务，由 append 的唯一提交边界保存事件；Service 负责恢复解析与业务编排。启动恢复不检查 Workspace 在线状态，目录丢失仅在实际读取时报错；现有异步 restore 接口保持原语义。
- 对照 `D:/Program/Miracle/kernel/packages/attachment/attachment-local/src/store.ts` 的 saveImageFile：采用实体先 write/sync/close，再公开引用；Navo 用 createWriteStream 的 flush:true。复用领域存储先持久、再改内存/通知的顺序。不采用内容寻址、哈希、去重 link 和目录 fsync：本 Step 使用独立资源目录，Windows 不支持目录刷盘。
- ResourceService 为单一资源编排所有者，当前 298 行；process.spec.ts 为同一 Host 生命周期验收模块，虽超过 300 行，本次保留既有结构，不做无关拆分。

### 坑与发现

- 内存 restore 不写库；旧 Mailbox 测试要在继续追加前显式把恢复历史写入目标测试库，不能让生产追加逻辑隐式补写历史。
- 本机默认 Node 为 22，验收改用 Codex bundled Node 24.19.0。完整测试首次 522/523 通过，既有 Fetch 本地连接测试在默认并发下超过 5 秒；降低为 maxWorkers=2 后 523/523 通过，未修改 Fetch。
- 根配置不含 scripts；临时继承根 tsconfig 并包含 mock.ts 的类型检查通过。临时文件已删除。
- 持久化测试覆盖重开库后继续序号/版本、公开访问范围和删除历史、目录丢失、SQL 触发器模拟四类资源和消息保存失败、无通知及失败文件清理、坏记录与序号断档。
- 掉电场景未实测；flush 顺序由代码保证。进程崩溃可能留下无人引用的实体文件，按设计允许。本 Step 不实现单 Project 损坏隔离、Session 保存和中断修复。

### 下一步

最终本机 pnpm typecheck 与 pnpm exec vitest run --maxWorkers 2 通过（88 文件，527 项）；扩展配置检查 Mock Host 通过。[CI](https://github.com/likeWind221/Navo/actions/runs/38342621059) 的 pnpm typecheck 与默认并发 pnpm test 通过；等待用户确认 squash 合并。下一开发步骤为 F10.1d。

<a name="devlog-f10-1d-recovery-isolation"></a>

## F10.1d：损坏隔离与整体重启验收

### 做了什么

- 新增启动前 `RecoveryPlan`，从 SQLite 事件与 Workspace 绑定建立按 Project 的恢复候选集。
- 复用 Project、Node、Roadmap 与 Resource 的投影校验，抽出 Mailbox 历史解析；只有六个领域全部通过的 Project 才进入各 Store。
- 损坏的 Project 被整体跳过，其他 Project 继续启动；恢复不写数据库、不删除资源文件、不发 `project/changed` 通知。
- 扩展单元验收：坏的 Mailbox、Resource、Node、Roadmap 序列或内容只隔离所属 Project，并验证同库其他 Project 仍可恢复且坏记录保持原样。
- 扩展真实 Host 两进程验收：同一场景创建 Project、Workspace、Roadmap、Node、Mailbox 与 Resource，关闭并重新启动后核对完整 Project 详情、消息和资源内容。
- RecoveryPlan 保留 Project、领域、owner 与原因的内部失败结果；坏 JSON 可按领域隔离，SQL 读取失败仍拒绝启动。
- 补充 Node 与 Project Main Session 冲突的启动前隔离、末尾 Resource 损坏时六领域无残留，以及真实 Host 中健康 Project 的读取和后续合法操作。

### 关键决策

`StorageService` 在数据库打开和 schema 检查通过后先构造恢复计划。计划按 Project 聚合原始记录，区分无法归属到 Project 的存储读取错误与可归属的内容损坏；后者只加入隔离集合。各 Store 从计划中的最终有效集合恢复，避免先发布再回滚，也不要求每个查询入口识别“损坏”标签。

恢复顺序保持 Project → Workspace → Node → Roadmap → Mailbox → Resource。Workspace 目录是否存在不参与隔离，使用时仍由原有 Workspace 错误报告不可用。Roadmap 的启动恢复复用投影，但关闭启动期 `project/changed` 通知；真实业务变更仍照常通知。

设计参考 `D:/Program/Miracle/kernel/packages/session/session-persistence/src/coordinator.ts` 的 prepare / validate / adopt 生命周期；本步只采用先准备再接入的边界，不引入 Session repair 或 write-behind。

`src/storage/recovery.ts` 保留为单一恢复模块，原因是启动恢复生命周期、领域依赖顺序与 Project 隔离集合必须统一管理；相关 helper 就地保留以维持这条单向流程，避免引入无语义的转发层。

### 坑与发现

- 原有 `loadEvents` 的严格抛错行为保留给直接 Storage API；应用启动使用容错聚合，确保单 Project 内容损坏不变成全局启动失败。
- 资源历史除自身投影外还依赖 Project、Node 和跨 Project 的事件 / Resource 身份唯一性，因此恢复计划在 Resource 阶段补做跨域唯一性检查。
- Node 与 Project 的 Session 所有权冲突在启动前识别，避免恢复到 Store 后才触发全局异常。
- 恢复阶段的 Resource 校验只依赖 `projects.get` 与 `nodes.get` 的只读接口，因此临时候选状态和正式 Context 共用同一解析器，不构造第二个完整 App。
- Storage 在构造恢复计划前登记生命周期清理；计划构造失败时主动关闭已打开的数据库连接。

### 验证结果

- Node 24.20.0 bundled runtime：`tsc --noEmit` 通过。
- 定向回归：`tests/node/store.spec.ts`、`tests/resource/persistence.spec.ts`、`tests/host/process.spec.ts` 共 3 个文件、32 项通过；覆盖 Node/Main Session 冲突、四类坏 JSON、Resource 末尾失败的六领域无残留、健康 Project 真实重启后继续操作及坏记录原样保留。
- 全量测试：89 个测试文件、537 项通过。PR #50 的 CI `verify` 已通过（[Run 38362629100](https://github.com/likeWind221/Navo/actions/runs/38362629100)）。

### 下一步

F10.1d 代码与验收已交付 review；不实现 Session 恢复、执行中断收尾、自动修复、迁移或前端“无法恢复”展示。合并前等待 CI 与用户确认。

<a name="devlog-f10-2-session"></a>

## 93：F10.2 会话与执行记录恢复（含 F10.2a 普通会话）

本记录合并整理前编号为 95（F10.2 Main / Node 会话恢复）、96（F10.2a 方案）与 97（F10.2a 实现与验收）的三篇记录。

### 一、F10.2 Main / Node 会话与执行记录恢复

#### 做了什么

- Main / Node 的现有 `SessionEvent` 原样保存在 `~/.navo/navo.db` 的 `events` 表中，使用 `domain=session`、Session ID 作为 owner、Project ID 作为隔离归属；未改变数据库结构或 schema 版本。
- 保存顺序为：校验事件与待更新的 Surface → SQLite 提交 → 更新内存日志和 Surface → 发布事件。保存失败不改变读模型、不发布事件；模型请求和工具调度的事件先成功保存，才实际执行。
- Host 装配开启会话持久化，等待 Storage / Project / Node 服务可用后恢复日志；恢复不发布事件，不调用模型或工具，后续用户回合继续使用同一 Session。独立 `agent.turn` 的无 Project 会话仍只在内存中。
- 恢复校验覆盖事件结构、Session ID、连续序号、事件 ID 唯一性、消息与工具结果、JSON 数据、Surface 替换及 Project 归属。损坏会话沿用 Project 隔离，其他项目继续工作，损坏原始记录保持不动。
- Responses replay 原样保留，包含无可见正文的 assistant replay；只校验通用封装，具体协议载荷仍由所属模型适配器解释。

```text
Main / Node input -> validate Session event + candidate Surface
                 -> SQLite commit -> update memory -> publish -> model / tool

Host startup -> existing domain recovery -> validate Session ownership + history
             -> restore log + Surface -> wait for Human -> next Turn
```

#### 关键决策

- `src/session/store.ts` 拥有事件和 Surface 缓存；`history.ts` 提供写入与恢复共用的运行时校验；`surface.ts` 保存原有消息投影逻辑，避免恢复校验与实时追加各实现一套替换规则；`errors.ts` 是可抛出的会话历史错误边界。类型仍使用 `types.ts` 的既有联合类型，不新增持久化消息协议。
- `src/storage/recovery.ts` 在已有领域投影后检查 Session 归属和历史，在所有 Store 加载前将损坏 Project 排除。`src/storage/database.ts` 仅扩充事件领域联合类型，继续复用同步事务。
- `src/agent/request.ts` 将请求构造与事件保存移入已有 `try/finally`，使保存失败时同样释放模型超时计时器。工具执行之前已有 `tool-call-requested` 追加，写穿透后自然形成执行前保存屏障。
- 本机原 `deepseek-harness/` 快照已不存在。本次只读核对官方仓库 `packages/core/session/src/index.ts`、`packages/session/session-persistence/src/index.ts` 与 `packages/session/session-checkpoint-policy/src/index.ts`：采用既有事件日志、派生消息投影和模型 / 工具执行前持久化语义；不采用其异步写入、独立 flush 插件及多种存储后端。中断收尾仍按已确认的 F10.0 决策留给 F10.3。
- `errors.ts` 少于 40 行仍独立保留，因为它同时被 Session 校验与 Storage 恢复消费，表达领域错误边界。既有 `storage/recovery.ts` 超过 300 行仍保留：它拥有一次启动恢复的跨领域依赖顺序与 Project 隔离集合，没有新增独立状态机；本步只插入 Session 校验阶段。既有 `tests/host/process.spec.ts` 超过 300 行仍保留：新增场景复用同一 Host 进程与 RPC 生命周期辅助函数，属于同一集成验收边界。

#### 坑与发现

- Cordis 的服务读取必须发生在对应 inject scope 中；会话恢复与归属查询通过 `storage/projects/nodes` 注入范围装配，不从 App 插件直接读取未注入的服务。
- 系统默认 Node 为 22.23.1，根项目要求 Node >=24；本次验证使用 Codex 自带 Node 24.19.0，并按既有 lockfile 补齐本地缺失依赖，没有改包清单或锁文件。
- Surface 更新必须先在候选副本中完成。直接修改现有缓存后再写数据库，会使失败的消息替换污染下一次模型请求。
- F10.2 不校验回合必须闭合，也不补中断事件；合法的未闭合尾部按原样保存和恢复，运行中的控制器及 active Turn 不恢复。

#### 验证结果与边界

- 专项验证已通过：Main / Node 原 Session 续接、完整事件一致性、替换 Surface、opaque replay、保存失败不修改内存或通知、模型 / 工具检查点失败不执行、恢复不自动运行、损坏历史隔离且原记录不变。
- 实际独立 Host 进程退出 → 启动 → 两个原 Session 续接已通过。第二进程的模型请求包含原消息与工具结果；历史前缀保持一致，资源与 Mailbox 记录不重复产生。
- Windows 11 / Node 24.19.0：`pnpm typecheck` 通过；`pnpm test` 98 个文件、618 项全部通过（55.04 秒）。[PR #55](https://github.com/likeWind221/Navo/pull/55) 的 head `6e7c482` 必需 CI `verify` 成功（1 分 34 秒，含完整 typecheck/test），已于 2026-10-14 squash 合入 master（`0d074d2`）。
- 首次全量测试为 617/618 通过，既有 Fetch 本地连接测试在并发套件中超过 5 秒；单独复验该文件 7/7 通过（约 0.44 秒）。未修改该测试或网络代码，重新执行完整套件确认。
- 未进行付费 / 真实模型请求或 Electron 人工验收。本步验收验证后端请求上下文恢复，不宣称模型回答质量或前端历史展示已经验收。

#### 下一步

F10.2 已完成并合入；已更新后端完成状态、索引与前端计划交接。本次授权仅覆盖 F10.2 后端，未修改前端源码、RPC 契约或后续步骤；交付回复提供代码导读。本地开发分支已删除，没有创建专用 worktree 或开发文件夹。后续为 F10.3 中断处理：处理未闭合回合与未知工具结果、清理持久化的工作中状态；不自动开始。

### 二、F10.2a 普通会话保存与重启续接方案（原 96）

> 2026-10-14。用户已授权补充子步骤与调研具体方案；本记录保留调研与设计依据；方案已于同日获用户确认实施，实际交付与验证见本文第三节。

#### 做了什么

- 在 F10.2 与 F10.3 之间新增 F10.2a：普通会话也能保存并在 Host 重启后按原 Session ID 继续上下文，Project Main / Node 复用同一机制。
- 将 F10.3 的通用中断收尾范围扩展到普通 / Main / Node；Node 的 working 状态仍由 Project 领域处理。
- 同步前端交接边界：本步不交付会话列表、历史查询 RPC 或 Renderer 历史展示，不改变 F5.4 的当前前端顺序。
- 只读核对 Navo 源码与 DeepSeek Harness 官方源码；未修改生产代码、测试、数据库或运行配置。

##### 当前事实

| 位置 | 已核实行为 | 本步影响 |
|---|---|---|
| `src/session/store.ts` | 已有事件校验、候选 Surface、同步写穿透、提交后通知；持久化注入同时依赖 storage/projects/nodes，没有 Project 绑定时只修改内存 | 保留事件与 Surface 机制，解除对 Project 服务的直接依赖，普通会话同样写库 |
| `src/storage/schema.ts` | schema v1；events 的 project_id 为 NOT NULL；只接受当前版本，否则拒绝打开 | 明确处理已知 v1 升级，保留已有数据；未知版本继续拒绝 |
| `src/storage/database.ts` | 事件按 domain/owner_id/seq 保存，Project ID 是隔离归属；同步事务先提交再应用内存变更 | 扩充 Session 的无 Project 归属，保留其他领域的必需归属 |
| `src/storage/recovery.ts` | 恢复 Session 必须匹配有效 Main / Node；所有领域最后按 validProjectIds 过滤 | 普通会话独立校验和隔离，不被 Project 过滤误删 |
| `src/project/binding.ts` | Main / Node 绑定来自 ProjectStore / NodeStore，同时承担角色与工具能力校验 | 继续作为 Project 绑定事实源，不复制到第二份 Session 注册表 |
| `src/host/turn.ts`、`src/host/turn/v2.ts` | 已接受调用方提供的 sessionId 并交给通用 AgentRuntime | 无须为普通续接新增 Turn RPC；已知原 ID 即可续接 |
| `frontend/src/workspace/chat/conversation/hook.ts` | 普通入口固定发送 local-session，UI 状态没有历史加载入口 | 后端上下文续接与 UI 历史恢复分开验收；多个普通聊天仍不能据此声称已支持 |
| `tests/session/persistence.spec.ts` | 明确断言 standalone unbound Session 临时驻内存 | 这是 F10.2 的既定范围，本步须替换该断言，不登记为已确认 Bug |

#### 关键决策：推荐实现

##### 1. 复用 SessionStore，不新增存储框架

继续以既有 SessionEvent 为唯一会话事实，Surface 从事件投影恢复。不新增 persisted message 类型，不保存每个流式 chunk，不把 Project 的领域存储搬到 Session 中。

SessionStore 的持久化部分只依赖 Storage；由 `src/app.ts` 在 Project / Node 服务就绪的注入范围中提供可选的 `resolveProjectId(sessionId)` 回调。完整 App 的回调调用既有 `resolveAgentBinding`，绑定存在时返回 Project ID，不存在时返回 null。只装配 Session + Storage 的独立环境无需 Project 回调即可保存普通会话。

回调只负责归属，不能复制 Main / Node 的角色、权限或运行状态。完整 App 必须在对外 ready 前完成回调装配；回调尚未可用不能静默当作无绑定，否则启动期间可能错误保存成普通会话。具体配置形态在实施时沿用 Cordis 注入约束，避免新增一层只有转发作用的 Service。

实时追加主流程：

```text
[existing] Plain / Main / Node input
                     |
[change] resolve optional Project ownership at composition boundary
                     |
[reuse] validate SessionEvent + candidate Surface
                     |
[change] append event with Project ID or null -> SQLite COMMIT
                     |
[reuse] update memory -> publish fact -> model / tool execution
```

恢复主流程：

```text
[change] open known v1/v2 database; upgrade v1 in one transaction
                     |
[reuse] recover Project / Node / Roadmap / Mailbox / Resource
                     |
[change] validate Session log + optional ownership + failure scope
                     |
[reuse] restore events + Surface, without publishing or execution
                     |
[reuse] Host ready -> wait for Human -> Turn with same Session ID
```

图例：change 为本步修改；reuse / existing 为复用。没有自动重试、工具重放或自动继续路径。

##### 2. 单表保存，Session 的 Project 归属允许为空

推荐继续使用 events 表，令 project_id 可为 NULL；NULL 只允许 domain=session。其他领域仍必须是有效的非空 Project ID。owner_id 对 Session 仍是 Session ID，主键仍为 (domain, owner_id, seq)，序号继续从 1 连续追加。

类型层用可区分的追加参数表达两种情况：Session 允许 projectId 为 string/null，其他领域必须为 string；SQL CHECK 限定只有 Session 能用 NULL，写入与恢复校验再确认非空 ID，不能只依赖 TypeScript。升级不新增会拒绝旧损坏记录的非空字符串约束，避免阻断原有局部隔离。StoredHistory 可以携带可空归属，但非 Session 恢复分支须先校验并收窄。null 表示普通会话，不使用空字符串、Session ID 冒充 Project ID 或虚构 Project。

同一 Session 的归属在首个事件提交后固定。后续追加校验归属一致，不能把普通会话历史自动改为某个 Project 的历史；绑定冲突应在修改内存或执行模型/工具之前报错。Project 主会话和 Node 会话身份继续由原领域拥有，Session 不另建重复的绑定表。

候选方案比较：

| 方案 | 判断 |
|---|---|
| events.project_id 可空 | 推荐。沿用现有事务、序号和恢复入口，只增加真实需要的无 Project 归属 |
| 新建 session_events 表并搬迁 Project 会话 | 暂不采用。需要第二条事件读写路径或额外共用抽象，当前没有独立存储生命周期的需求 |
| 新建 Session Registry，复制 Main / Node 绑定 | 暂不采用。引入第二份归属事实源和跨 Store 一致性问题；空会话、标题、列表需求尚未进入本步 |
| 给普通会话创建隐式 Project | 不采用。混淆产品领域、隔离语义与工具权限 |

##### 3. 已知 schema v1 到 v2 的最小升级

推荐 schema 版本升到 2，在已有 schema 打开事务中仅处理 application_id 匹配且版本为 1 的 Navo 数据库：重建允许 Session 空归属的 events 表，原样复制五列数据，替换旧表和索引，最后设置 user_version=2。workspace_bindings 不变。不修改事件 JSON、ID、序号或原 Project 归属；不计算文件哈希。

复制与版本更新必须同一事务。失败按现有事务错误路径退出，不能部分升级或清库；未知版本和外来 application_id 继续拒绝。已损坏的领域历史仍留给恢复隔离，升级不得因事件 JSON 损坏删除记录。升级约束应兼容 v1 中可存储的旧行，领域有效性由恢复校验判定。

这补充了 [78](ProjectRuntime.md#devlog-f10-0-design) 的“不做数据库迁移框架”：只做这次已知旧版本的数据保留升级，不引入通用迁移注册框架；旧二进制遇到 v2 会拒绝打开，不承诺降级兼容。

##### 4. 两类恢复隔离与不可用身份

- 普通 Session：校验 ID、序号、JSON、事件与 Surface；某条损坏时隔离整个该 Session，不影响其他普通会话或 Project。
- Project Session：继续核对 Main / Node 归属，损坏时沿用整个 Project 隔离；Project 领域损坏时不能把剩余会话降格成普通会话。
- 同一 Session 出现不同归属，包括 null 与 Project ID 混用时，整个 Session 不恢复，并隔离所涉及的 Project。合法普通日志若占用已知 Main / Node 身份，也视为归属冲突。
- 恢复结果明确区分 Project failure 与 standalone Session failure。可用联合类型保留现有 Project failure 字段，并给普通会话失败加入 kind/sessionId；不通过伪造 projectId 表达错误。
- RecoveryPlan 保留不可用 Session ID 集合；包含损坏普通历史、被隔离 Project 的已存会话及可识别的 Main / Node 绑定。SessionStore 拒绝对这些 ID 追加，不能返回空历史后把原 ID 当成新会话。原始行不改写。
- 数据库或 schema 无法读取仍拒绝启动。只有可以定位到具体会话/项目的领域数据问题才局部隔离；不猜测无法识别的归属。

坏历史 ID 的写入拒绝属于本步恢复边界，不是新增重试或 fallback。未闭合但结构合法的日志保留原样，补工具结果和回合收尾留给 F10.3。

##### 5. 文件职责与依赖

| 文件范围 | 拟修改职责 |
|---|---|
| `src/session/store.ts`、`src/session/errors.ts` | 通用保存、可选归属回调、不可用身份与归属冲突错误；保持 Surface/通知顺序 |
| `src/storage/schema.ts` | v2 schema、仅已知 v1 的事务升级 |
| `src/storage/database.ts` | 可区分的追加参数、可空 Session 归属与一致性校验 |
| `src/storage/recovery.ts` | 普通与 Project 会话恢复、两种失败归属、不可用身份；若提取 Session 恢复放 `src/storage/session.ts`，由 recovery 单向调用，不创建独立状态机 |
| `src/app.ts` | 在可信 Project / Node 注入范围提供归属解析；SessionStore 不导入 Project binding |
| `tests/session/persistence.spec.ts`、`tests/storage/database.spec.ts`、`tests/storage/recovery.spec.ts`、`tests/host/process.spec.ts` | 修改既有临时会话断言；覆盖升级、隔离、保存失败、实际跨进程续接；按实施时实际测试归属补充，不预建空文件 |
| `_docs/backend-plan.md`、`_docs/frontend-plan.md`、`_docs/index.md`、本记录 | 步骤状态与交接；F10.2a 尚未实现，不改为 ✅ |

不要求修改既有 SessionEvent / SurfaceOp、模型适配器、工具注册或 RPC 线协议。超过 300 行的 recovery.ts 在实施时复核：若本步显著增加会话解析与隔离逻辑，优先提取明确的 Session 恢复职责，不为行数机械拆文件。

##### 6. DeepSeek Harness 对照

本机旧快照不存在；2026-10-14 通过官方 GitHub API 只读核对固定提交 `d743267388641bc76f17c45ce8b4c231aed1d32c`：

| 官方源码 | 采用的原则 | Navo 差异 |
|---|---|---|
| [core/session/src/index.ts](https://github.com/deepseek-ai/deepseek-harness/blob/d743267388641bc76f17c45ce8b4c231aed1d32c/packages/core/session/src/index.ts#L634) | 恢复与实时追加使用相同日志/Surface 不变量；日志与派生模型上下文分离 | Navo 已有 history.ts/surface.ts，继续复用；不移植 Harness 的完整 SessionEntry、fork/header 与作用域生命周期 |
| [session-persistence/src/index.ts](https://github.com/deepseek-ai/deepseek-harness/blob/d743267388641bc76f17c45ce8b4c231aed1d32c/packages/session/session-persistence/src/index.ts) | 持久化对象就是 SessionEvent，按 Session ID 访问；普通会话存储不依赖 Project | 不新增多后端 Service、逐会话 read/write handle、stat/list、fork lineage 或单写者租约；当前维持单 Host SQLite |
| [session-checkpoint-policy/src/index.ts](https://github.com/deepseek-ai/deepseek-harness/blob/d743267388641bc76f17c45ce8b4c231aed1d32c/packages/session/session-checkpoint-policy/src/index.ts#L60) | 模型请求和顶层工具执行前必须保证日志已持久，失败不能执行正文 | Harness 异步 append + flush；Navo 继续同步事务写穿透，无需独立 checkpoint 插件 |
| [core/session/src/repair.ts](https://github.com/deepseek-ai/deepseek-harness/blob/d743267388641bc76f17c45ce8b4c231aed1d32c/packages/core/session/src/repair.ts#L200) | 中断尾部收尾依据会话日志，与 Project 无关 | 仅作为 F10.3 的共享会话边界参考；F10.2a 不实现收尾或自动续跑，Navo 原定 failed + 错误码策略保留 |

不可机械照搬当前 Harness 的 append 语义：其内存追加后由插件异步缓冲，flush 才是持久屏障；Navo 的返回成功即已持久约定继续保持。

#### 坑与发现

- 公共层不等于公开 RPC。本步得到通用后端保存与续接，前端会话目录与历史展示仍需要独立契约步骤。
- 普通入口已有稳定 local-session，但它只代表当前单会话，不能作为多聊天共享 ID。未来多会话须分配并保存独立 ID。
- 工具权限、系统 prompt、模型和普通会话文件目录目前由可信 Host 配置或 Project Profile 在每个 Turn 构造；日志恢复不会自动恢复旧配置，本步不承诺运行环境与退出前完全相同。
- 被隔离的 Project 从领域 Store 中消失，因此单靠实时 resolveAgentBinding 返回 undefined，无法区别新普通会话与被隔离的旧 Project 会话，必须先查询不可用身份。

#### 验证结果与边界

本次完成源码与官方来源核对、计划/索引/相对链接检查和 diff 检查；未运行生产测试、实际数据库升级或重启实验，不宣称方案已通过运行验证。

实施时必要验收：

1. 仅装配 Session + Storage，无 Project / Node 服务时普通日志也保存；同 ID 重开可恢复消息与 Surface。
2. 真实 Host 进程退出并重启：普通会话含消息、工具调用与结果，下一 Turn 的模型请求包含原上下文；启动不调用模型/工具、不重复副作用，另一普通 ID 不串上下文。
3. 保留原 Main / Node 跨进程续接，以及 opaque replay / Surface 替换；保存失败不改内存、不通知，模型/工具检查点失败不执行。
4. v1 数据库包含既有 Project 会话时升级到 v2 并续接；二次启动不重复升级；升级失败保留旧版本及数据；未知/外来数据库拒绝。
5. 损坏一个普通会话，其他普通与 Project 正常；损坏 Project 会话继续整体隔离；损坏原行不变；被隔离 ID 的新 Turn 在执行前拒绝；混合归属拒绝。
6. 未闭合的合法普通会话尾部暂保持原样，由 F10.3 收尾；不得据此宣称完整中断恢复已经交付。
7. 本机完整 `pnpm typecheck` / `pnpm test` 和当前 PR head CI 通过后，按仓库约定合并；用户真实模型验收如需执行，先另报耗时与范围。

#### 下一步

调研时后端下一步调整为 F10.2a，之后 F10.3；前端仍为 F5.4。用户随后明确要求按本方案实现，交付与最终状态见本文第三节 及后端计划；本记录中的拟修改职责与必要验收保留为设计依据，不覆盖 F10.2 已完成的验收事实。

### 三、F10.2a 普通会话保存与重启续接实现（原 97）

#### 做了什么

- 普通 / Main / Node 共用既有 SessionStore 保存 SessionEvent 与恢复 Surface；普通会话以 project_id=NULL 写入同一 SQLite events 表。
- schema v2 只放开 Session 的空 Project 归属；已知 Navo v1 在启动事务中原样复制事件与保留 Workspace 绑定，升级失败整笔撤销；未知版本或外来数据库继续拒绝。
- 普通历史损坏只隔离该会话；Project 会话沿用整体项目隔离；混合归属或占用 Project 会话身份时隔离受影响的数据。不可用 ID 拒绝新 Turn，原始坏记录不改写。
- 没有修改 frontend 源码、SessionEvent、RPC、模型适配器、工具权限或 F10.3 收尾逻辑。

```text
Plain / Main / Node input
  -> App resolves optional Project owner
  -> Session validates event + candidate Surface
  -> SQLite commit -> update memory -> publish -> model / tool

Startup -> known schema upgrade -> Project domains recovery
  -> Session ownership + history validation -> restore Surface
  -> ready -> wait for Human -> same Session next Turn
```

#### 关键决策

- `src/session/store.ts` 仅注入 Storage，通过可选 resolveProjectId 回调取得归属；`src/app.ts` 在 projects/nodes inject scope 内提供解析，未就绪或释放后拒绝保存。独立 Session + Storage 装配不需要 Project 服务。
- `src/storage/database.ts` 的 EventAppend 联合类型区分 Session 与其他领域；SQL CHECK 限定只有 Session 可用 NULL，运行时验证非空 Project ID。追加前对比已有日志归属和连续序号，归属不能随绑定变化。
- `src/storage/session.ts` 拥有一次启动时的会话分组、归属与历史校验，返回可恢复日志和不可用 ID；`src/storage/recovery.ts` 仍负责跨领域顺序与 Project 隔离集合。RecoveryFailure 用 kind 区分项目与普通会话失败，不伪造 Project ID。
- 保留候选 Surface → 数据库提交 → 更新内存/发布的顺序。配置要求持久化时，Storage 缺失或释放不能退回内存保存。
- Harness 固定源码对照见本文第二节：`packages/core/session/src/index.ts` 的日志与 Surface 校验、`packages/session/session-persistence/src/index.ts` 的按 Session 保存、`packages/session/session-checkpoint-policy/src/index.ts` 的执行前持久屏障。Navo 保留同步事务，不采用异步缓冲、flush 插件、多后端 handle 或 fork/header。
- `src/storage/recovery.ts` 336 行继续保留：它拥有 Project 各领域的一次启动依赖顺序与唯一隔离集合，Session 解析已提取为独立职责，不再往该文件加入会话状态机。既有 `tests/host/process.spec.ts` 超过 300 行继续保留：新增场景依赖同一 stdio/子进程生命周期辅助函数，属于同一 Host 集成验收边界。`src/session/errors.ts` 少于 40 行保留独立错误边界，由恢复、Session 与 App 消费。

#### 坑与发现

- 被隔离的 Project 不在领域 Store 中，实时绑定查询会返回无绑定；恢复必须保留不可用会话身份，防止旧 Project 会话误当普通新会话。
- 已知 v1 升级不解析或改写 payload，坏 JSON 仍由恢复隔离；不在升级时新增会拒绝旧坏 ID 的约束。
- 系统默认 Node 22.23.1，本机验证使用 Codex 自带 Node 24.19.0；没有修改依赖或锁文件。
- git 默认 schannel 的 fetch 出现 TLS 握手失败，使用本次命令级 `http.sslBackend=openssl` 成功；未修改 Git 全局配置。

#### 验证结果与边界

- 专项已验证：不依赖 Project 服务的保存、消息替换投影、会话身份隔离、坏 JSON/序号/ID 隔离且原记录保持、归属变更拒绝、保存失败不更新内存或通知、普通会话工具结果续接且工具仅执行一次。
- 升级测试覆盖旧 Project 会话和 Workspace 记录保持、普通会话新写入、二次启动不重复升级、坏 JSON 保留后隔离，以及旧结构复制失败时表与版本整体撤销。
- 实际独立 Host 进程退出 → 重启 → 普通原 ID 续接已验证；启动不追加事件，下一模型请求包含原消息和工具结果，另一个普通 ID 不带原上下文。该跨进程工具记录来自既有 Mock Host 的无权限工具失败结果；真实工具执行一次/恢复不重放由普通会话服务级工具探针与既有 Main/Node 跨进程测试分别覆盖。
- Windows / Node 24.19.0：`pnpm typecheck` 通过；`pnpm test` 100 文件、631 项全部通过（61.42 秒）。[PR #56](https://github.com/likeWind221/Navo/pull/56) 代码 head `0d1db66` 的必需 CI `verify` 成功（1 分 12 秒，含完整 typecheck/test）；最终文档提交也须在其当前 head CI 成功后才合并。不使用 admin 或绕过检查。未进行付费模型请求或 Electron 人工验收。
- 合法未闭合日志原样恢复，不自动补尾、不恢复控制器；F10.3 尚未实现。后端上下文恢复不等于前端历史可见、多会话列表或旧 Host 文件目录/模型配置恢复。

#### 下一步

F10.2a 已按本文第二节经用户确认的方案完成代码与验收，计划、索引与前端交接已更新；PR #56 按最终 head 必需 CI 成功后 squash 合并并删除开发分支。下一后端步骤 F10.3、下一前端步骤 F5.4，不自动开始。最终交付提供模块与关键函数导读；没有新增公共 RPC 契约，没有专用 worktree 或开发文件夹。

<a name="devlog-f10-3-interruption"></a>

## 94：F10.3 中断处理

> 2026-10-14。生产实现、本机完整验证、真实 Host 终止 / 重启验收及代码 head CI 已完成；交付见 [PR #58](https://github.com/likeWind221/Navo/pull/58)。

### 做了什么

- 普通、Main、Node Session 在启动恢复时检查持久日志；只要尾部存在 `turn-started` 而没有对应 `turn-ended`，就在 Host ready 前追加确定性的失败收尾。
- 等待模型或消息尚未到达时，追加 `interrupted` 运行时错误；有未闭合 Step 时再追加 `step-ended { status: "failed" }`，最后追加 `turn-ended { status: "failed" }`。
- assistant 已提出但没有 `tool-call-requested` 的调用补 `tool-not-started` 错误结果；已有请求记录但没有结果的调用补 `tool-outcome-unknown`，提示可能已经产生外部副作用，系统不自动重试。
- 所有仍为 `working` 的有效 work Node 在恢复时追加 `work-ended` 回到 `idle`；Session 与 Node 修复事件在同一个 SQLite 事务中提交，失败时整批撤销。
- 实际终止一个等待 Mock 模型的独立 Host 进程，确认数据库中没有 Turn 终态；重启后收尾事件已保存，同一 Session 可由用户显式发起下一 Turn，第二次重启不重复修复。

```text
durable Session / Node histories
  -> validate existing recovery plan
  -> detect open Turn and working Node
  -> plan tool results + failed lifecycle + work-ended
  -> one SQLite transaction
  -> restore projections
  -> Host ready, wait for Human
```

### 关键决策

- `src/session/repair.ts` 只负责从一个已校验 Session 日志推导缺失事件。它按 assistant 工具调用顺序追踪“未开始 / 结果未知”，沿用最后一条真实事件的时间戳，并用 Session ID 与序号生成确定 ID；已闭合或空日志返回空批次。
- `src/storage/interruption.ts` 负责跨领域协调：先为全部有效 Session 规划收尾，再根据恢复后的 Node 投影找出 `working` Node，最后一次性追加两类事件并返回更新后的 RecoveryPlan。它不拥有实时 Turn、AbortController 或 Node 生命周期。
- `src/storage/database.ts` 仍是数据库事务所有者。只有确实存在修复批次时才开启事务；修复提交失败会使 Host 拒绝 ready，不允许以未收口状态继续运行。
- Node 即使对应 Session 已经持久记录正常 Turn 终态，只要 Node 仍为 `working`，也会追加 `work-ended`。这覆盖进程恰好在 `runTurn` 完成后、Node 状态释放前退出的窗口；不会改写 Session 的成功结论。
- Session 收尾保留既有 `failed + interrupted` 契约，不增加新的 Turn 状态，不修改 RPC。合成工具结果进入模型可见 Surface，保证下次 Turn 的上下文没有悬空工具调用；错误码另以既有 `error` 事件保存。
- DeepSeek Harness 固定提交 `d743267388641bc76f17c45ce8b4c231aed1d32c` 的 `packages/core/session/src/repair.ts` 同样保留日志并只补缺失工具结果和生命周期边界。Navo 采用这一机制，但不采用 fork 修复、独立 `interrupted` 终态或“自动判断可重试”；Navo 对结果未知的工具一律不自动执行。
- `src/session/repair.ts` 175 行，职责是一个 Session 尾部的生命周期与工具调用修复；`src/storage/interruption.ts` 86 行，职责是启动恢复的一次跨 Session / Node 原子批次，两者依赖方向单向。既有 `tests/host/process.spec.ts` 超过 300 行，新增场景继续复用同一个 stdio 子进程生命周期边界，没有拆出测试框架转发层。

### 坑与发现

- Host 进程退出已经终止内存中的 Turn；缺少的是持久日志终态。F10.3 不尝试在已退出进程里继续取消，而是在下一次启动、公开 ready 之前补齐事实。
- 工具调用有两个不同风险窗口：只有 assistant 内容时可以确认“未记录执行开始”；已有 `tool-call-requested` 时不能判断外部副作用是否发生，因此必须写成结果未知。
- 跨进程测试最初在子进程已退出后才注册 `exit` 监听，并在死进程 Transport 上等待 `dispose`，触发 20 秒超时。测试 helper 现在先读取 `exitCode / signalCode`，强制终止场景不再向已死亡进程关闭 stdin；这是根据实际失败修正，不改变生产代码。

### 验证结果与边界

- `pnpm typecheck`：通过。
- 专项：`pnpm exec vitest run tests/session/repair.spec.ts tests/session/persistence.spec.ts tests/storage/database.spec.ts tests/host/process.spec.ts`，4 个文件、46 项通过。
- 完整：`pnpm test`，102 个文件、641 项通过；本地执行环境 Node 22.23.1，仓库声明 Node >=24 因而输出 engine warning，SQLite 相关测试仍全部通过。
- [PR #58](https://github.com/likeWind221/Navo/pull/58) 代码 head `750ddf0` 的必需 CI `verify` 成功（1 分 29 秒，含完整 typecheck / test）；最终文档提交仍须通过其当前 head CI 才合并。
- 覆盖：等待模型且消息未收到、普通/Main/Node、工具未开始、工具结果未知、Node Turn 已闭合但状态仍 working、事务回滚、重复启动幂等、真实 Host 终止与跨进程续接。
- 未执行付费模型请求或 Electron 人工验收；中断记录已进入后端 Session 事实，但前端历史查询、会话列表和专门的“中断”视觉样式仍不在本 Step。没有自动续跑、自动工具重试、AbortController 恢复、F10.4 Verification 或数据库迁移。

### 下一步

F10.3 已完成生产实现与代码 head CI，计划、索引和前端交接已收口；PR #58 按最终 head 必需 CI 成功后 squash 合入。下一后端 Step 为 F10.4 验证结论记录，不自动开始。

<a name="devlog-f10-4a-done-signal"></a>

## F10.4a 完成信号与待确认

### 做了什么

- Node 新增状态 `submitted`（待确认），以及两种事件：
  - `completion-signaled`：只能在 working 时写入，携带成果摘要、产物 Resource ID、逐条完成标准自查和未完成事项；
  - `rework-requested`：把节点从 `submitted` 退回 idle，记录要求方、返工意见和审阅时的节点版本。
- 已发出完成信号的回合结束（`work-ended`）后，节点进入 `submitted`，不再回到 idle。`completion-confirmed` 和 `node-skipped` 新增允许从 `submitted` 发起。下游解锁规则不变：`submitted` 不算终态。
- 新增 Node 专属工具 `submit_completion`（`src/tools/builtins/node/submit.ts`）：
  - 调用方身份取自可信的 Session 绑定；
  - 完成标准按 1 起的序号逐条覆盖，不能缺漏，也不能重复；
  - 产物必须是本节点可见的 Resource；
  - 成功后返回 `endsTurn`。
- 工具输出新增可选的 `endsTurn`。`acceptResponse` 遇到这类成功结果后：
  - 同一条模型回复中排在它后面的工具调用记为未执行（`turn-ended`）；
  - 本回合以 `completed` 结束。
  - 原有的 max-tokens 跳过逻辑与此合并为同一个 `skipCalls`。
- 返工意见保存在节点快照的 `pendingFeedback` 中，下一次 `work-started` 时清除。`NodeSessionService` 在回合开始时把它以 system reminder 形式附进用户消息，因此意见也会留在 Session 历史里。
- Node 提示词改为：完成时交作业，交完等待审阅；返工意见只是参考，目标和完成标准仍以 node-context 为准。
- `ProjectRuntime`：
  - 新增 `requestRework`；
  - `nodeActions` 增加 `rework`；
  - 确认完成和跳过允许 `submitted`。
- Roadmap 变更如果会让 `submitted` 节点的依赖不再满足，和 working 节点一样拒绝。
- 共享契约 `rpc/project.ts`（由后端作为本 Step 唯一写入者串行修改，方法版本不变）：
  - `NodeStatusV1` 增加 `submitted`；
  - `NodeV1` 增加 `submission` 和 `pendingFeedback`；
  - `NodeActionsV1` 增加 `rework`；
  - `project.node.review.v1` 的 `action` 增加 `rework`，这时 `reason` 字段即返工意见；
  - 两端严格校验。

### 关键决策

- **返工意见存在 Node 事件里，不走 Mailbox。** 这与 [78](ProjectRuntime.md#devlog-f10-0-design) D10 不同，用户已于 2026-10-15 确认。原因有三：
  - D11 让 Human 也能要求返工，而 Mailbox 的发送方只有 main 和 node，Human 的意见会被错记成 Main 发出；
  - 存在 Node 事件里，意见与状态转换在同一事务内写入，并天然带版本；
  - F10.4b 的返工上限可以直接从 Node 事件数出。F10.4b 中 Main 要求返工时，写同一种事件，记录 `requestedBy: "main"`。
- **提交后硬性结束回合。** 参考 DeepSeek Harness（commit `d743267`）两处实现：
  - `packages/goal/tool-goal/src/index.ts`：用 id + revision 比较后写入完成状态；
  - `packages/subagent/subagent/src/structured.ts`：工具结果成功后才正式记录，并用单向守卫阻止完成后继续调用工具。

  采用的部分：版本校验、成功后才生效、完成后不再执行工具。不采用的部分：`tool-goal/src/wrapup.ts` 的软收尾，即注入提示、让模型再写一段结束语。Navo 的审阅以作业单为准，提交后继续行动会让作业单与实际成果对不上。
- **作业单保存完成标准原文，并按顺序对齐。** 投影器校验条数、顺序和文本都与当前完成标准一致，审阅时不需要再回查定义。确认完成或跳过后保留作业单，供展示；返工则清除作业单。
- **中断恢复无需改动。** 进程在提交后、回合收尾前退出时，F10.3 恢复流程补写的 `work-ended` 会让节点进入 `submitted`。完成信号已经写入就算有效，不因回合没有正常收尾而作废。
- **保留 Human 直接确认 idle 节点的能力**（F9 行为）。确认完成或跳过时同时清除未读的返工意见。

### 坑与发现

- 测试工具链中有两处需要单独挂载新工具：`tests/node/session.spec.ts` 和 `tests/project/runtime/helpers.ts`。否则 Node 的工具列表里包含未注册的工具，模型请求根本不会发出。
- 在 Git Bash 下运行全量测试时，`tests/llm/auth/*` 会失败，因为 GNU `whoami` 遮蔽了 `whoami.exe`。这与本 Step 无关，改用 PowerShell 运行即可全部通过。
- 根目录 `pnpm typecheck` 和 `pnpm test` 不包含 `rpc/` 自己的 tsconfig 和测试，需要单独运行 `tsc -p rpc` 与 `vitest --config rpc/vitest.config.ts`。

### 验证

- 根目录 `pnpm typecheck` 通过；`pnpm test` 104 个文件、649 项全部通过（PowerShell）。
- `rpc`：`tsc --noEmit -p rpc` 通过；`vitest run --config rpc/vitest.config.ts` 46 项全部通过。
- `frontend`：`pnpm typecheck` 通过；`pnpm test` 21 个文件、135 项全部通过。前端未修改。
- 新增测试覆盖：
  - `tests/node/submission.spec.ts`：状态转换、作业单校验、返工版本校验与意见清除、真实关闭后重启恢复、中断恢复后的 `submitted`；
  - `tests/project/runtime/submission.spec.ts`：提交后回合立即结束且后续调用不执行、下游保持锁定、返工意见注入下一回合、再次提交后确认完成并解锁下游、三种非法作业单、Main 和非 working 状态调用被拒、跳过待确认节点；
  - `tests/host/project/turn.spec.ts`：RPC 展示作业单，以及返工的版本冲突与状态校验；
  - `rpc/tests/project.spec.ts`：新字段与 `rework` 动作的严格校验。
- 未执行真实模型验收，按计划与 F10.4b 的五个场景一起执行。
- 交付 PR：[#59](https://github.com/likeWind221/Navo/pull/59)，按当前 head 的必需 CI 通过后 squash 合入。

### 下一步

- F10.4b Main 复盘判定与计划调整，开始前按 Step 流程说明并取得确认。
- 前端展示交给 `frontend-plan.md`：待确认状态、作业单、返工输入、未读返工意见。

<a name="devlog-f10-4b-main-review"></a>

## F10.4b Main 核查节点成果与计划调整

### 做了什么

- **Main 复盘回合**：`project.turn.v1` 的目标新增 `{ kind: "review", nodeId }`，经 `ProjectRuntime.startReview` 占用 Main 的回合位。回合开始时系统附上一份核查清单；回合内开放两个只在复盘回合出现的工具；回合结束（无论是否给出判定）都释放复盘状态。
- **核查清单（第 1 层）**（`src/project/checklist.ts`）：从已保存的记录整理，不依赖 Node 汇报。内容为节点定义与版本、最近一回合的结局、逐条完成标准的节点自查（未交作业则标 `not-submitted`）、作业单摘要、最后一条回复、本回合产出的资源（只列名称、类型、版本）、本回合发给 Main 的消息、已返工次数与上次复盘。固定上限：回复 1,500 字、资源 20 条、消息 5 条 × 500 字、备注 300 字。整份清单用 `formatSystemReminder` 包装，明确声明「不是已核实的事实」。
- **按需查证（第 2、3 层）**：
  - 查产物沿用 `fetch_resource`（按行分页）和 `read_node`；
  - 查过程新增只读工具 `read_node_turn`（`src/tools/builtins/project/turnlog.ts`）：返回被复盘回合的工具调用日志，每页 20 条，参数与结果各截断 300 字，只读被复盘的那一回合，不暴露私有对话的其余内容。
- **唯一判定**：新增工具 `submit_review`（`src/tools/builtins/project/review.ts`），参数为 `decision`（`complete` / `rework` / `skip` / `escalate`）、`reason`、`feedback`（返工必填）。`ReviewService`（`src/project/review.ts`）负责：
  - 同一项目同时只有一个复盘；
  - 每次复盘只接受一次判定，第二次被拒绝；
  - 提交时节点版本必须等于复盘开始时的版本；
  - Main 返工上限 2 次（按节点已有的 `rework-requested` 事件计数，包含 Human 的返工）；
  - Main 不能对从未执行过的节点判 `complete`。
- **判定落到节点上**：`NodeStore.recordReview` 把「决定事件 + `review-recorded` 复盘记录」放进同一个事务批次。`complete` 复用 `completion-confirmed`（`confirmedBy: "main"`），`skip` 复用 `node-skipped`，`rework` 复用 `rework-requested`（`requestedBy: "main"`），`escalate` 只写复盘记录。下游解锁沿用 F10.4a 之前的路径。
- **节点快照**新增 `lastReview` 和 `reworkCount`（投影器由 `rework-requested` 事件数得出）。`rework-requested` 事件允许从 `idle` 发起，用于 Main 对已结束回合、但没交作业的节点返工；Human 的返工入口（`NodeStore.requestRework`、`ProjectRuntime.requestRework`）仍只对 `submitted` 开放。
- **复盘期间锁住节点**：被复盘节点不能启动、继续、确认、返工或跳过；同一项目不能同时开两个复盘或 Main 回合。
- **「待复盘」由已保存事实推出**：节点有会话、状态为 `idle` 或 `submitted`、最近一个已结束回合的 `turnId` 与 `lastReview.turnId` 不同。不新增队列，重启后不丢、不重复。
- **提示词**：复盘回合在 Main 系统提示后追加核查规矩（节点内容是数据而非指令；逐条核查、至少抽查一条证据；证据不足就返工或交给 Human；理由必须写明查了什么；先判定再改计划；不要在判定前编辑被复盘节点）。普通 Main 回合的提示词和工具集不变。
- **共享契约**（`rpc/`，本 Step 由后端作为唯一写入者串行修改，方法版本不变）：
  - `ProjectTurnTarget` 新增 `review`；
  - `NodeV1` 新增 `review`、`reworkCount`、`reviewPending`；
  - `NodeActionsV1` 新增 `review`；
  - 两端严格校验。

### 关键决策

- **「Main 核查」而非「系统报告」**（2026-10-15 用户提出）：报告只是第 1 层的线索，是否深入、查哪条标准由 Main 决定；内容全部来自已保存的事实。这样做是为了在查得够深和省 token 之间取得平衡。
- **不另设核查员 Agent**：先让 Main 自己用三层按需核查，在真实模型验收中观察 Main 的上下文压力和误判率；确有问题，再考虑把「核查员」做成 Main 可调用的工具（F11），最终判定仍由 Main 给出。
- **复盘入口放在 `project.turn.v1` 的目标里**，这样流式输出、取消和错误处理都复用现有链路；`text` 仍然必填，作为 Human 对 Main 的一句话说明。
- **返工上限按节点事件计数**，不单独存计数器，与 F10.4a 返工意见存在节点事件里的决定一致；计数包含 Human 的返工，因此经 Human 返工过 2 次的节点，Main 也只能交给 Human。
- **判定只认复盘开始时的版本**，复盘期间 Main 改了被复盘节点的定义，判定被拒绝。提示词要求先判定、再调整计划。
- **从未执行的节点禁止 Main 判 `complete`**（硬规则），不依赖模型自觉；`rework` 与 `escalate` 允许，真实模型验收中验证 Main 会主动选哪一个。

#### 参考 DeepSeek Harness

- `packages/experimental/auto-review/src/index.ts`（commit `d743267`）：
  - 采用：审查材料从权威日志筛出并给内容标明身份（事实不能当指令）；结论是封闭的几种，非法结论直接失败，不默认放行。
  - 不采用：它用一次独立的模型调用做审查，不在主会话里。这里按 D10 / D11 由 Main 在自己的会话里复盘，同一回合内即可调整计划，Main 也保留项目上下文。

### 坑与发现

- 复盘开始时的节点状态检查必须在 `runReserved` 之前同步完成，否则非法请求会变成未处理的拒绝，而不是调用方当场收到的错误。
- 全部使用 `ctx.reviews` 的测试环境都要挂载 `ReviewService`（`ProjectRuntime` 依赖它），已同步更新 `tests/project/runtime/helpers.ts`。
- 在 Git Bash 下运行全量测试，`tests/llm/auth/*` 会因 GNU `whoami` 遮蔽 `whoami.exe` 而失败，与本 Step 无关，用 PowerShell 运行即可。

### 验证

- 根目录 `pnpm typecheck` 通过；`pnpm test` 106 个文件、663 项全部通过（PowerShell）。
- `rpc`：`tsc --noEmit -p rpc` 通过；`vitest run --config rpc/vitest.config.ts` 46 项通过。
- `frontend`：`pnpm typecheck` 通过；`pnpm test` 21 个文件、135 项通过（前端未修改）。
- 新增离线测试：
  - `tests/node/review.spec.ts`：同批次写入决定与复盘记录、版本过期整批不写、返工计数与重启恢复、`escalate` 不改变节点、事件流校验、Human 返工入口仍限 `submitted`。
  - `tests/project/runtime/mainreview.spec.ts`：
    - 查证后确认完成并解锁下游；
    - 返工意见在下一回合送达，且下一回合结束后重新变为待复盘；
    - 只能判一次；
    - 没有判定时节点不变且仍待复盘；
    - 返工第 3 次被拒、从未执行的节点不能被 Main 判完成；
    - 复盘期间版本变化使判定失效；
    - 复盘期间节点与 Main 被锁定、取消后恢复；
    - 回复被截断、锁定节点不能被复盘；
    - `read_node_turn` 的分页与越权调用被拒。
  - `tests/host/project/turn.spec.ts`：经 RPC 发起复盘并读到判定、锁定节点被拒。
  - `rpc/tests/project.spec.ts`：新目标与新字段的严格校验。
- **真实模型验收（经用户决定免除，2026-10-15）**：
  - 计划规定的五个场景（成果达标则完成；成果不足则发返工意见而不完成；节点从未执行则不完成；Node 下一回合按意见补做；Main 从成果自行发现需要调整下游并修改计划）未全部验收。用户决定不再做真实验收，直接把 F10.4b 与 F10.4 标记为 ✅；该授权只针对本 Step，不作为后续 Step 的豁免。
  - 实际跑过的部分：先尝试 `gpt-6-luna`（ChatGPT 订阅），因本机 ChatGPT 凭据无法加载（`AUTH`）而未发出任何请求；用户改为测试本地 Qwen（`qwen3.8-27b`，内网服务），场景 1「成果达标则完成」通过：Node 依次 `register_resource` → `fetch_resource` → `submit_completion`（约 34 秒）；Main 复盘依次 `read_node` → `fetch_resource` → `read_node_turn` → `read_roadmap` → `submit_review(complete)`，判定前打开了产物与工作日志，节点进入 `completing`，下游解锁（约 54 秒）。Main 在判定后还调用了 `set_resource_access`，属于计划外的附带操作，未影响判定。
  - 场景 2–5 曾在一次被中止的运行中产生过证据文件（本机临时目录，未入库），未经分析，不作为任何结论；改由 Codex 代跑的尝试也被用户叫停。
  - 验收脚本（五场景，Qwen）未合入仓库。
- 未覆盖：Main 在真实模型下是否会为了省 token 而不查证据；清单上限（1,500 / 20 / 5）是否合适，需要在真实验收中观察后调整。

### 下一步

- 未验收的风险留到 F10.5 长程集成验收中观察：Main 是否为省 token 不查证据、是否识破 Node 虚报、`modify_roadmap` 是否出现类似 BUG-010 的参数失败、清单上限（1,500 / 20 / 5）是否合适。
- 前端展示（复盘入口、结论与理由、返工次数、「待复盘」提示）交给 `frontend-plan.md`。
- F10.5 长程集成验收。

<a name="devlog-f10-5-rework-loop"></a>

## F10.5 F10 长程集成验收

### 做了什么

- **离线完整场景**（`tests/integration/rework.spec.ts`，模型脚本见 `tests/integration/rework/script.ts`，打开与重启工具见 `tests/integration/rework/helpers.ts`）：一个 Project 依次经过以下 10 个回合，中间两次关闭 App 后用同一个 SQLite 文件重新打开：
  1. Main 规划 evidence → synthesis；
  2. evidence 发布草稿并 `submit_completion`，进入 `submitted`：不能再启动，下游不解锁，等待复盘；
  3. Main 复盘时打开草稿发现没有来源，判 `rework` 并附意见：节点回到 `idle`，返工 1 次，意见等待送达；
  4. **第一次重启**：Project、Workspace 绑定、Roadmap、节点、资源、Mailbox 和两个会话的事件全部与重启前一致，复盘状态不变；
  5. evidence 续接原会话，第一条请求带着返工意见，发布带来源的文件后重新提交；
  6. Main 先看工作日志、再打开产物，判 `complete`，然后在同一回合用 `modify_roadmap` 加入 validation，并让 synthesis 依赖它（Roadmap 版本 3）；
  7. 请 Main 复盘从未执行的 validation：判 `complete` 被拒绝，改为 `escalate`，节点不变；
  8. validation 执行并提交，Main 复盘判完成，再把两份资源共享给 synthesis；
  9. synthesis 读取共享资源后提交；
  10. Main 复盘判完成。
  **第二次重启**后再比对一次，并要求：三个节点都由 Main 判定完成、节点与 Roadmap 的快照等于事件重放的结果、每个会话的回合都开始且结束过一次、全程只有一次预期的工具失败（`never-ran`）、mock 模型脚本恰好用完、两次重启后没有自动发起模型请求。
- **真实模型验收脚本**（`scripts/rework.ts`，`gpt-6-sol`）：流程与离线场景相同，包括两次重启，逐回合把证据写入 `NAVO_EVIDENCE_DIR` 或临时目录，失败时写 `failure.json`。按用户决定，规划由 Main 自己调用 `create_roadmap` 完成，不绕开 BUG-010。各回合断言判定结果，不断言文字：草稿必须被返工；补做后必须由 Main 判完成，并在同一回合新增恰好一个工作节点、让 synthesis 依赖它；从未执行的节点不能被判完成；最终三个节点都由 Main 判定完成。
- `scripts/acceptance.ts` 允许脚本另选订阅模型，默认仍是 `gpt-6-luna`，已补测试。`scripts/longterm/evidence.ts` 的状态快照增加作业单、待送达意见、最近复盘、确认人和返工次数。`tests/integration/longterm/script.ts` 导出模型脚本小工具供新场景复用，原场景不变。
- 本 Step 不改生产代码和公共契约。

### 关键决策

- **重启方式**：在同一进程内关闭 App，再用同一个数据库文件新建 App。状态全部从磁盘重新读出，不经过内存；跨进程的 Host 重启已由 `tests/host/process.spec.ts` 覆盖，不再重复。
- **按会话切换脚本**：重启时新的 mock adapter 从上一次已消费的位置接着取脚本，节点 ID 和资源 ID 由脚本从工具结果中取出再回填。这一做法参考 DeepSeek Harness 的 `packages/test-support/llm-replay/README.md`（按会话编排脚本、用 `{{fromRequest:...}}` 从请求回填运行时 ID）。不采用它“录下真实会话再回放”的 fixture：真实运行只保留证据，避免模型输出一变离线测试也跟着变。
- **比对时忽略列表顺序**：重启前后比较节点和资源时按 ID 排序，原因见下面的 BUG-011。其余内容（含会话事件顺序）严格比对。BUG-011 修复后已改回严格比对（[99](BugInvestigations.md#bugfix-bug-011-restart-order)）。
- 测试超时设为 20 秒：单独运行约 0.7 秒，全量并发时超过了默认的 5 秒。

### 坑与发现

- **BUG-011**：重启后 `getByProject` / `listByProject` 的顺序从创建顺序变成了 ID（UUID）顺序，原因是恢复时按 `owner_id` 排序读取事件。会影响资源列表 RPC、Main 的项目事实和节点可见资源的展示顺序。已登记，本 Step 不修，见 [99](BugInvestigations.md#bugfix-bug-011-restart-order)。
- 脚本中的 `call(...)` 在构造时就要求 ID，引用后面才产生的 ID 时必须用 `step(() => call(...))` 延后求值。
- 本机当前只有 Node 22.23.1（`engines` 要求 ≥ 24，只是警告），`node:sqlite` 可用。新 worktree 需先执行 `pnpm install --frozen-lockfile`。

### 验证

- `pnpm typecheck` 通过；`pnpm test` 107 个文件、665 项全部通过（PowerShell，Node 22.23.1）。
- 新场景与原 longterm 场景连续跑 5 次全部通过，未出现不稳定。
- **真实模型验收（2026-10-15，经用户同意，`gpt-6-sol`）：未通过，停在规划阶段。**
  - 凭据：第一次检查时刷新令牌返回 `invalid_grant`，用户重新执行 `pnpm chatgpt login` 后，模型列表中有 `gpt-6-sol`。
  - `01-confirm`（约 26 秒，2 步）：Main 读取 Roadmap，复述目标和两个节点并请求同意，没有提前规划，符合预期。
  - `01-plan`（约 160 秒，16 步）：15 次 `create_roadmap` 都给 work 节点带上 `control: "checkpoint"`，全部被拒；回合在 16 步上限处 `blocked`。这就是 BUG-010，记录追加在 [95](BugInvestigations.md#bugfix-bug-010-roadmap-schema)。
  - 后续回合（交作业、返工、两次重启、Main 判完成和改计划）都没有执行，F10.4b 的真实场景也因此仍未验证。证据在本机 scratchpad 的 `rework-run1/`（未入库）。
  - 因此当时 F10.5 保持 🔄。
- **真实模型复验（2026-10-15，BUG-010 修复后，`gpt-6-sol`，云端容器）：前 6 个回合通过。**
  - 期间按用户选择调整场景：第 2 回合由 Human 明确要求 Node 先提交未标来源的草稿；节点标题匹配不区分大小写。为此还修正了 Node 拒绝 Human 明确提交请求的问题，并把 Roadmap 修改工具按动作拆分（[95](BugInvestigations.md#bugfix-bug-010-roadmap-schema)，[PR #65](https://github.com/likeWind221/Navo/pull/65)）。
  - 通过：首次 `create_roadmap` 成功；Node 按要求提交草稿；Main 判返工并给出具体意见；重启前后状态一致；Node 补交 sourced.txt；Main 判完成并首次 `edit_node` 即成功调整 synthesis。
  - 第 6 回合 Main 选择改写 synthesis 而非新增验证节点，未满足“恰好新增一个节点”的场景断言，第 7–11 回合未执行。
  - 2026-10-15 经用户决定免除第 7–11 回合的真实模型验收，F10.5 标记 ✅。这些回合覆盖的能力（从未执行的节点不能被判完成、新增验证节点后按依赖推进、synthesis 由 Main 判完成、第二次重启）仅由离线场景验证。证据在云端容器 scratchpad 的 `rework-sol10/`（未入库）。

### 下一步

- F10.5 与 Phase 10 已标记 ✅（第 7–11 回合真实验收经用户决定免除）。若之后补跑，可在第 6 回合复核指示中告知 Main 工作区有 validation.txt，再观察它是否新增验证节点。
- BUG-011 已在 `fix/bug-011-restart-order` 修复（[99](BugInvestigations.md#bugfix-bug-011-restart-order)）。
