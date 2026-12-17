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

const multilingualCases = [
  ["Make dog and man walking animation", "dogman", "walking"],
  ["કૂતરો અને માણસ ચાલતા હોય એવો વિડિયો બનાવો", "dogman", "walking"],
  ["कुत्ता और आदमी चलते हुए वीडियो बनाओ", "dogman", "walking"],
  ["Man ane dog walking animation banavo", "dogman", "walking"],
  ["बिल्ली और चूहा दौड़ते हुए", "catmouse", "chasing"],
  ["ઝાડ અને પાણી સાથે waterfall animation", "waterfall", "flowing"]
];
for (const [prompt, scene, action] of multilingualCases) {
  const plan = planStoryboard(prompt, 6, "3D animation");
  assert.equal(plan.scene, scene, `Multilingual prompt "${prompt}" scene`);
  assert.equal(plan.action, action, `Multilingual prompt "${prompt}" action`);
}
console.log(`Multilingual prompt tests passed: ${multilingualCases.length} Hindi/Gujarati/English/Roman Gujarati prompts.`);
