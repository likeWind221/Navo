# F13.7a 术语与语义召回

- 查询融合 BM25 词法召回与向量召回。Agent 资料工具和 Host 用户搜索共用同一入口，无 Embedding 配置时仍能使用词法召回。
- 词法和向量索引共享稳定的正文片段 ID。旧资料在启动时补齐词法索引，检索按当前正文与资料权限交付证据。
- Windows、Node 24.22.3 本机类型检查、1163 项常规测试及 3 项 PR 配置的崩溃恢复测试通过。真实模型质量和生产语料延迟另行验收。

[Research Workspace 旧计划](../Notes/PlanningHistory.md#research-workspace-plan-archive) · [开发记录](../Notes/ResourceRetrieval.md#f137a-本地验证) · [PR #130](https://github.com/likeWind221/Navo/pull/130)
