// Words: a subject and a jumbled word. Tap the letters in order to spell it.
const Words = (() => {
// For each subject: short, medium and long words.
const THEMES = {
  'In the garden': ['rose lawn seed spade tulip daisy fern hedge gate pansy', 'flower trowel gravel garden shovel dahlia orchid compost blossom', 'lavender sunflower butterfly greenhouse daffodil bluebell hosepipe snowdrop'],
  'Animals': ['horse sheep tiger zebra otter mouse camel goat bear hare', 'rabbit donkey badger monkey ferret giraffe hamster leopard dolphin beaver', 'elephant hedgehog squirrel kangaroo reindeer crocodile tortoise antelope'],
  'Birds': ['robin wren swan eagle goose crow heron finch stork dove', 'pigeon falcon parrot magpie turkey thrush ostrich sparrow pelican peacock', 'blackbird kingfisher nightingale woodpecker flamingo starling pheasant goldfinch'],
  'In the kitchen': ['spoon knife plate whisk bowl oven fork stove ladle glass', 'kettle teapot saucer grater fridge toaster cooker blender freezer napkin', 'saucepan teaspoon cupboard dishcloth corkscrew casserole breadbin tablecloth'],
  'Food and drink': ['bread cream honey pasta toast bacon soup cake juice scone', 'butter cheese biscuit coffee crumpet custard pancake sausage pudding trifle', 'sandwich marmalade chocolate porridge omelette lemonade spaghetti shortbread'],
  'Fruit and vegetables': ['apple lemon grape peach onion mango plum leek pear swede', 'carrot banana cherry tomato orange potato parsnip cabbage spinach apricot', 'raspberry cucumber broccoli blueberry asparagus pineapple beetroot artichoke'],
  'Clothes': ['shirt scarf dress glove skirt shoe boot coat jeans socks', 'jacket jumper sandal blouse slipper bonnet tights pyjamas mittens', 'trousers cardigan raincoat waistcoat dungarees nightgown swimsuit underwear'],
  'Around the house': ['table chair clock lamp sofa shelf door couch piano towel', 'carpet window pillow mirror candle blanket curtain cushion bedroom hallway', 'bookcase bathroom telephone wardrobe armchair fireplace television staircase'],
  'Weather and seasons': ['rain cloud storm frost sunny snow wind misty hail windy', 'breeze autumn summer winter spring drizzle thunder rainbow showers', 'sunshine lightning snowflake hurricane raindrop blizzard forecast moonlight'],
  'Jobs': ['baker nurse actor judge pilot chef vicar clerk guard diver', 'doctor farmer teacher butcher plumber builder dentist postman florist sailor', 'gardener carpenter librarian policeman hairdresser scientist astronaut shepherd'],
  'Places in Britain': ['leeds wales derby devon kent perth luton essex truro dover', 'london oxford bristol cardiff belfast glasgow swansea norfolk durham exeter', 'edinburgh cambridge liverpool newcastle brighton cornwall yorkshire inverness'],
  'By the sea': ['beach shell waves crab boat pier sand cliff tide coast', 'seagull lobster harbour anchor island pebble bucket paddle seaweed dinghy', 'lighthouse sandcastle starfish deckchair jellyfish promenade fisherman driftwood'],
};
const LIST = Object.entries(THEMES).map(([name, l]) => [name, l.map(w => w.toUpperCase().split(' '))]);
const COUNT = 5;
let theme, words, jumble, at, placed, right, wrong, hintPad, view, save, shown;

const shuffled = (l, R) => l.map(v => [v, R()]).sort((a, b) => a[1] - b[1]).map(v => v[0]);
function load(size, state) {
  save = state;
  const k = ['small', 'medium', 'large'].indexOf(size), n = state.n - 1, lap = Math.floor(n / LIST.length);
  // Every subject comes round before any repeats, and brings different words the second time.
  theme = shuffled(LIST, Levels.rng(41))[n % LIST.length];
  const all = shuffled(theme[1][k], Levels.rng(90 + Math.floor(lap / 2) + n % LIST.length * 7));
  words = lap % 2 ? all.slice(-COUNT) : all.slice(0, COUNT);
  jumble = words.map((w, i) => {
    const R = Levels.rng(state.n * 877 + i * 31 + k);
    for (;;) { const o = shuffled([...w].map((_, j) => j), R); if (o.map(j => w[j]).join('') !== w && o[0] !== 0) return o; }
  });
  at = Math.min(state.at || 0, COUNT);
  placed = (state.placed || []).slice(); // which jumbled letters are in the answer, in order
  right = 0; wrong = 0; hintPad = -1; shown = new Map();
}
const word = () => words[Math.min(at, COUNT - 1)];
const letter = k => word()[jumble[Math.min(at, COUNT - 1)][k]];
const spelt = () => placed.map(letter).join('');
const done = () => at >= COUNT;
function layout(W, H) {
  view = { W, H };
  if (shown) shown.clear();
}
function spots() {
  const { W, H } = view, n = word().length;
  const a = Math.min((W - 30) / n, 120, H * 0.17); // answer places
  const per = n > 5 ? Math.ceil(n / 2) : n, rows = Math.ceil(n / per);
  const p = Math.min((W - 30) / per, 150, H * (rows > 1 ? 0.2 : 0.26)); // letters to choose from
  return { a, p, slot: k => [W / 2 + (k - n / 2 + 0.5) * a, H * 0.36],
    pad: k => { const r = Math.floor(k / per), m = r < rows - 1 ? per : n - per * (rows - 1); return [W / 2 + (k % per - m / 2 + 0.5) * p, H * (rows > 1 ? 0.66 : 0.72) + r * p * 1.04]; } };
}
function block(ctx, x, y, s, ch, look) {
  const w = s * 0.9, r = s * 0.15;
  ctx.fillStyle = look.good ? '#1d5233' : '#a8823c'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - w / 2 + s * 0.06, w, w, r); ctx.fill();
  ctx.fillStyle = look.good ? '#2f7a4a' : '#fffdf6'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - w / 2, w, w, r); ctx.fill();
  ctx.strokeStyle = look.edge ? '#f2a900' : look.good ? '#1d5233' : '#b59a62'; ctx.lineWidth = look.edge ? s * 0.08 : 2; ctx.stroke();
  ctx.fillStyle = look.good ? '#fff' : '#2b2a33'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `700 ${s * 0.58}px system-ui, Roboto, sans-serif`;
  ctx.fillText(ch, x, y + s * 0.03);
}
let lastDraw = 0;
function draw(ctx, now, pressed) {
  const { W, H } = view;
  let busy = false;
  if (right && now - right > 1500) { // on to the next word
    right = 0; shown.clear();
    at++; placed = [];
  }
  const n = word().length, L = spots(), dt = Math.min(50, now - lastDraw); // only now, as the word may have just changed
  lastDraw = now;
  if (right) busy = true;
  ctx.fillStyle = '#1f5f8b'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.min(46, W / 15)}px system-ui, Roboto, sans-serif`;
  ctx.fillText(theme[0], W / 2, H * 0.09);
  for (let k = 0; k < COUNT; k++) {
    ctx.fillStyle = k < at + (right ? 1 : 0) ? '#2f7a4a' : '#d3c7ab';
    ctx.beginPath(); ctx.arc(W / 2 + (k - 2) * 38, H * 0.18, 11, 0, 7); ctx.fill();
  }
  const shake = wrong && now - wrong < 450 ? Math.sin((now - wrong) / 32) * 7 * (1 - (now - wrong) / 450) : 0;
  if (shake) busy = true;
  for (let k = 0; k < n; k++) {
    const [x, y] = L.slot(k), w = L.a * 0.9;
    ctx.fillStyle = '#e6dcc6'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - w / 2, w, w, L.a * 0.15); ctx.fill();
  }
  for (let k = 0; k < n; k++) {
    const i = placed.indexOf(k), [x, y] = i >= 0 ? L.slot(i) : L.pad(k), s = i >= 0 ? L.a : L.p;
    const v = shown.get(k) || { x, y, s }, f = 1 - Math.exp(-dt / 60);
    if (Math.hypot(x - v.x, y - v.y) > 0.7) { v.x += (x - v.x) * f; v.y += (y - v.y) * f; v.s += (s - v.s) * f; busy = true; } else Object.assign(v, { x, y, s });
    shown.set(k, v);
    block(ctx, v.x + (i >= 0 ? shake : 0), v.y - (pressed.includes(k) ? s * 0.05 : 0), v.s, letter(k), { good: right || done(), edge: hintPad === k });
  }
  return busy;
}
function pick(x, y) {
  if (right || done()) return -1;
  const L = spots();
  let best = -1, near = 0.85;
  for (let k = 0; k < word().length; k++) {
    const i = placed.indexOf(k), [a, b] = i >= 0 ? L.slot(i) : L.pad(k), d = Math.hypot(x - a, y - b) / (i >= 0 ? L.a : L.p);
    if (d < near) { near = d; best = k; }
  }
  return best;
}
function keep() { save.at = right ? at + 1 : at; save.placed = right ? [] : placed; Shell.store(); }
function tap(k) {
  if (right || done()) return;
  hintPad = -1;
  const i = placed.indexOf(k);
  if (i >= 0) { placed.splice(i, 1); Shell.note([262], 0.1); } else { placed.push(k); Shell.note([330 + 30 * placed.length], 0.1); }
  Shell.say('');
  if (placed.length === word().length) check();
  keep();
}
function check() {
  if (spelt() !== word()) {
    wrong = performance.now();
    Shell.note([220], 0.12);
    return Shell.say('Not quite. Tap a letter to take it back out.');
  }
  Shell.note([392, 523], 0.15);
  if (at + 1 >= COUNT) { at++; return Shell.finish(1500); }
  // Keep showing this word for a moment before moving on.
  right = performance.now();
}
// A hint puts the next letter in the right place, first taking out any that are wrong.
function hint() {
  if (right || done()) return;
  let ok = 0;
  while (ok < placed.length && letter(placed[ok]) === word()[ok]) ok++;
  placed.length = ok;
  for (let k = 0; k < word().length; k++) if (!placed.includes(k) && letter(k) === word()[ok]) { placed.push(k); hintPad = k; break; }
  Shell.note([440], 0.1); Shell.say('');
  if (placed.length === word().length) check();
  keep();
}
function cover(ctx, S) {
  const s = S * 0.46;
  [['A', 0.27, 0.27], ['B', 0.73, 0.27], ['C', 0.27, 0.73], ['D', 0.73, 0.73]].forEach(([c, x, y]) => block(ctx, S * x, S * y, s, c, { good: c === 'C' }));
}
return { id: 'words', name: 'Words', tip: 'Tap the letters in order to spell the word.',
  repeatMs: 300, load, layout, draw, pick, tap, hint, done, cover, reach: () => spots().p * 0.7, LIST,
  debug: () => ({ word: word(), at, busy: !!right, left: word().length - placed.length, letters: [...word()].map((_, k) => letter(k)), placed,
    where: k => { const L = spots(), i = placed.indexOf(k); return i >= 0 ? L.slot(i) : L.pad(k); } }) };
})();
