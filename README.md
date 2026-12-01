# Emberfall Vale — a survival game

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Jhoni1098/best-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Jhoni1098/best-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A complete 2D survival game that runs in a desktop browser from static files, no network request. You are the last survivor of Emberfall Vale: gather wood, stone, fibre and berries by day, build campfires and spike fences by dusk, and survive the wolves by night.

## The game

- **A character on a world** — a hooded survivor with a hatchet, moving through a 2200×1600 vale of pine, stone, berry bushes and tall grass. WASD or arrow keys to move, mouse click to gather and to swing.
- **Day and night** — a full day lasts 2½ minutes. Daylight is for gathering; at dusk the light fades, stars come out, and the wolves leave the treeline.
- **Health and hunger** — both shown as bars in the HUD. Hunger drains steadily; eat berries (E) or meat (Q). Starving drains health; standing by a lit campfire with food in your belly slowly heals you.
- **A small inventory** — wood, stone, berries, fibre and meat, counted in the bottom bar.
- **Something gathered, something built** — click a pine, rock, berry bush or grass tuft to harvest it; press 1 to raise a campfire (3 wood, 2 stone) whose light slows the wolves, or 2 to raise a spike fence (2 wood, 1 fibre) that hurts wolves that touch it.
- **A threat on screen** — grey wolves hunt you at night, faster in the dark, and bite for 12 damage. Drive one off with your hatchet and it drops meat.

Survive each night to score: +50 a dawn, +25 a wolf driven off, +15 a structure built, +5 a harvest. The run ends when your health reaches zero; your best run (days survived) is kept in local storage.

## How the night works

A full day lasts 2½ minutes. At dusk the light fades and the day counter's sun sinks; in the deep night the vale is dark except for your campfire's glow and the wolves' red eyes. Wolves spawn at nightfall — one more each night — and chase you at up to 108 px/s against your 210 px/s walk, so you can outrun one wolf but not a pack that corners you. They slow to a stalk inside a campfire's glow and hurt themselves on spike fences, so the winning play is to spend the day gathering, raise fire and fence before dusk, and fight from inside the light. Dawn sends the pack back to the treeline and pays +50.

## Files

- `game/index.html` — the page; `game/src/main.js` boots the loop, `world.js` holds the rules, `render.js` draws everything, `input.js` reads keyboard and mouse, `sound.js` synthesises the blips, `shots.js` stages the four screenshot scenes, `config.js` holds the tuning, `random.js` the seeded generator.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the output directory and writes `dossier.json`.
- `vendor/makefun-game.ts` — the kit's dossier library, copied unchanged.
- `screenshots/` — four real renders of the game's own code (see above).

## Play it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No build step, no dependencies, no network.

## Screenshots

The four shots under `screenshots/` are real renders of the game's own code, staged with `?shot=`:

1. `1-title.jpg` — the title screen
2. `2-day.jpg` — midday gathering, hatchet mid-swing beside a pine
3. `3-night.jpg` — deep night, campfire lit, two wolves closing in
4. `4-build.jpg` — dusk, campfire and spike fences standing

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library. Node 22+.

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)</sub>
