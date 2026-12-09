# R5 Nanolize 候选与本机验收

基线为 R4 合入后的 `origin/dev` 提交 `8de82cc86805e069b8499fd3e23782aafe53fce8`。候选来自官方 Nanolize 1.0 保存的运行 `8f4bdb88a5af48209d6d03d9e09cc020`，第四轮任务 `d9c3dc0cb8da4c2d97a08793ca72b047`，导出提交 `bdc286938fe1094b33d4da34203520ac20f0409e`。运行继续使用 WSL 任务级 Codex 环境、`gpt-6.2-sol` 和 `medium`。导出的 `providers.ts` 单文件变更应用到固定基线，由 Navo 的原入口和原测试独立验收。

## 候选改动

`Discover/src/main.ts` 解析 Host 配置后调用 [模型装配](https://github.com/likeWind221/Navo/blob/dd16e282bd455f0c851878cfaddd6f2f5cb0d168/Discover/src/Agent/providers.ts) 的 `hostModels`，返回主模型和可选规划模型的适配器绑定。[应用装配](https://github.com/likeWind221/Navo/blob/dd16e282bd455f0c851878cfaddd6f2f5cb0d168/Discover/src/app.ts) 按 provider 注册绑定，Agent 经既有 Mastra 调用路径使用它们。

- `hostModels` 按主 provider 构造适配器。DeepSeek 主模型缺少密钥时跳过该绑定，仍可独立注册已配置的规划模型。
- 规划模型按自己的 provider 构造。Qwen 的规范化地址、API Key 和思考开关一致时复用主适配器，OpenAI 订阅的凭据目录和账号一致时复用主适配器。DeepSeek 规划模型独立构造。
- 主模型和规划模型共用 `chatGPT` 构造订阅鉴权与 OpenAI 适配器，沿用登录提示和账号配置。单一适配器装配流程直接生成原有 `ModelBinding[]`，移除了中间的 `AdapterHandle`。
- 人工检查了 Host 配置、入口、绑定注册顺序和适配器复用。候选补丁仅涉及模型装配，启动和打包入口、SQLite schema、公开 HTTP/SSE 接口、模块依赖及锁文件的差异为空。

## 缩减量

| 口径 | 基线 | 候选 | 缩减 |
| --- | ---: | ---: | ---: |
| `providers.ts` 物理行 | 68 | 58 | 10 行，约 14.7% |
| `providers.ts` Nanolize 源码 token | 726 | 516 | 210 token，约 28.9% |
| 三模块 477 个生产源码与脚本文件 | 47,022 行 | 47,012 行 | 10 行，约 0.021% |

整库行数沿用中间报告的口径，计入 Git 跟踪的 `src`、`shared`、`scripts`、`electron` 下 TS、TSX、JS、MJS、CJS 和 CSS 文件，排除测试目录和 `.spec.` 文件。Nanolize 的 token 计数使用 `cl100k_base`，表中比例仅适用于改动文件。

## 验收记录

| 检查 | 基线与候选对照 |
| --- | --- |
| Nanolize 冻结检查 | 7 组双边通过，另有 3 组 Frontend 检查在工具内基线失败、候选通过。Frontend 用 Navo 的原始安装、类型检查、构建与测试独立复跑，两边均通过。 |
| 模型绑定快照 | 10 组输入输出一致，覆盖缺 Key、主/规划绑定、Qwen 不同地址/密钥/思考开关、OpenAI 凭据目录与账号复用，以及不同供应商组合。 |
| 三模块原检查 | Windows 和 WSL 安装、类型检查与构建通过。Frontend 140 项、Cloud 1 项通过。 |
| WSL Discover 普通回归 | 基线和候选均为 1,207 项通过、5 项失败、3 项跳过。首轮和单项重试后的失败集合完全相同。 |
| WSL Discover 崩溃恢复 | 原 CI 重试脚本的 `crash-pr` 在两边均通过 3 项，`crash-full` 均通过 9 项，覆盖 D1–D8。 |
| Windows Discover 回归 | 原重试脚本排除 Host 进程文件后，基线和候选均有 198 个文件、1,194 项首轮通过。原 Shell 文件均通过 12 项。单独运行模拟 Host 中断后的 Turn 恢复用例，两边均通过，基线首轮超时后重试通过。 |
| Web 与 Electron | Cloud 停止时，Web 源码版、Web 构建版、复用 Web 的 Electron、自建 Host 的 Electron 都通过原 Feed 检查。覆盖搜索、详情、空结果和缓存示例。关闭复用方后 Web 健康检查通过，关闭自建方后发现记录清理。 |
| SQLite 兼容性 | 使用 R3 `a811951` 和公开 API 写入临时库。R4 基线和候选的构建版都能在重启后读回同一项目 ID、工作区路径、普通会话 ID 和标题。 |

WSL 普通回归的原基线有 4 项 Shell 调用及环境断言失败和 1 项模拟 Host 强制终止后的 Turn 终态断言失败。上一轮候选在这 5 项之外还出现 6 项超时或 Host 未就绪，6 项逐个重试全部通过。本轮使用独立挂载命名空间和全新测试目录复核，Windows 补跑原 Shell、模拟 Host 中断用例及排除账户级真实 Host 锁的普通回归。WSL Host 用例覆盖 Fastify 的启动和鉴权，以及 DeepSeek/Qwen 模拟流的工具往返和取消。

保留此前的 `R5-progress.md` 和官方 HTML 结果页。WSL 证据在任务根下的 `candidate-logs/`、`r5-final/` 和 Nanolize 第四轮任务目录，Windows 证据在临时任务目录的 `r5-final/`。真实模型供应商、原生 Windows 的账户级真实 Host 进程路径，以及 PR 的必需 CI 留待后续验收。[Nanolize 验证与报告口径](https://nvlabs.github.io/nanolize/doc/concepts/verification/) · [Nanolize 交付与计量](https://nvlabs.github.io/nanolize/doc/concepts/delivery/)
