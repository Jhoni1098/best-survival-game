// Emberfall Vale's rules and state, with no drawing and no browser in it.
// step() advances one fixed step and returns what happened as bit flags, so the
// caller can react (sounds, toasts) without the world knowing about screens.
// The world: a fenced vale of grass, pine, stone and berry bushes. By day you
// gather wood, stone, fibre and berries and build campfires and spike fences.
// By night the wolves come out of the treeline, and the fire is your friend.

import { CRAFT, DAY, FOOD, GATHER, PLAYER, WOLF, WORLD } from './config.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BERRY = 'berry';
export const KIND_GRASS = 'grass';

export const EVENT_CHOP = 1;
export const EVENT_PICKUP = 2;
export const EVENT_CRAFT = 4;
export const EVENT_HURT = 8;
export const EVENT_WOLF_DOWN = 16;
export const EVENT_EAT = 32;
export const EVENT_NIGHT = 64;
export const EVENT_DAWN = 128;
export const EVENT_OVER = 256;
export const EVENT_DENIED = 512;

const RESOURCE_COUNTS = [
  [KIND_TREE, 26],
  [KIND_ROCK, 16],
  [KIND_BERRY, 14],
  [KIND_GRASS, 22],
];

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function timeOfDay(clock) {
  return (clock % DAY.seconds) / DAY.seconds;
}

export function isNight(clock) {
  const t = timeOfDay(clock);
  return t >= DAY.nightStart && t < DAY.nightEnd;
}

/** 0 in full daylight, 1 in the deep night; dawn and dusk blend between. */
export function nightFactor(clock) {
  const t = timeOfDay(clock);
  if (t < DAY.dawnEnd) return 1 - t / DAY.dawnEnd;
  if (t < DAY.duskStart) return 0;
  if (t < DAY.nightStart) return (t - DAY.duskStart) / (DAY.nightStart - DAY.duskStart);
  if (t < DAY.nightEnd) return 1;
  return 1 - (t - DAY.nightEnd) / (1 - DAY.nightEnd);
}

