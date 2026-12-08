import type { AssistantContentBlock } from "../conversation.js";
import { Icon } from "../../../ui/Icon.js";
import { Markdown } from "../Markdown.js";
import styles from "../../style.module.css";

export function ReasoningBlock({ block, streaming }: {
  readonly block: Extract<AssistantContentBlock, { readonly kind: "reasoning" }>;
  readonly streaming: boolean;
}): React.JSX.Element {
  return (
    <section className={styles.reasoningBlock} aria-label="思考过程">
      <div className={styles.reasoningHeading}>
        <span className={styles.activityIcon} data-icon="brain"><Icon name="brain" active={streaming} /></span>
        <span className={styles.reasoningLabel} data-active={streaming}>{streaming ? "思考中" : "思考过程"}</span>
      </div>
      <div className={styles.reasoningText}>
        <Markdown text={block.text} streaming={streaming} />
        {streaming && <span className={styles.streamCursor} aria-hidden="true" />}
      </div>
    </section>
  );
}
