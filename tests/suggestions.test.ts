import { test, expect } from "vitest";
import { mealPrompt, normalizeRequest } from "../lib/suggestions";
import { parseRequest } from "../lib/agent";
test("IST suggestions follow the time in India", () => {
  expect(mealPrompt(new Date("2026-12-27T02:30:00Z"))[0]).toBe(
    "Breakfast ideas",
  );
  expect(mealPrompt(new Date("2026-12-27T18:00:00Z"))[0]).toBe(
    "Late-night bites",
  );
});
test("Hinglish exclusions and time limits are parsed separately from price", async () => {
  expect(normalizeRequest("peanut nahi chahiye")).toBe("without peanut");
  const plan = await parseRequest(
    "Dairy ke bina kuch teekha dikhao within 25 minutes",
    { mode: "fallback", input: 0, output: 0, model: "none" },
    false,
  );
  expect(plan).toMatchObject({
    minutes: 25,
    budget: 0,
    spicy: true,
    avoid: ["dairy"],
  });
});
