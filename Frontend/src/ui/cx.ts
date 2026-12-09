export function cx(...parts: readonly (string | false | null | undefined)[]): string {
  return parts.filter(part => part !== undefined && part !== null && part !== false && part !== "").join(" ");
}
