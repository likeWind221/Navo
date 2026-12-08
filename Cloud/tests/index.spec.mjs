import assert from "node:assert/strict";
import test from "node:test";

test("Cloud module loads without cloud services or configuration", async () => {
  const entry = await import("../src/index.ts");
  assert.deepEqual(Object.keys(entry), []);
});
