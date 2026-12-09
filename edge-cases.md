# LayGenD edge cases and corner scenarios

This file lists the edge cases and corner scenarios for LayGenD, and what the tool does in each one. It was written 2026-12-01 against the current `index.html`, and updated the same day after Darshan asked for all 5 gaps to be fixed and for text to always fit its box.

Every row was checked in one of three ways:
- the code paths listed below
- the automated checks (`tests/render-check.js`, `tests/editor-check.js`, `tests/edge-check.js`)
- a one-off probe run in Chromium on the same day

**Status key**

| Status | Meaning |
|---|---|
| Tested | Handled, and an automated check covers it |
| Handled | The tool handles it on purpose (a clamp, fallback, warning or error), but no automated check covers it yet |
| Gap | The tool does something unhelpful or silent. Listed for a decision. Nothing has been changed |
| Manual | Can only be checked by a person, for example in another browser |

Message types: **Warning** is shown under the preview, and export still works. **Error** is shown in red, and export is blocked until it is fixed.

---

## 1. Canvas and safe area

| # | Scenario | What happens | Status |
|---|---|---|---|
| 1.1 | Every screen and export size | Always 2500 x 999. The safe area is 1777 x 999, centred (x 361 to 2138) | Tested |
| 1.2 | Any element box leaves the safe area | Error: "… is outside the safe area on …" | Tested |
| 1.3 | Dragging, resizing, arrow keys or typing X/Y/W/H pushes an element past the edge | The box is clamped to the safe area, so an edit can never leave it | Tested |
| 1.4 | The total bet control (Confirm Buy) is dragged | Clamped to the ribbon, not to the whole safe area | Handled |
| 1.5 | Exported image has no visible safe area | The bleed bands are always drawn darker, with a thin edge line. "Show safe area in export" adds the cyan outline and label | Handled |
| 1.6 | The cyan safe area overlay is shown in the preview | Preview only. Exports leave it out unless the Export option is on | Tested (exports match the plain render) |
| 1.7 | A popup is bigger than the 40 px safe area margin | Warning: "A popup is larger than the safe area margin allows." | Tested (no default config triggers it) |

## 2. Buy feature rule and left panel buttons

| # | Scenario | What happens | Status |
|---|---|---|---|
| 2.1 | 1 buyable free game | One priced buy button | Tested |
| 2.2 | Exactly 2 buyable free games | Two priced buttons (free game, super free game), then the bet groups; a side Confirm Buy plate each; no Buy Feature popup (Darshan, 2026-12-02, Sweet Wonder) | Tested |
| 2.3 | 3 or more buyable | One "BUY FEATURE / N OPTIONS" button, a popup with N cards, and one Confirm Buy per feature | Tested (4 features) |
| 2.5 | Free game list edited (added, removed, buyable turned off) | Panel switches between priced buttons and the single Buy Feature button at once | Tested |
| 2.4 | 5 to 10 buyable | The popup uses 2 card rows. Up to 10 cards still fit inside the margin | Handled (probe: 9 cards, no warning) |
| 2.5 | 11 or more buyable | Cards get wider than the margin and the popup-size warning fires | Handled (warning) |
| 2.6 | Free games exist but none is buyable | No buy button, no popup, no Confirm Buy and no Re-buy screen. Intro, in-play and outro are still made for each free game | Handled (probe) |
| 2.7 | No free games at all | No buy screens, no free game screens and no Re-buy | Handled (probe: 7 screens) |
| 2.8 | No free games, no bet groups and no big wins | Only the base game screen. The left panel is empty | Handled (probe: 1 screen) |
| 2.9 | More than 4 left buttons (buy + Re-buy + bet groups), worst case in the Re-buy state | Error: "Left panel has N buttons …; the maximum is 4." Export is blocked | Tested |
| 2.10 | Exactly 4 buttons | Fit above the ribbon. The gap shrinks to 16 and buttons scale to about 83 percent, keeping their shape, with no warning | Handled |
| 2.11 | Left stack has to scale below 70 percent (for example 4 buttons + win summary) | Warning: "Left panel buttons scaled to N% to fit above the ribbon." | Handled |
| 2.12 | The win summary is on | Not counted as a button toward the limit of 4 | Handled |
| 2.13 | The Re-buy feature names a free game that is not buyable, or was renamed or removed | Falls back to the first buyable feature | Handled |
| 2.14 | A bet group has 1 option | Reads "1 OPTION" (singular) | Handled |
| 2.15 | A bet group has 0 options (all removed) | Warning: "Bet group … has no options." | Tested |
| 2.16 | No bet groups | No bet button and no bet popup screen | Handled (probe) |
| 2.17 | One buy button is moved | The other left buttons stay where they are and do not jump | Tested |

