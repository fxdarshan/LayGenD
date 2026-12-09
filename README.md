# LayGenD

Browser tool that generates static slot game mockup images from basic game info, using placeholder art, in landscape (2500 x 999 px, safe area 1777 x 999) or portrait (999 x 2500 px, safe area 999 x 1777).

## Use it

- Team link (shared from claude.ai, private until shared): https://claude.ai/artifact/68qJjjv4HKrNjkaXy7KWoP
- Or open `index.html` from a clone in Chrome, Edge, Firefox or Safari. Nothing to install, no network needed.

To update the team link after changing `index.html`: run `python3 tools/build-artifact.py` and republish `dist/laygend.html` to the same artifact.

- Left: config form in collapsible sections (one open at a time; free games, bet groups and big win tiers are picked from a dropdown), plus Import / Export JSON and a raw JSON editor.
- Top bar: Problems badge, Shortcuts (?), Undo / Redo, Reshuffle, "Download screen" and "Download screens…" (pick screens, format and options; saved as one ZIP).
- Right: the screen list (an icon and bold name per screen), the Landscape / Portrait switch, live preview with zoom and safe area overlay, the Edit panel and the Problems panel. The setup autosaves in your own browser.
- Templates: only grid sizes 3x3, 4x4, 5x3, 5x5, 6x6 (Darshan, 2026-12-02). Everything else is set in the form sections (Grid has more sizes, Game type, Screen styles, Optional elements).
- Select several elements with Ctrl / Cmd / Shift + click or by dragging a box on an empty part of the preview; drag to move them together, drag a handle to scale the group, drag the round knob to rotate (one element or a group). R° in the Edit panel sets the rotation.
- Clicking a screen at the top opens and highlights its section in the left panel (on the right free game, bet group or big win tier). Opening a section does the reverse: its screens are outlined in the strip and the first one is shown.
- Logo text: Logo and mascot > Logo text (game name).
- Choose your feature (own section): after the trigger the player picks a feature from 2 to 6 cards; Add / Remove cards and edit each card's title, value line and description.
- Multiplier holders: on/off, look, number and values per game mode (base game and each free game).
- Two-way highlight: clicking a field on the side selects its element and outlines its thumbnails; clicking an element opens its field. The screen strip no longer jumps.
- Symbols (own section): name every high, low and special symbol; switch special symbols on or off; Card ranks / Numbered quick buttons. Symbols land at random.
- Tumble meter (own section): a bar over the reel frame with the tumble win label, number of tumbles, multiplier collected and win; on base game, free games or both.
- Multiplier holders (own section, "Show on all screens"): a row of heads, cannons, boxes or plain plaques under the grid holding multipliers (2 to 8, values editable), like Hell Butcher.
- Projects (📁 button at the top): create, name, open, duplicate and delete projects. Each one saves automatically in your own browser. To share one, use Export project file and send the `.laygend.json` file; a teammate opens it with Import project file.

## What it produces

Grey wireframe mockups (shades of grey, grey gradient background, system fonts), one image per screen, in this order:

01 Base game · 02 Buy Feature popup (2+ features) · 03 Confirm Buy · 04 Free game intro · 05 Free game · 05 Retrigger (+N free spins) · 06 Free game outro · 07 Re-buy state · 08 Bet group popups · 09 Big wins (NICE WIN 10x, MEGA WIN 25x, SUPERB 50x, SENSATIONAL 100x, SUPER SENSATIONAL 250x by default, max 5 tiers)

Game types: Standard, Multihold (2x2 free game grids) and Split-grid bonus. Screen styles from the reference games (big win, intro / outro plaque, bonus outro, free spins panel and ribbon, feature card, feature active), jackpot chests, banner slots, splash and loading screens. Templates for each game type and for grid sizes 3x3 to 8x8.

Rules enforced: safe area, fixed ribbon, buy feature rule (side order: buy free game, buy super free game, special / ante bets; 1 or 2 buyable free games: a priced button each; 3 or more: one BUY FEATURE / N OPTIONS button, a popup and a Confirm Buy per feature), max 4 left panel buttons (export blocked above that). See [architecture.md](architecture.md). Usability plan: [ux-improvements.md](ux-improvements.md). Edge cases and their status: [edge-cases.md](edge-cases.md), checked by `node tests/edge-check.js`.

## Editing by hand

Click any element in the preview to select it, then drag to move or pull a handle to resize (Shift keeps the shape). Elements snap to the edges, middles, top and bottom of the safe area, their container and each other; the container centre pulls hardest, and Centre ↔ / Centre ↕ (C / V) centre the selection. Hold Alt to move freely. Arrow keys nudge 1 px (Shift: 10 px). The Edit panel under the preview shows X / Y / W / H, Visible, the element's text fields, "All screens" or "This screen only", Reset, and Undo / Redo (50 steps). Popups and overlays are editable too; the bottom ribbon is fixed. Click the logo to change the game name, and click the bottom ribbon to change credit and bet. Edits are saved in the config JSON (`layoutOverrides` for landscape, `portraitOverrides` for portrait).

Portrait: switch with Landscape / Portrait above the preview. Same setup and screens; logo band on top, full-width grid, side buttons in a row under it, then the bottom UI block. Portrait files end in `_portrait`; "Landscape and portrait" in the download dialog saves both in one ZIP. References: `references/portrait`. Design: architecture.md section 21.

## Checks

- `node tests/render-check.js`: renders every screen of the configs in `tests/configs/` and checks the acceptance criteria.
- `node tests/editor-check.js`: drives the editor (drag, resize, snapping, scope, popups, visibility, undo / redo, saving).

Both need Playwright with Chromium.

## Files

- [architecture.md](architecture.md): how the tool is built, decisions and open questions.
- [implementation-plan.md](implementation-plan.md): phase-wise plan and status.
- [problemstatement.md](problemstatement.md): full problem statement, layout rules, screens, inputs and acceptance criteria.
- `index.html`: the whole tool (single file).
- `tests/`: automated checks and test configs.
- `references/`: layout reference screenshots (third-party games, layout reference only).
