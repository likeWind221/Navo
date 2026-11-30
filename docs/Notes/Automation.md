# 任务自动化

[文档入口](../README.md) · [当前待办](../Plan.md)

- [F11.0 自动化流程与自主运行架构设计收口](#devlog-f11-0-design)
- [F11.1 AutoRun 最小自动推进闭环](#devlog-f11-1-autorun)
- [F11.2：AutoRun 暂停、恢复与失败处理](#devlog-f11-2-pause-resume)
- [F11.3：AutoRun 全自动推进公共契约](#devlog-f11-3-autorun-contract)
- [F11.4：F11 长程自动化验收](#devlog-f11-4-autorun-acceptance)
- [F11.3：桌面公共契约独立验收](#devlog-f11-3-desktop-acceptance)

<a name="devlog-f11-0-design"></a>

## F11.0 自动化流程与自主运行架构设计收口

> 日期：2026-10-16  
> 状态：🔄 设计已确认，待进入 F11.1  
> 范围：只收口 Phase 11 的自动化流程；不修改生产代码。记忆/上下文压缩归入 Phase 12，RAG 归入 Phase 13。

### 1. Phase 11 的目标

Phase 10 已经形成完整的 Human Gate 工作流：

~~~text
Human
  ↓
启动 Main / Node Turn
  ↓
Agent 执行
  ↓
Human 决定下一步
~~~

Phase 11 的目标，是在**不改变 Project、Roadmap、Main、Node 的既有职责**的前提下，增加一个程序化的自动驱动层，使一个已经具备明确 Goal 和 Roadmap 的 Project 可以连续运行：

~~~text
Human 显式启动 AutoRun
          ↓
      Auto Driver
          ↓
   Main / Node Turn
          ↓
      产生事件
          ↓
   Reconcile + Dispatch
          ↓
      下一次 Turn
          ↓
        继续推进
~~~

核心问题是：

> **一个 Turn 结束后，系统如何根据当前 Project 事实确定下一步由谁继续工作，并避免重复、冲突和无限运行？**

F11 只解决**自动执行闭环**。上下文压缩和长期知识检索分别留给 F12、F13。

#### 1.1 F11 与现有 Human Gate 的边界

F11 的“全自动”指：

> **在已经确认的 Project Goal / Roadmap 范围内，自动完成 Main / Node 的连续执行与复盘。**

F11 **不绕过既有的两个人工 Gate**：

- F9.10：新的 Project 规划或 Roadmap 重大调整仍需用户同意；
- F10.4b：Node 的最终完成仍由 Main 通过 submit_review 作出唯一判定。

因此：

~~~text
已有 Roadmap
    ↓
AutoRun 自动执行
    ↓
Node 自主推进
    ↓
submit_completion
    ↓
Main 自动 Review
    ├── complete → 解锁后继
    ├── rework   → Node 继续
    ├── skip     → 沿用现有跳过语义
    └── ask_human / 需要新规划 → 停止自动推进
~~~

F11 暂不设计 Human-in-the-loop 的交互细节，只保留上述边界；具体接管、审批、恢复 UI 留待后续阶段。

### 2. 现有架构映射：F11 不新增重复领域模型

本次对当前 master 的 ProjectRuntime、Roadmap、Node、NodeSession、Mailbox、ReviewService 和 AgentRuntime 进行映射后，结论是：

| 现有组件 | 已有职责 | F11 的使用方式 |
|---|---|---|
| Project | 长期项目边界与 Goal | AutoRun 的宿主 |
| Roadmap | Node + dependency 的权威 DAG | 直接作为自动调度依据 |
| Node | goal、done_when、依赖、生命周期 | 自动执行的基本工作单元 |
| NodeSession | Node 的连续上下文与多 Turn | 同一 Node 内持续推进 |
| Main Session | 项目级长期上下文 | 自动规划/复盘的执行上下文 |
| ProjectRuntime | Main / Node 执行入口、占用与收口 | Auto Driver 的执行落点 |
| Mailbox | Node → Main 的项目级消息 | 触发 Main 自动处理 |
| ReviewService | submit_review 完成/返工/跳过/Human 判定 | 自动复盘直接复用 |
| AgentRuntime | 通用 Agent 执行引擎 | Main / Node 继续共用 |

因此 F11 **不新增**：

- Work Graph：Roadmap 本身就是项目任务图；
- Task Packet：Node 本身已经携带目标、完成标准、依赖和 Session；
- MainAgentRuntime / NodeAgentRuntime：继续复用唯一 AgentRuntime；
- 独立 Workflow Engine：自动流程由 Auto Driver 消费现有领域状态完成。

### 3. Auto Driver 的定位

Auto Driver 是**程序控制层，不是另一个大脑**。

~~~text
                 ┌──────────────────┐
                 │      Main        │
                 │ 项目级决策 / 复盘 │
                 └────────┬─────────┘
                          │
                 ┌────────▼─────────┐
                 │      Node        │
                 │ 具体任务自主执行  │
                 └────────┬─────────┘
                          │
                    Domain Events
                          │
                 ┌────────▼─────────┐
                 │   Auto Driver    │
                 │ Reconcile/Dispatch│
                 └────────┬─────────┘
                          │
                     下一次 Turn
~~~

Auto Driver 负责：

1. 监听/接收 Project、Node、Mailbox、Turn 等变化；
2. 将事件合并为一次幂等的 Reconcile；
3. 根据 Roadmap 和现有生命周期判断谁现在可以运行；
4. 调用已有 ProjectRuntime / NodeSession 启动或继续 Turn；
5. 防止同一个 Main / Node 被重复启动；
6. 记录本次 AutoRun 的回合预算与停止原因；
7. 在完成、失败、阻塞、取消、中断等终点停止或继续调度。

Auto Driver **不负责**：

- 不自己进行 LLM 推理；
- 不替 Main 决定项目方向；
- 不替 Node 完成任务；
- 不直接修改 Roadmap；
- 不创建新的 AgentRuntime。

### 4. AutoRun 生命周期

F11.0 不再新增一个持久化的 manual / auto Project 领域状态机。自动化首先被定义为**一次运行许可（AutoRun）**：

~~~text
IDLE
  │ start
  ▼
RUNNING
  │
  ├── 正常完成 ──→ COMPLETED
  ├── 失败/中断 ─→ PAUSED
  ├── 无可执行节点 ─→ PAUSED
  └── 达到预算 ──→ PAUSED
~~~

AutoRun 至少需要在运行时记录：

- runId
- status
- mainTurnCount
- nodeTurnCount
- 当前活跃 Main / Node
- 最近一次停止原因

其中 Project / Roadmap / Node 仍然是**事实来源**，AutoRun 只记录本次自动运行过程。

同一 Project 同时只能存在一个有效 AutoRun；同一 AutoRun 内同一 Main 不得并发两个 Turn，同一 Node 不得并发两个 Turn。

### 5. 自动推进闭环

#### 5.1 基本调度循环

每次 Turn 或领域事件收口后，Auto Driver 都进入一次 Reconcile：

~~~text
Event
  ↓
Reconcile
  ↓
读取 Project / Roadmap / Node / Mailbox 当前事实
  ↓
判断当前最高优先级动作
  ↓
Dispatch 一个或多个合法 Turn
  ↓
等待新的 Event
  ↓
再次 Reconcile
~~~

Reconcile 必须是幂等的；同一 Project 同时到来的多个事件可以合并，不能因为一个事实变化触发多个重复 Turn。

#### 5.2 Main / Node 自动推进顺序

在 AutoRun = RUNNING 时，按以下顺序处理：

~~~text
Reconcile
   │
   ├─ Project 已完成/归档/不可运行
   │       → COMPLETED / STOP
   │
   ├─ 存在未处理的 Node → Main 请求
   │       → Main Turn
   │
   ├─ 存在 submitted Node
   │       → Main Review Turn
   │
   ├─ 存在已经开始但尚未完成的 Node
   │       → 继续该 Node Session
   │
   ├─ 存在 eligible Node
   │       → 启动 Node Turn
   │
   └─ 无 eligible Node
           → PAUSED
             等待用户批准新的 Roadmap / 规划
~~~

这里有三个关键规则：

**第一，Main 不是自由聊天循环。**

Main 只因明确的项目级事件被唤醒：

- Node 发送 Project-level request；
- Node 已 submitted，需要 Main Review。

Main Turn 必须产生可观察的领域动作或判定；普通文本输出不能再次自触发 Main。

**第二，Node Turn 结束不等于 Node 完成。**

~~~text
Node Turn 1
    ↓
正常结束、未 submit_completion
    ↓
继续同一 Node Session
    ↓
Node Turn 2
    ↓
...
    ↓
submit_completion
    ↓
submitted
    ↓
Main Review
~~~

只有 submit_completion 才进入 F10.4b 的 Main Review。

**第三，Roadmap 没有可执行节点时，不允许 Main 自动绕过 F9.10 重新规划。**

此时自动流程停止，等待用户批准新的规划/路线后再继续。

### 6. Node 并行与资源边界

F11.0 从架构上支持多个独立 Node 并行，但首版实现默认：

> maxConcurrentNodes = 1

原因是当前 Project Workspace 是共享真实目录；已有文件级并发控制只能防止部分写冲突，不能证明两个 Node 在语义上可以安全并行。

因此调度原则冻结为：

~~~text
A ──→ C
B ──→ C

A、B 无依赖
    ↓
理论上可以并行

C 依赖 A、B
    ↓
必须等待
~~~

进一步放开并行时必须同时满足：

- Roadmap dependency 不冲突；
- Node 不共享同一个正在变更的资源；
- 不违反现有 Workspace / Resource 权限；
- 不绕过 ProjectRuntime 的 Node 占用保护。

因此：

- **F11.1** 先做单 Node 自动闭环；
- **F11.2** 再实现多 Node 调度；
- **F11.3** 再放开并行与资源冲突控制。

### 7. Node → Main 自动唤醒

现有 Mailbox 已经承担 Node → Main 的事实记录，但过去不会自动启动 Main。

F11 的变化是：

~~~text
Node
  ↓
send_to_main
  ↓
Mailbox 持久化
  ↓
Domain Event
  ↓
Auto Driver Reconcile
  ↓
Main Turn
  ↓
read_mailbox
  ↓
处理请求
~~~

这里必须解决**重复唤醒**：

- 同一 Mailbox 消息只能被一次自动 Main Turn 消费；
- Driver 必须记录已处理的消息位置/序号；
- 同一消息不能因为多次 Reconcile 被重复触发 Main；
- 消息进入 Mailbox 不直接递归调用 Main，而是统一经过 Auto Driver 调度。

### 8. Main Review 与 Roadmap 边界

Main Review 继续严格复用 F10.4b：

~~~text
submitted Node
      ↓
Main Review
      ↓
submit_review
 ┌────┼────┬──────────┐
 ↓    ↓    ↓          ↓
完成  返工  跳过     交给 Human
~~~

其中：

- complete：沿用 F10.4b，完成 Node 并解锁合法后继；
- rework：把 Node 返回可执行状态，并将反馈送入下一 Turn；
- skip：沿用现有跳过语义；
- ask_human：停止 AutoRun。

**Main 可以在已有用户批准的 Roadmap 范围内推进和复盘，但不能通过 AutoRun 绕过 F9.10 新增一条未经用户同意的规划路线。**

这保证 F11 的自动化是：

> **自动执行已经确定的工作，而不是自动替用户决定新的项目方向。**

### 9. 回合预算

预算按**一次连续 AutoRun**计算，而不是 Project 生命周期累计：

| 预算 | 首版默认值 | 计数对象 |
|---|---:|---|
| Node Auto Turns | 64 | 实际进入执行的自动 Node Turn |
| Main Auto Turns | 32 | 实际进入执行的自动 Main Turn |

规则：

- 排队后未真正进入 Turn 的请求不计数；
- Human 主动发起的 Turn 不计入 AutoRun；
- 任一预算达到上限，AutoRun → PAUSED，停止自动启动新 Turn；
- 新的 AutoRun 重新计数；
- F11.2 的 Resume 从当前 Project 状态重新建立连续 AutoRun，因此使用新的 runId 与新的预算窗口，不恢复上一连续窗口的预算计数；
- F10 已有的单 Turn maxSteps = 150 继续有效；
- AgentRuntime 自身已有的瞬时/模型级错误处理不由 F11 重复实现。

64 / 32 是首版安全上限，用于防止自动流程无限运行；后续通过 F11 长程验收再调整。

### 10. 失败、取消、中断与重启

#### 10.1 Turn 级异常

~~~text
Turn
 │
 ├─ success
 │    └→ Reconcile → 继续
 │
 ├─ failed
 │    └→ PAUSED
 │
 ├─ cancelled
 │    └→ PAUSED
 │
 └─ interrupted
      └→ PAUSED
~~~

F11.0 的原则是：

> **完整 Turn 失败后默认不自动重跑。**

避免因为旧事件、网络异常或状态竞争造成重复副作用。后续如果需要有限重试，应作为独立设计，不隐式加入 F11.0。

#### 10.2 AutoRun 级停止

以下情况统一停止自动推进：

- Node / Main Turn failed；
- Node / Main Turn cancelled；
- Node / Main Turn interrupted；
- Main Review 返回 ask_human；
- 达到 Main / Node 回合预算；
- Roadmap 无 eligible Node 且需要新的规划；
- Project 已完成、归档或不可运行。

应用重启后：

> **不恢复原 AutoRun 的运行态，不自动唤醒 Agent。**

已有 Project / Roadmap / Node / Session 事实继续从 SQLite 恢复，但需要重新建立 AutoRun。

### 11. F11.0 验收标准

F11.0 只验收设计，不修改生产代码：

- [x] 明确 Phase 11 只负责自动执行，不负责 F12/F13；
- [x] 明确 Roadmap 即项目任务图，不新增 Work Graph；
- [x] 明确 Node 自带 Goal / done_when，不新增 Task Packet；
- [x] 明确 Auto Driver 是程序调度层，不是 Agent；
- [x] 明确 AutoRun 生命周期；
- [x] 明确 Event → Reconcile → Dispatch 闭环；
- [x] 明确 Node 多 Turn 连续推进；
- [x] 明确 submit_completion → Main Review 边界；
- [x] 明确 Node → Main 自动唤醒与消息去重；
- [x] 明确 Main 同时最多一个 Turn、Node 同时最多一个 Turn；
- [x] 明确多 Node 并行的架构支持与首版默认串行；
- [x] 明确 F9.10 新规划需用户同意，不被 AutoRun 绕过；
- [x] 明确 F10.4b submit_review 仍是 Node 完成的唯一判定；
- [x] 明确 64 / 32 AutoRun 回合预算；
- [x] 明确失败、取消、中断、预算耗尽和无可执行节点的停止语义；
- [x] 明确重启不自动恢复 AutoRun；
- [x] 明确 F11.1–F11.4 最小开发顺序。

### 12. 下一步最小开发顺序

~~~text
F11.0  设计确认
   ↓
F11.1  单 Node 自动闭环
       AutoRun
        → Node Turn
        → Node 继续 Turn
        → submit_completion
        → Main Review
        → 下一 Node
   ↓
F11.2  Auto Driver 多 Node 调度
       Roadmap eligible / blocked
       Main 唤醒 / 事件去重
   ↓
F11.3  并行与资源冲突控制
       maxConcurrentNodes > 1
   ↓
F11.4  长程自动化验收
       完成 / 返工 / 跳过 / 异常 / 重启
~~~

F11 的最终完成标准：

> **在一个已经确认 Goal 与 Roadmap 的 Project 中，Human 只需启动一次 AutoRun，Navo 即可通过 Auto Driver 连续驱动 Node 多 Turn 执行、自动触发 Main Review、按照 Roadmap 依赖继续推进，并在完成、异常、预算耗尽或需要新的人工规划时明确停止。**

<a name="devlog-f11-1-autorun"></a>

## F11.1 AutoRun 最小自动推进闭环

> 日期：2026-10-16  
> 状态：🔄 代码与 GitHub CI 已通过；本机完整验证未完成，PR #67 尚未合并。  
> 基线：`master` `38c142c`；开发分支 `phase11-f11.1-autorun`。

### 做了什么

- 新增 `src/project/autorun.ts` 的 `AutoRunService`：Human 在 Core 发起一次 AutoRun，顺序选取 Roadmap 中 `idle` 节点，复用 `ProjectRuntime.startNode/continueNode` 驱动同一个 NodeSession 的多个 Turn。
- Node 通过已有 `submit_completion` 进入 `submitted` 后，自动调用 `ProjectRuntime.startReview`，Main 的 `submit_review` 仍是唯一完成判定；complete/skip 交给 Roadmap 原有解锁逻辑，rework 继续原 Node Session。Main Review 可以在复盘过程中使用既有 Roadmap Mutation 工具重新规划，AutoRun 在每轮决策后重新读取权威 Roadmap，因此新增或调整的后续 Node 会自然进入下一轮调度。
- 同一 Project 防止重复 AutoRun；遇到 escalation、缺少 Review 判定、非 completed Turn、Project 不可用或执行对象占用时终止最小循环。已有 Human Runtime API 保持不变。
- 在 `src/app.ts` 接入插件，`src/project/errors.ts` 增加独立 AutoRun 错误码；新测试覆盖单 Node 多 Turn、依赖链、返工、去重、取消、缺失规划、复盘升级与未决。

### 关键决策

- Auto Driver 只负责下一 Turn 的确定性调度，不创建第二套 AgentRuntime，也不直接写 Roadmap/Node 领域事实；Roadmap 的认知性修改仍由 Main Agent 通过既有规划工具完成。
- F11.1 使用顺序 await 循环，不实现 F11.2 的复杂暂停/恢复、回合预算与重启状态机；不增加 RPC / Host / 前端契约（F11.3）。
- Main Review 原样复用既有权限，允许 Main 在 AutoRun 中根据新证据修改 Roadmap；AutoRun 不绕过 Main 直接规划。

### 关键机制与发现

- 必须在 Review Turn 收口后重新读取 Node `lastReview` 与 `reviewedRevision`，不能仅凭 Turn `completed` 判定完成。
- `escalate` / 未作决定需要终止自动推进，否则 submitted Node 可能触发重复 Review。
- AutoRun Service 生命周期取消信号向既有 ProjectRuntime 传递；对外主动暂停/恢复和失败分类仍属 F11.2。
- Main 重新规划后必须重新读取 Roadmap，而不能继续使用上一轮的 Node 列表；新增 Node、依赖调整和顺序变化都应由下一轮调度自然生效。
- 新增回归场景已验证：Node A 交作业 → Main 在 Review 中新增 Node B → Main 完成 Review → AutoRun 自动发现并执行 Node B。

### 验证与下一步

- PR：<https://github.com/likeWind221/Navo/pull/67>。
- GitHub Actions CI #271（`38865121414`）：`pnpm install --frozen-lockfile`、`pnpm typecheck`、`pnpm test` 均通过。
- 当前执行环境缺少依赖且无法访问 GitHub / npm，尚未完成本机同等检查，因此保持 🔄、不合并 `master`。
- 当前不再把 Main 的 Roadmap 修改权限作为 F11.1 阻塞项；它是 AutoRun 自主重规划闭环的必要能力。F11.2 随后补齐预算、暂停/恢复、异常与重启语义。

<a name="devlog-f11-2-pause-resume"></a>

## F11.2：AutoRun 暂停、恢复与失败处理

### 1. 阶段定位

F11.1 已建立 AutoRun 的最小自动推进闭环：Node Turn → submit_completion → Main Review → 下一 Node。

F11.2 不新增新的 Agent Runtime，也不改变 ProjectRuntime、Roadmap 或 Node 的领域职责，而是在 AutoRun 控制面补齐可靠运行边界：

- Turn budget：Node 64、Main 32；
- Human pause / resume；
- failed / cancelled / interrupted / blocked 的明确停止语义；
- 预算耗尽后停止自动 Dispatch；
- 重启后不自动唤醒 Agent。

### 2. AutoRun 状态

首版 AutoRun 状态为：

```text
RUNNING
   │
   ├── 正常完成 ──→ COMPLETED
   │
   ├── Human pause
   ├── Turn failed / cancelled / interrupted / blocked
   ├── budget exhausted
   ├── busy / no runnable node
   └── review escalation / undecided
              │
              ▼
           PAUSED
              │
            Resume
              │
              ▼
        新的 AutoRun budget window
```

`COMPLETED` 只表示 Roadmap 已完成；其他自动停止均保留为 `PAUSED`，等待 Human 决定下一步。

### 3. Pause / Resume

#### 3.1 Pause

Human 请求 Pause 时不直接 abort 当前 Agent Turn。

```text
Human Pause
    ↓
pauseRequested = true
    ↓
当前 Turn 正常收口
    ↓
PAUSED
```

如果当前没有执行中的 Turn，则立即进入 PAUSED。

这样可以避免在工具执行过程中强行中断造成部分副作用。

#### 3.2 Resume

Resume 从当前 Project / Roadmap / Node 状态继续，但**重新建立一个连续 AutoRun budget window**。

因此：

- 新的 AutoRun 获得新的 `runId`；
- Node / Main 回合预算重新从 0 计数；
- 不复制或重置 Project、Node、Session、Roadmap 等领域事实；
- 当前 Roadmap 以 Resume 时的最新状态为准。

这与 F11.0 “预算按一次连续 AutoRun 计算、新的 AutoRun 重新计数”保持一致，也避免预算耗尽后 Resume 永远无法继续。

### 4. 回合预算

默认安全上限：

| 类型 | 上限 |
|---|---:|
| Node Auto Turn | 64 |
| Main Auto Turn | 32 |

计数只包含真正进入执行的自动 Turn。

达到上限后：

```text
当前 Turn 完成
      ↓
计数达到上限
      ↓
PAUSED
      ↓
不再自动 Dispatch 新 Turn
```

因此不会出现第 65 个 Node Turn 或第 33 个 Main Turn 被自动启动。

### 5. 失败分类

AutoRun 不对失败 Turn 做隐式自动重试：

| Turn 结果 | AutoRun 停止原因 |
|---|---|
| completed | 继续推进 |
| failed | `turn-failed` |
| failed + failure.code=interrupted | `turn-interrupted` |
| cancelled | `turn-cancelled` |
| blocked | `turn-blocked` |
| Main Review escalate | `review-escalated` |
| Review 无有效判定 | `review-undecided` |

其中 Main 的 `escalate` 是当前系统中明确的 Human 接管边界；未来若增加独立 `ask_human` 能力，应继续复用同一 PAUSED 语义，而不建立第二套 AutoRun 状态机。

### 6. 重启

AutoRun 运行态仍然只存在于进程内存：

```text
AutoRun RUNNING
      ↓
进程退出 / Host 重启
      ↓
Project / Node / Session 从 SQLite 恢复
      ↓
不存在旧 AutoRun runtime
      ↓
不会自动继续 Agent
      ↓
Human 显式重新 Start
```

因此 F11.2 不新增 AutoRun 持久化表，也不改变 F10 的 Session 中断恢复机制。

### 7. 修改范围

核心：

- `src/project/autorun.ts`
- `src/project/errors.ts`

测试：

- `tests/project/runtime/autorun.spec.ts`
- `tests/project/runtime/helpers.ts`（仅为 blocked 场景提供可控 AgentRuntime step limit）

文档：

- `_docs/102-devlog-f11-2-pause-resume.md`
- `_docs/backend-plan.md`
- `_docs/index.md`

明确不修改：

- ProjectRuntime
- AgentRuntime
- Node / NodeSession
- Roadmap
- SQLite 持久化结构
- Host / RPC / Electron

### 8. 验收矩阵

- [x] Human Pause 在 Turn 边界生效；
- [x] Pause 后可 Resume；
- [x] Resume 使用新的 AutoRun budget window；
- [x] Node 64 Turn 上限；
- [x] Main 32 Turn 上限；
- [x] failed 自动暂停且不重试；
- [x] cancelled 自动暂停；
- [x] interrupted 自动暂停；
- [x] blocked 自动暂停；
- [x] Main escalate / undecided 自动暂停；
- [x] 暂停状态保持单一 AutoRun 所有权；
- [x] AutoRun 不持久化运行态，重启不会自动执行。

代码已提交到 F11.2 专用分支。GitHub Actions 已通过 `pnpm typecheck` 与完整 `pnpm test`（109 个测试文件、687 个测试）；本机完整验证仍待用户侧执行。

<a name="devlog-f11-3-autorun-contract"></a>

## F11.3：AutoRun 全自动推进公共契约

> 日期：2026-10-16  
> 状态：✅ Kernel Host、前端独立检查与本机 Electron bridge 验证通过；2026-10-16 收口见 [108](Automation.md#devlog-f11-3-desktop-acceptance)，PR #71 的代码 head CI 已通过，收口提交仍按当前 head CI 门禁合并。
> 基线：F11.2 已合入 `master`。

### 1. 阶段定位

F11.1 建立 AutoRun 自动推进闭环，F11.2 补齐暂停、恢复、预算与失败处理。

F11.3 不重新设计 AutoRun 执行逻辑，而是把已有能力通过稳定的 Host / RPC / Electron 公共契约暴露给桌面：

- Human 可以启动 AutoRun；
- Human 可以暂停 / 恢复 AutoRun；
- 桌面可以查询当前 AutoRun；
- 桌面可以看到运行状态、当前/最后停留目标、Turn 计数和停止原因；
- RPC 方法全部带 `.v1` 版本；
- Host、RPC、Electron bridge 两端均进行严格输入/输出校验。

### 2. RPC 方法

| 方法 | 输入 | 输出 |
|---|---|---|
| `project.autorun.start.v1` | `ProjectRefInput` | `AutoRunSnapshotV1` |
| `project.autorun.pause.v1` | `ProjectRefInput` | `AutoRunSnapshotV1` |
| `project.autorun.resume.v1` | `ProjectRefInput` | `AutoRunSnapshotV1` |
| `project.autorun.get.v1` | `ProjectRefInput` | `AutoRunSnapshotV1 \| null` |

Start / Resume 是**启动控制**而不是长轮询接口：调用后立即返回当前 AutoRun snapshot；实际自动推进继续在 Kernel Host 内运行。

因此：

```text
Desktop
  |
  | project.autorun.start.v1
  v
Kernel Host
  |
  +--> AutoRunService.start()
  |
  +--> immediate snapshot
  |
  +--> background AutoRun continues
```

后续状态读取统一通过 `project.autorun.get.v1`，不创建第二套 AutoRun 状态源。

### 3. Snapshot

公共 snapshot 固定为：

```ts
{
  runId,
  projectId,
  status,
  nodeTurns,
  mainTurns,
  currentTarget,
  reason
}
```

其中：

- `status`：`running | paused | completed`
- `currentTarget)：`null`、`main` 或指定 Node
- `reason)：停止原因；运行中为 `null`
- `nodeTurns / mainTurns)：当前连续 AutoRun budget window 已消耗的 Turn 数

停止原因沿用 F11.2，不由桌面重新解释：

- `roadmap-complete`
- `no-eligible-node`
- `review-escalated`
- `review-undecided`
- `turn-failed`
- `turn-cancelled`
- `turn-interrupted`
- `turn-blocked`
- `node-turn-limit`
- `main-turn-limit`
- `human-paused`
- `project-unavailable`
- `busy`
- `aborted`

### 4. Error Contract

F11.3 将 AutoRun 控制错误作为稳定的 Project failure code 暴露：

- `auto-run-active`
- `auto-run-not-found`
- `auto-run-not-paused`
- `auto-run-unavailable`

Host 继续使用现有 `ProjectError -> RpcError -> desktop failure` 映射链，不在 Electron 层重新定义领域错误。

### 5. Electron Bridge

桌面层新增：

```text
shared project API
      |
      +--> IPC channel
              |
              v
        Electron main handler
              |
              v
          Kernel Host RPC
```

对应 IPC：

- `navo:project:autorun:start`
- `navo:project:autorun:pause`
- `navo:project:autorun:resume`
- `navo:project:autorun:get`

Preload 只负责桥接与解析，不持有 AutoRun 状态。

### 6. 状态边界

F11.3 不新增 Project 的持久化 `mode = manual | auto` 字段。

“人工 / 全自动”仍由控制面解释：

- 没有有效 AutoRun：人工模式；
- AutoRun = `running`：全自动运行；
- AutoRun = `paused`：自动运行已暂停，等待 Human；
- AutoRun = `completed`：本次 AutoRun 已完成。

AutoRun 本身仍然是进程内运行许可，不新增 SQLite 持久化表。

### 7. 验收

- [x] 四个 AutoRun RPC 方法均带 `.v1` 版本；
- [x] Start / Pause / Resume / Get 均使用严格 ProjectRef 输入；
- [x] Snapshot 对状态、Turn 计数、target、reason 严格校验；
- [x] Get 支持不存在时返回 `null`；
- [x] AutoRun 错误映射到稳定 Project failure code；
- [x] Electron IPC / preload / shared API 已接入；
- [x] Start / Resume 不阻塞等待整个 AutoRun；
- [x] Kernel Host typecheck / test（GitHub CI：111 files / 693 tests）
- [x] Frontend typecheck / test / build（139 项测试）；
- [x] 本机 Electron 实际调用验证（正式 preload / IPC 与 Mock Kernel Host，退出码 0）；正式页面 AutoRun 控件与视觉交互未包含在本次验收范围。

### 8. 下一阶段

F11.4 已完成，见 [105](Automation.md#devlog-f11-4-autorun-acceptance)。F11.3 本次补齐前端独立检查与 Electron 公共契约调用验收；正式页面当前无 AutoRun 控件，不能把本次结果解读为产品交互验收完成。

后端下一步可规划 Phase 12 上下文压缩，须独立介绍、确认，不自动实施。前端 F5.4–F5.8 保持原状态。

<a name="devlog-f11-4-autorun-acceptance"></a>

## F11.4：F11 长程自动化验收

> 日期：2026-10-16
> 状态：✅ 本机离线、真实模型与代码 head CI 已通过；收口文档提交仍按当前 head CI 门禁合并。
> 基线：F11.3 `5f6112c`；开发分支 `phase11-f11.4-longterm-acceptance`。

### 做了什么

F11.4 不新增 AutoRun 生产状态机，而是把 F11.1、F11.2 与 F11.3 的能力放进持久化 Project 生命周期中进行长程验收。

新增两类离线场景：

1. **暂停 → 重启 → 显式 Start → 完成**
   - Node A 提交；
   - Human 在 Turn 边界请求暂停；
   - App 重启后验证 Project / Roadmap / Node / Session 持久状态不变；
   - 确认重启不会自动恢复 AutoRun；
   - Human 显式 Start，重新建立 AutoRun；
   - Main 对 A 返工，A 使用原 Session 再次提交；
   - Main 完成 A；
   - Node B 提交后由 Main skip；
   - 最终 AutoRun 以 `roadmap-complete` 完成。

2. **失败 → 重启 → 显式 Start**
   - Node 首个 Turn 失败；
   - AutoRun 停止为 `turn-failed`，不自动重试；
   - App 重启后没有 AutoRun runtime，也没有新增模型请求；
   - Human 显式 Start，重新建立 AutoRun；
   - Node 使用已绑定 Session 继续，最终由 Main 完成。

同时新增真实模型验收入口 `scripts/autorun.ts`，复用现有 acceptance 配置与 evidence 落盘机制；真实运行失败时保存 `failure.json` 与当前 Project 状态。

### 关键决策

长程验收关注的是**事实能否跨运行边界保持一致**，而不是重复测试 AutoRun 单元状态机。

~~~text
Human-approved Goal + Roadmap
          |
          v
      AutoRun
          |
     +----+----+
     |         |
   Node A    Main Review
     |         |
     +----<rework
          |
       Node B
          |
       Main Review
          |
          v
   roadmap-complete

Pause / Failure
       |
       v
   App Restart
       |
       +--> durable Project state restored
       |
       +--> AutoRun runtime absent
       |
       v
Human Start
       |
       v
start a new AutoRun from current domain state
~~~

离线场景使用真实 SQLite 文件，并在同一个数据库文件上重新创建 App；不引入新的 AutoRun 持久化表。这样可以直接验证 F11.2 “重启不自动恢复”的边界。

### 坑与发现

- F11.4 不应通过修改 `AutoRunService` 的预算配置来制造短测试，否则会把测试专用配置扩散到生产 App 配置；暂停场景使用 Human pause，预算边界继续由 F11.2 专项测试覆盖。
- 重启前后比较的是 Project、Workspace、Roadmap、Node、Session 等持久事实；AutoRun snapshot 本身不参与比较，因为它本来就是进程内运行许可。
- 发现：`resume()` 只操作当前进程中仍存在的 paused AutoRun；重启后旧 AutoRun 已不存在，符合 F11.0/F11.2 “重新建立 AutoRun” 的设计，因此恢复入口应是 Human 显式 `start()`，而不是跨重启调用 `resume()`。
- Mock 场景中 `submit_completion` 是 Node Turn 的终止工具，因此工具调用后不再额外安排模型请求；`submit_review` 则允许 Main 在记录决定后继续总结，所以 fixture 为“tool call → text”。这一区分避免重启后的请求序列错位。
- 真实模型场景只验证实际 AutoRun 链路，不把模型具体回答当作确定性断言；确定性的 rework / skip / failure / restart 分支由离线脚本完整覆盖。

### 下一步

- 修正后代码 head `17ee6e3` 的 CI `verify` 已通过（[运行 38904406198](https://github.com/likeWind221/Navo/actions/runs/38904406198)，1 分 29 秒）；本机和真实模型验收均通过。F11.4 完成，交付走 [PR #70](https://github.com/likeWind221/Navo/pull/70)，收口文档提交仍待当前 head CI 通过后才合并。
- F11.3 前端独立验证继续保持原状态，本次不把后端场景通过等同于 Electron 验收。

### 2026-10-16 本机验收

环境：Windows / Node 24.19.0。用户授权同步 F11.4 分支并完成验收；本次只修正验收入口、输入与证据，不修改 AutoRun 生产逻辑。问题登记为 [BUG-012](BugInvestigations.md#bugfix-bug-012-autorun-acceptance)。

本机默认 `node` 为 22.23.1，低于仓库要求，检查时使用 Codex 随附的 Node 24.19.0。本机 pnpm 10.33.0 启动 `test` 时停留在包管理器进程；另一 bundled pnpm 尝试重整依赖并因无 TTY 拒绝，未修改依赖。最终直接运行 package scripts 指向的本地 TypeScript / Vitest 入口：

~~~text
node node_modules/typescript/bin/tsc --noEmit
node node_modules/vitest/vitest.mjs run --maxWorkers=4
node --use-env-proxy --import tsx scripts/autorun.ts
~~~

- 类型检查通过。
- 首轮完整测试 694/695 通过：既有 `tests/tools/fetch/network.spec.ts` 的 pinned HTTP 场景在 5 秒处超时；单独复验该文件 7/7 通过。未修改断言或超时；限制 4 个 worker 后完整套件 112 文件、695 测试通过。脚本最终修正后再跑同一完整检查，695/695 通过（50.10 秒）。该证据不证明最初超时的根因。
- 初始真实运行因 transport 失败暂停，随后显式代理直连脚本成功发出请求；空材料场景不能完成，已保留现场并结束。失败情况没有改写成通过，详见 BUG-012。
- 修正后真实模型 `gpt-6-sol` 通过：2 个 Node Turn、2 个 Main Review、4 份 Turn evidence、11 次模型请求、0 个记录错误；两个 Node 都读取共享的虚构输入并获 Main `complete` 判定，最终 `status=completed`、`reason=roadmap-complete`。
- 成功证据：`C:/Users/likeW/AppData/Local/Temp/navo-f114-acceptance-final-20261016/result.json`。内容包括模型请求、工具参数/结果、错误与 Project 状态；不包含凭据，复用现有机制去除 reasoning。
- 离线证明暂停/失败/重启/显式 Start/返工/依赖/skip；真实模型证明给定批准计划和有效共享材料后的自动完成链路。真实场景没有覆盖重启、返工、skip、桌面 UI 或上下文压缩。

本次新增的 `main()` 顶层调用保证脚本实际执行且失败非零退出；`evidence()` 收集 Main 与所有已绑定 Node Session 的 Turn，再复用 `captureTurn` 输出诊断记录。创建输入后以 Main 发布并公开 Resource，两个节点各自取材；不把领域硬依赖理解成自动转发上游私有内容。临时数据库和工作目录由脚本 finally 清理，证据单独保留。因原空材料运行由操作方结束，其临时现场另行保留用于诊断。

<a name="devlog-f11-3-desktop-acceptance"></a>

## F11.3：桌面公共契约独立验收

> 日期：2026-10-16；基线：master `e1afdcf`。
> 状态：✅ 本机完整检查、Electron 实际调用与代码 head CI 通过；收口提交仍执行当前 head CI 门禁。

### 做了什么

前端独立验证 F11.3 已交付的 `window.desktop.project.autoRunStart/Pause/Resume/Get`。修复验收中发现的 [BUG-013](BugInvestigations.md#bugfix-bug-013-autorun-desktop)：四个公共错误码遗漏页面提示，以及四项 AutoRun 测试未被默认发现。

新增 `frontend/scripts/qa/autorun.ts`，作为 Electron 专用验收入口，接入正式构建、预加载桥与 IPC 注册；通过已有 Mock Kernel Host 的真实 Project/AutoRun 服务运行，不在 Renderer 导入后端私有实现。

### 关键决策

- 本次验收是公共契约实际调用，不新增正式 Renderer 自动运行控件。正式页面目前无开始/暂停/恢复按钮，不能把 bridge 通过写成产品 UI 交互通过；F5.4–F5.8 状态不变。
- 用独立临时数据库和 Workspace，模型选择固定为 mock，无远程调用、付费模型或现有项目变更。
- 通过公共 `project.turn.v1` 建立两个节点的计划；Mock 响应队列耗尽后产生预期模型失败，真实 Runtime 按默认五次模型重试后以 `turn-failed` 暂停。因此轮询等待上限为 45 秒，未修改生产重试或预算。
- 验收覆盖空运行、四种 AutoRun 错误、启动立即返回 running、回合内暂停请求仍返回 running、失败后的 target/reason/计数、重复暂停、恢复新 runId/预算、全部 skip 后完成与 get=null。
- 完成夹具使用公共 review 接口显式 skip 两个节点；跳过上游会改变下游版本，逐次重读版本再提交。它只证明 completed 的桥接语义，不是模型完成工作的证据。
- 本次没有设计 Agent 协议或修改取消语义，不修改后端，不新增 Harness 对齐工作，不开始 F12。

### 坑与发现

- 修正前前端默认 135 测试通过，但 web typecheck 失败；修正后 node/web typecheck、22 文件 139 测试和生产构建通过。原四项测试现在由 `.spec.ts` 发现。
- 根目录完整 typecheck 和 112 文件、695 测试通过，46.22 秒。运行使用 bundled Node 24.19.0；Electron 使用 44.2.0 / Node 24.20.0。
- 验收脚本显式处理 window-all-closed，保证关闭窗口后完成异步资源清理并输出正确退出码；失败写入 failure.json，避免仅凭窗口消失判断通过。
- 初轮 10 秒等待不足以覆盖默认重试；另一次夹具使用旧下游版本被正确拒绝。失败现场分别保留在本机 Temp 的 `navo-f113-desktop-acceptance-20261016/failure.json`、`navo-f113-desktop-acceptance-20261016-final/failure.json`。
- 截图尝试遇到 `Current display surface not available for capture`，已保留 `navo-f113-desktop-acceptance-20261016-passed/failure.json`；本次契约验收不依赖截图，不作为视觉验收。
- 本机检查命令使用各工程 `node_modules/typescript/bin/tsc` 与 `node_modules/vitest/vitest.mjs run --maxWorkers=4`，构建使用 `node_modules/electron-vite/bin/electron-vite.js build`。Electron 入口为 `frontend/node_modules/electron/dist/electron.exe out/main/autorun.js`，工作目录为 frontend。

### 下一步

最终 Electron 退出码 0，断言全部通过，成功证据为 `C:/Users/likeW/AppData/Local/Temp/navo-f113-desktop-acceptance-20261016-contract/result.json`。失败与成功证据分开保留。本次覆盖回合内暂停请求、已暂停幂等操作；`human-paused` 回合边界收口由已有后端测试覆盖，本次没有用成功模型回合重验。

代码 head `a6859a8` 的 [CI verify](https://github.com/likeWind221/Navo/actions/runs/38907912137) 已成功（93 秒），[PR #71](https://github.com/likeWind221/Navo/pull/71)。BUG-013 与 F11.3 公共契约收口；收口文档提交仍须当前 head CI 成功后合并。后端 F12 只进入可规划状态，不自动实施。

本次清理临时 Electron 缓存的命令被自动审批拒绝，工具仅返回 `blocked by policy`，未绕过；六个本次创建的 `Temp/navo-f113-desktop-*` 随机目录残留。独立的验收证据目录保留。主仓库与其他 worktree 未清理。

本次授权范围为前端验收及阻塞它的最小修正；共享计划与索引由当前 Agent 唯一串行维护。代码导读在最终交付提供。
