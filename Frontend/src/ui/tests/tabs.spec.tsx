import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Tabs, TabsContent, TabsList, TabsTrigger, nextTabIndex } from "../Tabs.js";

function markupFor(value: string): string {
  return renderToStaticMarkup(
    <Tabs value={value} onValueChange={() => undefined}>
      <TabsList label="浏览范围">
        <TabsTrigger value="results">搜索结果</TabsTrigger>
        <TabsTrigger value="cache">本地缓存</TabsTrigger>
      </TabsList>
      <TabsContent value="results">结果面板</TabsContent>
      <TabsContent value="cache">缓存面板</TabsContent>
    </Tabs>,
  );
}

describe("Tabs", () => {
  it("只给当前 tab 打 aria-selected 与 tabindex=0", () => {
    const markup = markupFor("cache");
    expect(markup).toContain('aria-selected="true"');
    expect(markup).toContain('aria-selected="false"');
    expect(markup).toContain('tabindex="-1"');
  });

  it("tab 与面板的 id 互相指认", () => {
    const markup = markupFor("results");
    const controls = /aria-controls="([^"]+)"/u.exec(markup)?.[1];
    const labelledBy = /aria-labelledby="([^"]+)"/u.exec(markup)?.[1];
    expect(controls).toBeDefined();
    expect(labelledBy).toBeDefined();
    expect(markup).toContain(`id="${controls}"`);
    expect(markup).toContain(`id="${labelledBy}"`);
  });

  it("非当前面板不渲染，避免隐藏内容仍在无障碍树里", () => {
    const markup = markupFor("results");
    expect(markup).toContain("结果面板");
    expect(markup).not.toContain("缓存面板");
  });

  it("列表带 aria-label，供读屏器说明这组 tab 的用途", () => {
    expect(markupFor("results")).toContain('aria-label="浏览范围"');
  });
});

describe("nextTabIndex", () => {
  it("左右方向键在两端回绕", () => {
    expect(nextTabIndex(0, "ArrowRight", 2)).toBe(1);
    expect(nextTabIndex(1, "ArrowRight", 2)).toBe(0);
    expect(nextTabIndex(0, "ArrowLeft", 2)).toBe(1);
    expect(nextTabIndex(1, "ArrowLeft", 2)).toBe(0);
  });

  it("Home / End 直达两端", () => {
    expect(nextTabIndex(1, "Home", 3)).toBe(0);
    expect(nextTabIndex(0, "End", 3)).toBe(2);
  });

  it("当前没有选中项时，方向键从第一个开始", () => {
    expect(nextTabIndex(-1, "ArrowRight", 3)).toBe(0);
  });

  it("不处理的按键与空列表返回 null", () => {
    expect(nextTabIndex(0, "Tab", 3)).toBeNull();
    expect(nextTabIndex(0, "Enter", 3)).toBeNull();
    expect(nextTabIndex(0, "ArrowRight", 0)).toBeNull();
  });
});
