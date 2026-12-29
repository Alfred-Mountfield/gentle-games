// Solitaire: the familiar seven-column game, turning one card at a time, played by tapping.
// A tapped card goes to the best place it fits. Every deal used can be finished, and Undo goes all the way back.
const Solitaire = (() => {
const SUITS = ['♠', '♥', '♣', '♦'], RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const suit = c => Math.floor(c / 13), rank = c => c % 13, red = c => suit(c) % 2;
const top = l => l[l.length - 1];
let g, past, plan, view, save, shown, hinted, finishing;

function deal(seed) {
  const R = Levels.rng(seed * 3571 + 77), d = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  const cols = [];
  for (let c = 0; c < 7; c++) { const l = d.splice(0, c + 1); cols.push({ down: l.slice(0, c), up: l.slice(c) }); }
  return { cols, stock: d, waste: [], found: [0, 0, 0, 0] };
}
const copy = s => ({ cols: s.cols.map(c => ({ down: c.down.slice(), up: c.up.slice() })), stock: s.stock.slice(), waste: s.waste.slice(), found: s.found.slice() });

// Where a card would go if tapped: 'f' for the aces piles, a column number, or null.
function target(s, card, from, isTop) {
  if (isTop && s.found[suit(card)] === rank(card)) return 'f';
  let best = null;
  s.cols.forEach((c, k) => {
    if (k === from) return;
    if (c.up.length) {
      const t = top(c.up);
      if (red(t) !== red(card) && rank(t) === rank(card) + 1 && (best === null || c.down.length < s.cols[best].down.length)) best = k;
    } else if (rank(card) === 12 && best === null && !(from >= 0 && !s.cols[from].down.length && s.cols[from].up[0] === card)) best = k;
  });
  return best;
}
function find(s, card) {
  for (let k = 0; k < 7; k++) { const i = s.cols[k].up.indexOf(card); if (i >= 0) return { col: k, i }; }
  return null;
}
function put(s, cards, to) { if (to === 'f') s.found[suit(cards[0])]++; else s.cols[to].up.push(...cards); }
// Plays a face-up column card, or a card from the pack. Returns false if it does not fit anywhere.
function play(s, card) {
  const at = find(s, card);
  if (at) {
    const c = s.cols[at.col], to = target(s, card, at.col, at.i === c.up.length - 1);
    if (to === null) return false;
    put(s, c.up.splice(at.i), to);
    if (!c.up.length && c.down.length) c.up.push(c.down.pop());
    return true;
  }
  const to = target(s, card, -1, true);
  if (to === null) return false;
  // Turn the pack until the card shows (going round again if need be), then take it.
  if (s.stock.includes(card)) while (top(s.waste) !== card) s.waste.push(s.stock.pop());
  else if (top(s.waste) !== card) {
    const all = [...s.waste, ...s.stock.slice().reverse()], i = all.indexOf(card);
    s.waste = all.slice(0, i + 1); s.stock = all.slice(i + 1).reverse();
  }
  s.waste.pop();
  put(s, [card], to);
  return true;
}
// Any card in the pack can be reached by turning, so the search only cares which cards are in it.
const key = s => s.cols.map(c => c.down.length + ':' + c.up.join()).sort().join('|') + '/' + s.found.join();
const won = s => s.found.every(n => n === 13);
const easy = s => s.cols.every(c => !c.down.length); // nothing hidden: it can always be finished
function solve(start, limit) {
  const seen = new Set();
  let looked = 0;
  const go = (s, moves) => {
    if (easy(s)) return moves;
    const k = key(s);
    if (seen.has(k) || looked > limit) return null;
    seen.add(k); looked++;
    const list = [], low = Math.min(...s.found);
    s.cols.forEach((c, k) => {
      if (!c.up.length) return;
      const t = top(c.up);
      if (target(s, t, k, true) === 'f') list.push([rank(t) <= low + 1 ? 100 : 40, t]);
      const to = c.up.length > 1 || target(s, t, k, true) !== 'f' ? target(s, c.up[0], k, c.up.length === 1) : null;
      if (to !== null && (c.down.length || rank(c.up[0]) !== 12)) list.push([c.down.length ? 60 + c.down.length : 20, c.up[0]]);
      for (let i = 1; i < c.up.length; i++) {
        const b = c.up[i - 1]; // moving part of a run is only worth it to free the card above
        if (s.found[suit(b)] === rank(b) && target(s, c.up[i], k, i === c.up.length - 1) !== null) list.push([35, c.up[i]]);
      }
    });
    // The pack in the order she would reach it, so nearer cards are preferred.
    const pack = [...s.waste.slice(-1), ...s.stock.slice().reverse(), ...s.waste.slice(0, -1)];
    pack.forEach((c, turns) => {
      const to = target(s, c, -1, true);
      if (to !== null) list.push([to === 'f' ? (rank(c) <= low + 1 ? 99 : 45) : 30 + (rank(c) === 12 ? 5 : 0) - turns * 0.1, c]);
    });
    list.sort((a, b) => b[0] - a[0]);
    if (list.length && list[0][0] >= 99) list.length = 1;
    for (const [, c] of list) {
      const n = copy(s);
      if (!play(n, c)) continue;
      const r = go(n, [...moves, c]);
      if (r) return r;
    }
    return null;
  };
  return go(start, []);
}
function load(size, state) {
  save = state;
  // Try deals in turn until one that can be finished comes up, and remember which.
  if (!state.deal) for (let k = 0; ; k++) {
    const route = solve(deal(state.n * 100 + k), 100);
    if (route) { state.deal = state.n * 100 + k; state.plan = route; break; }
  }
  g = state.now ? copy(state.now) : deal(state.deal);
  past = state.past || [];
  plan = state.plan || null; hinted = null; finishing = 0; shown = new Map();
}
function layout(W, H) {
  const gap = 0.09, s = Math.min((W - 20) / (7 + gap * 6), H / 5.6, 150);
  view = { s, h: s * 1.36, step: s * (1 + gap), x: (W - s * (7 + gap * 6)) / 2, y: 10, H };
  if (shown) shown.clear();
}
function positions() {
  const { s, h, step, x, y, H } = view, out = [];
  const slot = k => x + k * step;
  g.stock.forEach((c, i) => out.push({ c, x: slot(6), y, face: false, hide: i < g.stock.length - 1 }));
  g.waste.forEach((c, i) => out.push({ c, x: slot(5), y, face: true, hide: i < g.waste.length - 2, tap: i === g.waste.length - 1 }));
  g.found.forEach((n, k) => { for (let r = 0; r < n; r++) out.push({ c: k * 13 + r, x: slot(k), y, face: true, hide: r < n - 2 }); });
  const y0 = y + h + s * 0.2;
  g.cols.forEach((col, k) => {
    let d = s * 0.17, u = s * 0.46;
    const need = col.down.length * d + (col.up.length - 1) * u, room = H - 10 - y0 - h;
    if (need > room) { const f = room / need; d *= f; u *= f; }
    let at = y0;
    col.down.forEach(c => { out.push({ c, x: slot(k), y: at, face: false }); at += d; });
    col.up.forEach((c, i) => { out.push({ c, x: slot(k), y: at, face: true, tap: true, tall: i < col.up.length - 1 ? u : h }); at += u; });
  });
  return out;
}
function card(ctx, x, y, s, c, face, edge) {
  const h = s * 1.36, r = s * 0.1;
  ctx.fillStyle = '#00000022'; ctx.beginPath(); ctx.roundRect(x + 1, y + 3, s, h, r); ctx.fill();
  ctx.fillStyle = face ? '#fffefa' : '#1f5f8b'; ctx.beginPath(); ctx.roundRect(x, y, s, h, r); ctx.fill();
  ctx.strokeStyle = '#8d8676'; ctx.lineWidth = 1.5; ctx.stroke();
  if (!face) {
    ctx.strokeStyle = '#8fbbd6'; ctx.lineWidth = s * 0.03;
    ctx.beginPath(); ctx.roundRect(x + s * 0.09, y + s * 0.09, s * 0.82, h - s * 0.18, r * 0.6); ctx.stroke();
  } else {
    ctx.fillStyle = red(c) ? '#c0201c' : '#1d1d24';
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.font = `700 ${s * 0.42}px system-ui, Roboto, sans-serif`;
    ctx.fillText(RANKS[rank(c)], x + s * 0.07, y + s * 0.25);
    ctx.textAlign = 'right';
    ctx.font = `${s * 0.4}px "Noto Sans Symbols2", "Apple Symbols", Georgia, serif`;
    ctx.fillText(SUITS[suit(c)] + '\uFE0E', x + s * 0.95, y + s * 0.25);
    ctx.textAlign = 'center'; ctx.font = `${s * 0.78}px "Noto Sans Symbols2", "Apple Symbols", Georgia, serif`;
    ctx.fillText(SUITS[suit(c)] + '\uFE0E', x + s / 2, y + h * 0.68);
  }
  if (edge) { ctx.strokeStyle = '#f2a900'; ctx.lineWidth = s * 0.07; ctx.beginPath(); ctx.roundRect(x, y, s, h, r); ctx.stroke(); }
}
let lastDraw = 0;
function draw(ctx, now, pressed) {
  const { s, h, step, x, y } = view, dt = Math.min(50, now - lastDraw);
  lastDraw = now;
  let busy = false;
  for (let k = 0; k < 7; k++) if (k !== 4) {
    ctx.fillStyle = '#e6dcc6'; ctx.beginPath(); ctx.roundRect(x + k * step, y, s, h, s * 0.1); ctx.fill();
    if (k < 4 || (k === 6 && !g.stock.length && g.waste.length)) {
      ctx.fillStyle = '#b7a98a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `${s * 0.6}px "Apple Symbols", Georgia, serif`;
      ctx.fillText(k === 6 ? '↻' : SUITS[k] + '\uFE0E', x + k * step + s / 2, y + h / 2);
    }
  }
  const moving = [];
  for (const p of positions()) {
    const at = shown.get(p.c) || { x: p.x, y: p.y };
    const f = 1 - Math.exp(-dt / 70), far = Math.hypot(p.x - at.x, p.y - at.y);
    if (far > 1) { at.x += (p.x - at.x) * f; at.y += (p.y - at.y) * f; busy = true; } else { at.x = p.x; at.y = p.y; }
    shown.set(p.c, at);
    if (far > 1) moving.push([p, at]); else if (!p.hide) paint(p, at);
  }
  moving.forEach(m => paint(...m));
  function paint(p, at) {
    card(ctx, at.x, at.y - (p.tap && pressed.includes(p.c) ? s * 0.05 : 0), s, p.c, p.face, hinted === p.c || (hinted === 'pack' && p.c === top(g.stock)));
  }
  if (hinted === 'pack' && !g.stock.length) { ctx.strokeStyle = '#f2a900'; ctx.lineWidth = s * 0.07; ctx.beginPath(); ctx.roundRect(x + 6 * step, y, s, h, s * 0.1); ctx.stroke(); }
  // Once nothing is hidden the rest is only tapping, so the cards put themselves away.
  if (easy(g) && !won(g)) {
    busy = true;
    if (now - finishing > 170) {
      finishing = now;
      const next = [...g.cols.map(c => top(c.up)), ...g.waste, ...g.stock].find(c => c !== undefined && g.found[suit(c)] === rank(c));
      play(g, next); keep();
      Shell.note([330 + 22 * rank(next)], 0.07);
      if (won(g)) Shell.finish(1000);
    }
  }
  return busy;
}
const PACK = 99;
function pick(px, py) {
  if (easy(g)) return -1;
  const { s, h, step, x, y } = view;
  if (px > x + 5.95 * step && py < y + h + s * 0.1) return PACK;
  let best = null;
  for (const p of positions()) if (p.tap) {
    const d = Math.hypot(Math.max(p.x - px, 0, px - p.x - s), Math.max(p.y - py, 0, py - p.y - (p.tall || h))) / s;
    if (d > 0.3) continue;
    // Near the line between two cards, choose the one that can move.
    const n = copy(g), score = d + (play(n, p.c) ? 0 : 0.12);
    if (!best || score < best.score) best = { c: p.c, score };
  }
  return best ? best.c : -1;
}
function keep() { save.now = copy(g); save.past = past; save.plan = plan; Shell.store(); }
function tap(c) {
  const before = { ...copy(g), plan: plan && plan.slice() }; // the known route is kept, so Undo brings it back
  if (c === PACK) {
    if (!g.stock.length && !g.waste.length) return;
    if (g.stock.length) g.waste.push(g.stock.pop());
    else { g.stock = g.waste.reverse(); g.waste = []; }
    Shell.note([294], 0.09);
  } else if (play(g, c)) {
    if (plan && plan[0] === c) plan.shift(); else plan = null;
    Shell.note([g.found.join() !== before.found.join() ? 523 : 392], 0.14);
  } else return Shell.note([196], 0.12);
  past.push(before);
  if (past.length > 600) past.shift();
  hinted = null; Shell.say('');
  keep();
}
function undo() {
  if (!past.length || easy(g)) return;
  const was = past.pop();
  g = copy(was); plan = was.plan; hinted = null;
  Shell.say(''); Shell.note([262], 0.1);
  keep();
}
function hint() {
  if (easy(g)) return;
  plan = plan && plan.length ? plan : solve(g, 1000);
  if (!plan || !plan.length) { plan = null; return Shell.say('I can’t see a way to finish from here. Try Undo to go back a few moves.'); }
  hinted = find(g, plan[0]) || top(g.waste) === plan[0] ? plan[0] : 'pack';
}
function cover(ctx, S) {
  const s = S * 0.5;
  [[13, -0.16, 0.07], [12, 0.14, 0.42]].forEach(([c, a, x]) => {
    ctx.save(); ctx.translate(S * x + s / 2, S * 0.5); ctx.rotate(a); card(ctx, -s / 2, -s * 0.68, s, c, true); ctx.restore();
  });
}
return { id: 'solitaire', name: 'Solitaire', tip: 'Tap a card and it goes where it fits. Tap the pack for a new one.', oneSize: true,
  repeatMs: 350, load, layout, draw, pick, tap, hint, undo, done: () => won(g), cover, reach: () => view.s,
  debug: () => ({ hinted, PACK, past: past.length, easy: easy(g), left: 52 - g.found.reduce((a, b) => a + b), deal: save.deal,
    cards: new Set([...g.stock, ...g.waste, ...g.cols.flatMap(c => [...c.down, ...c.up])]).size,
    at: c => { if (c === 'pack') return [view.x + 6 * view.step + view.s / 2, view.y + view.h / 2]; const p = positions().find(p => p.c === c); return [p.x + view.s / 2, p.y + Math.min(p.tall || view.h, view.h) / 2]; } }) };
})();
