const $ = id => document.getElementById(id);
const canvas = $('board'), ctx = canvas.getContext('2d');
const COLOURS = ['#1f5f8b', '#a8402f', '#2f6b45', '#6d4391', '#8a5a0b', '#33404f'];
const KEY = 'gentle-games.arrows';

let save = { size: 'small', sound: true, at: {} };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY))); } catch {}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };

let level, colours, gone, moving, hinted = -1, view, showWonAt = 0;
const progress = () => (save.at[save.size] ||= { n: 1, gone: [] });

function load() {
  const p = progress();
  level = Levels.make(save.size, p.n);
  gone = new Set(p.gone);
  moving = new Map(); // arrow -> { start, kind: 'out' | 'bump', reach, blocker }
  hinted = -1;
  showWonAt = 0;
  // Neighbouring arrows get different colours.
  colours = [];
  level.arrows.forEach((a, i) => {
    const used = COLOURS.map(() => 0);
    for (let j = 0; j < i; j++)
      if (a.some(c => level.arrows[j].some(d => Math.abs(c[0] - d[0]) + Math.abs(c[1] - d[1]) === 1))) used[colours[j]] += 100;
      else used[colours[j]]++;
    colours.push(used.indexOf(Math.min(...used)));
  });
  $('title').textContent = 'Puzzle ' + p.n;
  $('won').hidden = true;
  layout();
  if (gone.size === level.arrows.length) finish();
}

function layout() {
  const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = r.width * dpr;
  canvas.height = r.height * dpr;
  const turn = r.width > r.height; // lay the puzzle on its side to fill a landscape screen
  const w = turn ? level.h : level.w, h = turn ? level.w : level.h;
  const s = Math.min((r.width - 48) / w, (r.height - 32) / h, 130);
  view = { dpr, turn, s, x: (r.width - s * w) / 2, y: (r.height - s * h) / 2, W: r.width, H: r.height };
  redraw();
}
const px = ([x, y]) => (view.turn ? [y, x] : [x, y]).map((v, i) => (i ? view.y : view.x) + (v + 0.5) * view.s);

// ---- drawing: only runs while something is changing
let queued = false;
function redraw() { if (!queued) { queued = true; requestAnimationFrame(draw); } }

const OUT_SPEED = 13, BUMP_MS = 480; // cells per second; milliseconds
function draw(now) {
  queued = false;
  const { s, dpr } = view;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, view.W, view.H);
  ctx.fillStyle = '#d9ceb6';
  for (let y = 0; y < level.h; y++) for (let x = 0; x < level.w; x++) {
    const [a, b] = px([x, y]);
    ctx.beginPath(); ctx.arc(a, b, s * 0.045, 0, 7); ctx.fill();
  }
  let busy = false;
  const glow = new Set();
  level.arrows.forEach((cells, i) => {
    const m = moving.get(i);
    if (gone.has(i) && !m) return;
    let shift = 0, alpha = 1;
    if (m) {
      const t = Math.max(0, now - m.start);
      if (m.kind === 'out') {
        shift = Math.min(1, t / 250) * OUT_SPEED * t / 1000;
        alpha = Math.max(0, Math.min(1, (m.reach - shift) / 2));
      } else {
        shift = Math.sin(Math.min(1, t / BUMP_MS) * Math.PI) * m.reach;
        if (t < 900) glow.add(m.blocker);
      }
      if (m.kind === 'out' ? shift >= m.reach : t > 900) { moving.delete(i); if (m.kind === 'out') return; }
      busy = true;
    }
    if (i === hinted) busy = true;
    const pressed = [...presses.values()].some(p => p.arrow === i);
    const pulse = i === hinted ? 0.5 + 0.5 * Math.sin(now / 260) : 0;
    drawArrow(cells, COLOURS[colours[i]], shift, alpha, pressed ? 0.42 : 0.3, pulse);
  });
  glow.forEach(i => { if (!gone.has(i)) drawArrow(level.arrows[i], COLOURS[colours[i]], 0, 1, 0.3, 0.8); });
  if (showWonAt) { if (now >= showWonAt) { showWonAt = 0; openPanel('won'); } else busy = true; }
  if (busy) redraw();
}

