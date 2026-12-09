import type { FeedEntryV1 } from "../../shared/http/feed.js";
import { FeedService, type ContentSourceConnector } from "./index.js";

const entries: readonly FeedEntryV1[] = [
  {
    id: "workflow",
    title: "把零散的 AI 工具，串成一条日常工作流",
    summary: "从收集灵感到整理资料，再到交付初稿。记录一套每天都在用的轻量工作流。",
    author: "林间笔记",
    date: "2026-12-06",
    topic: "AI 工作流",
    exampleCover: 0,
  },
  {
    id: "editing",
    title: "实测 3 款 AI 视频工具，剪片快了多少？",
    summary: "用同一段素材对比字幕、粗剪和导出。哪些环节省了时间，哪些还得手动做。",
    author: "阿森的剪辑室",
    date: "2026-12-05",
    topic: "视频创作",
    exampleCover: 1,
  },
  {
    id: "notes",
    title: "一份能坚持用下去的 AI 阅读笔记模板",
    summary: "只保留三个问题：文章说了什么、我同意什么、还有什么值得追。附一次完整的整理过程。",
    author: "慢慢读",
    date: "2026-12-04",
    topic: "知识管理",
    exampleCover: 2,
  },
  {
    id: "writing",
    title: "从选题到初稿，我怎么用 AI 辅助写作",
    summary: "用真实的写作任务演示素材归纳、列提纲和修改初稿，也记录了几次交给工具之后返工的经历。",
    author: "白纸编辑部",
    date: "2026-12-03",
    topic: "写作",
    exampleCover: 3,
  },
  {
    id: "photo",
    title: "给相机照片做减法，试了两种 AI 修图方式",
    summary: "拿窗边、街头和室内三组原片做对比，看看自然感和处理速度之间怎么取舍。",
    author: "散步取景框",
    date: "2026-12-02",
    topic: "视觉创作",
    exampleCover: 4,
  },
  {
    id: "library",
    title: "我的个人知识库，这次从找得到开始",
    summary: "从几十条散落的收藏开始，试着给资料留下出处和一句自己的理解。",
    author: "周末书架",
    date: "2026-12-01",
    topic: "知识管理",
    exampleCover: 5,
  },
];

export function createExampleFeed(): FeedService {
  const connector: ContentSourceConnector = {
    source: () => ({ id: "xiaohongshu", name: "小红书", mode: "example", authorization: "not-connected" }),
    async search(keyword, signal) {
      signal.throwIfAborted();
      const words = keyword.toLowerCase().split(/\s+/u);
      return entries.filter(entry => {
        const text = [entry.title, entry.summary, entry.topic, entry.author].join(" ").toLowerCase();
        return words.every(word => text.includes(word));
      });
    },
  };
  const cachedIds = new Set(["workflow", "notes", "library"]);
  return new FeedService(connector, entries.filter(entry => cachedIds.has(entry.id)));
}
