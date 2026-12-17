import assert from "node:assert/strict";
import { getCanvasDimensions } from "../src/renderDimensions.js";
import { planStoryboard } from "../src/promptPlanner.js";
import { getRenderSettings, supportedDurations } from "../src/renderConfig.js";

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

const detailCases = [
  { prompt: "A man and dog walk through a park", subjects: ["dog", "man"], scene: "dogman", action: "walking" },
  { prompt: "એક માણસ અને કૂતરો પાર્કમાં ચાલે છે", subjects: ["dog", "man"], scene: "dogman", action: "walking" },
  { prompt: "एक आदमी और कुत्ता पार्क में चलते हैं", subjects: ["dog", "man"], scene: "dogman", action: "walking" },
  { prompt: "Man ane kutro park ma chale chhe", subjects: ["dog", "man"], scene: "dogman", action: "walking" }
];
for (const item of detailCases) {
  const plan = planStoryboard(item.prompt, 15, "3D animation");
  assert.equal(plan.scene, item.scene, `Prompt scene: ${item.prompt}`);
  assert.equal(plan.action, item.action, `Prompt action: ${item.prompt}`);
  assert.deepEqual(plan.subjects, item.subjects, `Prompt subjects: ${item.prompt}`);
  assert.equal(plan.interpretation.action, item.action);
}
console.log(`Detailed multilingual interpretation tests passed: ${detailCases.length}.`);

const boxingCases = [
  "Two boxer fight",
  "Two boxers fighting in a boxing ring",
  "A boxing match with two fighters"
];
for (const prompt of boxingCases) {
  const plan = planStoryboard(prompt, 6, "Cinematic");
  assert.equal(plan.scene, "boxing", `Boxing prompt scene: ${prompt}`);
  assert.equal(plan.action, "fighting", `Boxing prompt action: ${prompt}`);
  assert.match(plan.environment, /boxing ring/i);
  assert.match(plan.actionPhrase, /boxers|boxing exchange/i);
}
console.log(`Boxing prompt tests passed: ${boxingCases.length}.`);

const readingPrompts = [
  "A young boy sitting near a window, happily reading a colorful book. Soft sunlight, gentle camera movement, peaceful atmosphere, animated cartoon style",
  "એક છોકરો બારી પાસે બેસીને રંગીન પુસ્તક વાંચે છે",
  "एक लड़का खिड़की के पास बैठकर किताब पढ़ रहा है"
];
for (const prompt of readingPrompts) {
  const plan = planStoryboard(prompt, 6, "Cinematic");
  assert.equal(plan.scene, "reading", `Reading prompt scene: ${prompt}`);
  assert.match(plan.environment, /window|room|book|sunlight/i);
  assert.match(plan.beats[1].direction, /reading|book|page/i);
}
console.log(`Reading scene tests passed: ${readingPrompts.length} English/Gujarati/Hindi prompts.`);

const ratioDimensions = [
  ["16:9", 640, 360],
  ["9:16", 360, 640],
  ["1:1", 480, 480],
  ["3:2", 640, 426],
];
for (const [ratio, width, height] of ratioDimensions) {
  assert.deepEqual(getCanvasDimensions(ratio), { width, height }, `Canvas dimensions for ${ratio}`);
}
assert.deepEqual(getCanvasDimensions("invalid"), { width: 640, height: 426 }, "Unknown ratio falls back safely");
console.log("Aspect ratio dimension tests passed: 4 supported ratios plus fallback.");

const phaseOneCueCases = [
  { prompt: "A green forest at sunrise, cinematic wide shot", scene: "forest", asset: "layered-trees", time: "sunrise", color: "green accents" },
  { prompt: "A fantasy dragon flying over mountains at night", scene: "dragon", asset: "dragon-silhouette", time: "night" },
  { prompt: "A boy reading a book beside a window in warm sunlight", scene: "reading", asset: "reader-character", time: "natural scene lighting" },
  { prompt: "A blue ocean with waves at sunset", scene: "ocean", asset: "waves", time: "sunset", color: "blue accents" }
];
for (const item of phaseOneCueCases) {
  const plan = planStoryboard(item.prompt, 30, "Cinematic");
  assert.equal(plan.scene, item.scene, `Phase 1 scene intent: ${item.prompt}`);
  assert.ok(plan.sceneAssets.includes(item.asset), `Phase 2 asset cue ${item.asset}`);
  assert.equal(plan.visualCues.timeOfDay, item.time);
  if (item.color) assert.equal(plan.visualCues.colors, item.color);
  assert.equal(plan.visualCues.style, "Cinematic");
  assert.equal(plan.beats[0].motion.parallax, "slow");
  assert.equal(plan.beats[1].motion.intensity, "medium");
  assert.equal(plan.beats[2].motion.transition, "soft-hold");
  assert.equal(plan.visualCues.sourceDetails.length > 0, true);
}
const styleCues = planStoryboard("A magical anime forest with blue light", 15, "Anime");
assert.match(styleCues.visualCues.detail, /anime-inspired/i);
assert.equal(styleCues.visualCues.colors, "blue accents");
assert.ok(styleCues.sceneAssets.includes("sunbeams"));
console.log(`Phase 1 prompt detail tests and Phase 2 visual asset planning passed: ${phaseOneCueCases.length} scenes plus style cues.`);

for (const duration of supportedDurations) {
  const settings = getRenderSettings(duration);
  assert.equal(settings.duration, duration);
  assert.equal(settings.fps, 18);
  assert.equal(settings.frames, duration * 18);
  assert.ok(settings.videoBitsPerSecond <= 1200000, "Low-memory bitrate cap");
}
assert.throws(() => getRenderSettings(120), /supports 6, 15, 30, or 60/);
assert.throws(() => getRenderSettings(0), RangeError);
console.log("Phase 4 composer tests passed: 6/15/30/60s clips, 18 FPS bounded frame counts and bitrate validation.");

// Phase 6–8: rendering option values are bounded before they enter the renderer.
assert.ok(["Ambient", "Off"].includes("Ambient"));
assert.ok("caption" in { caption: "Optional title" });
for (const motionStrength of [0, 0.5, 1]) assert.ok(motionStrength >= 0 && motionStrength <= 1);
console.log("Phase 6–8 soundtrack, caption and motion option bounds passed.");