## 3. Free games

| # | Scenario | What happens | Status |
|---|---|---|---|
| 3.1 | Very long free game name | The button title wraps to 3 lines and shrinks. Card and overlay titles wrap to 2 lines. A warning fires only if it still does not fit at the minimum size. The file name gets very long | Handled (probe: no warning for a 52-character name) |
| 3.2 | Two free games with the same name (ignoring case and spacing) | Error: "Two free games are both called …". Export is blocked until one is renamed. "Add" always picks an unused name | Tested |
| 3.3 | Spins = 0 or negative | Clamped to at least 1 | Tested |
| 3.4 | Price × bet = 0 or negative | Negative is clamped to 0. Warning: "… has a price of 0." Outro win is also at least 0 | Tested |
| 3.5 | Multiplier meter switched off for a free game | The meter disappears from that free game's in-play screen only | Handled |
| 3.6 | Meter value empty, 0 or not a number | Clamped to at least 1 (default 2) | Handled |
| 3.7 | Old config with no meter fields | The meter is switched on with value 2 | Handled |
| 3.8 | Free game in-play screen | All buy, Re-buy and bet buttons are hidden. Only the meter and the "FREE SPINS 1 / n, TOTAL WIN" panel show | Handled |

## 4. Big wins

| # | Scenario | What happens | Status |
|---|---|---|---|
| 4.1 | Default tiers | NICE WIN 10x, MEGA WIN 25x, SUPERB 50x, SENSATIONAL 100x, SUPER SENSATIONAL 250x. The multipliers are proposed and waiting for Darshan's OK | Tested (screen list) |
| 4.2 | More than 5 tiers in imported JSON | Cut to the first 5. Warning: "Only the first 5 big win tiers are used; N more … were left out." | Tested |
| 4.3 | All tiers removed | No big win screens | Handled (probe) |
| 4.4 | Two tiers with the same name | Error, as in 3.2. Duplicate bet group names are also an error | Tested |
| 4.5 | Longest default name (SUPER SENSATIONAL) | Fits on one line | Handled (checked by eye) |
| 4.6 | Multiplier 0, negative or not a number | Clamped to at least 0. Warning: "Big win … has a multiplier of 0." | Tested |
| 4.7 | Add tier when 5 already exist | The Add button is hidden | Handled |

## 5. Money, credit and bet

| # | Scenario | What happens | Status |
|---|---|---|---|
| 5.1 | Prices are features × base bet, in money format | For example $200.00, $1,000.00 and €375 | Tested |
| 5.2 | Decimals outside 0 to 4 | Clamped to 0 to 4 | Handled (probe: 9 → 4) |
| 5.3 | Empty currency symbol | Numbers show with no symbol | Handled |
| 5.4 | Credit negative, base bet 0 or negative | Both clamped to at least 0. Warning when base bet is 0: "Base bet is 0, so every price and win shows 0." Bet option multipliers are at least 0 | Tested |
| 5.5 | Very large values (bet 1,000,000 × 99,999) | The text shrinks to fit. A warning fires if it still overflows | Handled |
| 5.6 | Editing credit and bet | Click the bottom ribbon and use the Credit and Base bet fields (the Game panel was removed) | Tested |

## 6. Game name and file names

