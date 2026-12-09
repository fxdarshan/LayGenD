# LayGenD: Architecture

Status: v1, open questions resolved 2026-12-01
Owner: Darshan
Date: 2026-12-01
Source: [problemstatement.md](problemstatement.md) plus Darshan's answers of 2026-12-01 (section 2).

This document says how LayGenD is built: technology, file layout, data model, layout engine, renderer, screen pipeline, UI, export, validation, testing and deployment. Section 16 records how the follow-up questions were resolved.

---

## 1. Summary

LayGenD is a client side web app. A config object (game facts) goes through a **layout engine** (pure maths, no drawing) that produces boxes for every element, then a **renderer** draws those boxes as grey wireframe placeholders on an HTML canvas at 2500 x 999 px. A **screen catalogue** decides which screens exist for a config and how each is composed (base scene, dim, overlay). An **exporter** turns canvases into PNG/JPG files and a ZIP.

```
 config (JSON) ──► validate ──► layout engine ──► renderer ──► canvas 2500x999 ──► PNG / JPG / ZIP
                      │               │               ▲
                      ▼               ▼               │
                  warnings      screen catalogue ─────┘
```

---

## 2. Decisions from Darshan (2026-12-01)

| # | Topic | Decision |
|---|---|---|
| 1 | Placeholder look | Plain grey wireframe, using different shades of grey. No colour art. |
| 2 | Palettes | Dropped for v1: wireframes are grey only (see Q1 in section 16). |
| 3 | Big win tiers | Five tiers (Darshan, 2026-12-01): NICE WIN 10x, MEGA WIN 25x, SUPERB 50x, SENSATIONAL 100x, SUPER SENSATIONAL 250x of the bet (multipliers proposed, awaiting OK). The amount shown is money: threshold x bet. |
| 4 | Free game screens | Free game in-play screen is wanted. Flow: Base game > Buy feature > Free game intro > Free game > Free game outro > Base game. |
| 5 | Intro / outro prompt | "PRESS ANYWHERE TO CONTINUE" in small font on both intro and outro. No START or CONTINUE button. |
| 6 | Confirm Buy from popup | Only when there are more than 2 buyable features. |
| 7 | Left panel | Maximum 4 buttons, for example Buy Free Spins, Buy Super Free Spins, Re-buy, Ante Bet. |
| 8 | Background | Plain grey gradient. |
| 9 | Fonts | System fonts. |
| 10 | Hosting | GitHub Pages is allowed. |

---

## 3. Technology choices

| Choice | Decision | Why |
|---|---|---|
| Language | Plain JavaScript (ES2020), no framework, no build step | Opens directly from disk and on GitHub Pages; nothing to install (PS goal 5, AC 11). |
| Rendering | HTML Canvas 2D at native 2500 x 999 | Pixel exact export (PS 10). |
| Dependencies | None. ZIP writer and CRC32 are written in house (stored, no compression, since PNG/JPG are already compressed) | PS 10: no external services. |
| Fonts | System font stack: `"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`, bold weights | Decision 9. Text is measured at draw time, so small metric differences between OSes are absorbed by shrink to fit. |
| Randomness | Seeded PRNG (mulberry32) | Same seed gives the same image (AC 7, 10). `Math.random` is used only by the Reshuffle button to pick a new seed. |
| Delivery | One file, `index.html`, with inline CSS and JS | Works by double click, on Pages, and can be emailed. Source sections inside the file mirror the modules in section 4. |

---

## 4. File and module layout

Repository:

```
/index.html            the whole tool (deployed as is)
/architecture.md       this document
/problemstatement.md   requirements
/README.md             how to use, status
/references/           layout screenshots (not used at runtime)
/tests/                Playwright checks (dev only, not deployed)
  render.spec.js
  configs/*.json       test configs (one per grid type and buy case)
```

Logical modules inside `index.html`, in source order. Each is a plain object or a set of functions with no hidden shared state except `cfg`.

| Module | Responsibility | Depends on |
|---|---|---|
| `constants` | Canvas and safe area sizes, ribbon box, zone defaults, grey style tokens | none |
| `config` | Default config, deep merge of imported JSON over defaults, schema normalising (clamp numbers, fill missing fields) | constants |
| `validate` | Produces a list of warnings and blocking errors (section 11) | config, layout |
| `rng` | Seeded PRNG, one stream per purpose (symbols, variable reel heights) so changing one never shifts the other | none |
| `format` | Money formatting (`symbol`, `decimals`), slug for file names | config |
| `layout` | Pure functions: config + screen state → boxes for every element (section 6). No drawing | constants, config, rng |
| `draw.primitives` | Rounded rect, wireframe box, label, shrink-to-fit text, word wrap, round button, dim layer | constants |
| `draw.components` | Background, grid and symbols, logo, mascot, left panel, jackpot bar, backdrop, multiplier tube, win summary, ribbon, top-right buttons, modal shells, cards, bet control, overlays | primitives, layout |
| `screens` | Screen catalogue: which screens exist for a config, their order, file names and composition recipe (section 8) | layout, components |
| `export` | Canvas → Blob (PNG/JPG), ZIP writer, file download | screens |
| `ui` | Form, JSON editor, import/export, tabs, preview, overlay toggle, warnings panel | everything |

Rule: `layout` never touches a canvas, and `draw.*` never decides positions. This keeps the layout testable (Playwright can read boxes and assert they are inside the safe area without pixel analysis).

---

## 5. Data model

### 5.1 Config (JSON)

Same shape as problemstatement.md section 9, with these changes from the decisions in section 2:

```json
{
  "gameName": "Game Logo",
  "currency": { "symbol": "$", "decimals": 2 },
  "credit": 100000.00,
  "baseBet": 2.00,
  "grid": { "type": "6x5", "cols": 6, "rows": 5, "rowsPerReel": [3, 5, 7, 6, 4, 5, 2], "rowsFromSeed": false },
  "symbols": { "high": ["H1", "H2", "H3", "H4"], "low": ["L1", "L2", "L3", "L4", "L5", "L6"], "specials": [{ "name": "WILD", "on": true }, ...] },   // section 32
  "logo": { "position": "top-center", "bannerAboveGrid": false },
  "mascot": { "enabled": true },
  "freeGames": [
    { "name": "Free Spins", "spins": 10, "priceMultiplier": 100, "description": "Standard free spins", "buyable": true,
      "introExtraLine": "", "outroWin": 500 },
    { "name": "Super Free Spins", "spins": 10, "priceMultiplier": 250, "description": "Minimum multiplier 6x", "buyable": true,
      "introExtraLine": "", "outroWin": 500 }
  ],
  "betGroups": [
    { "name": "Special Bets", "options": [
      { "name": "Ante Bet 1", "betMultiplier": 1.5, "description": "2x chance of feature" },
      { "name": "Ante Bet 2", "betMultiplier": 2.5, "description": "5x chance of feature" }
    ] }
  ],
  "jackpots": { "enabled": false, "tiers": [ { "name": "Mini", "value": 50 }, { "name": "Major", "value": 450 }, { "name": "Grand", "value": 15000 }, { "name": "Mega", "value": 1500 } ] },
  "featureBackdrop": { "enabled": false, "label": "FEATURE BACKDROP" },
  "multiplierTube": { "enabled": false, "values": ["2x", "15x", "1000x"] },
  "winSummary": { "enabled": false, "rows": [ { "count": 10, "amount": 2.00 }, { "count": 8, "amount": 0.80 } ] },
  "bigWins": [ { "name": "NICE WIN", "multiplier": 10 }, { "name": "MEGA WIN", "multiplier": 25 }, { "name": "SUPERB", "multiplier": 50 }, { "name": "SENSATIONAL", "multiplier": 100 }, { "name": "SUPER SENSATIONAL", "multiplier": 250 } ],
  "ribbon": { "message": "HOLD SPACE FOR TURBO SPIN", "secondLine": "", "showLobbyAndClose": false },
  "rebuyFeature": "Super Free Spins",
  "export": { "format": "png", "jpgQuality": 0.92, "showSafeArea": false },
  "seed": 12345
}
```

Changes against the problem statement:

| Field | Change | Reason |
|---|---|---|
| `theme` (palette, primary, accent) | Removed from v1 | Decision 1: grey wireframe; Q1. |
| `bigWins[].amount` | Renamed `multiplier`; screen shows `multiplier x baseBet` as money | Decision 3. |
| `freeGames[].introExtraLine` | New, optional, empty by default | PS screen 07 mentions an optional extra line. |
| `featureBackdrop` | New | PS 5.4 lists the backdrop but the PS schema had no field for it. |
| `grid.rowsFromSeed` | New | PS 5.1: reel heights "entered by the user or generated from the seed". |
| `freeGames[].outroWin` | New, money amount shown on the outro, default 500 | Q3. |

