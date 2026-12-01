# LayGenD

Browser tool that generates static slot game mockup images (2500 x 999 px, safe area 1777 x 999) from basic game info, using placeholder art.

## Use it

Open `index.html` in Chrome, Edge, Firefox or Safari. Nothing to install, no network needed.

- Left: config form, plus Import / Export JSON and a raw JSON editor.
- Right: screen tabs, live preview (safe area overlay toggle), "Download this screen" and "Download all screens (ZIP)".

## What it produces

Grey wireframe mockups (shades of grey, grey gradient background, system fonts), one image per screen, in this order:

01 Base game · 02 Buy Feature popup (3+ features) · 03 Confirm Buy · 04 Free game intro · 05 Free game · 06 Free game outro · 07 Re-buy state · 08 Bet group popups · 09 Big wins (BIG 10x, MEGA 25x, EPIC 50x by default, up to 5 tiers)

Rules enforced: safe area, fixed ribbon, buy feature rule (1 button / 2 stacked / 3+ popup), max 4 left panel buttons (export blocked above that). See [architecture.md](architecture.md).

## Checks

`node tests/render-check.js` renders every screen for six configs and checks size, determinism, the button limit and page errors (needs Playwright with Chromium).

## Files

- [architecture.md](architecture.md): how the tool is built, decisions and open questions.
- [implementation-plan.md](implementation-plan.md): phase-wise plan and status.
- [problemstatement.md](problemstatement.md): full problem statement, layout rules, screens, inputs and acceptance criteria.
- `index.html`: the whole tool (single file).
- `tests/render-check.js`: automated render checks.
- `references/`: layout reference screenshots (third-party games, layout reference only).
