# LayGenD

Browser tool that generates static slot game mockup images (2500 x 999 px, safe area 1777 x 999) from basic game info, using placeholder art.

## Use it

Open `index.html` in Chrome, Edge, Firefox or Safari. Nothing to install, no network needed.

- Left: config form, plus Import / Export JSON and a raw JSON editor.
- Right: screen tabs, live preview (safe area overlay toggle), "Download this screen" and "Download all screens (ZIP)".

## Status (work in progress)

Style: grey wireframe (shades of grey), grey gradient background, system fonts.

Built: canvas and safe area, layout zones, grids (5x3, 5x4, 6x5, 7 column variable, custom), logo positions, mascot, jackpot bar, feature backdrop, multiplier tube, win summary, fixed bottom ribbon, buy feature rule (1 / 2 stacked / 3+ popup), Re-buy state, Buy Feature popup, Confirm Buy (popup and side button), bet group popups, free game intro ("PRESS ANYWHERE TO CONTINUE"), big wins (10x / 25x / 50x bet by default, up to 5 tiers), 4-button limit on the left panel (blocks export), PNG/JPG/ZIP export, seeded symbols.

Pending (see architecture.md section 16): palettes vs grey (Q1), free game in-play (Q2, Q7), outro amount (Q3), win summary vs button limit (Q4), screen numbering (Q5), Confirm Buy images (Q6).

## Files

- [architecture.md](architecture.md): how the tool is built, decisions and open questions.
- [problemstatement.md](problemstatement.md): full problem statement, layout rules, screens, inputs and acceptance criteria.
- `index.html`: the whole tool (single file).
- `references/`: layout reference screenshots (third-party games, layout reference only).
