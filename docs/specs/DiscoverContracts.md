# Discover 公共数据契约 v1

[产品决策](../PRD.md) · [开发待办](../Plan.md) · [离线示例](DiscoverExamples.md)

这是第一批分支的目标数据结构。现有来源 HTTP 接口保持兼容，以下 TypeScript 描述交换数据，数据库、内部类和页面布局由各分支决定。跨端改动由主控统一更新本页与示例。

## 1. 内容与标识

内容标识由来源响应的 `sourceId` 与[来源条目](../../Backend/sources/contract.ts)的 `id` 组成；WT-1 保留现有[页面字段](../../Frontend/src/api/sources.ts)，WT-3、4、5 通过同一对标识关联内容。

```ts
export type ContentId = { sourceId: string; id: string }
export type Content = ContentId & {
  title: string
  url: string
  fetchedAt: string
  completeness: "summary" | "detail"
  author?: { id?: string; name: string; avatarUrl?: string }
  cover?: string
  publishedAt?: string
  description?: string
  tags?: string[]
  stats?: Partial<Record<"likes" | "collections" | "comments" | "shares", number>>
} & (
  | { type: "post"; images?: string[] }
  | { type: "video"; videoUrl?: string; durationSeconds?: number }
  | { type: "unknown" }
)
```

- 使用来源注册名和平台原始字符串 ID 联合去重。链接、标题、内容类型变化都不改变身份。不同平台的同名 ID 分开保存。
- 来源响应提供 sourceId 和 fetchedAt。小红书 note 映射为 post，video 保持 video，unknown 暂存并等待详情补全。详情级别表示已读取详情，缺少正文或视频地址时不编造。后来的摘要不能抹掉已取得的详情字段。
- 链接保留可回到原文的地址。来源会话、授权令牌和签名参数留在本机连接器，禁止写入同步数据。Article、Paper、个人 Note 后续独立扩展。
- 评分属于本次搜索，收藏属于用户，向量属于云端知识处理。三者均不写回 Content。

## 2. 搜索与评分

WT-3 负责生成结果，WT-5 用相同候选、配置和原序回放。普通搜索保持来源顺序。智能模式先按内容标识去重，再过滤确定违反硬性条件的候选。证据不足时在理由中注明待核实。

```ts
export type SearchRequest = {
  searchId: string
  query: string
  sourceIds: string[]
  mode: "normal" | "smart"
}
export type Dimension = "relevance" | "quality" | "credibility" | "freshness" | "engagement"
export type Weights = Record<Dimension, number>
export type Candidate = { content: Content; sourceRank: number; rank: number }
export type SearchResponse = { searchId: string } & (
  | { mode: "normal"; fallback?: "model_unavailable"; results: Candidate[] }
  | { mode: "smart"; weights: Weights; results: (Candidate & {
        scores: Record<Dimension, number | null>
        finalScore: number
        reason: string
      })[] }
)
```

| 维度 | 初始权重 | 依据 |
| --- | ---: | --- |
| relevance | 40 | 与本次目标、具体偏好的匹配程度 |
| quality | 30 | 信息密度、完整性、原创性与参考价值 |
| credibility | 15 | 实住细节、证据与推广迹象 |
| freshness | 10 | 时间对当前问题的影响 |
| engagement | 5 | 同来源可比较的点赞、收藏和评论表现 |

每项 0–100 分，缺证据用 null，零分参与计算。权重非负、合计 100，随结果保存。综合分为有效项的加权和除以有效权重之和，四舍五入到小数点后两位。有效权重为零时该候选不参与智能排名。按综合分降序，同分按原序。原序和展示位从 1 起算，首版仅一个来源。理由指向原帖证据。Preference 等 WT-7 接入，首版不计分。

普通与智能请求通过 searchId 关联实际返回模式。模型不可用且有普通结果时明确标记降级，WT-5 单列降级样本。无命中返回空数组，来源失败应返回错误。

## 3. 用户行为与当前状态

WT-4 记录历史并维护可直接读取的状态。WT-5 首版使用离线样例，WT-7 后续才使用真实反馈学习。