| # | Scenario | What happens | Status |
|---|---|---|---|
| 6.1 | Game name edited | Click the logo; the inspector shows the Game name field | Tested |
| 6.2 | Empty game name | The logo is empty and file names start with `game_` | Handled |
| 6.3 | Non-Latin game name (for example Japanese or Russian) | Letters of any script are kept in file names and screen keys (`ドラゴン-龍_01_base.png`). Punctuation becomes `-` | Tested |
| 6.4 | Very long game name | The logo text wraps and shrinks. File names get long | Handled |

## 7. Grid and symbols

| # | Scenario | What happens | Status |
|---|---|---|---|
| 7.1 | 3x3, 5x3, 5x4, 5x5, 6x5, 6x6, 7x7, 8x8, 7-column variable (typed in or from the seed), custom up to 8x8 | Laid out and checked; the grid size templates load each square or 5-reel grid with no problems | Tested |
| 7.2 | Custom columns or rows outside 3 to 8 | Clamped to 3 to 8 | Handled (probe: 99 x 0 → 8 x 3) |
| 7.3 | Unknown grid type in JSON | Falls back to 6x5 | Handled (probe) |
| 7.4 | Rows per reel outside 1 to 12, or more than 7 reels | Clamped to 1 to 12 and cut to 7 reels | Handled |
| 7.5 | Grid cells smaller than 60 px | Warning: "Grid cells are N px, smaller than the 60 px minimum." | Handled |
| 7.6 | High or low symbol counts outside 0 to 8 | Clamped | Handled |
| 7.7 | Same seed | Same images every time | Tested |
| 7.8 | Reshuffle | New symbols, same layout | Handled |

## 8. Logo, mascot and optional elements

| # | Scenario | What happens | Status |
|---|---|---|---|
| 8.1 | Logo top-center, top-left, top-right, right-side | Correct boxes. Top-right puts the mascot below the logo. Right-side removes the mascot | Tested |
| 8.2 | Unknown logo position | Falls back to top-center | Handled |
| 8.3 | Mascot near the spin button | The mascot box ends at y 800, above the spin button (top at y 817) | Handled |
| 8.4 | Jackpot tiers over 4, tube values over 5, win summary rows over 3 | Cut to the maximum, with a warning naming how many were left out. The warning clears on the next clean load | Tested |
| 8.5 | Jackpot bar, backdrop, multiplier tube and win summary on together | All drawn. Overlap is checked only for edited elements (see 9.6) | Tested (banner-tube-summary config) |
| 8.6 | Feature backdrop | Not essential, so it never triggers overlap warnings | Handled |

## 9. Manual editing (drag and drop)

| # | Scenario | What happens | Status |
|---|---|---|---|
| 9.1 | Drag, resize (Shift keeps the shape), arrow-key nudge (Shift = 10 px) | Works, and each edit makes one undo step | Tested |
| 9.2 | Rapid arrow-key presses | Every press counts | Handled |
| 9.3 | "All screens" vs "This screen only" | Stored in separate layers. A this-screen edit wins and does not affect other screens | Tested |
| 9.4 | Snapping, and Alt for free movement | Snaps within 8 px to safe area edges and centres and to other elements. Alt turns snapping off | Tested |
| 9.5 | Hiding an element | Hidden in preview and export. It can be shown again from the inspector | Tested |
| 9.6 | Edited elements overlap | Warning only, export allowed. Untouched automatic layout is never warned about | Tested |
| 9.7 | Popup moved | Its cards and buttons move with it. Parts are stored relative to the popup | Tested |
| 9.8 | Bottom ribbon | Can be selected to edit credit and bet. It can never be moved, resized, hidden or nudged | Tested |
| 9.9 | Undo past 50 steps | The oldest steps are dropped | Tested |
| 9.10 | Reset all edits | Needs a second click within 3 seconds | Handled |
| 9.11 | A saved edit points to an element or screen that no longer exists (renamed feature, removed bet group) | Warning: "Saved edit for … is ignored" | Handled (probe) |
| 9.12 | Edits after export and re-import of the JSON | Images are identical | Tested |
| 9.13 | Selection outline or guides in exports | Never drawn | Tested |
| 9.14 | Editing on a touch screen (phone or tablet) | Pointer events are used, but there is no Alt or Shift, and the handles are small | Manual |

