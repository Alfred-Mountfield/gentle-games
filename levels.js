// Puzzle maker. An arrow is a list of [x,y] cells, tail first, head last.
// Taking an arrow away only ever frees space, so a solvable puzzle can never get stuck.
(function (root) {
  const SIZES = {
    small: { w: 5, h: 6, max: 4, tries: 30 },
    medium: { w: 6, h: 8, max: 5, tries: 20 },
    large: { w: 8, h: 10, max: 7, tries: 8 },
  };
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Cells between an arrow's head and the edge of the board.
  function lane(p, w, h) {
    const [hx, hy] = p[p.length - 1], [bx, by] = p[p.length - 2];
    const dx = hx - bx, dy = hy - by, out = [];
    for (let x = hx + dx, y = hy + dy; x >= 0 && y >= 0 && x < w && y < h; x += dx, y += dy) out.push([x, y]);
    return out;
  }
  // The first other arrow in the way, or -1 if the lane is clear.
  function blocker(arrows, i, gone, w, h) {
    for (const [x, y] of lane(arrows[i], w, h))
      for (let j = 0; j < arrows.length; j++)
        if (j !== i && !gone.has(j) && arrows[j].some(c => c[0] === x && c[1] === y)) return j;
    return -1;
  }
  // deps[i] = set of arrows in i's lane. Solvable when there is no loop.
  function rounds(deps) {
    const gone = new Set();
    let n = 0;
    while (gone.size < deps.length) {
      const free = [];
      deps.forEach((d, i) => { if (!gone.has(i) && [...d].every(j => gone.has(j))) free.push(i); });
      if (!free.length) return 0;
      free.forEach(i => gone.add(i));
      n++;
    }
    return n;
  }
  function attempt(R, w, h, max) {
    const grid = new Int16Array(w * h).fill(-1), arrows = [], lanes = [];
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -2 : grid[y * w + x]);
    const depsWith = (p) => {
      const all = p ? [...arrows, p] : arrows, ls = p ? [...lanes, lane(p, w, h)] : lanes, me = arrows.length;
      const own = new Set((p || []).map(c => c[1] * w + c[0]));
      return all.map((_, i) => {
        const s = new Set();
        for (const [x, y] of ls[i]) {
          const o = own.has(y * w + x) ? me : at(x, y);
          if (o >= 0) s.add(o); // an arrow in its own way counts as a loop
        }
        return s;
      });
    };
    const cells = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) cells.push([x, y, R()]);
    cells.sort((a, b) => a[2] - b[2]);
    for (const [sx, sy] of cells) {
      if (at(sx, sy) !== -1) continue;
      let best = null;
      const goal = 3 + Math.floor(R() * (max - 2));
      for (let k = 0; k < 30; k++) {
        const p = [[sx, sy]];
        while (p.length < goal) {
          const [x, y] = p[p.length - 1];
          const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(d => [x + d[0], y + d[1]])
            .filter(c => at(c[0], c[1]) === -1 && !p.some(q => q[0] === c[0] && q[1] === c[1]));
          if (!opts.length) break;
          p.push(opts[Math.floor(R() * opts.length)]);
        }
        if (p.length < 2 || (best && p.length <= best.length)) continue;
        if (rounds(depsWith(p))) { best = p; if (p.length === goal) break; }
      }
      if (best) {
        best.forEach(c => (grid[c[1] * w + c[0]] = arrows.length));
        arrows.push(best);
        lanes.push(lane(best, w, h));
      }
    }
    const deps = depsWith(null);
    const empty = grid.filter(v => v < 0).length, free = deps.filter(d => !d.size).length;
    return { arrows, score: rounds(deps) * 1.5 - empty * 1.2 - free };
  }
  function make(size, number) {
    const s = SIZES[size], R = rng(number * 7919 + s.w * 104729);
    let best = null;
    for (let i = 0; i < s.tries; i++) {
      const a = attempt(R, s.w, s.h, s.max);
      if (!best || a.score > best.score) best = a;
    }
    return { w: s.w, h: s.h, arrows: best.arrows };
  }
  root.Levels = { make, lane, blocker, SIZES, rng };
})(typeof module === 'object' ? module.exports : window);