Normalising rules on import: unknown keys are kept (forward compatible), missing keys take defaults, numbers are clamped (grid 3 to 8, high/low symbols 0 to 8, 7-col reel heights 1 to 12, decimals 0 to 4).

### 5.2 Derived facts (computed, never stored)

| Name | Definition |
|---|---|
| `buyables` | `freeGames` with `buyable: true`, in config order |
| `N` | `buyables.length` |
| `price(f)` | `f.priceMultiplier x baseBet` |
| `betCost(o)` | `o.betMultiplier x baseBet` |
| `bigWinAmount(t)` | `t.multiplier x baseBet` |
| `rebuyTarget` | buyable feature named `rebuyFeature`, else the first buyable |

### 5.3 Screen state

Every screen is rendered from `(cfg, state)`. `state` holds only per screen differences:

```
{
  mode: "base" | "freegame",
  rebuy: false,                 // show Re-buy button
  ribbonMessage: null,          // override, e.g. "PLACE YOUR BETS!", "FREE SPINS"
  ribbonCentre: "message" | "totalBet",
  feature: <freeGame> | null,   // which free game the screen is about
  overlay: null | { kind, ... } // popup or full-screen overlay drawn after dimming
}
```

---

## 6. Layout engine

All boxes are `{x, y, w, h}` in **safe area coordinates** (origin top-left of the safe area, 1777 x 999). The renderer translates by `x + 361` once.

### 6.1 Fixed constants

| Item | Box (safe coords) |
|---|---|
| Safe area | 0, 0, 1777, 999 (canvas x 361 to 2138) |
| Bottom ribbon | 0, 879, 1777, 120 |
| Left panel | 40, 130, 300, 720 |
| Right panel | 1380, 60, 397, 820 |
| Grid area (before adjustments) | 360, 110, 1000, 760 |
| Logo, top centre | 588, 0, 600, 130 |
| Logo, top-left | 40, 0, 300, 130 |
| Logo, top-right | 1380, 0, 397, 130 (mascot then starts at y 140) |
| Logo, right side | 1395, 200, 367, 300 (no mascot) |

### 6.2 Grid area adjustments, in order

1. Logo banner above grid (top centre only): grid area top moves to y 140, banner sits at y 8 to 132 across the grid frame width.
2. Jackpot bar on: a 70 px bar is placed at the top of the grid area, full grid frame width; grid area top moves down 82 px.
3. Multiplier tube on: grid area width shrinks by 130 px; the tube (110 px wide, grid frame height) sits 16 px right of the frame.

### 6.3 Grid sizing

- Frame padding 14 px.
- Fixed grids (3x3, 5x3, 5x4, 5x5, 6x5, 6x6, 7x7, 8x8, custom): square cells, `cell = min(innerW / cols, innerH / rows)`.
- 7 column variable: reel width `min(innerW / 7, innerH / 4.2)`; every reel uses the full inner height, split equally between its rows.
- Frame is centred in the (adjusted) grid area.
- Warning if any cell side is below 60 px (PS 9).

### 6.4 Left panel stack

Items top to bottom (PS 6), each with a base height:

| Item | Shown when | Height |
|---|---|---|
| Buy button per feature | N = 1 or 2 | 205 |
| "BUY FEATURE / N OPTIONS" | N >= 3 | 205 |
| Re-buy | Re-buy state | 205 |
| One button per bet group | always, per group | 205 |
| Win summary | `winSummary.enabled` | 30 + 56 per row (max 3 rows) |
| Total multiplier meter | free game in-play screen, when the feature's `meter` is on | 230 (see 8.4) |
| Free game panel (counter + total win) | free game in-play screen, replaces all buttons | 300 (see 8.4) |

**Button proportions (Darshan, 2026-12-01):** buttons match the Sugar MegaRush reference (ref05, ref06): near square, 225 wide x 205 tall, gap 36, large two line title ("BUY / FEATURE", "SPECIAL / BETS"), smaller second line ("4 OPTIONS" or the price), bet groups add the toggle bar below. The buttons stay on the left. The win summary and free game panel keep a width of 260, the meter 230.

Fitting: if the stack is taller than the space from y 130 to y 859, the gap first shrinks to 16, then all items scale down evenly, keeping their shape. A warning is raised only below 70 percent (4 buttons fit at about 83 percent without a warning).

**Button limit (decision 7):** at most 4 buttons in the left panel. Counted: buy buttons, BUY FEATURE N OPTIONS, Re-buy, bet group buttons. The win summary is not a button and does not count (Q4). The count is checked for the worst case screen (the Re-buy state). More than 4 is a blocking error shown in the warnings panel, and the export buttons are disabled until fixed.

### 6.5 Ribbon layout (identical on every screen)

| Item | Position (safe coords, ribbon top = 879) |
|---|---|
| Menu, sound | circles r 20 at (40, 913) and (40, 963) |
| Info | circle r 30 at (96, 939) |
| CREDIT label / value | x 150 / x 270, y 921 |
| BET label / value | x 150 / x 270, y 961 |
| Message (1 or 2 lines) | centred at x 905, max width 640 |
| Bet minus / plus | circles r 34 at (1420, 909) and (1680, 909) |
| Spin | circle r 84 at (1550, 901), overlaps grid bottom-right as in the references |
| Autoplay pill | 1470, 961, 160 x 34 |
| Total bet control (Confirm Buy from side button only) | replaces the message, centred at x 905 |

### 6.6 Modals and overlays

- Modals are centred horizontally in the safe area, vertically in the space above the ribbon, with at least 40 px margin to every safe area edge (PS 8). A modal that would break the margin raises a warning.
- Card grid in Buy Feature and bet group popups: up to 4 cards in one row; above 4, two rows. Card 300 x 200, gap 22.
- Full-screen overlays (intro, outro, big win) use the whole safe area above the ribbon; the ribbon stays visible and dimmed.

---

## 7. Renderer and style

### 7.1 Draw order (every screen)

1. Background, full 2500 x 999 (bleed bands included).
2. Feature backdrop, jackpot bar, grid frame and cells, multiplier tube.
3. Mascot, left panel, logo, top-right Lobby / Close.
4. Bottom ribbon.
5. If the screen has an overlay: dim layer over the whole canvas (black at 60 percent opacity, so the scene shows at about 40 percent brightness, PS 8), then the overlay.
6. Preview only: safe area overlay (dashed outline, tinted bleed bands). Exported only when "Show safe area in export" is ticked.

### 7.2 Grey wireframe style (decision 1, 8)

All art is greys only. Shades are tokens in `constants` so they can be tuned in one place. Proposed values:

| Token | Hex | Used for |
|---|---|---|
| `bgTop` / `bgBottom` | `#4a4a4a` / `#1f1f1f` | Background vertical gradient (decision 8) |
| `frame` | `#8c8c8c` | Grid frame, modal border |
| `frameInner` | `#2a2a2a` | Grid inside, modal body |
| `panel` | `#5c5c5c` | Buttons, cards, logo plate |
| `panelAlt` | `#707070` | Re-buy button, highlighted card |
| `symHigh` | `#9e9e9e` | High pay symbol tiles |
| `symLow` | `#5a5a5a` | Low pay symbol tiles |
| `symSpecial` | `#c8c8c8` | WILD, SCATTER, BONUS tiles (dashed border) |
| `line` | `#d0d0d0` | Outlines, 2 to 4 px |
| `textMain` | `#ffffff` | Labels and values |
| `textSub` | `#bdbdbd` | Secondary labels, "PRESS ANYWHERE TO CONTINUE" |
| `dim` | `rgba(0,0,0,0.6)` | Dim layer |

Wireframe conventions:

- Each element is a flat filled rounded box with a light outline and a centred text label naming the element (for example "LOGO: Game Logo", "MASCOT").
- Symbols are distinguished by grey shade and label (H1 to H4, L1 to L6 or A K Q J 10 9, WILD, SCATTER, BONUS), not by colour.
- No gradients except the background (decision 8). No gloss, no shadows.
- Buttons that would be red/green in a real game (X / check, CANCEL / YES) are told apart by label and icon only.

### 7.3 Text

- `fitText(str, maxW, size, minSize)`: shrink one step at a time until it fits; if it still does not fit at `minSize`, draw it anyway and raise a warning (PS 9).
- `wrapText(str, maxW, size, minSize, maxLines)`: word wrap, shrinking the shared size until it fits in `maxLines`.
- Labels are upper case.

---

## 8. Screen catalogue

Screens follow the flow in decision 4: Base game > Buy feature > Free game intro > Free game > Free game outro > Base game (Re-buy). Bet popups and big wins come after the flow. Numbers below are the file numbers; they replace the numbering in PS 8 (Q5). Free game screens 04 to 06 are produced per free game, in that order for each.