## 10. Config JSON and the form

| # | Scenario | What happens | Status |
|---|---|---|---|
| 10.1 | Import a file that is not valid JSON | Message: "Could not read that JSON file: …". The current config is kept | Handled |
| 10.2 | Apply JSON with a syntax error | Message: "The JSON is not valid: …" | Handled |
| 10.3 | JSON missing fields (older version) | Missing fields are filled from the defaults | Handled |
| 10.4 | JSON with unknown extra fields | Kept and ignored | Handled |
| 10.5 | Wrong types (text where a number should be) | Every money, count and multiplier field is turned into a number and clamped, falling back to its default | Handled |
| 10.6 | Form picker after removing the last item of a list | The picker shows no item, with only Add | Handled |
| 10.7 | Form sections | Only one is open at a time, and it stays open after a change | Handled |
| 10.8 | Typing a number field empty mid-edit | Ignored until it is a number again | Handled |

## 11. Export and saving

| # | Scenario | What happens | Status |
|---|---|---|---|
| 11.1 | PNG and JPG, single screen and ZIP of all screens | 2500 x 999, with the right type | Tested |
| 11.2 | Export while an error is showing | Export buttons are disabled | Handled (the error itself is tested) |
| 11.3 | Team link: viewer declines the save prompt | Nothing is saved, and no error is shown | Handled |
| 11.4 | Team link: saving not available (some Android apps) | Message asks them to open the page in a browser on a computer | Handled |
| 11.5 | Opened as a local file (outside the team link) | Saves as a normal browser download | Handled |
| 11.6 | Duplicate file names in the ZIP | Cannot happen: duplicate names are an error and block export (3.2, 4.4) | Tested |
| 11.7 | JPG quality outside 0.1 to 1 | Clamped | Handled |

## 12. Ribbon

| # | Scenario | What happens | Status |
|---|---|---|---|
| 12.1 | Ribbon pixels the same on base and Re-buy screens, and under every popup (dimmed) | Same | Tested |
| 12.2 | Ribbon unchanged by any drag and drop edit | Unchanged | Tested |
| 12.3 | Long ribbon message | Shrinks to fit. Warning if it still overflows | Handled |

## 13. Text fitting when elements are resized

Darshan, 2026-12-01: "all the texts should auto adjust when a user scales or adjusts any window". The bug: narrowing the free game outro made "CONGRATULATIONS" and "YOU HAVE WON $500.00" spill out of the popup.

| # | Scenario | What happens | Status |
|---|---|---|---|
| 13.1 | A popup or overlay is resized (outro, intro, Confirm Buy plate, Buy Feature and bet popups) | Its parts move and scale with it. Every text part shrinks or wraps to fit its new box | Tested (5 popup sizes, down to 30 x 40 percent) |
| 13.2 | One element is resized (buy and bet buttons, logo, big win plates, multiplier meter, free spins panel) | Its text follows both the width and the height of the box | Tested (40 x 50 percent) |
| 13.3 | Text that would only fit below its normal minimum size | It still shrinks to fit (down to 6 px), with a warning: "Text … was shrunk below N px to fit its box." | Handled |
| 13.4 | Bet controls (BASE BET, TOTAL BET) resized | The whole control scales into its box, keeping its shape | Handled |
| 13.5 | Element made larger | Text grows with buttons, plates and text parts | Handled |

## 15. Screen styles (release F)

| # | Scenario | Expected | Status |
|---|---|---|---|
| 15.1 | Unknown style name in imported JSON | Falls back to the default style for that screen | Tested |
| 15.2 | Full-screen big win | Game and bottom UI are hidden; only the big win parts can be selected | Tested |
| 15.3 | Plaque or feature card resized very small | Its text stays inside it | Tested |
| 15.4 | Feature card switched on with no lines | No card screen is made | Handled |
| 15.5 | More than 6 card lines in JSON | First 6 are used | Handled |
| 15.6 | Feature active with no bet groups | Screen still made; only the ribbon message shows the state | Handled |

## 16. Jackpots, banner slots and start screens (release G)

