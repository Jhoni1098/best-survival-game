// Synthesised sound, no audio files: a few oscillator blips through WebAudio.
// The context starts on the first user gesture, so the title screen stays silent
// until the player clicks or presses a key.
let context = null;

function ensureContext() {
  if (context) return context;
  try {
    const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContextClass) return null;
    context = new AudioContextClass();
  } catch {
    return null;
  }
  return context;
}

function blip(frequency, seconds, type, gainValue, slideTo) {
  const audio = ensureContext();
  if (!audio) return;
  if (audio.state === 'suspended') void audio.resume();
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, audio.currentTime);
  if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, audio.currentTime + seconds);
  gain.gain.setValueAtTime(gainValue, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + seconds);
  oscillator.connect(gain);
  gain.connect(audio.destination);
  oscillator.start();
  oscillator.stop(audio.currentTime + seconds);
}

export function unlockSound() {
  ensureContext();
}

export function playChop() {
  blip(190, 0.09, 'square', 0.05, 120);
}

export function playPickup() {
  blip(660, 0.08, 'sine', 0.06, 990);
}

export function playCraft() {
  blip(330, 0.12, 'triangle', 0.07, 520);
  setTimeout(() => blip(520, 0.12, 'triangle', 0.06, 780), 90);
}

export function playHurt() {
  blip(140, 0.22, 'sawtooth', 0.09, 70);
}

export function playWolfDown() {
  blip(300, 0.16, 'sawtooth', 0.07, 90);
}

export function playEat() {
  blip(440, 0.1, 'sine', 0.06, 560);
}

export function playNight() {
  blip(220, 0.5, 'sine', 0.05, 110);
}

export function playDenied() {
  blip(160, 0.12, 'square', 0.05, 120);
}
