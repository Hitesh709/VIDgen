/**
 * VIDgen local storyboard planner.
 * Turns plain language into a deterministic storyboard using lightweight rules.
 * This is not an LLM or a photorealistic video model.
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
    ["boxing", ["boxing", "boxer", "boxers", "fight", "fighting", "boxing match", "two boxers", "kickboxing", "sparring", "मुक्केबाज़ी", "મુક્કાબાજી", "boxer fight", "fight kare"]],
    ["dragon", ["dragon", "monster", "creature"]],
    ["dogman", ["dog man", "man dog", "dog walking", "dog and man", "man and dog", "dog with man", "man with dog", "કૂતરો અને માણસ", "માણસ અને કૂતરો", "कुत्ता और आदमी", "आदमी और कुत्ता", "man ane dog", "dog ane man", "dog sathe man"]],
    ["reading", ["reading", "read book", "reading book", "book", "पढ़ना", "किताब पढ़", "વાંચવું", "ચોપડી વાંચ", "boy reading book"]],
    ["person", ["person", "man", "woman", "boy", "girl", "dancer", "hero", "character"]]
  ],
  actions: [
    ["chasing", ["chase", "chasing", "running after", "follow", "પીછો", "पीछा"]],
    ["running", ["run", "running", "sprint", "race", "दौड़ना", "દોડવું"]],
    ["flying", ["fly", "flying", "soar", "take off", "उड़ना", "ઉડવું"]],
    ["flowing", ["flow", "flowing", "falling water", "waterfall", "cascade"]],
    ["dancing", ["dance", "dancing", "ballet", "નાચવું", "नाचना"]],
    ["spinning", ["spin", "spinning", "rotate", "turning"]],
    ["exploding", ["explode", "explosion", "burst"]],
    ["walking", ["walk", "walking", "stroll", "ચાલતા", "ચાલવું", "ચાલે", "चलते", "चलना", "टहलना", "walk kar", "walking kare", "chale chhe"]],
    ["rising", ["rise", "rising", "emerge", "sunrise", "grow"]],
    ["moving", ["move", "moving", "animation", "animated", "motion"]]
  ],
  moods: [
    ["playful", ["cute", "happy", "playful", "fun", "cartoon", "comedy", "મજેદાર", "हास्य"]],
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
const multilingual = [
  [/कुत्ता|કૂતરો|કૂતરી|dog/gi, " dog "], [/आदमी|पुरुष|માણસ|પુરુષ|man|men/gi, " man "],
  [/चलना|चलते|चलता|ચાલવું|ચાલતા|ચાલે|walking|walk/gi, " walking "],
  [/बनाओ|बनाना|બનાવો|બનાવ|બનાવી|create|make/gi, " make "],
  [/वीडियो|વિડિયો|video/gi, " video "], [/एनिमेशन|એનિમેશન|animation|animated/gi, " animation "],
  [/बिल्ली|બિલાડી|cat/gi, " cat "], [/चूहा|ઉંદર|mouse/gi, " mouse "],
  [/दौड़ना|दौड़ते|दौड़ता|દોડવું|દોડતા|દોડે|running|run/gi, " running "],
  [/खुश|મજેદાર|હાસ્ય|funny|cute|playful/gi, " playful "],
  [/पेड़|ઝાડ|વૃક્ષ|tree|trees/gi, " trees "], [/जंगल|વન|જંગલ|forest/gi, " forest "],
  [/पानी|પાણી|water/gi, " water "], [/समुद्र|દરિયો|સાગર|sea|ocean/gi, " ocean "],
  [/आसमान|આકાશ|sky/gi, " sky "], [/पहाड़|પર્વત|ડુંગર|mountain/gi, " mountain "],
  [/कार|ગાડી|કાર|\\bcar\\b/gi, " car "], [/फूल|ફૂલ|flower/gi, " flower "],
  [/उड़ना|ઉડવું|flying|fly/gi, " flying "], [/नाचना|નાચવું|dance|dancing/gi, " dancing "],
  [/पीछा करना|पीछा|પીછો કરવો|પીછો|chasing|chase/gi, " chasing "],
  [/પુસ્તક|ચોપડી|કિતાબ|किताब|book|books/gi, " book "],
  [/વાંચે|વાંચતો|વાંચતી|વાંચવું|વાંચતા|पढ़ना|पढ़ रहा|पढ़ रही|पढ़ते|पढ़ता|पढ़ती|reading|read/gi, " reading "],
  [/છોકરો|છોકરું|लड़का|लड़के|boy/gi, " boy "],
  [/मुक्का|मुक्केबाज़ी|મુક્કો|મુક્કાબાજી|boxing|boxer|fight|fighting/gi, " boxing "]
];
export function normalizePromptIntent(prompt) {
  let text = String(prompt || "").toLowerCase();
  for (const [pattern, replacement] of multilingual) text = text.replace(pattern, replacement);
  return text.replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\s+/g, " ").trim();
}
const hasPhrase = (text, phrase) => (" " + text + " ").includes(" " + phrase + " ");
const matches = (text, entries) => entries.find(([, terms]) => terms.some(term => hasPhrase(text, normalizePromptIntent(term))))?.[0] || null;
const subjectLexicon = [
  ["dog", ["dog", "puppy", "કૂતરો", "કૂતરી", "કુતરો", "કુતરો", "કુતરા", "कुत्ता", "कुत्ते", "kutro", "kutra"]],
  ["man", ["man", "men", "person", "boy", "आदमी", "पुरुष", "माणूस", "માણસ"]],
  ["woman", ["woman", "girl", "महिला", "औरत", "સ્ત્રી", "છોકરી"]],
  ["cat", ["cat", "kitten", "बिल्ली", "બિલાડી"]], ["mouse", ["mouse", "rat", "चूहा", "ઉંદર"]],
  ["bird", ["bird", "पक्षी", "પક્ષી"]], ["horse", ["horse", "घोड़ा", "ઘોડો"]],
  ["car", ["car", "vehicle", "गाड़ी", "કાર", "ગાડી"]], ["tree", ["tree", "trees", "पेड़", "ઝાડ", "વૃક્ષ"]],
  ["waterfall", ["waterfall", "ધોધ", "झरना"]]
];
const detectedSubjects = text => subjectLexicon.filter(([, terms]) => terms.some(term => hasPhrase(text, normalizePromptIntent(term)))).map(([name]) => name);
const titleCase = text => text.replace(/\b[a-z]/g, c => c.toUpperCase());
function buildActionForSubjects(subjects, action, fallback) {
  if (!subjects.length) return fallback;
  const names = subjects.join(" and ");
  const verbs = {
    walking: "walk forward with a natural alternating gait and subtle body bounce",
    running: "run forward with alternating leg cycles and arm/body motion",
    flying: "travel through the air with sustained movement and gentle banking",
    dancing: "perform rhythmic coordinated movement",
    chasing: "move in pursuit with changing distance and responsive motion",
    spinning: "rotate continuously around the center",
    rising: "rise gradually through the frame",
    flowing: "flow continuously with ripples and changing shape",
    exploding: "expand rapidly outward, then dissipate",
    moving: "move continuously with visible directional motion",
    still: "remain mostly still with subtle environmental motion"
  };
  return `${names} ${verbs[action] || fallback}`;
}
export function planStoryboard(prompt, duration = 6, style = "Cinematic") {
  const original = String(prompt || "").trim(), text = normalizePromptIntent(original);
  const subjects = detectedSubjects(text);
  const readingIntent = /\\b(reading|read|book)\\b/.test(text) || /(વાંચ|पढ़)/.test(text);
  const scene = readingIntent ? "reading" : matches(text, vocab.scenes) === "boxing" ? "boxing" : (subjects.includes("dog") && subjects.includes("man")) ? "dogman" : matches(text, vocab.scenes) || "general";
  const detectedAction = matches(text, vocab.actions);
  // In a cat-and-mouse scene, "running" describes the chase rather than generic running.
  const action = scene === "catmouse" && ["running", "moving"].includes(detectedAction) ? "chasing"
    : scene === "boxing" ? "fighting" : detectedAction || (/(animation|animated|video|make|create)/.test(text) ? "moving" : "still");
  const mood = matches(text, vocab.moods) || (scene === "catmouse" ? "playful" : "cinematic");
  const camera = matches(text, vocab.cameras) || (["waterfall","forest","mountain"].includes(scene) ? "wide shot" : "tracking shot");
  const environment = scene === "reading" ? "cozy room beside a window, comfortable seat, colorful open book and soft natural sunlight"
    : scene === "waterfall" ? "lush forest, rocky cliff, waterfall pool and mist"
    : scene === "forest" ? "layered green woodland, leafy canopy and natural ground"
    : scene === "catmouse" ? "bright storybook outdoor chase setting"
    : scene === "space" ? "deep space, stars and distant planets"
    : scene === "ocean" ? "blue water, waves and coastal atmosphere"
    : scene === "city" ? "urban skyline, streets and buildings"
    : scene === "car" ? "road, racing track and horizon"
    : scene === "garden" ? "green garden, colorful flowers and plants"
    : scene === "sky" ? "open sky, clouds and warm sunlight"
    : scene === "mountain" ? "layered mountains, hills and scenic horizon"
    : scene === "boxing" ? "boxing ring with ropes, overhead arena lights and a crowd in the background"
    : scene === "dragon" ? "fantasy landscape with dramatic scale"
    : scene === "dogman" ? "park path, a human companion and a dog walking together"
    : scene === "person" ? "stylized character-focused scene"
    : "visual setting inferred from the prompt";
  const actionPhrase = scene === "reading" ? "a boy sits near a window reading a colorful book, gently turning pages with warm sunlight and subtle camera movement"
    : scene === "dogman" && action === "walking"
    ? "a man and his dog walk side-by-side along a path with alternating leg cycles and synchronized forward movement"
    : action === "fighting" ? "two boxers face each other, guard up, punch and dodge in a choreographed boxing exchange"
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
    version: "local-storyboard-v3", originalPrompt: original, normalizedPrompt: text, scene, subjects,
    environment, action, actionPhrase, mood, camera, style, duration,
    visualKeywords: original.split(/[,.!?;]+/).map(s => s.trim()).filter(Boolean),
    beats, confidence: scene === "general" || action === "moving" ? "low" : "rule-based",
    interpretation: { subjects, action, environment, mood, camera, style, duration },
    title: titleCase(scene === "boxing" ? "two boxers fight" : scene === "catmouse" ? "cat and mouse chase" : scene === "dogman" ? "man walking with dog" : scene === "reading" ? "boy reading a book" : scene === "general" ? "your story" : scene + " scene")
  };
}
