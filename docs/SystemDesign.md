# Navo Discover 系统设计

[产品定义](PRD.md) · [代码地图](CodeMap.md) · [开发待办](Plan.md) · [长程 Agent 归档](../ARCHIVE.md)

## 当前系统

- [Frontend/](../Frontend/) 包含 React 页面和 Electron 壳。Web 由 Vite 提供页面。Electron 开发时加载 Vite 地址，构建后加载本地页面。Feed 与 Research Workspace 等待新 Host 接入。
- [HTTP 客户端](../Frontend/src/api/client.ts)统一处理请求、JSON、SSE 和 HTTP 错误。端点地址与现有页面所需的业务类型归入各自的 API。
- [Backend/mastra/](../Backend/mastra/) 装配本机 Mastra 服务。Assistant 使用 Mastra Memory 与文件型 libSQL 保存会话历史。Navo 对话接口提供会话、历史和单轮流式运行，工具循环由 Mastra 执行。来源接口已接入小红书：能力列表、首页推荐、关键词检索和单条笔记详情，均为只读。
- [Cloud/](../Cloud/) 是独立验证的云端骨架。旧 Discover Host、SQLite 服务和 Agent 运行代码已退出当前工作树。

## 目标架构

首版由前端和待重建的 Mastra Host 完成来源查询和本机内容处理。

```text
Frontend -> local HTTP -> Mastra Host -> authorized content sources
                             |
                             +-> local SQLite
                             |
                             +-> Cloud (optional sync, later phase)
```

| 目标模块 | 职责 |
| --- | --- |
| `Frontend/` | Web 与 Electron 启动、Discover Feed、来源及兴趣设置、收藏与知识库页面。通过本机 HTTP 取得业务数据。 |
| Mastra Host | 本机 HTTP 服务与生命周期，业务服务负责来源授权与查询、条目统一与去重、缓存、排序、反馈及知识库读写。本地存储和来源凭据由后续实现接入。 |
| `Cloud/` | 重构阶段交付可独立验证的骨架。后续同步阶段管理 Navo 账号和设备，存储用户选择同步的知识条目和变更。云端技术栈届时定案。 |

### 首版内容流

1. 用户在 Web 或 Electron 选择小红书并提交关键词。需要来源授权时，用户按需连接平台账号。
2. Discover 调用连接器获取笔记元数据，转换为统一条目，保存采集时间和结果，并在本机去重及缓存。离线或查询失败时可浏览已有缓存，恢复后可重试。
3. 个性化 Feed 根据关注及排除主题选择查询条件，在本机对候选内容进行规则排序，展示原始来源和推荐理由。收藏与「不感兴趣」反馈更新本地偏好。

小红书授权与可查询字段在 F1.1 验证。抖音为下一优先来源，按其独立的授权及查询验证结果排期。知识库的可选同步、LLM 摘要、多模态处理与 DeepSearch 见 [产品版本规划](PRD.md#版本范围)。