| # | Screen | Exists when | One image per | Composition |
|---|---|---|---|---|
| 01 | Base game | always | config | base scene |
| 02 | Buy Feature popup | N >= 2 | config | base, dim, Buy Feature modal (title editable) |
| 03 | Confirm Buy | N >= 1 | each buyable feature | N >= 2: base, dim, Confirm modal (back, X, card, CANCEL / YES; title editable). N = 1: base with ribbon centre = Total Bet, dim, price plate with X / check |
| 04 | Free game intro | per free game | free game | base, dim, intro overlay |
| 05 | Free game (in play) | per free game | free game | free game scene (8.4) |
| 05 | Retrigger (extra free spins) | per free game, `retrigger` on (default) | free game | free game scene, dim, framed square over the grid: "+N" (`retriggerSpins`, default 10) and the label (`retriggerLabel`, default FREE SPINS; e.g. RESPINS for other features). Darshan, 2026-12-02 (pref27). Same in landscape and portrait |
| 06 | Free game outro | per free game | free game | free game scene, dim, outro overlay |
| 07 | Base game, Re-buy state | N >= 1 | config (`rebuyFeature`) | base scene with Re-buy button |
| 08 | Bet group popup | per bet group | bet group | base with ribbon message "PLACE YOUR BETS!", dim, cards modal |
| 09 | Big win | per tier | tier | base, dim, big win overlay |

File name: `{game-slug}_{nn}_{screen}[_{item-slug}].{png|jpg}`, for example `placeholder-game_04_freegame-intro_super-free-spins.png`.

### 8.1 Buy Feature popup (02)

Title "BUY FEATURE", close X top-right, one card per buyable feature (name, price, description), "BASE BET  -  $2.00  +" control below the cards.

### 8.2 Confirm Buy (03)

- From popup (N >= 3, decision 6): modal with back arrow, "CONFIRM BUY", close X, the chosen feature card, CANCEL and YES.
- From the side button (N = 1): large plate "BUY {FEATURE}" with price, X and check buttons below it, and "TOTAL BET  -  $value  +" in place of the ribbon message.

### 8.3 Free game intro (04)

Full-screen overlay over the dimmed base game:

```
            {FEATURE NAME}                (large)
     YOU HAVE WON {spins} FREE SPINS      (medium)
          {introExtraLine}                (medium, only if set)

     PRESS ANYWHERE TO CONTINUE           (small, textSub)  ← decision 5
```

### 8.4 Free game in play (05)

The free game version of the base layout (PS 8, screen 08):

- Same background, grid, logo, mascot and ribbon as the base game; no separate free game look (Q7).
- Left panel: all buy, re-buy and bet buttons hidden. In their place, one panel with "FREE SPINS 1 / {spins}" and "TOTAL WIN $0.00" as placeholder values (Q2).
- Total multiplier meter (Darshan, 2026-12-01, ref13): a round spiked badge above that panel with "MULTIPLIER", the value (e.g. "6X") and a "TOTAL" tag. On by default for every free game (Free Spins and Super Free Spins); each free game has a `meter` on/off switch and a `meterValue` (defaults 2 and 6). It is an editable element (`left.meter`) like the other left items.
- Ribbon message "FREE SPINS". Spin button drawn the same (PS says the ribbon is fixed).

### 8.5 Free game outro (06)

Overlay over the dimmed free game scene:

```
          CONGRATULATIONS                  (large)
 YOU HAVE WON {amount} IN {spins} FREE SPINS (medium)

     PRESS ANYWHERE TO CONTINUE           (small, textSub)  ← decision 5
```

`{amount}` is the feature's `outroWin` field (Q3).

### 8.6 Bet group popup (08)

Modal titled with the group name, one card per option (name, `betCost`, description), "BASE BET -/+" control, ribbon message "PLACE YOUR BETS!". No option shown as selected.

### 8.7 Big win (09)

Overlay over the dimmed base game: tier name very large in the centre, amount (`multiplier x baseBet`, money format) below it. Default tiers (Darshan, 2026-12-01): NICE WIN 10x, MEGA WIN 25x, SUPERB 50x, SENSATIONAL 100x, SUPER SENSATIONAL 250x, so all 5 tier slots are used by default; tiers can be renamed, re-valued or removed.

---

## 9. UI

Single page, two columns (stacks on narrow screens):

- **Left, config form**, in collapsible sections with only one open at a time (Darshan, 2026-12-01: less scrolling). Lists (free games, bet groups and their options, big win tiers) show one item at a time, chosen from a dropdown with Add and Remove beside it. The Game section was removed (Darshan, 2026-12-01): game name is edited by clicking the logo, credit and base bet by clicking the bottom ribbon (the ribbon itself stays fixed); currency, decimals and seed keep their defaults and can still be set through the config JSON. Sections: Grid and symbols, Logo and mascot, Free games (list with add/remove; name, spins, price x bet, description, buyable, intro extra line), Re-buy feature, Bet groups (list, each with options), Optional elements (jackpot bar, backdrop, multiplier tube, win summary), Big wins (list, max 5), Ribbon, Export. Under the form, a raw JSON editor with "Apply JSON".
- **Top bar**: Import JSON, Export JSON, Reset to defaults.
- **Right, preview**: screen tabs in catalogue order, the selected screen scaled to fit, safe area overlay toggle (on by default in preview), Reshuffle, Download this screen, Download all screens (ZIP).
- **Warnings panel** under the preview: all warnings and errors for all screens, not just the visible one.

Form and JSON editor read and write the same `cfg`. Every change re-renders the visible screen on the next animation frame; warnings are recomputed over all screens.

---

## 10. Export

- Each screen renders on an offscreen 2500 x 999 canvas; preview scaling never touches the export path (AC 1).
- PNG via `canvas.toBlob("image/png")`; JPG via `canvas.toBlob("image/jpeg", jpgQuality)`. JPG gets an opaque background since the background is always drawn full canvas.
- ZIP: all screens plus `{game-slug}_config.json`, so the set can be regenerated (PS goal 6, AC 10).
- Download via an object URL and a temporary `<a download>` element (works in Chrome, Edge, Firefox, Safari).

---

## 11. Validation

| Check | Level | Source |
|---|---|---|
| Any grid cell under 60 px | warning | PS 9 |
| Text does not fit at minimum size | warning | PS 9 |
| Left panel scaled to fit | warning | PS 6.4 |
| More than 4 left panel buttons on any screen | error (export disabled) | decision 7 |
| Modal breaks 40 px safe area margin | warning | PS 8 |
| Any layout box outside the safe area | error (should never happen; guards regressions) | PS 4 |
| `rebuyFeature` not a buyable feature | warning, falls back to first buyable | PS 6.2 |
| Invalid JSON on import | error message, config unchanged | PS 10 |

The buy feature rule (PS 6.1) is derived from `N` only and cannot be overridden.

---

## 12. Determinism

- Symbol placement uses `rng(seed)` drawn in a fixed cell order (reel by reel, top to bottom).
- 7-col reel heights, when `rowsFromSeed` is on, use a separate stream `rng(seed ^ constant)`.
- No time, locale or window size enters the render. Money formatting uses a fixed `en-US` grouping with the configured symbol and decimals.
- Re-importing an exported JSON gives byte identical PNGs in the same browser (AC 10).

---

## 13. Testing

`tests/render.spec.js` (Playwright, Chromium; run locally, not part of the deployed page). The page exposes `window.LayGenD` (screens, layout, render, loadConfig, warnings) for these checks.

| Test | Covers |
|---|---|
| Every screen of every test config is exactly 2500 x 999, PNG and JPG | AC 1 |
| All layout boxes of every screen lie inside 0..1777 x 0..999 | AC 2 |
| Ribbon region pixels identical across base scene screens of one config | AC 3 |
| N = 2: one BUY FEATURE / 2 OPTIONS button, popup with 2 cards, a Confirm Buy per feature. N = 4: popup with 4 cards, 4 Confirm Buys. Re-buy price equals buy price | AC 4 |
| Price text equals `priceMultiplier x baseBet` formatted | AC 5 |
| Four logo positions; right side has no mascot box | AC 6 |
| Each grid type renders; same seed twice gives identical data URLs | AC 7 |
| Screen list for the typical config matches section 8 | AC 8 |
| Export JSON, re-import, compare images | AC 10 |
| More than 4 buttons gives a blocking error | decision 7 |

Manual check per release: open `index.html` from disk in Chrome, Edge, Firefox and Safari (AC 11).

---

## 14. Deployment

Decision (Darshan, 2026-12-01): GitHub is only the private repository; nobody else accesses it. The team uses a separate shareable link.

