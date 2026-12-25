# Lanterns of Bianjing 汴京灯火 — light 6 great lanterns across a Song-dynasty river capital: 6 quests, 60 coins, 70 townsfolk, on foot / horseback / by boat, ending in fireworks over Rainbow Bridge

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/zzhangnan0m/lanterns-of-bianjing/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/zzhangnan0m/lanterns-of-bianjing/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Light 6 great lanterns across a Song-dynasty river capital: 6 quests, 60 coins,
70 townsfolk, on foot / horseback / by boat, ending in fireworks over Rainbow Bridge.**

An original open-world browser game set in a Song-dynasty river capital at dusk.
Cross the whole walled city — over the Rainbow Bridge 虹桥, through the night market 夜市,
past the Fanlou Tavern 樊楼酒楼, the Iron Pagoda 佛塔, the Imperial City 皇城 and the
city wall — on foot, on horseback, and by boat on the Bian River 汴河. Every great
lantern you light pushes the dark back: its district visibly brightens, warm light pools
spread across the streets, and coins hidden in that quarter start to glint — watch the
city glow district by district on the minimap until the whole capital is lit.

## Play

Open `game/index.html` in a desktop browser (works offline, no network requests),
or serve it locally:

```sh
node serve.ts          # then open http://localhost:8080
```

## How to play

- **Move**: WASD / arrow keys, or click a point to walk there
- **Run**: Shift · **Interact**: E · **Mount horse / board boat**: E or F near them, F to dismount / step ashore
- **Zoom**: mouse wheel · **Mute**: M

Follow the golden dotted route and the minimap (top right) through six quests:

1. **The Festival Begins** — speak with the Lantern Keeper at the Night Market
2. **Light the City** — light the six great festival lanterns across the districts
3. **A Parcel for the Pagoda** — collect a parcel from the Fanlou Tavern host
4. **Across the River City** — deliver it to the monk at the Iron Pagoda (a horse waits at the stable)
5. **Lanterns on the Water** — row from the River Docks and gather five floating river lanterns
6. **The Whole City Glows** — return to the Rainbow Bridge for the fireworks finale

Then free-roam: gather the 60 scattered coins, ride, row, and watch dusk deepen into
lantern-lit night. Seventy townsfolk wander the streets, boats drift the river, and the
soundtrack is synthesized live with WebAudio (pentatonic plucks and chimes).

## Tech

- Pure Canvas 2D + WebAudio, zero assets, zero dependencies, all art drawn in code
- `game/` — the static game (`index.html` + `src/main.js`), plays offline from its own files
- `main.ts` — Node 22 entrypoint: copies `game/` and `screenshots/` to the output folder
  and writes `dossier.json` with the vendored make.fun library
- `vendor/makefun-game.ts` — copied unchanged from the make.fun kit
- `screenshots/` — four real renders of the game (`?shot=1..4` presets: river lanterns cover, night market, horse to the pagoda, fireworks finale)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the dossier locally
```

MIT licensed. All names, art, sounds and code are original to this entry;
Bianjing, the Bian River and the Rainbow Bridge are historical places.
