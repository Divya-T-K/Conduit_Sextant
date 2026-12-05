# CONDUIT SEXTANT

A 2D adventure puzzle game built with HTML5 Canvas and vanilla JavaScript.
Explore flooded substation relay trenches, align the horizon mirrors of
plasma-conduit sextants to chart safe sea lanes, dodge moving shoals, wait
out arcing voltage surges and reach the exit gate.

## Folder contents

```
conduit-sextant/
├── index.html        The complete game (all HTML, CSS and JS in one file)
├── README.md         This file
└── tests/            Optional automated browser checks (Playwright)
    ├── package.json
    ├── full.js       81 checks covering the final testing checklist
    └── fair.js       Simulates lane-crossing windows to confirm shoals are fair
```

The game itself needs only `index.html`. No images, audio files, libraries
or internet connection are used.

## Run the game

1. Open `index.html` in Chrome or Edge (double-click it or drag it into the browser).
2. Click **START GAME**, or **SELECT LEVEL** to pick a level.

Sound starts after your first click or key press (a browser rule).

## Controls

| Action | Keyboard | Mouse |
|---|---|---|
| Move | WASD / arrow keys | — |
| Use a sextant | E or Space (when close) | Click the sextant |
| Rotate a mirror | A / D (tap = 1°, hold = faster) | Drag a dial, scroll the wheel, or ◀ ▶ buttons |
| Pick a mirror | W / S, 1–3 or Tab | Click its dial |
| Activate / deactivate lane | E / Enter | ACTIVATE button |
| Close sextant panel | Esc or Q | CLOSE button |
| Pause / resume | P or Esc | PAUSE button |
| Restart level | R | RESTART button |
| Mute / unmute | M | SOUND button |

## Levels

- **Level 1 — The First Bearing** (tutorial): one sextant, targets 30° · 60° · 90°
  with ±5° tolerance, two slow shoals. Voltage surges start after the lane is charted.
- **Level 2 — Split Horizon**: two sextants (30° · 60° · 90° and 45° · 90° · 135°),
  ±3° tolerance, faster shoals, surges from the start, and wind gusts that blow
  energy tokens off unguarded ledges. The exit needs both lanes active and at
  least one token secured.

Safety starts at 100. A shoal hit costs 20, a voltage surge costs 25. You lose at
0 safety, if all tokens are lost, or if a required sextant becomes unreachable.

## Run the tests (optional)

Requires Node.js 18+.

```
cd tests
npm install
npx playwright install chromium
npm test            # full checklist (prints PASS/FAIL per check)
npm run fairness    # shoal crossing-window simulation
```

`full.js` saves a few screenshots into the `tests` folder while it runs.

## Notes

- Best results per level are kept in the browser's local storage.
- `window.ConduitSextant` is a read-only hook used by the tests; it does not affect play.
- No touch controls; a keyboard and mouse are needed.
