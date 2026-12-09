# Mastra Agent 骨架

`Backend` 是独立的 pnpm 包，`Backend/mastra` 按 Mastra 的目录结构放置装配入口、Agent 和工具。CLI 通过 `--dir mastra` 找到源码入口。`agents/agent.ts` 定义首个 `assistant`，使用 Mastra 原生模型路由，默认模型是 `openai/gpt-6-luna`，可由 `NAVO_AGENT_MODEL` 覆盖。关键词规范化工具去掉首尾空白，将连续空白折叠为一个空格。

Node.js 24 本机通过冻结锁文件安装、类型检查、3 项离线测试和 Mastra 构建。离线测试使用可控模型，验证工具结果回传给模型、流式回答、失败后的部分输出及取消。开发服务在 `127.0.0.1:4111` 提供 Studio，HTTP 检查确认页面可访问且已注册 `assistant` 和 `normalize`。构建后通过 `pnpm -C Backend start` 启动并复验 Agent 注册。

实际供应商调用等待模型凭据验证。当前采用内存存储，Discover HTTP 接口、会话持久化和长程编排仍是后续工作。
