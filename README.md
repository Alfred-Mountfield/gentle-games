# Gentle Games

Calm, ad-free puzzle games for tablets, made for hands that find small or fiddly controls difficult.
Single taps only, no timers, no losing.

**Arrows**: tap an arrow to slide it off the board. If something is in its way, clear that first.

**Garden**: tap a channel to turn it, and bring water to every flower.

**Tiles**: take tiles from the ends of the rows. Pairs clear when they meet on the shelf, which only has a few places.

**Solitaire**: the usual seven columns, played by tapping. Every deal can be finished.

**Words**: unjumble five words on a subject.

Puzzles are made from their number, so changing a puzzle maker changes puzzles people are part-way through.

Plain HTML and JavaScript with no build step. Run it with `python3 -m http.server`.
On Android, open the site in Chrome and choose Add to Home screen, then Install. It then works offline.

Run `./release.py` before each commit. Tablets only take an update when every file matches its hash, and never in the middle of a game.
