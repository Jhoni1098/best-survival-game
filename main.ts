// Emberfall Vale — the hand-in program (Node 22, standard library only).
//
// The game lives in game/ beside this file: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library and no
// network request). This program copies game/ and screenshots/ into /output
// and writes /output/dossier.json, the summary the judge reads, with the
// vendored make.fun library (vendor/makefun-game.ts, the kit's copy unchanged).
//
// Serve the game locally first: copy serve.ts from the kit next to this file
// and run `node serve.ts`, then open http://localhost:8080. To check the
// hand-in outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for
// /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Fail early, in plain words, when the game folder is not beside this file:
// a copy from a wrong directory would otherwise hand in an empty entry.
if (!isDirectory(join(here, 'game'))) {
  console.error('main.ts: game/ is missing beside main.ts — nothing to hand in.');
  process.exitCode = 1;
} else if (!existsSync(join(here, 'game', 'index.html'))) {
  console.error('main.ts: game/index.html is missing — the page a browser opens.');
  process.exitCode = 1;
} else {
  handIn();
}

/** Copy the game and its screenshots, then write the dossier the judge reads. */
function handIn() {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }

  // The scorer's own caps: only text_max_bytes shapes the dossier's bytes; the
  // others refuse an entry the scorer would refuse (more than 4 screenshots or
  // one over 256 KiB; more than 993 files in game/ or 48 MiB of game files, in
  // all, or a path under game/ over 1000 bytes: game/ counts beside /output's
  // own 1000-entry cap, its screenshots/ and dossier.json).
  const caps: DossierCaps = {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  };

  try {
    const dossier = buildDossier(out, caps);
    writeFileSync(join(out, 'dossier.json'), dossier);
    const shotCount = readdirSync(join(out, 'screenshots'), { withFileTypes: true }).filter((entry) => entry.isFile()).length;
    console.log(`main.ts: handed in Emberfall Vale — game/ + ${shotCount} screenshot${shotCount === 1 ? '' : 's'} + dossier.json (${number(dossier.length)} bytes) in ${out}`);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    // buildDossier stops at its first refusal; list every one, each path with
    // the cap it is over, and exit 1. The grader keeps a run's output from you,
    // so a local run (above) is where you read this before you submit.
    console.error(refusalReport(out, caps, err));
    process.exitCode = 1;
  }
}

// ---- dossier refusals, in full: what buildDossier would refuse ----

/** True when `path` is a directory; a missing or unreadable path is not one. */
function isDirectory(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function number(value: number): string {
  return value.toLocaleString('en-US');
}

/**
 * Every refusal buildDossier would make of the hand-in under `dir`, one line
 * each: a cap (`dossier cap:`) with the path over it and what was measured, or
 * another rule a file breaks (`dossier:`). It reads only directory listings
 * and each screenshot's first 8 bytes, and walks game/ the way buildDossier
 * walks it: every file, directory and link is an entry, and the files' sizes
 * are summed.
 */
function dossierRefusals(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  if (!isDirectory(gameDir)) {
    found.push('dossier: game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
  } else {
    const files: { path: string; bytes: number }[] = [];
    let entries = 0;
    let totalBytes = 0;
    const longPaths: string[] = [];
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      let listing;
      try {
        listing = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
      } catch {
        found.push(`dossier: game/${rel === '' ? '' : `${rel}/`} cannot be read`);
        continue;
      }
      for (const entry of listing) {
        const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
        if (Buffer.byteLength(path) > GAME_PATH_MAX_BYTES) {
          longPaths.push(`dossier cap: game/${path} is a path of ${number(Buffer.byteLength(path))} bytes (max ${number(GAME_PATH_MAX_BYTES)})`);
        }
        entries += 1;
        const full = join(gameDir, path);
        const st = lstatSync(full);
        if (st.isDirectory()) stack.push(path);
        else if (st.isFile()) {
          files.push({ path, bytes: st.size });
          totalBytes += st.size;
        } else {
          found.push(`dossier: game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
        }
      }
    }
    found.push(...longPaths.slice(0, 5));
    if (longPaths.length > 5) found.push(`dossier cap: ... and ${number(longPaths.length - 5)} more paths under game/ over ${number(GAME_PATH_MAX_BYTES)} bytes`);
    if (entries > caps.game_max_files) found.push(`dossier cap: game/ has ${number(entries)} files and directories (max ${number(caps.game_max_files)})`);
    if (totalBytes > caps.game_max_bytes) found.push(`dossier cap: game/'s files come to ${number(totalBytes)} bytes (max ${number(caps.game_max_bytes)})`);
    const index = files.find((file) => file.path === 'index.html');
    if (index === undefined) found.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
    else if (index.bytes > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: game/index.html is ${number(index.bytes)} bytes (max ${number(INDEX_HTML_MAX_BYTES)})`);
  }

  // screenshots/: its plain files whose names do not start with '.', in name
  // order, as buildDossier reads them. The first by name is the cover.
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDirectory(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    let names: string[];
    try {
      names = readdirSync(shotsDir, { withFileTypes: true })
        .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
        .map((entry) => entry.name)
        .sort();
    } catch {
      found.push('dossier: screenshots/ cannot be read');
      names = [];
    }
    if (names.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (names.length > maxShots) found.push(`dossier cap: screenshots/ has ${number(names.length)} files (max ${number(maxShots)}): ${names.join(', ')}`);
    const pngHead = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of names) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      if (lstatSync(path).size > maxShotBytes) {
        found.push(`dossier cap: screenshots/${name} is ${number(lstatSync(path).size)} bytes (max ${number(maxShotBytes)})`);
      }
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      if (!head.equals(pngHead) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
      }
    }
  }
  return found;
}

/** What main.ts prints on stderr when buildDossier refuses: every refusal dossierRefusals finds, then buildDossier's own words. */
function refusalReport(dir: string, caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = dossierRefusals(dir, caps);
  } catch {
    // A file that went away mid-walk: buildDossier's own words below still name what it refused.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
