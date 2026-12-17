/**
 * VIDgen local storyboard planner.
 * Turns a plain-language prompt into a structured, deterministic storyboard
 * without a remote API: subject, environment, action, mood, camera and timed beats.
 * This is a lightweight semantic rules engine, not an LLM; unknown requests are
 * kept in the plan and routed to a general visual treatment rather than discarded.
 */
const vocab = {
  scenes: [
    ["waterfall", ["waterfall", "water fall", "cascade", "ધોધ", "झरना"]],
    ["forest", ["forest", "woods", "green trees", "trees", "jungle", "nature", "natural", "જંગલ", "વન", "ઝાડ", "વૃક્ષ", "जंगल", "वन", "पेड़", "वृक्ष"]],
    ["catmouse", ["cat and mouse", "cat mouse", "tom and jerry", "kitten", "mouse", "cat", "બિલાડી અને ઉંદર", "बिल्ली और चूहा"]],
    ["space", ["space", "planet", "galaxy", "astronaut", "rocket", "stars"]],
    ["ocean", ["ocean", "sea", "beach", "underwater", "fish", "wave"]],
    ["city", ["city", "street", "buildings", "skyscraper", "traffic"]],
    ["car", ["car", "race", "racing", "vehicle", "sports car"]],
    ["garden", ["flower", "garden", "butterfly", "plants", "meadow"]],
    ["sky", ["sunset", "sunrise", "sun", "sky", "cloud", "rainbow"]],
    ["mountain", ["mountain", "hills", "snow", "landscape", "valley"]],
    ["dragon", ["dragon", "monster", "creature"]],
    ["dogman", ["dog man", "man dog", "dog walking", "dog and man", "man and dog", "dog with man", "man with dog", "કૂતરો માણસ", "કૂતરો અને માણસ", "માણસ અને કૂતરો", "कुत्ता आदमी", "कुत्ता और आदमी", "आदमी और कुत्ता", "man ane dog", "dog ane man", "dog sathe man"]],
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
    ["walking", ["walk", "walking", "stroll", "ચાલતા", "ચાલવું", "ચાલે", "चलते", "चलना", "टहलना", "walk kar", "walking kare"]],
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
// Lightweight multilingual phrase normalization for English, Hindi, Gujarati and Roman Gujarati.
// Keep the original prompt for display; use normalized tokens only for scene/action intent matching.
const multilingual = [
  [/कुत्ता|કૂતરો|dog/gi, " dog "], [/आदमी|પુરુષ|માણસ|man|men/gi, " man "],
  [/चलना|चलते|ચાલવું|ચાલતા|ચાલે|walking|walk/gi, " walking "],
  [/बनाओ|बनाना|બનાવો|બનાવ|બનાવી|create|make/gi, " make "],
  [/वीडियो|વિડિયો|video/gi, " video "], [/एनिमेशन|એનિમેશન|animation|animated/gi, " animation "],
  [/बिल्ली|બિલાડી|cat/gi, " cat "], [/चूहा|ઉંદર|mouse/gi, " mouse "],
  [/दौड़ना|दौड़ते|दौड़ता|દોડવું|દોડતા|દોડે|running|run/gi, " running "],
  [/खुश|મજેદાર|હાસ્ય|funny|cute|playful/gi, " playful "],
  [/पेड़|ઝાડ|વૃક્ષ|tree|trees/gi, " trees "], [/जंगल|વન|જંગલ|forest/gi, " forest "],
  [/पानी|પાણી|water/gi, " water "], [/समुद्र|દરિયો|સાગર|sea|ocean/gi, " ocean "],
  [/आसमान|આકાશ|sky/gi, " sky "], [/पहाड़|પર્વત|ડુંગર|mountain/gi, " mountain "],
  [/कार|ગાડી|કાર|car/gi, " car "], [/फूल|ફૂલ|flower/gi, " flower "],
  [/उड़ना|ઉડવું|flying|fly/gi, " flying "], [/नाचना|નાચવું|dance|dancing/gi, " dancing "],
  [/पीछा करना|पीछा|પીછો કરવો|પીછો|chasing|chase/gi, " chasing "]
];
export function normalizePromptIntent(prompt) {
  let text = String(prompt || "").toLowerCase();
  for (const [pattern, replacement] of multilingual) text = text.replace(pattern, replacement);
  return text.replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\s+/g, " ").trim();
}
const hasPhrase = (text, phrase) => (" " + text + " ").includes(" " + phrase + " ");
const matches = (text, entries) => entries.find(([, terms]) => terms.some(term => hasPhrase(text, normalizePromptIntent(term))))?.[0] || null;

const subjectLexicon = [
  ["dog", ["dog", "puppy", "કૂતરો", "કૂતરી", "कुत्ता", "कुत्ते"]],
  ["man", ["man", "men", "person", "boy", "आदमी", "पुरुष", "माणूस", "માણસ", "પુરુષ"]],
  ["woman", ["woman", "girl", "महिला", "औरत", "સ્ત્રી", "છોકરી"]],
  ["cat", ["cat", "kitten", "बिल्ली", "બિલાડી"]],
  ["mouse", ["mouse", "rat", "चूहा", "ઉંદર"]],
  ["bird", ["bird", "पक्षी", "પક્ષી"]],
  ["horse", ["horse", "घोड़ा", "ઘોડો"]],
  ["car", ["car", "vehicle", "गाड़ी", "કાર", "ગાડી"]],
  ["tree", ["tree", "trees", "पेड़", "ઝાડ", "વૃક્ષ"]],
  ["waterfall", ["waterfall", "धोध", "ધોધ", "झरना"]]
];
const detectedSubjects = text => subjectLexicon.filter(([, terms]) => terms.some(term => hasPhrase(text, normalizePromptIntent(term)))).map(([name]) => name);
const titleCase = text => text.replace(/\b[a-z]/g, c => c.toUpperCase());

export function planStoryboard(prompt, duration = 6, style = "Cinematic") {
  const original = String(prompt || "").trim();
  const text = normalizePromptIntent(original);
  const scene = (hasPhrase(text, "dog") && hasPhrase(text, "man")) ? "dogman" : matches(text, vocab.scenes) || "general";
  const action = matches(text, vocab.actions) || (/(animation|animated|video|make|create)/.test(text) ? "moving" : "still");
  const mood = matches(text, vocab.moods) || "cinematic";
  const camera = matches(text, vocab.cameras) || (scene === "waterfall" || scene === "forest" || scene === "mountain" ? "wide shot" : "tracking shot");
  const subjects = detectedSubjects(text);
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
    : scene === "dogman" ? "park path, a human companion and a dog walking together"
    : scene === "person" ? "stylized character-focused scene"
    : "visual setting inferred from the prompt";
  const actionPhrase = scene === "dogman" && action === "walking" ? "a man and his dog walk side-by-side along a path with alternating leg cycles and synchronized forward movement"
    : action === "chasing" ? "subjects pursue one another"
    : action === "running" ? "subject runs across the scene"
    : action === "flying" ? "subject travels through the air"
    : action === "flowing" ? "water or elements flow continuously"
    : action === "dancing" ? "subject performs a rhythmic dance"
    : action === "spinning" ? "subject rotates dynamically"
    : action === "exploding" ? "a dramatic burst expands outward"
    : action === "walking" ? "subject walks through the setting"
    : action === "rising" ? "subject or light rises into view"
    : action === "still" ? "scene holds with subtle ambient movement"
    : buildActionForSubjects(subjects, action, "main elements move with gentle cinematic motion");
  const beats = [
    { start: 0, end: .25, shot: "Establishing shot", direction: `Reveal ${environment}; set the mood and introduce ${scene}.`, motion: { camera, ambient: true } },
    { start: .25, end: .75, shot: "Main action", direction: `${actionPhrase}; emphasize ${camera} and clear subject movement.`, motion: { subjects, action, loop: true, gait: action === "walking" || action === "running" ? "alternating-cycle" : "continuous", camera } },
    { start: .75, end: 1, shot: "Closing shot", direction: "Complete the action, settle the motion and finish on a clear visual moment.", motion: { camera, action: "settle", subjects } }
  ];
  return {
    version: "local-storyboard-v2", originalPrompt: original, normalizedPrompt: text, scene, subjects,
    environment, action, actionPhrase, mood, camera, style, duration,
    visualKeywords: original.split(/[,.!?;]+/).map(s => s.trim()).filter(Boolean),
    beats, confidence: scene === "general" || action === "moving" ? "low" : "rule-based",\n    interpretation: { subjects, action, environment, mood, camera, style, duration },
    title: titleCase(scene === "catmouse" ? "cat and mouse chase" : scene === "dogman" ? "man walking with dog" : scene === "general" ? "your story" : scene + " scene")
  };
}
