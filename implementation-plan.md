# LayGenD: Implementation Plan

Status: draft for review
Owner: Darshan
Date: 2026-12-01
Sources: [problemstatement.md](problemstatement.md) (PS), [architecture.md](architecture.md) (ARCH)

This plan breaks LayGenD into phases. Each phase lists its goal, tasks, files touched, what "done" means (with the acceptance criteria it covers), and its status. Phases 1 to 6 are already built on branch `claude/project-thread-hib1po` (pull request #1). Phases 7 onward are not started.

Status key: **Done** = built and checked. **Partly done** = built, with listed gaps. **Not started**.

---

## Overview

| Phase | Name | Status | Depends on |
|---|---|---|---|
| 0 | Requirements and design documents | Done | none |
| 1 | Foundation: config, formatting, seeded random | Done | 0 |
| 2 | Layout engine | Done (gaps closed in phase 8) | 1 |
| 3 | Grey wireframe renderer | Done | 2 |
| 4 | Screen catalogue (screens 01 to 09) | Done | 3 |
| 5 | Editor UI: form, JSON, preview, warnings | Done | 4 |
| 6 | Export: PNG, JPG, ZIP | Done | 4 |
| 7 | Automated checks for every acceptance criterion | Done | 4 to 6 |
| 8 | Code structure clean-up to match ARCH section 4 | Done | 7 |
| 9 | Manual editing and drag and drop (ARCH 17) | Done | 8 |
| 10 | Shareable link, cross-browser check, merge | Partly done (needs Darshan) | 9 |
| 11 | Later features: real art, colour themes, portrait | Waiting on answers (ARCH 18) | 10 |

---

## Phase 0: Requirements and design documents (Done)

**Goal:** agree what is built and how, before code.

| Task | File | Status |
|---|---|---|
| Problem statement with layout rules, screens, inputs, acceptance criteria | `problemstatement.md` | Done, approved |
| Layout reference screenshots | `references/` | Done |
| Architecture, with Darshan's decisions (ARCH 2) and resolutions (ARCH 16) | `architecture.md` | Done |
| Manual editing design (ARCH 17) | `architecture.md` | Done, questions answered |
| This plan | `implementation-plan.md` | This document |

---

## Phase 1: Foundation (Done)

**Goal:** the data the whole tool runs on.

| Task | ARCH | Status |
|---|---|---|
| Constants: canvas 2500 x 999, safe area x 361 to 2138, ribbon box 0, 879, 1777, 120 | 6.1 | Done |
| Default config (PS 9 with the ARCH 5.1 changes: no `theme`, `bigWins[].multiplier`, `introExtraLine`, `outroWin`, `featureBackdrop`, `rowsFromSeed`) | 5.1 | Done |
| Deep merge of imported JSON over defaults; unknown keys kept | 5.1 | Done |
| Clamping: grid 3 to 8, symbols 0 to 8, reel heights 1 to 12, decimals 0 to 4 | 5.1 | Done (clamped where used, see phase 8) |
| Derived facts: `buyables`, `N`, `price`, `betCost`, `bigWinAmount`, `rebuyTarget` | 5.2 | Done |
| Money format (symbol, decimals, fixed en-US grouping) and slug | 3, 12 | Done |
| Seeded random (mulberry32), separate stream for 7-col reel heights | 12 | Done |

**Done when:** a config loads, missing fields take defaults, prices equal `priceMultiplier x baseBet` (AC 5).

---

## Phase 2: Layout engine (Done)

**Goal:** every box computed from config, in safe area coordinates, with no drawing.

| Task | ARCH | Status |
|---|---|---|
| Zones: left panel, right panel, grid area, logo (4 positions), mascot (off when logo right side) | 6.1 | Done |
| Grid area adjustments: banner, jackpot bar, multiplier tube | 6.2 | Done |
| Grid sizing: square cells for fixed grids, equal split per reel for 7-col variable, centred frame | 6.3 | Done |
| Left panel stack with buy rule (1 / 2 stacked / 3+ N OPTIONS), Re-buy, bet groups, win summary, free game panel, scale to fit | 6.4 | Done, but the stack positions are computed inside the drawing code |
| 4-button limit as a blocking error (win summary not counted) | 6.4, 11 | Done |
| Safe area guard: any box outside raises an error | 11 | Done for zone boxes; not yet for left panel items and modals |
| Ribbon positions | 6.5 | Done (inside drawing code) |
| Modal sizing and centring with 40 px margin check | 6.6 | Done |

**Gaps (closed in phase 8):** left panel item boxes, ribbon item boxes and modal boxes must come out of the layout engine as data, so tests and the drag and drop editor (phase 9) can use them.

**Done when:** all four logo positions work and right side removes the mascot (AC 6); every grid type lays out (AC 7); no box leaves the safe area (AC 2).

---

## Phase 3: Grey wireframe renderer (Done)

**Goal:** draw the boxes as grey placeholders.

| Task | ARCH | Status |
|---|---|---|
| Grey style tokens (bg gradient, frame, panel, symbol shades, line, text, dim) | 7.2 | Done |
| Primitives: rounded box, flat plate, round button, shrink-to-fit text, word wrap (warn below minimum size) | 7.3 | Done |
| Components: background, grid and symbols (dashed border for specials), logo, mascot silhouette, left panel items, jackpot bar, backdrop, tube, win summary, ribbon, Lobby / Close | 7.1 | Done |
| Draw order and dim layer at 60 percent black | 7.1 | Done |
| Safe area overlay (preview only unless ticked for export) | 7.1 | Done |
| System fonts | 3 | Done |

**Done when:** all art is generated placeholder art (AC 9), every element is labelled.

---

## Phase 4: Screen catalogue (Done)

**Goal:** the full set of screens in Darshan's flow.

| # | Screen | Rule | Status |
|---|---|---|---|
| 01 | Base game | always | Done |
| 02 | Buy Feature popup | N >= 2 (was N >= 3 until release E) | Done |
| 03 | Confirm Buy | N = 1: side price plate, X / check, Total Bet in ribbon. N >= 2: one Confirm popup per feature (back, X, card, CANCEL / YES). Changed in release E | Done |
| 04 | Free game intro | per free game; "PRESS ANYWHERE TO CONTINUE" small | Done |
| 05 | Free game in play | per free game; "FREE SPINS 1 / n", "TOTAL WIN $0.00", ribbon "FREE SPINS" | Done |
| 06 | Free game outro | per free game; `outroWin`; press anywhere small | Done |
| 07 | Re-buy state | N >= 1 | Done |
| 08 | Bet group popup | per bet group; ribbon "PLACE YOUR BETS!" | Done |
| 09 | Big win | per tier, max 5; amount = multiplier x bet | Done |

File names: `{game-slug}_{nn}_{screen}[_{item}].{png|jpg}`.

**Done when:** a typical config produces the screens above (AC 8); 2 buyable features give two stacked priced buttons and no popup screen, 3+ give one button and a popup with N cards, Re-buy price equals the buy price (AC 4).

---

## Phase 5: Editor UI (Done)

| Task | ARCH | Status |
|---|---|---|
| Form groups: Game, Grid, Logo and mascot, Free games (list), Bet groups (list with options), Optional elements, Big wins (max 5), Ribbon, Export | 9 | Done |
| Raw JSON editor with Apply; Import / Export / Reset | 9 | Done |
| Screen tabs, scaled preview, overlay toggle, Reshuffle | 9 | Done |
| Warnings and errors panel over all screens; export disabled on error | 9, 11 | Done |
| Narrow screen layout (form above preview) | 9 | Done |

---

## Phase 6: Export (Done)

| Task | ARCH | Status |
|---|---|---|
| Offscreen 2500 x 999 render per screen | 10 | Done |
| PNG and JPG (quality from config) | 10 | Done |
| In-house ZIP (stored) with all screens and the config JSON | 10 | Done |
| Download via object URL | 10 | Done |

**Done when:** every exported image is exactly 2500 x 999 (AC 1).

---

## Phase 7: Automated checks (Done)

**Goal:** one automated check for every acceptance criterion that a script can test. Script: `tests/render-check.js` (Playwright, Chromium). Configs: `tests/configs/*.json` (8 configs: 2 and 4 buy features, too many buttons, jackpot 5x3, 7-col with right-side logo, seeded reels, banner + tube + win summary, custom 8x8 with top-right logo and euro currency).

| Check | AC | Status |
|---|---|---|
| Every screen is 2500 x 999; PNG and JPG exports decode to 2500 x 999 with the right type | 1 | Done |
| No layout box outside the safe area (every element of every screen); no popup breaks the 40 px margin | 2 | Done |
| Ribbon pixels identical between base and re-buy; identical to the dimmed base under every popup and overlay (credit and spin areas on screens that change the message) | 3 | Done |
| Buy rule: 2 features give two buy buttons, no popup, two Confirm Buy images; 4 features give one N OPTIONS button, a popup and one Confirm Buy; Re-buy name and price | 4 | Done |
| Prices equal `priceMultiplier x baseBet` with the configured currency and decimals | 5 | Done |
| Logo boxes for all 4 positions; right side removes the mascot; top right moves the mascot down | 6 | Done |
| Every grid type has the right reels and rows; same seed gives the same image | 7 | Done |
| Default config gives the expected screen list in flow order | 8 | Done |
| Export JSON, re-import, identical images | 10 | Done |
| 4-button limit raised only where expected; no page errors | ARCH 6.4 | Done |

Result 2026-12-01 after phase 8: 1,399 checks passed, 0 failed (box-level safe area check on every element, stacked buy buttons, 4 cards in the Buy Feature popup added).

---

## Phase 8: Code structure clean-up (Done)

**Goal:** match ARCH section 4 exactly, so drag and drop can be added safely.

| Task | Status |
|---|---|
| All positions come from the layout engine: base zones, each left panel item, popup and overlay parts; draw functions only draw inside the box they are given | Done |
| Every screen is a list of elements with a stable id, box, draw function, and flags (editable, resizable, parent, essential) | Done |
| Stable element ids as in ARCH 17.2 (`logo`, `mascot`, `grid`, `jackpot`, `backdrop`, `tube`, `left.buy.{n}`, `left.buyN`, `left.rebuy`, `left.bet.{n}`, `left.fgPanel`, `winSummary`, `lobbyClose`, `ribbon`, `totalBet`, `modal.*`, `plate.*`, `overlay.*`) | Done |
| Grid cells computed from any frame box (ready for resizing) | Done |
| Central `normalise(cfg)` on import and on every committed form edit | Done |
| Safe area guard covers every essential element on every screen | Done |
| `LayGenD.sceneBoxes(screenKey)` returns all boxes for checks and the editor | Done |
| No visual change: all 110 test images compared pixel for pixel with the pre-refactor images | Done, 0 differences |

---

## Phase 9: Manual editing and drag and drop (Done)

**Goal:** Darshan can change anything and move or resize elements by hand (ARCH 17).

Design decisions are settled (ARCH 17.8): per-screen edits when needed (All screens by default, This screen only on request), left buttons move individually, ribbon fixed, snapping with Alt for free movement, popups editable, inspector edits position / size / visibility plus existing form text, undo / redo 50 steps, overlaps allowed with a warning. Built 2026-12-01. Checks: `tests/editor-check.js` (30 checks, all pass); `tests/render-check.js` still passes and the 110 test images are pixel identical to before (edits only change images when an edit exists).

Steps (each one shippable on its own):

| Step | Task | Detail |
|---|---|---|
| 9.1 | Element ids for everything editable | Base scene ids, one id per left panel button, popup and overlay part ids (ARCH 17.2). Popup parts positioned relative to their popup. Needs phase 8 |
| 9.2 | Overrides in the data model | `layoutOverrides.all` and `layoutOverrides.screens[screenKey]`, each per element `{x, y, w, h, visible}`; applied after the layout engine in order automatic → all → this screen; clamped to the safe area on load; saved in Export JSON |
| 9.3 | Left panel buttons as individual elements | A moved button keeps its own position; the others stay where the automatic stack puts them |
| 9.4 | Hit testing | Mouse → canvas coordinates using the preview scale; topmost element first (popup part, popup, base scene) |
| 9.5 | Selection | Click to select; outline and 8 handles on the preview only (never in exports) |
| 9.6 | Move | Drag; arrow keys 1 px, Shift + arrow 10 px |
| 9.7 | Resize | Handles; Shift keeps aspect ratio; grid cells, cards and text re-fit to the new box |
| 9.8 | Snapping and limits | Snap within 8 px to safe area edges and centre lines and to other elements; guide lines; hold Alt to move freely; always stop at the safe area edge; ribbon not editable; Total Bet control limited to the ribbon box |
| 9.9 | Inspector panel | X, Y, W, H linked to dragging; Visible on/off; scope toggle All screens / This screen only, with the current source shown; element's existing form text fields; Reset element; Reset all (with confirm) |
| 9.10 | Undo / redo | Ctrl+Z, Ctrl+Shift+Z and buttons; 50 steps; one step per drag or field change |
| 9.11 | Validation | Overlap warnings naming both elements and the screen; ignored overrides for missing elements warn; 4-button limit and section 11 rules still apply |
| 9.12 | Checks | Overrides survive export and re-import with identical images; per-screen override changes only its screen; no override can leave the safe area; editor outlines never appear in exports; ribbon pixels unchanged by any edit |

**Done when:** every editable element in ARCH 17.2 can be moved (and resized where allowed) on base and popup screens, the scope toggle works, the inspector shows and edits the box, undo / redo works for 50 steps, and the 9.12 checks pass.

---

## Phase 10: Release (Partly done)

Hosting decision (Darshan, 2026-12-01): the repository is private and nobody else accesses it; the team gets a separate link (ARCH 14). GitHub Pages is dropped.

| Task | Status |
|---|---|
| Make the repository private | Done by Darshan; checked (GitHub reports `private`, pushes still work) |
| Build the shareable page (`tools/build-artifact.py` → `dist/laygend.html`) | Done |
| Saving inside the published page through the `downloads` capability; in-page messages instead of `alert()` | Done |
| Publish the page (private until shared) | Done: https://claude.ai/artifact/68qJjjv4HKrNjkaXy7KWoP |
| Share the page with the team | Darshan: page's Share menu |
| Cross-browser check (Chrome checked by the automated tests; Edge, Firefox, Safari by hand) | To do by Darshan or the team: open the link, render all screens, save one PNG, one JPG and the ZIP |
| Update README | Done |
| Merge pull request #1 to `main` | Darshan |

**Done when:** the team can open the link and save images in all four browsers, and PR #1 is merged.

---

## Phase 11: Later features (Waiting on Darshan's answers)

Design and questions: ARCH 18. Built one item at a time, each reported and republished to the team link.

| Item | Status | Waiting on |
|---|---|---|
| Repository visibility / references | Done (repository private, ARCH 14) | none |
| 11.1 Real art upload (images replace placeholders in any slot) | Dropped: keep grey only (Darshan, 2026-12-01) | none |
| 11.2 Colour themes (presets + custom; grey stays default) | Dropped: keep grey only (Darshan, 2026-12-01) | none |
| 11.3 Portrait / mobile layout | Deferred until landscape is finished (Darshan, 2026-12-01) | Landscape sign-off, then Q7 to Q9 |

Each item is done when its feature works in the tool and the team link, `tests/render-check.js` and `tests/editor-check.js` still pass, grey wireframe images without uploads or themes stay pixel identical, and new checks cover the feature.

---

## Phase 12: Landscape fixes (Done, 2026-12-01)

Requests and changes: ARCH 19.

| Item | Status |
|---|---|
| Side buttons at Sugar MegaRush size and proportions (ARCH 6.4) | Done |
| Game panel removed; game name via logo, credit and bet via ribbon (ARCH 9) | Done |
| Total multiplier meter on free game screens (ARCH 8.4) | Done |
| Compact form: collapsible sections and dropdown pickers (ARCH 9) | Done |
| Safe area visible in every exported image (ARCH 19) | Done |
| Mascot clear of the spin button (ARCH 19) | Done |
| Text fits its box whenever an element or popup is resized; popup parts scale with the popup (edge-cases.md 13) | Done |
| Edge case gaps fixed: duplicate names (error), zero/negative clamps, empty bet group, non-Latin file names, cut-down import warnings (edge-cases.md) | Done, `tests/edge-check.js` |
| Five big win tiers: Nice Win, Mega Win, Superb, Sensational, Super Sensational (ARCH 8.7) | Done (multipliers awaiting OK) |

Checks: `tests/render-check.js` and `tests/editor-check.js` pass, with new editor checks for the ribbon (selectable for its text, never moved) and the removed Game panel. Grey images change on purpose (new button sizes, darker bleed bands, meter), so the phase 8 pixel baseline no longer applies.

## Phase 13: Proposal items 1 to 17 and game types (Done, 2026-12-01)

Darshan said "go" on the whole proposal (architecture 20). Four releases, each with docs, all three check suites, a republished team link and a short report.

| Release | Items | Status |
|---|---|---|
| E | Reset button (9), always popup for 2 buyables, editable popup titles (5), 5x5 preset (8), grid size templates 3x3 to 8x8, top-left logo above the side buttons (6), readable screen list (icons + bold names), bottom UI band clearly marked | Done |
| F | Big win styles (1, 10), intro / outro plaque (4), free spins left panel (2), free game ribbon (3), feature active state (11), feature intro card (13), bonus outro (14). New form section "Screen styles" | Done |
| G | Jackpot chests (12), banner slots (7), splash screen (15), loading screen (17) | Done |
| H | Game types: Standard / Multihold 2x2 / Split-grid bonus (16), plus a template for each | Done |

## Phase 14: Portrait mode (Done, 2026-12-02)

Darshan shared 42 portrait references and gave the go: 999 x 2500 canvas, 999 x 1777 safe area (architecture 21).

| Task | Status |
|---|---|
| Portrait references saved as `references/portrait/pref01` to `pref42` | Done |
| Orientation in the config and a Landscape / Portrait switch in the toolbar | Done |
| Portrait zones: logo band, full-width grid, side button row, tall bottom UI | Done |
| Every popup, overlay, style, start screen and game type laid out for portrait | Done |
| Manual edits kept per orientation | Done |
| `_portrait` file names; export both orientations in one ZIP | Done |
| Checks in `tests/edge-check.js`; all three suites pass | Done |

## Phase 15: Saved projects (Done, 2026-12-02)

Darshan asked to create projects and save them for later (architecture 22).

| Task | Status |
|---|---|
| 📁 project button in the header with the open project's name and a "Saved" mark | Done |
| Projects dialog: rename, New, Duplicate, Open, two-click Delete | Done |
| Autosave into the open project; old single autosave migrates to "My first project" | Done |
| Export / Import project file (`name.laygend.json`) to share with the team | Done |
| Checks in `tests/editor-check.js` and `tests/edge-check.js`; all three suites pass | Done |

## Phase 16: Multiplier holders row (Done, 2026-12-02)

Darshan: a provision for heads, cannons or boxes holding multipliers under the grid, with a template (architecture 23, refs ref63 and pref43).

| Task | Status |
|---|---|
| Config, form fields (on/off, look, count, values) | Done |
| Row under the grid in landscape and portrait; base game and free games; game types | Done |
| Each holder editable on its own; row moves as one | Done |
| Template "Multiplier holders 6x6 (Hell Butcher style)" | Done |
| Checks in `tests/edge-check.js`; all three suites pass | Done |

## Phase 17: Logo text and Choose your feature screen (Done, 2026-12-02)

| Task | Status |
|---|---|
| Logo text field in Logo and mascot | Done |
| Choose your feature screen (option B), cards from free games or custom list, landscape and portrait | Done |
| Template "Choose your feature, 3 cards (5 Lions style)" | Done |
| Checks in `tests/edge-check.js`; all three suites pass | Done |

## Phase 18: Fewer templates, buy rule (Done, 2026-12-02)

| Task | Status |
|---|---|
| Template dropdown cut to grid sizes 3x3, 4x4, 5x3, 5x5, 6x6; 4x4 grid type added | Done |
| Buy rule: 1-2 buyables a priced button each, 3+ one Buy Feature button and popup | Done |
| Tests updated for the new rule and templates; all three suites pass | Done |

## Phase 19: Own form sections for the choice screen and holders (Done, 2026-12-02)

| Task | Status |
|---|---|
| "Choose your feature" section with its own cards (Add / Remove, 2 to 6) | Done |
| "Multiplier holders (throwers, cannons, boxes)" section with one switch | Done |
| Checks updated; all three suites pass | Done |

## Phase 20: Screen click opens its editor (Done, 2026-12-02)

| Task | Status |
|---|---|
| Screen to section map, picks the right item, scroll and flash | Done |
| Checks in `tests/edge-check.js`; all three suites pass | Done |

## Phase 21: Section click shows its screens (Done, 2026-12-03)

| Task | Status |
|---|---|
| Section to screens map, outline and scroll the strip, show the first | Done |
| Checks in `tests/edge-check.js`; all three suites pass | Done |

## Phase 22: Tumble meter (Done, 2026-12-03)

| Task | Status |
|---|---|
| Tumble meter section, bar over the frame, base / free games / both | Done |
| Checks in `tests/edge-check.js`; all three suites pass | Done |

## Phase 23: Multi-select, group scale, rotation (Done, 2026-12-03)

| Task | Status |
|---|---|
| Ctrl / Cmd / Shift + click and drag box selection | Done |
| Group move (snapping), group scale, rotate knob, R° field | Done |
| Undo, scope, reset, visibility, exports with rotation | Done |
| Checks in `tests/editor-check.js` (section 19); all three suites pass | Done |

## Phase 24: Symbols category (Done, 2026-12-07)

| Task | Status |
|---|---|
| Symbols section: named high / low / special lists, Add, rename, remove | Done |
| Special symbols switch on / off; Card ranks and Numbered buttons | Done |
| Win summary rows pick a symbol | Done |
| Old configs converted; checks in `tests/edge-check.js` (section 26); all three suites pass | Done |

## Phase 25: Holders per game mode, steady strip, two-way highlight (Done, 2026-12-09)

| Task | Status |
|---|---|
| Holders: switch, look, number, values per game mode; old configs copied | Done |
| Strip and side panel never jump; sections keep the current screen | Done |
| Field focus selects the element and outlines thumbnails; element click opens and flashes its field | Done |
| Checks in `tests/edge-check.js` (section 27); all three suites pass | Done |

---

## Acceptance criteria map

| AC (PS 11) | Phase where built | Phase where checked |
|---|---|---|
| 1 Exact 2500 x 999 PNG / JPG | 6 | 7 |
| 2 Nothing crosses the safe area | 2, 8 | 7 |
| 3 Ribbon identical, dimmed under popups | 3 | 7 |
| 4 Buy feature rule and Re-buy | 2, 4 | 7 |
| 5 Prices = multiplier x bet | 1 | 7 |
| 6 Four logo positions, right side removes mascot | 2 | 7 |
| 7 All grid types, deterministic | 2, 3 | 7 |
| 8 Full screen set | 4 | 7 |
| 9 Placeholder art only | 3 | 7 (review) |
| 10 JSON round trip gives identical images | 5, 9.2 | 7, 9.12 |
| 11 Chrome, Edge, Firefox, Safari | all | 10 (Chrome automated; others by hand) |