- The repository `fxdarshan/LayGenD` is **private**. Work happens on a feature branch and goes to `main` through a pull request.
- No GitHub Pages (it would need a paid plan and would show the GitHub username in the address).
- The team link is a **claude.ai published page** built from `index.html` by `tools/build-artifact.py` (it only strips the `<html>/<head>/<body>` skeleton, which the publisher adds itself) into `dist/laygend.html`. The page holds only the tool: no repository, references or other files.
- The page is private to its owner until Darshan shares it from the page's **Share** menu. Viewers need access granted there.
- Inside the published page the browser blocks direct downloads, so the tool saves PNG / JPG / ZIP / JSON through the page's `downloads` capability (the viewer confirms each save). Opened from disk, `index.html` downloads normally.
- `index.html` stays usable straight from a clone.

## 15. Build order (after this document is approved)

1. Constants, config, normalising, format, rng.
2. Layout engine with box tests (sections 6, 13).
3. Grey wireframe primitives and components (section 7).
4. Screens 01, 07 (base, re-buy), then 02, 03 (buy flow).
5. Screens 04, 05, 06 (free game flow).
6. Screens 08, 09 (bet popups, big wins).
7. UI form, JSON editor, warnings, export, ZIP.
8. Tests, README, Pages.

Status: all steps done on branch `claude/project-thread-hib1po` except Pages, which follows the merge to `main`.

---

## 16. Follow-up questions and resolutions

Darshan's answer (2026-12-01): "doesn't matter as we're creating just wireframes". Each was resolved with the simplest option:

| # | Question | Resolution |
|---|---|---|
| Q1 | Grey wireframe vs the 5 palettes | No palettes. Grey only; `theme` removed from the config. |
| Q2 | Free game in-play counter and total win | Fixed placeholders: "FREE SPINS 1 / {spins}" and "TOTAL WIN $0.00". |
| Q3 | Outro won amount | Per-feature `outroWin` field, default 500, shown in money format. |
| Q4 | Does the win summary count toward the 4-button limit | No, only buttons count. |
| Q5 | Screen numbering | Section 8 numbering, following Darshan's flow. |
| Q6 | Confirm Buy from popup (N >= 3) | One image, using the first buyable feature. |
| Q7 | Free game in-play look | Same as base game; only the left panel and ribbon message change. |

---

## 17. Manual editing and drag and drop

Request (Darshan, 2026-12-01): "I must get controls to be able to change anything in the tool. You need to add drag and drop to adjust things manually."

Darshan answered the design questions on 2026-12-01 (17.8). Built in implementation plan phase 9.

### 17.1 Idea

The layout engine (section 6) still computes every box automatically. Manual edits are stored as **overrides** on top of it: for each element, an optional `{x, y, w, h, visible}`. When an override exists, the renderer uses it instead of the computed box. "Reset" removes the override and the element goes back to its automatic place.

There are two override layers (Q1):

1. **All screens**: the default for an edit. Used on every screen where the element appears.
2. **This screen only**: used when an element must differ on one screen. It wins over the all-screens layer on that screen.

```
 config ──► layout engine ──► computed boxes ──► all-screens overrides ──► this-screen overrides ──► renderer
                                                         ▲                          ▲
                          drag / resize / inspector ─────┴──────── (scope toggle) ──┘
```

### 17.2 Editable elements

Every element the renderer draws gets a stable id.

**Base scene** (shown on most screens):

| Id | Element | Move | Resize | Notes |
|---|---|---|---|---|
| `logo` | Logo plate or banner | yes | yes | |
| `mascot` | Mascot | yes | yes | |
| `grid` | Grid frame with cells | yes | yes | Cells re-fit to the new frame size |
| `jackpot` | Jackpot bar | yes | yes | |
| `backdrop` | Feature backdrop | yes | yes | |
| `tube` | Multiplier tube | yes | yes | |
| `left.buy.{n}`, `left.buyN`, `left.rebuy`, `left.bet.{n}`, `left.fgPanel` | Each left panel button and the free game panel, on its own (Q2) | yes | yes | A moved button keeps its own position; the other buttons stay where the automatic stack puts them (they do not jump to fill the gap) |
| `winSummary` | Win summary panel | yes | yes | |
| `lobbyClose` | Lobby and Close buttons | yes | no | |
| `ribbon.*` | Bottom ribbon and its items | no | no | Fixed (Q3, PS 7) |

**Popups and overlays** (Q5). Each popup is editable as a whole and part by part. Parts move with their popup when the popup is moved.

| Screen | Editable ids |
|---|---|
| 02 Buy Feature popup | `modal`, `modal.title`, `modal.close`, `modal.card.{n}`, `modal.betControl` |
| 03 Confirm Buy (popup) | `modal`, `modal.back`, `modal.title`, `modal.close`, `modal.card`, `modal.cancel`, `modal.yes` |
| 03 Confirm Buy (side button) | `plate`, `plate.title`, `plate.price`, `plate.cancel`, `plate.confirm`, `totalBet` (sits over the ribbon message; movable inside the ribbon box only) |
| 04 / 06 Free game intro / outro | `overlay`, `overlay.title`, `overlay.line1`, `overlay.line2`, `overlay.press` |
| 08 Bet group popup | same ids as 02 |
| 09 Big win | `overlay.tierPlate`, `overlay.amountPlate`, `overlay.multiplier` |

Popup parts exist only on their own screen, so their edits are always "this screen only" for that screen type (for example one edit to the Buy Feature card layout applies to screen 02 only). Screens produced per item (one intro per free game, one big win per tier) share their popup edits across that screen type, unless "this screen only" is chosen.

### 17.3 Interaction (preview canvas)

- **Select**: click an element. It gets a highlight outline and 8 resize handles (if resizable). Click empty space to deselect. On popup screens, a click selects the topmost element (the popup part, then the popup, then the dimmed base scene behind it, which is still editable).
- **Move**: drag the element. Arrow keys nudge 1 px, Shift + arrow 10 px.
- **Resize**: drag a handle. Shift keeps the aspect ratio.
- **Snapping** (Q4): snap to the safe area edges and centre lines, and to edges and centres of other elements, within 8 px. Hold Alt to move freely without snapping. A thin guide line shows while snapped.
- **Safe area** (Q4): an element cannot be dragged outside the safe area; it stops at the edge, Alt or not.
- The preview maps mouse position to canvas coordinates using the preview scale, so edits are in true 2500 x 999 pixels.
- Selection outlines, handles and guides are drawn on the preview only, never in exports.

### 17.4 Inspector (controls for "change anything")

A panel that shows the selected element (Q6):

- X, Y, W, H number fields (safe area coordinates), live linked to dragging.
- Visible on/off.
- Scope toggle: **All screens** (default) or **This screen only** (Q1).
- The existing form text fields that belong to the element (for example the game name for the logo, the feature name and description for a buy button or card, the ribbon message), shown here as shortcuts to the same config values.
- "Reset this element" (removes its override in the current scope) and "Reset all" (all overrides, with a confirmation).

All existing form fields (section 9) stay. The inspector adds per element control; it does not replace the form.

### 17.5 Scope of an edit (Q1)

- A new edit goes to the **All screens** layer unless the scope toggle is set to **This screen only**.
- The inspector shows which layer the element's current box comes from (automatic, all screens, or this screen).
- Switching a this-screen element back to All screens removes its this-screen override.

### 17.6 Undo, saving

- **Undo / Redo** (Q7): Ctrl+Z / Ctrl+Shift+Z (and buttons), last 50 edits. One drag or one field change is one step.
- **Saving**: overrides are saved in the config JSON under `layoutOverrides`, so Export JSON / Import JSON keeps manual layouts and the same JSON still gives identical images (AC 10):

```json
"layoutOverrides": {
  "all": {
    "logo":       { "x": 600, "y": 10, "w": 560, "h": 120 },
    "left.buy.1": { "x": 40, "y": 140 },
    "mascot":     { "visible": false }
  },
  "screens": {
    "03_confirm-buy_free-spins": { "plate": { "y": 60 } },
    "02_buy-feature-popup":      { "modal.card.2": { "x": 900, "y": 260, "w": 300, "h": 200 } }
  }
}
```

Screen keys are the screen's file name without the game slug and extension, so they stay stable when the game is renamed.

### 17.7 Validation with manual edits

- Overrides are clamped to the safe area on load (an old JSON can never place an element outside it).
- Overlapping elements are allowed; each overlap involving a manually edited element is listed as a warning naming both elements and the screen (Q8). Overlaps that the automatic layout makes on purpose (for example the logo over the grid frame top) are not warned about.
- An override for an element that no longer exists (for example a removed free game) is kept in the JSON but ignored, with a warning.
- The 4-button limit and other rules in section 11 still apply.
- Changing a config field that changes an element's shape (for example grid type) keeps its override box; the content re-fits inside it.

### 17.8 Decisions (Darshan, 2026-12-01)

