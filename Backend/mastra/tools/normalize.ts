import { createTool } from "@mastra/core/tools";
import { z } from "zod";

export const normalize = createTool({
  id: "normalize",
  description: "Trim a search keyword and collapse runs of whitespace to a single space.",
  inputSchema: z.object({ keyword: z.string().trim().min(1) }),
  outputSchema: z.object({ keyword: z.string().min(1) }),
  execute: async ({ keyword }) => ({ keyword: keyword.replace(/\s+/g, " ") }),
});
