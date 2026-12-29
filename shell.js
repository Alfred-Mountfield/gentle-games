// The parts every game shares: home screen, touch, saving, sound, hints and options.
const $ = id => document.getElementById(id);
const canvas = $('board'), ctx = canvas.getContext('2d');
const GAMES = [Arrows, Garden, Tiles, Solitaire, Words];

const read = (key, fallback) => { try { return Object.assign(fallback, JSON.parse(localStorage.getItem(key))); } catch { return fallback; } };
const write = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} };
const settings = read('gentle-games', { sound: read('gentle-games.arrows', { sound: true }).sound });

let game = null, save, size, wonAt = 0, wonShown = false;
const state = () => (save.at[save.size] ||= { n: 1 });
const Shell = {
  store: () => write('gentle-games.' + game.id, save),
  note: (...a) => note(...a),
  // A line of help under the title; an empty one goes back to the usual tip.
  say(text) { $('tip').textContent = text || game.tip; $('tip').style.visibility = text || state().n <= 2 ? '' : 'hidden'; },
  finish(delay) { wonAt = performance.now() + delay; setTimeout(() => note([392, 523, 659, 784], 0.16), delay / 2); redraw(); },
};

// The address ends in #arrows, #garden or #tiles, so the tablet's Back button returns to the home screen.
function route() {
  const next = GAMES.find(g => '#' + g.id === location.hash) || null;
  presses.clear();
  $('menu').hidden = $('won').hidden = true;
  wonAt = 0;
  game = next;
  $('home').hidden = !!game;
  $('app').hidden = !game;
  if (!game) return;
  save = read('gentle-games.' + game.id, { size: 'small', at: {} });
  $('undo').hidden = !game.undo;
  document.querySelectorAll('.size').forEach(b => { b.hidden = !!game.oneSize; });
  loadPuzzle();
}
function loadPuzzle() {
  const s = state();
  wonAt = 0;
  $('won').hidden = true;
  game.load(save.size, s);
  $('title').textContent = game.name + ' ' + s.n;
  Shell.say('');
  layout();
  if (game.done()) Shell.finish(600);
}
function layout() {
  if (!game) return;
  const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = r.width * dpr;
  canvas.height = r.height * dpr;
  size = { W: r.width, H: r.height, dpr };
  game.layout(r.width, r.height);
  redraw();
}

// ---- drawing: only runs while something is changing
let queued = false;
function redraw() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
function frame(now) {
  queued = false;
  if (!game) return;
  ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
  ctx.clearRect(0, 0, size.W, size.H);
  let busy = game.draw(ctx, now, [...presses.values()].map(p => p.item));
  if (wonAt) { if (now >= wonAt) { wonAt = 0; openPanel('won'); } else busy = true; }
  if (busy) redraw();
}

// ---- touch: the piece is chosen where the finger lands, and moves when the finger lifts
const presses = new Map();
let lastTap = { t: -1e9, x: 0, y: 0 };
canvas.addEventListener('pointerdown', e => {
  if (!game || wonAt || Math.max(e.width, e.height) > 110) return; // a resting palm
  const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  if (e.timeStamp - lastTap.t < game.repeatMs && Math.hypot(x - lastTap.x, y - lastTap.y) < game.reach()) return; // a shaky repeat
  const item = game.pick(x, y);
  if (item < 0) return;
  try { canvas.setPointerCapture(e.pointerId); } catch {}
  presses.set(e.pointerId, { item, x, y, t: e.timeStamp });
  redraw();
});
canvas.addEventListener('pointerup', e => {
  const p = presses.get(e.pointerId);
  if (!p) return;
  presses.delete(e.pointerId);
  redraw();
  const r = canvas.getBoundingClientRect();
  const drift = Math.hypot(e.clientX - r.left - p.x, e.clientY - r.top - p.y);
  if (wonAt || drift > game.reach() || e.timeStamp - p.t > 4000) return; // a slide away, or a hand left resting
  lastTap = { t: e.timeStamp, x: p.x, y: p.y };
  game.tap(p.item);
});
canvas.addEventListener('pointercancel', e => { presses.delete(e.pointerId); redraw(); });
addEventListener('contextmenu', e => e.preventDefault());

