// Arrows: tap an arrow to slide it off the board, if nothing is in its way.
const Arrows = (() => {
const COLOURS = ['#1f5f8b', '#a8402f', '#2f6b45', '#6d4391', '#8a5a0b', '#33404f'];
let level, colours, gone, moving, hinted = -1, view, save;

function load(size, state) {
  save = state;
  level = Levels.make(size, state.n);
  gone = new Set(state.gone || []);
  moving = new Map(); // arrow -> { start, kind: 'out' | 'bump', reach, blocker }
  hinted = -1;
  // Neighbouring arrows get different colours.
  colours = [];
  level.arrows.forEach((a, i) => {
    const used = COLOURS.map(() => 0);
    for (let j = 0; j < i; j++)
      if (a.some(c => level.arrows[j].some(d => Math.abs(c[0] - d[0]) + Math.abs(c[1] - d[1]) === 1))) used[colours[j]] += 100;
      else used[colours[j]]++;
    colours.push(used.indexOf(Math.min(...used)));
  });
}
function layout(W, H) {
  const turn = W > H; // lay the puzzle on its side to fill a landscape screen
  const w = turn ? level.h : level.w, h = turn ? level.w : level.h;
  const s = Math.min((W - 48) / w, (H - 32) / h, 130);
  view = { turn, s, x: (W - s * w) / 2, y: (H - s * h) / 2 };
}
const px = ([x, y]) => (view.turn ? [y, x] : [x, y]).map((v, i) => (i ? view.y : view.x) + (v + 0.5) * view.s);

const OUT_SPEED = 13, BUMP_MS = 480; // cells per second; milliseconds
function draw(ctx, now, pressedNow) {
  const { s } = view;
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
    const pressed = pressedNow.includes(i);
    const pulse = i === hinted ? 0.5 + 0.5 * Math.sin(now / 260) : 0;
    drawArrow(ctx, cells.map(px), s, COLOURS[colours[i]], shift, alpha, pressed ? 0.42 : 0.3, pulse);
  });
  glow.forEach(i => { if (!gone.has(i)) drawArrow(ctx, level.arrows[i].map(px), s, COLOURS[colours[i]], 0, 1, 0.3, 0.8); });
  return busy;
}

function drawArrow(ctx, pts, s, colour, shift, alpha, width, halo) {
  pts = pts.slice();
  const n = pts.length;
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

// A tap chooses the arrow it lands nearest to.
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
function tap(i) {
  if (gone.has(i) || moving.has(i)) return;
  const b = Levels.blocker(level.arrows, i, gone, level.w, level.h);
  const cells = level.arrows[i], ray = Levels.lane(cells, level.w, level.h);
  if (b >= 0) {
    const gap = ray.findIndex(c => level.arrows[b].some(d => d[0] === c[0] && d[1] === c[1]));
    moving.set(i, { kind: 'bump', start: performance.now(), reach: gap + 0.18, blocker: b });
    Shell.note([196], 0.12);
  } else {
    moving.set(i, { kind: 'out', start: performance.now(), reach: ray.length + cells.length + 2 });
    gone.add(i);
    if (hinted === i) hinted = -1;
    save.gone = [...gone];
    Shell.store();
    const scale = [262, 294, 330, 392, 440, 523, 587, 659];
    Shell.note([scale[(gone.size - 1) % scale.length]], 0.16);
    if (done()) Shell.finish(1000);
  }
}
const done = () => gone.size === level.arrows.length;
function hint() {
  if (hinted >= 0 && !gone.has(hinted)) return;
  hinted = level.arrows.findIndex((_, i) => !gone.has(i) && isFree(i));
}
function cover(ctx, S) {
  const s = S / 3.4, at = l => l.map(([x, y]) => [(x + 0.2) * s + s / 2, (y + 0.2) * s + s / 2]);
  drawArrow(ctx, at([[0, 2], [1, 2], [1, 1], [1, 0]]), s, COLOURS[0], 0, 1, 0.3, 0);
  drawArrow(ctx, at([[2, 0], [2, 1], [2, 2]]), s, COLOURS[1], 0, 1, 0.3, 0);
}
return { id: 'arrows', name: 'Arrows', tip: 'Tap an arrow to slide it away, if its path is clear.',
  repeatMs: 450, load, layout, draw, pick, tap, hint, done, cover, reach: () => view.s * 1.5,
  debug: () => ({ move: level.arrows.findIndex((_, i) => !gone.has(i) && isFree(i)), at: i => px(level.arrows[i][1]),
    left: level.arrows.length - gone.size, blocked: level.arrows.findIndex((_, i) => !gone.has(i) && !isFree(i)) }) };
})();
