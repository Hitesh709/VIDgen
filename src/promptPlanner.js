/**
 * VIDgen local storyboard planner.
 * Turns a plain-language prompt into a structured, deterministic storyboard
 * without a remote API: subject, environment, action, mood, camera and timed beats.
 * This is a lightweight semantic rules engine, not an LLM; unknown requests are
 * kept in the plan and routed to a general visual treatment rather than discarded.
 */
const vocab = {
  scenes: [
    ["waterfall", ["waterfall", "water fall", "cascade"]],
    ["forest", ["forest", "woods", "green trees", "trees", "jungle", "nature", "natural"]],
    ["catmouse", ["cat and mouse", "cat mouse", "tom and jerry", "kitten", "mouse", "cat"]],
    ["space", ["space", "planet", "galaxy", "astronaut", "rocket", "stars"]],
    ["ocean", ["ocean", "sea", "beach", "underwater", "fish", "wave"]],
    ["city", ["city", "street", "buildings", "skyscraper", "traffic"]],
    ["car", ["car", "race", "racing", "vehicle", "sports car"]],
    ["garden", ["flower", "garden", "butterfly", "plants", "meadow"]],
    ["sky", ["sunset", "sunrise", "sun", "sky", "cloud", "rainbow"]],
    ["mountain", ["mountain", "hills", "snow", "landscape", "valley"]],
    ["dragon", ["dragon", "monster", "creature"]],
    ["person", ["person", "man", "woman", "boy", "girl", "dancer", "hero", "character"]]
  ],
  actions: [
    ["chasing", ["chase", "chasing", "running after", "follow"]],
    ["running", ["run", "running", "sprint", "race"]],
    ["flying", ["fly", "flying", "soar", "take off"]],
    ["flowing", ["flow", "flowing", "falling water", "waterfall", "cascade"]],
    ["dancing", ["dance", "dancing", "ballet"]],
    ["spinning", ["spin", "spinning", "rotate", "turning"]],
    ["exploding", ["explode", "explosion", "burst"]],
    ["walking", ["walk", "walking", "stroll"]],
    ["rising", ["rise", "rising", "emerge", "sunrise", "grow"]],
    ["moving", ["move", "moving", "animation", "animated", "motion"]]
  ],
  moods: [
    ["playful", ["cute", "happy", "playful", "fun", "cartoon", "comedy"]],
    ["dark", ["dark", "scary", "horror", "mysterious", "creepy"]],
    ["dreamy", ["dream", "magic", "fantasy", "beautiful", "ethereal"]],
    ["peaceful", ["calm", "peaceful", "relaxing", "serene", "tranquil"]],
    ["epic", ["epic", "dramatic", "powerful", "heroic", "action"]]
  ],
  cameras: [
    ["close-up", ["close up", "close-up", "zoom in", "face close"]],
    ["wide shot", ["wide shot", "wide angle", "panorama", "landscape"]],
    ["tracking shot", ["tracking", "follow camera", "camera follows"]],
    ["aerial shot", ["drone", "aerial", "from above", "overhead"]],
    ["orbiting camera", ["orbit", "orbiting", "camera circles"]],
    ["slow pan", ["pan left", "pan right", "slow pan"]]
  ]
};
const matches = (text, entries) => entries.find(([, terms]) => terms.some(term => text.includes(term)))?.[0] || null;
const titleCase = text => text.replace(/\b[a-z]/g, c => c.toUpperCase());

export function planStoryboard(prompt, duration = 6, style = "Cinematic") {
  const original = String(prompt || "").trim();
  const text = original.toLowerCase();
  const scene = matches(text, vocab.scenes) || "general";
  const action = matches(text, vocab.actions) || (/(animation|animated|video|make|create)/.test(text) ? "moving" : "still");
  const mood = matches(text, vocab.moods) || "cinematic";
  const camera = matches(text, vocab.cameras) || (scene === "waterfall" || scene === "forest" || scene === "mountain" ? "wide shot" : "tracking shot");
  const subjects = vocab.scenes.filter(([, terms]) => terms.some(term => text.includes(term))).map(([name]) => name);
  const environment = scene === "waterfall" ? "lush forest, rocky cliff, waterfall pool and mist"
    : scene === "forest" ? "layered green woodland, leafy canopy and natural ground"
    : scene === "catmouse" ? "bright storybook outdoor chase setting"
    : scene === "space" ? "deep space, stars and distant planets"
    : scene === "ocean" ? "blue water, waves and coastal atmosphere"
    : scene === "city" ? "urban skyline, streets and buildings"
    : scene === "car" ? "road, racing track and horizon"
    : scene === "garden" ? "green garden, colorful flowers and plants"
    : scene === "sky" ? "open sky, clouds and warm sunlight"
    : scene === "mountain" ? "layered mountains, hills and scenic horizon"
    : scene === "dragon" ? "fantasy landscape with dramatic scale"
    : scene === "person" ? "stylized character-focused scene"
    : "visual setting inferred from the prompt";
  const actionPhrase = action === "chasing" ? "subjects pursue one another"
    : action === "running" ? "subject runs across the scene"
    : action === "flying" ? "subject travels through the air"
    : action === "flowing" ? "water or elements flow continuously"
    : action === "dancing" ? "subject performs a rhythmic dance"
    : action === "spinning" ? "subject rotates dynamically"
    : action === "exploding" ? "a dramatic burst expands outward"
    : action === "walking" ? "subject walks through the setting"
    : action === "rising" ? "subject or light rises into view"
    : action === "still" ? "scene holds with subtle ambient movement"
    : "main elements move with gentle cinematic motion";
  const beats = [
    { start: 0, end: .25, shot: "Establishing shot", direction: `Reveal ${environment}; set the mood and introduce ${scene}.` },
    { start: .25, end: .75, shot: "Main action", direction: `${actionPhrase}; emphasize ${camera} and clear subject movement.` },
    { start: .75, end: 1, shot: "Closing shot", direction: "Complete the action, settle the motion and finish on a clear visual moment." }
  ];
  return {
    version: "local-storyboard-v1", originalPrompt: original, scene, subjects,
    environment, action, actionPhrase, mood, camera, style, duration,
    visualKeywords: original.split(/[,.!?;]+/).map(s => s.trim()).filter(Boolean),
    beats, confidence: scene === "general" ? "low" : "rule-based",
    title: titleCase(scene === "catmouse" ? "cat and mouse chase" : scene === "general" ? "your story" : scene + " scene")
  };
}
