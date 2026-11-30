# 后端公共交接、MCP 与模型用量

[文档入口](../README.md) · [当前待办](../Plan.md)

- [165：F14.1 项目原会话与中断事实公共交接](#devlog-f14-1-session-recovery)
- [166：F14.2a 当前资料查看副本](#devlog-f14-2a-view)
- [167：F14.2b 失败正文显式重处理](#devlog-f14-2b-content)
- [171：F14.2c 目标正文处理取消](#devlog-f14-2c-cancel)
- [172：F14.3a 用户目录查询与当前处理状态](#devlog-f14-3a-query)
- [173：F14.3b 用户问题检索](#devlog-f14-3b-search)
- [F14.3c 正式 Host 显式图谱抽取配置](#devlog-f14-3c-graph-host)
- [F14.4 自动运行持续观察](#devlog-f14-4-observation)
- [F14.5 独立普通会话管理](#devlog-f14-5-ordinary-sessions)
- [180：DeepSeek Flash 后端接入](#devlog-deepseek-flash)
- [182：MCP 后端支持规划](#devlog-mcp-plan)
- [184：F15.1 远程 MCP 工具发现](#devlog-f15-1-mcp-discovery)
- [F16.1 保留缓存命中信息](#devlog-f16-1-cache-hit)

<a name="devlog-f14-1-session-recovery"></a>

## 165：F14.1 项目原会话与中断事实公共交接

日期：2026-10-26。状态：✅ 后端公共交接完成并合入；前端 F6 消费尚未开始。

### 做了什么

用户明确授权将完成前端 F6–F11 所需后端能力纳入连续目标。后端子 Agent 在独立 worktree `D:/Program/Navo-f14.1`、分支 `phase14-f14.1-session-recovery` 实施会话恢复只读公共查询；主编排 Agent 为共享控制面唯一写入者。

目标是按真实 Project / Node 所属关系取得原 Session 与最近已保存 Turn 的可信状态及中断原因，区分未建立和不可读取。读取不运行回合、不新建会话、不重放工具；不修改前端页面，不新增普通会话管理或自动运行观察。

### 关键决策

通过独立版本化公共查询交付，不改变当前严格 NodeV1 的格式；输入、输出、错误和取消均需在公共边界验证，旧 API 保持兼容。前端消费仍由 F6 实施并验收，不能把本步完成视为页面恢复完成。

### 坑与发现

现有 Node 快照只有 hasSession；Main 已公开身份。中断修复已持久化，但未公开查询。代码审查特别核对当前活动回合不能误报上一回合完成、Session 所属关系与真实存在性。

### 验证结果与边界

Windows PowerShell / bundled Node 24.22.1，System32 与 Node 24 位于本进程 PATH 前。`node node_modules/typescript/bin/tsc --noEmit` 通过；`NAVO_TEST_MODE=all node node_modules/vitest/vitest.mjs run --maxWorkers=4`：167 文件 / 1065 项全部通过，267.47 秒，包含完整进程恢复组。子 Agent 定向 RPC / Host / Follow / Turn 20 项与持久化 / 重启相关 42 项通过，主编排已审查实际 diff。

主编排独立启动正式 `src/host/main.ts`，经 NDJSON stdio 创建临时项目、读取新查询、关闭 Host 后重开同库再查：Project 与 Main Session 身份、available 状态和空 lastEndedTurn 完全一致，0 生成 / 0 Embedding。真实现场 `%TEMP%/navo-f141-host-s3aa78e3` 保留；证据位于本会话可视化目录 `f141/host.json`，完整日志 `f141/typecheck.log` / `f141/full.log`。

真实 Host 检查只证明正式进程注册、传输和重启身份保持，不冒充 Renderer 恢复验收。Node 未建立 / 空绑定 / 不可读、跨项目归属、持久库中断修复和压缩中断分别由针对性测试覆盖；未调用真实模型。PR #107 最终 head a350f39 的 CI run 40349300280 全部通过（verify 4m4s），于 2026-10-26 squash 合入 master（f1ed357）；本步完成。

### 下一步

本步已合入，前端 F6 后续消费；后端继续 F14.2 所需资料交接。本文模块导读和实际验收边界供 review，阶段对话导读随主编排交付。

### 模块与实际处理

- `rpc/project/session.ts` 是公共入口，声明 `project.session.recovery.v1` 与恢复条目联合类型。`unestablished` 表示 Node 尚未绑定，`available` 携带原 Session ID 和可空的 `lastEndedTurn`，`unavailable` 表示持久恢复已判不可读取。`lastEndedTurn` 只描述最近已结束回合；当前是否活动仍以既有 Project 快照为准。
- `rpc/project/session/validation.ts` 校验精确字段、身份字符串、时间戳、终态和中断原因；独立于原 Project 的大型校验文件。契约入口的单结果校验器拒绝空响应及重复响应。
- `src/host/project/session.ts` 的 `createProjectSessionRecoveryHandler` 先按公开项目引用获取 Project，再读取 Main 绑定及 `getByProject` 下的 Node 绑定；读取前和循环中检查取消。`describeSession` 优先检查恢复不可读集合，否则读取原 Session 事件；已有但无事件的绑定保持 available，不把空历史当未建立。
- `lastEndedTurn` 从后向前找真实 `turn-ended`，再关联匹配的 `turn-started` 取得开始时间；缺失开始事件直接失败，不补造时间。`findInterruption` 仅在该 Turn 边界内读取：同 Turn 的 interrupted 压缩终态优先返回 context-compaction，否则真实 interrupted 错误返回 host-stopped，普通失败不冒充中断。
- `src/host/project.ts` 将查询注册到现有 Host；`rpc/project.ts` 沿用包级公开出口。未改变旧 NodeV1、既有回合、存储修复或前端格式，前端尚未接入此新方法。

例：重启前已有 Node Session 且 Turn 未闭合，存储恢复补记失败与 interrupted 错误；本查询返回原 Session、失败终态与 host-stopped，不再次执行该 Turn。尚未开始过的另一 Node 返回 unestablished。

现有 `rpc/project.ts` 作为包级公共协议入口已超过 300 行，本步仅追加新公共出口，保留原因是维持既有消费路径和公开协议兼容；恢复类型、运行时校验与 Host 实现分别独立，未继续扩张原大型 Project 校验文件。

### 合并与交接

[PR #107](https://github.com/likeWind221/Navo/pull/107) 已合并，当前代码 head 的本机与 CI 门禁均通过。源码、契约及测试已逐模块审查；前端 F6.2 接入独立实施，不将查询完成视为桌面恢复完成。专用 worktree 与分支在无未提交工作后清理。后续为 F14.2a 当前资料查看副本。

<a name="devlog-f14-2a-view"></a>

## 166：F14.2a 当前资料查看副本

日期：2026-10-26。状态：✅ 本机、正式 Host 与当前 head CI 通过并合入；前端默认应用打开尚未接入。用户已授权本交接作为前端至 F11 的直接依赖，具体代码由后端子 Agent 编写，主编排 Agent 审查、验收与合并。

### 做了什么

用户可通过版本化 `resource.view-copy.create.v1` 取得当前资料的独立查看副本。输入为 Project / Resource 身份及 expectedRevision；可信 Host 持有读取租约复制当前代次，不修改 Resource、不运行 Agent。副本路径只交可信 Electron 主进程，正式打开按钮和 Renderer 结果由前端 F7.3 后续交付。

不做正文预览、图谱浏览、独立引用、外部编辑回写或正文重处理；后两项重处理与目标任务取消分别由 F14.2b / c 交付。

### 关键决策与代码导读

- `rpc/resource/view.ts` 声明入口、输入与结果，结果携带版本、代次和副本元信息；单结果校验器拒绝空流与重复结果。`view/validation.ts` 校验精确字段、身份字符串和正整数版本；旧资料接口保持兼容。
- `src/host/resource.ts` 注册正式 Host；`src/host/resource/view.ts` 中的 `createResourceViewCopyHandler` 检查取消、把公开身份交给 User 服务，错误统一转换为稳定 Resource failure。工作目录或正文资产不可用映射为 resource-unavailable；版本不符为 revision-conflict。
- `src/resource/user.ts` 提供可信用户入口，`ResourceService.createUserViewCopy` 验证项目和当前资源、通过既有 lifecycle.read 取得固定代次租约，并检查 expectedRevision。User 本就能浏览项目资料，Node 的读取权限没有因此扩大。
- `src/resource/view.ts` 的 `copyResourceView` 创建独立临时目录，按资源身份与原扩展名命名文件，复用 stageAsset 的有界流复制和取消；复制失败或取消后移除未完成目录，成功后只返回副本信息。没有计算哈希或增加完整性校验。
- 租约保证复制期间原代次不被删除，副本取得的是租约时刻的快照。之后替换或删除资源不改变已生成副本，编辑副本也不影响资料原件。

### 坑与发现

成功副本保留在系统临时目录，本步未实现主动回收，不宣称操作系统一定自动清理。Host 退出不删除已打开副本，以免干扰系统应用；后续桌面入口必须只返回打开结果给 Renderer，不把内部资产或副本绝对路径透传到页面。现有 ResourceService 已超过 300 行；本步仅新增专用能力入口，实际复制单独组织，避免扩大通用回调读取接口或进行无关结构重构。

### 验证结果与边界

Windows PowerShell / bundled Node 24.22.1，System32 与 Node 24 位于本进程 PATH 前。根包类型检查通过；完整 `NAVO_TEST_MODE=all node node_modules/vitest/vitest.mjs run --maxWorkers=4`：169 文件 / 1070 项全部通过，259.26 秒，包含进程恢复组。子 Agent 直接相关 6 文件 / 29 项通过，主编排审查实际 diff 与运行引用，git diff --check 通过。

主编排独立启动正式 `src/host/main.ts`，经 NDJSON stdio 创建临时项目、导入一份合成文本、创建副本并修改，再创建第二副本：第二副本保持原内容，原资料不被外部修改；陈旧版本返回 revision-conflict，Host 关闭后首副本仍在。0 生成 / 0 Embedding。现场 `%TEMP%/navo-f142a-host-by6zkp7a` 保留；本会话可视化目录 `f142a/host.json` / `typecheck.log` / `full.log` 保存证据。

针对测试覆盖替换 / 删除后已生成副本保持、跨 Project 访问拒绝及请求开始前取消；复制中租约机制复用既有生命周期检查，不把这些证据夸大为所有系统应用或全部并发竞态均已实测。Electron 默认应用打开和 Renderer 路径隔离尚未交付，不能把本步当作前端 F7.3 完成。

### 下一步

当前 PR head CI 已通过且合并，下一步为 F14.2b；代码导读随阶段交付说明提供。前端继续完成 F5.4，不依赖本步抢先显示功能按钮。

### 合并结果

[PR #108](https://github.com/likeWind221/Navo/pull/108) 最终 head 3c2a9b1 的 CI run 40353638683 全部通过，verify 3m28s，已 squash 合入 master（528e3a1）。专用分支与工作目录在确认无未提交工作后清理。F14.2 父项仍在进行，F7.3 正式桌面能力仍待前端接入。

<a name="devlog-f14-2b-content"></a>

## 167：F14.2b 失败正文显式重处理

日期：2026-10-27。状态：✅ 本机、正式 Host 与当前 head CI 通过并合入。用户已授权此交接作为前端至 F11 的直接依赖，后端子 Agent 编码，主编排 Agent 审查、验收与合并。

### 做了什么

新增 `resource.content.retry.v1`：用户对当前版本且正文失败的资料显式重新排队。只返回 accepted / pending，真实 ready 或 failed 仍由既有资料跟随报告，不把接受请求当作恢复成功。不修改正文解析、队列调度或 Agent 触发方式；目标处理取消由 F14.2c 继续交付。

### 关键决策与代码导读

- `rpc/resource/content.ts` 定义输入 Project / Resource / expectedRevision，以及返回资料身份、当前代次和 accepted / pending 的单结果契约。`content/validation.ts` 校验精确字段、字符串、正整数版本和固定返回状态，空流或重复结果无效。
- `src/host/resource/content.ts` 的 createResourceContentRetryHandler 在提交前检查取消，把公开身份交给可信 User 服务，并沿用统一错误转换。`src/host/resource.ts` 注册正式 Host。单次入队为同步提交；取消查询不撤回已接受的队列工作，后续定向任务取消与本请求取消是两件事。
- `UserResourceService.retryContent` 检查项目仍活动、资料存在、版本相符以及当前正文对应当前资产代次；只在状态 failed 时调用既有 ContentProcessor.retry 同步入队。替换会增加 Resource revision，因此无需额外重复传 expectedAssetGeneration；处理器仍拥有代次与晚到结果校验。
- 非失败状态使用资源领域的 content-state-conflict，Host 映射成既有公共 operation-conflict，消息报告实际状态；版本不符沿用 revision-conflict，删除或跨项目资料沿用 resource-unavailable。
- 原队列继续负责 pending → processing → ready / failed，以及 resource/content-changed 和资料 follow；没有新增队列、自动补跑或 Agent 回合。原方法已保证同步入队，未加没有异步边界的重复状态防御检查。

例：正文因空文件失败，用户显式重试后立即收到 accepted / pending；解析再次发现空文件，最终仍报告 failed / empty_content。这是正常失败结果，界面不能把重试按钮的成功回执显示为资料已恢复。

### 坑与发现

首版曾用 operation-result-stale 表达非失败正文状态，审查后改为准确的领域错误并保持公共错误码兼容。首轮开发检查还曾经过系统 Node22 的 pnpm，未用该结果替代基线验证；最终定向和完整检查均明确使用 bundled Node24。

### 验证结果与边界

Windows PowerShell / Node 24.22.1，System32 与 Node24 位于当前 PATH 前。根包类型检查通过；完整 `NAVO_TEST_MODE=all node node_modules/vitest/vitest.mjs run --maxWorkers=4`：171 文件 / 1076 项全部通过，263.28 秒，含进程恢复。相关 6 文件 / 34 项通过。测试分别覆盖失败后真实 ready 和再次 failed、follow 变化、非 failed 拒绝、陈旧版本、替换和删除；fixture 没有 Agent，不触发推理。

主编排独立运行正式 `src/host/main.ts`，创建临时项目并导入空文本，等待真实正文 failed；经新 RPC 重试返回 accepted / pending，队列再次解析并返回 failed / empty_content，陈旧版本被拒绝。0 生成 / 0 Embedding。现场 `%TEMP%/navo-f142b-host-62ak6x__` 与本会话 `f142b/host.json` / `typecheck.log` / `full.log` 保留。

实际 Host 检查证明重新排队和失败终态被如实报告，不冒充真实恢复成功。成功恢复由可控 extractor 回归覆盖。Renderer 重试按钮、交互与用户视觉验收仍待前端 F7.3，不把本步当作前端完成。

### 下一步

当前 head CI 已通过并合入，下一步交付 F14.2c 定向处理取消；共享契约与计划由主编排串行维护。

### 合并结果

[PR #109](https://github.com/likeWind221/Navo/pull/109) 最终 head 46dc7a4 的 CI run 40357840035 全部通过（verify 3m3s），已 squash 合入 master（c7999b3）。专用工作树与分支在无未提交工作后清理；F14.2 父项和前端 F7.3 尚未全部完成。

<a name="devlog-f14-2c-cancel"></a>

## 171：F14.2c 目标正文处理取消

日期：2026-10-27。状态：✅ 本机 / 正式 Host 与当前 head CI 验收通过，已合入。用户已授权必要后端交接，子 Agent 编码，主编排 Agent 审查与验收。

### 做了什么

新增 `resource.content.cancel.v1`，用户可向指定项目、资料及当前版本的活动正文任务请求取消。精确匹配当前资产代次，不能误取消另一份资料或旧代次。只返回 requested / not-active；实际取消完成仍由既有正文状态流报告 failed / error_code=cancelled。

不撤销已经完成的正文，不把 pending 伪造为已取消，不改变全局处理器关停或重启 processing → pending 的既有语义，不新增队列、并发 Map 或 Agent 回合。

### 关键决策与代码导读

- `rpc/resource/content.ts` 在既有 retry 协议旁新增取消输入 / 结果及单结果契约；`content/validation.ts` 校验精确字段、正整数 expectedRevision 和 requested / not-active 联合状态。输入不重复携带资产代次，使用可信当前 Resource 的代次。
- `src/host/resource/content.ts` 的 createResourceContentCancelHandler 检查提交前取消、转换公开身份并调用 User 服务；正式 Host 在 resource.ts 注册方法，异常沿用既有 Resource failure。
- `UserResourceService.cancelContent` 检查项目仍活动、资料存在且版本匹配，再把当前 projectId / resourceId / assetGeneration 交给处理器；旧页面版本返回 revision-conflict，删除或跨项目资料返回 resource-unavailable。
- `ContentProcessor.cancelCurrent` 只读取已有唯一 active 记录；三项身份全部匹配才 abort 其 controller 并返回 requested，否则返回 not-active。保留原全局 cancel 关停方法，不添加通用调度状态。处理器原 process / contentFailure / store.finish 负责写真实取消结果并通知资料 follow。

关键例子：旧 generation 的 extractor 仍持有租约，替换已提交新 generation。用户按新 revision 取消时返回 not-active，旧任务不被误取消；释放旧任务后，其结果被原代次检查拒绝，新代次照常处理并保存。

### 坑与发现

requested 只证明目标已收到取消请求，不代表持久终态已经写入。pending 没有活动任务，返回 not-active，页面需显示当前事实。首版测试只有错资料 / 版本，主编排要求补齐替换期间旧代次仍活动的关键回归，未添加生产测试 hook。

### 验证结果与边界

Windows PowerShell / bundled Node24.22.1，System32 与 Node24 位于 PATH 前。根包类型检查通过；完整 `NAVO_TEST_MODE=all node node_modules/vitest/vitest.mjs run --maxWorkers=4`：171 文件 / 1080 项通过，266.37 秒，含进程恢复。最终相关 4 文件 / 30 项通过；git diff --check 通过。

主编排独立启动正式 Kernel Host，经 stdio 创建临时项目、导入合成文本并取得 ready 状态；当前版本的取消返回 not-active，陈旧版本返回 revision-conflict，资料状态和版本保持。0 生成 / 0 Embedding。现场 `%TEMP%/navo-f142c-host-xmxOR8` 保留；会话可视化 `f142c/host.json` / `typecheck.log` / `full.log` 保存证据。

正式进程检查证明接口注册、空闲语义及版本约束，不冒充长文件中途取消实测。活动任务的 requested → failed/cancelled、follow 通知、pending 不误取消，以及替换期间旧代次与新代次隔离，由真实 ContentProcessor + 可控 extractor 回归覆盖。Renderer 操作尚待前端 F7.3，不能视为页面完成。

### 下一步

当前 head CI 已成功且合并，更新父项并清理专用工作树后继续 F14.3 用户搜索公共交接；前端 F5.4 真实认证门禁仍由 BUG-036 单独跟踪。

### 合并结果

[PR #110](https://github.com/likeWind221/Navo/pull/110) 最终 head 370d977 的 CI run 40363317357 全部通过（verify 3m25s），已 squash 合入 master（124998d）。专用工作树和分支在无未提交工作后清理。F14.2 公共交接父项完成，不等于 F7.3 Renderer 完成。

<a name="devlog-f14-3a-query"></a>

## 172：F14.3a 用户目录查询与当前处理状态

日期：2026-10-27。状态：✅ 本机最终完整检查、正式 Host 零推理与当前 head CI 验收通过，已合入。用户已授权必要后端交接，后端子 Agent 编码，主编排审查和验收。

### 做了什么

用户可通过 `resource.user-query.v1` 按名称或描述查找项目资料，限定某个逻辑文件夹及后代，稳定分页并识别查询期间的资料变化。结果复用旧资料元信息，额外给出当前兼容索引状态。旧 `resource.library.browse.v1` 不增加字段，正式 Renderer 和 Electron Bridge 尚未消费新查询。

本步不包含正文语义检索、GraphRAG 配置、图谱浏览、正文预览、独立引用管理或模型调用。

### 关键决策与代码导读

- `rpc/resource/query.ts` 定义独立版本化单结果方法；`query/validation.ts` 校验字段、分页、token 和索引状态。query 默认空字符串，匹配名称/描述时去首尾空白并转小写；原始与规范化长度均不超过256。limit 为1–100、默认30，offset 默认0。结果 `nextOffset=null` 表示没有下一页。
- `src/host/resource/query.ts` 调用可信 User 服务，把领域快照转为公共元信息和 index 状态。`src/host/resource/view.ts` 复用已有序列化，避免另造资料身份和内容状态。异常沿用 Resource failure，新增加 `query-changed`；已有查询只要求项目存在，归档仍可阅读。
- `src/resource/user/query.ts` 从项目全部活动 Resource 查找，包括用户可读的 Node 私有资料，不冒充 Main，也不扩宽 Agent 的 ACL。按逻辑路径与 resourceId 的代码单元顺序排序，再取 offset 页。取消在开始、筛选/快照后和返回前检查；读取不新建任务或修改资料。
- changeToken 绑定项目、规范化查询、目录、持久目录版本和当前非敏感 Embedding 兼容配置。下一页可带 `expectedChangeToken`；范围、资料或配置变化返回 `query-changed`，要求用户明确从第一页刷新。正常重启不生成随机 token。token 不包含密钥或服务 URL，也不扫描/哈希资料文件。
- `src/storage/catalog.ts` 提供项目级持久版本，schema v8 增加 `resource_catalog_versions`。旧项目没有版本行时按0读取。资源事件、目录、正文与索引可见状态在各自实际写入事务内递增；回滚连版本一起撤销，无变化或幂等重试不凭空增加。索引块向量分批写入期间，公开 building 状态不变，因此不因每批向量落库增加目录版本。
- `ResourceIndexProcessor.currentStatus` 只使用当前代次 ready 正文及现有 `compatible()` 判断 building / active / failed；只有历史或不兼容索引时为 stale，未配置时为 waiting-config。pending / failed / metadata_only 正文的 index 为 absent，正文失败仍由独立 content 状态显示。`configurationKey()` 只描述兼容事实，不增加另一套兼容规则。

例子：用户查 `docs` 及后代的 needle，拿到第一页及 token；资料替换、描述变化或 Embedding 配置改变后继续用旧 token 翻页，会收到 query-changed，而不是把旧 offset 套到已变化的列表。同一库、同一配置的正常重启仍接受原 token。

### 坑与发现

首版 no-op 回归吞掉 publish 失败，主审要求移除 catch 和条件跳过；现在前置发布失败会直接使测试失败。Unicode 的 `İ` 转小写会扩展为两个代码单元，因此输入校验同时限制规范化后的长度，避免合法输入产生无法通过自身输出校验的结果。

查询当前为同步读取与分页，不承诺大规模目录性能；本步没有新增缓存、调度器或后台重试。查询版本用于识别变化，不是认证凭据或文件完整性证明。

### 验证结果与边界

Windows PowerShell / bundled Node24.22.1，System32 与 Node24 在 PATH 前。首轮类型检查及完整 all 模式173文件 / 1085项通过（263.62秒）；审查修订并 rebase 最新 master 后，最终类型检查及完整 all 模式173文件 / 1089项通过（259.50秒），含进程恢复。新增9项查询回归，相关8文件 / 70项通过。相关检查覆盖 User 范围、Main/Node 原权限、目录后代、分页与scope变化、版本事务回滚、同配置重启和配置变化、当前索引状态、RPC输入输出及预取消。客户端预取消证明未提交，领域预取消证明不返回页面，不冒充已实际执行的长查询中途取消。新增文件暂存后复查发现并移除一处EOF空行；git diff --check及本步文档链接检查通过。

正式 `src/host/main.ts` 经 stdio 验收：新临时项目导入两份合成文件，等待正文ready，整理到 docs / docs/sub，按描述两页查询、错误limit拒绝、查询范围及描述变化后的旧token拒绝、旧browse结果无index、关闭重启同库后查询结果与token保持，全部通过。0生成 / 0Embedding；现场 `%TEMP%/navo-f143a-host-_anop_nm`，证据在会话可视化 `f143a/host.json`、`first.stderr.log`、`restart.stderr.log`。兼容索引各状态由本地可控Provider回归覆盖，未声称远程Embedding或正式页面已经验收。

### 下一步

原 F14.3b 按独立功能验收拆为 F14.3b 用户问题检索、F14.3c 正式 Host 显式图谱抽取配置，不增加原授权之外的能力。下一步 F14.3b；F5.4 真实 Main 仍受 BUG-036 认证问题阻断，保持 Draft。

### 合并结果与交接

[PR #113](https://github.com/likeWind221/Navo/pull/113) 最终 head `8856322` 的 CI run `40370569839` 成功（verify 3m30s），已 squash 合入 master（`11984aa`）。核对工作树干净、全部提交已由PR纳入后清理专用分支与工作树。计划、索引和本记录同步完成；本步代码导读在交付回复中说明入口校验、可信User范围、版本事务与索引兼容状态。

后续必要交接已获连续授权，具体阶段代码继续由子 Agent 实施、主编排审查验收。尚未落实的桌面消费是 F7.4 的 Electron Bridge / Renderer；问题语义检索和正式Host显式图谱抽取配置仍待 b/c，不能把本步元信息查询当成完整搜索页面。

<a name="devlog-f14-3b-search"></a>

## 173：F14.3b 用户问题检索

日期：2026-10-27。状态：✅ 本机完整检查、正式 Host 受控与当前 head CI 验收通过，已合入。后端子 Agent 编码，主编排审查、验证与共享文档维护。

### 做了什么

新增 `resource.user-search.v1`，用户可按问题检索项目或目录及后代，取得按文件归并的片段、位置和实际命中路由，继续翻页不重复执行 Embedding。资料或检索事实变化后拒绝旧结果，过期或进程重启后要求显式重新检索。保留已有 Agent 检索契约与 Main/Node 权限。

本步不启用正式 Host 图谱抽取模型，不开发 Renderer/Bridge，不建设正文预览、图谱浏览或独立引用管理。内部混合检索仍使用有效的持久图谱，不向公开结果展开图谱实体、关系或完整路径。

### 关键决策与代码导读

- `rpc/resource/search.ts` 与 `search/validation.ts` 定义版本化单结果查询。query 去首尾空白、保留大小写，长度1–4096；folder 限制目录及后代，limit 默认20、1–100，offset 默认0、最多100。结果给出文件分组、片段的UTF16位置、页码、显示标题、全局rank及vector/entity/graph路由。错误区分未配置、无当前索引、资料未就绪、失败与真正空结果，availability 给出互斥的可检索、待处理、失败及未索引数量。
- `src/host/resource/search.ts` 经可信User服务执行查询并由既有Resource错误边界序列化。`search-expired` / `search-changed` 保留为公开稳定错误码；不能让页面解析英文消息猜原因。正常结果不包含密钥、内部资产路径或系统提示词。
- `src/resource/user/search.ts` 的 `UserResourceSearch` 拥有检索操作生命周期：先读取User范围与当前兼容索引，只对正文ready且索引active的资料调用混合检索；异步后重新核对目录版本与配置。先完成全局Chunk排名和每文件最多3片段的归并，再按文件分数、逻辑路径与身份稳定排序。总结果上限沿用100个Chunk，因此最多100个文件。没有可检索资料时不发送query Embedding。
- 快照最多16个、5分钟有效；后续页校验服务端保存的项目、查询、目录、catalog与配置身份，并核对当前资料代次。token仅包含版本与随机操作ID，不重复携带用户查询，也不把客户端自述当成服务端事实。过期/淘汰/重启返回search-expired，资料、配置或图谱事实变化返回search-changed，不自动重搜。过期记录在下一请求时清理，不新增定时器或通用缓存框架。
- `ResourceRetrieval.searchUser`、`IndexSearch.searchUser` 和 `ResourceGraph.readUser` 是可信User入口；旧Agent入口继续要求viewer。两类入口复用原有向量扫描、融合与图谱读取，只分别提供当前授权范围。异步Embedding后重新取范围，最终候选还核对资产代次。公开User结果只在所属边界投影一次，内部Agent的完整路径保持。
- `src/storage/graph/transaction.ts` 在Graph创建、发布、失败、恢复和失效的真实事务内推进catalog版本，旧搜索操作能识别图谱变化。`ResourceGraph.configurationKey()` 描述非敏感抽取配置；没有抽取配置时仍可读取已有有效图谱。`ResourceIndexProcessor.isConfigured()` 用实际配置事实区分未配置与尚未建立索引。

现有权限事实：Main原本可读项目全部资料，Node私有限制的是其他Node。User仍必须走可信服务，因为Agent入口拒绝User principal。新增独立User入口的理由是角色和调用边界，不是声称Main看不到Node私有资料。

### 坑与发现

主审修正了可选viewer/userScope削弱旧契约、只信客户端scope、token重复编码4096字符查询造成输出越界、待处理与未索引重复计数，以及公开错误被泛化的问题。初次正式Host运行在token复用错误上失败，保留 `f143b/first-failure/result.json` 与现场 `%TEMP%/navo-f143b-host-je5bpr9z`，没有把首轮说成成功。

600字符Markdown标题实测会进入内部Chunk元信息；User显示标题限制512字符并加省略号，精确定位仍使用未改动的UTF16偏移与页码。内部标题和Agent结果不截断。Graph probe初版误设Main不能读取私有资料，核对既有ACL后更正断言；未因此修改生产权限。

### 验证结果与边界

Windows PowerShell / bundled Node24.22.1，System32和Node24在PATH前。根类型检查通过；完整 `NAVO_TEST_MODE=all` 176文件 / 1104项通过，267.84秒，含进程恢复。新增3文件 / 15项回归通过，覆盖User与Node私有资料、文件分页且仅一次query Embedding、目录后代、最长查询、快照过期与淘汰、变更/替换/异步期间变化、Graph事实变化、取消、RPC与Host错误。暂存后的diff检查通过。

正式 `src/host/main.ts` + 本地受控OpenAI-compatible Embedding HTTP服务验收通过：导入/整理、两文件分页、目录后代、旧scope拒绝、资料变化拒绝旧页、重启缓存过期、新查询、未配置时0请求。现场 `%TEMP%/navo-f143b-host-1n6aw9tr`；6次本地受控Embedding HTTP、0生成、0远程Embedding，证据 `f143b/host.json` / `host-run.log`。

独立真实领域服务与SQLite的合成持久图谱验收通过：User匹配vector/entity/graph三路，Main保持既有全读，owner Node可读、其他Node不可读；同库重启后无抽取配置仍可读图谱，Graph失效令旧页拒绝。现场 `%TEMP%/navo-f143b-graph-g5OHIa`，证据 `f143b/graph.json`。图谱事实是受控写入，不证明模型抽取质量；本步未运行远程模型、GPU或检索质量评测。

### 下一步

下一步F14.3c接入正式Host显式图谱抽取配置；F14.3父项仍待c。前端F7.1正独立实施只读资料浏览，F7.4搜索Bridge与页面后续消费。F5.4保持Draft，BUG-036真实认证门禁未通过。

### 合并与交接

[PR #114](https://github.com/likeWind221/Navo/pull/114) 最终head `1b8889d` 的CI run `40376239631`成功（verify 3m53s），已squash合入master（`02a9951`）。rebase只接入既有前端排期文档，src/rpc/tests与通过本机验证的版本一致。核对工作树干净、改动已合并后清理专用分支与工作树。计划、索引与本记录同步完成；交付回复提供入口、权限范围、检索复用及快照生命周期的代码导读。

<a name="devlog-f14-3c-graph-host"></a>

## F14.3c 正式 Host 显式图谱抽取配置

### 做了什么

- 正式 Host 仅在同时指定 `GRAPH_PROVIDER` 与 `GRAPH_MODEL` 时启用图谱抽取；Main 与图谱分别路由，不因 Main 已有模型而默认抽取。
- `resource.graph-status.v1` 按请求顺序返回项目内当前资料的未建立、处理中、可读、失败、过期状态；不可用资料不泄漏代次，未配置与已有图谱可读分别表达。只交付状态，不返回实体关系或正文。
- 保留当前语义配置的图谱复用、失败记录与中断恢复；前端 Bridge 和搜索页面另由 F7.4 消费。

### 关键决策

- Host 为图谱使用独立模型路由名，兼容性仍记录真实提供方、模型与生成预算，连接地址和密钥不进入持久语义配置。相同连接可复用适配器；Qwen 图谱改用另一端点时不继承 Main 密钥。
- 输入预算 2048–131072，输出预算 256–16384；Qwen 默认最大输出为 `min(4096, 输出预算)`，显式值不得超过输出预算。OpenAI 订阅图谱使用账号，不接受 Qwen 专属连接参数。
- 状态读取复用当前资料/正文/索引兼容性判断；没有抽取配置仍能读取兼容的已有图谱。仅有旧构建（含 superseded）返回 stale，不能误报从未建立。

### 坑与发现

- 主编排审查修正了预算下限、旧构建状态遗漏和内部路由名污染兼容性的问题。
- 首轮外部 QA 在主动关闭处理中连接后，用变化中的全局模式判断预期断开，产生脚本线程异常；保留首轮结果，改为请求自身的模式后重跑。未修改生产逻辑或添加重试。
- `config.ts` 243 行、Host 入口及其余新增生产文件均未超过 300 行；配置保持同一 Host 配置职责，不为行数拆出转发模块。

### 验证与边界

- Windows / Node 24.22.1：根 TypeScript 检查通过；完整 178 个测试文件 / 1112 项通过，275.64 秒；`git diff --check` 通过。
- 正式 stdio Host + 独立临时数据库 + 本机受控 HTTP：显式启用、Main/图谱分离、不同端点密钥隔离、同端点复用、重启不重复抽取、移除配置后已有图谱可读、失败不自动重试、中断恢复及检索读取通过。
- 第二轮现场 `%TEMP%/navo-f143c-host-xnalph4i`；本机图谱请求 10 次、Main 1 次，外部生成/Embedding 均为 0。证据位于本轮任务的 `f143c/host.json`、`host-run-2.log`；首轮保留在 `first-run/host.json`，不覆盖现场。
- 本次未评测真实模型抽取质量、未修复 F5.4 的 AUTH403、未交付图谱浏览/正文预览/独立引用。PR 与最终 head CI 见后续收口记录。

### 下一步

F14.3a/b/c 的后端公共能力具备本机验收证据；当前步骤经 PR 当前 head CI 后收口，接续 F14.4 自动运行持续观察。F7.4 的 Bridge 与正式页面独立验收，不能提前标记完成。


### PR 收口

[PR #115](https://github.com/likeWind221/Navo/pull/115) head `74f256b9051d4ce730f717a2b776789f5af1bd19` 的 CI `40382364662` verify 成功（3分41秒），2026-10-27已squash合入 `784246a`。专用worktree与开发分支已由合并清理；外部验收证据保留。F14.3a/b/c及父项完成，F7.4页面尚未验收。

清理边界：Git分支/worktree已移除，但 `D:/Program/Navo-f14.3c` 的忽略依赖/构建目录仍在；自动审批审查以 blocked by policy 拒绝递归删除，因此保留并报告，未改用其他方式删除。

<a name="devlog-f14-4-observation"></a>

## F14.4 自动运行持续观察

### 做了什么

新增 `project.autorun.follow.v1`：按项目观察当前 AutoRun 基线、运行身份、目标、自动 Main/Node 的公开回合内容、暂停请求及终态。订阅不启动任务，取消订阅不停止任务；晚订阅提供当前 Session/Turn 身份和后续事件，不伪造过去的 turn-started。正式页面与 Bridge 消费仍属于前端 F8。

### 关键决策

- `autorun.ts` 保有运行状态机，`autorun/observation.ts` 独立拥有监听集合及关闭清理。监听建立时同步给出当前快照、已请求暂停及正在执行的回合身份。
- Host 只投影已有公开 v2 Turn 事件，过滤 CommandEvent；RPC 分别校验项目、运行、目标、会话/回合/请求身份和事件顺序，不能用普通 project.follow 摘要代替回合内容。
- 公开终态到达时同步清除 activeTurn，避免在回合完成与异步收尾间建立的晚订阅误收旧身份。回合 finally 继续清理；Host 关闭会结束观察，取消只解绑监听。
- 沿用既有 resume 语义：从暂停项目状态生成新 runId，重置连续运行的计数与预算，保留项目/路线/Node Session；完成的进程内运行会移除，不承诺跨重启恢复旧 run。

### 坑与发现

- 主编排审查补齐跨项目快照拒绝、运行目标变化顺序、已取消请求和终态晚订阅处理；验证包含暂停请求期间的晚订阅和取消观察后任务继续。
- `src/project/autorun.ts` 实测 369 行，保留原因是同一既有 AutoRun 生命周期与执行决策状态机；监听集合、RPC 校验和 Host 转换已拆到各自所有者，不为行数再增加无语义转发层。

### 验证与边界

- 子 Agent：Node 24 类型检查、3 个相关测试文件 / 25 项和 diff 检查通过；主编排完整与正式 Host 结果见后续补充。
- 本步骤不改变自动执行、暂停/恢复规则，不持久化 AutoRun，不补发订阅前的内容增量，不交付前端控件或历史查询。

### 下一步

完成本机完整、正式 Host 与 PR 当前 head CI 后收口；F8 独立接入，后端下一项为 F14.5 普通会话管理。

### 主编排验证

- Windows / Node24.22.1：类型检查与完整179文件1118项通过，263.98秒；diff检查通过。
- 正式stdio Host、独立SQLite、实际Qwen适配器连接本机受控SSE：基线不启动推理、取消观察不停止任务、A/B项目隔离、晚订阅当前回合与暂停请求、回合边界暂停、新run恢复/计数重置/原Node Session保留、Node提交与Main审查完成、重启不恢复旧run、活动观察期间正常关闭Host通过。
- 最终现场 `%TEMP%/navo-f144-host-exv2oef_`；4次本机受控生成、0外部生成/Embedding。证据为本轮外部 `f144/host.json`、`host-shutdown.log`，上一轮同样通过的现场 `navo-f144-host-rvvb6xrc` 保留。
- 首轮QA把既有start RPC的即时running应答误当最终结果，断言失败；修正脚本按follow的paused/completed终态验收，未修改生产算法。失败证据 `f144/first-failure/` 与现场 `navo-f144-host-1eeh5h0_` 保留。
- 项目/路线由生产createApp构造固定验收夹具，不声称验证Main自主规划质量；真实远程模型、Electron Bridge及正式F8页面未在本步验收。

### PR 收口

[PR #117](https://github.com/likeWind221/Navo/pull/117) head `a3665947f4ef530642d5772077cfb118d71ddc3d` 的CI `40386332385` verify成功（3分43秒），已squash合入 `12ffa7a`。Git worktree与分支已清理；`D:/Program/Navo-f14.4`仍有忽略的node_modules，自动审批审查以blocked by policy拒绝递归删除，保留并报告。F14.4完成，F8正式页面未提前勾选；接续F14.5。

<a name="devlog-f14-5-ordinary-sessions"></a>

## F14.5 独立普通会话管理

### 做了什么

- 新增普通会话目录，提供新建、按标题 / 状态分页查找、重命名、归档与恢复；标题、状态、创建 / 更新时间和 revision 持久保存在 `ordinary_sessions`。
- 新增 `session.create.v1`、`session.list.v1`、`session.rename.v1`、`session.archive.v1`、`session.restore.v1`，输入输出严格校验；列表游标绑定目录 revision、查询与状态，目录变化后拒绝旧游标。
- 普通会话目录与 Main / Node 绑定会话分离：绑定会话不进入普通目录，也不能被普通会话接口重命名或归档。
- 回合入口（v1 / v2）与 queued compact 在开始时获取普通会话活动租约；归档检查租约，存在活动或排队工作时不改变状态。归档后旧回合入口被拒绝。
- 启动时把可恢复的 standalone 历史（`project_id = NULL` 且未绑定 Main / Node）迁移为普通会话；打开列表不会创建 Turn 事件，也不会执行历史。
- SQLite schema 升到 9，新增 `ordinary_sessions` 与排序索引；旧 schema 升级路径和既有普通历史保留。

### 关键决策

- 会话元数据与活动租约由同一个目录状态所有者管理，RPC 和 Host 只做校验与转换，不重复保存身份事实。
- 活动租约在请求进入 `AgentInbox` 前获取，因此排队中的 Turn / compact 同样阻止归档；释放只发生一次，异常和取消路径都会清理。
- 列表使用内存目录快照加 revision 游标，不把排序或过滤下推到多个存储接口；目录变化时明确要求重新开始分页，避免重复或遗漏。
- 协议常量从 `rpc/session/ordinary.ts` 导出，`rpc/session.ts` 只重新导出，去掉父模块与子模块之间的运行时循环导入。

### 坑与发现

- 空目录的 `catalogRevision` 必须允许 0，否则首次列表无法通过输出校验。
- 游标只校验 offset 前进不够，还必须校验目录 revision、query、status 和首页长度；空页不能返回停滞游标。
- 迁移必须先于目录加载，并且在 Node 绑定前写入的 standalone 历史不能因为后续绑定而进入普通目录。
- 受控测试需要覆盖真实排队场景：只测目录租约计数不足以证明 Turn / compact 与归档的集成。

### 验证

- `pnpm typecheck` 通过。
- 完整 root 套件 182 个文件 / 1130 项通过，包括新增的普通会话专项、Turn / compact 排队租约、迁移、schema 升级和真实 stdio Host 重启持久化。
- 真实 stdio Host 零推理验收：创建、分页、重命名、归档、重启后读取、恢复均通过；未调用模型。
- `git diff --check` 通过。
- 真实模型和 Electron 页面不在本步骤范围；F5.4 的真实 Main 认证仍受 BUG-036 阻断。
- PR [#118](https://github.com/likeWind221/Navo/pull/118) head `bbc04a7` 的 CI `40444187477` verify 通过（3分57秒），已 squash 合入 `a185778`。

### 下一步

F14.6 原始公开历史与查找导出；F14.5 的桌面页面由前端 F6 / F7 另行消费。

<a name="devlog-deepseek-flash"></a>

## 180：DeepSeek Flash 后端接入

日期：2026-10-28。范围：后端生成模型、正式 Host 和已有真实验收入口。当前已授权实施代码，真实 API 调用另报预算后执行。

### 做了什么

- 新增 `src/llm/adapters/deepseek.ts`，复用 Chat Completions 序列化和 SSE 协议，发送 DeepSeek thinking 参数；思考模式默认开启、effort 默认为 high。读取 reasoning_content，并通过已有消息历史在工具后续请求中回传。
- `src/host/config.ts` / `main.ts` 增加 deepseek 分支，Main / Node / Review 复用既有模型配置；图谱仍须明确提供 GRAPH_PROVIDER 和 GRAPH_MODEL。
- `scripts/acceptance.ts` 在 LLM_PROVIDER=deepseek 时选择 Flash；其余情况保留原 ChatGPT 订阅验收默认。subscription.ts 继续明确验证订阅认证。
- Qwen 的 HTTP 错误分类、有限响应体读取和连接校验原样提取到 protocols/completions/http.ts，两适配器复用；Qwen 的请求参数和 reasoning 字段不变。

### 配置

```powershell
$env:LLM_PROVIDER='deepseek'
$env:LLM_MODEL='deepseek-flash'
# DEEPSEEK_API_KEY 由用户在本机环境配置，不写入仓库。
$env:LLM_MAX_TOKENS='8192'
$env:LLM_ENABLE_THINKING='true'
# 可选图谱：
$env:GRAPH_PROVIDER='deepseek'
$env:GRAPH_MODEL='deepseek-flash'
```

默认地址 https://api.deepseek.com；LLM_API_KEY 优先于 DEEPSEEK_API_KEY。图谱 GRAPH_API_KEY 优先，相同地址可复用 Main 密钥，否则读取 DEEPSEEK_API_KEY；不会将自定义 Main 地址的独立 LLM_API_KEY 传给其他地址。LLM_ACCOUNT_ID 不用于 DeepSeek。输出沿用 Host 1–65536 的现有预算边界，图谱输出受 GRAPH_OUTPUT_TOKEN_LIMIT 限制。Embedding 独立配置，本次未新增 DeepSeek Embedding。

### 关键决策

工具的选择、执行和运行取消仍归现有 Runtime 所有；适配器只转换协议，不增加模型重试。stream 直接传递 AbortSignal；HTTP 错误映射为 AUTH / RATE_LIMIT / SERVER / INVALID_REQUEST / CONTEXT_WINDOW_EXCEEDED，错误信息不复制服务响应正文。图谱以 deepseek 记录兼容提供方，内部 graph:deepseek 仅作路由。

后续评测显式设置 LLM_PROVIDER=deepseek；没有配置时不会静默把旧订阅验收切走。规则判分仍由现有验收脚本负责，本次未实现 LLM 裁判或指标评测集。模型别名会更新，未来正式报告须记录时间、模型配置和服务实际版本。

配置文件 269 行，仍集中负责同一启动配置边界；未超过 300 行。独立适配器和公共 HTTP 边界有两个真实消费者；未引入仅转发文件、依赖或前端修改。

### 坑与发现

系统默认 Node 为 22，第一次类型检查暴露订阅专用脚本对联合类型未缩窄；已显式固定订阅提供方。新测试初次使用错误 Message ID / tool message 类型，已按现有内部协议修正；不修改生产消息协议。正式验证使用 bundled Node 24，PATH 首项为 Windows System32。

### 验证结果与边界

- 类型检查通过；适配器、Host 配置与验收选择专项 5 文件 / 40 项通过。
- bundled Node 24：`NAVO_TEST_MODE=all pnpm test --maxWorkers=4`，183 文件 / 1138 项全部通过，352.04 秒；日志 `%TEMP%/navo-deepseek-full.log`。`git diff --check` 通过。[PR #120](https://github.com/likeWind221/Navo/pull/120) 代码 head `78c0689` 的 [CI 40662081402](https://github.com/likeWind221/Navo/actions/runs/40662081402) 全部通过（类型检查、常规测试、进程恢复），verify 3m50s。随后仅补文档收口，合并前确认文档 head CI。
- 测试使用受控 HTTP / SSE；真实 DeepSeek、GPU 和外部生成调用为 0。未证明真实服务兼容性、长任务质量、线上性能或评分有效性。
- 官方接口参考：[首次调用](https://api-docs.deepseek.com/quick_start/agent_integrations/)、[思考与工具续传](https://api-docs.deepseek.com/guides/thinking_mode/)。本次依据 API 协议实现，未引用或照搬 DeepSeek Harness 源码。

### 下一步

在独立临时数据库安排有预算的真实协议 smoke，再决定完整任务与指标评测；失败保留现场。当前 F14.6 等后续 Step 不在本次授权内。最终交付提供模块地图与代码导读。

<a name="devlog-mcp-plan"></a>

## 182：MCP 后端支持规划

日期：2026-10-28。用户授权将 MCP 支持加入后端计划；本次仅文档，无实现或实验。

### 做了什么

新增 Phase 15，按用户获得的能力划分：发现远程工具、按权限执行、AppWorld 端到端验收、使用本地工具。当前下一步由 F14.6 调整为 F15.1，F14 后续待办与前端状态保留。

### 关键决策

MCP tools/list 提供可分页工具名称、描述及 inputSchema，tools/call 提供调用；优先远程 Streamable HTTP 并验证 AppWorld，再补本地 stdio，避免让评测依赖暂时不需要的传输方式。发现目录与模型授权分开，普通 Agent / Main / Node 使用同一工具注册执行边界，可信配置决定各主体可见工具。服务标识与原工具名保留来源，别名处理冲突；活动调用保持确定目标，目录更新影响后续回合。Navo 当前 JSON Schema 子集不能直接接收所有 MCP Schema，实施前必须明确支持范围，不剥除约束后假装兼容。

错误、取消、返回内容及断线按实际含义映射；断开连接不证明远端副作用停止，不自动重发业务调用。进程和连接由客户端生命周期所有者清理。实现预计涉及 MCP 客户端领域模块、Host 装配和可信 Agent Profile 工具选择；具体文件在对应 Step 确认时给出，不写入功能计划。

### 坑与发现

[181](Research.md#devlog-appworld-assessment) 原推荐单工具 HTTP 执行方案是当时的最小接入建议。用户本轮选择通用 MCP 方向后，该路线不再作为后续默认实施方案；AppWorld 独占环境、保存、官方判分、版本固定与取消边界仍有效。MCP 服务确实提供工具发现，但不自动完成任务初始化或判分。

本次规划的是 Navo 产品后端客户端，未更改 Codex 或 Claude Code 配置，因此不涉及个人 Agent 配置同步。

### 验证与边界

仅检查文档 diff、状态一致性及相对链接；不运行代码测试、模型或外部服务。所有 Phase15 项标为待实施，后续每步单独授权、分支、PR、完整本机检查与当前 head CI。AppWorld / Flash 真实试运行另外公开成本、调用和停止规则，当前未授权。

### 下一步

确认 F15.1 设计后实施远程服务工具发现；后续按 backend-plan.md 顺序推进。

### 参考

- https://modelcontextprotocol.io/specification/2025-06-18/server/tools
- https://modelcontextprotocol.io/specification/2025-06-18/basic/transports
- https://github.com/StonyBrookNLP/appworld/blob/main/guides/evaluating_terminal_agents.md

以上用于确认协议能力；实施时核对并固定实际采用版本，不将该参考版本声明为最新版本。

<a name="devlog-f15-1-mcp-discovery"></a>

## 184：F15.1 远程 MCP 工具发现

日期：2026-10-28。F15.1 实施分支；未连接外部真实 MCP 服务，使用本地 Streamable HTTP 服务做协议验收。

### 做了什么

- 接入官方 TypeScript SDK `@modelcontextprotocol/client` 2.4.0，使用 Streamable HTTP。
- 新增可信环境配置 `NAVO_MCP_SERVERS_JSON`，校验服务 ID、URL 和请求头；默认不连接任何外部服务。
- 新增 MCP 目录服务，通过 SDK 的 `listTools()` 聚合分页结果，支持显式刷新、目录版本和关闭清理。
- 使用 `mcp:<serverId>/<toolName>` 标识工具来源，并检测同一服务内重名。
- 使用 Navo 现有 Schema 校验器判断参数规则是否兼容；不支持的规则明确标记，不静默删减。
- 将目录服务接入 Host 的 Tool Plugin 生命周期；本 Step 不把远程工具注册为可调用工具。
- 固定使用 SDK 的 2025 legacy 协议协商，记录实际协商版本；协议版本不支持时返回独立状态。
- 连接超时 15 秒；多个服务并行发现，单个服务失败不阻塞其他服务。

### 关键决策

- 采用官方 SDK v2.4.0，不自行实现 MCP JSON-RPC / Streamable HTTP。
- 发现和权限执行分离；F15.2 再将已授权工具映射到 ToolService。
- 协议范围先固定在 SDK 的 legacy 2025 协商；只支持新版协议的服务器会得到明确的 `version-unsupported`，不静默降级。F15.3 若需要现代协议再单独评估。
- 单个服务不可用时保留错误状态并关闭其连接；其他服务继续发现，不阻止 Host 启动。刷新失败时该服务的工具从快照移除，避免把旧目录冒充为当前目录。
- 目录变化通过显式 `refresh()` 获取，不以服务端 `list_changed` 自动改写当前回合；F15.2 用 snapshot revision 划定活动调用边界。
- 凭据只存在于可信配置；快照不包含 URL、请求头或底层异常文本。

### 坑与发现

- `ClientOptions` 没有 `timeout` 字段。原实现把 `timeout` 放在构造函数第二参数，TypeScript 报错且运行时被忽略，静默退回 SDK 默认 60 秒；改为 `client.connect(transport, { timeout: 15_000 })`，本地静默服务器实测 15.0 秒返回。
- `exactOptionalPropertyTypes` 下 SDK 的 `description?: string | undefined` 不能赋给 `description?: string`，接口需显式包含 `undefined`。
- Cordis 插件内直接读取 `ctx.mcpDirectory` 会抛出 `cannot get property "mcpDirectory" without inject`；必须通过 `ctx.inject(["mcpDirectory"], ...)` 启动服务。原单元测试直接构造服务，绕过了插件装配，未发现该问题。
- 原锁文件是手工拼接的：`zod@4.3.6` 只有 snapshots 条目、没有 packages 条目，`pnpm install --frozen-lockfile` 直接失败。已用 pnpm 10.33.0 重新生成，解析为 `zod@4.6.7`；锁文件不得手工补条目。
- Navo Schema 子集不支持 MCP 的所有 JSON Schema 关键字，发现成功不代表可执行；F15.2/F15.3 前需要用真实工具目录确认可用比例。

### 验证与边界

- `pnpm install --frozen-lockfile` 通过。
- `pnpm typecheck` 通过。
- `pnpm test tests/tools/mcp`：4 个文件、19 项通过；覆盖默认关闭、非法配置、Schema 不兼容、重名、连接失败、刷新失败、关闭、协议版本不支持、插件装配、多服务隔离，以及真实 Streamable HTTP 的分页、认证头和协议版本。
- 全量 `pnpm test --maxWorkers=4`：187 个文件、1159 项全部通过。
- [PR #121](https://github.com/likeWind221/Navo/pull/121) 的最终 head CI `verify` 通过（run [40703048104](https://github.com/likeWind221/Navo/actions/runs/40703048104)）。
- 未连接真实 AppWorld 或第三方 MCP 服务；未实现工具执行、本地 stdio、OAuth、MCP Server 或 AppWorld 评测。

### 下一步

F15.1 已收口：PR #121 squash 合入 `f44478d`，最终 head CI run 40703048104 通过；索引修正随后以 `f219825` 直接提交到 master。F15.2 处理工具授权、调用与结果映射，并用真实 AppWorld 工具目录检查 Schema 兼容覆盖面。

<a name="devlog-f16-1-cache-hit"></a>

## F16.1 保留缓存命中信息

### 做了什么

- `src/llm/protocols/completions/stream.ts`：`OpenAiUsage` 增加 `prompt_cache_hit_tokens`；`parseUsage` 在取值为合法非负整数时写入 `TokenUsage.cacheReadTokens`，缺失或非法时省略该键。
- `tests/llm/protocols/completions.spec.ts`：新增三组协议用例，覆盖报告命中、显式 0、缺失与非法（`null`、负数、小数、字符串）四种取值。
- 未改类型、会话存储、RPC、桌面与计划外的任何模块。

### 关键决策

- 非法值静默省略而不是抛错：缓存字段是辅助信息，缺失不应让一次正常响应失败；`prompt_tokens`、`completion_tokens` 的必需校验不变。
- 显式 `0` 保留为 `cacheReadTokens: 0`，与字段缺失区分，后续统计不会把「未报告」误算成「零命中」。
- 不新增 `cacheMissTokens`：未命中可由 `prompt_tokens - cacheReadTokens` 推出，避免冗余字段。
- 只接 Completions 的 `prompt_cache_hit_tokens`，Responses 的 `input_tokens_details.cached_tokens` 不在本步范围。

### 坑与发现

- 协议生成器在 `finish` 未出现时会提前返回，不产出 `usage`。最初用 `choices: []` 的 fixture 导致三条用例都拿不到 usage 事件，改为携带 `finish_reason: "stop"` 的末包后正常；这也说明测试 fixture 必须模拟真实末包形态。
- 本机 PATH 上的 Node 为 v22.23.1（`pi-node`），低于仓库要求的 `>=24.0.0`；本轮完整测试在该版本上通过，CI 使用 Node 24 复核通过。
- 直连 GitHub 连续超时，改用系统已启用的本地代理（`127.0.0.1:7897`）后推送成功；git 配置未持久化代理，后续推送仍需显式指定或自行配置。

### 验证结果

- `pnpm exec vitest run tests/llm/protocols/completions.spec.ts tests/llm/adapters/deepseek.spec.ts`：15 项通过。
- `pnpm typecheck`：通过。
- `pnpm test`：187 个文件 / 1162 项通过，耗时约 374 秒（Node v22.23.1）。
- PR #123 CI `verify` 通过（3m55s，Node 24），squash 合入 master（`84ecd22`）。
- 真实 API 未调用：本轮只验证解析约定，字段真实形态以提供方返回为准。

### 下一步

本 Step 已收口。会话级聚合、上下文快照字段与桌面展示仍未规划，需要时另行立项。
