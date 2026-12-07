# LayGenD: Slot Game Mockup Generator, Problem Statement

Status: draft for review (no code yet)
Owner: Darshan
Date: 2026-12-01

## 1. Problem

Early in a slot game's production, the team needs layout mockups: what the base game looks like with a given grid, where the logo, mascot and side buttons go, and what the feature popups, free game intro/outro and big win screens look like. Today these are put together by hand for every game, even though most of the layout is the same from game to game (the bottom ribbon never changes, the side buttons follow fixed rules, the canvas size is fixed).

LayGenD is a browser tool that takes a small set of basic game facts (grid, features, prices, names) and produces a full set of **static mockup images**, one per screen, laid out on the studio's standard canvas with placeholder art.

The output is pictures, not a playable game.

## 2. Goals

1. Generate a complete, consistent set of mockup screens for one game from a single form or config file in a few minutes.
2. Enforce the studio's layout rules automatically (safe area, fixed bottom ribbon, buy feature button rules) so mockups are correct by construction.
3. Use placeholder art only. Every element is a labelled, styled shape (box, frame, gradient, text) so the layout reads clearly without real art.
4. Export each screen as PNG (default) or JPG at exactly 2500 x 999 px.
5. Run in a normal browser with nothing to install, and live in the GitHub repo `fxdarshan/LayGenD`.
6. Allow saving and reloading a game's configuration (JSON) so a mockup set can be regenerated after changes.

## 3. Non-goals

- No playable game: no spin logic, reels animation, maths, RNG or sound.
- No real or uploaded art in v1 (art upload may come later; see Open questions).
- No animation or video export; each screen is a single still frame.
- No reproduction of the reference games' art, logos, characters or branding. The reference screenshots in `references/` are layout references only. All generated art is original, generic placeholder art.
- No backend, accounts or database. Everything runs client side.

## 4. Canvas and safe area

| Item | Size | Position on canvas |
|---|---|---|
| Total game area (output image) | 2500 x 999 px | x 0 to 2500 |
| Safe game area | 1777 x 999 px | centred: x 361 to 2138 |
| Left bleed band | 361 x 999 px | x 0 to 361 |
| Right bleed band | 362 x 999 px | x 2138 to 2500 |

Rules:

- **Every essential UI element** (grid, logo, mascot, side buttons, bottom ribbon, popups, text) must sit fully inside the safe area.
- The bleed bands contain background only (it continues the scene so wider screens look complete). The background is drawn across the full 2500 px.
- The tool shows an optional overlay of the safe area boundary in the editor preview. The overlay is **off** in exported images unless the user ticks "Show safe area in export".
- All positions below are given in safe area coordinates (origin at the top-left of the safe area, 1777 x 999) unless stated otherwise.

## 5. Base game layout zones

Default zones inside the safe area (all adjustable later; these are starting values the tool uses):

| Zone | Default box (x, y, w, h) | Notes |
|---|---|---|
| Logo (top centre) | 588, 0, 600, 130 | Can move to top-left, top-right, or right side (see 5.2) |
| Left panel (side buttons, win summary) | 40, 130, 300, 720 | Buttons stacked vertically |
| Grid area | 360, 110, 1000, 760 | Grid scales to fit, keeps cells square where possible |
| Right panel (mascot) | 1380, 60, 397, 820 | Mascot placeholder, or logo when logo is set to "right side" |
| Bottom ribbon | 0, 879, 1777, 120 | Fixed. Identical in every layout and screen |

The grid is centred within the space left between the left panel and the right panel.

### 5.1 Grid options

| Grid type | Description | Reference |
|---|---|---|
| 5 x 3 | 5 reels, 3 rows | `ref08_5x3_jackpot_base.png` |
| 5 x 4 | 5 reels, 4 rows | `ref02_5x4_base.png` |
| 6 x 5 | 6 reels, 5 rows | `ref01_6x5_gothic_base.png`, `ref11_6x5_two_buy_buttons.png` |
| 7 column variable height | 7 reels, each reel has its own row count (for example 2 to 7), megaways-style. Cells in a reel share the reel's height equally | `ref05_7col_variable_base.png` |
| Custom (nice to have) | any columns x rows from 3 to 8 | |

