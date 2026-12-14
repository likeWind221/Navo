# Agent 内容引用与聊天推荐卡片

[开发待办](../Plan.md) · [已有聊天事件](ChatTranscript.md) · [离线回放测试](../../Backend/tests/references.spec.ts)

## WT-3.1 Agent 内容引用与推荐记录

2026-12-13 在 `feat/wt-3-search` 完成本地后端验证。依赖当前工作树的 Search、Fetch 工具接入。前端消费属于 WT-3.2。

## 生成与回放

[工具](../../Backend/mastra/tools/sources.ts)按来源和帖子 ID 分配本轮编号，Fetch 回填展示字段。模型通过 `[[post:P3]]` 选择第三个候选。[解析器](../../Backend/chat/references.ts)只解析启用来源时的助手正文，跨分片暂存可能的标记。未知编号不会生成卡片或请求平台。普通链接仍走文字事件。

[单轮运行](../../Backend/chat/turn.ts)按实际顺序发送事件。以下为一条 SSE 事件示例。

```text
event: post
data: {"version":1,"capturedAt":"2026-12-13T13:00:00.000Z","entry":{"sourceId":"xiaohongshu","id":"3","title":"实住","type":"note","url":"https://example.org/3","stats":{"likes":12}}}
```

历史消息的 `content.parts` 在同一对象上附加 `type: "post"`。WT-3.2 应按事件顺序展示，使用来源条目转换逻辑，保留 `sourceId`。时间表示生成快照的时刻。封面、作者、发布时间和互动指标可缺省。原帖 URL 仅保留来源和路径。卡片不携带正文、评论或详情令牌。WT-3.3 需在本机后端解决缓存未命中时的详情访问，不能依赖从快照中解析令牌。

[历史存储](../../Backend/chat/history.ts)在每张卡片发送前同时写入本轮提问和助手消息，使用原消息 ID 和 `navoPartsV1`。正常结束再保存完整顺序。写入失败以 `chat-history-failed` 结束，不发送本次未保存的卡片。中断恢复保证到最后一次成功写入的卡片，之后的零散文字可能不保留。已保存卡片不依赖候选表或详情缓存，远程图片仍可能失效。

## 本机验证

- `pnpm -C Backend typecheck` 通过。
- `pnpm -C Backend test` 通过，9 个文件共 69 项。固定来源提供 10 篇，读取 4 篇，按 P3、P9 推荐已读和未读各一篇。正常完成、主动取消、首张及第二张后断开读取均关闭并重开临时 LibSQL 数据库，核对提问和已送达的展示块。
- 未对真实平台、线上模型、浏览器渲染、跨轮追问或永久缩略图做验收。未执行远端 CI。

## WT-3.2 聊天推荐卡片

2026-12-13 完成本地前端验证。[消息解析](../../Frontend/src/api/chat.ts)同时消费实时事件和历史快照，接受 v1 推荐，跳过无效来源、地址、时间或未知版本。与内容源共用[条目转换](../../Frontend/src/api/feed.ts)，保留来源和帖子 ID。[消息组件](../../Frontend/src/chat/Message.tsx)按原位置渲染[紧凑卡片](../../Frontend/src/discover/Entry.tsx)，缺图时保留相同尺寸的占位。仅含卡片的回复不会再附加原始引用标记。

3.2 阶段点击或按 Enter 打开共享预览，可打开原文。WT-3.3 通过卡片已有的 onOpen 接入 Chat 自己的详情状态，返回时恢复焦点和阅读位置。此次尚未接入完整详情、跨轮追问或永久媒体存储。

- Frontend 的 typecheck、lint 通过，test:unit 41 项和 test:browser 22 项通过。
- [浏览器用例](../../Frontend/test/browser/chat.spec.ts)使用离线消息与未连接来源，检查连续推荐、文字顺序、失效图片、键盘预览和焦点恢复。桌面实时与 390px 历史截图保存在 Frontend/qa-output/design/recommendations-{stream,history}.png。测试未发起 Feed、搜索、详情或评论请求。已连接来源时应用启动仍可能独立加载首页。
- 未连接真实模型或小红书，未在 Electron 客户端独立验收。

## WT-3.3 聊天内帖子阅读

2026-12-13 本地实现。点击 [Message](../../Frontend/src/chat/Message.tsx) 内的卡片后，[Chat](../../Frontend/src/chat/Chat.tsx) 保存会话、滚动位置和按钮，隐藏仍挂载的消息与输入框，展示内容源共用的 [Post](../../Frontend/src/discover/Post.tsx)。返回时先恢复位置再聚焦，切换会话或工作区时清除阅读状态。加载失败可返回或重试，授权失效会给出提示。卡片展示不会预读详情。

[来源客户端](../../Frontend/src/api/sources.ts) 使用现有详情接口。Agent Fetch 和用户点击共用 [Sources.detail](../../Backend/sources/index.ts)，按来源、已授权账号名和帖子 ID 读取五分钟 SQLite 缓存。手动刷新跳过缓存。评论不可用时保留正文，仍遵循视频缺失播放地址时不缓存的规则。未取得账号名时绕过共享缓存与合并读取。

