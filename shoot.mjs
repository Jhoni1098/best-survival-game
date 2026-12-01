// Headless play-test + screenshot run for Emberfall Vale, using Chrome DevTools
// Protocol over node's built-in WebSocket client. Serves game/ on :8091, loads
// each staged shot, waits for window.__shotReady, records console errors, and
// saves a JPEG screenshot. Exits non-zero if any page error appears.
import { execFile, spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const CHROME = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1148/chrome-linux/headless_shell';
const PORT = 9223;
const SERVER_PORT = 8091;
const SHOTS = [
  { name: '1-title.jpg', query: '?shot=start&seed=7' },
  { name: '2-day.jpg', query: '?shot=day&seed=7' },
  { name: '3-night.jpg', query: '?shot=night&seed=7' },
  { name: '4-build.jpg', query: '?shot=build&seed=7' },
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function getJson(url) {
  const res = await fetch(url);
  return res.json();
}

function launchChrome() {
  return spawn(CHROME, [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    `--remote-debugging-port=${PORT}`,
    '--window-size=1280,720',
    '--hide-scrollbars',
    'about:blank',
  ], { stdio: 'ignore' });
}

async function main() {
  const server = spawn('node', ['serve.ts', '--port', String(SERVER_PORT)], {
    cwd: '/home/hatch/workspace/makefun/best-survival-game',
    stdio: 'ignore',
  });
  await sleep(1500);
  const chrome = launchChrome();
  await sleep(2500);

  const targets = await getJson(`http://127.0.0.1:${PORT}/json`);
  const page = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });

  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      errors.push(`exception: ${msg.params.exceptionDetails.text} ${msg.params.exceptionDetails.exception?.description ?? ''}`);
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      errors.push(`console.error: ${msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ')}`);
    }
    if (msg.method === 'Network.loadingFailed') {
      errors.push(`network failed: ${msg.params.errorText}`);
    }
  };
  function send(method, params = {}) {
    return new Promise((resolve) => {
      const mid = ++id;
      pending.set(mid, resolve);
      ws.send(JSON.stringify({ id: mid, method, params }));
    });
  }

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

  // 1. Live play test: load the game plain, press Enter, let it run 4 seconds.
  await send('Page.navigate', { url: `http://127.0.0.1:${SERVER_PORT}/` });
  await sleep(2500);
  const ready = await send('Runtime.evaluate', { expression: `typeof window.__shotReady`, returnByValue: true });
  console.log('plain load ok, shotReady type:', ready.result?.result?.value);
  // Start the game with Enter, then move a little with W/A keys.
  for (const code of ['Enter']) {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: 'Enter', windowsVirtualKeyCode: 13 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: 'Enter', windowsVirtualKeyCode: 13 });
  }
  await sleep(500);
  for (const code of ['KeyW', 'KeyD']) {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: code.toLowerCase() });
  }
  await sleep(2000);
  for (const code of ['KeyW', 'KeyD']) {
    await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: code.toLowerCase() });
  }
  const live = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
  writeFileSync('/tmp/emberfall-live.jpg', Buffer.from(live.result.data, 'base64'));
  const liveState = await send('Runtime.evaluate', { expression: `document.getElementById('status').textContent`, returnByValue: true });
  console.log('live status:', liveState.result?.result?.value);

  // 2. Staged screenshots.
  for (const shot of SHOTS) {
    await send('Page.navigate', { url: `http://127.0.0.1:${SERVER_PORT}/${shot.query}` });
    let readyFlag = false;
    for (let i = 0; i < 40 && !readyFlag; i += 1) {
      await sleep(250);
      const r = await send('Runtime.evaluate', { expression: `window.__shotReady === true`, returnByValue: true });
      readyFlag = r.result?.result?.value === true;
    }
    if (!readyFlag) throw new Error(`shot ${shot.name} never became ready`);
    const snap = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
    writeFileSync(`/home/hatch/workspace/makefun/best-survival-game/screenshots/${shot.name}`, Buffer.from(snap.result.data, 'base64'));
    console.log('saved', shot.name);
  }

  ws.close();
  chrome.kill();
  server.kill();
  await sleep(500);
  if (errors.length > 0) {
    console.error('PAGE ERRORS:');
    for (const e of errors) console.error(' -', e);
    process.exitCode = 1;
  } else {
    console.log('NO PAGE ERRORS');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