Grid drawing:

- A grid frame (border) around the whole grid, with an optional frame header strip for the logo (logo in banner above the grid, as in `ref11`).
- Each cell gets a placeholder symbol: a rounded tile with a colour and a short label. Symbol set is generated: high-pay symbols `H1..H4` (strong colours), low-pay `L1..L6` (muted colours, or card ranks A, K, Q, J, 10), plus special symbols `WILD`, `SCATTER`, `BONUS` where configured.
- Symbol placement is random from a seed, so the same config always gives the same image. A "Reshuffle" button picks a new seed.
- For the 7 column variable grid, row counts per reel are either entered by the user or generated from the seed.

### 5.2 Logo position

One of:

1. Top centre (default), optionally in a framed banner above the grid.
2. Top-left (above the left panel).
3. Top-right (above the right panel).
4. Right side, replacing the mascot (as in `ref05`). When this is chosen, no mascot is drawn.

The logo placeholder is a styled title plate with the game name text from the inputs.

### 5.3 Mascot

- Placeholder figure on the right side (silhouette shape with the label "MASCOT"), sized to the right panel.
- Can be turned off. Off automatically when the logo is on the right side.

### 5.4 Optional elements

| Element | Where | Contents | Reference |
|---|---|---|---|
| Jackpot bar | Directly above the grid, full grid width | 2 to 4 tiers, each with name and value (for example Mini, Major, Grand, Mega) | `ref08` |
| Feature backdrop behind the grid (wheel, arch, etc.) | Behind the jackpot bar and grid top | Generic placeholder shape, labelled | `ref08` |
| Multiplier tube / meter | Directly right of the grid, grid height | 2 to 5 multiplier values (for example 2x, 15x, 1000x) | `ref11` |
| Win summary panel | Left panel, under the side buttons | Up to 3 rows: count, symbol icon, amount | `ref11` |

## 6. Left side UI: buy feature and bet buttons

The left panel holds the purchase and bet option buttons, stacked vertically, top to bottom in this order:

1. Buy feature button(s), following the rule in 6.1
2. Re-buy button (only in the Re-buy state, 6.2)
3. Special Bets / Ante Bets / Super Bets button(s)
4. Win summary panel (if on)

### 6.1 BUY FEATURE RULE (mandatory)

Let `N` be the number of buyable free game features configured.

| N | What the left panel shows |
|---|---|
| 0 | No buy button |
| 1 | One button: "Buy {feature name}" with its price, for example "BUY FREE SPINS $200.00" |
| 2 | Two priced buttons, free game first then super free game, for example "BUY FREE SPINS $200.00" and "BUY SUPER FREE SPINS $500.00" (Sweet Wonder). Each has a side Confirm Buy plate. |
| 3 or more | **One single button** "BUY FEATURE / N OPTIONS". It opens the Buy Feature popup listing all options, and each option has its own Confirm Buy popup. |

Prices are calculated as `price multiplier x base bet` (for example 100x at $2.00 bet = $200.00) and shown with the currency format from the inputs.

Update 2026-12-01 (Darshan, decision card "Always popup for 2"): 2 features now also use the single button and popup, as in `ref03_5x4_buy_feature_popup.png`. This replaces the earlier rule of two stacked priced buttons for N = 2.

Update 2026-12-02 (Darshan, Sweet Wonder reference): back to two priced buttons for N = 2. Side panel order: buy free game, buy super free game, special / ante bets. The buttons merge into one BUY FEATURE / N OPTIONS button only with 3 or more, and the panel follows any edit of the free game list. This replaces the 2026-12-01 update.

### 6.2 Re-buy

After a purchased free game ends, the base game shows an extra **"RE-BUY"** button that buys the same feature again at the same bet. It shows the feature name and price, for example "RE-BUY SUPER FREE SPINS $500.00". It sits directly below the buy feature button(s). The tool produces this as its own screen ("Base game, Re-buy state"), with the user picking which feature was last bought.