// ---- buttons
let panelAt = -1e9;
function openPanel(id) { panelAt = performance.now(); $(id).hidden = false; }
// Buttons on a screen that has only just appeared ignore taps meant for the last one.
const press = (el, fn) => el.addEventListener('click', () => { if (performance.now() - panelAt > 500) fn(); });

GAMES.forEach(g => {
  const b = document.createElement('button'), c = document.createElement('canvas');
  c.width = c.height = 400;
  g.cover(c.getContext('2d'), 400);
  b.id = 'play-' + g.id;
  b.append(c, g.name);
  press(b, () => { panelAt = performance.now(); location.hash = g.id; });
  $('games').append(b);
});
press($('leave'), () => { panelAt = performance.now(); if (history.state === 'in') history.back(); else location.hash = ''; });
press($('hint'), () => { if (!wonAt) { game.hint(); redraw(); } });
press($('undo'), () => { if (!wonAt) { game.undo(); redraw(); } });
press($('next'), () => { save.at[save.size] = { n: state().n + 1 }; Shell.store(); panelAt = performance.now(); loadPuzzle(); });
function showOptions() {
  document.querySelectorAll('[data-size]').forEach(b => b.setAttribute('aria-pressed', b.dataset.size === save.size));
  $('sound').textContent = settings.sound ? 'Turn sound off' : 'Turn sound on';
}
press($('options'), () => { if (!wonAt) { showOptions(); openPanel('menu'); } });
press($('back'), () => { $('menu').hidden = true; });
press($('sound'), () => { settings.sound = !settings.sound; write('gentle-games', settings); showOptions(); note([523], 0.16); });
document.querySelectorAll('[data-size]').forEach(b => press(b, () => {
  $('menu').hidden = true;
  if (b.dataset.size !== save.size) { save.size = b.dataset.size; Shell.store(); loadPuzzle(); }
}));

// Full screen is only offered in an ordinary browser tab; the installed app already is.
const alreadyFull = matchMedia('(display-mode: fullscreen), (display-mode: standalone)');
const fullButtons = document.querySelectorAll('.full');
const showFull = () => fullButtons.forEach(b => { b.hidden = !document.fullscreenEnabled || !!document.fullscreenElement || alreadyFull.matches; });
fullButtons.forEach(b => press(b, () => { $('menu').hidden = true; document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); }));
document.addEventListener('fullscreenchange', showFull);
alreadyFull.addEventListener('change', showFull);
showFull();

// ---- updates: normally silent, but this button fetches one straight away
press($('update'), async () => {
  const say = t => { $('update').textContent = t; };
  const later = () => setTimeout(() => say('Check for updates'), 4000);
  say('Checking…');
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    await reg.update();
    const sw = reg.installing || reg.waiting;
    if (!sw) { say('You have the latest version'); return later(); }
    say('Updating…');
    await new Promise((ok, no) => {
      const look = () => { if (sw.state === 'activated') ok(); else if (sw.state === 'redundant') no(); };
      sw.addEventListener('statechange', look); look();
      setTimeout(no, 30000);
    });
    location.reload();
  } catch { say('Could not update, try again later'); later(); }
});

// ---- soft marimba-like notes
let audio;
function note(freqs, volume) {
  if (!settings.sound) return;
  try {
    audio ||= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
    freqs.forEach((f, k) => [[1, 1], [4, 0.12]].forEach(([mult, v]) => {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + 0.01 + k * 0.13;
      o.frequency.value = f * mult;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(volume * v, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7 / mult ** 0.5);
      o.connect(g).connect(audio.destination);
      o.start(t); o.stop(t + 0.75);
    }));
  } catch {}
}

addEventListener('resize', layout);
addEventListener('hashchange', () => { if (location.hash) history.replaceState('in', ''); route(); });
route();
// Starting audio can take a moment, so do it now and not on the first tap.
setTimeout(() => { try { audio ||= new AudioContext(); } catch {} }, 100);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
