# Navo Discover 开发待办

[Navo Discover PRD（Obsidian）](obsidian://open?vault=%E7%9F%A5%E8%AF%86%E5%BA%93&file=%E9%A1%B9%E7%9B%AE%E5%BC%80%E5%8F%91%2FNavo%20Discover%20%E4%BA%A7%E5%93%81%E9%9C%80%E6%B1%82%E6%96%87%E6%A1%A3%EF%BC%88PRD%EF%BC%89) · [Research Workspace 旧计划](https://github.com/likeWind221/Navo/blob/fe963f423590236d86b3dafe2d579691b3aed73b/docs/Plan.md)

下一项为 F1.1。每轮只细化当前功能，下一项先列目标。可选收藏同步在首期 Feed 验收后再规划。

## F1 Discover Feed

- [ ] F1.1 内容源连接器（Source Connectors）
  - [ ] [本地后端] 接入首个内容源 arXiv，按指定条件主动查询论文，并记录最近一次采集时间和结果。
  - [ ] [本地后端] 将查询结果保存为统一条目，包含标题、来源、内容类型、原始链接和来源提供的元数据。重复采集同一条目只保留一份。离线或查询失败时仍可读取已缓存条目，恢复后可重试。
  - [ ] [Web前端] 提供 arXiv 查询入口，支持发起查询、查看采集状态，以及浏览统一条目和打开原始链接。在 Web 和 Electron 验证查询失败后仍可浏览缓存。
- [ ] F1.2 兴趣设置与个性化 Feed。用户可设置关注和排除的主题，Discover 根据兴趣从可查询的来源获取候选内容，并展示带推荐理由的排序结果。（依赖 F1.1）