### 6.3 Special Bets / Ante Bets / Super Bets

- Each configured bet group (Special Bets, Ante Bets, Super Bets) gets one button showing its name, "N OPTIONS", and an on/off toggle (shown off by default; the Special Bets popup screen can show one selected).
- Several groups may exist at once (as in `ref01`: Buy Features, Super Bets, Ante Bets).

### 6.4 Button sizing

- All left panel buttons share the panel width (default 260 px) and a fixed height (default 130 px for buttons with price, 150 px for buttons with a toggle), with 16 px spacing.
- If the stack would not fit above the ribbon, the tool scales the buttons down evenly and warns the user.

## 7. Bottom ribbon (fixed in every layout)

Drawn in the same place and the same way on every screen (dimmed under popups and overlays). From left to right:

| Item | Content |
|---|---|
| Menu / Info / Sound | Three small round icons stacked or grouped at the far left |
| Credit | "CREDIT $100,000.00" (value from inputs) |
| Bet | "BET $2.00" (value from inputs) |
| Message area | Centre text, for example "HOLD SPACE FOR TURBO SPIN" or "PLACE YOUR BETS!", optionally with a second line such as "8x  PAYS $0.80" |
| Bet minus | Round "-" button |
| Spin | Large round spin button (biggest ribbon element; may overlap the grid's bottom-right corner, as in all references) |
| Bet plus | Round "+" button |
| Autoplay | Pill button "AUTOPLAY" under the spin button |

Optional top-right corner items (inside the safe area): Lobby button and Close (X).

## 8. Screens to generate

Each screen is a separate 2500 x 999 image. File naming: `{game-slug}_{nn}_{screen}.png`.

| # | Screen | Description |
|---|---|---|
| 01 | Base game | Full layout per sections 5 to 7. |
| 02 | Base game, Re-buy state | Base game with the Re-buy button (6.2). |
| 03 | Buy Feature popup | Only when N >= 3. Centred modal over a dimmed base game: title "BUY FEATURE", close (X) top-right, one card per feature (3 or 4 per row, wraps to two rows above 4), each card showing name, price and a one-line description; below the cards a "BASE BET" control with "-", value, "+". Refs: `ref06`, `ref12`. |
| 04 | Confirm Buy, from popup | Smaller modal: back arrow, "CONFIRM BUY" title, close (X), the chosen feature card (name, price, description), "CANCEL" and "YES" buttons. Ref: `ref07`. |
| 05 | Confirm Buy, from side button | For N = 1 or 2: large plate "BUY {FEATURE NAME}" with price, X (cancel) and check (confirm) buttons, and a "TOTAL BET -  $value  +" control in the ribbon area. One image per side button. Refs: `ref09`, `ref10`. |
| 06 | Special Bets popup | Modal titled with the group name (Special Bets / Ante Bets / Super Bets), one card per option with name, cost and description (for example "ANTE BET 1  $3.00  2x chance of feature"), "BASE BET -/+" control; ribbon message reads "PLACE YOUR BETS!". One image per bet group. Ref: `ref04`. |
| 07 | Free game intro | Full-screen overlay over a dimmed game: feature name ("FREE SPINS"), "YOU HAVE WON {n} FREE SPINS", optional extra line (for example "MULTIPLIER 2x ON ALL POSITIONS"), and a "PRESS ANYWHERE TO CONTINUE" / "START" button. One per free game feature. |
| 08 | Free game (in play) | Optional but recommended: the free game version of the layout (side buttons hidden, a "FREE SPINS {x} / {n}" counter and total win in place of the buy buttons, ribbon message "FREE SPINS"). One per free game feature. |
| 09 | Free game outro | Overlay: "CONGRATULATIONS", "YOU HAVE WON $amount IN {n} FREE SPINS", "CONTINUE" button. One per free game feature. |
| 10 | Big wins, all tiers | One image per win tier over a dimmed base game: large tier title and count-up amount, for example BIG WIN, MEGA WIN, EPIC WIN (tier names and amounts configurable; default 3 tiers, up to 5, for example adding SUPER and ULTRA/SENSATIONAL). |

Popup and overlay rules:

- Background: the base game drawn underneath, darkened to about 40 percent brightness.
- Modals are centred in the safe area and must fit inside it with at least 40 px margin.
- The bottom ribbon stays visible (dimmed) under every popup.

## 9. Inputs (game config)

The user fills a form; the form reads and writes this JSON. All fields except `gameName` have defaults.

```json
{
  "gameName": "Placeholder Game",
  "theme": { "palette": "dark-gothic | candy | ancient-gold | egypt | ocean | custom", "primary": "#6b2fbf", "accent": "#f2c230" },
  "currency": { "symbol": "$", "decimals": 2 },
  "credit": 100000.00,
  "baseBet": 2.00,
  "grid": { "type": "5x3 | 5x4 | 6x5 | 7col-variable | custom", "cols": 6, "rows": 5, "rowsPerReel": [3, 5, 7, 6, 4, 5, 2] },
  "symbols": { "high": ["H1", "H2", "H3", "H4"], "low": ["L1", "L2", "L3", "L4", "L5", "L6"], "specials": [{ "name": "WILD", "on": true }, { "name": "SCATTER", "on": true }, { "name": "BONUS", "on": true }] },
  "logo": { "position": "top-center | top-left | top-right | right-side", "bannerAboveGrid": false },
  "mascot": { "enabled": true },
  "freeGames": [
    { "name": "Free Spins", "spins": 10, "priceMultiplier": 100, "description": "Standard free spins", "buyable": true },
    { "name": "Super Free Spins", "spins": 10, "priceMultiplier": 250, "description": "Minimum multiplier 6x", "buyable": true }
  ],
  "betGroups": [
    { "name": "Special Bets", "options": [
      { "name": "Ante Bet 1", "betMultiplier": 1.5, "description": "2x chance of feature" },
      { "name": "Ante Bet 2", "betMultiplier": 2.5, "description": "5x chance of feature" }
    ] }
  ],
  "jackpots": { "enabled": false, "tiers": [ { "name": "Mini", "value": 50 }, { "name": "Major", "value": 450 }, { "name": "Grand", "value": 15000 }, { "name": "Mega", "value": 1500 } ] },
  "multiplierTube": { "enabled": false, "values": ["2x", "15x", "1000x"] },
  "winSummary": { "enabled": false, "rows": [ { "count": 10, "amount": 2.00 }, { "count": 8, "amount": 0.80 } ] },
  "bigWins": [ { "name": "BIG WIN", "amount": 50 }, { "name": "MEGA WIN", "amount": 250 }, { "name": "EPIC WIN", "amount": 1000 } ],
  "ribbon": { "message": "HOLD SPACE FOR TURBO SPIN", "secondLine": "", "showLobbyAndClose": false },
  "rebuyFeature": "Super Free Spins",
  "export": { "format": "png | jpg", "jpgQuality": 0.92, "showSafeArea": false },
  "seed": 12345
}
```

Validation:

- Grid fits: warn if any cell would be smaller than 60 px.
- Buy feature rule (6.1) is derived from the number of `freeGames` with `buyable: true`; the user cannot override it.
- Text that would overflow its box is shrunk to fit, down to a minimum size; below that the tool warns.

## 10. Tool behaviour (browser)

- Single page app, works by opening `index.html` (also published with GitHub Pages so it has a link).
- Left: config form (and "Import JSON" / "Export JSON"). Right: live preview of the selected screen, scaled to fit, with a screen picker (tabs or thumbnails).
- Buttons: "Download this screen", "Download all screens (ZIP)".
- Rendering on an HTML canvas at the native 2500 x 999 size, so the export is pixel exact.
- No external services. Fonts are bundled or system fonts.

## 11. Acceptance criteria

1. Every exported image is exactly 2500 x 999 px, PNG or JPG as chosen.
2. With the safe area overlay on, no essential UI element crosses the safe area boundary on any screen, for every grid type.
3. The bottom ribbon is pixel identical in position and layout across all base game screens of one config, and present (dimmed) on all popup and overlay screens.
4. Buy feature rule:
   - 2 buyable free games gives two priced buttons stacked vertically in the left panel and no Buy Feature popup screen.
   - 3 or more gives one "BUY FEATURE / N OPTIONS" button and a Buy Feature popup with N cards.
   - The Re-buy screen shows a Re-buy button with the configured feature's name and the same price as the original buy.
5. Prices shown equal `priceMultiplier x baseBet`, formatted with the configured currency.
6. All four logo positions work, and choosing "right side" removes the mascot.
7. Each grid type (5x3, 5x4, 6x5, 7 column variable) renders correctly, and the same seed always gives the same image.
8. Screens produced for a typical config: base, re-buy, buy feature popup (when N >= 3), confirm buy, special bets popup (per group), free game intro and outro (per free game), big win (per tier).
9. All art is generated placeholder art. No reference image or third-party asset is used in any output.
10. A saved JSON config re-imported gives identical images.
11. Runs in current Chrome, Edge, Firefox and Safari without installation.

## 12. Reference images

Stored in `references/`. These are screenshots of third-party commercial games, used **only** to show layout and screen types. LayGenD must not copy their art, logos, characters or names.

| File | What it shows |
|---|---|
| `ref01_6x5_gothic_base.png` | 6x5 base game, logo top centre, mascot right, three left buttons (Buy Features, Super Bets, Ante Bets with toggles) |
| `ref02_5x4_base.png` | 5x4 base game, framed logo top centre, mascot right, two left buttons (Buy Features, Special Bets with toggle) |
| `ref03_5x4_buy_feature_popup.png` | Buy Feature popup with 2 option cards and Base Bet -/+ (see note in 6.1) |
| `ref04_5x4_special_bets_popup.png` | Special Bets popup with 2 ante options and Base Bet -/+; ribbon shows "PLACE YOUR BETS!" |
| `ref05_7col_variable_base.png` | 7 column variable height grid, logo on right side instead of mascot |
| `ref06_buy_feature_4options.png` | Buy Feature popup with 4 option cards |
| `ref07_confirm_buy.png` | Confirm Buy popup (back, close, chosen card, Cancel / Yes) |
| `ref08_5x3_jackpot_base.png` | 5x3 grid with jackpot bar and backdrop wheel, logo top-left, priced left buttons |
| `ref09_buy_respins_confirm.png` | Single feature confirm (price plate, X / check, Total Bet -/+) |
| `ref10_buy_super_bonus_confirm.png` | Same as ref09 for the second priced button |
| `ref11_6x5_two_buy_buttons.png` | 6x5 grid, logo banner above grid, two stacked priced buy buttons, Special Bets toggle, multiplier tube, win summary panel |
| `ref12_buy_feature_4options_b.png` | Buy Feature popup with 4 options (second capture) |

## 13. Open questions

1. Big win tiers: which tier names and thresholds does the studio use by default (for example Big 10x, Mega 25x, Epic 50x)?
2. Free game in-play screen (08): wanted in v1, or only intro and outro?
3. Should the Confirm Buy screen also exist for features bought from the popup with 2 options, or is the popup only used for 3 or more (as the rule says)?
4. Bet groups: can a game have Special Bets and Ante Bets and Super Bets at the same time, and is there a maximum number of buttons in the left panel?
5. Theme palettes: is a short list of preset styles enough, or should the user be able to pick every colour?
6. Later versions: should users be able to upload real art (logo, mascot, symbols, background) to replace placeholders?
7. Portrait / mobile layout: needed at some point, or desktop landscape only?
8. Repo visibility: `fxdarshan/LayGenD` is public and `references/` contains third-party game screenshots. Keep them there, or make the repo private / move the references out?

## Update 2026-12-02: portrait

Darshan: "Portrait will be 999x2500 and 999x1777 will be safe area." Portrait is built from the same inputs and produces the same screens (architecture 21). References: `references/portrait`.
