# F18 统一 HTTP 工作区

- 浏览器和 Electron 通过同一套页面与版本化 HTTP API 完成会话、项目、节点运行、人工验收和资料操作。节点运行有独立编号，刷新后能接回同一次运行，也能主动取消。
- 本机 Playwright 用独立 Chromium 和正式 Electron 入口验收了 Main 规划、Node 交付、人工确认、路径选择、资料导入、刷新续接、取消和 Host 重启恢复。资料检索经 HTTP API 验证，搜索界面由 F7.4 承接。界面场景使用固定 Mock 模型。
- Windows 与 Node 24.23.0 下，前后端类型检查、前端构建、后端常规 1,197 项、完整崩溃恢复 9 项、前端 156 项和 Playwright 双端 2 项通过。针对 Windows 短路径导致的 CI 断言失败，额外用临时目录别名复跑工作区 HTTP 测试，两项通过。

[Research Workspace 旧计划](../Notes/PlanningHistory.md#research-workspace-plan-archive) · [复跑命令及验证记录](../Notes/Engineering.md#f18-playwright-双端验收) · [PR #132](https://github.com/likeWind221/Navo/pull/132)
