# Small Potatoes

A cozy-strategic farming game with a roguelike score engine inside it. You inherit a terraced farm in the Peruvian Andes, plant heirloom potatoes, chain their traits into absurd multipliers, and take down Big Yam, a conglomerate that calls everything a yam.

It runs entirely in the browser. There is no server, account or tracking. Your run and your Tuber Ledger are kept in the browser's local storage.

## Run it

```bash
npm install
npm run dev
```

The dev server prints its address. `npm run build` writes a static site to `dist/`.

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Type-check and build |
| `npm test` | Rules and scoring tests |
| `npm run balance` | Plays hundreds of runs with a bot and prints how far they get |

## How to play

1. Drag a seed onto a plot, or tap the seed and then the plot. Each plot shows what the seed would add there.
2. Put different varieties side by side. Neighbours that differ cross-pollinate, and most traits care about who is next door.
3. Press **Harvest**. Plots resolve from the valley up to the peak, and the score is Yield × Flavor.
4. Beat the season's quota in three harvests, then spend the money at the underground market.

| Terrace | Rule |
| --- | --- |
| Freeze Line, 4,200 m | Kills anything that isn't hardy. Each survivor multiplies Flavor by 1.5. |
| Mid-Slope, 3,500 m | Doubles Flavor |
| Valley Floor, 2,500 m | Doubles Yield, but blight and inspectors land here |

The forecast is exact. The only thing a harvest rolls dice for is whether neighbouring plants produce a hybrid seed.

If the last seed of a lineage dies, it is extinct for that run. Divide a tuber at the market before that happens.

From season 4, a crate marked "LOUISIANA YAMS" may turn up. Take it.

### Keyboard

`1`–`9` pick a seed, `C` compost, `H` or `Space` harvest, `L` ledger, `Esc` back.

## How it is built

TypeScript, Preact and Vite. All art and sound is generated in code, so there are no image or audio assets apart from the link preview card.

- `src/game/`: the rules. Pure functions with a seeded random generator and no DOM. `harvest()` returns a list of steps, which the interface plays back, and the same function produces the live forecast.
- `src/render/`: the mountain, plants and tubers on a 2D canvas, then a WebGL pass that adds ink bleed, misregistration and grain. It lowers its own resolution on slow machines and falls back to plain canvas without WebGL.
- `src/audio/`: a small Web Audio synth for the charango, flute, wind, thuds and chimes.
- `src/ui/`: the interface, the harvest sequence, the market, the ledger and the Expo.

To tune the game, start with `src/game/data.ts` (varieties, traits, relics, campaigns) and `QUOTAS` in `src/game/run.ts`, then run `npm run balance`.

Sound, music and a calmer motion mode are in the in-game menu.