export function createWorld(random) {
  const player = {
    x: WORLD.width / 2,
    y: WORLD.height / 2,
    facingX: 0,
    facingY: 1,
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    swing: 0,
    swingX: 0,
    swingY: -1,
    hurt: 0,
    moving: false,
  };
  const inventory = { wood: 0, stone: 0, fiber: 0, berry: 2, meat: 0 };
  const resources = [];
  const wolves = [];
  const structures = [];
  const state = {
    player,
    inventory,
    resources,
    wolves,
    structures,
    clock: DAY.seconds * 0.12,
    day: 1,
    score: 0,
    wolvesDrivenOff: 0,
    built: 0,
    gathered: 0,
    over: false,
    message: '',
    messageTimer: 0,
  };

  function scatterResources() {
    resources.length = 0;
    for (const [kind, count] of RESOURCE_COUNTS) {
      for (let i = 0; i < count; i += 1) {
        const margin = 90;
        resources.push({
          kind,
          x: random.range(margin, WORLD.width - margin),
          y: random.range(margin, WORLD.height - margin),
          hitsLeft: kind === KIND_TREE ? GATHER.treeHits : kind === KIND_ROCK ? GATHER.rockHits : kind === KIND_BERRY ? GATHER.berryHits : GATHER.grassHits,
          maxHits: kind === KIND_TREE ? GATHER.treeHits : kind === KIND_ROCK ? GATHER.rockHits : kind === KIND_BERRY ? GATHER.berryHits : GATHER.grassHits,
          regrow: 0,
          sway: random.range(0, Math.PI * 2),
        });
      }
    }
  }

  function reset() {
    player.x = WORLD.width / 2;
    player.y = WORLD.height / 2;
    player.facingX = 0;
    player.facingY = 1;
    player.health = PLAYER.maxHealth;
    player.hunger = PLAYER.maxHunger;
    player.swing = 0;
    player.hurt = 0;
    player.moving = false;
    inventory.wood = 0;
    inventory.stone = 0;
    inventory.fiber = 0;
    inventory.berry = 2;
    inventory.meat = 0;
    wolves.length = 0;
    structures.length = 0;
    state.clock = DAY.seconds * 0.12;
    state.day = 1;
    state.score = 0;
    state.wolvesDrivenOff = 0;
    state.built = 0;
    state.gathered = 0;
    state.over = false;
    state.message = '';
    state.messageTimer = 0;
    scatterResources();
  }

  function say(text, seconds = 2.6) {
    state.message = text;
    state.messageTimer = seconds;
  }

  function nearestResource(x, y, maxDistance) {
    let best = null;
    let bestDistance = maxDistance;
    for (const resource of resources) {
      if (resource.regrow > 0) continue;
      const d = distance(x, y, resource.x, resource.y);
      if (d < bestDistance) {
        best = resource;
        bestDistance = d;
      }
    }
    return best;
  }

  function harvest(resource) {
    let events = EVENT_CHOP;
    resource.hitsLeft -= 1;
    if (resource.hitsLeft <= 0) {
      resource.regrow = GATHER.regrowSeconds;
      resource.hitsLeft = resource.maxHits;
      events |= EVENT_PICKUP;
      if (resource.kind === KIND_TREE) inventory.wood += GATHER.treeYield;
      else if (resource.kind === KIND_ROCK) inventory.stone += GATHER.rockYield;
      else if (resource.kind === KIND_BERRY) inventory.berry += GATHER.berryYield;
      else inventory.fiber += GATHER.grassYield;
      state.gathered += 1;
      state.score += 5;
    }
    return events;
  }

  function canAfford(cost) {
    return (
      inventory.wood >= cost.wood &&
      inventory.stone >= cost.stone &&
      inventory.fiber >= cost.fiber &&
      inventory.berry >= cost.berry &&
      inventory.meat >= cost.meat
    );
  }

  function pay(cost) {
    inventory.wood -= cost.wood;
    inventory.stone -= cost.stone;
    inventory.fiber -= cost.fiber;
    inventory.berry -= cost.berry;
    inventory.meat -= cost.meat;
  }

  function build(kind, cost, label) {
    if (!canAfford(cost)) {
      say(`Need ${cost.wood ? `${cost.wood} wood ` : ''}${cost.stone ? `${cost.stone} stone ` : ''}${cost.fiber ? `${cost.fiber} fiber` : ''}for a ${label}.`);
      return EVENT_DENIED;
    }
    pay(cost);
    const px = player.x + player.facingX * 46;
    const py = player.y + player.facingY * 46;
    structures.push({
      kind,
      x: Math.max(40, Math.min(WORLD.width - 40, px)),
      y: Math.max(40, Math.min(WORLD.height - 40, py)),
      health: kind === 'fence' ? 40 : 9999,
      lit: kind === 'campfire',
      flame: random.range(0, Math.PI * 2),
    });
    state.built += 1;
    state.score += 15;
    say(kind === 'campfire' ? 'Campfire built — its light holds the wolves back.' : 'Spike fence raised — wolves will hurt themselves on it.');
    return EVENT_CRAFT;
  }

  function eat(kind) {
    if (kind === 'berry') {
      if (inventory.berry <= 0) {
        say('No berries — pick a berry bush (red dots).');
        return EVENT_DENIED;
      }
      inventory.berry -= 1;
      player.hunger = Math.min(PLAYER.maxHunger, player.hunger + FOOD.berryHunger);
      player.health = Math.min(PLAYER.maxHealth, player.health + FOOD.berryHeal);
      say('Ate berries. +30 hunger.');
    } else {
      if (inventory.meat <= 0) {
        say('No meat — drive off a wolf to get some.');
        return EVENT_DENIED;
      }
      inventory.meat -= 1;
      player.hunger = Math.min(PLAYER.maxHunger, player.hunger + FOOD.meatHunger);
      say('Ate raw meat. +18 hunger. A campfire would cook it better.');
    }
    return EVENT_EAT;
  }

  function spawnWolf() {
    const angle = random.range(0, Math.PI * 2);
    const radius = random.range(420, 560);
    const x = Math.max(50, Math.min(WORLD.width - 50, player.x + Math.cos(angle) * radius));
    const y = Math.max(50, Math.min(WORLD.height - 50, player.y + Math.sin(angle) * radius));
    wolves.push({ x, y, health: WOLF.maxHealth, biteCd: 0, hurt: 0, howl: random.range(0, 2) });
  }

  function stepPlayer(move, dt) {
    player.moving = move.x !== 0 || move.y !== 0;
    if (player.moving) {
      player.facingX = move.x;
      player.facingY = move.y;
    }
    player.x = Math.max(PLAYER.radius, Math.min(WORLD.width - PLAYER.radius, player.x + move.x * PLAYER.speed * dt));
    player.y = Math.max(PLAYER.radius, Math.min(WORLD.height - PLAYER.radius, player.y + move.y * PLAYER.speed * dt));
    if (player.swing > 0) player.swing -= dt;
    if (player.hurt > 0) player.hurt -= dt;
  }

  function stepWolves(dt) {
    const night = isNight(state.clock);
    const targetCount = night ? Math.min(WOLF.maxPack, 1 + Math.floor(state.day / 1) + 1) : 0;
    if (wolves.length < targetCount && random.next() < dt * 0.55) spawnWolf();
    for (let i = wolves.length - 1; i >= 0; i -= 1) {
      const wolf = wolves[i];
      if (wolf.biteCd > 0) wolf.biteCd -= dt;
      if (wolf.hurt > 0) wolf.hurt -= dt;
      const d = distance(wolf.x, wolf.y, player.x, player.y);
      let speed = night ? WOLF.nightSpeed : WOLF.daySpeed;
      // Firelight slows the pack: wolves stalk the edge of the glow.
      for (const structure of structures) {
        if (structure.kind === 'campfire' && structure.lit && distance(wolf.x, wolf.y, structure.x, structure.y) < WOLF.fireSlowRadius) {
          speed *= WOLF.fireSlowFactor;
        }
      }
      if (d > 4) {
        wolf.x += ((player.x - wolf.x) / d) * speed * dt;
        wolf.y += ((player.y - wolf.y) / d) * speed * dt;
      }
      // Spike fences bite back.
      for (const structure of structures) {
        if (structure.kind === 'fence' && structure.health > 0 && distance(wolf.x, wolf.y, structure.x, structure.y) < 46) {
          wolf.health -= 26 * dt;
          structure.health -= 8 * dt;
          if (wolf.health <= 0) {
            wolves.splice(i, 1);
            inventory.meat += GATHER.meatYield;
            state.wolvesDrivenOff += 1;
            state.score += 25;
            say('A wolf died on your spikes. +1 meat.');
          }
          break;
        }
      }
      if (i >= wolves.length) continue;
      if (d < WOLF.biteRange && wolf.biteCd <= 0 && player.hurt <= 0) {
        wolf.biteCd = WOLF.biteCooldown;
        player.health -= WOLF.biteDamage;
        player.hurt = PLAYER.hurtSeconds;
        const knock = 26;
        player.x = Math.max(PLAYER.radius, Math.min(WORLD.width - PLAYER.radius, player.x + ((player.x - wolf.x) / Math.max(d, 1)) * knock));
        player.y = Math.max(PLAYER.radius, Math.min(WORLD.height - PLAYER.radius, player.y + ((player.y - wolf.y) / Math.max(d, 1)) * knock));
        state.score = Math.max(0, state.score - 5);
      }
    }
    // Dawn sends the pack back to the treeline.
    if (!night && wolves.length > 0 && random.next() < dt * 0.8) {
      wolves.pop();
      state.wolvesDrivenOff += 1;
      state.score += 10;
    }
  }

  function stepNeeds(dt) {
    player.hunger = Math.max(0, player.hunger - PLAYER.hungerPerSecond * dt);
    if (player.hunger <= 0) {
      player.health -= 2.2 * dt;
    }
    let nearFire = false;
    for (const structure of structures) {
      if (structure.kind === 'campfire' && structure.lit && distance(player.x, player.y, structure.x, structure.y) < 150) {
        nearFire = true;
      }
    }
    if (nearFire && player.hunger > 0 && player.health < PLAYER.maxHealth) {
      player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.campfireHealPerSecond * dt);
    }
    if (player.health <= 0) {
      player.health = 0;
      state.over = true;
    }
  }

  function step(move, clicks, actions, dt) {
    if (state.over) return EVENT_OVER;
    let events = 0;
    const wasNight = isNight(state.clock);
    state.clock += dt;
    const nowNight = isNight(state.clock);
    if (!wasNight && nowNight) {
      events |= EVENT_NIGHT;
      say('Night falls — the wolves are coming. Stay near your fire.');
    }
    if (wasNight && !nowNight) {
      events |= EVENT_DAWN;
      state.day += 1;
      state.score += 50;
      say(`Dawn of day ${state.day}. You survived the night. +50.`);
    }
    if (state.messageTimer > 0) state.messageTimer -= dt;
    for (const resource of resources) {
      if (resource.regrow > 0) resource.regrow -= dt;
    }
    for (const structure of structures) {
      if (structure.kind === 'campfire') structure.flame += dt * 9;
    }

    stepPlayer(move, dt);

    for (const click of clicks) {
      // Clicks arrive in screen pixels; the caller translates them to world
      // coordinates before handing them here.
      const wx = click.x;
      const wy = click.y;
      // A wolf in swing range takes the hit.
      let hitWolf = null;
      let hitDistance = PLAYER.swingRange;
      for (const wolf of wolves) {
        const d = distance(wx, wy, wolf.x, wolf.y);
        const pd = distance(player.x, player.y, wolf.x, wolf.y);
        if (d < 44 && pd < hitDistance) {
          hitWolf = wolf;
          hitDistance = pd;
        }
      }
      if (hitWolf && player.swing <= 0) {
        player.swing = PLAYER.swingSeconds;
        player.swingX = (hitWolf.x - player.x) / Math.max(hitDistance, 1);
        player.swingY = (hitWolf.y - player.y) / Math.max(hitDistance, 1);
        hitWolf.health -= PLAYER.swingDamage;
        hitWolf.hurt = 0.25;
        const push = 34;
        hitWolf.x += player.swingX * push;
        hitWolf.y += player.swingY * push;
        if (hitWolf.health <= 0) {
          wolves.splice(wolves.indexOf(hitWolf), 1);
          inventory.meat += GATHER.meatYield;
          state.wolvesDrivenOff += 1;
          state.score += 25;
          say('Wolf driven off! +1 meat, +25.');
          events |= EVENT_WOLF_DOWN;
        } else {
          events |= EVENT_CHOP;
        }
        continue;
      }
      // Otherwise the click works the nearest resource in reach.
      const resource = nearestResource(wx, wy, 70);
      if (resource && distance(player.x, player.y, resource.x, resource.y) <= GATHER.reach) {
        player.facingX = (resource.x - player.x) / Math.max(distance(player.x, player.y, resource.x, resource.y), 1);
        player.facingY = (resource.y - player.y) / Math.max(distance(player.x, player.y, resource.x, resource.y), 1);
        player.swing = PLAYER.swingSeconds;
        events |= harvest(resource);
      }
    }

    for (const action of actions) {
      if (action === 'eat-berry') events |= eat('berry');
      else if (action === 'eat-meat') events |= eat('meat');
      else if (action === 'craft-fire') events |= build('campfire', CRAFT.campfire, 'campfire');
      else if (action === 'craft-fence') events |= build('fence', CRAFT.fence, 'spike fence');
    }

    const healthBefore = player.health;
    stepWolves(dt);
    if (healthBefore > player.health) events |= EVENT_HURT;
    stepNeeds(dt);
    if (state.over) events |= EVENT_OVER;
    return events;
  }

  reset();
  return { state, step, reset, say, isNight: () => isNight(state.clock), nightFactor: () => nightFactor(state.clock), timeOfDay: () => timeOfDay(state.clock) };
}