| # | Question | Answer |
|---|---|---|
| Q1 | All screens or one screen | Edits can apply to individual screens whenever needed: All screens by default, This screen only when chosen |
| Q2 | Left panel: whole stack or each button | Each button individually |
| Q3 | Bottom ribbon | Stays fixed |
| Q4 | Snapping | Snap to the safe area and to each other; hold Alt for free movement |
| Q5 | Popups and overlays | Editable |
| Q6 | What the inspector edits | Position, size, visibility, plus the existing form text |
| Q7 | Undo / redo | Yes, 50 steps |
| Q8 | Overlaps | Allowed, with a warning |

---

## 18. Phase 11: later features (proposed, awaiting Darshan's answers)

**Decision (Darshan, 2026-12-01): keep grey only.** 11.1 (art upload) and 11.2 (colour themes) are dropped and will not be built. 11.3 (portrait) is deferred until landscape is signed off. The proposals below are kept for reference only.

Request (Darshan, 2026-12-01): "implement next phases". Phase 11 holds three features from PS 13. The references item is closed (the repository is private). Nothing here is built until the questions in 18.4 are answered; proposed defaults are in *italics*.

Proposed order: 11.1 real art upload, 11.2 colour themes, 11.3 portrait / mobile layout. Each is built, checked and reported on its own.

### 18.1 Real art upload (11.1)

Idea: every placeholder element can take an uploaded image instead of its grey drawing. The layout, the boxes and the drag and drop editor stay the same; only the drawing inside the box changes.

| Topic | Proposal |
|---|---|
| Slots | *Background (full 2500 x 999), logo, mascot, each symbol (H1 to H4, L1 to L6, WILD, SCATTER, BONUS), grid frame, left panel button backgrounds, popup backgrounds* (Q1) |
| Fit in the box | *Contain (whole image visible, centred) by default; per image choice of contain, cover or stretch* (Q2) |
| Formats | PNG, JPG, WEBP, SVG (transparent PNG recommended for logo, mascot, symbols) |
| Text on top | *Buttons and popups keep their text labels on top of the uploaded image; logo and mascot images replace the label* (Q3) |
| Saving | *Images are embedded in the config JSON (as data), so one file holds the whole mockup and re-imports exactly. Large images make the file large* (Q4) |
| Team link | *Each viewer uploads into their own copy; uploads are not shared between viewers* (Q4) |
| Reset | Remove an image to return to the grey placeholder |

### 18.2 Colour themes (11.2)

Idea: grey wireframe stays the default. A theme recolours the same placeholders.

| Topic | Proposal |
|---|---|
| Presets | *The 5 presets from the problem statement: dark-gothic, candy, ancient-gold, egypt, ocean, plus "grey wireframe" and "custom"* (Q5) |
| Colours per theme | *Background top and bottom, frame, panel, button, accent (prices, highlights), text; I propose swatches for you to approve before building* (Q6) |
| Custom | Colour pickers for each of the colours above |

### 18.3 Portrait / mobile layout (11.3)

**Built (Darshan, 2026-12-02):** portrait references shared and the go given ("Portrait will be 999x2500 and 999x1777 will be safe area"). See section 21. The table below is the original proposal.

Idea: a second canvas orientation with its own zones; same config, same screens, same editor.

| Topic | Proposal |
|---|---|
| Canvas and safe area | *Needs your numbers* (Q7) |
| Zone layout (logo, grid, side buttons, mascot, ribbon) | *Needs reference images* (Q8) |
| Screens | *All the same screens as landscape* (Q9) |
| Output | *Choose landscape, portrait or both in Export; file names get `_portrait`* (Q9) |

### 18.4 Questions for Darshan

| # | Question | Proposed default |
|---|---|---|
| Q1 | Which elements should accept an uploaded image? | Background, logo, mascot, every symbol, grid frame, left buttons, popup backgrounds |
| Q2 | How should an image fit its box? | Contain by default, with contain / cover / stretch per image |
| Q3 | Buttons and popups with art: keep the text labels on top? | Yes for buttons and popups; no for logo and mascot |
| Q4 | Save images inside the config JSON (one portable file), and keep uploads per viewer on the team link? | Yes and yes |
| Q5 | Colour themes: the 5 presets plus grey and custom? | Yes |
| Q6 | Do you have colours for the presets, or should I propose swatches for approval? | I propose swatches |
| Q7 | Portrait canvas size and safe area? | Answered: 999 x 2500, safe area 999 x 1777 |
| Q8 | Portrait layout: can you send reference screenshots of portrait slot games you like? | Answered: 42 screenshots, references/portrait |
| Q9 | Portrait screens and export: same screens, choose landscape / portrait / both? | Built that way (section 21) |

## 19. Landscape fixes (Darshan, 2026-12-01)

| Request | Change |
|---|---|
| Fix the proportions of buy feature, ante bet and other side buttons to Sugar MegaRush | 6.4: 225 x 205 buttons, gap 36, larger two line titles; buttons stay on the left (size and proportions only) |
| Remove the Game panel from the form | 9: panel removed; game name via the logo, credit and base bet via the bottom ribbon (decision card: "Click them on the canvas") |
| Add the total multiplier meter in free games and super free games | 8.4: `left.meter` badge above the free spins panel, per feature on/off and value |
| Form too long, use dropdowns | 9: collapsible sections, one item of each list at a time picked from a dropdown |
| Exported image has no visible safe area | 7: the bleed bands (x 0 to 361 and 2138 to 2500) are always drawn darker with a thin light edge line, in the preview and in every export. The cyan "Show safe area in export" overlay is still available in Export |
| Five big win tiers: Nice Win, Mega Win, Superb, Sensational, Super Sensational | 8.7 and decision 3: new default tiers, 10x / 25x / 50x / 100x / 250x proposed |
| Text overflowed a resized popup; all text should auto adjust | 17: popup parts move and scale with a resized popup; every text drawer fits both width and height of its box (down to 6 px with a warning); bet controls scale as a whole. See edge-cases.md 13 |
| Fix all edge case gaps | 11: duplicate free game, tier or bet group names are an error; numbers clamped (spins >= 1, money >= 0) with warnings for 0; empty bet group warning; file names keep letters of any script; cut-down imports warn. See edge-cases.md |
| Snapping to edge, mid, top, bottom; centre when nothing to snap | 17: snap lines from the safe area, play area, container and other elements; the container centre pulls hardest; Centre buttons and C / V keys. See ux-improvements.md |
| More user friendly, functionally and visually | 9: top bar, screen list, zoom, problems panel, templates, shortcuts help, autosave (per browser), export dialog. See ux-improvements.md |
| Mascot ran into the spin button | 6: mascot box height 740 (ends at y 800, above the spin button top at y 817) |

## 20. Proposal items 1 to 17 and game types (Darshan: "go", 2026-12-01)

Darshan approved the whole proposal built from references ref14 to ref62, plus two requests that came in during release E. Work ships in four releases; each one updates this table, runs the three check suites, republishes the team link and is reported in the thread.

**Buy rule (updated 2026-12-02, Darshan, Sweet Wonder ref): 1 or 2 buyable free games get a priced side button each (free game, then super free game) and a side Confirm Buy plate; 3 or more merge into one BUY FEATURE / N OPTIONS button with the popup. `BUY_MERGE_AT = 3` in the code. The text below is the older rule.** Older rule (decision card "Always popup for 2", 2026-12-01): 1 buyable free game: one priced side button and a side Confirm Buy plate. 2 or more: one BUY FEATURE / N OPTIONS button, the Buy Feature popup, and one Confirm Buy popup per feature. Replaces the earlier "2 = two stacked buttons, 3+ = one confirm image" rule (Q6).

