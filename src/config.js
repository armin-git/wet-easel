export const APP_KEY = "pk_oO3sB8IHVFGSBoGK"; // Publishable App Key (earnings off; referral tracking active)

export const MODELS = {
  "openai/gpt-6-luna": {
    label: "gpt-6-luna",
    inputPerMillion: 0.075,
    outputPerMillion: 0.375,
  },
  "tencent/hy4-flash": {
    label: "hy4-flash",
    inputPerMillion: 0.07,
    outputPerMillion: 0.281,
  },
  "deepseek/deepseek-v4.1-flash-1017": {
    label: "deepseek-v4.1-flash",
    inputPerMillion: 0.225,
    outputPerMillion: 0.9,
  },
};

export const DEFAULT_MODEL = "openai/gpt-6-luna";
export const DEFAULT_DUEL_MODEL = "tencent/hy4-flash";

export const STYLES = {
  oil: {
    id: "oil",
    label: "Impasto Oil",
    short: "Oil",
    hint: "Rich layered bristle strokes with thick pigment ridges and sunlit highlights.",
    paperBg: "#efe5d2",
  },
  watercolor: {
    id: "watercolor",
    label: "Watercolor",
    short: "Wash",
    hint: "Soft translucent pigment blooms, wet-edge halos, and airy paper breathing room.",
    paperBg: "#f8f4ec",
  },
  charcoal: {
    id: "charcoal",
    label: "Charcoal",
    short: "Chalk",
    hint: "Expressive dusty graphite and warm sanguine strokes following rough paper tooth.",
    paperBg: "#ede7dc",
  },
  ink: {
    id: "ink",
    label: "Brush Ink",
    short: "Ink",
    hint: "Bold calligraphic sumi-e tapered ribbons with vivid spot-color accents.",
    paperBg: "#f5efe1",
  },
};

export const STUDIO_PROMPTS = [
  "A red lighthouse on sea cliffs at golden sunset",
  "A sleepy ginger cat curled on a sunlit windowsill",
  "A wooden rowboat moored beside weeping willows",
  "Steam rising from a ceramic teacup in morning light",
  "A snowy mountain cabin with glowing amber windows",
  "Vibrant koi fish circling under lily pads",
];

export const GUESS_PROMPTS = [
  { word: "lighthouse", aliases: ["light house", "beacon"], clue: "Coastal guide against dark waves" },
  { word: "sailboat", aliases: ["boat", "yacht", "ship"], clue: "Canvas catching wind on open water" },
  { word: "cactus", aliases: ["saguaro"], clue: "Spiky survivor in warm sand" },
  { word: "penguin", aliases: ["bird"], clue: "Tuxedoed swimmer on pale ice" },
  { word: "windmill", aliases: ["wind mill"], clue: "Spinning blades over a tulip ridge" },
  { word: "volcano", aliases: ["lava"], clue: "Glowing cone erupting into twilight" },
  { word: "bicycle", aliases: ["bike"], clue: "Two spoked wheels parked by a wall" },
  { word: "teapot", aliases: ["kettle", "tea pot"], clue: "Porcelain vessel puffing gentle steam" },
  { word: "umbrella", aliases: ["parasol"], clue: "Bright dome shielding rain drops" },
  { word: "owl", aliases: ["night owl"], clue: "Round-eyed watcher on a branch" },
  { word: "hot air balloon", aliases: ["balloon"], clue: "Striped silk drifting over hills" },
  { word: "pine tree", aliases: ["tree", "evergreen", "christmas tree"], clue: "Layered green triangle in winter" },
];

export const STAGE_DEFS = [
  {
    stage: 1,
    name: "Underpainting",
    goal: "Lay down the background washes, sky/ground gradient bands, atmosphere, and far horizon using 10-16 broad strokes.",
  },
  {
    stage: 2,
    name: "Subject & Form",
    goal: "Block in the main recognizable focal subject, key structures, silhouettes, mid-tones, and cast shadows using 14-22 strokes.",
  },
  {
    stage: 3,
    name: "Highlights & Details",
    goal: "Add crisp focal highlights, rim light, tiny storytelling details, texture dabs, and finishing accents using 14-22 strokes.",
  },
];