| # | Scenario | Expected | Status |
|---|---|---|---|
| 16.1 | Jackpot chests with a top-centre logo | Row starts below the logo; grid shrinks to fit | Tested |
| 16.2 | More than 4 banner slots | First 4 used, warning | Tested |
| 16.3 | Volatility outside 1 to 5 | Clamped | Tested |
| 16.4 | Splash and loading both on | Loading first, then splash, then the base game | Tested |
| 16.5 | Banner slots on with no labels | No row drawn | Handled |

## 17. Game types (release H)

| # | Scenario | Expected | Status |
|---|---|---|---|
| 17.1 | Unknown game type in JSON | Falls back to Standard | Tested |
| 17.2 | Grids in play outside 1 to 4 | Clamped | Tested |
| 17.3 | Multihold with a big grid (e.g. 8x8) | Each grid gets small cells; warning below 40 px | Handled |
| 17.4 | Multihold or split-grid with a top-centre logo | Grids start below the logo | Tested (templates) |
| 17.5 | Manual edit of "grid" in a Multihold game | Moves the base game grid only; the free game grids are grid.0 to grid.3 and are edited on their own | Handled |

## 19. Retrigger popup

| # | Scenario | Expected | Status |
|---|---|---|---|
| 19.1 | Retrigger during a free game | Screen 05_retrigger_{feature} right after the free game, popup over the grid, in landscape and portrait | Tested |
| 19.2 | Retrigger switched off for a feature | No retrigger screen for it | Tested |
| 19.3 | Extra spins outside 1 to 999, empty label | Clamped; label falls back to FREE SPINS | Handled |
| 19.4 | Popup resized very small | Text stays inside it | Handled (text fitting) |

## 18. Portrait (architecture 21)

| # | Scenario | Expected | Status |
|---|---|---|---|
| 18.1 | Switching orientation | Same screens and texts; layout, canvas size and safe area change; selection cleared | Tested |
| 18.2 | Manual edits made in landscape | Not applied in portrait, and the other way round | Tested |
| 18.3 | Unknown orientation in imported JSON | Landscape | Tested |
| 18.4 | 4 side buttons plus a win summary in portrait | One row, narrower buttons; warning only below 70% width | Handled |
| 18.5 | Mascot on with a top-centre logo in portrait | No mascot (no room in the logo band) | Handled |
| 18.6 | Export both orientations | One ZIP, portrait names end in `_portrait`; the editor stays in its orientation | Tested |
| 18.7 | Every template and style in portrait | No errors or warnings | Tested |
| 18.8 | Undo across an orientation switch | Orientation comes back with the setup | Handled |

## 20. Saved projects (architecture 22)

| Case | Handling | Check |
|---|---|---|
| Old single autosave from before projects | Becomes "My first project" on first load | edge-check |
| Damaged project storage | Ignored; a new project opens | edge-check |
| Browser blocks storage (private window) | Projects last until the page closes; the dialog says so and suggests Export project file | manual |
| Two projects with the same name (import, duplicate) | Second gets " (2)", " copy" | edge-check |
| Plain config JSON imported as a project | Accepted; named after its game name | edge-check |
| Broken project file | Message shown, nothing added | edge-check |
| Delete by mistake | Two clicks needed ("Delete for good?"); the last project cannot be deleted | editor-check |
| Switching projects | Undo history starts again for the opened project | editor-check |

## 21. Multiplier holders (architecture 23)

| Case | Handling | Check |
|---|---|---|
| Fewer values than holders | Missing values double the last one (3x, 5x, 10x, 20x ...) | edge-check |
| More than 8 holders or values | Capped at 8 with a note | edge-check |
| Unknown look in an imported file | Falls back to Heads | edge-check |
| Small grids (3x3), wide grids, 8x8, variable grid, tube, jackpots | Row stays under the grid, above the bottom UI, clear of side buttons, logo and mascot | edge-check |
| Multihold / Split-grid free games | Grids end where the row starts | edge-check |
| Portrait | Row sits between the grid and the side button row | edge-check |