| # | Item | Release | Status |
|---|---|---|---|
| 5 | Editable popup titles: `popupTitles.buyFeature`, `popupTitles.confirmBuy`, and `betGroups[i].title` (falls back to the group name), e.g. "SELECT A SPECIAL BET". Editable from the form and by clicking the title | E | done |
| 6 | Top-left logo sits above the side buttons (320 x 190) and pushes them down (panel starts at y 205); gaps shrink first, then buttons scale | E | done |
| 8 | 5x5 grid preset | E | done |
| - | Grid size templates 3x3, 5x3, 5x5, 6x6, 7x7, 8x8 in the template dropdown (Darshan, 2026-12-01): the default game on each grid; 3x3, 6x6, 7x7, 8x8 are also grid types. The grid scales to fit between the side buttons and the mascot | E | done |
| 9 | Reset button (↺) on every adjusted element, top-right outside the corner; red = all screens edit, orange = this screen edit | E | done |
| - | Screen list: icon + bold screen type + feature name instead of tiny images (Darshan, 2026-12-01: thumbnails were unreadable) | E | done |
| - | Bottom UI clearly apart from game art: solid near-black band, bright top edge, zone dividers; in the editor an orange dashed outline and a "BOTTOM UI / fixed system bar" tag in the bleed (not exported) | E | done |
| 1 | Full-screen big win style (`styles.bigWin = "fullscreen"`): the game and bottom UI are covered by the background with faint rays; tier name at the top, amount plate in the centre, "nx BET", press anywhere. The hidden game cannot be selected | F | done |
| 10 | Banner big win style (`"banner"`): a band with ribbon tails across the safe area over the dimmed game, tier name inside, amount plate below | F | done |
| 4 | Plaque intro / outro (`styles.intro` / `styles.outro = "plaque"`): CONGRATULATIONS! above a framed plaque with corner studs: YOU HAVE WON / 10 / FREE SPINS, or YOU HAVE WON / $x / IN n FREE SPINS; press anywhere below. Plaque parts scale with the plaque | F | done |
| 2 | Free spins panel (`styles.fgPanel`): "1 / n" (default), "FREE SPINS LEFT n", or "LAST FREE SPIN"; TOTAL WIN stays below | F | done |
| 3 | Free game ribbon (`styles.fgRibbon = "winAndSpins"`): "WIN $0.00" over "FREE SPINS LEFT n" instead of "FREE SPINS" | F | done |
| 11 | Feature active screen (`featureActive.enabled`, label editable): base game with the first bet group switched ON and highlighted, ribbon message = the label (e.g. BONUS ACTIVE). Screen 07_feature-active | F | done |
| 13 | Feature card (`freeGames[i].featureCard`, `cardLines` up to 6): popup with the feature name and one bulleted line per rule, press anywhere. Screen 04_feature-card_{feature}, before the intro | F | done |
| 14 | Bonus outro (`styles.outro = "amountPlate"`): title (per free game `outroTitle`, default TOTAL WIN) over a big amount plate and "IN n FREE SPINS". `outroTitle` also replaces CONGRATULATIONS in the other outro styles | F | done |
| 12 | Jackpot chests (`jackpots.style = "chests"`): a chest per tier above a name and value plate; the jackpot row grows to 130 px | G | done |
| 7 | Banner slots (`bannerSlots.enabled`, up to 4 `labels`): a row of dashed placeholder slots between the logo / jackpots and the grid. With a top-centre logo, chests and banner slots start below it (y 130) | G | done |
| 15 | Splash screen (`startScreens.splash`): full screen, mascot left, logo, tagline plate, volatility 1 to 5 bolts, PLAY button, DON'T SHOW NEXT TIME checkbox. Screen 00_splash | G | done |
| 17 | Loading screen (`startScreens.loading`): full screen, logo, progress bar at 65%, LOADING 65%, provider placeholder. Screen 00_loading, before the splash | G | done |
| 16 | Split-grid bonus (`gameType = "splitGrid"`): free game screens show two grids side by side, headers BONUS TOTAL $x and RESPINS LEFT n (`splitGrid.respins`), white multiplier markers (x2 to x10) on about 1 in 5 cells, ribbon message RESPINS | H | done |
| - | Game type setting (form section "Game type"): Standard / Multihold / Split-grid. Multihold (`gameType = "multihold"`): free game screens show four grids in a 2x2 set, the first `multihold.activeGrids` (1 to 4) in play, the rest locked placeholders with a padlock; "N FREE SPINS" label where they meet. The base game keeps one grid; with one buyable free game it has the single priced buy button and X / check confirm, as in the references. Grids start below a logo that reaches into the grid area. Two templates set up each type like the reference games | H | done |

## 21. Portrait mode (Darshan, 2026-12-02)

Darshan: "Portrait will be 999x2500 and 999x1777 will be safe area." References: 42 screenshots from Hell Butcher, Death Dominion, Sugar Megarush and Sweet Wonder, saved as `references/portrait/pref01` to `pref42` (named by game and screen).

### 21.1 What the references show

Every portrait game uses the same column, top to bottom: logo (sometimes with the character), the grid across almost the full width, a row of side buttons (BUY FEATURE, SPECIAL / ANTE BETS, RE-BUY) or the free spins panel, the message line, the spin button between − and +, a row of small round buttons (info, autoplay, turbo, quick spin, bet, menu) and CREDIT / BET. Popups (Buy Feature, Ante Bet, Confirm Buy, Confirm Rebuy) are narrow and list their options as full-width rows. Big wins, intros and outros sit in the middle of the screen over the dimmed game (plaques, title + amount plate) or fill it (Hell Butcher and Death Dominion big wins). Loading screens: logo, bar, provider.

### 21.2 Canvas and safe area

| | Landscape | Portrait |
|---|---|---|
| Canvas | 2500 x 999 | 999 x 2500 |
| Safe area | 1777 x 999 at x 361 | 999 x 1777 at y 361 |
| Bleed | left and right bands | top and bottom bands (same darker fill and edge line) |
| Bottom UI | 0, 879, 1777, 120 | 0, 1300, 999, 477 |

Elements are laid out in safe area coordinates in both orientations; drawing shifts them by (SAFE_X, SAFE_Y). One setup (`orientation` in the config) drives both: the same screens, texts, styles and game types.

### 21.3 Portrait zones (safe area coordinates)

| Zone | Box | Notes |
|---|---|---|
| Logo | 200, 16, 600, 180 (top-centre) / 20, 16, 520, 180 (top-left) / 459, 16, 520, 180 (top-right) | right-side logo is treated as top-centre |
| Mascot | 360 x 205 in the top band, opposite a side logo | with a centred logo the band has no room, so no mascot (as in Sugar Megarush and Sweet Wonder) |
| Grid area | 20, 210, 959, 860 | grid fitted inside, square cells; jackpots, chests, banner slots and the tube take space from it as in landscape |
| Side button row | 20, 1090, 959, 195 | buttons side by side, equal width up to 300 px, centred; warning below 70% of the landscape width. Free games: meter and free spins panel |
| Bottom UI | 0, 1300, 999, 477 | message (two lines possible) at the top, spin row (− spin +), round button row (i, autoplay, turbo, quick, bet, menu), CREDIT / BET. Same solid band, top edge and editor tag (tag sits in the bottom bleed) |
| Lobby / close | 783, 19, 196, 52 | when switched on |

### 21.4 Popups and overlays in portrait

- Buy Feature and bet popups: one card per row, 760 x 160, stacked (pref19, pref20, pref35).
- Confirm Buy popup: same as landscape (fits). Side confirm plate: 760 x 540 at y 380, Total Bet over the ribbon message.
- Intro / outro panel: 939 x 760 panel centred over the game.
- Plaque, bonus outro, big win plates and banner: the same parts, centred vertically above the bottom UI, plates as wide as the safe area allows.
- Full-screen big win: title at y 520, amount plate at y 720, press anywhere at y 1600.
- Feature card: width capped to the safe area.
- Splash: logo, mascot, tagline, volatility, PLAY and don't show again stacked. Loading: logo, bar and LOADING text centred, provider placeholder near the bottom.
- Multihold and split-grid: the same 2x2 and side-by-side sets inside the portrait grid area.

### 21.5 Editing, export and checks

- Toolbar switch: Landscape / Portrait. Fit zoom fits the tall canvas to the window height.
- Manual edits are stored per orientation: `layoutOverrides` (landscape) and `portraitOverrides` (portrait). A landscape move never changes portrait.
- File names in portrait end in `_portrait` (for example `game-logo_01_base_portrait.png`). The export dialog has "Landscape and portrait" to put both sets in one ZIP.
- `tests/edge-check.js` checks the portrait geometry, the 999 x 2500 export, the row of side buttons, popups inside the safe area, every template and every style with no problems in portrait, per-orientation edits, the toolbar switch and the two-orientation ZIP.

## 22. Saved projects (Darshan, 2026-12-02) — built

Darshan: "Can I create new projects and save them for later? ... It would be great to have it."

