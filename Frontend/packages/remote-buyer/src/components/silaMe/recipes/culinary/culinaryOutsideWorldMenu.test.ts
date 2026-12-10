/**
 * Option 2 · Outside World SILA recommendations + Create Recipe guards.
 * Run: npx --yes tsx src/components/silaMe/recipes/culinary/culinaryOutsideWorldMenu.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildOutsideWorldBankLines,
  emptyOutsideWorldResult,
  needsOutsideWorldRepair,
  sanitizeOutsideWorldResult,
} from "./culinaryOutsideWorldMenu";

const dir = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(dir, rel), "utf8");

const courses = ["Welcome Drinks", "Starters", "Main Courses", "Desserts", "Beverages"];

const bank = buildOutsideWorldBankLines({ courses, planningGuests: 120 });
assert.ok(bank.length >= courses.length, "bank covers every course");
assert.ok(bank.every((l) => l.dishName && !/^Chef\s+/i.test(l.dishName)), "bank dishes are real names");

const empty = emptyOutsideWorldResult(80);
assert.equal(empty.proposedLines.length, 0);
assert.equal(empty.providerUsed, "SILA_CULINARY_INTELLIGENCE");

const filled = sanitizeOutsideWorldResult(empty, { courses, planningGuests: 80 });
assert.ok(filled.proposedLines.length >= courses.length, "sanitize fills empty API with bank");
assert.ok(!needsOutsideWorldRepair(filled), "sanitized bank does not need repair");
assert.ok(filled.proposedLines.some((l) => /Limonana|Ouzi|Umm Ali/i.test(l.dishName)));

const placeholders = sanitizeOutsideWorldResult(
  {
    ...empty,
    proposedLines: [
      {
        ...bank[0],
        dishName: "Chef Special Starter",
        notes: "No published recipe found",
      },
    ],
  },
  { courses, planningGuests: 80 },
);
assert.ok(placeholders.proposedLines.every((l) => !/^Chef\s+/i.test(l.dishName)), "placeholders replaced");

const panel = read("CulinaryEventMenuStudioPanel.tsx");
assert.match(panel, /onCreateRecipeFromSuggestion/);
assert.match(panel, /onRunExternalAi\("BALANCED"\)/);
assert.doesNotMatch(panel, /onOpenAiRecipeBuilder/);

const planner = read("CulinaryEventPlannerWorkspace.tsx");
assert.match(planner, /createCulinaryManualRecipeDraft/);
assert.match(planner, /openCulinaryDraftId:\s*created\.id/);
assert.match(planner, /silaRecipeCulinaryPath\("ai-planner"\)/);
assert.match(planner, /emptyOutsideWorldResult/);
assert.match(planner, /sanitizeOutsideWorldResult\(res \?\? emptyOutsideWorldResult/);

const engine = read("culinaryOutsideWorldMenu.ts");
assert.match(engine, /AbortController/);
assert.match(engine, /timeoutMs/);

console.log("culinaryOutsideWorldMenu.test.ts: ok");