```ts
export type Owner = { kind: "guest"; guestId: string } | { kind: "account"; userId: string }
export type UserEvent = {
  eventId: string
  owner: Owner
  contentId: ContentId
  action: "view" | "favorite" | "unfavorite" | "not_interested"
  context: { scene: "search"; query: string; searchId: string; rank: number }
         | { scene: "feed" | "favorites"; rank?: number }
  createdAt: string
}
export type UserState = {
  owner: Owner
  contentId: ContentId
  favorite: boolean
  notInterested: boolean
  lastViewedAt?: string
  revision: number
}
```

打开详情记一次 view。按 owner 和 contentId 隔离，初始两个标志均为 false。收藏与取消仅修改 favorite，取消不代表负反馈。不感兴趣只置位 notInterested。事件与状态在本地一起提交，重试复用 eventId，重复投递只生效一次。revision 从 0 开始，按该条状态递增。搜索词随行为上下文保存，提示用户同步范围时须明确说明。

## 4. 访客归属与同步

Web 和 Electron 通过 Cloud 的 GET /navo/v1/me 恢复账号。业务接口从已验证会话解析 userId，客户端传入的目标账号只用于核对。401 最多续期重试一次，403 不重试。Host 通过 Cloud 的 POST /navo/v1/account/link 和本机 POST /navo/v1/identity 完成短期关联。关联不会转移访客记录，旧 navo-local 会话仍归访客。详见[账号接口](../../Cloud/README.md)。

下方 GuestChoice 与 SyncChange 是 WT-4 联调目标，当前版本未开放访客导入。

WT-8 提供已验证的身份、登录提示与设置入口，WT-4 管理本机归属、待传队列和同步。来源平台登录不会触发 Navo 账号同步。

```ts
export type GuestChoice = {
  guestId: string
  targetUserId: string
  snapshotId: string
  favoriteCount: number
  eventCount: number
  choice: "later" | "confirm"
}
export type SyncChange = {
  operationId: string
  userId: string
  event: UserEvent & { owner: { kind: "account"; userId: string } }
  baseRevision: number
  status: "pending" | "synced" | "failed"
}
```

1. 登录成功进入账号空间。有未绑定数据时展示目标账号、当前收藏数、行为条数及包含的搜索上下文。默认「暂不同步」，关闭等同拒绝。访客数据留在本机，可从设置重新选择。没有数据不提示。
2. 点「同步到当前账号」才认领。再次核对活动账号和提示时的访客快照，发生变化则废弃选择并重新确认。仅在本机原子转移该快照的归属并登记待传操作。保留事件 ID，已绑定数据从访客空间移出，失败也只在原账号重试。GuestChoice 只在本机使用。
3. 账号内新增变更自动增量同步。云端以认证会话为准，校验 userId 与事件归属一致。按账号和 operationId 去重，按 baseRevision 检查并发。冲突先读回远端状态再协调，禁止旧状态覆盖新状态。导入历史按事件去重，已存在的账号状态优先，历史事件不得重新触发已取消的收藏。
4. 退出保留账号本地数据，暂停其队列并返回访客空间。切换账号清空上个账号的界面状态，丢弃过期响应。重新登录原账号才恢复其队列。
5. 浏览及负反馈仅同步事件。只有当前仍收藏的内容才上传正文。WT-6 按账号、内容和版本处理知识任务，取消后删除派生数据，过期任务不能重建。发现页不保存离线浏览缓存与搜索历史。

## 5. 交换边界与兼容

```ts
export type Envelope<T> = { version: 1; data: T }
export type Failure = { version: 1; error:
  "invalid_data" | "unsupported_version" | "source_unavailable" |
  "unauthorized" | "owner_mismatch" | "conflict" | "cancelled" }
```

新增交换消息用 Envelope 包装，失败用 Failure。现有来源接口由适配层转换，原接口错误码保留供连接器处理。接收端在运行时检查版本、必填项、联合类型、非空标识与查询、非空来源列表、UTC ISO 8601 时间、非负整数计数与版本、正整数排名、分数及权重。无效数据拒绝写入。v1 可增加可选字段，读取时忽略未知字段，写出按白名单过滤。破坏性变化升级版本，未知版本拒绝处理。

搜索取消向下传递 AbortSignal，忽略迟到结果。同步取消只中断传输，保留已提交的本地操作，恢复时复用操作标识。身份失效暂停同步，归属不符拒绝写入。取消收藏是独立业务事件。
