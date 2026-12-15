# Discover v1 离线示例

搭配[公共契约](DiscoverContracts.md)使用。将两页的 TypeScript 代码块按顺序放入同一文件即可类型检查。以下均为虚构数据，不请求真实平台。

```ts
const contentId = { sourceId: "xiaohongshu", id: "p1" }
const post: Content = {
  ...contentId, type: "post", title: "杭州双人房实住",
  description: "周六每晚 480 元，临街能听到车声。",
  url: "https://example.org/p1", fetchedAt: "2026-12-12T08:00:00Z",
  completeness: "detail", images: ["https://example.org/room.jpg"]
}
const video: Content = {
  sourceId: "xiaohongshu", id: "v2", type: "video",
  title: "杭州 450 元民宿看房视频", url: "https://example.org/v2",
  fetchedAt: post.fetchedAt, completeness: "summary", durationSeconds: 42
}
const request: Envelope<SearchRequest> = { version: 1, data: {
  searchId: "s1", query: "杭州每晚不超过500元的双人民宿",
  mode: "smart", sourceIds: ["xiaohongshu"]
} }
const normal: SearchResponse = {
  searchId: "s1", mode: "normal", fallback: "model_unavailable",
  results: [{ content: video, sourceRank: 1, rank: 1 }, { content: post, sourceRank: 2, rank: 2 }]
}
const smart: SearchResponse = {
  searchId: "s1", mode: "smart",
  weights: { relevance: 40, quality: 30, credibility: 15, freshness: 10, engagement: 5 },
  results: [
    { content: post, sourceRank: 2, rank: 1,
      scores: { relevance: 95, quality: 90, credibility: 80, freshness: null, engagement: null },
      finalScore: 90.59, reason: "双人房周六实住 480 元，作者还说明了临街噪声。当前价格待核实。" },
    { content: video, sourceRank: 1, rank: 2,
      scores: { relevance: 80, quality: 60, credibility: null, freshness: null, engagement: null },
      finalScore: 71.43, reason: "标题写明杭州民宿 450 元，房型和入住日期待核实。" }
  ]
}
const guest = { kind: "guest", guestId: "local-1" } as const
const account = { kind: "account", userId: "A" } as const
const saved: UserEvent = {
  eventId: "e1", owner: guest, contentId, action: "favorite",
  context: { scene: "search", query: request.data.query, searchId: "s1", rank: 1 },
  createdAt: "2026-12-12T08:01:00Z"
}
const state: UserState = {
  owner: guest, contentId, favorite: true, notInterested: false, revision: 1
}
const later: GuestChoice = {
  guestId: guest.guestId, targetUserId: account.userId, snapshotId: "batch1",
  favoriteCount: 1, eventCount: 1, choice: "later"
}
const confirmed: GuestChoice = { ...later, choice: "confirm" }
const pending: SyncChange = {
  operationId: "op1", userId: account.userId, event: { ...saved, owner: account },
  baseRevision: 0, status: "pending"
}
const removed: UserEvent = {
  ...pending.event, eventId: "e2", action: "unfavorite",
  context: { scene: "favorites" }, createdAt: "2026-12-12T08:05:00Z"
}
const afterRemoval: UserState = { ...state, owner: account, favorite: false, revision: 2 }
```

## 独立验收

| 分支 | 操作 | 期望 |
| --- | --- | --- |
| WT-1 | 以现有页面模型展示 post 和 video | 缺少头像、封面或互动数时仍可读，不显示虚构统计 |
| 内容契约 | 详情后收到同 ID 摘要，再收到其他平台同 ID | 保留详情，共两条记录 |
| WT-3、5 | 分别回放 normal 和 smart | 降级保持原序。智能结果第一条为 7700 ÷ 85，第二条为 5000 ÷ 70。另加明确每晚 800 元的候选，智能模式排除它 |
| WT-8 | 访客有 navo-local 历史，登录 A 后切到 B 再退出 | A、B 均看不到访客历史，退出后访客可继续查看原记录 |
| WT-4、8 | 首次登录 A 选择 later 或关闭，退出后登录 B | 两个账号均无该访客记录，访客数据仍可见，未创建上传任务 |
| WT-4、8 | 在 A 的设置确认同一快照，上传失败后切到 B | 仅 A 有 pending，B 无权认领。回到 A 重试 op1 两次只产生一份记录 |
| WT-4、8 | A 的确认框打开时切到 B，再提交旧确认 | 拒绝旧确认，访客数据仍未绑定 |
| WT-4、6 | A 同步成功再取消，旧上传或解析回调晚到 | 两条事件保留，状态为 afterRemoval，知识索引不得恢复 |
