// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused
// and game over. Clicks are translated from canvas pixels to world coordinates
// through the camera before the world sees them.
//
// ?seed=N fixes the vale's layout. ?shot=start|day|night|build (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CHOP, EVENT_CRAFT, EVENT_DENIED, EVENT_EAT, EVENT_HURT, EVENT_NIGHT, EVENT_OVER, EVENT_PICKUP, EVENT_WOLF_DOWN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { playChop, playCraft, playDenied, playEat, playHurt, playNight, playPickup, playWolfDown, unlockSound } from './sound.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best run then lasts this visit only.
  }
}

function describeEvents(events) {
  if (events & EVENT_CHOP) playChop();
  if (events & EVENT_PICKUP) playPickup();
  if (events & EVENT_CRAFT) playCraft();
  if (events & EVENT_HURT) playHurt();
  if (events & EVENT_WOLF_DOWN) playWolfDown();
  if (events & EVENT_EAT) playEat();
  if (events & EVENT_NIGHT) playNight();
  if (events & EVENT_DENIED) playDenied();
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  // Actions that arrive on a frame with no fixed step wait for the next one
  // instead of being dropped; screen keys are taken out as they are handled.
  let carryActions = [];
  // Clicks, like actions, wait for the next fixed step when one is not due.
  let carryClicks = [];

  function screenToWorld(point) {
    const cam = renderer.cameraFor(world.state);
    return { x: point.x + cam.x, y: point.y + cam.y };
  }

  function frame(now) {
    const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    accumulator += elapsed;
    carryActions.push(...input.drainActions());
    const rawClicks = input.drainClicks();
    const clicks = rawClicks.map(screenToWorld);
    carryClicks.push(...clicks);

    const keptActions = [];
    for (const action of carryActions) {
      if (action === ACTION_PAUSE && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
        screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
      } else if (action === ACTION_RESTART && (screen === SCREEN_OVER || screen === SCREEN_PAUSED)) {
        world.reset();
        screen = SCREEN_PLAY;
      } else if (action === ACTION_CONFIRM && screen === SCREEN_TITLE) {
        unlockSound();
        screen = SCREEN_PLAY;
      } else {
        keptActions.push(action);
      }
    }
    carryActions = keptActions;
    if (screen === SCREEN_TITLE && carryClicks.length > 0) {
      unlockSound();
      screen = SCREEN_PLAY;
      carryClicks.length = 0;
    }

    if (screen === SCREEN_PLAY) {
      let events = 0;
      while (accumulator >= STEP) {
        events |= world.step(input.moveVector(), carryClicks.splice(0, carryClicks.length), carryActions.splice(0, carryActions.length), STEP);
        accumulator -= STEP;
        if (world.state.over) break;
      }
      describeEvents(events);
      if (world.state.over) {
        screen = SCREEN_OVER;
        if (world.state.day > best) {
          best = world.state.day;
          saveBest(best);
        }
      }
    } else {
      accumulator = 0;
    }

    const dayText = `Day ${world.state.day} · Score ${world.state.score} · ${world.state.wolvesDrivenOff} wolves driven off`;
    if (status.textContent !== dayText) status.textContent = dayText;
    renderer.draw(world.state, screen, best);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
