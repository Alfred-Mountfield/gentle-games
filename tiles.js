// Tiles: rows of mahjong tiles, all in view. Only the end tiles of a row can be taken. A taken tile waits
// on a small shelf until its partner joins it, so the thinking is in what to dig out with the room there is.
// Any tile on the shelf can be put back, and clearing a pair only ever helps, so she can never lose or get stuck.
const Tiles = (() => {
const FACES = ['🌹', '🐟', '🍋', '🦋', '☕', '🍓', '⛵', '🐢', '🌻', '🔔', '🍇', '🐞', '🌙', '🍄', '🦉', '🎩', '🥕', '🔑', '🐘', '🍒', '🎁', '🐧', '🚲', '🌵'];
// careless: how often tapping without a plan (but taking every match on offer) should happen to work.
const PLANS = {
  small: { cols: 5, rows: 4, room: 2, careless: 0.4, tries: 24 },
  medium: { cols: 6, rows: 5, room: 3, careless: 0.25, tries: 70 },
  large: { cols: 7, rows: 6, room: 3, careless: 0.1, tries: 16 },
};
const RATIO = 1.18, LIFT = 0.1; // tile height to width; thickness
let plan, faces, partner, gone, shelf, hinted, moving, fullAt, view, save;

// `here` marks the tiles still in the rows. A tile is open when nothing is left on one side of it.
function openTiles(p, here) {
  const out = [];
  for (let r = 0; r < p.rows; r++) {
    let a = r * p.cols, b = a + p.cols - 1;
    while (a <= b && !here[a]) a++;
    while (b >= a && !here[b]) b--;
    if (a <= b) out.push(a);
    if (a < b) out.push(b);
  }
  return out;
}
// Finds a way to finish and returns its first tile; -1 if there is none, -2 if it gave up looking.
function solve(p, mate, here, held, limit) {
  const dead = new Set();
  let looked = 0;
  const go = (here, held) => {
    here = here.slice(); held = new Set(held);
    let first = -1;
    const take = i => {
      if (first < 0) first = i;
      here[i] = 0;
      if (held.has(mate[i])) held.delete(mate[i]); else held.add(i);
    };
    // Clearing a pair is always right, so do that without weighing it up.
    for (let again = true; again;) {
      again = false;
      const open = openTiles(p, here);
      const i = open.find(i => held.has(mate[i]) || (held.size < p.room && open.includes(mate[i])));
      if (i !== undefined) { take(i); again = true; }
    }
    if (!held.size && !here.some(Boolean)) return first < 0 ? 0 : first;
    if (held.size >= p.room) return -1;
    const key = here.join('');
    if (dead.has(key)) return -1;
    if (++looked > limit) return -2;
    for (const i of openTiles(p, here)) {
      const h = here.slice(), s = new Set(held);
      h[i] = 0; s.add(i);
      const r = go(h, s);
      if (r === -2) return -2;
      if (r >= 0) return first < 0 ? i : first;
    }
    dead.add(key);
    return -1;
  };
  return go(here, held);
}
function careless(p, mate, R, plays) {
  let wins = 0;
  for (let k = 0; k < plays; k++) {
    const here = Array(p.rows * p.cols).fill(1), held = new Set();
    for (;;) {
      const open = openTiles(p, here);
      if (!open.length) { wins++; break; }
      let i = open.find(i => held.has(mate[i]));
      if (i === undefined && held.size >= p.room) break;
      if (i === undefined) i = open.find(i => open.includes(mate[i]));
      if (i === undefined) i = open[Math.floor(R() * open.length)];
      here[i] = 0;
      if (held.has(mate[i])) held.delete(mate[i]); else held.add(i);
    }
  }
  return wins / plays;
}
function make(size, n) {
  const p = PLANS[size], N = p.rows * p.cols, R = Levels.rng(n * 4409 + N * 22277);
  const shuffled = l => l.map(v => [v, R()]).sort((a, b) => a[1] - b[1]).map(v => v[0]);
  let best = null;
  for (let k = 0; k < p.tries || !best; k++) {
    const kinds = shuffled(FACES.map((_, i) => i)).slice(0, N / 2);
    const f = shuffled([...kinds, ...kinds]);
    const mate = f.map((v, i) => f.findIndex((u, j) => j !== i && u === v));
    const luck = careless(p, mate, R, 40), miss = Math.abs(luck - p.careless);
    if (best && miss >= best.miss) continue;
    if (solve(p, mate, Array(N).fill(1), [], 3000) >= 0) best = { f, mate, miss, luck };
  }
  return best;
}
function load(size, state) {
  save = state;
  plan = PLANS[size];
  const d = make(size, state.n);
  faces = d.f; partner = d.mate;
  gone = new Set(state.gone || []);
  shelf = (state.shelf || Array(plan.room).fill(-1)).slice(); // the tile in each place, or -1
  hinted = -1; moving = new Map(); fullAt = -1e9;
}
const here = () => faces.map((_, i) => (gone.has(i) || shelf.includes(i) ? 0 : 1));
const held = () => shelf.filter(i => i >= 0);
const done = () => gone.size === faces.length;

function layout(W, H) {
  const side = W > H, { cols, rows, room } = plan; // the shelf stands at the side on a landscape screen
  const across = side ? cols + 1.75 : Math.max(cols + 0.3, room + 0.6), down = side ? Math.max(rows, room) : rows + 1.5;
  const s = Math.min((W - 36) / across, (H - 36) / (down * RATIO + 0.2), 165), tall = s * RATIO;
  view = side
    ? { s, x: (W - across * s) / 2 + 1.65 * s, y: (H - rows * tall) / 2, side, sx: (W - across * s) / 2 + 0.2 * s, sy: (H - room * tall) / 2 }
    : { s, x: (W - cols * s) / 2, y: (H - down * tall) / 2, side, sx: (W - room * s) / 2, sy: (H - down * tall) / 2 + (rows + 0.4) * tall };
}
const spot = i => [view.x + (i % plan.cols) * view.s, view.y + Math.floor(i / plan.cols) * view.s * RATIO];
const place = k => (view.side ? [view.sx, view.sy + k * view.s * RATIO] : [view.sx + k * view.s, view.sy]);
const where = i => (shelf.includes(i) ? place(shelf.indexOf(i)) : spot(i));

function drawTile(ctx, x, y, s, face, look) {
  const w = s * 0.97, h = s * RATIO * 0.97, d = s * LIFT, r = s * 0.13;
  const box = (a, b, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(a, b, w, h, r); ctx.fill(); };
  if (!look.raised) box(x + d * 1.1, y + d * 1.5, '#4a3a2026');
  box(x + d * 0.6, y + d, look.dim ? '#7d745f' : '#a8823c');
  box(x + d * 0.3, y + d * 0.5, look.dim ? '#a39a84' : '#e6d3a3');
  box(x, y, look.dim ? '#e3dccb' : '#fffdf6');
  ctx.strokeStyle = look.edge || (look.dim ? '#8b826c' : '#b59a62');
  ctx.lineWidth = look.edge ? s * 0.075 : s * 0.018;
  const inset = look.edge ? s * 0.035 : 0;
  ctx.beginPath(); ctx.roundRect(x + inset, y + inset, w - 2 * inset, h - 2 * inset, r - inset); ctx.stroke();
  ctx.font = `${s * 0.62}px "Noto Color Emoji", "Apple Color Emoji", sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#2b2a33';
  const base = ctx.globalAlpha;
  if (look.dim) ctx.globalAlpha = base * 0.8;
  ctx.fillText(face, x + w / 2, y + h * 0.53);
  ctx.globalAlpha = base;
}
function drawShelf(ctx, now) {
  const { s, side, sx, sy } = view, pad = s * 0.14, n = plan.room;
  const w = (side ? 1 : n) * s + pad * 2, h = (side ? n : 1) * s * RATIO + pad * 2;
  const full = now - fullAt < 1200;
  ctx.fillStyle = '#7a5430'; ctx.beginPath(); ctx.roundRect(sx - pad, sy - pad + s * 0.06, w, h, s * 0.18); ctx.fill();
  ctx.fillStyle = '#b07f4c'; ctx.beginPath(); ctx.roundRect(sx - pad, sy - pad, w, h, s * 0.18); ctx.fill();
  if (full) { ctx.strokeStyle = '#f2a900'; ctx.lineWidth = s * 0.08; ctx.stroke(); }
  for (let k = 0; k < n; k++) {
    const [x, y] = place(k);
    ctx.fillStyle = '#8f6236'; ctx.beginPath();
    ctx.roundRect(x + s * 0.03, y + s * 0.03, s * 0.94, s * (RATIO - 0.06), s * 0.13); ctx.fill();
  }
  return full;
}
function draw(ctx, now, pressed) {
  const { s } = view, open = openTiles(plan, here()), front = [];
  let busy = drawShelf(ctx, now);
  const show = (i, x, y, look) => drawTile(ctx, x, y, s, FACES[faces[i]], look);
  const look = i => ({ dim: !shelf.includes(i) && !open.includes(i), edge: i === hinted ? '#f2a900' : null });
  faces.forEach((_, i) => {
    const m = moving.get(i), t = m ? Math.max(0, now - m.start) : 0;
    if (m) { busy = true; if (t > (m.kind === 'clear' ? 800 : 420)) moving.delete(i); }
    if (gone.has(i) && !moving.has(i)) return;
    if (moving.has(i) && m.kind !== 'shake') return front.push([i, m, t]);
    let [x, y] = where(i);
    if (moving.has(i)) x += Math.sin(t / 32) * s * 0.03 * (1 - t / 420);
    if (pressed.includes(i) && !look(i).dim) y -= s * 0.07;
    show(i, x, y, look(i));
  });
  for (const [i, m, t] of front) {
    const f = Math.min(1, t / 380), e = f * f * (3 - 2 * f), fade = m.kind === 'clear' ? Math.max(0, (t - 400) / 400) : 0;
    ctx.globalAlpha = Math.max(0, 1 - fade);
    show(i, m.from[0] + (m.to[0] - m.from[0]) * e, m.from[1] + (m.to[1] - m.from[1]) * e - fade * s * 0.25, m.kind === 'clear' ? {} : { ...look(i), dim: false });
    ctx.globalAlpha = 1;
  }
  return busy;
}
function pick(x, y) {
  const s = view.s, open = openTiles(plan, here());
  const list = faces.map((_, i) => i).filter(i => !gone.has(i)).map(i => {
    const [a, b] = where(i);
    return { i, out: Math.hypot(Math.max(a - x, 0, x - a - s), Math.max(b - y, 0, y - b - s * RATIO)) / s };
  }).sort((a, b) => a.out - b.out);
  if (!list.length || list[0].out > 0.4) return -1;
  // Just off the edge of a tile that can move? Take that one.
  const best = list.find(c => c.out < 0.13 && (open.includes(c.i) || shelf.includes(c.i)));
  return (best || list[0]).i;
}
function tap(i) {
  if (gone.has(i)) return;
  const start = performance.now(), from = where(i);
  if (shelf.includes(i)) { // put it back where it came from
    shelf[shelf.indexOf(i)] = -1;
    moving.set(i, { kind: 'move', start, from, to: spot(i) });
    Shell.note([262], 0.1);
  } else if (!openTiles(plan, here()).includes(i)) {
    moving.set(i, { kind: 'shake', start });
    return Shell.note([196], 0.12);
  } else if (shelf.includes(partner[i])) {
    const k = shelf.indexOf(partner[i]), to = place(k), off = view.s * 0.14;
    shelf[k] = -1;
    gone.add(i); gone.add(partner[i]);
    moving.set(partner[i], { kind: 'clear', start, from: to, to });
    moving.set(i, { kind: 'clear', start, from, to: [to[0] + off, to[1] - off] });
    Shell.note([440, 587], 0.16);
  } else if (held().length < plan.room) {
    const k = shelf.indexOf(-1);
    shelf[k] = i;
    moving.set(i, { kind: 'move', start, from, to: place(k) });
    Shell.note([330], 0.12);
  } else {
    fullAt = start;
    moving.set(i, { kind: 'shake', start });
    Shell.say('The shelf is full. Tap a tile on it to put it back.');
    return Shell.note([196], 0.12);
  }
  hinted = -1;
  Shell.say('');
  save.gone = [...gone];
  save.shelf = shelf;
  Shell.store();
  if (done()) Shell.finish(1200);
}
// A hint is the next tile to take, or one on the shelf that is better put back.
function advice() {
  const now = here(), on = held();
  const next = solve(plan, partner, now, on, 6000);
  if (next >= 0) return next;
  for (const i of on) {
    const h = now.slice(); h[i] = 1;
    if (solve(plan, partner, h, on.filter(j => j !== i), 1500) >= 0) return i;
  }
  return on[on.length - 1] ?? openTiles(plan, now)[0];
}
function hint() { if (!done()) hinted = advice(); }
function cover(ctx, S) {
  const s = S * 0.44;
  drawTile(ctx, S * 0.05, S * 0.42, s, '🌹', {});
  drawTile(ctx, S * 0.5, S * 0.42, s, '🐟', {});
  drawTile(ctx, S * 0.27, S * 0.03, s, '🌹', {});
}
return { id: 'tiles', name: 'Tiles', tip: 'Take tiles from the end of a row. Two the same on the shelf will clear.',
  repeatMs: 450, load, layout, draw, pick, tap, hint, done, cover, reach: () => view.s,
  debug: () => ({ move: advice(), at: i => { const [x, y] = where(i); return [x + view.s / 2, y + view.s * 0.6]; },
    left: faces.length - gone.size, held: held().length, open: openTiles(plan, here()), partner, s: view && view.s,
    blocked: here().findIndex((v, i) => v && !openTiles(plan, here()).includes(i)), careless: R => careless(plan, partner, R, 300) }) };
})();
