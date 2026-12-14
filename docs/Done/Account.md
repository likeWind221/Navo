# 云端账号与本机身份隔离

[PR #149](https://github.com/likeWind221/Navo/pull/149) · 2026-12-14 · Windows

Cloud 验证会话并解析账号，Web 和 Electron 共用请求定义。Host 按当前身份隔离聊天和工具。旧 navo-local 记录归访客。访客确认导入与上传队列待 WT-4 联调。

WT-8 在 d37c4fa 集成后报告 Frontend 全量 78 项、Backend 32 项（含本机 PostgreSQL、Core 与模拟模型）通过，类型检查和前端 lint 通过。Cloud 18 项及 Web、Electron 切号在集成前通过。未访问真实内容平台或发送真实邮件。

CI 在非纯文档任务中准备 Python 3.12 与 uv。部署前在 Cloud 执行 `uv run --locked alembic upgrade head`，详见[本机环境和验证方式](../../Cloud/README.md)。

主控在 fc3e469 复核。Frontend 78 项、Backend 90 项、Cloud 24 项通过，三个模块的类型检查与构建、前端 lint 通过。Backend 首次并发运行有两项超时，使用 NAVO_TEST_HOST=1 和 vitest run --maxWorkers=2 复测通过。Cloud 在无 .env 的临时副本中用 Windows SelectorEventLoop、Mailpit、本机 PostgreSQL 与 Core 开启 NAVO_TEST_DB、NAVO_TEST_HOST、NAVO_TEST_LIVE 运行 pytest。数据库迁移已为 004。随后合入 WT-3 的 #150，最终检查见 PR。

合入 #150 后，Frontend 78 项、lint 和构建通过，Backend 构建通过。修正 [BUG-064](../Notes/BugInvestigations.md#bugfix-bug-064) 的测试清理后，Backend 类型检查与 96 项串行测试通过。Cloud 代码与此前 24 项联验版本一致。
