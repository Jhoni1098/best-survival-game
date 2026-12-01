// Staged scenes for the screenshots: ?shot=<name>&seed=N paints one fixed
// moment of the game instead of running the loop, then sets window.__shotReady
// after two paints. Every scene is the real game state, drawn by the real
// renderer — nothing is faked for the camera.
import { CRAFT, DAY, GATHER } from './config.js';

function placeNear(state, resource, dx, dy) {
  resource.x = state.player.x + dx;
  resource.y = state.player.y + dy;
}

function findResource(state, kind) {
  return state.resources.find((resource) => resource.kind === kind && resource.regrow <= 0);
}

function addWolf(state, dx, dy, health) {
  state.wolves.push({ x: state.player.x + dx, y: state.player.y + dy, health, biteCd: 0, hurt: 0, howl: 0.7 });
}

function buildCampfire(state, dx, dy) {
  state.structures.push({ kind: 'campfire', x: state.player.x + dx, y: state.player.y + dy, health: 9999, lit: true, flame: 1.2 });
}

function buildFence(state, dx, dy) {
  state.structures.push({ kind: 'fence', x: state.player.x + dx, y: state.player.y + dy, health: 40, lit: false, flame: 0 });
}

export function stageShot(name, world) {
  const state = world.state;
  // A common opening: mid-vale, a little daylight left, pockets half full.
  state.clock = DAY.seconds * 0.2;
  state.day = 1;
  state.score = 120;
  state.player.health = 86;
  state.player.hunger = 72;
  state.inventory.wood = 6;
  state.inventory.stone = 4;
  state.inventory.berry = 5;
  state.inventory.fiber = 3;
  state.inventory.meat = 1;
  const tree = findResource(state, 'tree');
  const rock = findResource(state, 'rock');
  const berry = findResource(state, 'berry');
  const grass = findResource(state, 'grass');
  if (tree) placeNear(state, tree, 150, -90);
  if (rock) placeNear(state, rock, -180, 60);
  if (berry) placeNear(state, berry, 120, 130);
  if (grass) placeNear(state, grass, -120, -140);

  if (name === 'start') {
    return { screen: 'title', best: 3 };
  }
  if (name === 'day') {
    // Midday gathering: the survivor mid-swing beside a pine, axe raised.
    state.player.swing = 0.14;
    state.player.facingX = 0.8;
    state.player.facingY = -0.6;
    state.message = 'Chopped pine. +2 wood.';
    state.messageTimer = 99;
    return { screen: 'play', best: 3 };
  }
  if (name === 'night') {
    // Deep night: campfire lit, two wolves closing in through the dark.
    state.clock = DAY.seconds * 0.8;
    state.day = 1;
    state.score = 210;
    state.player.health = 64;
    state.player.hunger = 48;
    buildCampfire(state, 130, 90);
    addWolf(state, -220, -60, 60);
    addWolf(state, 260, 140, 34);
    state.message = 'Night falls — the wolves are coming. Stay near your fire.';
    state.messageTimer = 99;
    return { screen: 'play', best: 3 };
  }
  if (name === 'build') {
    // Dusk: campfire and spike fence standing, the survivor safe inside.
    state.clock = DAY.seconds * 0.6;
    state.day = 2;
    state.score = 340;
    state.player.health = 92;
    state.player.hunger = 66;
    buildCampfire(state, 110, 70);
    buildFence(state, -60, -130);
    buildFence(state, 170, -110);
    state.wolvesDrivenOff = 2;
    state.built = 3;
    state.gathered = 9;
    state.message = 'Campfire built — its light holds the wolves back.';
    state.messageTimer = 99;
    return { screen: 'play', best: 3 };
  }
  return { screen: 'play', best: 3 };
}

export { GATHER, CRAFT };
