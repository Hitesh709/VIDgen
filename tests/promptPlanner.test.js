import assert from "node:assert/strict";
import { planStoryboard } from "../src/promptPlanner.js";

const cases = [
  {
    prompt: "Make green trees, a natural waterfall animation video",
    expected: { scene: "waterfall", action: "flowing", mood: "cinematic" }
  },
  {
    prompt: "Make a cat and mouse running animation",
    expected: { scene: "catmouse", action: "chasing", mood: "playful" }
  },
  {
    prompt: "A rocket flying through space with stars, epic cinematic",
    expected: { scene: "space", action: "flying", mood: "epic" }
  },
  {
    prompt: "A peaceful flower garden with butterflies",
    expected: { scene: "garden", action: "still", mood: "peaceful" }
  }
];

for (const { prompt, expected } of cases) {
  const plan = planStoryboard(prompt, 15, "Anime");
  for (const [key, value] of Object.entries(expected)) {
    assert.equal(plan[key], value, `Prompt: "${prompt}" expected ${key}=${value}, got ${plan[key]}`);
  }
  assert.equal(plan.originalPrompt, prompt);
  assert.equal(plan.duration, 15);
  assert.equal(plan.style, "Anime");
  assert.equal(plan.beats.length, 3);
  assert.equal(plan.beats[0].start, 0);
  assert.equal(plan.beats[2].end, 1);
  assert.ok(plan.environment.length > 0);
}
console.log(`Prompt planner tests passed: ${cases.length} representative prompts.`);