[并发订阅](../../Backend/sources/reads.ts) 复用进行中的读取，后来者可立即收到已送达正文，最后一位读者取消才终止底层请求。[小红书连接器](../../Backend/sources/xiaohongshu/index.ts) 在内存中保留当前账号最近 500 条搜索或详情访问参数，切换账号、退出、关闭时清理。详情的预览和最终结果均移除帖子地址中的 xsec_token。平台参数可能失效，进程重启后不恢复，缺少参数时仅按 ID 尝试读取一次。当前账号标识沿用来源提供的账号名，同名账号仍需稳定 ID 支持。

- [来源测试](../../Backend/tests/sources.spec.ts) 验证已读两篇、重读两篇、首次打开第三篇、重复打开第三篇、过期后重读第一篇，累计详情调用分别为 2、2、3、3、4。另测账号切换、正文回放和逐个取消。[访问参数测试](../../Backend/tests/access.spec.ts) 模拟搜索、参数更新、切换账号和退出。后端类型检查与 72 项测试通过。
- 桌面与 390px 截图见 Frontend/qa-output/design/recommendations-reader-{stream,history}.png。测试使用离线来源，未验证真实平台、线上模型、独立 Electron 窗口或远端 CI。历史回放与连续追问留给 WT-3.4。
- 前端类型检查、lint、41 项单元测试与 23 项浏览器测试通过。[聊天用例](../../Frontend/test/browser/chat.spec.ts) 覆盖流式生成期间读帖、切换会话、草稿、焦点和滚动恢复、未授权提示及按需请求。

## 2026-12-14 提交验收

WT-3.1 至 WT-3.3 一并交付。推荐卡片右上角显示来源和小红书图标，封面宽度随可用空间调整为 100 至 136 像素。已读取正文的帖子保存最多 140 个字符的可选 summary，去掉重复标题，桌面显示最多三行，窄屏两行。仅搜索的候选和旧记录没有摘录时不补发请求。

本机 Backend test 72 项、Frontend test:unit 41 项、test:browser 23 项均通过。两端 typecheck、Frontend lint、build 和暂存差异检查通过。用户已试用推荐卡片。BUG-058 至 BUG-060 继续按各自关闭条件跟踪。WT-3.4、完整离线浏览与智能排序另行验收。

## WT-3.4 会话执行记录持久化与连续追问

2026-12-14 在 dev 的 b4dbcc5 上开发。本节更新前述 3.1 的单轮编号和中断恢复行为。

- [工具](../../Backend/mastra/tools/sources.ts)按来源与帖子 ID 分配会话内唯一的 P 编号。Search 返回 ref，Fetch 使用 refs 数组，返回同一 ref。遇到相同帖子复用编号，新身份从最大编号之后分配。Fetch 默认复用同一会话已保存的正文、标签和评论，返回 historical 标志。用户需要最新内容时可设 refresh，继续遵守来源范围、节流和读取次数限制。
- [会话记录](../../Backend/chat/history.ts)保留 Mastra 原始消息，以 navoPartsV1 保存界面可见的有序内容。navoRefsV1 在同一助手消息内保存本轮新增或补全的编号与脱敏条目，供未展示候选恢复使用。没有独立推荐表。工具结果和卡片发送前写入检查点，正常结束更新完整记录，受控中断尝试补写已输出的片段。进程被强制终止只能保证已完成的写入。
- [单轮执行](../../Backend/chat/turn.ts)按会话分页恢复候选，在模型上下文补充最近三条带卡片回复的编号顺序。历史 Fetch 仅记录消息与调用位置，需要时按消息 ID 读取并再次核对会话和资源。关闭来源时可以重发历史卡片，不注册来源工具。旧会话从有效的工具结果和卡片依次恢复真实身份，旧消息本身保持不变。
- [卡片](../../Backend/chat/references.ts)与[前端消息解析](../../Frontend/src/api/chat.ts)使用可选 ref，兼容旧快照。卡片正文不展示编号，展开工具记录可查看调用与结果。前端读历史不会批量请求来源。
- 当前服务在单进程内拒绝同一会话的并发生成。恢复时逐页读取会话，耗时随历史长度增长。模型的自然语言指代能力仍需真实模型验证。

本机验收通过。Backend typecheck 及 test --no-file-parallelism 共 77 项，Frontend typecheck、lint、test:unit 41 项、test:browser 23 项及 build 通过。临时 LibSQL 文件重开后检查模型输入中的原始引用、工具正文及有序卡片。模拟搜索后断开、卡片后断开、主动取消、模型报错、重复搜索、旧会话 55 条消息跨页恢复、跨会话隔离、复用与显式刷新。Windows 上重开数据库的用例首次运行有两项超过 20 秒，覆盖新增读回步骤后将该组超时调整为 60 秒。采用模拟模型和离线来源，未验收线上模型、真实平台和远端 CI。

### 推荐与追问回归（2026-12-14）

卡片与行内引用共用帖子快照。前端统一解析相邻文字和引用，避免卡片截断 Markdown 加粗。历史消息按相邻记录与前缀匹配过滤重复的临时回复，保留中断时唯一的记录。

通过本机代理回放原会话并刷新，首轮四张卡片的编号无残留星号，第二轮只出现一次思考和一张卡片，第三轮 15 处正文引用显示为帖子标题。[BUG-061](../Notes/BugInvestigations.md#bugfix-bug-061) 和 [BUG-062](../Notes/BugInvestigations.md#bugfix-bug-062) 仍待新模型回复复验，[BUG-063](../Notes/BugInvestigations.md#bugfix-bug-063) 已关闭。本阶段完成 Chat 推荐与追问，二次排序和智能搜索模式切换仍在计划中。
