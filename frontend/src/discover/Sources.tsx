import { useState } from "react";
import { Layers, Leaf } from "lucide-react";
import { Badge } from "@/ui/shadcn/badge";
import { Button } from "@/ui/shadcn/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/ui/shadcn/collapsible";
import { source } from "./examples";
import styles from "./style.module.css";

export function Sources({ onSelect }: { onSelect: () => void }): React.JSX.Element {
  const [expanded, setExpanded] = useState(() => !window.matchMedia("(max-width: 670px)").matches);

  return <aside className={styles.sidebar} aria-label="内容导航">
    <Collapsible open={expanded} onOpenChange={setExpanded} className="flex h-full">
      <div className={styles.rail}>
        <Badge className="size-8 rounded-[10px] p-0" aria-label="觅知"><Leaf className="size-4" aria-hidden="true" /></Badge>
        <CollapsibleTrigger asChild>
          <Button variant="ghost" size="sm" className="h-auto w-full flex-col gap-1 px-0 py-1.5 text-[10px] text-muted-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground">
            <Layers className="size-5" aria-hidden="true" />内容源
          </Button>
        </CollapsibleTrigger>
      </div>
      <CollapsibleContent className={styles.sources}>
        <nav aria-label="内容源列表">
          <p className="mt-0 mb-2 px-2 text-xs font-medium text-muted-foreground">内容源</p>
          <Button type="button" variant="secondary" aria-current="page" className="w-full justify-start gap-2 rounded-lg px-2.5" onClick={onSelect}>
            <Badge variant="outline" className="size-5 rounded-sm bg-background p-0 text-[10px] text-primary" aria-hidden="true">书</Badge>{source.name}
          </Button>
        </nav>
      </CollapsibleContent>
    </Collapsible>
  </aside>;
}
