import type { ExtraProps } from "react-markdown";
import type { ChatPart } from "../api/chat";

export type Post = Extract<ChatPart, { type: "post" }>;
type Element = NonNullable<ExtraProps["node"]>;
type Child = Element["children"][number];

export function referenceNodes(refs: Post[], posts: Map<string, Post>) {
  const nodes = new Map<Element, Post>();
  const pattern = /\uE000(\d+)\uE001|\b(P[1-9]\d{0,14})\b/gu;

  function fallback(value: string, index: number, ref: string) {
    const before = value.slice(Math.max(0, index - 16), index).trimEnd();
    const after = value.slice(index + ref.length, index + ref.length + 16).trimStart();
    const subject = !before || /(?:[，。；、]|只有|对比|相比|推荐|那是|来自)$/u.test(before);
    const predicate = /^(是|更|把|继续|强在|有[：:]|提到|建议|推荐|侧重|主打|安排|偏向|则|[：:])/u.test(after);
    const detail = /^的(路线|行程|攻略|作者|景点|票价|建议|时间|内容)/u.test(after);
    if ((subject && (predicate || !after || /^[）。]/u.test(after))) || (detail && (subject || /[拿用按看]$/u.test(before)))) {
      return posts.get(ref);
    }
    return undefined;
  }

  function split(value: string, protectedText: boolean): Child[] {
    const result: Child[] = [];
    let offset = 0;
    for (const match of value.matchAll(pattern)) {
      const post = match[2] ? !protectedText && fallback(value, match.index, match[2]) : refs[Number(match[1])];
      if (!post) continue;
      const start = match.index;
      if (start > offset) result.push({ type: "text", value: value.slice(offset, start) });
      const inline = match[2] || post.display === "inline";
      const node: Element = { type: "element", tagName: inline ? "span" : "div", properties: {}, children: [] };
      nodes.set(node, post);
      result.push(node);
      offset = match.index + match[0].length;
    }
    if (offset < value.length) result.push({ type: "text", value: value.slice(offset) });
    return result;
  }

  function visit(child: Child, protectedText = false): Child[] {
    if (child.type === "text") return split(child.value, protectedText);
    if (child.type !== "element") return [child];
    const tag = child.tagName;
    const skip = protectedText || ["a", "code", "pre", "math"].includes(tag);
    const children = child.children.flatMap(item => visit(item, skip));
    if (!["p", "strong", "em", "del", "a", "h1", "h2", "h3", "h4", "h5", "h6"].includes(tag)) {
      child.children = children;
      return [child];
    }
    const result: Child[] = [];
    let group: Child[] = [];
    for (const item of children) {
      if (item.type === "element" && nodes.has(item) && (item.tagName === "div" || tag === "a")) {
        if (group.length) result.push({ ...child, children: group });
        result.push(item);
        group = [];
      } else group.push(item);
    }
    if (group.length) result.push({ ...child, children: group });
    return result;
  }

  function plugin() {
    return (tree: { children: Child[] }) => {
      tree.children = tree.children.flatMap(child => visit(child));
    };
  }
  return { nodes, plugin };
}
