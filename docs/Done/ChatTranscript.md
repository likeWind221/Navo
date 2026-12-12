# 聊天流式状态与历史回放

[计划](../Plan.md) · [运行](../../Backend/chat/turn.ts) · [历史转换](../../Backend/chat/history.ts) · [回放测试](../../Backend/tests/transcript.spec.ts)

## 对接 WT-1

- start 后等待内容。status 的 status 字段取 thinking 或 processing，分别表示模型进入推理阶段、推理阶段结束后继续处理。无推理事件的模型可直接发送正文或工具事件。页面收到可见内容或 end 就清除临时状态。
- text、tool-call 和 tool-result 沿用原有字段。调用和结果通过 id 关联，按到达顺序展示。end 保持 completed、cancelled、failed 三种终态。工具回复保存失败时返回 chat-history-failed，前端保留已显示的内容。
- DeepSeek 的 reasoning_content 通过 SDK 映射为 reasoning-delta，聊天接口以 reasoning 逐段发送，只返回 text。summary 继续兼容历史摘要。其他供应商保留状态提示，不转发内部字段、签名或原始元数据。

## 同一轮离线示例

以下按事件名和已解析的 data 展示，省略起止标识符以外的传输细节。

```json
[
  ["start", {"threadId":"t1","turnId":"u1"}],
  ["status", {"status":"thinking"}],
  ["reasoning", {"text":"片段 A"}],
  ["reasoning", {"text":"片段 B"}],
  ["status", {"status":"processing"}],
  ["tool-call", {"id":"c1","name":"normalize","args":{"keyword":"杭州  民宿"}}],
  ["tool-result", {"id":"c1","name":"normalize","result":{"keyword":"杭州 民宿"}}],
  ["text", {"text":"杭州 民宿"}],
  ["end", {"status":"completed"}]
]
```

历史接口返回的助手消息示例：

```json
{"id":"m1","role":"assistant","content":{"parts":[
  {"type":"reasoning","text":"片段 A片段 B"},
  {"type":"tool-call","id":"c1","name":"normalize","args":{"keyword":"杭州  民宿"}},
  {"type":"tool-result","id":"c1","name":"normalize","result":{"keyword":"杭州 民宿"}},
  {"type":"text","text":"杭州 民宿"}
]}}
```

## 保存与恢复

2026-12-12 增补思考内容。相邻 reasoning 增量合并，正文或工具事件将其分隔。正常结束时含思考内容的回复也保存展示块，重开时只从已校验的展示块取 reasoning。旧记录缺少供应商标记时不追溯展示原始推理。取消不写入完成快照。耗时仅由前端在实时接收期间测量。

按 [DeepSeek 思考模式文档](https://api-docs.deepseek.com/zh-cn/guides/thinking_mode/)，携带 tools 时历史思考内容随请求回传，即使某轮没有调用工具。回传由 Mastra 原始记忆和 SDK 负责，展示块不重新拼入提示词。

Mastra 会把工具结果折入调用。正常完成且含工具的回复在原助手消息 metadata.navoPartsV1 另存展示块，保留并行完成顺序，代价是额外存储一份展示数据。当前单助手每轮对应一条助手消息。纯文本沿用原存储。取消、失败或进程中断前未写入展示块时，按已保存的原始历史尽力恢复。

读取优先校验展示块。旧消息按步骤展开工具记录并保留正文，无法推断旧并行调用的准确完成次序。分页继续按原始记录计数，页面按 hasMore 翻页。

## 验证

增补验证见[思考内容测试](../../Backend/tests/reasoning.spec.ts)。使用真实 SDK、模拟 DeepSeek HTTP 响应及临时 LibSQL 文件，检查两次工具调用、重开后两轮追问共五次请求的完整回传和去重，并验证取消及无思考内容回退。相关后端测试共 19 项通过，类型检查及构建通过。WT-1 客户端离线联调核对三段思考、两组工具和正文共八块，流式和回放顺序一致。未请求线上模型。

后端类型检查及 chat、agent、transcript 三组共 9 个测试通过。离线模型配合临时 LibSQL 文件，关闭重开后对照正文、两次调用、两次结果和后续正文。另用临时 Axios 适配器将 WT-1 工作区客户端接到后端路由，核对两个状态与六个内容块。dev 前端的两个聊天浏览器用例使用模拟响应通过。未调用真实模型和内容平台。