function drawArrow(cells, colour, shift, alpha, width, halo) {
  const { s } = view, pts = cells.map(px), n = pts.length;
  const dx = (pts[n - 1][0] - pts[n - 2][0]) / s, dy = (pts[n - 1][1] - pts[n - 2][1]) / s;
  const end = Math.ceil(shift) + 1;
  for (let k = 1; k <= end; k++) pts.push([pts[n - 1][0] + dx * s * k, pts[n - 1][1] + dy * s * k]);
  const at = d => {
    const i = Math.min(Math.floor(d), pts.length - 2), f = d - i;
    return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f];
  };
  const body = [at(shift)];
  for (let k = Math.floor(shift) + 1; k < shift + n - 1; k++) body.push(pts[k]);
  const head = at(shift + n - 1);
  body.push(head);
  const paint = (c, lw, grow) => {
    ctx.strokeStyle = ctx.fillStyle = c;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.lineWidth = lw * s;
    ctx.beginPath();
    body.forEach((p, k) => (k ? ctx.lineTo(...p) : ctx.moveTo(...p)));
    ctx.stroke();
    const tip = 0.36, back = 0.14, side = 0.31;
    ctx.lineWidth = (0.1 + grow) * s;
    ctx.beginPath();
    ctx.moveTo(head[0] + dx * tip * s, head[1] + dy * tip * s);
    ctx.lineTo(head[0] + (-dx * back - dy * side) * s, head[1] + (-dy * back + dx * side) * s);
    ctx.lineTo(head[0] + (-dx * back + dy * side) * s, head[1] + (-dy * back - dx * side) * s);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  };
  ctx.globalAlpha = alpha;
  if (halo > 0) { ctx.globalAlpha = alpha * (0.35 + 0.65 * halo); paint('#f2b632', width + 0.22, 0.24); ctx.globalAlpha = alpha; }
  paint(colour, width, 0);
  ctx.globalAlpha = 1;
}

// ---- touch: a tap chooses the arrow it lands nearest to, and fires when the finger lifts
const presses = new Map();
let lastTap = { t: -1e9, x: 0, y: 0 };

