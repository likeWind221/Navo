import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";
import type { FeedEntryV1, FeedSnapshotV1, FeedSourceV1 } from "../../src/api/feed.js";

// 浏览器预览专用的假数据层：只在 `pnpm dev:web` 的 Vite 开发服务器中挂载 /api/v1，
// 不进入 Electron 运行时，也不进入生产构建。

const xiaohongshu: FeedSourceV1 = {
  id: "xiaohongshu",
  name: "小红书",
  mode: "example",
  authorization: "not-connected",
};

const entries: readonly FeedEntryV1[] = [
  {
    id: "ex-001",
    title: "用三个文件夹搭起不会失控的 Obsidian 知识库",
    summary: "收集箱、领域、资料三层就够用。重点是每周固定清空收集箱，让写下来的东西一定会被再次看到，而不是沉进目录深处。",
    author: "阿岚的笔记",
    date: "2026-02-11",
    topic: "知识管理",
    exampleCover: 0,
    originalUrl: "https://www.xiaohongshu.com/explore/example-001",
  },
  {
    id: "ex-002",
    title: "AI 剪辑工作流：从 3 小时到 40 分钟的实测记录",
    summary: "先做粗剪字幕转写，再让模型按语义切分场景，最后统一调色。附上我踩过的六个坑和每一步的时间开销。",
    author: "野原剪辑室",
    date: "2026-02-09",
    topic: "视频创作",
    exampleCover: 1,
  },
  {
    id: "ex-003",
    title: "把重复工作写成自动化脚本后，我每天多出两小时",
    summary: "从最烦的三件事开始：日报汇总、素材重命名、跨平台发布。不需要学完整门语言，会调用命令行就能起步。",
    author: "效率杂货铺",
    date: "2026-02-07",
    topic: "工作流",
    exampleCover: 2,
  },
  {
    id: "ex-004",
    title: "手机也能拍出干净画面的四个小动作",
    summary: "擦镜头、找单一光源、锁定曝光、退后一步用长焦。这四步比任何滤镜都更能提升画面的完成度。",
    author: "光比研究所",
    date: "2026-02-05",
    topic: "视频创作",
    exampleCover: 3,
  },
  {
    id: "ex-005",
    title: "笔记不是收藏夹：我的二次加工模板",
    summary: "每条笔记末尾固定写三句：这条解决了什么、我还缺什么、下次可以怎么用。半年后回看，命中率高得让人意外。",
    author: "慢一点的整理术",
    date: "2026-02-02",
    topic: "知识管理",
    exampleCover: 4,
  },
  {
    id: "ex-006",
    title: "一个人做内容，怎么排一周的节奏",
    summary: "周一选题、周二到周三分批拍摄、周四集中剪、周五做分发。把同类动作攒在一起，切换成本会低很多。",
    author: "独立创作者日志",
    date: "2026-01-30",
    topic: "工作流",
    exampleCover: 5,
  },
  {
    id: "ex-007",
    title: "素材库命名规范，救了我三年的项目",
    summary: "日期_项目_场景_版本，四段命名加上固定目录深度，让半年后的自己还能一眼找到那条 B-roll。",
    author: "野原剪辑室",
    date: "2026-01-27",
    topic: "视频创作",
    exampleCover: 0,
  },
  {
    id: "ex-008",
    title: "从待办清单换成时间块之后，计划终于可信了",
    summary: "清单只记录要做什么，时间块逼我承认一天只有那么几个小时。把预估时长写下来，是最有效的自我校准。",
    author: "效率杂货铺",
    date: "2026-01-24",
    topic: "工作流",
    exampleCover: 1,
  },
  {
    id: "ex-009",
    title: "读一本书产出一张主题地图的做法",
    summary: "读完先不摘抄，用一句话写下这本书要回答的问题，再把它和其它书对齐到同一张图上，重复的观点会自己浮出来。",
    author: "慢一点的整理术",
    date: "2026-01-20",
    topic: "知识管理",
    exampleCover: 2,
  },
  {
    id: "ex-010",
    title: "口播写不顺，多半是开头写了太多背景",
    summary: "第一句直接抛结论，把来龙去脉留到第二段。观众愿不愿意看完，前八秒基本就决定了。",
    author: "光比研究所",
    date: "2026-01-16",
    topic: "视频创作",
    exampleCover: 3,
  },
  {
    id: "ex-011",
    title: "每周回顾的六个问题，二十分钟走完",
    summary: "这周什么让我有能量、什么在漏时间、哪个决定需要重做、哪些事该删掉、下周只保留一件重要的事、还有谁需要回消息。",
    author: "阿岚的笔记",
    date: "2026-01-12",
    topic: "工作流",
    exampleCover: 4,
  },
  {
    id: "ex-012",
    title: "把旧笔记重新读一遍，比写新笔记更值",
    summary: "我给自己设了个规则：每写三条新笔记，必须回看一条旧的。跨时间的连接，往往比当下的灵感更结实。",
    author: "独立创作者日志",
    date: "2026-01-08",
    topic: "知识管理",
    exampleCover: 5,
  },
];

const cached: readonly FeedEntryV1[] = entries.filter(entry => entry.exampleCover === 0 || entry.exampleCover === 3);

function search(keyword: string): readonly FeedEntryV1[] {
  const query = keyword.trim().toLowerCase();
  if (query === "") return entries;
  return entries.filter(entry =>
    [entry.title, entry.summary, entry.topic, entry.author].some(field => field.toLowerCase().includes(query)));
}

export function mockFeedApi(): Plugin {
  return {
    name: "navo-mock-feed-api",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/api/v1", (request, response) => {
        void handle(request, response).catch(() => send(response, 500, {
          code: "internal",
          message: "示例数据服务出错。",
        }));
      });
      server.config.logger.info("[mock] /api/v1 由本地示例数据提供（无需 Host）。");
    },
  };
}

async function handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
  // 中间件挂载在 /api/v1 上，req.url 只剩后续路径。
  const path = new URL(request.url ?? "/", "http://localhost").pathname;

  if (path === "/feed/cache" && request.method === "GET") {
    send(response, 200, snapshot(cached));
    return;
  }

  if (path === "/feed/search" && request.method === "POST") {
    const body = await readJson(request);
    const keyword = typeof body === "object" && body !== null && "keyword" in body && typeof body.keyword === "string"
      ? body.keyword : "";
    await delay(220);
    send(response, 200, snapshot(search(keyword)));
    return;
  }

  send(response, 404, { code: "not-found", message: `示例数据未覆盖该接口：${request.method} ${path}` });
}

function snapshot(entries: readonly FeedEntryV1[]): FeedSnapshotV1 {
  return { source: xiaohongshu, entries };
}

function send(response: ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
  });
  response.end(body);
}

async function readJson(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  const text = Buffer.concat(chunks).toString("utf8");
  if (text === "") return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