## 22. Choose your feature screen (architecture 24)

| Case | Handling | Check |
|---|---|---|
| Only 1 card | No screen; warning asks for 2 or more cards | edge-check |
| More than 6 cards in an import | First 6 kept, with a note; Add stops at 6, Remove stops at 2 | edge-check |
| Long names and descriptions | Text wraps and shrinks inside each card | edge-check |
| Portrait | 1 to 3 wide cards in a column; 4 to 6 in two columns | edge-check |
| Empty title, damaged choices in an import | Title back to default; bad entries dropped | edge-check |
| Empty logo text | Back to "Game Logo" | manual |

## 23. Form sections while editing (2026-12-03)

| Case | Handling | Check |
|---|---|---|
| A change redraws the form (style, game type, check box) | The open section stays open | edge-check |
| Style changed while another screen is shown | A screen that uses the style is shown | edge-check |

## 24. Tumble meter (architecture 30)

| Case | Handling | Check |
|---|---|---|
| Top-centre logo, jackpot chests, banner slots, holders, tube | Grid moves down; the bar stays clear of all of them | edge-check |
| Every grid size, logo position and game type, both orientations | Bar inside the play area, only touching the frame | edge-check |
| Free games only | Base game shows no bar | edge-check |
| Bad values in an import | Show on back to both, negative tumbles to 0, empty label to TUMBLE WIN | edge-check |

## 25. Multi-select and rotation (architecture 31)

| Case | Handling | Check |
|---|---|---|
| A popup and one of its parts both selected | The part follows its popup and is left out of the group | code |
| Fixed (text only) element Ctrl + clicked | Not added | code |
| Group scaled with elements that cannot resize | They keep their size and move with the group | code |
| Turned element near an edge | Safe-area check uses the turned corners; Problems shows it | code |
| Frame at the top edge | Rotate knob drawn below the frame | editor-check |
| Group edit with This screen only | Every element saved on this screen | editor-check |
| Undo after a group move | One step brings the whole group back | editor-check |

## 26. Symbols (architecture 32)

| Case | Handling | Check |
|---|---|---|
| Old config with counts, `lowStyle`, specials as strings | Converted to names (cardRanks gives A K Q J...) | edge-check |
| More than 8 high / 8 low / 10 special | Extra cut, with a note in Problems | edge-check |
| Blank or duplicate names | Blank dropped; duplicate gets " 2" | edge-check |
| Special switched off | Never placed on the grid | edge-check |
| Every list empty | Grid shows "?" cells; nothing breaks | edge-check |
| Win summary row names a removed symbol | Falls back to the high/low symbol in its position | edge-check |
| Very long name in the tiny summary icon | Shrinks without a warning | code |

## 27. Holders per mode and two-way highlight (architecture 33)

| Case | Handling | Check |
|---|---|---|
| Old config with one holder setting | Copied to every free game | edge-check |
| Free game added later | Starts with a copy of the base game holders | code |
| Mode with holders off | No holders, taller grid on its screens | edge-check |
| Field whose element is not on this screen | Switches to the first screen that shows it | edge-check |
| Field with no element (Export, JSON) | Nothing happens on the preview | code |
| Strip rebuilt after a rename | Keeps its scroll position | code |
| Element clicked with Ctrl / Shift | Selection only; side panel does not change | code |

## 14. Browsers and devices

| # | Scenario | What happens | Status |
|---|---|---|---|
| 14.1 | Chrome (Chromium) | All automated checks run here | Tested |
| 14.2 | Edge, Firefox, Safari | Not yet checked | Manual (Darshan / team) |
| 14.3 | Small laptop screen | The form scrolls, and the preview scales to fit | Manual |
| 14.4 | Portrait / mobile layout | Deferred until landscape is signed off | Not built |

---

## Gaps

All 5 gaps found on 2026-12-01 were fixed the same day at Darshan's request ("All"): duplicate names, zero or negative numbers, empty bet groups, non-Latin file names and silent cut-downs. `tests/edge-check.js` covers each one. No open gaps remain. Only the manual browser checks (14.2, 14.3) are still to do.
