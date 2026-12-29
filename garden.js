// Garden: tap a channel to turn it, and bring water from the spring to every flower.
// Channels are bit masks: 1 up, 2 right, 4 down, 8 left.
const Garden = (() => {
const SIZES = { small: [4, 5], medium: [5, 6], large: [6, 8] };
const PETALS = ['#d6457a', '#f08a24', '#8e55c7', '#e2483d', '#f4c531', '#f7f3ff'];
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
const turned = (m, r) => ((m << (r & 3)) | (m >> (4 - (r & 3)))) & 15;
let w, h, answer, start, spring, turns, angle, wet, parent, order, glow, view, save, last;

function make(size, n) {
  [w, h] = SIZES[size];
  const R = Levels.rng(n * 6151 + w * 15731);
  const N = w * h;
  answer = Array(N).fill(0);
  spring = Math.floor(h / 2) * w + Math.floor(w / 2);
  // Grow channels out from the spring until every square has one.
  const seen = new Set([spring]), edge = [spring];
  while (edge.length) {
    const k = R() < 0.55 ? edge.length - 1 : Math.floor(R() * edge.length), c = edge[k];
    const x = c % w, y = Math.floor(c / w), ways = [];
    const arms = [1, 2, 4, 8].filter(b => answer[c] & b).length;
    if (arms < 3) for (let d = 0; d < 4; d++) {
      const a = x + DX[d], b = y + DY[d];
      if (a >= 0 && b >= 0 && a < w && b < h && !seen.has(b * w + a)) ways.push(d);
    }
    if (!ways.length) { edge.splice(k, 1); continue; }
    const d = ways[Math.floor(R() * ways.length)], to = c + DX[d] + DY[d] * w;
    answer[c] |= 1 << d;
    answer[to] |= 1 << ((d + 2) & 3);
    seen.add(to);
    edge.push(to);
  }
  // Squares the arm limit left out join on anyway.
  for (let left = true; left;) {
    left = false;
    for (let c = 0; c < N; c++) if (!seen.has(c)) {
      const d = [0, 1, 2, 3].find(d => {
        const a = c % w + DX[d], b = Math.floor(c / w) + DY[d];
        return a >= 0 && b >= 0 && a < w && b < h && seen.has(b * w + a);
      });
      if (d === undefined) { left = true; continue; }
      answer[c] |= 1 << d;
      answer[c + DX[d] + DY[d] * w] |= 1 << ((d + 2) & 3);
      seen.add(c);
    }
  }
  start = answer.map(m => {
    const r = [1, 2, 3].filter(r => turned(m, r) !== m);
    const pick = R();
    return r.length ? r[Math.floor(pick * r.length)] : 0;
  });
}
const mask = c => turned(answer[c], turns[c]);
const isFlower = c => c !== spring && [1, 2, 4, 8].includes(answer[c]);
function flow() {
  parent = Array(w * h).fill(-1);
  order = [spring];
  parent[spring] = spring;
  for (const c of order) for (let d = 0; d < 4; d++) {
    const a = c % w + DX[d], b = Math.floor(c / w) + DY[d], to = b * w + a;
    if (a < 0 || b < 0 || a >= w || b >= h || parent[to] >= 0) continue;
    if (mask(c) & (1 << d) && mask(to) & (1 << ((d + 2) & 3))) { parent[to] = c; order.push(to); }
  }
}
const flowers = () => answer.map((_, c) => c).filter(isFlower);
const done = () => flowers().every(c => parent[c] >= 0);

function load(size, state) {
  save = state;
  make(size, state.n);
  turns = (state.turns || start).slice();
  angle = turns.slice();
  glow = { c: -1, t: 0 };
  last = 0;
  flow();
  wet = parent.map(p => (p >= 0 ? 1 : 0));
}
function layout(W, H) {
  const turn = W > H; // a quarter turn of the whole garden fills a landscape screen
  const a = turn ? h : w, b = turn ? w : h, s = Math.min((W - 40) / a, (H - 28) / b, 165);
  view = { turn, s, x: (W - s * a) / 2, y: (H - s * b) / 2 };
}
function centre(c) {
  const x = c % w, y = Math.floor(c / w), [a, b] = view.turn ? [h - 1 - y, x] : [x, y];
  return [view.x + (a + 0.5) * view.s, view.y + (b + 0.5) * view.s];
}

function flower(ctx, s, colour, open) {
  ctx.save();
  for (const [r, c] of [[0.6, '#2f7a3c'], [2.5, '#3a8c48']]) { // leaves
    ctx.save(); ctx.rotate(r); ctx.fillStyle = c;
    ctx.beginPath(); ctx.ellipse(s * 0.24, 0, s * 0.15, s * 0.075, 0, 0, 7); ctx.fill(); ctx.restore();
  }
  const petals = 6, R = s * (0.07 + 0.13 * open), L = s * (0.08 + 0.09 * open);
  for (let k = 0; k < petals; k++) {
    ctx.save(); ctx.rotate(k * 2 * Math.PI / petals + 0.5 * (1 - open));
    ctx.fillStyle = open > 0.05 ? colour : '#9fb08a';
    ctx.strokeStyle = '#00000030'; ctx.lineWidth = s * 0.012;
    ctx.beginPath(); ctx.ellipse(0, -R, s * (0.05 + 0.055 * open), L, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  ctx.fillStyle = open > 0.5 ? (colour === '#f4c531' ? '#8a5a0b' : '#ffd84d') : '#7d9068';
  ctx.beginPath(); ctx.arc(0, 0, s * (0.05 + 0.04 * open), 0, 7); ctx.fill();
  ctx.restore();
}
function channel(ctx, s, m, wetness) {
  const line = (c, width, alpha) => {
    ctx.globalAlpha = alpha; ctx.strokeStyle = c; ctx.lineWidth = width * s; ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
    for (let d = 0; d < 4; d++) if (m & (1 << d)) {
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(DX[d] * s * 0.5, DY[d] * s * 0.5); ctx.stroke();
    }
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, 0, width * s / 2, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  };
  line('#6d5338', 0.36, 1);
  line('#d9bf94', 0.25, 1);
  if (wetness > 0) { line('#2584c6', 0.25, wetness); line('#7cc4ee', 0.06, wetness); }
}
function pool(ctx, s) {
  for (const [r, c] of [[0.36, '#6d6f78'], [0.31, '#b9bcc6'], [0.25, '#2584c6'], [0.15, '#7cc4ee'], [0.08, '#ffffff']]) {
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, 0, s * r, 0, 7); ctx.fill();
  }
}
function ground(ctx, s, k, pressed) {
  ctx.fillStyle = pressed ? '#c3dba2' : k % 2 ? '#a9cc8b' : '#b4d497';
  ctx.beginPath(); ctx.roundRect(-s * 0.485, -s * 0.485, s * 0.97, s * 0.97, s * 0.1); ctx.fill();
}
function draw(ctx, now, pressed) {
  const { s, turn } = view, dt = Math.min(50, last ? now - last : 16);
  let busy = false;
  // Water runs along the channels a square at a time.
  for (const c of order) if (wet[c] < 1 && (c === spring || wet[parent[c]] > 0.6) && Math.abs(angle[c] - turns[c]) < 0.3)
    wet[c] = Math.min(1, wet[c] + dt / 190);
  for (let c = 0; c < w * h; c++) {
    if (parent[c] < 0 && wet[c] > 0) wet[c] = Math.max(0, wet[c] - dt / 220);
    if (angle[c] !== turns[c]) {
      const step = dt / 190, gap = turns[c] - angle[c];
      angle[c] = Math.abs(gap) <= step ? turns[c] : angle[c] + Math.sign(gap) * step;
      busy = true;
    }
    if (wet[c] !== (parent[c] >= 0 ? 1 : 0)) busy = true;
    ctx.save();
    ctx.translate(...centre(c));
    ground(ctx, s, c % w + Math.floor(c / w), pressed.includes(c));
    const g = glow.c === c ? 1 - (now - glow.t) / 2200 : 0;
    if (g > 0) {
      busy = true;
      ctx.globalAlpha = Math.min(1, g * 2); ctx.strokeStyle = '#f2a900'; ctx.lineWidth = s * 0.07;
      ctx.beginPath(); ctx.roundRect(-s * 0.44, -s * 0.44, s * 0.88, s * 0.88, s * 0.08); ctx.stroke(); ctx.globalAlpha = 1;
    }
    ctx.save();
    ctx.rotate((angle[c] + (turn ? 1 : 0)) * Math.PI / 2);
    channel(ctx, s, answer[c], wet[c]);
    ctx.restore();
    if (c === spring) pool(ctx, s);
    if (isFlower(c)) flower(ctx, s * 1.25, PETALS[(c * 5) % PETALS.length], wet[c] ** 2);
    ctx.restore();
  }
  last = busy ? now : 0;
  return busy;
}
function pick(x, y) {
  let best = -1, near = view.s * 0.9;
  for (let c = 0; c < w * h; c++) {
    const [a, b] = centre(c), d = Math.hypot(x - a, y - b);
    if (d < near) { near = d; best = c; }
  }
  return best;
}
function turnTo(c, t) {
  const before = flowers().filter(f => parent[f] >= 0).length;
  turns[c] = t;
  flow();
  save.turns = turns.map(t => t & 3);
  Shell.store();
  const now = flowers().filter(f => parent[f] >= 0).length;
  Shell.note(now > before ? [392, 523] : [294], now > before ? 0.16 : 0.1);
  if (done()) Shell.finish(2400);
}
const tap = c => turnTo(c, turns[c] + 1);
// A hint turns one channel the right way, working outwards from the spring.
function wrong() {
  const seen = new Set([spring]);
  for (const c of seen) {
    if (mask(c) !== answer[c]) return c;
    for (let d = 0; d < 4; d++) if (answer[c] & (1 << d)) seen.add(c + DX[d] + DY[d] * w);
  }
  return -1;
}
function hint() {
  const c = wrong();
  if (c < 0) return;
  let t = turns[c];
  while (turned(answer[c], t) !== answer[c]) t++;
  glow = { c, t: performance.now() };
  turnTo(c, t);
}
function cover(ctx, S) {
  const s = S / 2;
  [[6, 0], [12, 1], [1, 1], [1, 0]].forEach(([m, wetness], k) => {
    ctx.save(); ctx.translate((k % 2 + 0.5) * s, (Math.floor(k / 2) + 0.5) * s);
    ground(ctx, s, k + Math.floor(k / 2), false);
    channel(ctx, s, [6, 12, 1, 1][k], 1);
    if (k === 0) pool(ctx, s);
    if (k > 1) flower(ctx, s * 1.3, PETALS[k === 2 ? 0 : 1], 1);
    ctx.restore();
  });
}
return { id: 'garden', name: 'Garden', tip: 'Tap a channel to turn it. Bring water to every flower.',
  repeatMs: 220, load, layout, draw, pick, tap, hint, done, cover, reach: () => view.s,
  debug: () => ({ move: wrong(), at: centre, left: flowers().filter(c => parent[c] < 0).length,
    flowers: flowers().length, connected: answer.filter(Boolean).length === w * h, turns: turns.map(t => t & 3).join('') }) };
})();
