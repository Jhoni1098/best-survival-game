// Emberfall Vale — tuning constants. One place for every number the world and
// the renderer agree on, so balance tweaks never need a hunt through the code.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2200, height: 1600 };

export const PLAYER = {
  radius: 16,
  speed: 210,
  maxHealth: 100,
  maxHunger: 100,
  // Hunger drains from full to empty in about four minutes of play.
  hungerPerSecond: 0.42,
  // Standing by a lit campfire with food in your belly slowly mends you.
  campfireHealPerSecond: 3,
  swingRange: 132,
  swingArc: 1.9,
  swingDamage: 34,
  swingSeconds: 0.28,
  hurtSeconds: 0.6,
};

export const DAY = {
  // One full day lasts two and a half minutes: long enough to gather, short
  // enough that night always feels near.
  seconds: 150,
  dawnEnd: 0.06,
  duskStart: 0.55,
  nightStart: 0.66,
  nightEnd: 0.94,
};

export const WOLF = {
  radius: 15,
  maxHealth: 60,
  daySpeed: 72,
  nightSpeed: 108,
  biteDamage: 12,
  biteCooldown: 1.1,
  biteRange: 42,
  // Wolves hate firelight: inside a campfire's glow they slow to a stalk.
  fireSlowRadius: 170,
  fireSlowFactor: 0.45,
  // A fresh pack arrives at nightfall; the vale never holds more than this.
  maxPack: 5,
};

export const GATHER = {
  // How close the player must stand to work a resource, in pixels.
  reach: 150,
  treeHits: 3,
  rockHits: 3,
  berryHits: 2,
  grassHits: 1,
  treeYield: 2,
  rockYield: 2,
  berryYield: 3,
  grassYield: 2,
  meatYield: 1,
  // A stripped resource grows back after this many seconds.
  regrowSeconds: 45,
};

export const CRAFT = {
  campfire: { wood: 3, stone: 2, fiber: 0, meat: 0, berry: 0 },
  fence: { wood: 2, stone: 0, fiber: 1, meat: 0, berry: 0 },
};

export const FOOD = {
  berryHunger: 30,
  berryHeal: 6,
  meatHunger: 18,
  meatHeal: 0,
};

export const BEST_KEY = 'emberfall-vale-best-days';
export const STEP = 1 / 60;