function distance(i, x, y) {
  const p = level.arrows[i].map(px);
  let best = Infinity;
  for (let k = 0; k + 1 < p.length; k++) {
    const [ax, ay] = p[k], bx = p[k + 1][0] - ax, by = p[k + 1][1] - ay;
    const f = Math.max(0, Math.min(1, ((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by)));
    best = Math.min(best, Math.hypot(x - ax - bx * f, y - ay - by * f));
  }
  return best / view.s;
}
const isFree = i => Levels.blocker(level.arrows, i, gone, level.w, level.h) < 0;
function pick(x, y) {
  const near = level.arrows.map((_, i) => i).filter(i => !gone.has(i))
    .map(i => ({ i, d: distance(i, x, y) })).sort((a, b) => a.d - b.d);
  if (!near.length || near[0].d > 1) return -1;
  // Between two arrows? Give the benefit of the doubt to one that can move.
  if (near[0].d > 0.3 && !isFree(near[0].i)) {
    const ok = near.find(c => c.d < 0.7 && isFree(c.i));
    if (ok) return ok.i;
  }
  return near[0].i;
}
canvas.addEventListener('pointerdown', e => {
  if (Math.max(e.width, e.height) > 110) return; // a resting palm
  const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  if (e.timeStamp - lastTap.t < 450 && Math.hypot(x - lastTap.x, y - lastTap.y) < view.s * 1.5) return; // a shaky repeat
  const arrow = pick(x, y);
  if (arrow < 0) return;
  try { canvas.setPointerCapture(e.pointerId); } catch {}
  presses.set(e.pointerId, { arrow, x, y, t: e.timeStamp });
  redraw();
});
canvas.addEventListener('pointerup', e => {
  const p = presses.get(e.pointerId);
  if (!p) return;
  presses.delete(e.pointerId);
  redraw();
  const r = canvas.getBoundingClientRect();
  const drift = Math.hypot(e.clientX - r.left - p.x, e.clientY - r.top - p.y);
  if (drift > view.s * 1.5 || e.timeStamp - p.t > 4000) return; // a slide away, or a hand left resting
  lastTap = { t: e.timeStamp, x: p.x, y: p.y };
  tap(p.arrow);
});
canvas.addEventListener('pointercancel', e => { presses.delete(e.pointerId); redraw(); });
addEventListener('contextmenu', e => e.preventDefault());

function tap(i) {
  if (gone.has(i) || moving.has(i)) return;
  const b = Levels.blocker(level.arrows, i, gone, level.w, level.h);
  const cells = level.arrows[i], ray = Levels.lane(cells, level.w, level.h);
  if (b >= 0) {
    const gap = ray.findIndex(c => level.arrows[b].some(d => d[0] === c[0] && d[1] === c[1]));
    moving.set(i, { kind: 'bump', start: performance.now(), reach: gap + 0.18, blocker: b });
    note([196], 0.12);
  } else {
    moving.set(i, { kind: 'out', start: performance.now(), reach: ray.length + cells.length + 2 });
    gone.add(i);
    if (hinted === i) hinted = -1;
    progress().gone = [...gone];
    store();
    const scale = [262, 294, 330, 392, 440, 523, 587, 659];
    note([scale[(gone.size - 1) % scale.length]], 0.16);
    if (gone.size === level.arrows.length) finish();
  }
  redraw();
}
function finish() {
  showWonAt = performance.now() + 1000;
  setTimeout(() => note([392, 523, 659, 784], 0.16), 450);
  redraw();
}

// ---- buttons
let panelAt = 0;
function openPanel(id) { panelAt = performance.now(); $(id).hidden = false; }
// Buttons on a panel that has only just appeared ignore taps meant for the board.
const press = (el, fn) => el.addEventListener('click', () => { if (performance.now() - panelAt > 500) fn(); });

press($('hint'), () => {
  if (hinted >= 0 && !gone.has(hinted)) return;
  hinted = level.arrows.findIndex((_, i) => !gone.has(i) && isFree(i));
  redraw();
});
press($('next'), () => { const p = progress(); p.n++; p.gone = []; store(); panelAt = performance.now(); load(); });
function showOptions() {
  document.querySelectorAll('[data-size]').forEach(b => b.setAttribute('aria-pressed', b.dataset.size === save.size));
  $('sound').textContent = save.sound ? 'Turn sound off' : 'Turn sound on';
}
press($('options'), () => { if (!showWonAt) { showOptions(); openPanel('menu'); } });
press($('back'), () => { $('menu').hidden = true; });
press($('sound'), () => { save.sound = !save.sound; store(); showOptions(); note([523], 0.16); });
document.querySelectorAll('[data-size]').forEach(b => press(b, () => {
  $('menu').hidden = true;
  if (b.dataset.size !== save.size) { save.size = b.dataset.size; store(); load(); }
}));

// Full screen is only offered in an ordinary browser tab; the installed app already is.
const alreadyFull = matchMedia('(display-mode: fullscreen), (display-mode: standalone)');
const showFull = () => { $('full').hidden = !document.fullscreenEnabled || !!document.fullscreenElement || alreadyFull.matches; };
press($('full'), () => document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}));
document.addEventListener('fullscreenchange', showFull);
alreadyFull.addEventListener('change', showFull);
showFull();

// ---- soft marimba-like notes
let audio;
function note(freqs, volume) {
  if (!save.sound) return;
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
load();
// Starting audio can take a moment, so do it now and not on the first tap.
setTimeout(() => { try { audio ||= new AudioContext(); } catch {} }, 100);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
