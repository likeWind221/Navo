import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Badge, Button, Card, IconButton, Input, Select, Skeleton, Tooltip } from "../../src/ui/index.js";

describe("Button", () => {
  it("默认为 primary/md，并且不是隐式提交按钮", () => {
    const markup = renderToStaticMarkup(<Button>保存</Button>);
    expect(markup).toContain('data-variant="primary"');
    expect(markup).toContain('data-size="md"');
    expect(markup).toContain('type="button"');
  });

  it("变体与尺寸互相独立", () => {
    const markup = renderToStaticMarkup(<Button variant="outline" size="xs">取消</Button>);
    expect(markup).toContain('data-variant="outline"');
    expect(markup).toContain('data-size="xs"');
  });

  it("loading 同时给出 disabled 与 aria-busy", () => {
    const markup = renderToStaticMarkup(<Button loading>搜索</Button>);
    expect(markup).toContain('aria-busy="true"');
    expect(markup).toContain("disabled");
    expect(markup).not.toContain('aria-busy="false"');
  });

  it("block 与 icon 通过属性表达，不额外引入类名分叉", () => {
    const markup = renderToStaticMarkup(<Button block icon={<svg data-test="dot" />}>下一步</Button>);
    expect(markup).toContain('data-block="true"');
    expect(markup).toContain('data-test="dot"');
  });

  it("submit 类型可以显式恢复", () => {
    expect(renderToStaticMarkup(<Button type="submit">提交</Button>)).toContain('type="submit"');
  });
});

describe("IconButton", () => {
  it("把 label 落到 aria-label，保证图标按钮有可读名称", () => {
    const markup = renderToStaticMarkup(<IconButton label="关闭预览" icon={<svg />} />);
    expect(markup).toContain('aria-label="关闭预览"');
  });
});

describe("Input 与 Select", () => {
  it("Input 的 bare 变体供自绘容器使用", () => {
    const markup = renderToStaticMarkup(<Input variant="bare" size="lg" placeholder="搜索" />);
    expect(markup).toContain('data-variant="bare"');
    expect(markup).toContain('data-size="lg"');
    expect(markup).toContain('placeholder="搜索"');
  });

  it("Select 保留原生 select 并把名称交给 label", () => {
    const markup = renderToStaticMarkup(<Select
      label="排序"
      value="newest"
      options={[{ value: "newest", label: "最新" }, { value: "oldest", label: "最早" }]}
      onValueChange={() => undefined}
    />);
    expect(markup).toContain('aria-label="排序"');
    expect(markup).toContain("<select");
    expect(markup).toContain("最新");
    expect(markup).toContain("最早");
  });
});

describe("Card 与 Badge", () => {
  it("Card 可以换成语义标签，避免多套一层", () => {
    const markup = renderToStaticMarkup(<Card as="article" interactive>内容</Card>);
    expect(markup.startsWith("<article")).toBe(true);
    expect(markup).toContain('data-interactive="true"');
  });

  it("Badge 默认走 secondary/sm", () => {
    const markup = renderToStaticMarkup(<Badge>示例</Badge>);
    expect(markup).toContain('data-variant="secondary"');
    expect(markup).toContain('data-size="sm"');
  });
});

describe("Skeleton 与 Tooltip", () => {
  it("多行 Skeleton 给最后一行留短宽度，并对读屏器隐藏", () => {
    const markup = renderToStaticMarkup(<Skeleton shape="text" lines={3} />);
    expect(markup).toContain('aria-hidden="true"');
    expect(markup.match(/data-shape="text"/gu)?.length).toBe(3);
    expect(markup).toContain("64%");
  });

  it("Tooltip 只是装饰，气泡不进无障碍树", () => {
    const markup = renderToStaticMarkup(<Tooltip label="清空搜索"><button type="button" aria-label="清空搜索">x</button></Tooltip>);
    expect(markup).toContain('aria-label="清空搜索"');
    expect(markup).toContain("清空搜索</span>");
    expect(markup.match(/aria-hidden="true"/gu)?.length).toBe(1);
  });
});