- **What a project is:** a name plus one full setup (the config JSON, including both orientations' manual edits).
- **Where it is kept:** in the viewer's own browser (localStorage key `laygend.projects.v1`), like the old single autosave. Nothing is sent anywhere. A shared list on the team link is possible later (decision card, 2026-12-02).
- **Saving:** automatic. Every change is saved into the open project after a short pause; the header shows the project name and "Saved".
- **Projects dialog** (header button with the project name): rename the open project; New project (defaults); Duplicate; Open, Duplicate or Delete any project in the list (Delete asks again inline); list shows name, orientation, number of free games and last saved time, newest first.
- **Sharing:** "Export project" saves `name.laygend.json` (`{ laygendProject: 1, name, config }`); "Import project" adds it as a new project. A plain config JSON also imports (named after the game name).
- **First run:** the old autosave (`laygend.autosave.v1`) becomes the first project; with nothing saved, a project "Untitled project" starts from the defaults.
- **Switching projects** clears undo / redo and the selection.
- **Storage blocked** (private window): projects work for the session and the dialog says they cannot be kept.


## 23. Multiplier holders row (Darshan, 2026-12-02) — built

Darshan: "add something for special cases or games to add something at the bottom like cannons to throw multipliers or boxes which contain multipliers ... in the game hell butcher there is line of people (heads) chained and holding multipliers on board on their chests. I need a provision for this. add a template for this"
References: `references/ref63_hell-butcher_multiplier-holders.png` (landscape), `references/portrait/pref43_hell-butcher_multiplier-holders.png` (portrait).

- **What:** an optional row of holders directly under the grid. Each holder is a grey placeholder figure with a value plaque under it (like the 2x 4x 8x 16x boards in Hell Butcher). The top of the figures overlaps the bottom grid row slightly, as in the reference.
- **Settings (Optional elements > Multiplier holders):** on/off; number of holders 2 to 8 (default 4); values as a list (default 2x, 4x, 8x, 16x; adding a holder doubles the last value); holder look: Heads / Cannons / Boxes / Plaques only (all plain grey wireframe shapes labelled HEAD, CANNON, BOX).
- **Layout:** landscape: the grid gets a little shorter so the row fits above the bottom UI band, spread across the grid width. Portrait: the row sits between the grid and the side button row; the grid shrinks to make room.
- **Screens:** base game and free games (Darshan: "both"). With Multihold or Split-grid free games, the grids end where the row starts.
- **Config:** `multiplierHolders { enabled, look, count, values }`. Missing values double the last one; more than 8 are cut with a note. "Plaques only" uses a shorter row that does not overlap the grid.
- **Editing:** the row moves and resizes as one element; each holder and plaque can be selected and adjusted like other parts; reset button works as usual.
- **Template:** "Multiplier holders 6x6" (6x6 grid, 4 heads, 2x 4x 8x 16x), in both orientations. Removed 2026-12-02 (templates are grid sizes only, s25).
- **Checks:** render, editor and edge checks for every holder count and look, both orientations, no overlap with the bottom UI or side buttons.

## 24. Logo text and feature choice screen (Darshan, 2026-12-02)

Darshan: "make the logo text as editable. also add a screen where player can choose the feature". Reference: `references/ref64_5-lions_feature-choice.png` (5 Lions Megaways buy screen).

**24.1 Logo text — built.** "Logo text (game name)" field at the top of Logo and mascot. It changes the logo on every screen (base, splash, loading) and the file names. Clicking the logo on the canvas also shows it. An empty value goes back to "Game Logo".

**24.2 Feature choice screen — built as Option B (Darshan picked "Pick after trigger only", 2026-12-02).** Option A (tall-card buy popup) was not chosen.
- **Look (from ref64):** a large framed panel over the dimmed game, with one tall card per feature side by side. Each card has an icon placeholder on top, a title ("BUY" + feature name), a big price and a description. One round ✕ close button sits on the bottom edge of the frame. No popup title, no bet control.
- **Option A, buy choice:** a new style for the Buy Feature popup, "Tall cards (feature choice)", next to the current cards popup. Prices come from the free games as now; Confirm Buy screens stay the same.
- **Option B, pick after trigger:** a new optional screen between the base game and the free game intro, "Choose your feature". Same cards without prices or close button; a title "CHOOSE YOUR FEATURE" and a small "press to choose" hint. One card per free game, or a custom list of choices (name + description, for example "15 spins, 2x multiplier").
- **Cards:** 2 to 4 side by side in landscape; in portrait they stack in a column (2 to 4 rows) or a 2x2 grid for 4. Titles, prices and descriptions shrink to fit; each card is editable on its own.
- **Template:** "Choose your feature, 3 cards (5 Lions style)" (3 free games). Removed 2026-12-02 (templates are grid sizes only, s25).
- **As built:** screen `04_feature-choice` comes right after the base game / buy screens and before the first free game intro. Config `featureChoice { enabled, title, hint, custom, choices[{name, description}] }`; up to 4 cards (free games beyond 4 are not shown). Free game cards show name, "N FREE SPINS" and description; custom cards show name and description. Needs 2 or more choices, otherwise a warning and no screen. Form: Free games and buy feature > Choose your feature screen.

## 25. Fewer templates and the buy rule again (Darshan, 2026-12-02)

Darshan: "there is much confusion as there are so many options/templates. please reduce them. make them 3x3, 4x4, 5x3, 5x5, 6x6 and rest editable in the category. for buy feature there should be a rule. it should be like this. freegame + super freegame + special/ante bets. these two buttons of buy freespins will become one once we have more than 2 freespins to buy. it should automatically update if we edit the numbers in side panel." Reference: Sweet Wonder landscape (`references/ref65_sweet-wonder_buy-buttons.png`).

- **Templates:** the dropdown ("Start from a grid size…") lists only 3x3, 4x4, 5x3, 5x5, 6x6. Each loads the default game on that grid. All game setups, game types, styles, holders and the choice screen templates are gone; those are set in the form sections. 4x4 is a new grid type; Grid > Type still offers every size.
- **Buy rule:** side panel order is buy free game, buy super free game, then special / ante bets. 1 or 2 buyable free games get a priced button each and a side Confirm Buy plate. 3 or more merge into one BUY FEATURE / N OPTIONS button with the Buy Feature popup and a Confirm Buy popup per feature. The panel follows any change to the free game list (add, remove, buyable on/off) at once. Replaces the 2026-12-01 "always popup for 2" rule.

## 26. Own categories for the choice screen and the holders (Darshan, 2026-12-02)

Darshan: "tell me how to edit it? add a category for this to edit. give me options to add more windows to select from. just like the colored ref attached. where is the option to add multiplier thrower/cannon boxes in the bottom. add it as a category where I can switch it on for all windows."

- **Choose your feature** is its own form section: Show the screen, Screen title, Hint under the cards, then a Card picker with Add / Remove and Card title, Value line, Description for the picked card. The cards are their own list (`featureChoice.choices[{name, value, description}]`), 2 to 6, no longer taken from the free games; the "custom choices" switch is gone. Portrait: 1 to 3 cards in a column, 4 to 6 in two columns.
- **Multiplier holders (throwers, cannons, boxes)** is its own form section, moved out of Optional elements: Show on all screens, Holder look, Number of holders, Holder values.

## 27. Screen click opens its editor (Darshan, 2026-12-02)

Darshan: "when I click on any thumbnail, then it's editor (in left) should automatically gets selected, highlighted and open".

Clicking a screen in the top strip opens its form section, scrolls to it and flashes it blue; the open section keeps a blue border. Map: base game > Grid; Confirm Buy, Buy popup, Re-buy, intro, free game, retrigger, feature card, outro > Free games and buy feature, with that free game picked; Choose your feature > its section; bet popup > Bet groups with that group picked; big win > Big wins with that tier picked; splash, loading, feature active > Screen styles.

## 28. Section click shows its screens (Darshan, 2026-12-03)

Darshan: "there should be a reverse interactivity as well. like when I click on any editable category, it should take me to top thumbnails as well."

Opening a section by hand (or picking another free game, bet group or tier in it) outlines its screens in the strip in blue, flashes them and scrolls the strip to them. If the screen shown is not one of them, the first one opens. Map: Grid, Logo and mascot, Optional elements, Bottom ribbon, Multiplier holders > base game; Free games and buy feature > the picked free game's Confirm Buy, feature card, intro, free game, retrigger, outro, plus Buy popup and Re-buy; Choose your feature > its screen; Bet groups > the picked group's popup; Big wins > the picked tier; Game type > the picked free game's screen; Screen styles > loading, splash, every big win, intro, free game, outro and feature active screen. Export and Config JSON have no screen, so the preview stays as it is. Sections opened by a screen click (s27) do not jump back.

## 29. Screen styles fix (Darshan, 2026-12-03)

Darshan: "what is the use of Screen Styles? I don't see any change when I select anything. this simply closes whenever I click or select anything. It should stay there open".

- **Bug:** a setting that redraws the form (styles, game type, check boxes that add fields) made the section close. A section from the old copy of the form reported "opened" after the redraw and closed the new one. Fixed: only sections on the page react.
- **No visible change:** styles only change certain screens (big wins, intro, outro, free game). Each Screen styles field now names its screens; changing it shows one of them if the preview is elsewhere. Splash, loading and feature active open their own screens. The section hint explains what it does.

## 30. Tumble meter (Darshan, 2026-12-03)

Darshan: "Tumble meter over the reel frame if I want to show the number of tumbles during a win and initial multiplier collected there." Reference: `references/ref66_tumble-meter.png` ("TUMBLE WIN $4.10" bar over the frame).

- Own form section **Tumble meter**: Show the tumble meter, Show on (base game and free games / base only / free games only), Label, Number of tumbles, Multiplier collected, Tumble win (× bet).
- One bar sitting on top of the reel frame: label, "N TUMBLES", the multiplier in a small pill, and the win amount. Grey wireframe, editable and resizable like any element.
- The grid moves down to make room (a top-centre logo keeps the grid area from y 130, as with chests). Checked with every grid, logo position, jackpots, banners, holders, tube and game type in both orientations.
- Config `tumbleMeter { enabled, showOn, label, tumbles, multiplier, winX }`.

## 31. Select several elements; move, scale, rotate (Darshan, 2026-12-03)

Darshan: "selecting multiple elements at once by either pressing control key on keyboard + clicking on elements or drag mouse to select. I should be able to move/scale/rotate after selection."

- **Select:** click selects one. Ctrl / Cmd / Shift + click adds or removes an element. Dragging on an empty part of the preview draws a box; everything fully inside it is selected (with Ctrl / Cmd / Shift it adds to the selection). Escape clears. Ctrl + click on a Mac does not open the browser menu.
- **Move:** dragging any selected element moves the whole group; the group box snaps like a single element (Alt: free). Arrow keys nudge the group. Centre ↔ / ↕ centre the group as one block.
- **Scale:** the group gets one frame with 8 handles; dragging a handle scales every element and the gaps between them (Shift on a corner keeps the shape, Alt: no snapping). Elements that cannot be resized keep their size and move.
- **Rotate (new, also for one element):** a round knob above the frame (below it when the frame touches the top). One element turns about its own centre; a group turns about the group centre, each element turning with it. Straight angles (0, 90, 180, 270) pull within 4°; Shift: 15° steps; Alt: free. The inspector has an R° box. A turned element's resize handles work in its own turned frame. Parts of a turned popup turn with it. Rotation is saved in the edit (`r`, degrees), drawn in exports, cleared by the ↺ reset button and Reset element, and the safe-area check uses the turned corners.
- **Edits:** a group change is one undo step, saved in All screens or This screen only like a single edit. Visible and Reset element apply to every selected element.
- Inspector: "N elements selected"; X / Y / W / H show the group box (read-only for a group).

## 32. Symbols category (Darshan, 2026-12-07) — built 2026-12-07

Darshan: "create a category to add symbols and name them". Answers: "1. random 2. yes 3. yes, multiple special symbols which I can turn off if not needed".

**Built:** a left panel section **Symbols** (moved out of Grid).
- Three lists, each with Add, a name box per symbol and × to remove: **High symbols** (up to 8), **Low symbols** (up to 8), **Special symbols** (up to 10).
- Each special symbol has a tick box. Unticked specials stay in the list but never land on the grid. Defaults: WILD, SCATTER, BONUS on; MULTIPLIER, COIN, MYSTERY off. Add suggests the next unused idea (COLLECT, STICKY WILD, EXPANDING WILD, BOMB), and any name can be typed.
- Quick buttons: **Card ranks** names the low list A K Q J 10 9 8 7 (same count); **Numbered** goes back to H1.. and L1...
- Names up to 16 characters; blank names are dropped; duplicates in one list get " 2", " 3". Long names shrink to fit the cell.
- Placement stays random (answer 1), weighted as before: low 3, high 2, special 0.45. ⟳ Reshuffle gives a new layout.
- Shade by type only, all grey: high light grey, low dark grey, special with a dashed white border.
- **Win summary** (answer 2): each row is count, amount and a symbol picked from the list, edited as rows in Optional elements (up to 3). A row whose symbol was removed falls back to the high/low symbol in its position. Renaming a symbol updates the rows that use it. The tiny summary icon may shrink long names without a warning.
- Config: `symbols: { high: ["H1", ...], low: ["L1", ...], specials: [{ name, on }] }`, `winSummary.rows: [{ count, amount, symbol }]`. Old configs (`high`/`low` counts, `lowStyle`, `specials` as strings) are converted on load by `normaliseSymbols`.
- Opening the section shows the base game.

## 33. Holders per game mode, steady screen strip, two-way highlight (Darshan, 2026-12-09) — built 2026-12-09

Darshan: "if I add multiplier holders or cannons in the bottom of reel grid, I should be able to edit their count and enable/disable toggle in each game like basegame, free game, super freegame etc." / "whenever I click on any element in the side category, the top ribbon jumps to starting thumbnail." / "everything should stay on screen like when I click on any element on side, it should highlight the relevant element in the screen and highlight the thumbnail from top ribbon and vice verse."

### 33.1 Multiplier holders per game mode
**Today:** one switch "Show on all screens", one count and one value list for every screen.

**Proposal:** the Multiplier holders section gets a small table, one row per game mode:

| Game mode | On | Count (2-8) | Values |
|---|---|---|---|
| Base game | ☑ | 4 | 2x, 4x, 8x, 16x |
| Free Spins | ☑ | 5 | 2x, 4x, 8x, 16x, 32x |
| Super Free Spins | ☐ | – | – |

- Rows follow the free games list: adding or removing a free game adds or removes its row.
- **Holder look** (heads / cannons / boxes / plaques) stays one setting for the whole game.
- The free game rows cover every screen of that free game (intro background, free game, retrigger, outro). Buy and bet popups show whatever the base game shows.
- A mode with holders off gets the taller grid, as today.
- Old projects: the old switch, count and values are copied to every mode.

### 33.2 The screen strip stops jumping
**Cause:** opening a side section (Grid, Symbols, Logo, Holders, Bottom ribbon ...) treats only the base game as "its" screen, so it switches to the base game and scrolls the strip back to the first thumbnail.

**Fix:**
- Opening or clicking in a section never changes the screen you are on if that screen shows anything the section edits. Grid, Symbols, Logo and Bottom ribbon apply to almost every screen, so you stay put.
- The strip only scrolls when the thumbnail it needs to show is out of view, and then only just enough to bring it in. It never resets to the start.
- The side panel and page do not scroll by themselves either, except to reveal a field that is hidden.

### 33.3 Two-way highlight
**Side panel to screen:** clicking (focusing) a field in the side panel
- selects the matching element on the preview (blue frame, same as clicking it there), and
- marks every thumbnail that shows that element with a highlight, without moving the strip.
- If the current screen does not show that element, the preview switches to the nearest screen that does (strip scrolls just enough).

**Screen to side panel:** clicking an element on the preview
- opens its section in the side panel and highlights the matching field (brief flash plus outline), scrolling only the side panel, and
- marks the thumbnails that show it.

**Thumbnail to side panel** works as today (opens the section), but no longer resets anything else.

Fields with no element on screen (Export, Config JSON, currency) do nothing on the preview.

### Answers and what was built
Darshan: "1. editable 2. Set Per mode 3. you decide for the best."
- Each game mode has its own switch, **look**, number and **values** (`multiplierHolders` for the base game, `freeGames[i].holders` for each free game). Older configs copy their single setting to every free game. Holder values clicked on a free game screen edit that free game's list.
- Intro, buy and bet popups show the holders of the game behind them (the base game for intros, the free game for retrigger and outro).
- Q3 decision: a field whose element is not on the current screen switches to the first screen that shows it; otherwise the screen stays.
- Grid, Symbols, Logo, Optional elements and Bottom ribbon count every non-fullscreen screen as theirs; holders and tumble meter count the screens they appear on. A rebuilt strip keeps its scroll position; the strip and side panel scroll only enough to show what they need, the page never scrolls by itself.
- Focusing a side panel field selects its element(s) on the preview and gives every thumbnail showing it a blue outline. Clicking an element on the preview opens its section, flashes its field and outlines its thumbnails.

## 34. PDF export (Darshan, 2026-12-09) — plan, waiting for OK

Darshan: "also add PDF export options".

**Proposal:** in **⤓ Download screens…**, next to PNG and JPG, a third format **PDF** that saves the ticked screens as one PDF file (no ZIP).
- **One screen per page.** Page size matches the screen (2500 × 999 landscape, 999 × 2500 portrait) so nothing is cropped or scaled, or A4 / Letter with the screen fitted in (option below).
- **Options in the dialog:**
  - Page size: Same as screen (default) / A4 / Letter.
  - Cover page: game name, date, orientation and a numbered list of the screens (on by default).
  - Screen name under each image, e.g. "05 Free game: Free Spins" (on by default).
  - Both orientations in one PDF (landscape pages then portrait pages), if portrait edits exist.
  - Image quality slider (smaller or sharper file); the safe-area overlay setting applies as for images.
- File name: `game-name_mockups.pdf` (`_portrait` when only portrait).
- Built in the page itself, no outside service, so it still works offline and nothing leaves the browser.

**Questions for Darshan:**
1. Page size: same as the screen, or A4 / Letter for printing?
2. Cover page and screen names on each page: yes?
3. One PDF with both landscape and portrait, or one PDF per orientation?
