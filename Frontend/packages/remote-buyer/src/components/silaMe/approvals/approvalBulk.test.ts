import assert from "node:assert/strict";
import { allSelected, bulkSummary, runBulk, toggleId } from "./approvalBulk";

const run = async () => {
  const calls: string[] = [];
  const result = await runBulk(["a", "b", "c"], async (id) => {
    calls.push(id);
    if (id === "b") throw new Error("Not your level.");
  });
  assert.deepEqual(calls, ["a", "b", "c"], "every id runs in order, a failure does not stop the rest");
  assert.deepEqual(result.succeeded, ["a", "c"]);
  assert.deepEqual(result.failed, [{ id: "b", message: "Not your level." }]);
  assert.equal(bulkSummary(result, "approved"), "2 approved, 1 failed");
  assert.equal(bulkSummary({ succeeded: ["a"], failed: [] }, "rejected"), "1 rejected");

  const one = toggleId(new Set(), "a");
  assert.ok(one.has("a"));
  assert.ok(!toggleId(one, "a").has("a"));
  assert.ok(allSelected(new Set(["a", "b"]), ["a", "b"]));
  assert.ok(!allSelected(new Set(["a"]), ["a", "b"]));
  assert.ok(!allSelected(new Set(), []), "an empty page is never all selected");
  console.log("approvalBulk: ok");
};

run();
