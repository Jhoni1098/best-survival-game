// Every pixel Emberfall Vale shows: the vale floor, its trees and rocks, the
// campfire glow, the wolves, the survivor, and the whole HUD. The renderer only
// reads state — it never changes it — so a staged screenshot is just a state
// handed to draw().

import { GATHER, PLAYER, VIEW, WOLF, WORLD } from './config.js';
import { nightFactor } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;

  function cameraFor(state) {
    const p = state.player;
    return {
      x: clamp(p.x - VIEW.width / 2, 0, WORLD.width - VIEW.width),
      y: clamp(p.y - VIEW.height / 2, 0, WORLD.height - VIEW.height),
    };
  }

  function drawGround(cam, clock) {
    const night = nightFactor(clock);
    // Two grass tones in a checker of soft patches, plus dirt clearings.
    const tile = 110;
    const startX = Math.floor(cam.x / tile) * tile;
    const startY = Math.floor(cam.y / tile) * tile;
    for (let x = startX; x < cam.x + VIEW.width + tile; x += tile) {
      for (let y = startY; y < cam.y + VIEW.height + tile; y += tile) {
        const even = (Math.floor(x / tile) + Math.floor(y / tile)) % 2 === 0;
        ctx.fillStyle = even ? '#5c8639' : '#587c36';
        ctx.fillRect(x - cam.x, y - cam.y, tile, tile);
      }
    }
    // Dirt clearings, placed by a hash of tile position so they never move.
    for (let x = startX; x < cam.x + VIEW.width + tile; x += tile) {
      for (let y = startY; y < cam.y + VIEW.height + tile; y += tile) {
        const hash = ((Math.floor(x / tile) * 73856093) ^ (Math.floor(y / tile) * 19349663)) >>> 0;
        if (hash % 5 === 0) {
          ctx.fillStyle = '#8a6b45';
          ctx.beginPath();
          ctx.ellipse(x - cam.x + tile / 2, y - cam.y + tile / 2, 46, 30, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        if (hash % 7 === 0) {
          ctx.fillStyle = '#6d9c46';
          ctx.beginPath();
          ctx.ellipse(x - cam.x + 30, y - cam.y + 70, 22, 12, 0.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    void night;
  }

  function drawResource(resource, cam, clock) {
    if (resource.regrow > 0) {
      // A stripped stump or shoot, growing back.
      ctx.fillStyle = '#7a5a35';
      ctx.beginPath();
      ctx.arc(resource.x - cam.x, resource.y - cam.y, 7, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const x = resource.x - cam.x;
    const y = resource.y - cam.y;
    const sway = Math.sin(clock * 1.4 + resource.sway) * 2;
    if (resource.kind === 'tree') {
      ctx.fillStyle = '#6b4a2b';
      ctx.fillRect(x - 5, y - 6, 10, 26);
      ctx.fillStyle = '#2f6b2a';
      ctx.beginPath();
      ctx.arc(x + sway, y - 22, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3a7d33';
      ctx.beginPath();
      ctx.arc(x - 12 + sway, y - 10, 17, 0, Math.PI * 2);
      ctx.arc(x + 13 + sway, y - 12, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#57a047';
      ctx.beginPath();
      ctx.arc(x - 6 + sway, y - 30, 9, 0, Math.PI * 2);
      ctx.fill();
    } else if (resource.kind === 'rock') {
      ctx.fillStyle = '#8d8d94';
      ctx.beginPath();
      ctx.moveTo(x - 20, y + 8);
      ctx.lineTo(x - 12, y - 16);
      ctx.lineTo(x + 6, y - 20);
      ctx.lineTo(x + 20, y - 2);
      ctx.lineTo(x + 14, y + 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#b9b9c0';
      ctx.beginPath();
      ctx.moveTo(x - 12, y - 16);
      ctx.lineTo(x + 6, y - 20);
      ctx.lineTo(x + 2, y - 6);
      ctx.lineTo(x - 8, y - 4);
      ctx.closePath();
      ctx.fill();
    } else if (resource.kind === 'berry') {
      ctx.fillStyle = '#2c5c26';
      ctx.beginPath();
      ctx.arc(x - 10, y, 14, 0, Math.PI * 2);
      ctx.arc(x + 11, y - 2, 14, 0, Math.PI * 2);
      ctx.arc(x, y - 12, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d23b4e';
      for (const [dx, dy] of [[-12, -4], [4, -14], [12, 2], [-2, 4], [8, -6]]) {
        ctx.beginPath();
        ctx.arc(x + dx, y + dy, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Tall grass tuft — fibre.
      ctx.strokeStyle = '#c9d94a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (const dx of [-12, -5, 2, 9, 14]) {
        ctx.moveTo(x + dx, y + 8);
        ctx.quadraticCurveTo(x + dx + 3, y - 8, x + dx + 8 + sway, y - 18);
      }
      ctx.stroke();
    }
  }

  function drawStructure(structure, cam, clock) {
    const x = structure.x - cam.x;
    const y = structure.y - cam.y;
    if (structure.kind === 'campfire') {
      // Warm light pool under the fire, drawn before the night overlay.
      const glow = ctx.createRadialGradient(x, y, 8, x, y, 190);
      glow.addColorStop(0, 'rgba(255, 176, 66, 0.55)');
      glow.addColorStop(1, 'rgba(255, 176, 66, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, 190, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7d7d84';
      for (let i = 0; i < 7; i += 1) {
        const angle = (i / 7) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(x + Math.cos(angle) * 22, y + Math.sin(angle) * 14, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#5a3a1e';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x - 14, y + 4);
      ctx.lineTo(x + 14, y - 4);
      ctx.moveTo(x + 14, y + 4);
      ctx.lineTo(x - 14, y - 4);
      ctx.stroke();
      const flicker = Math.sin(structure.flame) * 3 + Math.sin(structure.flame * 2.7) * 2;
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath();
      ctx.moveTo(x - 10, y);
      ctx.quadraticCurveTo(x - 12, y - 22 - flicker, x, y - 30 - flicker);
      ctx.quadraticCurveTo(x + 12, y - 22 - flicker, x + 10, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.moveTo(x - 5, y);
      ctx.quadraticCurveTo(x - 6, y - 14, x, y - 19 - flicker * 0.5);
      ctx.quadraticCurveTo(x + 6, y - 14, x + 5, y);
      ctx.closePath();
      ctx.fill();
      void clock;
    } else {
      // Spike fence: crossed sharpened stakes.
      ctx.strokeStyle = '#8a5a28';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      for (const [dx, tilt] of [[-14, -0.5], [0, 0.4], [14, -0.35]]) {
        ctx.beginPath();
        ctx.moveTo(x + dx, y + 12);
        ctx.lineTo(x + dx + tilt * 30, y - 18);
        ctx.stroke();
      }
      ctx.strokeStyle = '#6b4420';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x - 20, y + 2);
      ctx.lineTo(x + 20, y + 2);
      ctx.stroke();
    }
  }

  function drawWolf(wolf, cam, clock) {
    const x = wolf.x - cam.x;
    const y = wolf.y - cam.y;
    const bob = Math.sin(clock * 8 + wolf.howl) * 1.5;
    ctx.fillStyle = wolf.hurt > 0 ? '#c9c9cf' : '#6f6f78';
    ctx.beginPath();
    ctx.ellipse(x, y + bob, 22, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head, ears, snout, tail.
    ctx.beginPath();
    ctx.arc(x + 20, y - 4 + bob, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 14, y - 12 + bob);
    ctx.lineTo(x + 17, y - 22 + bob);
    ctx.lineTo(x + 21, y - 12 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 28, y - 6 + bob);
    ctx.lineTo(x + 38, y - 2 + bob);
    ctx.lineTo(x + 28, y + 2 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#6f6f78';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 20, y + bob);
    ctx.quadraticCurveTo(x - 32, y - 6 + bob, x - 28, y - 14 + bob);
    ctx.stroke();
    // Eyes glow at night.
    const night = nightFactor(clock);
    ctx.fillStyle = night > 0.4 ? '#ff3b30' : '#1c1c22';
    ctx.beginPath();
    ctx.arc(x + 23, y - 6 + bob, 2.2, 0, Math.PI * 2);
    ctx.fill();
    // Health pips above a hurt wolf.
    if (wolf.health < WOLF.maxHealth) {
      ctx.fillStyle = '#20242a';
      ctx.fillRect(x - 18, y - 34 + bob, 36, 5);
      ctx.fillStyle = '#e5484d';
      ctx.fillRect(x - 18, y - 34 + bob, 36 * (wolf.health / WOLF.maxHealth), 5);
    }
  }

  function drawPlayer(player, cam, clock) {
    const x = player.x - cam.x;
    const y = player.y - cam.y;
    const blink = player.hurt > 0 && Math.floor(clock * 12) % 2 === 0;
    const walk = player.moving ? Math.sin(clock * 10) * 3 : 0;
    ctx.save();
    if (blink) ctx.globalAlpha = 0.45;
    // Cloak, hood, face, satchel — the survivor of Emberfall Vale.
    ctx.fillStyle = '#3d5a80';
    ctx.beginPath();
    ctx.moveTo(x, y - 26);
    ctx.lineTo(x - 15, y + 14 + walk);
    ctx.lineTo(x + 15, y + 14 - walk);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2c4361';
    ctx.beginPath();
    ctx.arc(x, y - 18, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(x + player.facingX * 3, y - 17, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a4a21';
    ctx.fillRect(x - 11, y - 2, 6, 9);
    // The hatchet, raised while swinging.
    const armAngle = player.swing > 0 ? -1.2 + (1 - player.swing / PLAYER.swingSeconds) * 2.2 : 0.5;
    ctx.save();
    ctx.translate(x + player.facingX * 10, y + 2);
    ctx.rotate(armAngle * (player.facingX < 0 ? -1 : 1));
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(16, -6);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.moveTo(16, -12);
    ctx.lineTo(26, -6);
    ctx.lineTo(16, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  function bar(x, y, w, h, fraction, fill, label) {
    ctx.fillStyle = 'rgba(10, 14, 20, 0.72)';
    roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 6);
    ctx.fill();
    ctx.fillStyle = '#20242a';
    roundRect(ctx, x, y, w, h, 4);
    ctx.fill();
    ctx.fillStyle = fill;
    if (fraction > 0) {
      roundRect(ctx, x, y, w * clamp(fraction, 0, 1), h, 4);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 8, y + h / 2 + 0.5);
  }

  function drawHud(state, screen) {
    const p = state.player;
    const inv = state.inventory;
    ctx.textBaseline = 'alphabetic';
    // Top-left: health and hunger.
    bar(18, 16, 260, 22, p.health / PLAYER.maxHealth, p.health < 30 ? '#e5484d' : '#43b581', `Health ${Math.ceil(p.health)}`);
    bar(18, 46, 260, 22, p.hunger / PLAYER.maxHunger, p.hunger < 30 ? '#e8a13a' : '#e8c33a', `Hunger ${Math.ceil(p.hunger)}`);
    // Top-right: day and the sun/moon dial.
    const t = (state.clock % 150) / 150;
    ctx.fillStyle = 'rgba(10, 14, 20, 0.72)';
    roundRect(ctx, VIEW.width - 238, 14, 220, 56, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Day ${state.day}`, VIEW.width - 224, 38);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#c8ccd4';
    const phase = t < 0.55 ? 'Daytime' : t < 0.66 ? 'Dusk' : t < 0.94 ? 'Night — wolves hunt' : 'Dawn';
    ctx.fillText(phase, VIEW.width - 224, 58);
    // Dial: a sun or moon travelling an arc.
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(VIEW.width - 52, 44, 18, Math.PI, 0);
    ctx.stroke();
    const angle = Math.PI + t * Math.PI;
    const dotX = VIEW.width - 52 + Math.cos(angle) * 18;
    const dotY = 44 - Math.sin(angle) * 18;
    ctx.fillStyle = t >= 0.55 && t < 0.94 ? '#e8e8f0' : '#ffd23e';
    ctx.beginPath();
    ctx.arc(dotX, dotY, 6, 0, Math.PI * 2);
    ctx.fill();
    // Score, top centre.
    ctx.fillStyle = 'rgba(10, 14, 20, 0.72)';
    roundRect(ctx, VIEW.width / 2 - 90, 14, 180, 30, 10);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Score ${state.score}`, VIEW.width / 2, 35);
    // Bottom: inventory slots.
    const slots = [
      ['Wood', inv.wood, '#8a5a28'],
      ['Stone', inv.stone, '#8d8d94'],
      ['Berries', inv.berry, '#d23b4e'],
      ['Fibre', inv.fiber, '#c9d94a'],
      ['Meat', inv.meat, '#b06a4a'],
    ];
    const slotW = 118;
    const totalW = slots.length * slotW + (slots.length - 1) * 8;
    let x = (VIEW.width - totalW) / 2;
    const y = VIEW.height - 62;
    ctx.font = 'bold 15px system-ui, sans-serif';
    for (const [label, count, color] of slots) {
      ctx.fillStyle = 'rgba(10, 14, 20, 0.78)';
      roundRect(ctx, x, y, slotW, 46, 9);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.fillRect(x + 8, y + 8, 10, 30);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.fillText(label, x + 24, y + 20);
      ctx.fillStyle = count > 0 ? '#ffd23e' : '#8a8f98';
      ctx.font = 'bold 17px system-ui, sans-serif';
      ctx.fillText(String(count), x + 24, y + 38);
      ctx.font = 'bold 15px system-ui, sans-serif';
      x += slotW + 8;
    }
    // Craft hints, bottom-left.
    ctx.fillStyle = 'rgba(10, 14, 20, 0.72)';
    roundRect(ctx, 18, VIEW.height - 62, 268, 46, 9);
    ctx.fill();
    ctx.fillStyle = '#e8e8f0';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('1 Campfire (3 wood, 2 stone)', 30, VIEW.height - 44);
    ctx.fillText('2 Spike fence (2 wood, 1 fibre)', 30, VIEW.height - 26);
    ctx.fillText('E eat berry · Q eat meat · WASD move', 30, VIEW.height - 76);
    // Toast message.
    if (state.messageTimer > 0 && state.message) {
      ctx.font = 'bold 16px system-ui, sans-serif';
      const width = ctx.measureText(state.message).width + 28;
      ctx.fillStyle = 'rgba(10, 14, 20, 0.8)';
      roundRect(ctx, (VIEW.width - width) / 2, 88, width, 34, 9);
      ctx.fill();
      ctx.fillStyle = '#ffd23e';
      ctx.textAlign = 'center';
      ctx.fillText(state.message, VIEW.width / 2, 111);
    }
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(8, 10, 16, 0.55)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Paused', VIEW.width / 2, VIEW.height / 2 - 10);
      ctx.font = '17px system-ui, sans-serif';
      ctx.fillStyle = '#c8ccd4';
      ctx.fillText('Press P or Esc to carry on', VIEW.width / 2, VIEW.height / 2 + 26);
    }
  }

  function drawTitle(state, best) {
    ctx.fillStyle = '#1d2b1a';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // A painted vale behind the title: hills, pines, a rising sun.
    const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    gradient.addColorStop(0, '#f7c873');
    gradient.addColorStop(0.55, '#8fae5a');
    gradient.addColorStop(1, '#3d5a2e');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffdf6e';
    ctx.beginPath();
    ctx.arc(VIEW.width - 260, 150, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2f6b2a';
    for (let i = 0; i < 14; i += 1) {
      const x = 60 + i * 88 + (i % 3) * 22;
      const y = 470 + (i % 4) * 26;
      ctx.beginPath();
      ctx.moveTo(x, y - 90);
      ctx.lineTo(x - 34, y);
      ctx.lineTo(x + 34, y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(10, 14, 20, 0.62)';
    roundRect(ctx, VIEW.width / 2 - 430, 130, 860, 300, 18);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('EMBERFALL VALE', VIEW.width / 2, 225);
    ctx.fillStyle = '#ffffff';
    ctx.font = '21px system-ui, sans-serif';
    ctx.fillText('Gather by day. Build by dusk. Survive the wolves by night.', VIEW.width / 2, 272);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = '#c8ccd4';
    ctx.fillText('WASD / arrows to move · Click to gather and to swing your hatchet', VIEW.width / 2, 318);
    ctx.fillText('1 campfire · 2 spike fence · E eat berries · Q eat meat · P pause', VIEW.width / 2, 346);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Click or press Enter to begin', VIEW.width / 2, 398);
    if (best > 0) {
      ctx.fillStyle = '#c8ccd4';
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillText(`Best run: ${best} day${best === 1 ? '' : 's'} survived`, VIEW.width / 2, 462);
    }
    void state;
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(12, 8, 8, 0.78)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#e5484d';
    ctx.font = 'bold 56px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('The vale claims you', VIEW.width / 2, 250);
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(`You survived ${state.day} day${state.day === 1 ? '' : 's'} · Score ${state.score} · ${state.wolvesDrivenOff} wolves driven off`, VIEW.width / 2, 310);
    ctx.fillText(`Built ${state.built} structure${state.built === 1 ? '' : 's'} · gathered ${state.gathered} times`, VIEW.width / 2, 344);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Press R to try again', VIEW.width / 2, 398);
    if (best > 0) {
      ctx.fillStyle = '#c8ccd4';
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillText(`Best run: ${best} day${best === 1 ? '' : 's'} survived`, VIEW.width / 2, 438);
    }
  }

  function draw(state, screen, best) {
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    const cam = cameraFor(state);
    drawGround(cam, state.clock);
    // Draw in depth order: structures and resources sorted by y, then wolves,
    // then the player, so nearer things overlap farther ones.
    const drawables = [];
    for (const resource of state.resources) drawables.push({ y: resource.y, draw: () => drawResource(resource, cam, state.clock) });
    for (const structure of state.structures) drawables.push({ y: structure.y, draw: () => drawStructure(structure, cam, state.clock) });
    drawables.sort((a, b) => a.y - b.y);
    for (const item of drawables) item.draw();
    const creatures = [...state.wolves.map((w) => ({ y: w.y, wolf: w })), { y: state.player.y, wolf: null }];
    creatures.sort((a, b) => a.y - b.y);
    for (const creature of creatures) {
      if (creature.wolf) drawWolf(creature.wolf, cam, state.clock);
      else drawPlayer(state.player, cam, state.clock);
    }
    // Night falls over the vale; firelight already glows beneath it.
    const night = nightFactor(state.clock);
    if (night > 0) {
      ctx.fillStyle = `rgba(8, 12, 38, ${0.52 * night})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      if (night > 0.55) {
        ctx.fillStyle = `rgba(255, 255, 255, ${0.75 * (night - 0.55)})`;
        for (let i = 0; i < 60; i += 1) {
          const hash = (i * 2654435761) >>> 0;
          const sx = (hash % 1280) / 1280 * VIEW.width;
          const sy = ((hash >>> 8) % 300) / 300 * 300;
          ctx.fillRect(sx, sy, 2, 2);
        }
      }
    }
    drawHud(state, screen);
    if (screen === SCREEN_OVER) drawOver(state, best);
  }

  return { draw, cameraFor };
}
