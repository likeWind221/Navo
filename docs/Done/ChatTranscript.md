# 聊天流式状态与历史回放

[计划](../Plan.md) · [运行](../../Backend/chat/turn.ts) · [历史转换](../../Backend/chat/history.ts) · [回放测试](../../Backend/tests/transcript.spec.ts)

## 对接 WT-1

- start 后等待内容。status 的 status 字段取 thinking 或 processing，分别表示模型进入推理阶段、推理阶段结束后继续处理。无推理事件的模型可直接发送正文或工具事件。页面收到可见内容或 end 就清除临时状态。
- text、tool-call 和 tool-result 沿用原有字段。调用和结果通过 id 关联，按到达顺序展示。end 保持 completed、cancelled、failed 三种终态。工具回复保存失败时返回 chat-history-failed，前端保留已显示的内容。
- 当前 DeepSeek 适配器没有明确的公开摘要。仅保留已标为 summary 的历史展示块，禁止把 reasoning、签名或内部元数据作为摘要返回。Mastra 原始模型记忆仍由框架管理。

## 同一轮离线示例

以下按事件名和已解析的 data 展示，省略起止标识符以外的传输细节。

```json
[
  ["start", {"threadId":"t1","turnId":"u1"}],
  ["status", {"status":"thinking"}],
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
  {"type":"tool-call","id":"c1","name":"normalize","args":{"keyword":"杭州  民宿"}},
  {"type":"tool-result","id":"c1","name":"normalize","result":{"keyword":"杭州 民宿"}},
  {"type":"text","text":"杭州 民宿"}
]}}
```

## 保存与恢复

Mastra 会把工具结果折入调用。正常完成且含工具的回复在原助手消息 metadata.navoPartsV1 另存展示块，保留并行完成顺序，代价是额外存储一份展示数据。当前单助手每轮对应一条助手消息。纯文本沿用原存储。取消、失败或进程中断前未写入展示块时，按已保存的原始历史尽力恢复。

读取优先校验展示块。旧消息按步骤展开工具记录并保留正文，无法推断旧并行调用的准确完成次序。分页继续按原始记录计数，页面按 hasMore 翻页。

## 验证

后端类型检查及 chat、agent、transcript 三组共 9 个测试通过。离线模型配合临时 LibSQL 文件，关闭重开后对照正文、两次调用、两次结果和后续正文。另用临时 Axios 适配器将 WT-1 工作区客户端接到后端路由，核对两个状态与六个内容块。dev 前端的两个聊天浏览器用例使用模拟响应通过。未调用真实模型和内容平台。
