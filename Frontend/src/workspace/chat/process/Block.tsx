import type { AssistantContentBlock } from "../conversation.js";
import { ReasoningBlock } from "./Reasoning.js";
import { ToolBlock } from "./Invocation.js";
import { Markdown } from "../Markdown.js";
import styles from "../../style.module.css";

export function AssistantBlock({ block, live }: {
  readonly block: AssistantContentBlock;
  readonly live: boolean;
}): React.JSX.Element | null {
  const streaming = live && block.status === "streaming";
  if (block.kind === "text") {
    if (block.text.length === 0 && block.status === "completed") return null;
    return (
      <div className={styles.textBlock}>
        <Markdown text={block.text} streaming={streaming} />
        {streaming && <span className={styles.streamCursor} aria-hidden="true" />}
      </div>
    );
  }
  if (block.kind === "reasoning") return <ReasoningBlock block={block} streaming={streaming} />;
  return <ToolBlock block={block} />;
}
