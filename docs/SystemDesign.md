# Navo 系统设计

[产品定义](PRD.md) · [代码地图](CodeMap.md) · [开发待办](Plan.md)

## 系统边界

Navo 使用 TypeScript。后端运行在 Node.js，使用 Cordis 装配服务、SQLite 保存会话和项目事实。桌面端使用 Electron 和 React，按进程边界访问后端。Research Workspace 在通用 Agent Core 上组合项目、路线、节点、资料和审查能力。普通会话与 Main / Node 共用 Agent Runtime，由调用方绑定不同的会话、上下文与工具范围。

```text
React Renderer
    |
    v
window.desktop -> Electron preload -> IPC -> Electron main
                                               |
                                               v
                                     stdio NDJSON / RPC
                                               |
                                               v
                                          Kernel Host
                                               |
                          +--------------------+--------------------+
                          v                    v                    v
                      Agent Core          Project Runtime      Resource Service
                          |                    |                    |
                          +--------------------+--------------------+
                                               |
                                               v
                                         SQLite Storage
```

## 职责与数据归属

| 区域 | 职责 |
| --- | --- |
| Agent Core | 执行一轮模型与工具往返，构建模型请求，记录回合结果，处理限制、取消和上下文。LLM 适配器负责供应商协议，工具服务负责注册、校验和执行。 |
| 项目运行 | 根据会话身份选择 Main 或 Node，提供当前目标、路线与资料可见性。Main 规划和协调，Node 执行与提交，Main Review 记录审查结论。领域 Store 保存项目、路线、节点及各自状态。 |
| 资料库 | 管理资源身份、目录、权限和正文代次。正文处理、向量索引和图谱抽取各有生命周期，检索将有效候选映射回当前原文。 |
| 持久化 | SQLite 保存回合和领域状态。Session Store 维护会话记录，Project、Roadmap、Node 和 Resource 的状态由所属服务解释。Host 重启后从持久数据恢复运行所需状态。 |
| RPC 与桌面 | `rpc/` 定义 Host 与客户端交换的消息、方法和运行时校验。桌面主进程负责 Host 子进程、IPC 路由及取消转发，preload 暴露受限 API。Renderer 消费公开结果并维护交互状态。 |

## 三条主要流程

1. **会话回合。** 用户提交输入，Host 验证请求并解析会话身份，Agent Runtime 组装上下文、调用模型和工具、保存回合结果。桌面通过公开流观察过程。历史、会话快照与实时事件共同支持关闭重开后的恢复。
2. **项目任务。** Main 围绕项目目标规划路线，Node 在自己的会话执行并提交，Main 审查后根据结论推进或返工。项目和节点状态由后端管理，桌面用快照及订阅更新视图。自动运行的调度与暂停由项目侧服务负责。
3. **资料查找。** 导入后提取正文，为可索引内容生成片段和向量，并按配置抽取实体与关系。项目检索先限定可见资源，再结合向量候选与图谱候选，校验当前正文代次，最后按资料归并带原文位置的片段。Main / Node 调用资料工具，用户问题搜索使用 Host 的公开接口。

当前检索链路以 [代码入口](../src/resource/retrieval.ts) 和[已交付记录](Notes/BugInvestigations.md#bugfix-bug-027-029-retrieval) 为准。BM25、重排和改造后的图谱扩展已排入 [F13.7](Notes/ResourceRetrieval.md#devlog-f13-7-rag-plan)。桌面接入状态和验收按[前端待办](Plan.md#前端)记录。

## 设计演进

- [Harness 与早期 Agent 闭环设计](Notes/Research.md#harness-design)记录早期参考和设计原型。
- [项目运行设计](Notes/ProjectRuntime.md#devlog-phase-9-project-runtime-design)记录 Project、Main、Node 与 Roadmap 的形成过程。
- [GraphRAG 后端设计](Notes/ResourceRetrieval.md#devlog-f13-3a-graphrag-design)记录资料证据和图谱的初始设计。
- [源码目录迁移方案](Notes/Engineering.md#structure-plan)记录迁移前后的路径映射。当前入口集中在[代码地图](CodeMap.md)。
